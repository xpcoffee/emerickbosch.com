/**
 * Browser stand-in for `~/utils/markdownUtils` in the preview kit. Reads the bundled
 * `articles-index.json` (written by `scripts/build-articles-index.ts`) instead of `fs`.
 * Same exported names and return shapes; dates are turned back into `Date` objects.
 */
import articlesIndex from "virtual:articles-index";
import type { FrontMatter } from "../../../src/utils/markdownUtils";

export type { FrontMatter };

type IndexEntry = Omit<FrontMatter, "date" | "lastEdit"> & {
  date: string;
  lastEdit: string;
  slug: string;
};

// sorted by most recent first: the index is written in exactly the order the site's
// `getMarkdownMetadata()` returns. Don't sort again: the site's comparator never returns 0, so a
// second sort swaps articles that share a date and the kit would list them in a different order.
export function getMarkdownMetadata(): (FrontMatter & { slug: string })[] {
  return (articlesIndex as IndexEntry[]).map((entry) => ({
    ...entry,
    date: new Date(entry.date),
    lastEdit: new Date(entry.lastEdit),
  }));
}

export function getMarkdownContentSlugs(): string[] {
  return (articlesIndex as IndexEntry[]).map((entry) => entry.slug);
}

/**
 * Article bodies are not bundled into the kit (drafts pass their source to `renderArticle`),
 * so this throws instead of reading `articles/<slug>.mdx`.
 */
export function getMarkdownContentForSlug(slug: string): {
  frontMatter: FrontMatter;
  content: string;
} {
  throw new Error(
    `getMarkdownContentForSlug("${slug}") is not available in the preview kit: article bodies are not bundled.`,
  );
}
