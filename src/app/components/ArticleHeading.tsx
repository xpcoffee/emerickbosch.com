import React from "react";

type Props = React.PropsWithChildren<{ heading: string; href: string }>;

export const ArticleHeading = ({ heading, href, children }: Props) => {
  return (
    <li key={href}>
      <a
        className={
          "block px-3 py-2 leading-snug transition-colors duration-150 lg:py-1.5" +
          " text-gray-600 visited:text-gray-600 hover:text-orange-500 visited:hover:text-orange-500" +
          " dark:text-gray-300 dark:visited:text-gray-300 dark:hover:text-orange-400 dark:visited:hover:text-orange-400"
        }
        href={href}
        data-dismiss="modal"
      >
        <div data-dismiss="modal">{heading}</div>
      </a>
      {children}
    </li>
  );
};
