import { createContext, useContext } from "react";

/** Maps an asset path such as `/images/x.png` to a URL the preview page can load. */
export type ResolveAsset = (path: string) => string;

const identity: ResolveAsset = (path) => path;

export const AssetResolverContext = createContext<ResolveAsset>(identity);

export const useResolveAsset = (): ResolveAsset =>
  useContext(AssetResolverContext);

/** `resolveAsset` applies to links only when they point into `/images/`. */
export const resolveHref = (
  resolve: ResolveAsset,
  href: string | undefined,
): string | undefined => (href?.startsWith("/images/") ? resolve(href) : href);
