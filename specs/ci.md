# CI

- `.github/workflows/pr.yml`, triggered on `pull_request` to `master` and on `workflow_dispatch`.
- Node 22 (Playwright needs >= 20; `.nvmrc` stays 18 for CodeBuild). Steps: `npm ci`, `SKIP_ENV_VALIDATION=1 npm run build`, `npm run check`.
- Playwright-based checks need Chromium: install with `npx playwright install --with-deps chromium`
  in CI only (never in the dev container, which has a preinstalled browser).
- Must pass `actionlint` (run via `npx --yes actionlint` or the `rhysd/actionlint` docker image;
  if neither works offline, validate YAML syntax with a parser and say so in the commit).
- Deploy stays in AWS CodeBuild (`buildspec.yaml`); do not touch it.
