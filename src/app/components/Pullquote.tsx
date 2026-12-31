import React, { type PropsWithChildren } from "react";

/** A quote set as a small poster of its own. */
export const PullQuote = ({
  children,
  citation,
}: PropsWithChildren<{ citation?: string }>) => {
  return (
    <blockquote className="quote">
      <div>{children}</div>
      {citation && <cite>{citation}</cite>}
    </blockquote>
  );
};
