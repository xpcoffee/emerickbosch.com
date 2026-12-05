/**
 * `check:articles-index`: regenerates `preview-kit/dist/articles-index.json`, reads it back from
 * disk, and asserts it equals `getMarkdownMetadata()` once dates are ISO strings
 * (specs/preview-kit.md).
 */
import { deepStrictEqual } from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { getMarkdownMetadata } from "../src/utils/markdownUtils";
import { articlesIndexPath, buildArticlesIndex, datesToIso } from "./build-articles-index";
import { repoRoot } from "./lib/build";

buildArticlesIndex();
const fromDisk: unknown = JSON.parse(readFileSync(articlesIndexPath, "utf8"));

process.chdir(repoRoot);
const metadata = getMarkdownMetadata();
const expected = datesToIso(metadata);

try {
  deepStrictEqual(fromDisk, expected);
} catch (err) {
  console.error(`${path.relative(repoRoot, articlesIndexPath)} does not match getMarkdownMetadata():`);
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}

const problems: string[] = [];
if (metadata.length === 0) problems.push("getMarkdownMetadata() returned no articles");
for (const entry of fromDisk as Record<string, unknown>[]) {
  for (const key of ["date", "lastEdit"]) {
    const v = entry[key];
    if (typeof v !== "string" || Number.isNaN(Date.parse(v)) || new Date(v).toISOString() !== v) {
      problems.push(`${String(entry.slug)}: ${key} is not an ISO date string (${JSON.stringify(v)})`);
    }
  }
}
if (problems.length > 0) {
  for (const p of problems) console.error(p);
  process.exit(1);
}
console.log(`articles-index.json matches getMarkdownMetadata() (${metadata.length} articles).`);
