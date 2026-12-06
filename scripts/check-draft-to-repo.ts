/**
 * `check:draft-to-repo` (specs/draft-to-repo.md): copies the repo to two temp dirs (without
 * node_modules, which is symlinked, and build output), runs `npm run draft-to-repo` in one on the
 * fixture draft `preview-kit/fixtures/sample-draft/` and in the other on the
 * `build:artifact --viewer-names` output of it, and asserts:
 *
 * - both runs write the same files with the same contents (the random guid aside), and nothing
 *   else in the copy changes;
 * - the article gets a UUID v4 guid and lastEdit = today; the component is registered;
 * - a second run refuses (exit 1, nothing written) and `--update` keeps the guid and date;
 * - `SKIP_ENV_VALIDATION=1 npm run build` succeeds in the copy, and the article page exists and
 *   contains the component's text; the image is exported.
 *
 * The real working tree is left untouched (checked with `git status` before and after).
 */
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import matter from "gray-matter";
import {
  assembleArtifact,
  readManifest,
  useViewerNames,
} from "./assemble-artifact";
import { buildKit } from "./build-kit";
import { DRAFT_COMPONENTS_MARKER } from "./draft-to-repo";
import { repoRoot } from "./lib/build";

const fixtureDir = path.join(
  repoRoot,
  "preview-kit",
  "fixtures",
  "sample-draft",
);
const manifest = readManifest(fixtureDir);
const componentName = manifest.components?.[0];
if (!componentName) throw new Error("the fixture draft must list a component");
const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Top-level entries not copied (node_modules is symlinked instead). */
const SKIP = new Set([
  "node_modules",
  ".git",
  "out",
  ".next",
  "tsconfig.tsbuildinfo",
]);
const SKIP_NESTED = new Set([path.join("preview-kit", "dist")]);

const problems: string[] = [];
const fail = (message: string) => problems.push(message);

const gitStatus = () =>
  execFileSync("git", ["status", "--porcelain", "--untracked-files=all"], {
    cwd: repoRoot,
    encoding: "utf8",
  });
const statusBefore = gitStatus();

function copyRepo(dest: string): void {
  for (const entry of readdirSync(repoRoot)) {
    if (SKIP.has(entry)) continue;
    cpSync(path.join(repoRoot, entry), path.join(dest, entry), {
      recursive: true,
      filter: (src) => !SKIP_NESTED.has(path.relative(repoRoot, src)),
    });
  }
  symlinkSync(
    path.join(repoRoot, "node_modules"),
    path.join(dest, "node_modules"),
    "dir",
  );
}

/** Relative paths of all files under `root`, skipping the excluded entries. */
function listFiles(root: string, dir = root): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    const rel = path.relative(root, full);
    if (SKIP.has(rel) || SKIP_NESTED.has(rel)) return [];
    return entry.isDirectory() ? listFiles(root, full) : [rel];
  });
}

/** Files under `copy` that differ from (or are missing in) the real repo. */
function changedFiles(copy: string): string[] {
  return listFiles(copy)
    .filter((rel) => {
      const original = path.join(repoRoot, rel);
      return (
        !existsSync(original) ||
        !readFileSync(original).equals(readFileSync(path.join(copy, rel)))
      );
    })
    .sort();
}

function run(cwd: string, args: string[]) {
  return spawnSync("npm", ["run", "--silent", "draft-to-repo", "--", ...args], {
    cwd,
    encoding: "utf8",
  });
}

const tempDirs: string[] = [];
const tempDir = (prefix: string) => {
  const dir = mkdtempSync(path.join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
};

try {
  await buildKit();
  const artifactDir = tempDir("draft-artifact-");
  assembleArtifact(fixtureDir, artifactDir);
  useViewerNames(artifactDir, manifest);

  const repoNames = tempDir("draft-to-repo-a-");
  const viewerNames = tempDir("draft-to-repo-b-");
  copyRepo(repoNames);
  copyRepo(viewerNames);

  const today = (() => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  })();
  const articleFile = path.join("articles", `${manifest.slug}.mdx`);
  const expectedFiles = [
    articleFile,
    path.join("src", "app", "components", `${componentName}.tsx`),
    path.join("src", "mdx", "components.tsx"),
    ...(manifest.images ?? []).map((name) =>
      path.join("public", "images", name),
    ),
  ].sort();

  for (const [copy, draft, label] of [
    [repoNames, fixtureDir, "repo names"],
    [viewerNames, artifactDir, "viewer names"],
  ] as const) {
    const result = run(copy, [draft]);
    if (result.status !== 0) {
      fail(
        `draft-to-repo (${label}) exited ${result.status}:\n${result.stdout}${result.stderr}`,
      );
      continue;
    }
    const changed = changedFiles(copy);
    if (JSON.stringify(changed) !== JSON.stringify(expectedFiles)) {
      fail(
        `draft-to-repo (${label}) changed ${JSON.stringify(changed)}, expected ${JSON.stringify(expectedFiles)}`,
      );
    }
    for (const file of expectedFiles) {
      if (!result.stdout.includes(file))
        fail(`draft-to-repo (${label}) did not print ${file}`);
    }
    if (
      !result.stdout.includes(
        readFileSync(path.join(fixtureDir, "notes.md"), "utf8").split("\n")[0]!,
      )
    ) {
      fail(`draft-to-repo (${label}) did not print notes.md`);
    }
  }

  if (problems.length === 0) {
    const guidOf = (copy: string) =>
      String(
        matter(readFileSync(path.join(copy, articleFile), "utf8")).data.guid,
      );
    const withoutGuid = (copy: string, file: string) => {
      const text = readFileSync(path.join(copy, file), "utf8");
      return file === articleFile
        ? text.replace(/^guid: .*$/m, "guid: <guid>")
        : text;
    };
    for (const file of expectedFiles) {
      const a = readFileSync(path.join(repoNames, file));
      const b = readFileSync(path.join(viewerNames, file));
      if (
        !a.equals(b) &&
        withoutGuid(repoNames, file) !== withoutGuid(viewerNames, file)
      ) {
        fail(`${file} differs between the repo-name and viewer-name drafts`);
      }
    }

    const { data } = matter(
      readFileSync(path.join(repoNames, articleFile), "utf8"),
    );
    if (!UUID_V4.test(String(data.guid)))
      fail(`article guid is not a UUID v4: ${String(data.guid)}`);
    if (
      !(data.lastEdit instanceof Date) ||
      data.lastEdit.toISOString().slice(0, 10) !== today
    ) {
      fail(`article lastEdit should be ${today}, got ${String(data.lastEdit)}`);
    }
    const components = readFileSync(
      path.join(repoNames, "src", "mdx", "components.tsx"),
      "utf8",
    );
    // The draft section may already hold real components; the fixture's must be in it.
    const draftSection =
      components.split(DRAFT_COMPONENTS_MARKER)[1]?.split("\n};")[0] ?? "";
    if (
      !draftSection.includes(`\n  ${componentName}: ${componentName},`) ||
      !components.includes(`from "~/app/components/${componentName}";`)
    ) {
      fail(
        `src/mdx/components.tsx does not register ${componentName}:\n${components}`,
      );
    }

    // Second run: refused without --update (nothing written), allowed with it (guid/date kept).
    const before = changedFiles(viewerNames).map(
      (f) => [f, readFileSync(path.join(viewerNames, f))] as const,
    );
    const refused = run(viewerNames, [artifactDir]);
    if (refused.status === 0)
      fail("a second draft-to-repo run without --update was not refused");
    if (!/already exists/.test(refused.stderr)) {
      fail(`refusal message should say the article exists:\n${refused.stderr}`);
    }
    for (const [file, bytes] of before) {
      if (!readFileSync(path.join(viewerNames, file)).equals(bytes))
        fail(`refused run changed ${file}`);
    }
    const guidBefore = guidOf(viewerNames);
    const updated = run(viewerNames, [artifactDir, "--update"]);
    if (updated.status !== 0)
      fail(
        `draft-to-repo --update exited ${updated.status}:\n${updated.stderr}`,
      );
    if (guidOf(viewerNames) !== guidBefore)
      fail("--update changed the article guid");
    if (
      JSON.stringify(changedFiles(viewerNames)) !==
      JSON.stringify(expectedFiles)
    ) {
      fail("--update changed files other than the draft's");
    }
    const registrations = readFileSync(
      path.join(viewerNames, "src", "mdx", "components.tsx"),
      "utf8",
    )
      .split("\n")
      .filter((l) => l === `  ${componentName}: ${componentName},`).length;
    if (registrations !== 1)
      fail(`--update registered ${componentName} ${registrations} times`);
  }

  if (problems.length === 0) {
    console.log(`building the copy with the draft (${repoNames})...`);
    const build = spawnSync("npm", ["run", "build"], {
      cwd: repoNames,
      encoding: "utf8",
      env: { ...process.env, SKIP_ENV_VALIDATION: "1" },
    });
    if (build.status !== 0) {
      fail(
        `npm run build failed in the copy:\n${build.stdout.slice(-4000)}${build.stderr.slice(-4000)}`,
      );
    } else {
      const page = path.join(
        repoNames,
        "out",
        "articles",
        `${manifest.slug}.html`,
      );
      if (!existsSync(page)) {
        fail(`out/articles/${manifest.slug}.html was not built`);
      } else {
        const html = readFileSync(page, "utf8");
        const article = readFileSync(
          path.join(fixtureDir, "article.mdx"),
          "utf8",
        );
        const items = [...article.matchAll(/^\s+"([^"]+)",$/gm)].map(
          (m) => m[1]!,
        );
        if (items.length === 0)
          fail("could not find the checklist items in the fixture article");
        const expectedText = [
          "data-review-checklist",
          ...items,
          `0 of ${items.length} checked`,
          `<h1`,
          String(matter(article).data.title),
        ];
        for (const text of expectedText) {
          if (!html.includes(text))
            fail(`built article page does not contain ${JSON.stringify(text)}`);
        }
      }
      for (const name of manifest.images ?? []) {
        if (!existsSync(path.join(repoNames, "out", "images", name))) {
          fail(`out/images/${name} was not exported`);
        }
      }
    }
  }
} finally {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
}

if (gitStatus() !== statusBefore)
  fail("the real working tree changed during the check");

if (problems.length > 0) {
  console.error(`check:draft-to-repo failed:\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log(
  `check:draft-to-repo passed: ${manifest.slug} from repo names and viewer names, refusal and ` +
    `--update, and the site builds with it`,
);
