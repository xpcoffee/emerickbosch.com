/**
 * Every class used in a `className="..."` attribute in `articles/*.mdx` must appear as a
 * selector in the built CSS (`out/_next/static/css/*.css`) (specs/content-model.md).
 * Fenced and inline code is ignored: it is rendered as text, not as JSX.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { ensureBuild, outDir, repoRoot } from "./lib/build";

ensureBuild();

const cssDir = path.join(outDir, "_next", "static", "css");
const cssFiles = existsSync(cssDir) ? readdirSync(cssDir).filter((f) => f.endsWith(".css")) : [];
if (cssFiles.length === 0) {
  console.error("No built CSS in out/_next/static/css/. Run `SKIP_ENV_VALIDATION=1 npm run build`.");
  process.exit(1);
}
const css = cssFiles.map((f) => readFileSync(path.join(cssDir, f), "utf8")).join("\n");

/** Escapes a class name the way it appears in a CSS selector (e.g. `md:flex` -> `md\:flex`). */
const cssEscape = (name: string) => name.replace(/[^a-zA-Z0-9_-]/g, (c) => `\\${c}`);
const regexEscape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const hasSelector = (name: string) =>
  new RegExp(`\\.${regexEscape(cssEscape(name))}(?![a-zA-Z0-9_\\\\-])`).test(css);

const stripCode = (source: string) =>
  source
    .replace(/^(\s*)(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1\2[^\n]*$/gm, "")
    .replace(/`[^`\n]*`/g, "");

const articlesDir = path.join(repoRoot, "articles");
const missing = new Map<string, Set<string>>();
let checked = 0;

for (const file of readdirSync(articlesDir).filter((f) => f.endsWith(".mdx")).sort()) {
  const source = stripCode(readFileSync(path.join(articlesDir, file), "utf8"));
  for (const match of source.matchAll(/className="([^"]*)"/g)) {
    for (const name of (match[1] ?? "").split(/\s+/).filter(Boolean)) {
      checked++;
      if (hasSelector(name)) continue;
      const files = missing.get(name) ?? new Set<string>();
      files.add(`articles/${file}`);
      missing.set(name, files);
    }
  }
}

if (missing.size > 0) {
  console.error(`Classes used in articles but missing from built CSS (${missing.size}):`);
  for (const [name, files] of [...missing].sort(([a], [b]) => a.localeCompare(b))) {
    console.error(`  ${name}: ${[...files].join(", ")}`);
  }
  console.error("Add ./articles/**/*.mdx to tailwind.config.ts content, then rebuild.");
  process.exit(1);
}
console.log(`All ${checked} class usages in articles are present in built CSS.`);
