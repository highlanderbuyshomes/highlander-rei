import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import AdminRootLayout from "../admin/layout";
import { PlaygroundGuard } from "./_ui/guard";

// Same as the admin: iPhone home-bar/notch insets reported, so phone screens match the installed app.
export const viewport: Viewport = { themeColor: "#0f1d16", viewportFit: "cover" };

export const metadata: Metadata = { title: "Playground | Highlander REI", robots: { index: false, follow: false } };

/** Dev-only: the admin's look (fonts, theme) around sample-data screens. 404 in any other environment. */
export default function PlaygroundLayout({ children }: { children: React.ReactNode }) {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <AdminRootLayout>
      <PlaygroundGuard />
      {children}
    </AdminRootLayout>
  );
}
