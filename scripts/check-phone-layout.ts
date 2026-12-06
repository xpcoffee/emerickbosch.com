/**
 * `check:phone-layout`: at phone width (Playwright's iPhone 13: 390px, mobile viewport), the page
 * must not be wider than the screen. Checks every built article page in `out/` and the same
 * articles, plus the sample draft, rendered through the preview kit, so the preview's phone view
 * and the real site are held to the same rule.
 *
 * "Not wider" means: the layout grid's single column, and `<main>`, fit inside the viewport.
 * Wide content (code blocks, tables, big images) must scroll or shrink inside the column instead
 * of stretching it.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { chromium, devices, type Page } from "playwright";
import { buildKit, kitCssPath, kitJsPath } from "./build-kit";
import { ensureBuild, outDir, repoRoot } from "./lib/build";
import { serveStatic } from "./lib/serve";

type Source = { name: string; source: string; frontmatter: Record<string, unknown> };

const read = (file: string, name: string): Source => {
  const { data, content } = matter(readFileSync(file, "utf8"));
  return { name, source: content, frontmatter: data };
};
const articlesDir = path.join(repoRoot, "articles");
const articles = readdirSync(articlesDir)
  .filter((f) => f.endsWith(".mdx"))
  .sort()
  .map((f) => ({ slug: f.replace(/\.mdx$/, ""), ...read(path.join(articlesDir, f), `articles/${f}`) }));
const fixtureDir = path.join(repoRoot, "preview-kit/fixtures/sample-draft");
const fixture = read(path.join(fixtureDir, "article.mdx"), "sample draft");
const fixtureComponents = Object.fromEntries(
  (JSON.parse(readFileSync(path.join(fixtureDir, "manifest.json"), "utf8")).components as string[]).map(
    (name) => [name, readFileSync(path.join(fixtureDir, "components", `${name}.tsx`), "utf8")],
  ),
);

ensureBuild();
await buildKit();

/** Widths that must fit in the viewport, measured in the page. */
const measure = (page: Page) =>
  page.evaluate(() => {
    const grid = document.querySelector("#app-layout > div");
    const main = document.querySelector("main");
    return {
      viewport: window.innerWidth,
      column: grid ? parseFloat(getComputedStyle(grid).gridTemplateColumns) : NaN,
      mainRight: main ? Math.round(main.getBoundingClientRect().right) : NaN,
    };
  });

const problems: string[] = [];
const check = (name: string, m: { viewport: number; column: number; mainRight: number }) => {
  if (!(m.column <= m.viewport + 1)) problems.push(`${name}: layout column is ${Math.round(m.column)}px on a ${m.viewport}px screen`);
  if (!(m.mainRight <= m.viewport + 1)) problems.push(`${name}: <main> ends at ${m.mainRight}px on a ${m.viewport}px screen`);
};

const server = await serveStatic(outDir);
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ ...devices["iPhone 13"] });

  const sitePage = await context.newPage();
  for (const a of articles) {
    await sitePage.goto(`${server.origin}/articles/${a.slug}.html`);
    check(`site ${a.slug}`, await measure(sitePage));
  }

  const kitPage = await context.newPage();
  kitPage.on("pageerror", (err) => problems.push(`kit page error: ${err.message}`));
  await kitPage.setContent(
    '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>',
  );
  await kitPage.addStyleTag({ path: kitCssPath });
  await kitPage.addScriptTag({ path: kitJsPath });
  for (const s of [...articles, { ...fixture, components: fixtureComponents }] as (Source & {
    components?: Record<string, string>;
  })[]) {
    const errors = await kitPage.evaluate(async ({ source, frontmatter, components }) => {
      const target = document.createElement("div");
      document.body.replaceChildren(target);
      return (await window.SiteKit.renderArticle({ target, source, frontmatter: frontmatter as never, components })).errors;
    }, s);
    for (const e of errors) problems.push(`kit ${s.name}: render error: ${e}`);
    check(`kit ${s.name}`, await measure(kitPage));
  }
} finally {
  await browser.close();
  server.close();
}

if (problems.length > 0) {
  console.error("Phone layout check failed:");
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`At 390px every article fits the screen, on the built site and in the preview kit (${articles.length} articles + sample draft).`);
