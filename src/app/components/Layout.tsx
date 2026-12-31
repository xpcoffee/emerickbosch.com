import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ToolPanel } from "./ToolPanel";
import { SocialInfo } from "./SocialInfo";
import { AboutLink } from "./AboutLink";
import { EmojiLogo } from "./EmojiLogo";
import { ThisIsMySite } from "./TagLine";
import { Stripes } from "./Stripes";
import { Title } from "./Title";

type LayoutProps = React.PropsWithChildren<{
  toolPanelContents?: React.ReactNode;
  /** Shows the coffee cup stain under the banner. */
  stain?: boolean;
}>;

/**
 * A server component: only ToolPanel (the contents toggle) ships JavaScript.
 *
 * The document itself scrolls (no fixed-height inner scroll box), so phones get
 * native behaviour: collapsing address bar, tap-to-top and scroll restoration.
 *
 * Header: title | about, then the poster banner (badge over stripes).
 * Middle: optional contents panel (left, sticky, from lg) | content.
 * Footer: stripes, then icons | tagline | social.
 *
 * `LayoutContents` is everything inside the page `<body>`. `Layout` wraps it in `<body>`; the
 * preview kit renders it into an existing element so it does not nest a second `<body>`.
 */
const LayoutContents = ({
  children,
  toolPanelContents,
  stain,
}: LayoutProps) => {
  const hasPanel = Boolean(toolPanelContents);

  return (
    <div id="app-layout" className={hasPanel ? "pb-11 lg:pb-0" : undefined}>
      <header className="site-header">
        <nav aria-label="Site">
          <Title titleText="emerickbosch.com" />
          <AboutLink />
        </nav>
        <div className="banner">
          <Stripes />
          <Link className="badge" href="/" aria-label="Home">
            {/* Sized in CSS. The file adapts itself: less detail when small, dark-mode colours. */}
            <Image
              alt="xpcoffee: a coffee cup inside a gear"
              height="160"
              width="160"
              src="/xpcoffee-badge.svg"
              priority
            />
          </Link>
        </div>
        {stain && <div className="stain" aria-hidden="true" />}
      </header>

      <div
        className={
          hasPanel
            ? "lg:grid lg:grid-cols-[minmax(240px,1fr)_minmax(0,900px)_minmax(0,1fr)] lg:gap-5"
            : undefined
        }
      >
        {hasPanel && <ToolPanel>{toolPanelContents}</ToolPanel>}
        <main className="read-width mx-auto w-full px-5 py-7 md:py-12">
          {children}
        </main>
      </div>

      <footer className="site-footer">
        <Stripes />
        <div className="mx-auto grid w-full max-w-[1100px] items-center justify-items-center gap-5 px-5 py-9 md:grid-cols-[1fr_auto_1fr]">
          <EmojiLogo className="order-1 md:justify-self-start" />
          <ThisIsMySite className="order-2" />
          <SocialInfo className="order-3 md:justify-self-end" />
        </div>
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
