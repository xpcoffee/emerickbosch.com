import React from "react";

type Props = React.PropsWithChildren<{ heading: string; href: string }>;

export const ArticleHeading = ({ heading, href, children }: Props) => {
  return (
    <li key={href}>
      <a
        className={
          "block rounded-lg px-3 py-2 leading-snug lg:py-1.5" +
          " text-gray-600 visited:text-gray-600 hover:bg-gray-900/[0.07] hover:text-orange-500 visited:hover:text-orange-500" +
          " dark:text-gray-300 dark:visited:text-gray-300 dark:hover:bg-white/5 dark:hover:text-orange-400 dark:visited:hover:text-orange-400"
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
