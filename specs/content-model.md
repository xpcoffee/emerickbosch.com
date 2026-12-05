# Content model

## Frontmatter

Schema (zod), in `src/content/frontmatter.ts`, used by `src/utils/markdownUtils.ts`:

| Field | Type | Rule |
| --- | --- | --- |
| `title` | string | required, non-empty |
| `description` | string | required, non-empty |
| `date` | date | required (YAML date) |
| `lastEdit` | date | optional, defaults to `date` |
| `faIcon` | string | required, must be an icon listed in `ICONS` in `src/utils/fontAwesome.tsx` (a `@fortawesome/free-solid-svg-icons` export imported there) |
| `guid` | string | required, UUID v4 |
| `tocDepth` | number | optional, ignored for now |

- Unknown fields are allowed (passthrough) but not used.
- The build must fail with the file name and the zod error when an article does not match.
  No silent fallbacks like `"404-id-not-found"` or `"unknown article"`.
- `check:frontmatter` (`scripts/check-frontmatter.ts`) validates every `articles/*.mdx` and
  also fails if two articles share a guid.
- `articles/routing-help-requests.mdx` currently has an empty guid: give it a new UUID v4.
  Its page at `/articles/404-id-not-found` must disappear; the new permalink appears.
  This is an expected baseline change: refresh the snapshot in that task and say so.

## Tailwind content

- `tailwind.config.ts` `content` must include `./articles/**/*.mdx` as well as `./src/**/*.tsx`.
- `check:classes` (`scripts/check-classes.ts`): every class in a `className="..."` attribute
  in `articles/*.mdx` must appear as a selector in the built CSS (`out/_next/static/css/*.css`).
  Today `mb-5` and `mb-8` are missing.

## Shared MDX module

- `src/mdx/components.tsx` exports `mdxComponents`: the exact map currently at the bottom of
  `src/app/articles/[slug]/page.tsx` (Card, IconParagraph, Link, Image, PullQuote, Disclaimer,
  PatternArticleList, IconCheckCircle, ModalScale).
- `src/mdx/options.ts` exports `remarkPlugins` and `rehypePlugins` (same order as today:
  rehype-code-titles then rehype-prism-plus; remark-gfm).
- `page.tsx` imports both. This is a pure refactor: `check:baseline` must pass unchanged.
- Remove the stale `import ... from "../components"` lines in `articles/*.mdx` (and the
  `import MySvg` example only if it is outside a code block; leave code blocks alone).
  next-mdx-remote already strips them, so the baseline must not change.
