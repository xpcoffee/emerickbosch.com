import remarkGfm from "remark-gfm";
import rehypePrismPlus from "rehype-prism-plus";
import rehypeCodeTitles from "rehype-code-titles";

export const remarkPlugins = [remarkGfm];

export const rehypePlugins = [
  // order matters!
  rehypeCodeTitles,
  rehypePrismPlus,
];
