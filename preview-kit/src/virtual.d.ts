// Virtual modules provided by the esbuild plugin in `scripts/build-kit.ts`.

declare module "virtual:articles-index" {
  const index: unknown[];
  export default index;
}

/** Every module in `src/app/components/`, keyed by file name without extension. */
declare module "virtual:site-components" {
  const components: Record<string, Record<string, unknown>>;
  export default components;
}

/** Git short sha the kit was built from. */
declare const __KIT_VERSION__: string;
