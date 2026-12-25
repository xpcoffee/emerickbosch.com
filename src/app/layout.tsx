import "~/styles/globals.css";
import "@fortawesome/fontawesome-svg-core/styles.css";
import { config } from "@fortawesome/fontawesome-svg-core";
import { Analytics } from "./Analytics";

// FontAwesome CSS is imported above, so icons render at the right size before any JS runs.
config.autoAddCss = false;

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
  return (
    <html lang="en">
      {children}
      <Analytics />
    </html>
  );
}
