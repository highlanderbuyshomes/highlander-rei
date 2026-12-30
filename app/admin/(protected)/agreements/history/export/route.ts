// Offer History as a CSV, with the same filters as the page.
import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/session";
import { loadOfferRows, sequenceLabel } from "@/lib/offers/offer-list";
import { isDealStatus, isListingStatus, LISTING_LABELS } from "@/lib/offers/offer-status";
import { anchorOf, inWindow, isPeriod, windowOf } from "@/lib/offers/period";

const cell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Quote everything; a leading = + - @ is neutralized so spreadsheets don't run it as a formula.
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export async function GET(req: NextRequest) {
  await requireAdmin();
  const p = req.nextUrl.searchParams;
  const kind = p.get("kind") === "on_market" || p.get("kind") === "direct_to_seller" ? (p.get("kind") as "on_market" | "direct_to_seller") : "";
  const deal = isDealStatus(p.get("deal")) ? p.get("deal") : "";
  const listing = isListingStatus(p.get("listing")) ? p.get("listing") : "";
  const period = isPeriod(p.get("period")) ? (p.get("period") as "week" | "month" | "year") : "all";
  const win = windowOf(period, anchorOf(p.get("at") ?? undefined, new Date()));
  const rows = (await loadOfferRows({ q: p.get("q") ?? "", kind })).filter(
    (r) => inWindow(r.createdAt, win) && (!deal || r.deal === deal) && (!listing || r.listingStatus === listing),
  );
  const head = ["Created", "Type", "Listing status", "Deal status", "Address", "MLS #", "Offer price", "List price", "% of list", "Contact", "Contact email", "Contact phone", "Buyer", "Follow-up"];
  const lines = rows.map((r) => [
    r.createdAt.toISOString().slice(0, 10),
    sequenceLabel(r.kind),
    r.kind === "on_market" ? LISTING_LABELS[r.listingStatus] : "",
    r.dealLabel,
    r.address,
    r.mlsNumber,
    r.offerPrice || "",
    r.listPrice ?? "",
    r.listPrice && r.offerPrice ? `${Math.round((r.offerPrice / r.listPrice) * 1000) / 10}%` : "",
    r.contactName,
    r.contactEmail,
    r.contactPhone,
    r.buyer,
    r.followUp ? (r.followUp.stoppedAt ? `Stopped: ${r.followUp.stopReason ?? ""}` : `${r.followUp.sent.length} sent`) : "",
  ]);
  const csv = [head, ...lines].map((l) => l.map(cell).join(",")).join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="offer-history-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
