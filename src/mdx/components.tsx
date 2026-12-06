import Link from "next/link";
import Image from "next/image";
import Card from "~/app/components/Card";
import IconParagraph from "~/app/components/IconParagraph";
import { PullQuote } from "~/app/components/Pullquote";
import { Disclaimer } from "~/app/components/Disclaimer";
import { PatternArticleList } from "~/app/components/PatternArticleList";
import IconCheckCircle from "~/app/components/IconCheckCircle";
import { ModalScale } from "~/app/components/Scale";
import ArticleImage from "~/app/components/ArticleImage";
import { H2, H3 } from "~/app/components/AnchoredHeadings";
import CodeBlock from "~/app/components/CodeBlock";
import CityInUse from "~/app/components/CityInUse";
import FlowDiagram from "~/app/components/FlowDiagram";
import TrustOverTime from "~/app/components/TrustOverTime";

/**
 * Components available to every article without an import.
 */
export const mdxComponents = {
  Card: Card,
  IconParagraph: IconParagraph,
  Link: Link,
  Image: Image,
  PullQuote: PullQuote,
  Disclaimer: Disclaimer,
  PatternArticleList: PatternArticleList,
  IconCheckCircle: IconCheckCircle,
  ModalScale: ModalScale,
  ArticleImage: ArticleImage,
  img: ArticleImage,
  h2: H2,
  h3: H3,
  pre: CodeBlock,
  // Draft components (added by draft-to-repo), alphabetical:
  CityInUse: CityInUse,
  FlowDiagram: FlowDiagram,
  TrustOverTime: TrustOverTime,
};
