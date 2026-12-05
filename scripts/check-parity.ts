/**
 * `check:parity`: for every `articles/*.mdx`, compares the visible text of `main` rendered by the
 * preview kit (`window.SiteKit.renderArticle`) with `main` of the real build
 * `out/articles/<slug>.html` (specs/preview-kit.md). Only whitespace is normalised; the spec
 * allows no other differences.
 *
 * The built page is served from `out/` over HTTP with JavaScript disabled, so its own CSS applies
 * (visible text depends on CSS) and the text is the static export, not a client re-render.
 * The kit render happens in a page with `kit.css` loaded. Both use `innerText` in Chromium.
 */
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import matter from "gray-matter";
import { chromium } from "playwright";
import { buildKit, kitCssPath, kitJsPath } from "./build-kit";
import { ensureBuild, outDir, repoRoot } from "./lib/build";

type Article = {
  slug: string;
  source: string;
  frontmatter: Record<string, unknown> & { title: string };
};

const articlesDir = path.join(repoRoot, "articles");
const articles: Article[] = readdirSync(articlesDir)
  .filter((f) => f.endsWith(".mdx"))
  .sort()
  .map((file) => {
    const { data, content } = matter(readFileSync(path.join(articlesDir, file), "utf8"));
    return {
      slug: file.replace(/\.mdx$/, ""),
      source: content,
      frontmatter: data as Article["frontmatter"],
    };
  });

/** Collapses every run of whitespace to one space and trims. */
const normaliseText = (text: string) => text.replace(/\s+/g, " ").trim();

const contentTypes: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ico": "image/x-icon",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
};

/** Minimal static file server for `out/`. */
function serveOut() {
  const server = createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname);
    let file = path.join(outDir, urlPath);
    if (!file.startsWith(outDir)) {
      res.writeHead(403).end();
      return;
    }
    if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, "index.html");
    else if (!existsSync(file) && existsSync(`${file}.html`)) file = `${file}.html`;
    if (!existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      "content-type": contentTypes[path.extname(file)] ?? "application/octet-stream",
    });
    createReadStream(file).pipe(res);
  });
  return new Promise<{ origin: string; close: () => void }>((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address() as AddressInfo;
      resolve({ origin: `http://127.0.0.1:${port}`, close: () => server.close() });
    });
  });
}

ensureBuild();
for (const article of articles) {
  const built = path.join(outDir, "articles", `${article.slug}.html`);
  if (!existsSync(built)) {
    console.error(`Missing ${path.relative(repoRoot, built)}; run \`npm run build\`.`);
    process.exit(1);
  }
}
await buildKit();

/** First differing position, shown with some context on both sides. */
function describeDiff(kit: string, site: string): string {
  let i = 0;
  while (i < kit.length && i < site.length && kit[i] === site[i]) i++;
  const from = Math.max(0, i - 60);
  return (
    `first difference at char ${i} (kit ${kit.length} chars, site ${site.length} chars)\n` +
    `      site: …${JSON.stringify(site.slice(from, i + 80))}\n` +
    `      kit:  …${JSON.stringify(kit.slice(from, i + 80))}`
  );
}

const server = await serveOut();
const browser = await chromium.launch();
const problems: string[] = [];
try {
  const sitePage = await (await browser.newContext({ javaScriptEnabled: false })).newPage();

  const kitPage = await browser.newPage();
  let current = "(loading kit)";
  kitPage.on("pageerror", (err) => problems.push(`${current}: kit page error: ${err.message}`));
  await kitPage.setContent("<!DOCTYPE html><html><head></head><body></body></html>");
  await kitPage.addStyleTag({ path: kitCssPath });
  await kitPage.addScriptTag({ path: kitJsPath });

  for (const article of articles) {
    current = `articles/${article.slug}.mdx`;

    const response = await sitePage.goto(`${server.origin}/articles/${article.slug}.html`);
    if (!response?.ok()) {
      problems.push(`${current}: built page returned ${response?.status()}`);
      continue;
    }
    const siteMains = await sitePage.locator("main").evaluateAll((els) =>
      els.map((el) => (el as HTMLElement).innerText),
    );

    const kit = await kitPage.evaluate(async ({ source, frontmatter }) => {
      const target = document.createElement("div");
      document.body.replaceChildren(target);
      const { errors } = await window.SiteKit.renderArticle({ target, source, frontmatter });
      const mains = Array.from(target.querySelectorAll("main")).map((el) => el.innerText);
      return { errors, mains };
    }, article);

    for (const e of kit.errors) problems.push(`${current}: kit render error: ${e}`);
    if (siteMains.length !== 1 || kit.mains.length !== 1) {
      problems.push(
        `${current}: expected one <main> (site has ${siteMains.length}, kit has ${kit.mains.length})`,
      );
      continue;
    }
    const siteText = normaliseText(siteMains[0]!);
    const kitText = normaliseText(kit.mains[0]!);
    if (siteText !== kitText) {
      problems.push(`${current}: main text differs: ${describeDiff(kitText, siteText)}`);
    }
  }
} finally {
  await browser.close();
  server.close();
}

if (problems.length > 0) {
  console.error("Preview kit parity check failed:");
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(
  `Visible text of <main> matches the built page for all ${articles.length} articles ` +
    `(whitespace-normalised).`,
);
