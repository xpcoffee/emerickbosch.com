import { type Config } from "tailwindcss";

/** Colours are CSS variables set per theme on `body` in src/styles/globals.css. */
const themed = (name: string) => `var(--${name})`;

export default {
  content: ["./src/**/*.tsx", "./articles/**/*.mdx"],
  theme: {
    extend: {
      colors: {
        paper: themed("paper"),
        ink: themed("ink"),
        soft: themed("soft"),
        accent: themed("accent"),
        mark: themed("mark"),
        wash: themed("wash"),
        field: themed("field"),
        panel: themed("panel"),
        // Printed inks: the same in both themes.
        light: "rgb(244 235 214 / <alpha-value>)",
        "stripe-orange": "#D25A1E",
      },
    },
  },
  plugins: [],
} satisfies Config;
