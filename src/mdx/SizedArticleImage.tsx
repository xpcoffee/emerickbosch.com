import React from "react";
import fs from "fs";
import path from "path";
import { imageSize } from "image-size";
import ArticleImage from "~/app/components/ArticleImage";

type Props = React.ImgHTMLAttributes<HTMLImageElement>;

/**
 * Build-time version of ArticleImage: reads the image's intrinsic width and height from
 * public/ so the browser can reserve space before it loads. Server only (uses fs), so it lives
 * outside src/app/components, which the preview kit bundles for the browser.
 */
const SizedArticleImage = ({ src, width, height, ...rest }: Props) => {
  let dimensions: { width?: number; height?: number } = {};

  if (typeof src === "string" && src.startsWith("/") && !width && !height) {
    try {
      const file = path.join(process.cwd(), "public", src);
      dimensions = imageSize(fs.readFileSync(file));
    } catch {
      // Unknown size: fall back to a plain lazy image.
    }
  }

  return (
    <ArticleImage
      src={src}
      width={width ?? dimensions.width}
      height={height ?? dimensions.height}
      {...rest}
    />
  );
};

export default SizedArticleImage;
