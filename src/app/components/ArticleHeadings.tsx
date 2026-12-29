import { type FC, type PropsWithChildren } from "react";
import { type HeadingData, renderHeadings } from "~/utils/headings";
import { ArticleHeading } from "./ArticleHeading";

type Props = PropsWithChildren<{ headings: HeadingData[]; depth?: number }>;

const ArticleHeadings = ({ headings }: Props) => {
  return renderHeadings({
    headings,
    Heading: ArticleHeading,
    HeadingGroup,
    RootHeadingGroup,
  });
};

const RootHeadingGroup: FC<PropsWithChildren> = ({ children }) => {
  return (
    <ul
      tabIndex={0}
      aria-label="Article contents"
      className="quicksand m-0 flex w-full list-none flex-col gap-1 p-0 lg:gap-0"
    >
      {children}
    </ul>
  );
};

const HeadingGroup: FC<PropsWithChildren> = ({ children }) => {
  return (
    <ul tabIndex={-1} className="m-0 mt-1 flex w-full list-none flex-col gap-1 p-0 pl-3 lg:mt-0 lg:gap-0 lg:pl-0">
      {children}
    </ul>
  );
};

export { ArticleHeadings };
