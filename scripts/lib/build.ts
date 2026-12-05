import { execSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const outDir = path.join(repoRoot, "out");

/** Files and directories whose changes affect the static export. */
const BUILD_INPUTS = [
  "articles",
  "src",
  "public",
  "next.config.js",
  "tailwind.config.ts",
  "postcss.config.cjs",
  "package.json",
  "package-lock.json",
  "tsconfig.json",
];

function newestMtime(p: string): number {
  if (!existsSync(p)) return 0;
  const stat = statSync(p);
  if (!stat.isDirectory()) return stat.mtimeMs;
  let newest = stat.mtimeMs;
  for (const entry of readdirSync(p)) {
    newest = Math.max(newest, newestMtime(path.join(p, entry)));
  }
  return newest;
}

/** True when `out/` is missing or older than any build input. */
export function buildIsStale(): boolean {
  const marker = path.join(outDir, "articles");
  if (!existsSync(marker)) return true;
  const builtAt = statSync(outDir).mtimeMs;
  return BUILD_INPUTS.some((input) => newestMtime(path.join(repoRoot, input)) > builtAt);
}

/** Runs `npm run build` when `out/` is missing or stale. */
export function ensureBuild(): void {
  if (!buildIsStale()) return;
  console.log("out/ is missing or stale; running `npm run build`...");
  execSync("npm run build", {
    cwd: repoRoot,
    stdio: "inherit",
    env: { ...process.env, SKIP_ENV_VALIDATION: "1" },
  });
}
