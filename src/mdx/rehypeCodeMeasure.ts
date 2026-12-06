/**
 * Measures highlighted code blocks so CSS can lay them out on narrow screens without JavaScript.
 * Runs after rehype-prism-plus, which wraps every source line in `span.code-line`.
 *
 * - `pre` gets `--cols`: the widest line, in characters (tabs count as 4). The phone font size is
 *   picked from it, so short blocks fit the screen without scrolling.
 * - each `span.code-line` gets `--i`: its leading indent, in characters. When a block wraps, a
 *   long line's continuation is indented past its own indent, so the code's shape stays readable.
 */
type Node = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
};

const TAB = 4;

const textOf = (node: Node): string =>
  node.type === "text"
    ? node.value ?? ""
    : (node.children ?? []).map(textOf).join("");

const columns = (line: string) =>
  line.replace(/\t/g, " ".repeat(TAB)).replace(/\s+$/, "").length;

const indentOf = (line: string) => {
  const lead = /^[ \t]*/.exec(line)?.[0] ?? "";
  return columns(lead + "x") - 1;
};

const hasClass = (node: Node, name: string) => {
  const cls = node.properties?.className;
  return Array.isArray(cls) && cls.includes(name);
};

const addStyle = (node: Node, style: string) => {
  node.properties ??= {};
  const prev = node.properties.style;
  node.properties.style =
    typeof prev === "string" && prev ? `${prev};${style}` : style;
};

const measurePre = (pre: Node) => {
  const code = pre.children?.find((c) => c.tagName === "code");
  if (!code) return;
  const lines = (code.children ?? []).filter(
    (c) => c.tagName === "span" && hasClass(c, "code-line"),
  );
  let widest = 0;
  if (lines.length) {
    for (const line of lines) {
      const text = textOf(line).replace(/\n$/, "");
      widest = Math.max(widest, columns(text));
      const indent = indentOf(text);
      if (indent > 0) addStyle(line, `--i:${indent}`);
    }
  } else {
    for (const text of textOf(code).split("\n"))
      widest = Math.max(widest, columns(text));
  }
  addStyle(pre, `--cols:${Math.max(widest, 1)}`);
};

const walk = (node: Node) => {
  if (node.tagName === "pre") return measurePre(node);
  node.children?.forEach(walk);
};

export const rehypeCodeMeasure = () => (tree: Node) => walk(tree);

export default rehypeCodeMeasure;
