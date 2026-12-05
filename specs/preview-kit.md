# Preview kit

A browser bundle that renders an article exactly like `src/app/articles/[slug]/page.tsx`,
outside Next.js, so a Claude artifact can preview drafts.

## Outputs (`npm run build:kit`, script `scripts/build-kit.ts`)

- `preview-kit/dist/kit.js`: one IIFE file, no external imports, exposing `window.SiteKit`.
- `preview-kit/dist/kit.css`: the site's compiled CSS (Tailwind + `globals.css` + `prism.css`
  + FontAwesome core CSS). Built with the Tailwind CLI/PostCSS using the site config.
- `preview-kit/dist/articles-index.json`: see below.
- `preview-kit/dist/` is gitignored. Built with esbuild (add as devDependency).

## Bundle contents and aliases

- React 18 + react-dom/client, `mdxComponents` from `src/mdx/components.tsx`, `Layout`,
  `@mdx-js/mdx` (`evaluate`), and the plugins from `src/mdx/options.ts`.
- `next/link` → a component rendering `<a href>` with the same props.
- `next/image` → a component rendering `<img>` (src, alt, width, height, className).
- `~/utils/markdownUtils` → a browser module that reads `articles-index.json` (bundled in)
  instead of `fs`. Same exported function names and return shapes.
- sucrase (for compiling draft TSX components in the browser).
- `process.env.NODE_ENV` defined as `"production"`.

## `articles-index.json`

- `scripts/build-articles-index.ts` writes the result of `getMarkdownMetadata()` (dates as ISO strings).
- Test: `check:articles-index` asserts the JSON equals `getMarkdownMetadata()` after date normalisation.

## API: `window.SiteKit`

```ts
renderArticle(opts: {
  target: HTMLElement;          // element to render into
  source: string;               // MDX body without frontmatter
  frontmatter: { title: string; faIcon?: string; [k: string]: unknown };
  components?: Record<string, string>; // name -> TSX source of a draft component
  resolveAsset?: (path: string) => string; // maps "/images/x.png" to a usable URL
}): Promise<{ errors: string[] }>;

renderListItem(opts: { target: HTMLElement; frontmatter: ...; slug: string }): void; // home page card
compileComponent(tsx: string): React.ComponentType; // sucrase: tsx + jsx(classic React) + imports
version: string; // git short sha the kit was built from
```

- Output must match the page: `<Layout><article><h1>{icon}{title}</h1>{mdx}</article></Layout>`.
  `Layout` renders `<body>`; in the kit render its contents into `target` without nesting a
  second `<body>` (e.g. a wrapper prop or a kit-only `LayoutContents` extracted from `Layout`
  that both use; no visual change to the site, baseline must pass).
- Draft components may import only: `react`, `@fortawesome/react-fontawesome`,
  `@fortawesome/free-solid-svg-icons`, `~/utils/fontAwesome`, and `~/app/components/*`.
  `compileComponent` provides these through a `require` shim; anything else is an error
  listed in `errors`.
- `resolveAsset` is applied to `src` of `img`/`Image` and `href` of links starting with `/images/`.
- Errors (MDX compile, component compile, render) are returned in `errors` and shown in the
  target as a readable message, never a blank page.

## Checks

- `check:kit-loads`: Playwright opens a blank page, loads `kit.js` and `kit.css`, asserts
  `window.SiteKit.renderArticle` exists and no console errors.
- `check:kit-smoke`: renders every `articles/*.mdx` through the kit; no errors; the h1 text
  equals the frontmatter title.
- `check:parity`: for each article, compare normalised visible text of `main` in the kit
  render with `main` of `out/articles/<slug>.html`. Normalise whitespace only.
  Allowed differences are listed here and nowhere else:
  - none yet. If a real difference appears that cannot be fixed, stop and flag it.
