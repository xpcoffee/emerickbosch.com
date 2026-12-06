# Checks

## `npm run check`

- Runs, in order: `tsc --noEmit`, then every `check:*` script defined in `package.json`.
- Exits non-zero if any step fails. Prints which step failed.
- Implemented as `scripts/check.ts` (run with `tsx`), which discovers `check:*` scripts from
  `package.json` so new checks are picked up without editing the runner.
- Checks that need a build (`out/`) or kit (`preview-kit/dist/`) must build it themselves if it
  is missing, or fail with a message naming the command to run. They must not silently pass.
- `tsconfig.json` must exclude `out`, `.next`, `preview-kit/dist` so `tsc` does not type-check
  build output.
- ESLint is not configured in this repo (`next lint` prompts interactively). Do not add lint
  to the check until a spec says so.

## Baseline snapshot

- `scripts/snapshot-articles.ts` copies `out/articles/*.html` into `.baseline/articles/`,
  normalising build hashes (`/_next/static/...` chunk and css file names, `buildId`)
  so two builds of identical source compare equal.
- `check:baseline` rebuilds if needed and compares the normalised `out/articles/*.html`
  with `.baseline/articles/`. It fails listing differing files.
- `.baseline/` is committed. Refreshing it is a deliberate step (`npm run snapshot`) that a task
  only does when its spec says the HTML is expected to change, and the commit message says so.

## Phone layout

- `check:phone-layout`: at Playwright's iPhone 13 (390px, mobile viewport), every built article
  page and the same articles (plus the sample draft) rendered through the preview kit must fit the
  screen: the document does not scroll sideways and `<main>` ends within the viewport. Wide content scrolls or
  shrinks inside the column. This keeps the preview's phone view and the real site honest together.
