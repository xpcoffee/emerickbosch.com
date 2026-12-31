import React from "react";

/** The four poster stripes: teal, mustard, orange and brown. Decorative. */
const Stripes = ({ className = "" }: { className?: string }) => (
  <div className={`stripes ${className}`} aria-hidden="true">
    <i />
    <i />
    <i />
    <i />
  </div>
);

export { Stripes };
