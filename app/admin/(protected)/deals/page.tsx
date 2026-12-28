import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { loadDeals, loadInquiries } from "@/lib/fb-deals/store";
import { DealsView } from "./_ui/deals-view";

export const metadata: Metadata = { title: "Deals | Highlander REI" };
export const dynamic = "force-dynamic";

export default async function DealsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdmin();
  const [deals, inquiries, { tab }] = await Promise.all([loadDeals(), loadInquiries(), searchParams]);
  return <DealsView deals={deals} inquiries={inquiries} tab={tab === "inquiries" ? "inquiries" : "deals"} grokReady={!!process.env.GROK_API_SECRET} />;
}
