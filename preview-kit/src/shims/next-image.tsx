/**
 * Stand-in for `next/image` in the preview kit: renders a plain `<img>` with `src` passed
 * through `resolveAsset`. Next-only props are dropped.
 */
import React from "react";
import { useResolveAsset } from "../assets";

type ImageProps = Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src"> & {
  src: string | { src: string };
  priority?: boolean;
  fill?: boolean;
  quality?: number | string;
  placeholder?: string;
  blurDataURL?: string;
  unoptimized?: boolean;
  loader?: unknown;
};

const Image = React.forwardRef<HTMLImageElement, ImageProps>(function Image(
  {
    src,
    alt,
    width,
    height,
    className,
    priority: _priority,
    fill: _fill,
    quality: _quality,
    placeholder: _placeholder,
    blurDataURL: _blurDataURL,
    unoptimized: _unoptimized,
    loader: _loader,
    ...rest
  },
  ref,
) {
  const resolve = useResolveAsset();
  const path = typeof src === "string" ? src : src.src;
  return (
    <img
      ref={ref}
      {...rest}
      src={resolve(path)}
      alt={alt}
      width={width}
      height={height}
      className={className}
    />
  );
});

export default Image;
