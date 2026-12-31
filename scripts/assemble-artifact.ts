/**
 * `npm run build:artifact -- <draft-dir> <out-dir>`: lays out the files of the article template
 * artifact (specs/article-template.md) in `<out-dir>`, ready to publish as a multi-file artifact:
 * `index.html` (preview-kit/template), `kit.js` / `kit.css` (freshly built), the badge, fonts
 * and textures the layout uses (SITE_ASSETS, from public/), and the draft's own files (`article.mdx`,
 * `manifest.json`, `components/<Name>.tsx` and `images/<file>` as listed in the manifest,
 * optional `notes.md`).
 *
 * `--viewer-names` writes `article.md` and `components/<Name>.tsx.txt` instead: the artifact viewer
 * does not serve `.mdx`/`.tsx` files (415), and the template falls back to these names.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildKit, kitCssPath, kitJsPath } from "./build-kit";
import { repoRoot } from "./lib/build";

export const templatePath = path.join(repoRoot, "preview-kit", "template", "index.html");

/** Site files outside `/images/` that the layout and its CSS reference (served from the root). */
export const SITE_ASSETS = [
  "xpcoffee-badge.svg",
  "fonts/league-spartan.woff2",
  "fonts/jost.woff2",
  "textures/clouds.webp",
  "textures/clouds-dark.webp",
  "textures/paper.webp",
  "textures/paper-dark.webp",
  "textures/scuff.webp",
  "textures/cup-ring.webp",
];

export type DraftManifest = { slug: string; components?: string[]; images?: string[] };

export function readManifest(draftDir: string): DraftManifest {
  const file = path.join(draftDir, "manifest.json");
  const manifest = JSON.parse(readFileSync(file, "utf8")) as DraftManifest;
  if (typeof manifest.slug !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(manifest.slug)) {
    throw new Error(`${file}: slug must be kebab-case, got ${JSON.stringify(manifest.slug)}`);
  }
  return manifest;
}

/** Copies template, kit and draft files into `outDir` (emptied first). Returns the files written,
 * relative to `outDir`. Expects the kit to be built already (see `buildKit()`). */
export function assembleArtifact(draftDir: string, outDir: string): string[] {
  const manifest = readManifest(draftDir);
  const files: [from: string, to: string][] = [
    [templatePath, "index.html"],
    [kitJsPath, "kit.js"],
    [kitCssPath, "kit.css"],
    ...SITE_ASSETS.map((name): [string, string] => [path.join(repoRoot, "public", name), name]),
    [path.join(draftDir, "manifest.json"), "manifest.json"],
    [path.join(draftDir, "article.mdx"), "article.mdx"],
    ...(manifest.components ?? []).map((name): [string, string] => [
      path.join(draftDir, "components", `${name}.tsx`),
      `components/${name}.tsx`,
    ]),
    ...(manifest.images ?? []).map((name): [string, string] => [
      path.join(draftDir, "images", name),
      `images/${name}`,
    ]),
  ];
  if (existsSync(path.join(draftDir, "notes.md"))) {
    files.push([path.join(draftDir, "notes.md"), "notes.md"]);
  }
  const missing = files.filter(([from]) => !existsSync(from)).map(([from]) => from);
  if (missing.length > 0) throw new Error(`Missing artifact files:\n  ${missing.join("\n  ")}`);

  rmSync(outDir, { recursive: true, force: true });
  for (const [from, to] of files) {
    const dest = path.join(outDir, to);
    mkdirSync(path.dirname(dest), { recursive: true });
    copyFileSync(from, dest);
  }
  return files.map(([, to]) => to);
}

/** Renames the draft files of an assembled artifact to the names the viewer can serve. */
export function useViewerNames(outDir: string, manifest: DraftManifest): void {
  renameSync(path.join(outDir, "article.mdx"), path.join(outDir, "article.md"));
  for (const name of manifest.components ?? []) {
    const file = path.join(outDir, "components", `${name}.tsx`);
    renameSync(file, `${file}.txt`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const viewerNames = args.includes("--viewer-names");
  const [draftDir, outDir] = args.filter((a) => a !== "--viewer-names");
  if (!draftDir || !outDir) {
    console.error("Usage: npm run build:artifact -- <draft-dir> <out-dir> [--viewer-names]");
    process.exit(1);
  }
  // Scan the draft too, so kit.css carries the classes its article and components use.
  await buildKit([path.join(path.resolve(draftDir), "**/*.{mdx,tsx}")]);
  const written = assembleArtifact(path.resolve(draftDir), path.resolve(outDir));
  if (viewerNames) useViewerNames(path.resolve(outDir), readManifest(path.resolve(draftDir)));
  console.log(
    `Wrote ${written.length} files to ${outDir}${viewerNames ? " (viewer names)" : ""}:\n  ` +
      written.join("\n  "),
  );
}
