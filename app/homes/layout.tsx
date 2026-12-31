import type { Metadata, Viewport } from "next";
import { scSans as sans, scSerif as serif } from "../fonts";

// Buyers' private home pages: Steven Culebro's brand (stevenculebro.com's type), kept out of search engines.

export const metadata: Metadata = {
  title: "Your home search · Steven Culebro Real Estate",
  description: "Homes for sale picked for you by Steven Culebro, eXp Realty.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/homes" },
  openGraph: { title: "Your home search · Steven Culebro", description: "Homes for sale picked for you.", siteName: "Steven Culebro Real Estate" },
  twitter: { card: "summary", title: "Your home search · Steven Culebro", description: "Homes for sale picked for you." },
};

export const viewport: Viewport = { themeColor: "#222222", width: "device-width", initialScale: 1 };

export default function HomesLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${serif.variable} ${sans.variable} min-h-screen bg-[#fafaf8] text-[#1a1a1a] [font-family:var(--font-sc-sans),system-ui,sans-serif]`}>{children}</div>;
}
