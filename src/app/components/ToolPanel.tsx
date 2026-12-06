"use client";

import React, { useState } from "react";
import Link from "next/link";
import { type IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { faBars, faHome, faTimes } from "@fortawesome/free-solid-svg-icons";

/**
 * Draws a FontAwesome icon as a plain SVG, so this client component doesn't pull
 * the FontAwesome React runtime into the browser bundle.
 */
const Icon = ({ icon }: { icon: IconDefinition }) => {
  const [width, height, , , path] = icon.icon;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="inline-block h-[1em] w-auto"
      aria-hidden="true"
      fill="currentColor"
    >
      <path d={Array.isArray(path) ? path.join(" ") : path} />
    </svg>
  );
};

/**
 * Frosted-glass surface shared by the contents card and the mobile bar. Tailwind 3 emits only the
 * unprefixed backdrop-filter, so the -webkit- one is added for Safari before 18.
 * Below lg the card and bar float over text, so they are more opaque to stay readable.
 */
const glass =
  " border border-gray-900/10 shadow-lg shadow-gray-900/10 backdrop-blur [-webkit-backdrop-filter:blur(8px)] lg:border-gray-900/5 lg:shadow-gray-900/5" +
  " bg-slate-200/85 lg:bg-white/60" +
  " dark:border-white/10 dark:bg-slate-800/80 dark:shadow-black/30 lg:dark:border-white/10 lg:dark:bg-slate-800/40 lg:dark:shadow-black/30";

/**
 * Article contents.
 * - Below lg: a small floating bar (Home, Contents) that opens a card above it.
 * - From lg: a sticky card to the left of the article.
 *
 * Uses box-shadow rather than a CSS filter: a filter on a fixed element makes mobile Safari
 * repaint it while scrolling, which showed as the bar clipping and jumping.
 */
export const ToolPanel = ({
  children,
  className = "",
}: React.PropsWithChildren<{ className?: string }>) => {
  const [showPanel, setShowPanel] = useState(false);

  if (!children) {
    return null;
  }

  // Close the mobile card after following a heading link.
  const onPanelClick = (event: React.MouseEvent) => {
    if ((event.target as HTMLElement).closest("a")) {
      setShowPanel(false);
    }
  };

  return (
    <aside
      aria-label="Article contents"
      className={
        className +
        " pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 px-3" +
        " pb-[max(0.75rem,env(safe-area-inset-bottom))]" +
        " lg:pointer-events-auto lg:sticky lg:top-0 lg:block lg:max-h-screen lg:justify-self-end" +
        " lg:overflow-y-auto lg:px-3 lg:py-8"
      }
    >
      <div
        onClick={onPanelClick}
        className={
          "pointer-events-auto max-h-[60vh] w-full max-w-md overflow-y-auto overscroll-contain rounded-2xl p-3" +
          glass +
          " lg:max-h-none lg:w-auto lg:max-w-[280px] lg:overflow-visible lg:p-4" +
          (showPanel ? "" : " hidden lg:block")
        }
      >
        {children}
      </div>
      <div
        className={
          "pointer-events-auto flex h-11 w-44 items-center rounded-full text-gray-600 dark:text-gray-300 lg:hidden" +
          glass
        }
      >
        <Link
          href="/"
          className="flex h-full flex-1 items-center justify-center rounded-l-full text-gray-600 visited:text-gray-600 dark:text-gray-300 dark:visited:text-gray-300"
          aria-label="Home"
        >
          <Icon icon={faHome} />
        </Link>
        <span className="h-5 w-px bg-gray-900/10 dark:bg-white/10" aria-hidden="true" />
        <button
          className="flex h-full flex-1 items-center justify-center rounded-r-full"
          onClick={() => setShowPanel((previous) => !previous)}
          aria-label={showPanel ? "Close contents" : "Contents"}
          aria-expanded={showPanel}
        >
          <Icon icon={showPanel ? faTimes : faBars} />
        </button>
      </div>
    </aside>
  );
};
