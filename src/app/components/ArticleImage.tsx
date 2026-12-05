import React from "react";
import fs from "fs";
import path from "path";
import { imageSize } from "image-size";

type Props = React.ImgHTMLAttributes<HTMLImageElement>;

/**
 * Renders article images with their intrinsic width and height (read at build time)
 * so the page doesn't jump as they load, and lazy-loads them.
 */
const ArticleImage = ({ src, alt = "", width, height, ...rest }: Props) => {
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
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={width ?? dimensions.width}
      height={height ?? dimensions.height}
      loading="lazy"
      decoding="async"
      {...rest}
    />
  );
};

export default ArticleImage;
