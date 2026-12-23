import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AdminRootLayout from "../admin/layout";
import { PlaygroundGuard } from "./_ui/guard";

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
