# Specs: drafting articles in Claude artifacts

Goal: draft a new article (and any components it needs) inside a Claude artifact,
preview it rendered with the site's real components and styles, review it there,
then turn the artifact's files into a pull request with one script.

The loop reads these specs and never edits them. Change them by hand.

| Spec | Covers |
| --- | --- |
| [checks.md](checks.md) | The `npm run check` harness and the baseline snapshot |
| [content-model.md](content-model.md) | Frontmatter schema, Tailwind content globs, shared MDX module |
| [ci.md](ci.md) | Pull request workflow |
| [preview-kit.md](preview-kit.md) | `kit.js` / `kit.css`, `renderArticle`, parity with the real build |
| [article-template.md](article-template.md) | The artifact page that renders a draft |
| [draft-to-repo.md](draft-to-repo.md) | Turning a draft folder into repo files |

Design background: the report "Drafting articles in artifacts" (Claude artifact).
