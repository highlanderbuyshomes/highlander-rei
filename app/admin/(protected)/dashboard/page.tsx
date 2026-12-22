import { after, connection } from "next/server";
import type { Metadata } from "next";
import { requireHubAdmin } from "@/lib/hub/auth";
import { dashboardData } from "@/lib/hub/dashboard";
import { clock } from "@/lib/hub/format";
import { ghlConfig } from "@/lib/hub/ghl";
import { ghlInboxStale, syncGhlInbox } from "@/lib/hub/ghl-inbox";
import { DashboardView } from "./dashboard-view";

export const metadata: Metadata = { title: "Dashboard | Highlander REI" };

/** THC's Control Center (src/app/admin/page.tsx) as the Dashboard: every Pipeline board's conversations at a glance. */
export default async function DashboardPage() {
  await requireHubAdmin();
  await connection();
  const [data, stale] = await Promise.all([dashboardData(), ghlConfig() ? ghlInboxStale().catch(() => false) : false]);
  // Serve what's mirrored now; pull new GHL texts after the response (positive replies read the mirror).
  if (stale) after(() => syncGhlInbox().catch((e) => console.error("syncGhlInbox", e)));
  return <DashboardView data={data} now={clock().now} />;
}
