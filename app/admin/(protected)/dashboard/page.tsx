import { after, connection } from "next/server";
import type { Metadata } from "next";
import { requireHubAdmin } from "@/lib/hub/auth";
import { isBoardKey } from "@/lib/hub/boards";
import { dashboardData } from "@/lib/hub/dashboard";
import { clock } from "@/lib/hub/format";
import { ghlConfig, ghlContactUrl } from "@/lib/hub/ghl";
import { ghlInboxStale, syncGhlInbox } from "@/lib/hub/ghl-inbox";
import { warmDefaultSearch } from "@/lib/search/cached-search";
import { DashboardView } from "./dashboard-view";

export const metadata: Metadata = { title: "Dashboard | Highlander REI" };

/** THC's Control Center speed-to-lead view as the Dashboard, over every Pipeline board. `?board=` picks one. */
export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ board?: string }> }) {
  await requireHubAdmin();
  await connection();
  const [{ board }, data, stale] = await Promise.all([searchParams, dashboardData(), ghlConfig() ? ghlInboxStale().catch(() => false) : false]);
  // Serve what's mirrored now; pull new GHL messages (and their call/text counts) after the response.
  if (stale) after(() => syncGhlInbox().catch((e) => console.error("syncGhlInbox", e)));
  // Deal Search's default results, warmed in the background so it opens instantly (a cache hit costs nothing).
  after(warmDefaultSearch);
  return <DashboardView data={data} now={clock().now} initialBoard={isBoardKey(board) ? board : "all"} contactBase={ghlConfig() ? ghlContactUrl("") : null} />;
}
