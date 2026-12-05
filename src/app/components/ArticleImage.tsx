import React from "react";

type Props = React.ImgHTMLAttributes<HTMLImageElement>;

/**
 * Article images load lazily. Safe in the browser (preview kit); the site build swaps in
 * `SizedArticleImage`, which also sets width and height so the page doesn't jump.
 */
const ArticleImage = ({ alt = "", ...rest }: Props) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img alt={alt} loading="lazy" decoding="async" {...rest} />
);

export default ArticleImage;
