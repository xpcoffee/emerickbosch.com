/**
 * `npm run draft-to-repo -- <draft-dir> [--update]` (specs/draft-to-repo.md): turns a draft folder
 * with the article template artifact layout (specs/article-template.md) into repo files.
 *
 * - `article.mdx` (or the viewer name `article.md`) → `articles/<slug>.mdx`, with `guid` added if
 *   missing, `date` set to today if missing and `lastEdit` set to today; validated with the
 *   frontmatter schema.
 * - `components/<Name>.tsx` (or `components/<Name>.tsx.txt`) → `src/app/components/<Name>.tsx`,
 *   registered in `mdxComponents` (`src/mdx/components.tsx`). A component that uses hooks or event
 *   handlers gets a `"use client"` directive, since articles render as React server components.
 * - `images/<file>` → `public/images/<file>` (refused when a different file has that name).
 * - `notes.md` is printed at the end, for the pull request description.
 *
 * Without `--update` it refuses to overwrite an existing article or component; with it, the
 * existing article keeps its guid and date. Every refusal happens before any file is written.
 */
import { randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";
import { frontmatterSchema } from "~/content/frontmatter";
import { readManifest, SITE_ASSETS } from "./assemble-artifact";
import { repoRoot } from "./lib/build";

/** Artifact files that belong to the template, not the draft. */
const IGNORED_FILES = new Set([
  "index.html",
  "kit.js",
  "kit.css",
  // Top-level names: files, and the fonts/ and textures/ folders.
  ...SITE_ASSETS.map((name) => name.split("/")[0]!),
]);
const DRAFT_FILES = new Set([
  "manifest.json",
  "article.mdx",
  "article.md",
  "notes.md",
]);

/** Comment in `mdxComponents` after which draft components are kept in alphabetical order. */
export const DRAFT_COMPONENTS_MARKER =
  "  // Draft components (added by draft-to-repo), alphabetical:";
const COMPONENTS_MODULE = path.join("src", "mdx", "components.tsx");

export type DraftToRepoOptions = {
  /** Repository to write into (default: this repo). */
  root?: string;
  /** Allow overwriting an existing article / component. */
  update?: boolean;
  /** Today's date as `YYYY-MM-DD` (default: local date). */
  today?: string;
};

export type DraftToRepoResult = {
  /** Files written, relative to the repo root, in write order. */
  written: string[];
  /** Files that already had the same content (images). */
  unchanged: string[];
  /** Contents of the draft's `notes.md`, if any. */
  notes?: string;
  warnings: string[];
};

export class DraftError extends Error {}

function localToday(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Reads the first of `names` that exists in `dir`; both existing with different text is an error. */
function readOneOf(
  dir: string,
  names: string[],
): { name: string; text: string } | undefined {
  const found = names
    .filter((name) => existsSync(path.join(dir, name)))
    .map((name) => ({
      name,
      text: readFileSync(path.join(dir, name), "utf8").replace(/\r\n/g, "\n"),
    }));
  if (found.length > 1 && found.some((f) => f.text !== found[0]!.text)) {
    throw new DraftError(
      `${dir}: ${found.map((f) => f.name).join(" and ")} both exist with different contents`,
    );
  }
  return found[0];
}

const FRONTMATTER = /^---\n([\s\S]*?)\n---(\n|$)/;

/** Raw text of a top-level frontmatter field, or undefined when absent or empty. */
function rawField(frontmatter: string, key: string): string | undefined {
  const match = new RegExp(`^${key}:[ \\t]*(.*?)[ \\t]*$`, "m").exec(
    frontmatter,
  );
  const value = match?.[1];
  return value ? value : undefined;
}

/** Sets a top-level frontmatter field (replacing its line, or appending one). */
function setField(frontmatter: string, key: string, value: string): string {
  const line = new RegExp(`^${key}:.*$`, "m");
  return line.test(frontmatter)
    ? frontmatter.replace(line, `${key}: ${value}`)
    : `${frontmatter}\n${key}: ${value}`;
}

/** Applies the article rules to the draft's MDX: guid, date, lastEdit. */
function prepareArticle(
  source: string,
  file: string,
  today: string,
  existing: string | undefined,
): string {
  const match = FRONTMATTER.exec(source);
  if (!match)
    throw new DraftError(
      `${file}: no frontmatter block (--- ... ---) at the top`,
    );
  let frontmatter = match[1]!;
  const existingFrontmatter = existing
    ? FRONTMATTER.exec(existing)?.[1]
    : undefined;

  const guid =
    (existingFrontmatter && rawField(existingFrontmatter, "guid")) ??
    rawField(frontmatter, "guid") ??
    randomUUID();
  const date =
    (existingFrontmatter && rawField(existingFrontmatter, "date")) ??
    rawField(frontmatter, "date") ??
    today;
  frontmatter = setField(frontmatter, "date", date);
  frontmatter = setField(frontmatter, "lastEdit", today);
  frontmatter = setField(frontmatter, "guid", guid);

  const result = `---\n${frontmatter}\n---\n${source.slice(match[0].length)}`;
  const parsed = frontmatterSchema.safeParse(matter(result).data);
  if (!parsed.success) {
    throw new DraftError(
      `${file}: invalid frontmatter:\n` +
        parsed.error.issues
          .map((i) => `  ${i.path.join(".")}: ${i.message}`)
          .join("\n"),
    );
  }
  return result;
}

const CLIENT_ONLY =
  /\buse(State|Effect|LayoutEffect|Reducer|Ref|Context|Memo|Callback|Transition|Id|SyncExternalStore)\s*[<(]|\son[A-Z]\w*=\{/;

/** Adds `"use client"` to components that need the browser (hooks, event handlers). */
function prepareComponent(source: string): string {
  if (/^\s*(["'])use client\1/.test(source) || !CLIENT_ONLY.test(source))
    return source;
  return `"use client";\n\n${source}`;
}

/** The import statement that brings component `name` from `src/app/components/<name>.tsx`. */
function componentImport(name: string, source: string, file: string): string {
  const from = `"~/app/components/${name}"`;
  if (/^export\s+default\b/m.test(source))
    return `import ${name} from ${from};`;
  const named = [
    ...source.matchAll(/^export\s+(?:const|function)\s+([A-Za-z_$][\w$]*)/gm),
  ].map((m) => m[1]!);
  if (named.length === 1) {
    const exported = named[0]!;
    return `import { ${exported === name ? name : `${exported} as ${name}`} } from ${from};`;
  }
  throw new DraftError(
    `${file}: needs a default export or exactly one exported component (found ${named.length})`,
  );
}

/** Adds draft components to `mdxComponents`: imports and map entries, after the existing ones,
 * the draft ones kept in alphabetical order after {@link DRAFT_COMPONENTS_MARKER}. */
export function registerComponents(
  moduleSource: string,
  imports: Map<string, string>,
): string {
  const lines = moduleSource.split("\n");
  const start = lines.findIndex((l) =>
    /^export const mdxComponents = \{\s*$/.test(l),
  );
  const end = lines.findIndex((l, i) => i > start && /^\};?\s*$/.test(l));
  if (start < 0 || end < 0)
    throw new DraftError(`${COMPONENTS_MODULE}: mdxComponents not found`);

  const marker = lines.findIndex(
    (l, i) => i > start && i < end && l === DRAFT_COMPONENTS_MARKER,
  );
  const head = lines.slice(0, start);
  const mapBefore = lines.slice(start + 1, marker < 0 ? end : marker);
  const draftEntries = marker < 0 ? [] : lines.slice(marker + 1, end);
  const tail = lines.slice(end);

  const entryName = (line: string) =>
    /^\s*([A-Za-z_$][\w$]*)\s*:/.exec(line)?.[1];
  const draftNames = new Set(
    draftEntries.map(entryName).filter((n): n is string => !!n),
  );
  const existingNames = new Set(
    mapBefore.map(entryName).filter((n): n is string => !!n),
  );
  for (const name of imports.keys()) {
    if (!existingNames.has(name)) draftNames.add(name);
  }
  const sortedDraft = [...draftNames].sort((a, b) => a.localeCompare(b));

  // Imports: drop the draft components' import lines and re-add them, sorted, after the last
  // remaining import.
  const importName = (line: string) =>
    /^import\s+(?:([A-Za-z_$][\w$]*)|\{\s*(?:[\w$]+\s+as\s+)?([A-Za-z_$][\w$]*)\s*\})\s+from\s+"~\/app\/components\/[^"]+";\s*$/.exec(
      line,
    );
  const draftImportLines = new Map<string, string>();
  const keptHead: string[] = [];
  for (const line of head) {
    const m = importName(line);
    const name = m?.[1] ?? m?.[2];
    if (name && draftNames.has(name) && !existingNames.has(name))
      draftImportLines.set(name, line);
    else keptHead.push(line);
  }
  for (const [name, line] of imports) {
    if (!existingNames.has(name)) draftImportLines.set(name, line);
  }
  const lastImport = keptHead.reduce(
    (last, line, i) => (/^import\s/.test(line) ? i : last),
    -1,
  );
  keptHead.splice(
    lastImport + 1,
    0,
    ...sortedDraft.map((name) => {
      const line = draftImportLines.get(name);
      if (!line)
        throw new DraftError(
          `${COMPONENTS_MODULE}: no import found for ${name}`,
        );
      return line;
    }),
  );

  const result = [
    ...keptHead,
    lines[start]!,
    ...mapBefore,
    ...(sortedDraft.length > 0 ? [DRAFT_COMPONENTS_MARKER] : []),
    ...sortedDraft.map((name) => `  ${name}: ${name},`),
    ...tail,
  ];
  return result.join("\n");
}

type PlannedWrite = { file: string; content: string | Buffer };

export function draftToRepo(
  draftDir: string,
  options: DraftToRepoOptions = {},
): DraftToRepoResult {
  const root = options.root ?? repoRoot;
  const today = options.today ?? localToday();
  const update = options.update ?? false;
  const warnings: string[] = [];
  const manifest = readManifest(draftDir);
  const writes: PlannedWrite[] = [];
  const unchanged: string[] = [];
  const refusals: string[] = [];

  // Article.
  const article = readOneOf(draftDir, ["article.mdx", "article.md"]);
  if (!article)
    throw new DraftError(`${draftDir}: no article.mdx (or article.md)`);
  const articleFile = path.join("articles", `${manifest.slug}.mdx`);
  const existingArticle = existsSync(path.join(root, articleFile))
    ? readFileSync(path.join(root, articleFile), "utf8")
    : undefined;
  if (existingArticle !== undefined && !update) {
    refusals.push(
      `${articleFile} already exists (pass --update to overwrite it)`,
    );
  }
  writes.push({
    file: articleFile,
    content: prepareArticle(
      article.text,
      path.join(draftDir, article.name),
      today,
      existingArticle,
    ),
  });

  // Components.
  const componentsSource = readFileSync(
    path.join(root, COMPONENTS_MODULE),
    "utf8",
  );
  const registered = new Set(
    [
      ...componentsSource.matchAll(/^\s+([A-Za-z_$][\w$]*):\s*[\w$]+,\s*$/gm),
    ].map((m) => m[1]!),
  );
  const imports = new Map<string, string>();
  for (const name of manifest.components ?? []) {
    if (!/^[A-Z][A-Za-z0-9]*$/.test(name)) {
      throw new DraftError(
        `manifest.json: component name must be PascalCase, got "${name}"`,
      );
    }
    const componentsDir = path.join(draftDir, "components");
    const component = readOneOf(componentsDir, [
      `${name}.tsx`,
      `${name}.tsx.txt`,
    ]);
    if (!component)
      throw new DraftError(
        `${componentsDir}: no ${name}.tsx (or ${name}.tsx.txt)`,
      );
    const target = path.join("src", "app", "components", `${name}.tsx`);
    const exists = existsSync(path.join(root, target)) || registered.has(name);
    if (exists && !update) {
      refusals.push(
        `component ${name} already exists (pass --update to overwrite it)`,
      );
    }
    const source = prepareComponent(component.text);
    if (source !== component.text) {
      warnings.push(
        `${name}: added "use client" (it uses hooks or event handlers)`,
      );
    }
    writes.push({ file: target, content: source });
    if (!registered.has(name)) {
      imports.set(
        name,
        componentImport(name, source, path.join(componentsDir, component.name)),
      );
    }
  }
  if (imports.size > 0) {
    writes.push({
      file: COMPONENTS_MODULE,
      content: registerComponents(componentsSource, imports),
    });
  }

  // Images.
  for (const name of manifest.images ?? []) {
    if (name !== path.basename(name) || name.startsWith(".")) {
      throw new DraftError(
        `manifest.json: image must be a plain file name, got "${name}"`,
      );
    }
    const from = path.join(draftDir, "images", name);
    if (!existsSync(from))
      throw new DraftError(`${from}: listed in manifest.json but missing`);
    const bytes = readFileSync(from);
    const target = path.join("public", "images", name);
    const targetPath = path.join(root, target);
    if (existsSync(targetPath)) {
      if (readFileSync(targetPath).equals(bytes)) unchanged.push(target);
      else
        refusals.push(
          `${target} already exists with different contents (rename the image)`,
        );
      continue;
    }
    writes.push({ file: target, content: bytes });
  }

  // Files in the draft that nothing above uses.
  const listedComponents = new Set(
    (manifest.components ?? []).flatMap((n) => [`${n}.tsx`, `${n}.tsx.txt`]),
  );
  const listedImages = new Set(manifest.images ?? []);
  for (const entry of readdirSync(draftDir, { withFileTypes: true })) {
    if (
      entry.isDirectory() &&
      (entry.name === "components" || entry.name === "images")
    ) {
      const listed =
        entry.name === "components" ? listedComponents : listedImages;
      for (const child of readdirSync(path.join(draftDir, entry.name))) {
        if (!listed.has(child)) {
          warnings.push(
            `ignored ${entry.name}/${child}: not listed in manifest.json`,
          );
        }
      }
    } else if (!IGNORED_FILES.has(entry.name) && !DRAFT_FILES.has(entry.name)) {
      warnings.push(`ignored ${entry.name}: not part of the draft layout`);
    }
  }

  if (refusals.length > 0) {
    throw new DraftError(
      `Refusing to write (nothing written):\n  ${refusals.join("\n  ")}`,
    );
  }

  for (const { file, content } of writes) {
    const dest = path.join(root, file);
    mkdirSync(path.dirname(dest), { recursive: true });
    writeFileSync(dest, content);
  }
  const notes = readOneOf(draftDir, ["notes.md"])?.text;
  return { written: writes.map((w) => w.file), unchanged, notes, warnings };
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const args = process.argv.slice(2);
  const update = args.includes("--update");
  const positional = args.filter((a) => a !== "--update");
  if (positional.length !== 1 || positional[0]!.startsWith("-")) {
    console.error("Usage: npm run draft-to-repo -- <draft-dir> [--update]");
    process.exit(1);
  }
  try {
    const result = draftToRepo(path.resolve(positional[0]!), { update });
    for (const warning of result.warnings) console.warn(`warning: ${warning}`);
    console.log(`Wrote ${result.written.length} files:`);
    for (const file of result.written) console.log(`  ${file}`);
    for (const file of result.unchanged)
      console.log(`  ${file} (unchanged, same bytes)`);
    if (result.notes !== undefined) {
      console.log(
        `\nnotes.md (for the pull request description):\n\n${result.notes.trimEnd()}`,
      );
    }
  } catch (error) {
    if (!(error instanceof DraftError)) throw error;
    console.error(error.message);
    process.exit(1);
  }
}
