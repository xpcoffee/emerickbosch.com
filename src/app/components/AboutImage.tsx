"use client";

import React, { useMemo } from "react";

/**
 * Shows a picture of me, or (sometimes) an angry snek.
 */
export const AboutImage = () => {
  const showSnek = useMemo(() => Math.floor(Date.now() / 1000) % 5 > 2, []);

  return showSnek ? (
    // The light drawing is printed onto the paper (see `.about-snek`); dark paper needs a cut-out.
    <picture>
      <source
        media="(prefers-color-scheme: dark)"
        srcSet="/images/angry-snek-dark.webp"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        alt="a snek"
        className="about-snek mx-auto my-5"
        height={210}
        width={210}
        src="/images/angry-snek.webp"
      />
    </picture>
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt="picture of Emerick Bosch"
      className="mx-auto my-5"
      height={180}
      width={180}
      src="/images/emerick-bosch.webp"
    />
  );
};
