import React from "react";

type Props = React.PropsWithChildren<{ heading: string; href: string }>;

export const ArticleHeading = ({ heading, href, children }: Props) => {
  return (
    <li key={href}>
      <a
        className={
          "block px-3 py-2 leading-snug transition-colors duration-150 lg:py-1.5"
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
