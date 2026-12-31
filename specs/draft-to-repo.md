# Draft to repo

`npm run draft-to-repo -- <draft-dir>` (`scripts/draft-to-repo.ts`). The draft dir has the
artifact layout from article-template.md (I download the artifact files into it).
Accept both repo names and viewer names: `article.mdx` or `article.md`; `components/<Name>.tsx`
or `components/<Name>.tsx.txt`. Ignore `index.html`, `kit.js`, `kit.css`, `xpcoffee-badge.svg`,
`fonts/`, `textures/`.

- `article.mdx` → `articles/<slug>.mdx`. Frontmatter: add `guid` (new UUID v4) if missing,
  set `date` to today if missing, set `lastEdit` to today. Validate with the frontmatter schema.
  Refuse to overwrite an existing article unless `--update` is passed (then keep its guid and date).
- `components/<Name>.tsx` → `src/app/components/<Name>.tsx`, and add `Name` to
  `mdxComponents` in `src/mdx/components.tsx` (import + map entry), keeping alphabetical order
  of new entries after the existing ones. Refuse if the name already exists unless `--update`.
- Rewrite draft component imports: none needed if drafts use the allowed import paths.
- Draft components that use hooks or `on*={...}` handlers get `"use client";` prepended (articles
  render as server components), with a printed warning.
- `images/<file>` → `public/images/<file>`; refuse on collision with different bytes.
- `notes.md` → printed at the end for the PR description.
- Prints the list of files written.

## Checks

- `check:draft-to-repo`: copies the repo to a temp dir (git worktree or `cp` excluding
  node_modules, symlinking node_modules), runs the script on `preview-kit/fixtures/sample-draft/` and, separately, on the
  `build:artifact --viewer-names` output of it (both must produce the same repo files),
  then `SKIP_ENV_VALIDATION=1 npm run build` there and asserts the article page exists and contains
  the component's text. Leaves the real working tree untouched.
