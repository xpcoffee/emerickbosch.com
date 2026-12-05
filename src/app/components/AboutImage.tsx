"use client";

import React, { useMemo } from "react";

/**
 * Shows a picture of me, or (sometimes) an angry snek.
 */
export const AboutImage = () => {
  const showSnek = useMemo(() => Math.floor(Date.now() / 1000) % 5 > 2, []);

  return showSnek ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt="a snek"
      className="my-5 rounded-3xl"
      height={150}
      width={150}
      src="/images/angry-snek.webp"
    />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      alt="picture of Emerick Bosch"
      className="my-5 rounded-3xl"
      height={150}
      width={150}
      src="/images/emerick-bosch.webp"
    />
  );
};
