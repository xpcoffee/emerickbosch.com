"use client";

import React, { useEffect, useRef, useState } from "react";

/** Height of the collapsed drawer strip below lg. Keep in sync with `pb-11` in Layout. */
const STRIP_PX = 44;
/** How far a drag has to travel before letting go opens or closes the drawer. */
const DRAG_THRESHOLD_PX = 40;

const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return isDesktop;
};

/**
 * Article contents.
 * - Below lg: a drawer docked to the bottom edge. Collapsed, only a slim full-width strip shows;
 *   tap it or drag it up to open the section list, drag down, tap outside or press Escape to
 *   close. The strip is opaque, so it reads as part of the page rather than floating over text.
 * - From lg: a sticky, borderless list to the left of the article. It rests faded and brightens on
 *   hover or keyboard focus, with a thin rail marking the section being read.
 */
export const ToolPanel = ({
  children,
  className = "",
}: React.PropsWithChildren<{ className?: string }>) => {
  const [open, setOpen] = useState(false);
  const [dragY, setDragY] = useState<number | null>(null);
  const drag = useRef<{ startY: number; moved: boolean } | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const isDesktop = useIsDesktop();

  // Keep the collapsed list out of the tab order and away from screen readers on phones.
  useEffect(() => {
    if (list.current) list.current.inert = !isDesktop && !open;
  }, [isDesktop, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Mark the link of the section being read (shown on the rail from lg, and in the drawer).
  useEffect(() => {
    const links = Array.from(list.current?.querySelectorAll<HTMLAnchorElement>('a[href^="#"]') ?? []);
    const targets = links.map((link) =>
      document.getElementById(decodeURIComponent(link.getAttribute("href")!.slice(1))),
    );
    let frame = 0;
    const update = () => {
      frame = 0;
      let current = -1;
      targets.forEach((target, index) => {
        if (target && target.getBoundingClientRect().top < 120) current = index;
      });
      links.forEach((link, index) => link.toggleAttribute("data-active", index === current));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  if (!children) {
    return null;
  }

  /** Distance the sheet is pushed down when closed: everything but the strip. */
  const closedOffset = () => (sheet.current?.offsetHeight ?? STRIP_PX) - STRIP_PX;

  const onPointerDown = (event: React.PointerEvent) => {
    drag.current = { startY: event.clientY, moved: false };
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (!drag.current) return;
    const delta = event.clientY - drag.current.startY;
    if (Math.abs(delta) > 4) drag.current.moved = true;
    if (!drag.current.moved) return;
    const base = open ? 0 : closedOffset();
    setDragY(Math.min(Math.max(base + delta, 0), closedOffset()));
  };

  const onPointerUp = (event: React.PointerEvent) => {
    const current = drag.current;
    drag.current = null;
    setDragY(null);
    if (!current) return;
    if (!current.moved) {
      setOpen((previous) => !previous);
      return;
    }
    const delta = event.clientY - current.startY;
    if (delta < -DRAG_THRESHOLD_PX) setOpen(true);
    else if (delta > DRAG_THRESHOLD_PX) setOpen(false);
  };

  // Close the drawer after following a heading link.
  const onListClick = (event: React.MouseEvent) => {
    if ((event.target as HTMLElement).closest("a")) setOpen(false);
  };

  const translate =
    dragY !== null ? `${dragY}px` : open ? "0px" : `calc(100% - ${STRIP_PX}px)`;

  return (
    <>
      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        className={
          "fixed inset-0 z-20 bg-black/30 transition-opacity duration-200 lg:hidden" +
          (open ? " opacity-100" : " pointer-events-none opacity-0")
        }
      />
      <aside
        aria-label="Article contents"
        className={
          className +
          " fixed inset-x-0 bottom-0 z-30" +
          " lg:sticky lg:top-0 lg:z-auto lg:block lg:max-h-screen lg:justify-self-end lg:overflow-y-auto lg:px-3 lg:py-8"
        }
      >
        <div
          ref={sheet}
          style={{ "--drawer-y": translate } as React.CSSProperties}
          className={
            "flex max-h-[75vh] flex-col rounded-t-2xl border-t border-gray-900/10 bg-slate-50 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(15,23,42,0.08)]" +
            " translate-y-[var(--drawer-y)] dark:border-white/10 dark:bg-slate-800 dark:shadow-[0_-4px_16px_rgba(0,0,0,0.4)]" +
            (dragY === null ? " transition-transform duration-200 ease-out motion-reduce:transition-none" : "") +
            // From lg: no card at all, just the list (see `.article-contents` in globals.css).
            " lg:w-auto lg:max-w-[260px] lg:translate-y-0 lg:rounded-none lg:border-0 lg:bg-transparent lg:pb-0 lg:shadow-none lg:transition-none" +
            " lg:dark:bg-transparent lg:dark:shadow-none"
          }
        >
          <button
            type="button"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => {
              drag.current = null;
              setDragY(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setOpen((previous) => !previous);
              }
            }}
            aria-expanded={open}
            aria-label={open ? "Close contents" : "Open contents"}
            className="flex shrink-0 touch-none select-none flex-col items-center justify-center gap-1 text-sm text-gray-500 dark:text-gray-400 lg:hidden"
            style={{ height: STRIP_PX }}
          >
            <span className="h-1 w-9 rounded-full bg-gray-400/60 dark:bg-gray-500/60" />
            <span className="quicksand leading-none">Contents</span>
          </button>
          <div
            ref={list}
            onClick={onListClick}
            className="article-contents overflow-y-auto overscroll-contain px-3 pb-4 lg:overflow-visible lg:p-0"
          >
            {children}
          </div>
        </div>
      </aside>
    </>
  );
};
