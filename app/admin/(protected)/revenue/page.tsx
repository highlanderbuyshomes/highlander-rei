import type { Metadata } from "next";
import { connection } from "next/server";
import { requireHubAdmin } from "@/lib/hub/auth";
import { clock } from "@/lib/hub/format";
import { listDeals } from "@/lib/hub/revenue";
import { RevenueView } from "./revenue-view";

export const metadata: Metadata = { title: "Revenue | Highlander REI" };

/** THC's Revenue look, fed by deals Steven enters by hand. */
export default async function RevenuePage() {
  await requireHubAdmin();
  await connection();
  return <RevenueView {...clock()} deals={await listDeals()} />;
}
