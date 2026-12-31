import React from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faGear,
  faKeyboard,
  faMugHot,
} from "@fortawesome/free-solid-svg-icons";

/** Coffee, code, machinery. Links to the site's source. */
const EmojiLogo = ({ className = "" }: { className?: string }) => {
  return (
    <Link
      href="https://github.com/xpcoffee/emerickbosch.com"
      aria-label="Source on GitHub"
      className={`${className} flex gap-3 py-3 text-xl`}
    >
      <FontAwesomeIcon icon={faMugHot} />
      <FontAwesomeIcon icon={faKeyboard} />
      <FontAwesomeIcon icon={faGear} />
    </Link>
  );
};

export { EmojiLogo };
