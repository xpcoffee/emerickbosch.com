import React from "react";
import { formatDate } from "~/utils/formatDate";

type Props = {
  title: string;
  description?: string;
  lastEdit?: Date;
};

/** Top of an article: title, description and a quiet last-edit date. */
const ArticleHeader = ({ title, description, lastEdit }: Props) => (
  <header className="article-header">
    <h1>{title}</h1>
    {description && <p>{description}</p>}
    {lastEdit && (
      <time dateTime={formatDate(lastEdit)}>last edit {formatDate(lastEdit)}</time>
    )}
  </header>
);

export { ArticleHeader };
