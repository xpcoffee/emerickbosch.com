/**
 * Shows how the article HTML differs from another commit: `npm run diff:articles [-- <ref>]`.
 * Without a ref it compares with the point where this branch left `origin/master`.
 *
 * Builds that commit in a temporary worktree and groups identical changes, so a header change
 * is shown once with the number of pages it affects. Informational: `check:baseline` is what
 * fails. In GitHub Actions the result also goes to the job summary.
 */
import { execFileSync, spawnSync } from "node:child_process";
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { baselinePath, readArticlePages, serialiseBaseline } from "./lib/baseline";
import { ensureBuild, outDir, repoRoot } from "./lib/build";

const MAX_GROUPS = 40;
const MAX_LINE = 400;
const MAX_LINES_PER_GROUP = 30;

const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: repoRoot, encoding: "utf8" }).trim();

function report(markdown: string): void {
  console.log(`\n${markdown}`);
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) appendFileSync(summary, `${markdown}\n`);
}

/** The baseline committed at `commit`, or undefined if it has none. */
function committedBaseline(commit: string): string | undefined {
  const result = spawnSync("git", ["show", `${commit}:${baselinePath}`], {
    cwd: repoRoot,
    encoding: "utf8",
  });
  return result.status === 0 ? result.stdout : undefined;
}

function buildPagesAt(commit: string, temp: string): Map<string, string> {
  const worktree = path.join(temp, "worktree");
  git("worktree", "add", "--detach", worktree, commit);
  try {
    const run = (command: string, args: string[]) =>
      execFileSync(command, args, {
        cwd: worktree,
        stdio: ["ignore", "ignore", "inherit"],
        env: { ...process.env, SKIP_ENV_VALIDATION: "1" },
      });
    // Installs rather than linking this checkout's node_modules: the commit may have other
    // dependencies, and webpack names chunks differently when node_modules is a symlink.
    run("npm", ["ci", "--prefer-offline"]);
    run("npm", ["run", "build"]);
    return readArticlePages(path.join(worktree, "out"));
  } finally {
    git("worktree", "remove", "--force", worktree);
  }
}

/** One tag or piece of text per line, so a diff points at the element that changed. */
const splitTags = (html: string) => html.replace(/(<[^>]*>)/g, "\n$1\n").replace(/\n+/g, "\n");

/**
 * Next repeats the page as data in `self.__next_f.push` scripts. Those change along with the
 * visible HTML and are unreadable, so they are left out of the diff.
 */
const withoutPageData = (html: string) =>
  html.replace(/<script>(?:(?!<\/script>)[\s\S])*?__next_f[\s\S]*?<\/script>/g, "");

/** The changed lines of each hunk between two pages. */
function hunks(before: string, after: string, temp: string): string[] {
  const dir = path.join(temp, "diff");
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "before"), splitTags(before));
  writeFileSync(path.join(dir, "after"), splitTags(after));
  const result = spawnSync(
    "git",
    ["diff", "--no-index", "--no-color", "--no-ext-diff", "--text", "-U0", "before", "after"],
    { cwd: dir, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
  );
  // 0 is "no differences" and 1 is "differences"; anything else is an error.
  if (result.status !== 0 && result.status !== 1) {
    throw new Error(`git diff failed: ${result.stderr}`);
  }
  return result.stdout
    .split(/^@@.*\n/m)
    .slice(1)
    .map((hunk) => hunk.trimEnd());
}

function shorten(hunk: string): string {
  const lines = hunk.split("\n");
  const shown = lines
    .slice(0, MAX_LINES_PER_GROUP)
    .map((line) => (line.length > MAX_LINE ? `${line.slice(0, MAX_LINE)}…` : line));
  if (lines.length > shown.length) shown.push(`… ${lines.length - shown.length} more lines`);
  return shown.join("\n");
}

const count = (n: number) => `${n} ${n === 1 ? "page" : "pages"}`;

const ref = process.argv[2] ?? git("merge-base", "HEAD", "origin/master");
const commit = git("rev-parse", "--verify", `${ref}^{commit}`);
const title = `## Article HTML compared with ${commit.slice(0, 7)}`;

ensureBuild();
const after = readArticlePages(outDir);

if (committedBaseline(commit) === serialiseBaseline(after)) {
  report(`${title}\n\nNo article pages changed.`);
  process.exit(0);
}

const temp = mkdtempSync(path.join(tmpdir(), "diff-articles-"));
try {
  console.log(`Building ${commit.slice(0, 7)} to compare with...`);
  const before = buildPagesAt(commit, temp);

  const added = [...after.keys()].filter((file) => !before.has(file));
  const removed = [...before.keys()].filter((file) => !after.has(file));
  const groups = new Map<string, Set<string>>();
  const dataOnly: string[] = [];
  let changed = 0;
  for (const [file, html] of after) {
    const old = before.get(file);
    if (old === undefined || old === html) continue;
    changed++;
    const found = hunks(withoutPageData(old), withoutPageData(html), temp);
    if (found.length === 0) dataOnly.push(file);
    for (const hunk of found) groups.set(hunk, (groups.get(hunk) ?? new Set()).add(file));
  }

  const names = (files: Iterable<string>) => [...files].map((f) => `\`${f}\``).join(", ");
  const parts = [
    title,
    `${count(changed)} changed, ${added.length} added, ${removed.length} removed.`,
  ];
  if (added.length > 0) parts.push(`Added: ${names(added)}`);
  if (removed.length > 0) parts.push(`Removed: ${names(removed)}`);
  if (dataOnly.length > 0) {
    parts.push(`Only the embedded Next.js page data changed: ${names(dataOnly)}`);
  }
  const sorted = [...groups].sort((a, b) => b[1].size - a[1].size);
  for (const [hunk, files] of sorted.slice(0, MAX_GROUPS)) {
    const where = files.size <= 3 ? names(files) : count(files.size);
    parts.push(`**${where}**\n\n~~~~~~diff\n${shorten(hunk)}\n~~~~~~`);
  }
  if (sorted.length > MAX_GROUPS) {
    parts.push(`${sorted.length - MAX_GROUPS} more distinct changes are not shown.`);
  }
  report(parts.join("\n\n"));
} finally {
  rmSync(temp, { recursive: true, force: true });
}
