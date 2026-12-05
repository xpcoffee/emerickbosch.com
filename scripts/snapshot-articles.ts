/**
 * Copies `out/articles/*.html` into `.baseline/articles/`, normalising build hashes.
 * Run with `npm run snapshot` only when a change is expected to alter article HTML.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { ensureBuild, outDir, repoRoot } from "./lib/build";
import { normaliseHtml } from "./lib/normalise";

ensureBuild();

const source = path.join(outDir, "articles");
const target = path.join(repoRoot, ".baseline", "articles");
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });

const files = readdirSync(source).filter((f) => f.endsWith(".html"));
for (const file of files) {
  const html = readFileSync(path.join(source, file), "utf8");
  writeFileSync(path.join(target, file), normaliseHtml(html));
}
console.log(`Snapshotted ${files.length} article pages into .baseline/articles/`);
