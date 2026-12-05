import fs from "fs";
import path from "path";
import matter from "gray-matter";
import { frontmatterSchema, type Frontmatter } from "~/content/frontmatter";

const ARTICLES_DIR = "articles";

// sorted by most recent first
export function getMarkdownMetadata() {
  function getMetadataForFile(filename: string) {
    const slug = filenameToSlug(filename);
    const contents = fs.readFileSync(path.join(ARTICLES_DIR, filename), "utf8");
    const matterResult = matter(contents);

    return {
      ...toFrontMatter(matterResult.data, filename),
      slug,
    };
  }

  return fs
    .readdirSync(path.join(ARTICLES_DIR), { withFileTypes: true })
    .filter((file) => file.isFile())
    .map((file) => getMetadataForFile(file.name))
    .sort((a, b) => {
      return b.date > a.date ? 1 : -1;
    });
}

export function getMarkdownContentSlugs() {
  return fs
    .readdirSync(path.join(ARTICLES_DIR), { withFileTypes: true })
    .filter((file) => file.isFile())
    .map((file) => filenameToSlug(file.name));
}

export function getMarkdownContentForSlug(slug: string) {
  const fileName = slugToFilename(slug);
  const contents = fs.readFileSync(path.join(ARTICLES_DIR, fileName), "utf8");
  const matterResult = matter(contents);
  const frontMatter = toFrontMatter(matterResult.data, fileName);

  return {
    frontMatter,
    content: matterResult.content,
  };
}

/** Article frontmatter as used by the site: the validated schema plus `id` (the guid permalink). */
export type FrontMatter = Frontmatter & { id: string };

/** Validates frontmatter; throws with the file name and the zod error when it does not match. */
function toFrontMatter(
  data: Record<string, unknown>,
  fileName: string,
): FrontMatter {
  const result = frontmatterSchema.safeParse(data);
  if (!result.success) {
    throw new Error(
      `Invalid frontmatter in ${path.join(ARTICLES_DIR, fileName)}:\n${result.error.toString()}`,
    );
  }
  return { ...result.data, id: result.data.guid };
}

const slugToFilename = (slug: string): string => {
  return `${slug}.mdx`;
};

const filenameToSlug = (filename: string): string => {
  return filename.replace(".mdx", "");
};

/**
 * Extracts `##` and `###` headings from markdown, skipping fenced code blocks.
 * Used to build the article contents panel.
 */
export function getMarkdownHeadings(content: string) {
  const headings: Array<{ value: string; depth: number }> = [];
  let inFence = false;

  for (const line of content.split("\n")) {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const match = /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (match?.[1] && match[2]) {
      headings.push({ value: match[2], depth: match[1].length });
    }
  }

  return headings;
}
