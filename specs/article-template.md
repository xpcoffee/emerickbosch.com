# Article template (the artifact page)

`preview-kit/template/index.html`. Published as a multi-file Claude artifact:

```
index.html     the template (this spec)
kit.js         from preview-kit/dist
kit.css        from preview-kit/dist
article.mdx    the draft, with frontmatter
components/*.tsx   optional draft components (listed in manifest.json)
images/*       optional images, referenced in MDX as /images/<name>
manifest.json  { "slug": "...", "components": ["Foo"], "images": ["foo.png"] }
notes.md       optional: PR description notes
```

Viewer file names: the artifact viewer refuses `.mdx`, `.tsx`, `.ts`, `.jsx`, `.yaml` (HTTP 415).
When published, `article.mdx` ships as `article.md` and `components/<Name>.tsx` as
`components/<Name>.tsx.txt` (`npm run build:artifact -- <draft> <out> --viewer-names`).
The template tries the repo names first, then the viewer names.
The layout's badge, fonts and textures (`SITE_ASSETS` in `scripts/assemble-artifact.ts`) ship
alongside so the poster style resolves.

## Artifact constraints (Claude artifact viewer)

- Content security policy: scripts and styles only inline, from the artifact's own files, or from
  cdn.jsdelivr.net/npm, unpkg.com, cdnjs.cloudflare.com, cdn.tailwindcss.com; fonts from
  fonts.gstatic.com or the artifact's own files. Images only data:, blob: or the artifact's own files.
  `fetch` only to the artifact's own files (relative URLs).
- The kit evaluates generated code (MDX, sucrase), so it needs `'unsafe-eval'`; the viewer allows it.
- Sandboxed frame: no alert/confirm/prompt, no downloads, no window.open.
- Viewer may set `data-theme="dark"|"light"` on `<html>`.

## Behaviour

- Fetches `manifest.json`, `article.mdx`, each component, via relative URLs.
- Splits frontmatter (small YAML subset parser in the template or kit: scalars, dates, strings).
- Renders with `SiteKit.renderArticle`, `resolveAsset` mapping `/images/x` → `images/x`.
- Loads the Tailwind Play CDN (`cdn.tailwindcss.com`, Tailwind 3) with the site's theme config so
  classes the draft introduces render. kit.css still provides the site's own CSS.
- Toolbar (small, outside the site chrome):
  - theme: auto / light / dark. The site uses Tailwind's default `media` dark mode. kit.css is
    built with `darkMode: ["variant", ["@media (prefers-color-scheme: dark) { &:not(.kit-light *) }", "&:is(.kit-dark *)"]]`
    so the toolbar can force a theme with a class on `<html>`. The site's own build is unchanged.
    Default follows the viewer's `data-theme` if set, else auto.
  - width: desktop / phone (phone = 390px wide frame).
  - view: article / home list card / raw MDX / frontmatter.
- Shows a readable error panel listing `errors`.
- Shows `SiteKit.version` and the draft's slug in the toolbar.

## Checks

- `check:template`: serve a fixture draft (`preview-kit/fixtures/sample-draft/`, containing one
  new component and one image) from a local static server that sends the CSP above as a header;
  Playwright opens it, asserts no console errors, no CSP violations, h1 equals the title, the
  component rendered, the image loaded; saves `preview-kit/fixtures/sample-draft.png`
  (gitignored).
- Tailwind CDN is a network dependency: if it is unreachable in the check, the check must still
  pass on the kit.css styling and print a warning.
