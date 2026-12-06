"use client";

import React, { useState } from "react";

type Line = {
  key: string;
  label: string;
  /** Points as [time, trust], both 0 to 100. */
  points: [number, number][];
  className: string;
  dashed?: boolean;
};

const LINES: Line[] = [
  {
    key: "good",
    label: "Adopt with good decisions",
    points: [[0, 40], [20, 42], [40, 46], [60, 53], [80, 66], [100, 92]],
    className: "text-indigo-800 dark:text-sky-300",
  },
  {
    key: "none",
    label: "Don't adopt",
    points: [[0, 40], [20, 39], [40, 37], [60, 34], [80, 30], [100, 26]],
    className: "text-gray-500 dark:text-gray-400",
    dashed: true,
  },
  {
    key: "bad",
    label: "Adopt with bad decisions",
    points: [[0, 40], [20, 38], [40, 33], [60, 25], [80, 14], [100, 2]],
    className: "text-orange-500 dark:text-orange-300",
  },
];

const W = 600;
const H = 300;
const PAD = { left: 4, right: 4, top: 8, bottom: 4 };
const x = (t: number) => PAD.left + (t / 100) * (W - PAD.left - PAD.right);
const y = (v: number) => H - PAD.bottom - (v / 100) * (H - PAD.top - PAD.bottom);

/** Smooth path through the points (Catmull-Rom converted to cubic Béziers). */
function smoothPath(points: [number, number][]): string {
  const p = points.map(([t, v]) => [x(t), y(v)] as const);
  let d = `M ${p[0]![0]} ${p[0]![1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] ?? p[i]!;
    const p1 = p[i]!;
    const p2 = p[i + 1]!;
    const p3 = p[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p2[0]} ${p2[1]}`;
  }
  return d;
}

/** Illustrative graph of customer trust over time for three ways of adopting AI. Tap a line's name to pick it out. */
export default function TrustOverTime() {
  const [focus, setFocus] = useState<string | null>(null);
  return (
    <figure className="my-8">
      <div className="mx-auto max-w-2xl">
      <div className="text-sm text-gray-600 dark:text-gray-400" aria-hidden="true">↑ customer trust</div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block h-auto w-full"
        role="img"
        aria-label="Illustrative graph of customer trust over time. Adopting AI with good decisions rises faster and faster. Not adopting slowly declines. Adopting with bad decisions falls faster and faster, well below not adopting."
      >
        <g className="text-gray-400" stroke="currentColor" strokeWidth="1">
          <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={H - PAD.bottom} />
          <line x1={PAD.left} y1={H - PAD.bottom} x2={W - PAD.right} y2={H - PAD.bottom} />
        </g>
        {LINES.map((line) => (
          <path
            key={line.key}
            d={smoothPath(line.points)}
            fill="none"
            stroke="currentColor"
            strokeWidth={focus === line.key ? 4 : 2.5}
            strokeDasharray={line.dashed ? "6 5" : undefined}
            strokeLinecap="round"
            className={line.className}
            opacity={focus && focus !== line.key ? 0.25 : 1}
          />
        ))}
      </svg>
      <div className="text-right text-sm text-gray-600 dark:text-gray-400" aria-hidden="true">time →</div>
      </div>
      <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm">
        {LINES.map((line) => (
          <button
            key={line.key}
            type="button"
            aria-pressed={focus === line.key}
            onClick={() => setFocus(focus === line.key ? null : line.key)}
            className={`flex items-center gap-2 ${focus && focus !== line.key ? "opacity-50" : ""}`}
          >
            <svg width="24" height="8" aria-hidden="true" className={line.className}>
              <line x1="1" y1="4" x2="23" y2="4" stroke="currentColor" strokeWidth="3" strokeDasharray={line.dashed ? "4 3" : undefined} />
            </svg>
            <span className="text-gray-700 dark:text-gray-300">{line.label}</span>
          </button>
        ))}
      </div>
      <figcaption>Illustrative only: no data behind these lines.</figcaption>
    </figure>
  );
}
