import { redirect } from "next/navigation";
import { boardHref } from "@/lib/hub/boards";

/** Pipeline opens on Sellers (the nav and old /admin/buyers, /admin/offers links land here). */
export default async function PipelineIndex({ searchParams }: { searchParams: Promise<{ tab?: string; view?: string; c?: string }> }) {
  // Old `?tab=inbox` / `?tab=list` links from when these were tabs of one page.
  const { tab, view, c } = await searchParams;
  const old = tab ?? view;
  if (old === "inbox" || (!old && c)) redirect(boardHref("inbox", "sellers", c));
  if (old === "list" || old === "directory") redirect(boardHref("list", "sellers"));
  redirect(boardHref("pipeline", "sellers"));
}
