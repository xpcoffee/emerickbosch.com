import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBuilding,
  faComments,
  faHouse,
  faPersonDigging,
  faRoadBarrier,
  faStore,
  faTree,
} from "@fortawesome/free-solid-svg-icons";

type Lot = "home" | "shop" | "park" | "building" | "rebuild" | "retire" | "new";

const LOTS: Record<Lot, { icon: typeof faHouse; className: string; label: string }> = {
  home: { icon: faHouse, className: "text-gray-500 dark:text-gray-400", label: "in use" },
  shop: { icon: faStore, className: "text-gray-500 dark:text-gray-400", label: "in use" },
  park: { icon: faTree, className: "text-gray-500 dark:text-gray-400", label: "in use" },
  building: { icon: faBuilding, className: "text-gray-500 dark:text-gray-400", label: "in use" },
  rebuild: { icon: faPersonDigging, className: "text-orange-500 dark:text-orange-300", label: "being rebuilt" },
  retire: { icon: faRoadBarrier, className: "text-orange-500 dark:text-orange-300", label: "being retired" },
  new: { icon: faBuilding, className: "text-indigo-800 dark:text-sky-300", label: "new" },
};

/** The same neighbourhood at three moments; only a few lots change at a time. */
const MOMENTS: { label: string; note: string; lots: Lot[] }[] = [
  {
    label: "Today",
    note: "Every lot is lived in.",
    lots: ["home", "home", "shop", "home", "home", "park", "home", "building", "home", "home", "shop", "home"],
  },
  {
    label: "During the change",
    note: "A few lots change; everyone else carries on around them.",
    lots: ["home", "home", "shop", "rebuild", "home", "park", "home", "building", "retire", "home", "shop", "home"],
  },
  {
    label: "After",
    note: "New things have moved in, old ones have gone, and the rest is untouched.",
    lots: ["home", "home", "shop", "new", "home", "park", "home", "building", "park", "home", "shop", "home"],
  },
];

const Arrow = () => (
  <div aria-hidden="true" className="flex items-center justify-center text-gray-400 md:px-1">
    <span className="md:hidden">↓</span>
    <span className="hidden md:inline">→</span>
  </div>
);

/** A small neighbourhood changed while people live in it, with residents' input feeding each step. */
export default function CityInUse() {
  const title = "Urban planning: one place, changed while people live in it.";
  return (
    <figure role="group" aria-label={title} className="my-8">
      <div className="flex flex-col gap-2 md:flex-row md:items-stretch">
        {MOMENTS.map((moment, index) => (
          <React.Fragment key={moment.label}>
            {index > 0 && <Arrow />}
            <div className="flex-1 rounded-lg border border-gray-300 p-3 dark:border-slate-600">
              <div className="font-bold text-gray-700 dark:text-gray-300">{moment.label}</div>
              <div
                className="my-3 grid grid-cols-4 gap-1 rounded bg-gray-100 p-2 dark:bg-slate-800"
                role="img"
                aria-label={`${moment.label}: ${moment.lots.filter((l) => LOTS[l].label !== "in use").map((l) => LOTS[l].label).join(", ") || "every lot in use"}`}
              >
                {moment.lots.map((lot, i) => (
                  <div key={i} className="flex h-8 items-center justify-center rounded-sm bg-white dark:bg-slate-900">
                    <FontAwesomeIcon icon={LOTS[lot].icon} className={LOTS[lot].className} fixedWidth />
                  </div>
                ))}
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">{moment.note}</div>
            </div>
          </React.Fragment>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-center gap-2 rounded-lg border border-dashed border-gray-300 px-3 py-2 text-center text-sm text-gray-600 dark:border-slate-600 dark:text-gray-400">
        <FontAwesomeIcon icon={faComments} aria-hidden="true" />
        <span>Residents live with each step, and their input, expectations and limits shape the next one.</span>
      </div>
      <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-gray-600 dark:text-gray-400" aria-hidden="true">
        <span><FontAwesomeIcon icon={faHouse} className="text-gray-500 dark:text-gray-400" /> in use</span>
        <span><FontAwesomeIcon icon={faPersonDigging} className="text-orange-500 dark:text-orange-300" /> being rebuilt</span>
        <span><FontAwesomeIcon icon={faRoadBarrier} className="text-orange-500 dark:text-orange-300" /> being retired</span>
        <span><FontAwesomeIcon icon={faBuilding} className="text-indigo-800 dark:text-sky-300" /> new</span>
      </div>
      <figcaption>{title}</figcaption>
    </figure>
  );
}
