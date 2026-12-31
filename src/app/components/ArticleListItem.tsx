import React from "react";
import Link from "next/link";
import { getIcon } from "~/utils/fontAwesome";
import { formatDate } from "~/utils/formatDate";

interface Props {
  articlePath: string;
  title?: string;
  description?: string;
  faIconName?: string;
  lastEdit?: Date;
}

/** One row of an article list. Goes inside `<ul className="article-list">`. */
const ArticleListItem = ({
  articlePath,
  title,
  description,
  faIconName,
  lastEdit,
}: Props) => (
  <li>
    <Link href={`/articles/${articlePath}`}>
      <span className="article-list-icon">{getIcon(faIconName)}</span>
      <span className="article-list-title">{title ?? "untitled"}</span>
      {description && (
        <span className="article-list-description">{description}</span>
      )}
      {lastEdit && (
        <time dateTime={formatDate(lastEdit)}>
          last edit {formatDate(lastEdit)}
        </time>
      )}
    </Link>
  </li>
);

export { ArticleListItem };
