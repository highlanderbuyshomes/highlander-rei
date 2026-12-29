import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { loadOfferRows, sequenceLabel, type OfferRow } from "@/lib/offers/offer-list";
import { SEQUENCES } from "@/lib/offers/followup";
import { STAGE_LABELS, VALID_STAGES, type PipelineStage } from "../../offers/pipeline";
import { ESignHeader } from "../_ui/esign-header";
import { btnSecondary, card, chip, field, pageWide, pill, th, type Tone } from "../../_ui/look";
import { startOfferFollowUp, stopOfferFollowUp } from "./actions";

export const metadata: Metadata = { title: "Offer History | E-Sign | Highlander REI" };

type Params = { q?: string; kind?: string; stage?: string };

const money = (n: number | null) => (n ? n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }) : "—");
const day = (d: Date) => d.toLocaleDateString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric", year: "numeric" });
const STAGE_TONE: Record<PipelineStage, Tone> = { offer_made: "navy", accepted: "amber", signed: "green", closed: "green", referral: "gray" };

function FollowUpCell({ r }: { r: OfferRow }) {
  const f = r.followUp;
  const total = SEQUENCES[r.kind].steps.length;
  return (
    <div className="flex flex-col items-start gap-1.5">
      {!f && <span className="text-xs text-muted">Not started</span>}
      {f && f.stoppedAt && <span className="text-xs text-muted">{f.sent.length} of {total} sent · {f.stopReason ?? "Stopped"}</span>}
      {f && !f.stoppedAt && r.followUpNext && (
        <span className="text-xs text-ink">
          {f.sent.length} of {total} sent · next {day(r.followUpNext.dueAt)}
        </span>
      )}
      {f && !f.stoppedAt && !r.followUpNext && <span className="text-xs text-muted">All {total} sent</span>}
      <form action={f && !f.stoppedAt ? stopOfferFollowUp : startOfferFollowUp}>
        <input type="hidden" name="id" value={r.id} />
        <button type="submit" className={`${btnSecondary} h-7 px-2.5 text-xs`} disabled={!r.contactEmail && !(f && !f.stoppedAt)}>
          {f && !f.stoppedAt ? "Stop" : f ? "Restart" : "Start"}
        </button>
      </form>
    </div>
  );
}

export default async function OfferHistoryPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireAdmin();
  const p = await searchParams;
  const kind = p.kind === "on_market" || p.kind === "direct_to_seller" ? p.kind : "";
  const stage = VALID_STAGES.includes(p.stage as PipelineStage) ? (p.stage as PipelineStage) : "";
  const rows = await loadOfferRows({ q: p.q, kind, stage });
  const qs = (over: Partial<Params>) => {
    const s = new URLSearchParams(Object.entries({ q: p.q, kind, stage, ...over }).filter((e): e is [string, string] => !!e[1]));
    const str = s.toString();
    return `/admin/agreements/history${str ? `?${str}` : ""}`;
  };
  const exportHref = `/admin/agreements/history/export?${new URLSearchParams(Object.entries({ q: p.q ?? "", kind, stage }).filter((e) => !!e[1])).toString()}`;

  return (
    <div className="flex min-h-[calc(100vh-56px)] flex-col bg-canvas">
      <ESignHeader activeTab="history" />
      <main className={`${pageWide} min-w-0`}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-1.5">
            <Link href={qs({ kind: "" })} className={chip(!kind)}>All offers</Link>
            <Link href={qs({ kind: "on_market" })} className={chip(kind === "on_market")}>On-market</Link>
            <Link href={qs({ kind: "direct_to_seller" })} className={chip(kind === "direct_to_seller")}>Direct-to-seller</Link>
          </div>
          <form method="GET" action="/admin/agreements/history" className="flex flex-1 flex-wrap gap-2 sm:justify-end">
            {kind && <input type="hidden" name="kind" value={kind} />}
            <select name="stage" defaultValue={stage} className={`${field} w-auto`} aria-label="Offer status">
              <option value="">Any offer status</option>
              {VALID_STAGES.map((s) => <option key={s} value={s}>{STAGE_LABELS[s]}</option>)}
            </select>
            <input name="q" defaultValue={p.q} placeholder="Search address, seller, agent" className={`${field} w-full sm:w-64`} />
            <button type="submit" className={`${btnSecondary} h-9 px-3`}>Filter</button>
            <a href={exportHref} className={`${btnSecondary} h-9 px-3`}>Export CSV</a>
          </form>
        </div>

        <div className={`mt-4 overflow-x-auto ${card}`}>
          <table className="w-full min-w-[1100px] text-sm">
            <thead>
              <tr className="border-b border-line bg-canvas/60 text-left">
                {["Created", "Type", "Offer status", "Address", "Offer", "List", "% of list", "Sent to", "Buyer", "Follow-up", ""].map((h) => (
                  <th key={h} className={`${th} px-3 py-2.5 font-medium`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.length === 0 && (
                <tr><td colSpan={11} className="px-3 py-10 text-center text-sm text-muted">No offers yet. Write one in <Link href="/admin/agreements/generate" className="underline">Generate Offer</Link>.</td></tr>
              )}
              {rows.map((r) => (
                <tr key={r.id} className="align-top">
                  <td className="whitespace-nowrap px-3 py-3 text-muted">{day(r.createdAt)}</td>
                  <td className="px-3 py-3"><span className={pill(r.kind === "on_market" ? "navy" : "gray")}>{sequenceLabel(r.kind).replace(" offer", "")}</span></td>
                  <td className="px-3 py-3"><span className={pill(STAGE_TONE[r.stage])}>{r.stageLabel}</span></td>
                  <td className="px-3 py-3">
                    <Link href={`/admin/agreements/${r.id}`} className="font-medium text-ink hover:underline">{r.address || "No address"}</Link>
                    {r.mlsNumber && <div className="text-xs text-muted">MLS {r.mlsNumber}</div>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums">{money(r.offerPrice)}</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums text-muted">{money(r.listPrice)}</td>
                  <td className="whitespace-nowrap px-3 py-3 tabular-nums text-muted">{r.listPrice && r.offerPrice ? `${Math.round((r.offerPrice / r.listPrice) * 1000) / 10}%` : "—"}</td>
                  <td className="px-3 py-3">
                    <div className="text-ink">{r.contactName || "—"}</div>
                    <div className="text-xs text-muted">{[r.contactEmail, r.contactPhone].filter(Boolean).join(" · ") || "No email"}</div>
                  </td>
                  <td className="px-3 py-3 text-muted">{r.buyer || "—"}</td>
                  <td className="px-3 py-3"><FollowUpCell r={r} /></td>
                  <td className="whitespace-nowrap px-3 py-3 text-right">
                    {r.type === "mls_offer" && <a href={`/admin/offers/${r.id}/offer-pdf`} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-ink underline">PDF</a>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-muted">
          Follow-ups email the listing agent (on-market) or the seller (direct-to-seller) on weekdays during business hours, and stop on their own once an offer is accepted, signed or voided. They start when an offer is emailed or sent for signature.
        </p>
      </main>
    </div>
  );
}
