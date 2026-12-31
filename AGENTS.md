# AGENTS.md

Operational notes for agents working in this repo. Keep it short; only facts about how to run
things. Loop iterations may append under "Learned".

## Commands

- Install: `npm ci` (Node 22 works locally; `.nvmrc` says 18 for CodeBuild).
- Build: `SKIP_ENV_VALIDATION=1 npm run build` (Next static export to `out/`, then feeds). ~1 min.
- Type check: `npx tsc --noEmit`. Fails on `out/` JS unless build dirs are excluded in tsconfig.
- Lint: not configured (`next lint` asks interactively). Don't run it.
- Checks: `npm run check` (after task 1).
- Browser: Playwright + Chromium are preinstalled in the dev container. `require('playwright')`
  works; `chromium.launch()` needs no options. Never run `playwright install` locally.

## Layout

- Articles: `articles/<slug>.mdx`. Rendering: `src/app/articles/[slug]/page.tsx` (next-mdx-remote/rsc).
- Components: `src/app/components/`. Styles: `src/styles/globals.css`, `prism.css`, Tailwind 3.4.
- Path alias `~/*` → `src/*`.
- Deploy: AWS CodeBuild on push to master (`buildspec.yaml`). Never push to master.

## Learned

- `npm run check` runs `tsc --noEmit` then every `check:*` script (runs all, lists failures at end).
  `check:baseline` rebuilds automatically if `out/` is stale, so the first run takes ~1-2 min.
- Build output is deterministic once `/_next/static` chunk/css hashes and `buildId` are
  normalised (`scripts/lib/normalise.ts`).
- `.baseline/articles.sha256` holds one hash per article page. If `check:baseline` fails, run
  `npm run diff:articles` to see the HTML changes against `origin/master` (builds it, ~1 min). If they
  are intended, run `npm run snapshot` and commit the file. Same after a merge conflict in it.
- Scripts in `scripts/` run with `tsx`; the package is ESM (`"type": "module"`), extensionless
  relative imports work.
- `check.ts` only discovers `check:*`; scripts named `pending:*` are runnable by hand
  (`npm run pending:x`) but excluded from `npm run check` until renamed.
- Any edit under `src/` or to `package.json` makes `out/` stale, so the next build-dependent
  check rebuilds (~1 min).
- Article frontmatter is validated at build time (`src/content/frontmatter.ts` via
  `markdownUtils.ts`); a bad article makes `next build` fail with the file name.
- Tailwind scans `articles/**/*.mdx` (whole file, incl. code blocks); `check:classes` guards
  that every `className` class used in articles exists in built CSS.
- MDX components map and remark/rehype plugins live in `src/mdx/` (shared by the site page and,
  later, the preview kit). Articles need no imports for these components.
- actionlint: `npx actionlint` doesn't work (npm package has no binary) and there's no docker
  daemon. `go install github.com/rhysd/actionlint/cmd/actionlint@latest` works (go is in
  `/usr/local/go/bin`, binary lands in `~/go/bin/actionlint`).
- Playwright: the dev container's global playwright is 1.63.0 with a matching Chromium. If you add
  `playwright` to devDependencies, pin it exactly to `1.63.0` so local runs keep finding the browser
  (and CI's `playwright install` gets the same version).
- `src/utils/markdownUtils.ts` reads the relative `articles/` dir, so scripts calling it must
  `process.chdir(repoRoot)` first. tsx resolves the `~/*` alias from tsconfig in scripts.
- Preview kit: `npm run build:kit` (~2s) writes `preview-kit/dist/{kit.js,kit.css,articles-index.json}`.
  Importing `tailwind.config.ts` from a tsx script fails (`tailwindcss/defaultTheme` named export
  under ESM); pass the config path to the `tailwindcss` postcss plugin instead.
- Sucrase's `typescript` transform drops unused imports, so a disallowed import in a draft only
  errors when it is used.
- Editing a client component (e.g. `Layout.tsx`) changes chunk hashes in the RSC payload;
  `normaliseHtml` handles them, so `check:baseline` still compares only real HTML changes.
- `window.SiteKit` is typed globally (declared in `preview-kit/src/kit.tsx`, included by tsc), so
  `page.evaluate` callbacks in `scripts/` can call `window.SiteKit.*` without casts.
- The site's article sort comparator never returns 0, so re-sorting already-sorted metadata
  reorders same-date articles. Keep `articles-index.json` order as-is in the kit.
- `check:parity` compares `main` innerText of `out/articles/<slug>.html` (served over HTTP, JS
  off) with the kit render; on failure it prints the first differing position with context.
- `check:template` serves an assembled artifact with the viewer CSP as a header; the Tailwind
  CDN (cdn.tailwindcss.com) is blocked by this container's proxy, so the check prints a warning
  and passes on kit.css. Screenshots land in `preview-kit/fixtures/sample-draft*.png` (gitignored).
- Artifact viewer: `.mdx`/`.tsx` files are not fetchable (415); publish drafts as `article.md` and
  `components/<Name>.tsx.txt` (the template tries both). `npm run build:artifact -- <draft> <out>`
  assembles the folder; add `--viewer-names` for the publishable names.
- `npm run draft-to-repo -- <draft-dir> [--update]` writes a draft into the repo; it adds
  `"use client"` to draft components that use hooks/handlers. `npx tsx -e` / tsx files outside
  the repo run as CJS and fail on imports of scripts with top-level await; put scratch scripts
  inside the repo (and delete them).
- A repo copy with `node_modules` symlinked builds fine with `npm run build` (used by
  `check:draft-to-repo`).
- Poster style: colours are CSS variables on `body` in `globals.css`, exposed as Tailwind colours in
  `tailwind.config.ts` (`text-ink`, `bg-wash`, ...). Set dark values with `@apply dark:[--name:...]`
  there, not a media query, or the kit's theme switch misses them. Keep the colours in
  `preview-kit/template/index.html` in sync, and add new CSS files from `public/` to `SITE_ASSETS`.
