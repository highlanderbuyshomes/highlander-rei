import type { Metadata } from "next";
import { adminSans as sans, adminSerif as serif } from "../fonts";
import "./admin-theme.css";

export const metadata: Metadata = {
  title: "Highlander REI — Admin",
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <div className={`hl-admin ${sans.variable} ${serif.variable}`}>{children}</div>;
}
