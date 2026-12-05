/**
 * `check:kit-loads`: builds the preview kit, opens a blank page in Chromium (Playwright), loads
 * `kit.js` and `kit.css`, and asserts `window.SiteKit.renderArticle` exists with no console
 * errors (specs/preview-kit.md).
 */
import path from "node:path";
import { chromium } from "playwright";
import { buildKit, kitCssPath, kitJsPath } from "./build-kit";
import { repoRoot } from "./lib/build";

const version = await buildKit();

const browser = await chromium.launch();
const problems: string[] = [];
try {
  const page = await browser.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") problems.push(`console error: ${msg.text()}`);
  });
  page.on("pageerror", (err) => problems.push(`page error: ${err.message}`));

  await page.setContent(
    "<!DOCTYPE html><html><head></head><body></body></html>",
  );
  await page.addStyleTag({ path: kitCssPath });
  await page.addScriptTag({ path: kitJsPath });

  const api = await page.evaluate(() => {
    const kit = (window as unknown as { SiteKit?: Record<string, unknown> })
      .SiteKit;
    return {
      renderArticle: typeof kit?.renderArticle,
      version: kit?.version,
      cssRules: Array.from(document.styleSheets).reduce(
        (n, s) => n + s.cssRules.length,
        0,
      ),
    };
  });

  if (api.renderArticle !== "function") {
    problems.push(
      `window.SiteKit.renderArticle is ${api.renderArticle}, expected a function`,
    );
  }
  if (api.version !== version) {
    problems.push(
      `window.SiteKit.version is ${JSON.stringify(api.version)}, expected ${version}`,
    );
  }
  if (api.cssRules === 0) problems.push("kit.css loaded no CSS rules");
} finally {
  await browser.close();
}

const rel = (p: string) => path.relative(repoRoot, p);
if (problems.length > 0) {
  console.error(
    `${rel(kitJsPath)} / ${rel(kitCssPath)} failed to load cleanly:`,
  );
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(
  `kit.js and kit.css load cleanly; window.SiteKit.renderArticle exists (version ${version}).`,
);
