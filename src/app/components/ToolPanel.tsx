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
 * Article contents.
 * - Below lg: a bottom bar with Home and a Contents toggle that opens a sheet.
 * - From lg: a sticky column to the left of the article.
 */
export const ToolPanel = ({
  children,
  className = "",
}: React.PropsWithChildren<{ className?: string }>) => {
  const [showPanel, setShowPanel] = useState(false);

  if (!children) {
    return null;
  }

  // Close the mobile sheet after following a heading link.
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
        " fixed bottom-0 z-20 flex max-h-full w-full flex-col justify-end drop-shadow-[0_0_5px_rgba(0,0,0,0.1)]" +
        " lg:sticky lg:top-0 lg:block lg:max-h-screen lg:w-auto lg:justify-self-end lg:overflow-y-auto lg:py-8 lg:drop-shadow-none"
      }
    >
      <div
        onClick={onPanelClick}
        className={
          "grow overflow-y-auto bg-white pt-5 dark:bg-slate-800" +
          " lg:max-w-[300px] lg:grow-0 lg:bg-inherit lg:pt-0 lg:dark:bg-inherit" +
          (showPanel ? "" : " hidden lg:block")
        }
      >
        {children}
      </div>
      <div className="flex h-16 items-center justify-center bg-gray-50 text-center text-lg dark:bg-gray-700 dark:text-gray-300 lg:hidden">
        <Link
          href="/"
          className="flex h-full w-full max-w-[30%] items-center justify-center text-gray-600 visited:text-gray-600 dark:text-gray-300 dark:visited:text-gray-300"
          aria-label="Home"
        >
          <Icon icon={faHome} />
        </Link>
        <button
          className="h-full w-full max-w-[30%]"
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
