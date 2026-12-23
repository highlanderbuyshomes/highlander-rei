import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { requireHubAdmin } from "@/lib/hub/auth";
import { ghlConfig } from "@/lib/hub/ghl";
import { clock } from "@/lib/hub/format";
import { listIndex, loadOutcomes, smartLists } from "@/lib/hub/dialer-store";
import { DialerView } from "./_ui/dialer-view";

export const metadata: Metadata = { title: "Dialer | Highlander REI" };

/**
 * The Highlander Dialer: pick a source (a pipeline board, an uploaded CSV, or GHL contacts by tag), then call
 * down the queue; each outcome tags the GHL contact so GHL smart lists pick it up. Callers (VAs) keep My Dialer.
 */
export default async function DialerPage() {
  const session = await getSessionUser();
  if (!session) redirect("/admin/login");
  // requireHubAdmin sends non-admins back here, so callers go straight to My Dialer instead.
  if (session.role !== "admin") redirect("/admin/dialer/launch");
  await requireHubAdmin();
  await connection();
  const [outcomes, lists, smart] = await Promise.all([loadOutcomes(), listIndex(), smartLists()]);
  return <DialerView outcomes={outcomes} lists={lists} smartLists={smart} ghlConnected={!!ghlConfig()} now={clock().now} />;
}
