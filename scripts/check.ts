/**
 * `npm run check`: runs `tsc --noEmit`, then every `check:*` script in package.json, in order.
 * Exits non-zero if any step fails and prints which steps failed.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { repoRoot } from "./lib/build";

const pkg = JSON.parse(readFileSync(path.join(repoRoot, "package.json"), "utf8")) as {
  scripts?: Record<string, string>;
};
const checkScripts = Object.keys(pkg.scripts ?? {}).filter((name) => name.startsWith("check:"));

const steps: { name: string; command: string; args: string[] }[] = [
  { name: "tsc --noEmit", command: "npx", args: ["tsc", "--noEmit"] },
  ...checkScripts.map((name) => ({ name, command: "npm", args: ["run", "--silent", name] })),
];

const failed: string[] = [];
for (const step of steps) {
  console.log(`\n=== ${step.name} ===`);
  const result = spawnSync(step.command, step.args, { cwd: repoRoot, stdio: "inherit" });
  if (result.status !== 0) {
    console.error(`--- FAILED: ${step.name}`);
    failed.push(step.name);
  } else {
    console.log(`--- passed: ${step.name}`);
  }
}

console.log("");
if (failed.length > 0) {
  console.error(`check failed: ${failed.join(", ")}`);
  process.exit(1);
}
console.log(`check passed: ${steps.map((s) => s.name).join(", ")}`);
