import type { Metadata } from "next";
import Link from "next/link";
import { BellRing, ChevronLeft, ChevronRight, Download, RefreshCw, Search, X } from "lucide-react";
import { requireAdmin } from "@/lib/session";
import { loadOfferRows, type OfferRow } from "@/lib/offers/offer-list";
import { SEQUENCES } from "@/lib/offers/followup";
import { PERIODS, anchorOf, inWindow, isPeriod, windowOf, type Period } from "@/lib/offers/period";
import { contractHolder, DEAL_LABELS, DEAL_STATUSES, isDealStatus, isListingStatus, LISTING_LABELS, LISTING_STATUSES, type ListingStatus } from "@/lib/offers/offer-status";
import { DealStatusMenu } from "../_ui/deal-status-menu";
import { ESignHeader } from "../_ui/esign-header";
import { FilterMenu } from "../_ui/filter-menu";
import { DeleteOfferButton } from "../_ui/delete-offer-button";
import { btnSecondary, card, pageWide, pill, th, type Tone } from "../../_ui/look";
import { checkListingsNow, dismissBackOnMarket, startOfferFollowUp, stopOfferFollowUp } from "./actions";

export const metadata: Metadata = { title: "Offer History | E-Sign | Highlander REI" };

type Params = { q?: string; kind?: string; deal?: string; listing?: string; period?: string; at?: string };

const money = (n: number | null) => (n ? n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }) : "—");
const day = (d: Date) => d.toLocaleDateString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric", year: "numeric" });
const LISTING_TONE: Record<ListingStatus, Tone> = { active: "green", under_contract: "amber", pending: "amber", closed: "navy", off_market: "gray", unknown: "gray" };
const short = (iso: string) => new Date(iso).toLocaleDateString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric" });

function ListingCell({ r }: { r: OfferRow }) {
  if (r.kind !== "on_market") return <span className="text-xs text-muted">Off-MLS</span>;
  if (!r.mlsNumber) return <span className="text-xs text-muted">No MLS #</span>;
  const w = r.listing;
  const holder = contractHolder(r.listingStatus, r.deal);
  const back = w?.backOnMarket && !w.backOnMarket.dismissedAt && r.listingStatus === "active";
  return (
    <div className="flex flex-col items-start gap-1">
      <span className={pill(LISTING_TONE[r.listingStatus])} title={w?.raw || undefined}>{LISTING_LABELS[r.listingStatus]}</span>
      {back ? (
        <form action={dismissBackOnMarket} className="flex items-center gap-1">
          <input type="hidden" name="id" value={r.id} />
          <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700"><BellRing className="h-3 w-3" strokeWidth={2} />Fell out {short(w!.backOnMarket!.at)}</span>
          <button type="submit" aria-label="Dismiss" title="Dismiss" className="grid h-5 w-5 place-items-center rounded text-muted hover:bg-canvas hover:text-ink"><X className="h-3 w-3" /></button>
        </form>
      ) : (
        <span className="text-xs text-muted">{holder === "us" ? "With us" : holder === "other" ? "Another buyer" : w ? `Checked ${short(w.checkedAt)}` : "Checks hourly"}</span>
      )}
    </div>
  );
}
/** Request time; the page renders per request. */
const requestTime = () => new Date();

function FollowUpCell({ r }: { r: OfferRow }) {
  const f = r.followUp;
  const total = SEQUENCES[r.kind].steps.length;
  const running = !!f && !f.stoppedAt;
  const line = !f
    ? "Not started"
    : f.stoppedAt
      ? `${f.sent.length}/${total} sent · ${f.stopReason ?? "Stopped"}`
      : r.followUpNext
        ? `${f.sent.length}/${total} sent · next ${r.followUpNext.dueAt.toLocaleDateString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric" })}`
        : `All ${total} sent`;
  return (
    <div className="flex flex-col items-start gap-1">
      <span className={`text-xs leading-snug ${running ? "text-ink" : "text-muted"}`}>{line}</span>
      <form action={running ? stopOfferFollowUp : startOfferFollowUp}>
        <input type="hidden" name="id" value={r.id} />
        <button type="submit" className="h-7 rounded-md border border-line px-2 text-xs font-medium text-ink hover:bg-canvas disabled:opacity-40" disabled={!running && !r.contactEmail}>
          {running ? "Stop" : f ? "Restart" : "Start"}
        </button>
      </form>
    </div>
  );
}

export default async function OfferHistoryPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const p = await searchParams;
  const kind = p.kind === "on_market" || p.kind === "direct_to_seller" ? p.kind : "";
  const deal = isDealStatus(p.deal) ? p.deal : "";
  const listing = isListingStatus(p.listing) && p.listing !== "unknown" ? p.listing : "";
  const period: Period = isPeriod(p.period) ? p.period : "all";
  const win = windowOf(period, anchorOf(p.at, requestTime()));
  const all = await loadOfferRows({ q: p.q, kind });
  const rows = all.filter((r) => inWindow(r.createdAt, win) && (!deal || r.deal === deal) && (!listing || r.listingStatus === listing));
  const backOnMarket = all.filter((r) => r.listing?.backOnMarket && !r.listing.backOnMarket.dismissedAt && r.listingStatus === "active");

  const current = { q: p.q ?? "", kind, deal, listing, period: period === "all" ? "" : period, at: period === "all" ? "" : p.at ?? "" };
  const href = (over: Partial<typeof current>) => {
    const s = new URLSearchParams(Object.entries({ ...current, ...over }).filter((e): e is [string, string] => !!e[1])).toString();
    return `/admin/agreements/history${s ? `?${s}` : ""}`;
  };
  const exportHref = `/admin/agreements/history/export?${new URLSearchParams(Object.entries(current).filter((e) => !!e[1])).toString()}`;

  return (
    <div className="flex min-h-[calc(100vh-56px)] flex-col bg-canvas">
      <ESignHeader
        title="Offer History"
        actions={
          <div className="flex items-center gap-2">
          <form action={checkListingsNow}>
            <button type="submit" className={`${btnSecondary} h-9 px-3`} title="Check every on-market offer's listing in the MLS now">
              <RefreshCw className="h-4 w-4" strokeWidth={1.8} />
              Check listings
            </button>
          </form>
          <a href={exportHref} className={`${btnSecondary} h-9 px-3`}>
            <Download className="h-4 w-4" strokeWidth={1.8} />
            Export CSV
          </a>
          </div>
        }
      />
      <main className={`${pageWide} min-w-0`}>
        {/* Search, then one icon dropdown per filter. */}
        <div className={`${card} flex flex-wrap items-center gap-2 p-2`}>
          <form method="GET" action="/admin/agreements/history" className="flex h-9 min-w-[200px] flex-1 items-center gap-2 rounded-lg px-2.5 focus-within:bg-canvas/60">
            {Object.entries(current).filter(([k, v]) => k !== "q" && v).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <Search className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.8} />
            <input name="q" defaultValue={p.q} placeholder="Search address, seller, agent" className="h-full w-full bg-transparent text-sm text-ink outline-none placeholder:text-muted" />
          </form>
          <FilterMenu
            label="Offer type"
            icon="type"
            value={kind}
            options={([["", "All types"], ["on_market", "On-market"], ["direct_to_seller", "Direct-to-seller"]] as const).map(([v, l]) => ({ value: v, label: l, href: href({ kind: v }) }))}
          />
          <FilterMenu
            label="Listing status"
            icon="listing"
            value={listing}
            options={[{ value: "", label: "Any listing status", href: href({ listing: "" }) }, ...LISTING_STATUSES.map((s) => ({ value: s, label: LISTING_LABELS[s], href: href({ listing: s }) }))]}
          />
          <FilterMenu
            label="Deal status"
            icon="status"
            value={deal}
            options={[{ value: "", label: "Any deal status", href: href({ deal: "" }) }, ...DEAL_STATUSES.map((s) => ({ value: s, label: DEAL_LABELS[s], href: href({ deal: s }) }))]}
          />
          <FilterMenu
            label="Date"
            icon="date"
            value={period === "all" ? "" : period}
            options={PERIODS.map((o) => ({ value: o.key === "all" ? "" : o.key, label: o.key === "all" ? "All time" : `By ${o.label.toLowerCase()}`, href: href({ period: o.key === "all" ? "" : o.key, at: "" }) }))}
          />
          {win && (
            <div className="inline-flex h-9 items-center rounded-lg bg-canvas/70">
              <Link href={href({ at: win.prev })} aria-label="Previous" className="grid h-full w-8 place-items-center text-muted hover:text-ink"><ChevronLeft className="h-4 w-4" /></Link>
              <span className="min-w-[110px] text-center text-sm font-medium tabular-nums text-ink">{win.label}</span>
              <Link href={href({ at: win.next })} aria-label="Next" className="grid h-full w-8 place-items-center text-muted hover:text-ink"><ChevronRight className="h-4 w-4" /></Link>
            </div>
          )}
        </div>

        {backOnMarket.length > 0 && (
          <div className="mt-3 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm">
            <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-red-700" strokeWidth={2} />
            <div className="min-w-0">
              <div className="font-medium text-red-900">{backOnMarket.length === 1 ? "A listing we offered on fell out of contract" : `${backOnMarket.length} listings we offered on fell out of contract`}</div>
              <div className="mt-0.5 truncate text-red-800/80">{backOnMarket.map((r) => r.address).join(" · ")}</div>
            </div>
          </div>
        )}

        <div className={`mt-3 overflow-hidden ${card}`}>
          {/* Fixed layout so the table always fits the page; long text truncates instead of widening it. */}
          <table className="w-full table-fixed text-sm">
            <colgroup>
              <col />
              <col className="w-[140px]" />
              <col className="w-[160px]" />
              <col className="w-[120px]" />
              <col className="w-[18%]" />
              <col className="w-[150px]" />
              <col className="w-[136px]" />
            </colgroup>
            <thead>
              <tr className="border-b border-line bg-canvas/60 text-left">
                {["Property", "Listing", "Deal", "Offer", "Sent to", "Follow-up", ""].map((h, i) => (
                  <th key={i} className={`${th} whitespace-nowrap px-3 py-2.5 font-medium`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.length === 0 && (
                <tr><td colSpan={7} className="px-3 py-10 text-center text-sm text-muted">No offers here. Write one in <Link href="/admin/agreements/generate" className="underline">Generate Offer</Link>.</td></tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} className="align-middle">
                  <td className="px-3 py-3">
                    <Link href={`/admin/agreements/${r.id}`} className="block truncate font-medium text-ink hover:underline" title={r.address}>{r.address || "No address"}</Link>
                    <div className="truncate text-xs text-muted">
                      {day(r.createdAt)} · {r.kind === "on_market" ? "On-market" : "Direct"}{r.mlsNumber ? ` · MLS ${r.mlsNumber}` : ""}{r.buyer ? ` · ${r.buyer}` : ""}
                    </div>
                  </td>
                  <td className="px-3 py-3"><ListingCell r={r} /></td>
                  <td className="px-3 py-3"><DealStatusMenu key={`${r.id}-${r.deal}`} id={r.id} value={r.deal} /></td>
                  <td className="px-3 py-3 tabular-nums">
                    <div className="font-medium text-ink">{money(r.offerPrice)}</div>
                    <div className="truncate text-xs text-muted">
                      {r.listPrice ? `${r.offerPrice ? `${Math.round((r.offerPrice / r.listPrice) * 1000) / 10}% of ` : "List "}${money(r.listPrice)}` : "No list price"}
                    </div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="truncate text-ink">{r.contactName || "—"}</div>
                    <div className="truncate text-xs text-muted">{r.contactEmail || "No email"}</div>
                  </td>
                  <td className="px-3 py-3"><FollowUpCell r={r} /></td>
                  <td className="px-3 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {r.type === "mls_offer" && <a href={`/admin/offers/${r.id}/offer-pdf`} target="_blank" rel="noopener noreferrer" className="h-8 rounded-lg px-2 text-xs font-medium leading-8 text-ink hover:bg-canvas">PDF</a>}
                      <DeleteOfferButton id={r.id} address={r.address} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">
          Follow-ups email the listing agent (on-market) or the seller (direct-to-seller) on weekdays during business hours, start when an offer is emailed or sent for signature, and stop once it&apos;s accepted, signed or voided.
        </p>
      </main>
    </div>
  );
}
