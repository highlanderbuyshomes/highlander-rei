import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { loadDeals, loadFbSettings, loadInquiries, loadPermissionRecords } from "@/lib/fb-deals/store";
import { DealsView } from "./_ui/deals-view";

export const metadata: Metadata = { title: "Deals | Highlander REI" };
export const dynamic = "force-dynamic";

export default async function DealsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdmin();
  const { tab: raw } = await searchParams;
  const tab = raw === "inquiries" || raw === "permissions" ? raw : "deals";
  const [deals, inquiries, settings, records] = await Promise.all([loadDeals(), loadInquiries(), loadFbSettings(), tab === "permissions" ? loadPermissionRecords() : Promise.resolve([])]);
  return (
    <DealsView
      deals={deals}
      inquiries={inquiries}
      tab={tab}
      records={records}
      autoQueue={settings.autoQueueOnYes}
      groups={settings.groups}
    />
  );
}
