/**
 * `check:kit-smoke`: builds the preview kit and, in Chromium (Playwright), renders every
 * `articles/*.mdx` through `window.SiteKit.renderArticle`. Each render must return no errors,
 * log no console/page errors, and produce an `article h1` whose text equals the frontmatter title
 * (specs/preview-kit.md). It also exercises the rest of the API: `renderListItem` for every
 * article (card links to `/articles/<slug>` and shows the title) and `compileComponent` (a draft
 * using an allowed import compiles and renders; a disallowed import is reported).
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { chromium } from "playwright";
import { buildKit, kitCssPath, kitJsPath } from "./build-kit";
import { repoRoot } from "./lib/build";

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

await buildKit();

const browser = await chromium.launch();
const problems: string[] = [];
try {
  const page = await browser.newPage();
  let current = "(loading kit)";
  page.on("console", (msg) => {
    if (msg.type() === "error") problems.push(`${current}: console error: ${msg.text()}`);
  });
  page.on("pageerror", (err) => problems.push(`${current}: page error: ${err.message}`));

  await page.setContent("<!DOCTYPE html><html><head></head><body></body></html>");
  await page.addStyleTag({ path: kitCssPath });
  await page.addScriptTag({ path: kitJsPath });

  for (const article of articles) {
    current = `articles/${article.slug}.mdx`;
    const result = await page.evaluate(async ({ source, frontmatter, slug }) => {
      const target = document.createElement("div");
      document.body.replaceChildren(target);
      const { errors } = await window.SiteKit.renderArticle({ target, source, frontmatter });
      const h1 = target.querySelector("article h1");

      const listTarget = document.createElement("div");
      document.body.appendChild(listTarget);
      window.SiteKit.renderListItem({ target: listTarget, frontmatter, slug });
      const link = listTarget.querySelector("ul > li > a");
      return {
        errors,
        h1: h1?.textContent ?? null,
        listHref: link?.getAttribute("href") ?? null,
        listText: link?.textContent ?? "",
      };
    }, article);

    for (const e of result.errors) problems.push(`${current}: render error: ${e}`);
    if (result.h1 === null) {
      problems.push(`${current}: no <article><h1> rendered`);
    } else if (result.h1.trim() !== article.frontmatter.title) {
      problems.push(
        `${current}: h1 is ${JSON.stringify(result.h1)}, expected ${JSON.stringify(article.frontmatter.title)}`,
      );
    }
    if (result.listHref !== `/articles/${article.slug}`) {
      problems.push(
        `${current}: renderListItem link href is ${JSON.stringify(result.listHref)}, expected "/articles/${article.slug}"`,
      );
    }
    if (!result.listText.includes(article.frontmatter.title)) {
      problems.push(`${current}: renderListItem card does not show the title`);
    }
  }

  current = "compileComponent";
  const compiled = await page.evaluate(async () => {
    const ok = `import React from "react";
import Card from "~/app/components/Card";
type Props = { label: string };
export default function Hello({ label }: Props) {
  return <span data-hello="">{label}</span>;
}
void Card;`;
    const Hello = window.SiteKit.compileComponent(ok);
    const target = document.createElement("div");
    document.body.replaceChildren(target);
    const { errors } = await window.SiteKit.renderArticle({
      target,
      source: '<Hello label="hi from draft" />',
      frontmatter: { title: "Draft" },
      components: { Hello: ok },
    });
    let disallowed: string | null = null;
    try {
      window.SiteKit.compileComponent(
        `import fs from "fs";\nexport default () => <p>{String(fs)}</p>;`,
      );
    } catch (err) {
      disallowed = err instanceof Error ? err.message : String(err);
    }
    return {
      isComponent: typeof Hello === "function",
      errors,
      text: target.querySelector("[data-hello]")?.textContent ?? null,
      disallowed,
    };
  });
  if (!compiled.isComponent) problems.push("compileComponent did not return a function component");
  for (const e of compiled.errors) problems.push(`compileComponent: render error: ${e}`);
  if (compiled.text !== "hi from draft") {
    problems.push(`compileComponent: draft rendered ${JSON.stringify(compiled.text)}`);
  }
  if (!compiled.disallowed?.includes('Cannot import "fs"')) {
    problems.push(
      `compileComponent: disallowed import not rejected (${JSON.stringify(compiled.disallowed)})`,
    );
  }
} finally {
  await browser.close();
}

if (problems.length > 0) {
  console.error("Preview kit smoke test failed:");
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(
  `Rendered ${articles.length} articles through SiteKit with no errors; h1 matches each title; ` +
    `renderListItem and compileComponent work.`,
);
