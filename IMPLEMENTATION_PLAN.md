# Implementation plan

Loop rules are in PROMPT.md. One task per iteration, top unchecked first.
Each task names its gate: the check that must pass before committing.
Specs live in `specs/`. Notes for the next iteration go under "Notes" at the bottom.

- [x] 1. Check harness: `scripts/check.ts`, `npm run check`, exclude build dirs in tsconfig,
      `scripts/snapshot-articles.ts` + `npm run snapshot`, `check:baseline`, commit `.baseline/`.
      Gate: `npm run check` passes on unchanged source. (specs/checks.md)
- [x] 2. Write `check:frontmatter` and `check:classes` only (no fixes).
      Gate: each fails on today's content for the documented reason (empty guid; mb-5/mb-8).
      Register them under `pending:frontmatter` / `pending:classes` so `npm run check` stays green;
      task 3 and 4 rename them to `check:*`. (specs/content-model.md)
- [x] 3. Frontmatter schema in `src/content/frontmatter.ts`, used by markdownUtils; build fails on
      invalid frontmatter; new guid for routing-help-requests; rename to `check:frontmatter`;
      refresh baseline (expected: 404-id-not-found page gone, new permalink page).
      Gate: `npm run check`. (specs/content-model.md)
- [x] 4. Tailwind content globs include articles; rename to `check:classes`.
      Gate: `npm run check` (baseline must still pass: only CSS changes, not article HTML,
      except CSS hash which the snapshot normalises). (specs/content-model.md)
- [x] 5. Extract `src/mdx/components.tsx` and `src/mdx/options.ts`; remove stale component
      imports from articles. Gate: `npm run check` with baseline unchanged. (specs/content-model.md)
- [x] 6. `.github/workflows/pr.yml`. Gate: actionlint (or YAML parse fallback) + `npm run check`. (specs/ci.md)
- [x] 7. `scripts/build-articles-index.ts` + `check:articles-index`. Gate: `npm run check`. (specs/preview-kit.md)
- [x] 8. `npm run build:kit` producing kit.js/kit.css with aliases; `check:kit-loads`.
      Gate: `npm run check`. (specs/preview-kit.md)
- [x] 9. `SiteKit.renderArticle`, `renderListItem`, `compileComponent`; `check:kit-smoke`.
      Gate: `npm run check`. (specs/preview-kit.md)
- [x] 10. `check:parity` over all articles. Gate: `npm run check`. (specs/preview-kit.md)
- [x] 11. Template `preview-kit/template/index.html`, fixture `preview-kit/fixtures/sample-draft/`,
      `check:template` with CSP-serving static server. Gate: `npm run check`. (specs/article-template.md)
- [x] 12. `scripts/draft-to-repo.ts` + `check:draft-to-repo`. Gate: `npm run check`. (specs/draft-to-repo.md)

## Notes

(Iterations append short notes here: blockers, follow-up tasks, things the next iteration must know.)

- Task 1: `scripts/lib/build.ts` exports `ensureBuild()` (rebuilds when `out/` is missing or older
  than articles/src/public/configs) and `repoRoot`/`outDir`; reuse it in later checks that need
  `out/`. Hash normalisation lives in `scripts/lib/normalise.ts`. Baseline has 62 pages
  (includes `404-id-not-found.html`); two clean builds compare equal.
- Task 2: the zod schema already lives in `src/content/frontmatter.ts` (`frontmatterSchema`,
  `Frontmatter`; transform fills `lastEdit` from `date`); `scripts/check-frontmatter.ts` imports it.
  Task 3 only needs to wire it into `markdownUtils.ts` (drop `toFrontMatter` fallbacks), fix the
  guid, and rename `pending:frontmatter` -> `check:frontmatter`. Note gray-matter parses the empty
  `guid:` as `null`. `scripts/check-classes.ts` strips fenced/inline code before scanning and
  calls `ensureBuild()`; today it reports `mb-5` (redux-unit-test-saga) and `mb-8` (monoids,
  musical-modes, personal-tenets).
- Task 3: `markdownUtils.ts` validates via `frontmatterSchema` and throws
  `Invalid frontmatter in articles/<file>:` + zod error (verified: `next build` exits 1).
  `FrontMatter` type is now `Frontmatter & { id }` (`id` = guid, kept for existing consumers).
  routing-help-requests guid = `3f38068c-b34b-497d-b421-7ae3f5e36075`. Baseline refreshed: only
  change was `404-id-not-found.html` removed and `3f38068c-....html` added (still 62 pages).
- Task 4: `tailwind.config.ts` content now `["./src/**/*.tsx", "./articles/**/*.mdx"]`;
  `check:classes` passes (69 class usages). Baseline unchanged (62 pages) with no snapshot refresh.
- Task 5: `src/mdx/components.tsx` exports `mdxComponents`; `src/mdx/options.ts` exports
  `remarkPlugins` / `rehypePlugins`; `page.tsx` passes them to `MDXRemote` (still `tsx: true`).
  Removed `import ... from "../components"` (plus following blank line) from 8 articles; the
  `import MySvg` in gatsby-notes is inside a fenced code block, left alone. Baseline unchanged.
- Task 6: `.github/workflows/pr.yml` (pull_request to master + workflow_dispatch; setup-node from
  `.nvmrc` with npm cache; `npm ci`, `npx --yes playwright install --with-deps chromium`, build,
  `npm run check`; `SKIP_ENV_VALIDATION=1` set job-wide). `playwright` is not yet a dependency, so
  CI's `npx --yes` fetches it; once a later task adds it to devDependencies, npx uses that version.
  Validated with real actionlint v1.7.12 (no errors).
- Task 7: `scripts/build-articles-index.ts` exports `buildArticlesIndex()` (chdirs to repo root,
  writes `preview-kit/dist/articles-index.json`, 31 articles), `articlesIndexPath`, and
  `datesToIso()`; npm script `build:articles-index`. `build:kit` (task 8) should call
  `buildArticlesIndex()` before bundling. `check:articles-index` regenerates then compares the
  file on disk with `getMarkdownMetadata()` (deepStrictEqual). `/preview-kit/dist/` gitignored.
- Task 8: `scripts/build-kit.ts` exports `buildKit()` (writes articles-index.json, kit.js, kit.css;
  returns the git short sha) plus `kitJsPath`/`kitCssPath`; takes ~2s, so checks just call it.
  Kit sources in `preview-kit/src/`: `kit.tsx` (entry, sets `window.SiteKit`), `compile.ts`
  (sucrase `compileComponent` + require shim; site components come from the generated
  `virtual:site-components` module), `assets.ts` (resolveAsset context), `shims/` (next/link,
  next/image, markdownUtils from `virtual:articles-index`). Because `check:kit-loads` needs
  `renderArticle`, it is already fully implemented (draft components, resolveAsset for
  img/Image/`/images/` links, MDX/compile/render errors returned and shown in the target) and was
  tried by hand on all 31 articles (no errors, h1 = title). Task 9 still has to: expose
  `compileComponent` on `SiteKit` (it exists in `compile.ts`), add `renderListItem`, and write
  `check:kit-smoke`. `Layout.tsx` now exports `LayoutContents` (Layout = `<body>` + it).
  That edit changed the page chunk hash inside the RSC payload (`static/chunks/...` without the
  `/_next/` prefix), which the normaliser missed; `normaliseHtml` now covers that form and
  `check:baseline` normalises the baseline side too (idempotent), so `.baseline/` is unchanged.
  Added devDependencies: esbuild, sucrase, `@mdx-js/mdx` pinned to 3.0.1 (same as
  next-mdx-remote; `^` would have bumped the site's MDX to 3.1.1), playwright 1.63.0.
- Task 9: `SiteKit` now exposes `renderArticle`, `renderListItem`, `compileComponent`, `version`.
  `renderListItem` renders `ArticleListItem` (the real home card); a `<ul>`/`<ol>` target gets the
  `<li>` directly, any other target gets the home page's `<ul className="ml-0 mt-3 list-none">`
  around it. Dates may be strings or `Date`s; `lastEdit` falls back to `date`.
  `check:kit-smoke` (`scripts/check-kit-smoke.ts`) reads articles with gray-matter, renders each in
  one Chromium page (fresh target div per article), and also checks list cards and a draft
  component (allowed import compiles/renders; `import fs` is rejected). Task 10 can reuse its
  page setup and render loop for `check:parity`.
- Task 10: `scripts/check-parity.ts` serves `out/` with a small node http server and opens each
  `out/articles/<slug>.html` with JS disabled (so site CSS applies, no client re-render), and
  renders the kit in a page with `kit.css`; compares whitespace-collapsed `innerText` of the single
  `<main>`. All 31 match; no allowed differences needed. One real diff was found and fixed: the
  kit's markdownUtils shim re-sorted the index with the site's comparator (`b.date > a.date ? 1 : -1`,
  never 0), which swapped same-date articles (Builder/Strategy in `PatternArticleList`). The shim
  now keeps the index order as written. Task 11's static server can reuse `serveOut()`'s approach
  (not exported; extract to `scripts/lib/` if reused).
- Task 11: `preview-kit/template/index.html` (inline JS/CSS only, plus kit.js/kit.css and the
  Tailwind Play CDN pinned to 3.4.4 with preflight off; its CDN config sits in a JSON script
  `#tpl-tailwind-config` that `check:template` compares with `tailwind.config.ts` + kit dark mode).
  kit.css is now built with `KIT_DARK_MODE` (exported from `scripts/build-kit.ts`). Phone width
  loads the template again in a 390px iframe (`index.html?embed=1&view=..&theme=..`, then
  postMessage) so viewport breakpoints apply. `resolveAsset` maps any root path `/x` to `x`, so the
  artifact also carries the layout's logo `xpcoffee-icon.svg`. `npm run build:artifact -- <draft>
  <out>` (`scripts/assemble-artifact.ts`, exports `assembleArtifact`/`readManifest`) lays out a
  publishable folder. Static server extracted to `scripts/lib/serve.ts` (`serveStatic(root, headers)`,
  check-parity uses it). Fixture: `preview-kit/fixtures/sample-draft/` (slug `previewing-drafts`,
  component `ReviewChecklist`, image `draft-preview-loop.svg`, notes.md; no guid, so task 12 adds one).
- Task 11, found in the real artifact viewer (emulated): relative `fetch` of `.mdx`, `.tsx`, `.ts`,
  `.jsx`, `.yaml` answers 415; `.md`, `.txt`, `.json`, `.js`, `.css`, `.svg` work. The template
  falls back to `article.md` and `components/<Name>.tsx.txt` (spec names tried first), so a
  publishable artifact must use those names (`build:artifact ... --viewer-names`); task 12's draft-to-repo should accept both names.
  The spec (article-template.md file list) needs a hand edit for this. The viewer allows eval
  (MDX `evaluate` and sucrase output need `'unsafe-eval'`) and same-origin nested iframes.
- Task 11: the site itself overflows horizontally at 390px when an article has wide content
  (grid column is `1fr` with min-content sizing; e.g. monoids' grid is 940px wide). The phone
  preview shows this faithfully, including for the fixture (480px SVG, long code line).
- Task 12: `scripts/draft-to-repo.ts` exports `draftToRepo(draftDir, { root, update, today })`
  and `registerComponents()`; CLI `npm run draft-to-repo -- <draft-dir> [--update]`. Reads
  slug/components/images from `manifest.json`; accepts `article.mdx|article.md` and
  `components/<Name>.tsx|.tsx.txt` (both present with different text is an error). Frontmatter is
  edited line-by-line (keeps the draft's formatting): `date`/`lastEdit`/`guid` set, then validated
  with `frontmatterSchema`. All refusals are collected before anything is written. Draft components
  are registered after a `// Draft components (added by draft-to-repo), alphabetical:` comment in
  `mdxComponents` (inserted on first use; draft imports sorted after the last import). Beyond the
  spec: a component using hooks or `on*={...}` handlers gets `"use client";` prepended (the fixture's
  `ReviewChecklist` uses `useState`, and articles render as server components, so `next build` would
  fail otherwise); a warning is printed. `check:draft-to-repo` (~45s) copies the repo to two temp
  dirs (node_modules symlinked; `next build` works with that), compares both runs ignoring the guid
  line, tests refusal and `--update`, builds one copy, and asserts `git status` is unchanged.
