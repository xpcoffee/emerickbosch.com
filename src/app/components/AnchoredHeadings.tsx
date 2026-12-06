import React from "react";
import { getHeadingLink } from "~/utils/headings";

function textOf(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return textOf(node.props.children);
  }
  return "";
}

type HeadingProps = React.HTMLAttributes<HTMLHeadingElement>;

function idFor(children: React.ReactNode) {
  return getHeadingLink(textOf(children)).slice(1);
}

/** h2/h3 with ids matching the links in the contents panel. */
export const H2 = ({ children, ...rest }: HeadingProps) => (
  <h2 id={idFor(children)} {...rest}>
    {children}
  </h2>
);

export const H3 = ({ children, ...rest }: HeadingProps) => (
  <h3 id={idFor(children)} {...rest}>
    {children}
  </h3>
);
