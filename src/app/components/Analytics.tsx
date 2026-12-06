"use client";

import Script from "next/script";
import { useEffect } from "react";

/**
 * Umami Cloud visitor analytics (EU region, cookieless).
 *
 * - The script only records visits on emerickbosch.com (`data-domains`), so local dev and
 *   previews don't pollute the stats.
 * - Clicks on links to other sites are sent as an `outbound-link-click` event with the URL,
 *   so the dashboard shows where readers go from the site.
 *
 * Dashboard: https://cloud.umami.is (website id below).
 */
const UMAMI_WEBSITE_ID = "dfd66547-b1f8-447e-8108-66b70f4126a0";
const SITE_HOST = "emerickbosch.com";

type Umami = { track: (event: string, data?: Record<string, string>) => void };

export function Analytics() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      const link = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link) return;

      let url: URL;
      try {
        url = new URL(link.href, window.location.href);
      } catch {
        return;
      }
      if (!url.protocol.startsWith("http") || url.host === window.location.host) {
        return;
      }

      const umami = (window as unknown as { umami?: Umami }).umami;
      umami?.track("outbound-link-click", { url: url.href });
    };

    document.addEventListener("click", onClick, { capture: true });
    return () =>
      document.removeEventListener("click", onClick, { capture: true });
  }, []);

  return (
    <Script
      src="https://cloud.umami.is/script.js"
      data-website-id={UMAMI_WEBSITE_ID}
      data-domains={SITE_HOST}
      strategy="afterInteractive"
    />
  );
}
