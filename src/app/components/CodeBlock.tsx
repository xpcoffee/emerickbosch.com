"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Every fenced code block in an article (`pre` in the MDX components map).
 *
 * On phones (CSS, no JavaScript needed):
 * - the font shrinks to fit the block's widest line, between 12px and 14px;
 * - long lines wrap, and a wrapped line continues indented past its own indent, so the code
 *   keeps its shape. `--cols` and `--i` come from `rehypeCodeMeasure` at build time.
 *
 * Blocks too wide for a phone get a small toolbar:
 * - Wrap: switch wrapping off or on. The choice holds for every block and is remembered.
 * - Expand: the block fills the screen. On a phone held upright it turns sideways, like a video
 *   player going full screen; turning the phone keeps it readable either way.
 */

type PreProps = React.HTMLAttributes<HTMLPreElement>;

/** Widest line at which a block still reads comfortably on a phone without help. */
const PHONE_COLS = 40;
/** Widest line that fits the 900px desktop column at 16px. */
const DESKTOP_COLS = 80;

const WRAP_KEY = "code-wrap";
const WRAP_EVENT = "code-wrap-change";
type Wrap = "on" | "off" | undefined;

const readWrap = (): Wrap => {
  try {
    const v = localStorage.getItem(WRAP_KEY);
    return v === "on" || v === "off" ? v : undefined;
  } catch {
    return undefined;
  }
};

const saveWrap = (wrap: "on" | "off") => {
  try {
    localStorage.setItem(WRAP_KEY, wrap);
  } catch {
    // private mode: the choice lasts for this page only
  }
  window.dispatchEvent(new CustomEvent(WRAP_EVENT));
};

/** Whether a block currently wraps: phones wrap unless told not to, wider screens only when asked. */
const isWrapping = (wrap: Wrap) =>
  wrap ? wrap === "on" : window.matchMedia("(max-width: 640px)").matches;

const Icon = ({ d }: { d: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={d} />
  </svg>
);
const icons = {
  wrap: "M3 6h18M3 12h15a3 3 0 0 1 0 6h-4m0 0 2-2m-2 2 2 2M3 18h7",
  expand: "M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7",
  close: "M18 6 6 18M6 6l12 12",
  rotate: "M4 9V5h4M4 5l3.5 3.5A8 8 0 1 1 4 13",
  smaller: "M5 12h14",
  bigger: "M12 5v14M5 12h14",
};

const columnsOf = (style: PreProps["style"]) =>
  Number((style as Record<string, unknown> | undefined)?.["--cols"] ?? 0) || 0;

export const CodeBlock = ({
  children,
  style,
  className,
  ...rest
}: PreProps) => {
  const cols = columnsOf(style);
  const [wrap, setWrap] = useState<Wrap>(undefined);
  const [wrapping, setWrapping] = useState<boolean>();
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const sync = () => {
      const w = readWrap();
      setWrap(w);
      setWrapping(isWrapping(w));
    };
    sync();
    window.addEventListener(WRAP_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(WRAP_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const toggleWrap = () => saveWrap(isWrapping(wrap) ? "off" : "on");

  const pre = (
    <pre {...rest} className={className} style={style}>
      {children}
    </pre>
  );

  if (cols <= PHONE_COLS) return <div className="code-block">{pre}</div>;

  return (
    <div
      className="code-block code-block--wide"
      data-wrap={wrap}
      data-desktop-tools={cols > DESKTOP_COLS || undefined}
    >
      <div className="code-tools">
        <button
          type="button"
          onClick={toggleWrap}
          aria-pressed={wrapping}
          title="Wrap long lines"
        >
          <Icon d={icons.wrap} />
          Wrap
        </button>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          title="Read full screen"
        >
          <Icon d={icons.expand} />
          Expand
        </button>
      </div>
      {pre}
      {expanded && (
        <FullScreenCode
          cols={cols}
          className={className}
          style={style}
          wrap={wrap}
          onToggleWrap={toggleWrap}
          onClose={() => setExpanded(false)}
        >
          {children}
        </FullScreenCode>
      )}
    </div>
  );
};

type FullProps = React.PropsWithChildren<{
  cols: number;
  className?: string;
  style?: PreProps["style"];
  wrap: Wrap;
  onToggleWrap: () => void;
  onClose: () => void;
}>;

/** Approximate width of one monospace character, in ems. */
const CHAR_EM = 0.61;

const isTouch = () =>
  navigator.maxTouchPoints > 0 ||
  window.matchMedia("(pointer: coarse)").matches;

const FullScreenCode = ({
  cols,
  className,
  style,
  wrap,
  onToggleWrap,
  onClose,
  children,
}: FullProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [fontSize, setFontSize] = useState<number>();
  const [sideways, setSideways] = useState(false);
  const [touch, setTouch] = useState(false);
  useEffect(() => setTouch(isTouch()), []);
  const fsWrap = wrap === "on"; // full screen is for reading long lines whole: wrap only when asked

  /** Biggest font that fits the widest line across the reading direction, between 12px and 16px. */
  const fit = useCallback(() => {
    const el = ref.current?.querySelector(".code-full-body");
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rotated =
      ref.current?.dataset.sideways !== undefined &&
      window.matchMedia("(orientation: portrait)").matches;
    const across = (rotated ? rect.height : rect.width) - 32;
    setFontSize(
      Math.max(12, Math.min(16, Math.floor(across / (cols * CHAR_EM)))),
    );
  }, [cols]);

  useEffect(() => {
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);

    // Like a video player: go full screen and turn landscape where the browser allows it
    // (Android). On touch screens the block is also marked sideways: CSS turns it only while the
    // screen is still upright (iPhone, or rotation lock on), so turning the phone reads it.
    const el = ref.current;
    if (isTouch()) setSideways(true);
    let fullscreen = false;
    const enter = async () => {
      try {
        if (!el?.requestFullscreen) return;
        await el.requestFullscreen({ navigationUI: "hide" });
        fullscreen = true;
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (o: string) => Promise<void>;
        };
        await orientation.lock?.("landscape");
      } catch {
        // not allowed here: the sideways layout covers it
      }
    };
    void enter();

    const onFsChange = () => {
      if (fullscreen && !document.fullscreenElement) onClose();
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => {
      root.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFsChange);
      if (document.fullscreenElement)
        void document.exitFullscreen().catch(() => undefined);
    };
  }, [onClose]);

  useEffect(() => {
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [fit, sideways]);

  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>(".code-full-close")?.focus();
  }, []);

  const step = (d: number) =>
    setFontSize((s) => Math.max(10, Math.min(24, (s ?? 14) + d)));

  return createPortal(
    <div
      ref={ref}
      className="code-full"
      role="dialog"
      aria-modal="true"
      aria-label="Code, full screen"
      data-sideways={sideways || undefined}
      data-wrap={fsWrap ? "on" : "off"}
    >
      <div className="code-tools code-full-tools">
        <button
          type="button"
          onClick={() => step(-1)}
          aria-label="Smaller text"
        >
          <Icon d={icons.smaller} />A
        </button>
        <button type="button" onClick={() => step(1)} aria-label="Bigger text">
          <Icon d={icons.bigger} />A
        </button>
        <button type="button" onClick={onToggleWrap} aria-pressed={fsWrap}>
          <Icon d={icons.wrap} />
          Wrap
        </button>
        {touch && (
          <button
            type="button"
            onClick={() => setSideways((s) => !s)}
            aria-pressed={sideways}
          >
            <Icon d={icons.rotate} />
            Turn
          </button>
        )}
        <button type="button" className="code-full-close" onClick={onClose}>
          <Icon d={icons.close} />
          Close
        </button>
      </div>
      <div className="code-full-body">
        <pre className={className} style={{ ...style, fontSize }}>
          {children}
        </pre>
      </div>
    </div>,
    document.body,
  );
};

export default CodeBlock;
