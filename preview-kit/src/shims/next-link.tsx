/**
 * Stand-in for `next/link` in the preview kit: a plain `<a href>` with the same props.
 * Next-only props are dropped so they do not end up as DOM attributes.
 */
import React from "react";
import { resolveHref, useResolveAsset } from "../assets";

type LinkProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string | { pathname?: string | null };
  prefetch?: boolean | null;
  replace?: boolean;
  scroll?: boolean;
  shallow?: boolean;
  passHref?: boolean;
  legacyBehavior?: boolean;
  locale?: string | false;
};

const Link = React.forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  {
    href,
    prefetch: _prefetch,
    replace: _replace,
    scroll: _scroll,
    shallow: _shallow,
    passHref: _passHref,
    legacyBehavior: _legacyBehavior,
    locale: _locale,
    ...rest
  },
  ref,
) {
  const resolve = useResolveAsset();
  const url = typeof href === "string" ? href : href.pathname ?? undefined;
  return <a ref={ref} href={resolveHref(resolve, url)} {...rest} />;
});

export default Link;
