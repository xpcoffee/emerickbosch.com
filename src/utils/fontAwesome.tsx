import React from "react";
import { type IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
// Import icons individually: `import * as` pulls in all ~1,400 solid icons (~1 MB of JS).
// To use a new icon in front matter or <IconParagraph>, import it here and add it to ICONS.
import {
  faAtom,
  faBars,
  faCloud,
  faCoffee,
  faCubes,
  faDesktop,
  faDna,
  faEuroSign,
  faEye,
  faFileInvoiceDollar,
  faHammer,
  faHandHoldingUsd,
  faHeadset,
  faHome,
  faLink,
  faMapLocationDot,
  faMountain,
  faMugHot,
  faMusic,
  faPaperclip,
  faPeopleGroup,
  faRecycle,
  faRobot,
  faRocket,
  faRuler,
  faSeedling,
  faShapes,
  faSitemap,
  faTimes,
  faTrafficLight,
  faUserCog,
  faUserPlus,
  faUserTimes,
  faWindowRestore,
} from "@fortawesome/free-solid-svg-icons";

const ICONS = {
  faAtom,
  faBars,
  faCloud,
  faCoffee,
  faCubes,
  faDesktop,
  faDna,
  faEuroSign,
  faEye,
  faFileInvoiceDollar,
  faHammer,
  faHandHoldingUsd,
  faHeadset,
  faHome,
  faLink,
  faMapLocationDot,
  faMountain,
  faMugHot,
  faMusic,
  faPaperclip,
  faPeopleGroup,
  faRecycle,
  faRobot,
  faRocket,
  faRuler,
  faSeedling,
  faShapes,
  faSitemap,
  faTimes,
  faTrafficLight,
  faUserCog,
  faUserPlus,
  faUserTimes,
  faWindowRestore,
} satisfies Record<string, IconDefinition>;

export type FAIcon = keyof typeof ICONS;

/** Whether `name` is an icon this site bundles (see ICONS). */
export function isKnownIcon(name: string): name is FAIcon {
  return Object.prototype.hasOwnProperty.call(ICONS, name);
}

export function getIcon(faIcon: string | null | undefined) {
  if (!faIcon) {
    return undefined;
  }

  if (!isKnownIcon(faIcon)) {
    // Fail the static build loudly rather than silently dropping the icon.
    throw new Error(
      `Unknown icon "${faIcon}". Import it in src/utils/fontAwesome.tsx and add it to ICONS.`,
    );
  }

  return <FontAwesomeIcon icon={ICONS[faIcon]} className="mr-2" />;
}
