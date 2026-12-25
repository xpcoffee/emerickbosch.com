/**
 * Compares the hashes of the built article pages with `.baseline/articles.sha256`. Rebuilds if
 * needed. `npm run diff:articles` shows what changed in the HTML.
 */
import { existsSync, readFileSync } from "node:fs";
import {
  baselineFile,
  baselinePath,
  parseBaseline,
  readArticlePages,
  serialiseBaseline,
} from "./lib/baseline";
import { ensureBuild, outDir } from "./lib/build";

if (!existsSync(baselineFile)) {
  console.error(`No baseline at ${baselinePath}. Run \`npm run snapshot\` to create it.`);
  process.exit(1);
}

ensureBuild();

const built = parseBaseline(serialiseBaseline(readArticlePages(outDir)));
const baseline = parseBaseline(readFileSync(baselineFile, "utf8"));

const problems: string[] = [];
for (const file of baseline.keys()) {
  if (!built.has(file)) problems.push(`missing from build: ${file}`);
}
for (const [file, hash] of built) {
  if (!baseline.has(file)) problems.push(`not in baseline: ${file}`);
  else if (baseline.get(file) !== hash) problems.push(`differs: ${file}`);
}

if (problems.length > 0) {
  console.error(`Article HTML differs from ${baselinePath} (${problems.length}):`);
  for (const p of problems.sort()) console.error(`  ${p}`);
  console.error("See what changed with `npm run diff:articles`.");
  console.error("If the change is intended, run `npm run snapshot` and commit the result.");
  process.exit(1);
}
console.log(`Baseline matches: ${built.size} article pages.`);
