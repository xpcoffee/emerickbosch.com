import React from "react";

type Shape = "square" | "circle" | "triangle" | "diamond";

type Stage = {
  /** Short name of the stage. */
  label: string;
  /** One line on what happens there. */
  note: string;
  /** Small shapes drawn under the note: identical shapes read as uniform work, mixed ones as varied work. */
  items: Shape[];
};

type FlowDiagramProps = {
  /** Accessible name and visible caption. */
  title: string;
  stages: Stage[];
  /** Optional label for a loop from the last stage back to the first. */
  loop?: string;
};

const ShapeIcon = ({ shape }: { shape: Shape }) => (
  <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" className="text-accent">
    {shape === "square" && <rect x="1.5" y="1.5" width="9" height="9" rx="1" fill="currentColor" />}
    {shape === "circle" && <circle cx="6" cy="6" r="4.75" fill="currentColor" />}
    {shape === "triangle" && <path d="M6 1.2 L11 10.8 L1 10.8 Z" fill="currentColor" />}
    {shape === "diamond" && <path d="M6 0.8 L11.2 6 L6 11.2 L0.8 6 Z" fill="currentColor" />}
  </svg>
);

const Arrow = () => (
  <div aria-hidden="true" className="flex items-center justify-center text-soft md:px-1">
    <span className="md:hidden">↓</span>
    <span className="hidden md:inline">→</span>
  </div>
);

/** A left-to-right flow of stages (top-to-bottom on phones), with an optional feedback loop. */
export default function FlowDiagram({ title, stages, loop }: FlowDiagramProps) {
  return (
    <figure role="group" aria-label={title} className="my-8">
      <div className="flex flex-col gap-2 md:flex-row md:items-stretch">
        {stages.map((stage, index) => (
          <React.Fragment key={stage.label}>
            {index > 0 && <Arrow />}
            <div className="flex-1 border-2 border-ink p-3">
              <div className="font-bold text-ink">{stage.label}</div>
              <div className="mt-1 text-sm text-ink">{stage.note}</div>
              <div className="mt-3 flex flex-wrap gap-1" aria-hidden="true">
                {stage.items.map((shape, i) => (
                  <ShapeIcon key={i} shape={shape} />
                ))}
              </div>
            </div>
          </React.Fragment>
        ))}
      </div>
      {loop && (
        <div className="mt-2 border-2 border-dashed border-ink px-3 py-2 text-center text-sm text-ink">
          ↺ {loop}
        </div>
      )}
      <figcaption>{title}</figcaption>
    </figure>
  );
}
