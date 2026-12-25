/**
 * Writes the hash of every built article page to `.baseline/articles.sha256`.
 * Run with `npm run snapshot` only when a change is expected to alter article HTML: committing
 * the result is how a change is accepted.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { baselineFile, baselinePath, readArticlePages, serialiseBaseline } from "./lib/baseline";
import { ensureBuild, outDir } from "./lib/build";

ensureBuild();

const pages = readArticlePages(outDir);
mkdirSync(path.dirname(baselineFile), { recursive: true });
writeFileSync(baselineFile, serialiseBaseline(pages));
console.log(`Wrote the hashes of ${pages.size} article pages to ${baselinePath}`);
