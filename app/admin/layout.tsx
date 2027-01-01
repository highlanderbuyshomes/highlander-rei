import type { Metadata, Viewport } from "next";
import { adminSans as sans, adminSerif as serif } from "../fonts";
import "./admin-theme.css";

export const metadata: Metadata = {
  title: "Highlander REI — Admin",
  robots: { index: false, follow: false },
  // Installable as the "Highlander" app (Home Screen), so push alerts work on iPhone too.
  manifest: "/admin.webmanifest",
  appleWebApp: { capable: true, title: "Highlander", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#0f1d16" };

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className={`hl-admin ${sans.variable} ${serif.variable}`}>{children}</div>;
}
