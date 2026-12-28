import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { loadDeals, loadFbSettings, loadInquiries, loadPermissionRecords } from "@/lib/fb-deals/store";
import { DealsView } from "./_ui/deals-view";
import { xaiReady } from "@/lib/fb-deals/xai";

export const metadata: Metadata = { title: "Deals | Highlander REI" };
export const dynamic = "force-dynamic";

export default async function DealsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdmin();
  const { tab: raw } = await searchParams;
  const tab = raw === "inquiries" || raw === "permissions" ? raw : "deals";
  const [deals, inquiries, settings, records] = await Promise.all([loadDeals(), loadInquiries(), loadFbSettings(), tab === "permissions" ? loadPermissionRecords() : Promise.resolve([])]);
  // The connector link carries the secret: it's only drawn here, behind the admin login.
  const secret = process.env.GROK_API_SECRET;
  const connectorUrl = secret ? `https://highlanderrei.com/api/mcp/${encodeURIComponent(secret)}` : null;
  return (
    <DealsView
      deals={deals}
      inquiries={inquiries}
      tab={tab}
      records={records}
      autoQueue={settings.autoQueueOnYes}
      groups={settings.groups}
      connectorUrl={connectorUrl}
      xaiReady={xaiReady()}
    />
  );
}
