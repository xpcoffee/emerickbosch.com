/**
 * Validates the frontmatter of every `articles/*.mdx` against `src/content/frontmatter.ts`
 * and fails if two articles share a guid (specs/content-model.md).
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { frontmatterSchema } from "../src/content/frontmatter";
import { repoRoot } from "./lib/build";

const articlesDir = path.join(repoRoot, "articles");
const files = readdirSync(articlesDir)
  .filter((f) => f.endsWith(".mdx"))
  .sort();

const problems: string[] = [];
const guidOwners = new Map<string, string[]>();

for (const file of files) {
  const { data } = matter(readFileSync(path.join(articlesDir, file), "utf8"));
  const result = frontmatterSchema.safeParse(data);
  if (!result.success) {
    for (const issue of result.error.issues) {
      problems.push(`articles/${file}: ${issue.path.join(".") || "(root)"}: ${issue.message}`);
    }
    continue;
  }
  const owners = guidOwners.get(result.data.guid) ?? [];
  owners.push(file);
  guidOwners.set(result.data.guid, owners);
}

for (const [guid, owners] of guidOwners) {
  if (owners.length > 1) {
    problems.push(`duplicate guid ${guid}: ${owners.map((f) => `articles/${f}`).join(", ")}`);
  }
}

if (problems.length > 0) {
  console.error(`Invalid article frontmatter (${problems.length}):`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`Frontmatter valid: ${files.length} articles, all guids unique.`);
