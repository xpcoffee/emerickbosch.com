/**
 * `npm run build:kit`: builds the preview kit into `preview-kit/dist/` (specs/preview-kit.md):
 * - `articles-index.json` (via `buildArticlesIndex()`), bundled into kit.js;
 * - `kit.js`: one IIFE (esbuild) exposing `window.SiteKit`, with `next/link`, `next/image` and
 *   `~/utils/markdownUtils` aliased to browser stand-ins in `preview-kit/src/shims/`;
 * - `kit.css`: Tailwind (site config) + `globals.css` + FontAwesome core CSS + `prism.css`.
 */
import { execSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build, type Plugin } from "esbuild";
import postcss from "postcss";
import tailwindcss, { type Config } from "tailwindcss";
import loadConfig from "tailwindcss/loadConfig";
import { articlesIndexPath, buildArticlesIndex } from "./build-articles-index";
import { repoRoot } from "./lib/build";

export const kitDir = path.join(repoRoot, "preview-kit", "dist");
export const kitJsPath = path.join(kitDir, "kit.js");
export const kitCssPath = path.join(kitDir, "kit.css");

const kitSrc = path.join(repoRoot, "preview-kit", "src");
const componentsDir = path.join(repoRoot, "src", "app", "components");

/** CSS files concatenated (in this order) into kit.css before Tailwind processes them. */
const CSS_SOURCES = [
  path.join(repoRoot, "src", "styles", "globals.css"),
  path.join(
    repoRoot,
    "node_modules",
    "@fortawesome",
    "fontawesome-svg-core",
    "styles.css",
  ),
  path.join(repoRoot, "src", "styles", "prism.css"),
];

function gitShortSha(): string {
  try {
    return execSync("git rev-parse --short HEAD", {
      cwd: repoRoot,
      encoding: "utf8",
    }).trim();
  } catch {
    return "unknown";
  }
}

/** Resolves the kit's aliases and virtual modules. */
const kitPlugin: Plugin = {
  name: "site-kit",
  setup(b) {
    const shims: Record<string, string> = {
      "next/link": path.join(kitSrc, "shims", "next-link.tsx"),
      "next/image": path.join(kitSrc, "shims", "next-image.tsx"),
      "~/utils/markdownUtils": path.join(kitSrc, "shims", "markdownUtils.ts"),
    };
    b.onResolve(
      { filter: /^(next\/link|next\/image|~\/utils\/markdownUtils)$/ },
      (args) => ({
        path: shims[args.path]!,
      }),
    );
    b.onResolve(
      { filter: /^virtual:(articles-index|site-components)$/ },
      (args) => ({
        path: args.path,
        namespace: "site-kit-virtual",
      }),
    );
    b.onLoad(
      { filter: /^virtual:articles-index$/, namespace: "site-kit-virtual" },
      () => ({
        contents: readFileSync(articlesIndexPath, "utf8"),
        loader: "json",
        watchFiles: [articlesIndexPath],
      }),
    );
    b.onLoad(
      { filter: /^virtual:site-components$/, namespace: "site-kit-virtual" },
      () => {
        const names = readdirSync(componentsDir)
          .filter((f) => f.endsWith(".tsx"))
          .map((f) => f.replace(/\.tsx$/, ""))
          .sort();
        const lines = names.map(
          (n, i) => `import * as m${i} from "~/app/components/${n}";`,
        );
        lines.push(
          `export default { ${names.map((n, i) => `${JSON.stringify(n)}: m${i}`).join(", ")} };`,
        );
        return {
          contents: lines.join("\n"),
          loader: "ts",
          resolveDir: repoRoot,
        };
      },
    );
  },
};

export async function buildKitJs(version: string): Promise<void> {
  const result = await build({
    absWorkingDir: repoRoot,
    entryPoints: [path.join(kitSrc, "kit.tsx")],
    outfile: kitJsPath,
    bundle: true,
    format: "iife",
    platform: "browser",
    target: "es2020",
    jsx: "automatic",
    minify: true,
    legalComments: "none",
    logLevel: "warning",
    define: {
      "process.env.NODE_ENV": JSON.stringify("production"),
      __KIT_VERSION__: JSON.stringify(version),
    },
    // CSS imported by components (FontAwesome core) is part of kit.css instead.
    loader: { ".css": "empty" },
    plugins: [kitPlugin],
  });
  if (result.errors.length > 0)
    throw new Error("esbuild failed to build kit.js");
}

/**
 * kit.css uses the site's Tailwind config with one change (specs/article-template.md): `dark:`
 * follows the OS (`media`, like the site) unless an ancestor has `.kit-light`, and `.kit-dark` on
 * an ancestor forces it, so the template's toolbar can pick a theme. The site build is unchanged.
 */
export const KIT_DARK_MODE: Config["darkMode"] = [
  "variant",
  [
    "@media (prefers-color-scheme: dark) { &:not(.kit-light *) }",
    "&:is(.kit-dark *)",
  ],
];

/**
 * `extraContent`: more files for Tailwind to scan, such as a draft's article and components, so
 * kit.css has every class the draft uses even when the Tailwind CDN is unreachable.
 */
export async function buildKitCss(extraContent: string[] = []): Promise<void> {
  // Tailwind resolves the config's content globs against the working directory.
  process.chdir(repoRoot);
  const siteConfig = loadConfig(path.join(repoRoot, "tailwind.config.ts"));
  const siteContent = Array.isArray(siteConfig.content) ? siteConfig.content : siteConfig.content.files;
  const input = CSS_SOURCES.map(
    (file) =>
      `/* ${path.relative(repoRoot, file)} */\n${readFileSync(file, "utf8")}`,
  ).join("\n");
  const result = await postcss([
    tailwindcss({
      ...siteConfig,
      content: [...siteContent, ...extraContent],
      darkMode: KIT_DARK_MODE,
    }),
  ]).process(input, {
    from: CSS_SOURCES[0],
    to: kitCssPath,
  });
  // The site serves fonts and textures from its root; next to kit.css in an artifact they are
  // relative (see SITE_ASSETS in assemble-artifact.ts).
  writeFileSync(kitCssPath, result.css.replace(/url\((["']?)\/(?=fonts\/|textures\/)/g, "url($1"));
}

/** Builds articles-index.json, kit.js and kit.css. Returns the version baked into kit.js. */
export async function buildKit(extraContent: string[] = []): Promise<string> {
  mkdirSync(kitDir, { recursive: true });
  buildArticlesIndex();
  const version = gitShortSha();
  await buildKitJs(version);
  await buildKitCss(extraContent);
  return version;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const version = await buildKit();
  console.log(
    `Built preview kit ${version} in ${path.relative(repoRoot, kitDir)}/ (kit.js, kit.css, articles-index.json).`,
  );
}
