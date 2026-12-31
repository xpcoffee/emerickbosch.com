/**
 * Entry point of the preview kit (`preview-kit/dist/kit.js`), built by `scripts/build-kit.ts`.
 * Renders an article the way `src/app/articles/[slug]/page.tsx` does, outside Next.js, and
 * exposes the API as `window.SiteKit` (specs/preview-kit.md).
 */
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import * as runtime from "react/jsx-runtime";
import { evaluate } from "@mdx-js/mdx";
import { mdxComponents } from "~/mdx/components";
import { rehypePlugins, remarkPlugins } from "~/mdx/options";
import { LayoutContents } from "~/app/components/Layout";
import { ArticleHeader } from "~/app/components/ArticleHeader";
import { ArticleListItem } from "~/app/components/ArticleListItem";
import { AssetResolverContext, resolveHref, type ResolveAsset } from "./assets";
import { compileComponent } from "./compile";

export type RenderArticleOptions = {
  /** Element to render into. */
  target: HTMLElement;
  /** MDX body without frontmatter. */
  source: string;
  frontmatter: { title: string; faIcon?: string; [k: string]: unknown };
  /** Draft components: name -> TSX source. */
  components?: Record<string, string>;
  /** Maps "/images/x.png" to a usable URL. */
  resolveAsset?: ResolveAsset;
};

type MdastNode = { type: string; children?: MdastNode[] };

/**
 * Same as next-mdx-remote's `removeImportsExportsPlugin`, which the site's `MDXRemote` adds:
 * import/export statements in articles are dropped rather than evaluated.
 */
function removeImportsExports() {
  const strip = (node: MdastNode): void => {
    if (!node.children) return;
    node.children = node.children.filter((child) => child.type !== "mdxjsEsm");
    node.children.forEach(strip);
  };
  return (tree: MdastNode) => strip(tree);
}

const errorMessage = (err: unknown): string =>
  err instanceof Error ? err.message : String(err);

const errorBoxClass =
  "my-3 whitespace-pre-wrap border-2 border-red-600 p-3 font-mono text-sm text-red-700";

/** Shows a render error in place of the subtree that threw, and reports it. */
class ErrorBoundary extends React.Component<
  React.PropsWithChildren<{
    label: string;
    onError: (message: string) => void;
  }>,
  { message: string | null }
> {
  state = { message: null as string | null };

  static getDerivedStateFromError(err: unknown) {
    return { message: errorMessage(err) };
  }

  componentDidCatch(err: unknown) {
    this.props.onError(`${this.props.label}: ${errorMessage(err)}`);
  }

  render() {
    if (this.state.message !== null) {
      return (
        <div role="alert" className={errorBoxClass}>
          {`${this.props.label}: ${this.state.message}`}
        </div>
      );
    }
    return this.props.children;
  }
}

/** Lists the errors found before rendering (compile errors) above the article. */
const ErrorList = ({ errors }: { errors: string[] }) => (
  <div role="alert" data-sitekit-errors="" className={errorBoxClass}>
    <strong>Preview errors</strong>
    <ul>
      {errors.map((message, i) => (
        <li key={i}>{message}</li>
      ))}
    </ul>
  </div>
);

const roots = new WeakMap<HTMLElement, Root>();

function rootFor(target: HTMLElement): Root {
  let root = roots.get(target);
  if (!root) {
    root = createRoot(target);
    roots.set(target, root);
  }
  return root;
}

type MdxContent = React.ComponentType<{ components?: Record<string, unknown> }>;

async function renderArticle(
  opts: RenderArticleOptions,
): Promise<{ errors: string[] }> {
  const { target, source, frontmatter, components: drafts = {} } = opts;
  const resolve: ResolveAsset = opts.resolveAsset ?? ((path) => path);
  const errors: string[] = [];

  const components: Record<string, unknown> = {
    ...mdxComponents,
    img: ({ src, ...rest }: React.ImgHTMLAttributes<HTMLImageElement>) => (
      <img {...rest} src={typeof src === "string" ? resolve(src) : src} />
    ),
    a: ({ href, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
      <a {...rest} href={resolveHref(resolve, href)} />
    ),
  };

  for (const [name, tsx] of Object.entries(drafts)) {
    try {
      components[name] = compileComponent(tsx);
    } catch (err) {
      const message = `Component ${name}: ${errorMessage(err)}`;
      errors.push(message);
      components[name] = () => (
        <div role="alert" className={errorBoxClass}>
          {message}
        </div>
      );
    }
  }

  let Content: MdxContent | null = null;
  try {
    const mod = await evaluate(source, {
      ...(runtime as unknown as Parameters<typeof evaluate>[1]),
      remarkPlugins: [...remarkPlugins, removeImportsExports],
      rehypePlugins,
      development: false,
    });
    Content = mod.default as MdxContent;
  } catch (err) {
    errors.push(`MDX: ${errorMessage(err)}`);
  }

  const compileErrors = [...errors];
  const onRenderError = (message: string) => errors.push(message);

  const tree = (
    <AssetResolverContext.Provider value={resolve}>
      {compileErrors.length > 0 && <ErrorList errors={compileErrors} />}
      <ErrorBoundary label="Render" onError={onRenderError}>
        <LayoutContents>
          <article>
            <ArticleHeader
              title={frontmatter.title}
              description={descriptionOf(frontmatter)}
              lastEdit={lastEditOf(frontmatter)}
            />
            {Content && (
              <ErrorBoundary label="Render" onError={onRenderError}>
                <Content components={components} />
              </ErrorBoundary>
            )}
          </article>
        </LayoutContents>
      </ErrorBoundary>
    </AssetResolverContext.Provider>
  );

  const root = rootFor(target);
  try {
    flushSync(() => root.render(tree));
  } catch (err) {
    errors.push(`Render: ${errorMessage(err)}`);
    root.unmount();
    roots.delete(target);
    target.textContent = `Preview failed: ${errors.join("\n")}`;
  }
  return { errors };
}

export type RenderListItemOptions = {
  /** Element to render into. A `<ul>`/`<ol>` receives the `<li>` directly; anything else gets
   * the home page's `<ul>` around it. */
  target: HTMLElement;
  frontmatter: {
    title: string;
    description?: string;
    faIcon?: string;
    date?: string | Date;
    lastEdit?: string | Date;
    [k: string]: unknown;
  };
  slug: string;
};

/** Frontmatter dates arrive as `Date` objects or strings (YAML/JSON); invalid ones are dropped. */
function toDate(value: unknown): Date | undefined {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? undefined : value;
  if (typeof value === "string" || typeof value === "number") {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
  }
  return undefined;
}

type Meta = Record<string, unknown>;

const descriptionOf = ({ description }: Meta): string | undefined =>
  typeof description === "string" ? description : undefined;

/** Same default as the frontmatter schema: lastEdit falls back to date. */
const lastEditOf = ({ lastEdit, date }: Meta): Date | undefined =>
  toDate(lastEdit) ?? toDate(date);

/** Renders the home page card for an article, as `src/app/page.tsx` does for each entry. */
function renderListItem(opts: RenderListItemOptions): void {
  const { target, frontmatter, slug } = opts;
  const item = (
    <ArticleListItem
      articlePath={slug}
      title={frontmatter.title}
      description={descriptionOf(frontmatter)}
      faIconName={frontmatter.faIcon}
      lastEdit={lastEditOf(frontmatter)}
    />
  );
  const isList = target.tagName === "UL" || target.tagName === "OL";
  const root = rootFor(target);
  flushSync(() =>
    root.render(isList ? item : <ul className="article-list">{item}</ul>),
  );
}

const SiteKit = {
  renderArticle,
  renderListItem,
  compileComponent,
  version: __KIT_VERSION__,
};

export type SiteKitApi = typeof SiteKit;

declare global {
  interface Window {
    SiteKit: SiteKitApi;
  }
}

window.SiteKit = SiteKit;
