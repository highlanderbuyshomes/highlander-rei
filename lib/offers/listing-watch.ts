/**
 * Checks each on-market offer's listing against the MLS feed (ARMLS via Spark RESO) and records its status.
 * When a listing goes from Under contract / Pending back to Active, it emails an alert so the offer can be revisited,
 * and the Dashboard and Offer History flag it as back on market. Called by /api/cron/offer-listing-status and by
 * Offer History's "Check listings" button.
 */
import { Resend } from "resend";
import { fetchResoListing, isResoConfigured } from "@/lib/integrations/reso";
import { PRIMARY_ADMIN_EMAIL } from "@/lib/google-auth";
import { loadAgent } from "./aar-store";
import { loadOfferRows, type OfferRow } from "./offer-list";
import { loadListingWatch, saveListingWatch, type ListingWatch } from "./listing-store";
import { fellOutOfContract, LISTING_LABELS, listingStatusFrom } from "./offer-status";

const DAY = 86_400_000;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const bareEmail = (s: string) => {
  const m = s.match(/<([^>]+)>/);
  return (m ? m[1] : s).trim();
};

/** Offers worth watching: on-market with an MLS #, deal not closed, written in the last year, listing not closed. */
function watched(r: OfferRow, prior: ListingWatch | undefined, now: Date) {
  if (r.kind !== "on_market" || !r.mlsNumber || r.deal === "closed") return false;
  if (now.getTime() - r.createdAt.getTime() > 365 * DAY) return false;
  return prior?.status !== "closed";
}

export async function runListingWatch(now = new Date(), opts: { only?: string[]; limit?: number } = {}) {
  const result = { checked: 0, changed: 0, backOnMarket: 0, notified: 0, failed: 0, skipped: "" };
  if (!isResoConfigured()) return { ...result, skipped: "MLS feed not configured" };

  const [rows, all] = await Promise.all([loadOfferRows({ kind: "on_market", take: 2000 }), loadListingWatch()]);
  const fresh: { row: OfferRow; w: ListingWatch }[] = [];
  const at = now.toISOString();

  for (const r of rows) {
    if (opts.only && !opts.only.includes(r.id)) continue;
    const prior = all[r.id];
    if (!watched(r, prior, now)) continue;
    if (result.checked >= (opts.limit ?? 150)) break;
    result.checked++;
    try {
      const listing = await fetchResoListing(r.mlsNumber);
      if (!listing) continue;
      const raw = String(listing.StandardStatus ?? "");
      const status = listingStatusFrom(raw);
      const listPrice = typeof listing.ListPrice === "number" ? listing.ListPrice : null;
      const w: ListingWatch = prior && prior.mlsNumber === r.mlsNumber
        ? { ...prior, raw, listPrice, checkedAt: at }
        : { mlsNumber: r.mlsNumber, status, raw, listPrice, checkedAt: at, changedAt: at, history: [] };
      if (prior && prior.mlsNumber === r.mlsNumber && prior.status !== status) {
        result.changed++;
        w.status = status;
        w.changedAt = at;
        w.history = [...prior.history, { from: prior.status, to: status, at }].slice(-20);
        if (fellOutOfContract(prior.status, status)) {
          w.backOnMarket = { at, from: prior.status };
          result.backOnMarket++;
          fresh.push({ row: r, w });
        } else if (status !== "active") {
          delete w.backOnMarket;
        }
      }
      all[r.id] = w;
    } catch {
      result.failed++;
    }
  }

  // Forget offers that were deleted.
  const ids = new Set(rows.map((r) => r.id));
  for (const id of Object.keys(all)) if (!ids.has(id)) delete all[id];

  if (fresh.length) {
    const sent = await notifyBackOnMarket(fresh).catch(() => false);
    if (sent) {
      for (const f of fresh) all[f.row.id].backOnMarket = { ...f.w.backOnMarket!, notifiedAt: at };
      result.notified = fresh.length;
    }
  }
  await saveListingWatch(all);
  return result;
}

/** One email listing every offer whose listing just came back on the market. */
async function notifyBackOnMarket(items: { row: OfferRow; w: ListingWatch }[]): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return false;
  const agent = await loadAgent();
  const to = (process.env.OFFER_ALERT_EMAIL || agent.agentEmail || PRIMARY_ADMIN_EMAIL).split(",").map((s) => s.trim()).filter(Boolean);
  const base = (process.env.NEXT_PUBLIC_BASE_URL ?? "https://highlanderrei.com").replace(/\/+$/, "");
  const fromAddr = bareEmail(process.env.RESEND_FROM_EMAIL ?? "noreply@highlanderrei.com");
  const money = (n: number) => (n ? `$${Math.round(n).toLocaleString("en-US")}` : "—");
  const one = items.length === 1;
  const subject = one ? `Back on market: ${items[0].row.address}` : `${items.length} offers are back on the market`;
  const lines = items.map(({ row, w }) => ({
    text: `${row.address} (MLS ${row.mlsNumber}) went from ${LISTING_LABELS[w.backOnMarket!.from]} back to Active. Our offer: ${money(row.offerPrice)}. Listing agent: ${row.contactName || "—"} ${row.contactEmail}. ${base}/admin/agreements/${row.id}`,
    html: `<li style="margin:0 0 12px"><a href="${base}/admin/agreements/${row.id}"><b>${esc(row.address)}</b></a> · MLS ${esc(row.mlsNumber)}<br>${esc(LISTING_LABELS[w.backOnMarket!.from])} → <b>Active</b> · our offer ${esc(money(row.offerPrice))}<br>Listing agent: ${esc(row.contactName || "—")} ${row.contactEmail ? `&lt;${esc(row.contactEmail)}&gt;` : ""}</li>`,
  }));
  const intro = one ? "A listing we offered on fell out of contract. Worth reaching back out to the listing agent." : "These listings we offered on fell out of contract. Worth reaching back out to the listing agents.";
  const { error } = await new Resend(key).emails.send({
    from: `Highlander E-Sign <${fromAddr}>`,
    to,
    subject,
    text: `${intro}\n\n${lines.map((l) => l.text).join("\n\n")}\n\nOffer History: ${base}/admin/agreements/history`,
    html: `<p>${intro}</p><ul style="padding-left:18px">${lines.map((l) => l.html).join("")}</ul><p><a href="${base}/admin/agreements/history?listing=active">Open Offer History</a></p>`,
  });
  return !error;
}
