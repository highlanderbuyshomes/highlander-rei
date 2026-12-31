import type { Metadata } from "next";
import GhlChatWidget from "./GhlChatWidget";
import { roboto } from "./fonts";
import { SITE_NAME, SITE_URL } from "@/lib/seo/site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://highlanderrei.com"),
  title: {
    default: "Highlander REI — Sell Your House in Phoenix & Arizona",
    template: "%s",
  },
  description:
    "Sell your home for cash, explore your real estate options, or invest in property flips with Highlander REI in Phoenix and across Arizona.",
  openGraph: {
    title: "Highlander REI",
    description: "Sell, explore your options, or invest in real estate with Highlander REI in Phoenix and Arizona.",
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Highlander REI",
    description: "Sell, explore your options, or invest in real estate with Highlander REI in Phoenix and Arizona.",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={roboto.variable}>
      <body style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
        {children}
        <GhlChatWidget />
      </body>
    </html>
  );
}
