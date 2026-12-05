import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ToolPanel } from "./ToolPanel";
import { SocialInfo } from "./SocialInfo";
import { AboutLink } from "./AboutLink";
import { EmojiLogo } from "./EmojiLogo";
import { ThisIsMySite } from "./TagLine";
import { Title } from "./Title";

type LayoutProps = React.PropsWithChildren<{
  toolPanelContents?: React.ReactNode;
}>;

/**
 * A server component: only ToolPanel (the contents toggle) ships JavaScript.
 *
 * The document itself scrolls (no fixed-height inner scroll box), so phones get
 * native behaviour: collapsing address bar, tap-to-top and scroll restoration.
 *
 * Header: title | logo | about, on one row at every width.
 * Middle: optional contents panel (left, sticky, from lg) | content.
 * Footer: emoji | tagline | social.
 *
 * `LayoutContents` is everything inside the page `<body>`. `Layout` wraps it in `<body>`; the
 * preview kit renders it into an existing element so it does not nest a second `<body>`.
 */
const LayoutContents = ({ children, toolPanelContents }: LayoutProps) => {
  const hasPanel = Boolean(toolPanelContents);

  return (
    <div id="app-layout" className={hasPanel ? "pb-16 lg:pb-0" : undefined}>
      <header className="mx-auto grid w-full max-w-[900px] grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 pt-4 md:px-5 md:pt-6">
        <Title className="justify-self-start" titleText="emerickbosch.com" />
        <Link
          className="justify-self-center dark:rounded-full dark:border-2 dark:border-slate-300"
          href="/"
          aria-label="Home"
        >
          <Image
            alt="xpcoffee icon"
            height="45"
            width="45"
            src="/xpcoffee-icon.svg"
            className="h-9 w-9 md:h-[45px] md:w-[45px]"
            priority
          />
        </Link>
        <AboutLink className="justify-self-end" />
      </header>
      <hr className="mx-auto mt-4 hidden max-w-[900px] md:block" />

      <div
        className={
          hasPanel
            ? "lg:grid lg:grid-cols-[minmax(240px,1fr)_minmax(0,900px)_minmax(0,1fr)] lg:gap-5"
            : undefined
        }
      >
        {hasPanel && <ToolPanel>{toolPanelContents}</ToolPanel>}
        <main className="read-width mx-auto w-full px-5 py-5 text-gray-800 md:py-8 dark:text-gray-400">
          {children}
        </main>
      </div>

      <footer className="mx-auto flex w-full max-w-[900px] flex-col items-center gap-5 px-5 py-8 md:flex-row md:justify-between md:gap-3">
        <EmojiLogo className="order-3 md:order-1" />
        <ThisIsMySite className="order-1 md:order-2" />
        <SocialInfo className="order-2 md:order-3" />
      </footer>
    </div>
  );
};

const Layout = (props: LayoutProps) => {
  return (
    <body>
      <LayoutContents {...props} />
    </body>
  );
};

export { Layout, LayoutContents };
