import "~/styles/globals.css";
import "@fortawesome/fontawesome-svg-core/styles.css";
import { config } from "@fortawesome/fontawesome-svg-core";
import { preload } from "react-dom";
import { Analytics } from "./Analytics";

// FontAwesome CSS is imported above, so icons render at the right size before any JS runs.
config.autoAddCss = false;

/** Browser chrome (e.g. the phone address bar) matches the paper. */
export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#E9DDC0" },
    { media: "(prefers-color-scheme: dark)", color: "#211C19" },
  ],
};

export const metadata = {
  title: "Emerick Bosch",
  description: "Some of my thoughts, for sharing.",
  icons: [{ rel: "icon", url: "/xpcoffee-icon.svg" }],
  robots: {
    index: true,
    follow: true,
    nocache: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
    },
  },
  openGraph: {
    siteName: "emerickbosch.com",
    type: "website",
    locale: "en_GB",
    title: "emerickbosch.com",
    description: "Some of my thoughts, for sharing.",
    url: `https://emerickbosch.com`,
    images: [
      {
        url: "https://emerickbosch.com/xpcoffee-social.png",
        width: 1200,
        height: 630,
      },
    ],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  for (const font of ["league-spartan", "jost"]) {
    preload(`/fonts/${font}.woff2`, { as: "font", type: "font/woff2", crossOrigin: "" });
  }
  return (
    <html lang="en">
      {children}
      <Analytics />
    </html>
  );
}
