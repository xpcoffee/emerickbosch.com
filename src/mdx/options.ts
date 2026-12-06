import remarkGfm from "remark-gfm";
import rehypePrismPlus from "rehype-prism-plus";
import rehypeCodeTitles from "rehype-code-titles";
import rehypeCodeMeasure from "./rehypeCodeMeasure";

export const remarkPlugins = [remarkGfm];

export const rehypePlugins = [
  // order matters!
  rehypeCodeTitles,
  rehypePrismPlus,
  rehypeCodeMeasure, // after prism: it reads the `code-line` spans prism makes
];
