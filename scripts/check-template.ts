/**
 * `check:template` (specs/article-template.md): assembles the article template artifact for the
 * fixture draft `preview-kit/fixtures/sample-draft/`, serves it from a local static server that
 * sends the artifact viewer's Content-Security-Policy as a header, and opens it in Chromium.
 *
 * Asserts: no console errors, no CSP violations, the page reaches its ready state with no listed
 * problems, h1 equals the frontmatter title, the draft component rendered (and reacts to a click),
 * the image loaded, the home card / raw MDX / frontmatter views and the theme and width controls
 * work, the draft also loads from the fallback names (article.md, components/<Name>.tsx.txt), and
 * the template's Tailwind CDN config matches the site config. Saves a screenshot to
 * `preview-kit/fixtures/sample-draft.png` (gitignored).
 *
 * The Tailwind Play CDN is a network dependency: when it is unreachable the check still passes on
 * kit.css styling, ignores the CDN's own load error, and prints a warning.
 */
import { isDeepStrictEqual } from "node:util";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import matter from "gray-matter";
import { chromium, type Page } from "playwright";
import loadConfig from "tailwindcss/loadConfig";
import { assembleArtifact, readManifest, templatePath, useViewerNames } from "./assemble-artifact";
import { buildKit, KIT_DARK_MODE } from "./build-kit";
import { repoRoot } from "./lib/build";
import { serveStatic } from "./lib/serve";

const draftDir = path.join(repoRoot, "preview-kit", "fixtures", "sample-draft");
const screenshotPath = path.join(repoRoot, "preview-kit", "fixtures", "sample-draft.png");
const TAILWIND_CDN = "cdn.tailwindcss.com";

/** The artifact viewer's CSP (specs/article-template.md, "Artifact constraints").
 * `'unsafe-eval'` is needed by the kit (MDX `evaluate` and draft components run compiled code). */
const CDNS = "https://cdn.jsdelivr.net/npm/ https://unpkg.com https://cdnjs.cloudflare.com";
export const ARTIFACT_CSP = [
  "default-src 'none'",
  `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${CDNS} https://${TAILWIND_CDN}`,
  `style-src 'self' 'unsafe-inline' ${CDNS} https://${TAILWIND_CDN}`,
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self'",
  "frame-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

const problems: string[] = [];
const warnings: string[] = [];
const fail = (message: string) => problems.push(message);

// The template's Tailwind CDN config must match the site's theme plus the kit's dark mode.
{
  const html = readFileSync(templatePath, "utf8");
  const match =
    /<script type="application\/json" id="tpl-tailwind-config">([\s\S]*?)<\/script>/.exec(html);
  if (!match) {
    fail("preview-kit/template/index.html has no #tpl-tailwind-config script");
  } else {
    const actual = JSON.parse(match[1]!) as unknown;
    const site = loadConfig(path.join(repoRoot, "tailwind.config.ts"));
    const expected = {
      darkMode: KIT_DARK_MODE,
      theme: site.theme,
      corePlugins: { preflight: false },
    };
    if (!isDeepStrictEqual(JSON.parse(JSON.stringify(expected)), actual)) {
      fail(
        "Tailwind CDN config in the template differs from tailwind.config.ts + kit dark mode:\n" +
          `      expected ${JSON.stringify(expected)}\n      got      ${JSON.stringify(actual)}`,
      );
    }
  }
}

const manifest = readManifest(draftDir);
const { data: frontmatter } = matter(readFileSync(path.join(draftDir, "article.mdx"), "utf8"));
const title = String(frontmatter.title);

await buildKit();
const artifactDir = mkdtempSync(path.join(tmpdir(), "article-template-"));
assembleArtifact(draftDir, artifactDir);
const server = await serveStatic(artifactDir, { "content-security-policy": ARTIFACT_CSP });

let cdnReachable = true;
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const consoleErrors: { text: string; url: string }[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push({ text: msg.text(), url: msg.location().url });
  });
  page.on("pageerror", (err) => fail(`page error: ${err.message}`));
  page.on("requestfailed", (req) => {
    if (new URL(req.url()).host === TAILWIND_CDN) cdnReachable = false;
    else fail(`request failed: ${req.url()} (${req.failure()?.errorText})`);
  });
  page.on("response", (res) => {
    if (res.status() >= 400) {
      if (new URL(res.url()).host === TAILWIND_CDN) cdnReachable = false;
      else fail(`HTTP ${res.status()}: ${res.url()}`);
    }
  });
  await page.addInitScript(() => {
    const w = window as unknown as { __csp: string[] };
    w.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => {
      w.__csp.push(`${e.violatedDirective} blocked ${e.blockedURI || "(inline)"}`);
    });
  });

  await page.goto(`${server.origin}/index.html`);
  await page.waitForFunction(
    () => document.documentElement.getAttribute("data-preview-state") !== "loading",
    undefined,
    { timeout: 30_000 },
  );

  const state = await page.getAttribute("html", "data-preview-state");
  if (state !== "ready") {
    const listed = await page.locator("#tpl-errors").innerText();
    fail(`preview state is ${state}; error panel:\n      ${listed.replace(/\n/g, "\n      ")}`);
  }

  // Article: title, component, image.
  // textContent: the site shows headings in lowercase with CSS, which innerText would follow.
  const h1 = ((await page.locator("#tpl-article article h1").textContent()) ?? "").trim();
  if (h1 !== title) fail(`h1 is ${JSON.stringify(h1)}, expected ${JSON.stringify(title)}`);

  const checklist = page.locator("#tpl-article [data-review-checklist]");
  if ((await checklist.count()) !== 1) {
    fail("ReviewChecklist component did not render");
  } else {
    const before = await checklist.locator("[aria-live]").innerText();
    await checklist.getByRole("checkbox").first().click();
    const after = await checklist.locator("[aria-live]").innerText();
    if (!/^0 of \d+ checked$/.test(before) || !/^1 of \d+ checked$/.test(after)) {
      fail(`ReviewChecklist did not react to a click (${JSON.stringify(before)} -> ${JSON.stringify(after)})`);
    }
    await checklist.getByRole("checkbox").first().click();
  }

  for (const image of manifest.images ?? []) {
    const loaded = await page
      .locator(`#tpl-article img[src="images/${image}"]`)
      .evaluateAll((els) =>
        els.map((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0),
      );
    if (loaded.length === 0) fail(`image images/${image} is not in the article`);
    else if (!loaded.every(Boolean)) fail(`image images/${image} did not load`);
  }
  const logoLoaded = await page
    .locator("#tpl-article #app-layout img")
    .first()
    .evaluate((el) => (el as HTMLImageElement).naturalWidth > 0);
  if (!logoLoaded) fail("site logo in the layout did not load");

  // Toolbar: meta.
  const slug = await page.locator("#tpl-slug").innerText();
  if (slug !== manifest.slug) fail(`toolbar slug is ${JSON.stringify(slug)}, expected ${manifest.slug}`);
  const version = await page.locator("#tpl-version").innerText();
  const kitVersion = await page.evaluate(() => window.SiteKit.version);
  if (version !== kitVersion) fail(`toolbar version is ${version}, expected ${kitVersion}`);

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: screenshotPath, fullPage: true });

  // Theme: forced dark/light via html classes; auto follows the viewer's data-theme.
  const bodyBg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await clickControl(page, "theme", "light");
  const lightBg = await bodyBg();
  await clickControl(page, "theme", "dark");
  const darkBg = await bodyBg();
  if (!(await page.evaluate(() => document.documentElement.classList.contains("kit-dark")))) {
    fail("Dark theme did not set .kit-dark on <html>");
  }
  if (darkBg === lightBg) fail(`body background is the same in light and dark (${darkBg})`);
  await clickControl(page, "theme", "auto");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
  await page.waitForFunction(() => document.documentElement.classList.contains("kit-dark"));
  if ((await bodyBg()) !== darkBg) fail("auto theme did not follow the viewer's data-theme=dark");
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
  await page.waitForFunction(() => document.documentElement.classList.contains("kit-light"));
  if ((await bodyBg()) !== lightBg) fail("auto theme did not follow the viewer's data-theme=light");

  // Width: phone loads the preview again in a 390px frame, so viewport breakpoints apply.
  await clickControl(page, "width", "phone");
  const frameEl = page.locator("#tpl-phone iframe");
  const phoneWidth = await frameEl.evaluate((el) => el.getBoundingClientRect().width);
  if (phoneWidth !== 390) fail(`phone frame is ${phoneWidth}px wide, expected 390`);
  const phone = page.frameLocator("#tpl-phone iframe");
  await phone.locator("html[data-preview-state]:not([data-preview-state=loading])").waitFor();
  const inner = await phone.locator("html").evaluate((html) => ({
    width: window.innerWidth,
    state: html.getAttribute("data-preview-state"),
    h1: document.querySelector("#tpl-article article h1")?.textContent?.trim(),
    toolbarShown: getComputedStyle(document.querySelector(".tpl-toolbar")!).display !== "none",
  }));
  if (inner.state !== "ready") fail(`phone preview state is ${inner.state}`);
  if (inner.width > 390) fail(`phone preview viewport is ${inner.width}px wide`);
  if (inner.h1 !== title) fail(`phone preview h1 is ${JSON.stringify(inner.h1)}`);
  if (inner.toolbarShown) fail("phone preview shows its own toolbar");
  await clickControl(page, "theme", "dark");
  await phone.locator("html.kit-dark").waitFor({ timeout: 5000 }).catch(() => {
    fail("phone preview did not follow the dark theme");
  });
  await page.screenshot({ path: screenshotPath.replace(/\.png$/, "-phone.png") });
  await clickControl(page, "theme", "auto");
  await clickControl(page, "width", "desktop");
  if (!(await page.locator("#tpl-article").isVisible())) fail("desktop view did not come back");

  // Views.
  await clickControl(page, "view", "card");
  const card = page.locator("#tpl-card li");
  if (!(await card.isVisible()) || !(await card.textContent())?.includes(title)) {
    fail("home card view does not show the title");
  }
  await clickControl(page, "view", "mdx");
  const raw = await page.locator("#tpl-mdx").innerText();
  if (!raw.includes("<ReviewChecklist")) fail("raw MDX view does not show the source");
  await clickControl(page, "view", "frontmatter");
  const fm = await page.locator("#tpl-frontmatter").innerText();
  if (!fm.includes(`title: ${JSON.stringify(title)}`)) fail(`frontmatter view lacks the title:\n${fm}`);
  await clickControl(page, "view", "article");
  if (!(await page.locator("#tpl-article").isVisible())) fail("article view did not come back");

  // Console errors and CSP violations. The CDN's own load error is expected when it is offline.
  for (const e of consoleErrors) {
    const fromCdn = e.url.includes(TAILWIND_CDN) || e.text.includes(TAILWIND_CDN);
    if (!cdnReachable && (fromCdn || /ERR_TUNNEL|ERR_NAME|ERR_CONNECTION|ERR_INTERNET|ERR_PROXY/.test(e.text))) {
      continue;
    }
    fail(`console error: ${e.text}${e.url ? ` (${e.url})` : ""}`);
  }
  const csp = await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp);
  for (const v of csp) fail(`CSP violation: ${v}`);

  const twLoaded = await page.evaluate(() => "tailwind" in window);
  if (!twLoaded) cdnReachable = false;

  // Fallback names: the artifact viewer answers 415 for .mdx and .tsx files, so the template
  // also looks for article.md and components/<Name>.tsx.txt. (404s for the spec names are
  // expected here, so console errors are not checked on this page.)
  useViewerNames(artifactDir, manifest);
  const fallback = await browser.newPage();
  await fallback.goto(`${server.origin}/index.html`);
  await fallback.waitForFunction(
    () => document.documentElement.getAttribute("data-preview-state") !== "loading",
    undefined,
    { timeout: 30_000 },
  );
  const fallbackState = await fallback.getAttribute("html", "data-preview-state");
  const fallbackComponent = await fallback.locator("#tpl-article [data-review-checklist]").count();
  if (fallbackState !== "ready" || fallbackComponent !== 1) {
    fail(
      `with article.md / components/*.tsx.txt the preview state is ${fallbackState} and the ` +
        `component rendered ${fallbackComponent} times`,
    );
  }
} finally {
  await browser.close();
  server.close();
  rmSync(artifactDir, { recursive: true, force: true });
}

async function clickControl(page: Page, control: string, value: string) {
  await page.locator(`.tpl-group[data-control="${control}"] button[data-value="${value}"]`).click();
}

if (!cdnReachable) {
  warnings.push(
    `Tailwind Play CDN (${TAILWIND_CDN}) was unreachable; checked with kit.css styling only.`,
  );
}
for (const w of warnings) console.warn(`warning: ${w}`);
if (problems.length > 0) {
  console.error("Article template check failed:");
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(
  `Article template renders ${path.relative(repoRoot, draftDir)} under the artifact CSP ` +
    `(no console errors or CSP violations). Screenshot: ${path.relative(repoRoot, screenshotPath)}`,
);
