/**
 * Writes `preview-kit/dist/articles-index.json`: the result of `getMarkdownMetadata()` with
 * dates as ISO strings, bundled into the preview kit in place of `fs` reads
 * (specs/preview-kit.md).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getMarkdownMetadata } from "../src/utils/markdownUtils";
import { repoRoot } from "./lib/build";

export const articlesIndexPath = path.join(repoRoot, "preview-kit", "dist", "articles-index.json");

/** Replaces every `Date` (at any depth) with its ISO string; leaves other values as they are. */
export function datesToIso(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(datesToIso);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, datesToIso(v)]));
  }
  return value;
}

/** Builds the index from `articles/` (resolved against the repo root) and writes it. */
export function buildArticlesIndex(): unknown {
  // markdownUtils reads the relative `articles` directory.
  process.chdir(repoRoot);
  const index = datesToIso(getMarkdownMetadata());
  mkdirSync(path.dirname(articlesIndexPath), { recursive: true });
  writeFileSync(articlesIndexPath, `${JSON.stringify(index, null, 2)}\n`);
  return index;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const index = buildArticlesIndex() as unknown[];
  console.log(
    `Wrote ${path.relative(repoRoot, articlesIndexPath)} (${index.length} articles).`,
  );
}
