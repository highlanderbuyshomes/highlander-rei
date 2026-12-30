import type { Metadata, Viewport } from "next";

// Buyers' private home pages: Steven Culebro's brand, kept out of search engines.
export const metadata: Metadata = {
  title: "Your home search · Steven Culebro",
  description: "Homes for sale picked for you by Steven Culebro.",
  robots: { index: false, follow: false },
  openGraph: { title: "Your home search · Steven Culebro", description: "Homes for sale picked for you.", siteName: "Steven Culebro" },
};

export const viewport: Viewport = { themeColor: "#1b2a41", width: "device-width", initialScale: 1 };

export default function HomesLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-[#f5f2ec] text-[#1b2a41] [font-family:var(--font-ui),system-ui,sans-serif]">{children}</div>;
}
