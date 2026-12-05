/**
 * Compares normalised `out/articles/*.html` with `.baseline/articles/`. Rebuilds if needed.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { ensureBuild, outDir, repoRoot } from "./lib/build";
import { normaliseHtml } from "./lib/normalise";

const baselineDir = path.join(repoRoot, ".baseline", "articles");
if (!existsSync(baselineDir)) {
  console.error("No baseline at .baseline/articles/. Run `npm run snapshot` to create it.");
  process.exit(1);
}

ensureBuild();

const builtDir = path.join(outDir, "articles");
const htmlIn = (dir: string) => new Set(readdirSync(dir).filter((f) => f.endsWith(".html")));
const built = htmlIn(builtDir);
const baseline = htmlIn(baselineDir);

const problems: string[] = [];
for (const file of baseline) {
  if (!built.has(file)) problems.push(`missing from build: ${file}`);
}
for (const file of built) {
  if (!baseline.has(file)) {
    problems.push(`not in baseline: ${file}`);
    continue;
  }
  const actual = normaliseHtml(readFileSync(path.join(builtDir, file), "utf8"));
  // Baseline files were normalised when snapshotted; normalising again picks up hash patterns
  // the normaliser learned since (it is idempotent).
  const expected = normaliseHtml(readFileSync(path.join(baselineDir, file), "utf8"));
  if (actual !== expected) problems.push(`differs: ${file}`);
}

if (problems.length > 0) {
  console.error(`Article HTML differs from .baseline/articles/ (${problems.length}):`);
  for (const p of [...problems].sort()) console.error(`  ${p}`);
  console.error("If the change is intended, refresh with `npm run snapshot`.");
  process.exit(1);
}
console.log(`Baseline matches: ${built.size} article pages.`);
