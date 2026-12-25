/**
 * The article baseline: one SHA-256 per built article page, over its normalised HTML.
 * Committed as `.baseline/articles.sha256`, in the format `sha256sum` uses.
 */
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { repoRoot } from "./build";
import { normaliseHtml } from "./normalise";

/** Relative to the repo root, with forward slashes so `git show <ref>:<path>` accepts it. */
export const baselinePath = ".baseline/articles.sha256";
export const baselineFile = path.join(repoRoot, baselinePath);

/** File name to normalised HTML, for every article page in an export directory. */
export function readArticlePages(exportDir: string): Map<string, string> {
  const dir = path.join(exportDir, "articles");
  const files = readdirSync(dir).filter((f) => f.endsWith(".html"));
  return new Map(
    files.sort().map((f) => [f, normaliseHtml(readFileSync(path.join(dir, f), "utf8"))]),
  );
}

export function serialiseBaseline(pages: Map<string, string>): string {
  return [...pages]
    .map(([file, html]) => `${createHash("sha256").update(html).digest("hex")}  ${file}\n`)
    .join("");
}

/** File name to hash. */
export function parseBaseline(text: string): Map<string, string> {
  const hashes = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    if (line === "") continue;
    const match = /^([0-9a-f]{64}) {2}(.+)$/.exec(line);
    if (!match?.[1] || !match[2]) throw new Error(`Invalid line in ${baselinePath}: ${line}`);
    hashes.set(match[2], match[1]);
  }
  return hashes;
}
