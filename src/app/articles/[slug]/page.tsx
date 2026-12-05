import { MDXRemote } from "next-mdx-remote/rsc";
import { mdxComponents } from "~/mdx/components";
import { rehypePlugins, remarkPlugins } from "~/mdx/options";
import {
  getMarkdownContentForSlug,
  getMarkdownMetadata,
} from "~/utils/markdownUtils";
import { Layout } from "~/app/components/Layout";
import { getIcon } from "~/utils/fontAwesome";
import ArticleRedirect from "~/app/components/ArticleRedirect";
import "~/styles/prism.css";

type Props = {
  // there has to be a more sane way of typechecking static params.....
  params: { slug: string };
};

const Article = ({ params }: Props) => {
  const slug = params.slug;

  // redirect permalinks to their articles
  const permalinkedArticle = getMarkdownMetadata().find(
    ({ id }) => slug === id,
  );
  if (permalinkedArticle) {
    return (
      <ArticleRedirect articlePath={`/articles/${permalinkedArticle.slug}`} />
    );
  }

  const article = getMarkdownContentForSlug(slug);
  const icon = getIcon(article.frontMatter?.faIcon);
  const mdxOptions = {
    mdxOptions: {
      rehypePlugins,
      remarkPlugins,
      tsx: true,
    },
  };

  return (
    <Layout>
      <article>
        <h1>
          {icon}
          {article.frontMatter.title}
        </h1>
        <MDXRemote
          source={article.content}
          options={mdxOptions}
          components={mdxComponents}
        />
      </article>
    </Layout>
  );
};

export default Article;

/**
 * Tells nextjs which slugs should be rendered statically.
 */
export const generateStaticParams = async () => {
  const slugs = [];
  for (const metadata of getMarkdownMetadata()) {
    slugs.push({ slug: metadata.slug });
    slugs.push({ slug: metadata.id }); // permalinks for each article; allows titles to change
  }
  return slugs;
};

export const generateMetadata = ({ params }: Props) => {
  const permalinkedArticle = getMarkdownMetadata().find(
    ({ id }) => params.slug === id,
  );

  const article = getMarkdownContentForSlug(
    permalinkedArticle?.slug ?? params.slug,
  );
  return {
    title: article.frontMatter.title,
    description: article.frontMatter.description,
    openGraph: {
      siteName: "emerickbosch.com",
      type: "website",
      locale: "en_GB",
      title: article.frontMatter.title,
      description: article.frontMatter.description,
      url: `https://emerickbosch.com/articles/${params.slug}`,
      images: [
        {
          url: "https://emerickbosch.com/xpcoffee-icon.svg", // Must be an absolute URL
          width: 800,
          height: 600,
        },
      ],
    },
  };
};
