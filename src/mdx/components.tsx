import Link from "next/link";
import Image from "next/image";
import Card from "~/app/components/Card";
import IconParagraph from "~/app/components/IconParagraph";
import { PullQuote } from "~/app/components/Pullquote";
import { Disclaimer } from "~/app/components/Disclaimer";
import { PatternArticleList } from "~/app/components/PatternArticleList";
import IconCheckCircle from "~/app/components/IconCheckCircle";
import { ModalScale } from "~/app/components/Scale";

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
};
