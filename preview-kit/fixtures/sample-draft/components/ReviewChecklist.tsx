import React, { useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSquare, faSquareCheck } from "@fortawesome/free-solid-svg-icons";

type ReviewChecklistProps = {
  /** The questions to tick off, in order. */
  items: string[];
};

/** A list of review questions the reader can tick off, with a running count. */
export default function ReviewChecklist({ items }: ReviewChecklistProps) {
  const [checked, setChecked] = useState<boolean[]>(() => items.map(() => false));
  const done = checked.filter(Boolean).length;

  const toggle = (index: number) =>
    setChecked((current) => current.map((value, i) => (i === index ? !value : value)));

  return (
    <div
      data-review-checklist=""
      className="mb-6 rounded border border-gray-300 p-4 dark:border-slate-600"
    >
      <ul className="ml-0 list-none">
        {items.map((item, index) => (
          <li key={item} className="mb-2">
            <button
              type="button"
              role="checkbox"
              aria-checked={checked[index]}
              onClick={() => toggle(index)}
              className="flex items-center gap-3 text-left"
            >
              <FontAwesomeIcon
                icon={checked[index] ? faSquareCheck : faSquare}
                className={checked[index] ? "text-green-600" : "text-gray-400"}
              />
              <span className={checked[index] ? "line-through opacity-70" : undefined}>
                {item}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mb-0 mt-3 text-sm" aria-live="polite">
        {done === items.length
          ? "All done: ready for a pull request."
          : `${done} of ${items.length} checked`}
      </p>
    </div>
  );
}
