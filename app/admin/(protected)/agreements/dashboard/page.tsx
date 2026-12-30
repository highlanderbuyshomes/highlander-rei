import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { loadOfferRows } from "@/lib/offers/offer-list";
import { loadAgent, loadForms, loadTitlePresets } from "@/lib/offers/aar-store";
import { AAR_FORM_ORDER } from "@/lib/offers/aar-forms";
import { ESignHeader } from "../_ui/esign-header";
import { CountUp, type CountFormat } from "../../dashboard/widgets";
import { LISTING_LABELS } from "@/lib/offers/offer-status";
import { PeriodBar } from "../_ui/period-bar";
import { DeleteOfferButton } from "../_ui/delete-offer-button";
import { anchorOf, inWindow, isPeriod, windowOf, type Period } from "@/lib/offers/period";
import { btnPrimary, btnSecondary, card, cardHead, cardTitle, pageWide, pill, statLabel, statValue } from "../../_ui/look";

export const metadata: Metadata = { title: "Dashboard | E-Sign | Highlander REI" };

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const day = (d: Date) => d.toLocaleDateString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric" });
const DAY = 86_400_000;
/** Request time; this page is rendered per request. */
const requestTime = () => Date.now();

export default async function ESignDashboard({ searchParams }: { searchParams: Promise<{ period?: string; at?: string }> }) {
  await requireAdmin();
  const p = await searchParams;
  const [all, agent, forms, titles] = await Promise.all([loadOfferRows({ take: 2000 }), loadAgent(), loadForms(), loadTitlePresets()]);
  const now = requestTime();
  // The dashboard opens on this month; Week / Month / Year / All time and ‹ › change the window.
  const period: Period = isPeriod(p.period) ? p.period : "month";
  const win = windowOf(period, anchorOf(p.at, new Date(now)));
  const rows = all.filter((r) => inWindow(r.createdAt, win));
  const href = (o: { period?: Period; at?: string }) => {
    const s = new URLSearchParams(Object.entries({ period: o.period ?? period, at: o.at ?? "" }).filter((e): e is [string, string] => !!e[1] && !(e[0] === "period" && e[1] === "month"))).toString();
    return `/admin/agreements/dashboard${s ? `?${s}` : ""}`;
  };
  const span = win ? win.label : "all time";
  const backOnMarket = all.filter((r) => r.listing?.backOnMarket && !r.listing.backOnMarket.dismissedAt && r.listingStatus === "active");
  const due = all
    .filter((r) => r.followUp && !r.followUp.stoppedAt && r.followUpNext && r.followUpNext.dueAt.getTime() <= now + DAY)
    .sort((a, b) => a.followUpNext!.dueAt.getTime() - b.followUpNext!.dueAt.getTime());
  const inSequence = all.filter((r) => r.followUp && !r.followUp.stoppedAt).length;

  const setup = [
    { done: Boolean(agent.agentName.trim() && agent.firmName.trim()), label: "Agent and brokerage", href: "/admin/settings?tab=offers" },
    { done: AAR_FORM_ORDER.every((k) => forms[k]), label: "Blank Arizona REALTORS® forms uploaded", href: "/admin/settings?tab=offers" },
    { done: Boolean(agent.companyStreet.trim()), label: "Highlander REI LLC address", href: "/admin/settings?tab=offers" },
    { done: titles.length > 0, label: "A saved title company", href: "/admin/settings?tab=offers" },
  ];

  const stats: { label: string; value: number; format?: CountFormat }[] = [
    { label: "Offers", value: rows.length },
    { label: "Offered", value: rows.reduce((s, r) => s + r.offerPrice, 0), format: "usd0" },
    { label: "Under contract", value: rows.filter((r) => r.deal === "under_contract").length },
    { label: "Deals assigned", value: rows.filter((r) => r.deal === "assigned").length },
    { label: "In follow-up", value: inSequence },
  ];

  return (
    <div className="flex min-h-[calc(100vh-56px)] flex-col bg-canvas">
      <ESignHeader title="Dashboard" subtitle={`Offers for ${span}`} />
      <main className={`${pageWide} flex min-w-0 flex-col gap-4`}>
        <div className={`${card} flex items-center gap-2 p-2`}>
          <PeriodBar period={period} label={win?.label} prev={win?.prev} next={win?.next} href={href} />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {stats.map((s) => (
            <div key={s.label} className={`${card} p-4`}>
              <div className={statLabel}>{s.label}</div>
              <div className={statValue}><CountUp value={s.value} format={s.format} /></div>
            </div>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <section className={card}>
            <div className={cardHead}>
              <h2 className={cardTitle}>Offers · {span}</h2>
              <Link href="/admin/agreements/history" className="text-xs font-medium text-muted hover:text-ink">Offer History →</Link>
            </div>
            <ul className="divide-y divide-line">
              {rows.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted">No offers in {span}.</li>}
              {rows.slice(0, 10).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <Link href={`/admin/agreements/${r.id}`} className="block truncate font-medium text-ink hover:underline">{r.address || "No address"}</Link>
                    <div className="text-xs text-muted">{day(r.createdAt)} · {r.kind === "on_market" ? "On-market" : "Direct-to-seller"} · {r.contactName || "—"}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="tabular-nums text-ink">{r.offerPrice ? money(r.offerPrice) : "—"}</span>
                    <span className={pill(r.deal === "offer_made" ? "navy" : r.deal === "closed" ? "green" : "amber")}>{r.dealLabel}</span>
                    <DeleteOfferButton id={r.id} address={r.address} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <div className="flex flex-col gap-4">
            {backOnMarket.length > 0 && (
              <section className={`${card} border-red-200`}>
                <div className={cardHead}>
                  <h2 className={`${cardTitle} text-red-800`}>Back on market</h2>
                  <Link href="/admin/agreements/history?listing=active" className="text-xs font-medium text-muted hover:text-ink">Offer History →</Link>
                </div>
                <ul className="divide-y divide-line">
                  {backOnMarket.slice(0, 6).map((r) => (
                    <li key={r.id} className="px-4 py-2.5 text-sm">
                      <Link href={`/admin/agreements/${r.id}`} className="block truncate text-ink hover:underline">{r.address}</Link>
                      <div className="text-xs text-muted">Fell out of {LISTING_LABELS[r.listing!.backOnMarket!.from].toLowerCase()} {day(new Date(r.listing!.backOnMarket!.at))} · {r.contactName || r.contactEmail}</div>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <section className={`${card} p-4`}>
              <h2 className={cardTitle}>Write an offer</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href="/admin/agreements/generate" className={`${btnPrimary} h-9 px-3`}>Generate Offer</Link>
                <Link href="/admin/agreements/new" className={`${btnSecondary} h-9 px-3`}>Direct-to-seller agreement</Link>
              </div>
            </section>

            <section className={card}>
              <div className={cardHead}><h2 className={cardTitle}>Follow-ups due</h2></div>
              <ul className="divide-y divide-line">
                {due.length === 0 && <li className="px-4 py-6 text-center text-xs text-muted">Nothing due in the next day.</li>}
                {due.slice(0, 6).map((r) => (
                  <li key={r.id} className="px-4 py-2.5 text-sm">
                    <div className="truncate text-ink">{r.address}</div>
                    <div className="text-xs text-muted">{day(r.followUpNext!.dueAt)} · email {r.followUpNext!.index + 1} of {r.followUpNext!.total} to {r.contactName || r.contactEmail}</div>
                  </li>
                ))}
              </ul>
            </section>

            {setup.some((s) => !s.done) && (
              <section className={`${card} p-4`}>
                <h2 className={cardTitle}>Finish setting up offers</h2>
                <ul className="mt-2 flex flex-col gap-1.5 text-sm">
                  {setup.map((s) => (
                    <li key={s.label} className="flex items-center gap-2">
                      <span className={pill(s.done ? "green" : "amber")}>{s.done ? "Done" : "To do"}</span>
                      {s.done ? <span className="text-muted">{s.label}</span> : <Link href={s.href} className="text-ink hover:underline">{s.label}</Link>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
