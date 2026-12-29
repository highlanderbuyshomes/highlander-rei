import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { loadOfferRows } from "@/lib/offers/offer-list";
import { loadAgent, loadForms, loadTitlePresets } from "@/lib/offers/aar-store";
import { AAR_FORM_ORDER } from "@/lib/offers/aar-forms";
import { ESignHeader } from "../_ui/esign-header";
import { btnPrimary, btnSecondary, card, cardHead, cardTitle, pageWide, pill, statLabel, statValue } from "../../_ui/look";

export const metadata: Metadata = { title: "Dashboard | E-Sign | Highlander REI" };

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const day = (d: Date) => d.toLocaleDateString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric" });
const DAY = 86_400_000;
/** Request time; this page is rendered per request. */
const requestTime = () => Date.now();

export default async function ESignDashboard() {
  await requireAdmin();
  const [rows, agent, forms, titles] = await Promise.all([loadOfferRows({ take: 1000 }), loadAgent(), loadForms(), loadTitlePresets()]);
  const now = requestTime();
  const last = (days: number) => rows.filter((r) => now - r.createdAt.getTime() <= days * DAY);
  const week = last(7);
  const month = last(30);
  const open = rows.filter((r) => r.stage === "offer_made" && r.status !== "void");
  const accepted = month.filter((r) => r.stage !== "offer_made" && r.stage !== "referral");
  const awaiting = rows.filter((r) => r.status === "sent" && r.signers.some((s) => !s.signedAt));
  const due = rows
    .filter((r) => r.followUp && !r.followUp.stoppedAt && r.followUpNext && r.followUpNext.dueAt.getTime() <= now + DAY)
    .sort((a, b) => a.followUpNext!.dueAt.getTime() - b.followUpNext!.dueAt.getTime());
  const inSequence = rows.filter((r) => r.followUp && !r.followUp.stoppedAt).length;

  const setup = [
    { done: Boolean(agent.agentName.trim() && agent.firmName.trim()), label: "Agent and brokerage", href: "/admin/settings?tab=offers" },
    { done: AAR_FORM_ORDER.every((k) => forms[k]), label: "Blank Arizona REALTORS® forms uploaded", href: "/admin/settings?tab=offers" },
    { done: Boolean(agent.companyStreet.trim()), label: "Highlander REI LLC address", href: "/admin/settings?tab=offers" },
    { done: titles.length > 0, label: "A saved title company", href: "/admin/settings?tab=offers" },
  ];

  const stats = [
    { label: "Offers this week", value: String(week.length), sub: `${week.filter((r) => r.kind === "on_market").length} on-market · ${week.filter((r) => r.kind === "direct_to_seller").length} direct` },
    { label: "Offers in the last 30 days", value: String(month.length), sub: money(month.reduce((s, r) => s + r.offerPrice, 0)) + " offered" },
    { label: "Open offers", value: String(open.length), sub: `${awaiting.length} waiting on a signature` },
    { label: "Accepted (30 days)", value: String(accepted.length), sub: month.length ? `${Math.round((accepted.length / month.length) * 100)}% of offers` : "—" },
    { label: "In follow-up", value: String(inSequence), sub: `${due.length} due in the next day` },
  ];

  return (
    <div className="flex min-h-[calc(100vh-56px)] flex-col bg-canvas">
      <ESignHeader activeTab="dashboard" />
      <main className={`${pageWide} flex min-w-0 flex-col gap-4`}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {stats.map((s) => (
            <div key={s.label} className={`${card} p-4`}>
              <div className={statLabel}>{s.label}</div>
              <div className={statValue}>{s.value}</div>
              <div className="mt-0.5 text-xs text-muted">{s.sub}</div>
            </div>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <section className={card}>
            <div className={cardHead}>
              <h2 className={cardTitle}>Recent offers</h2>
              <Link href="/admin/agreements/history" className="text-xs font-medium text-muted hover:text-ink">Offer History →</Link>
            </div>
            <ul className="divide-y divide-line">
              {rows.length === 0 && <li className="px-4 py-8 text-center text-sm text-muted">No offers yet.</li>}
              {rows.slice(0, 8).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div className="min-w-0">
                    <Link href={`/admin/agreements/${r.id}`} className="block truncate font-medium text-ink hover:underline">{r.address || "No address"}</Link>
                    <div className="text-xs text-muted">{day(r.createdAt)} · {r.kind === "on_market" ? "On-market" : "Direct-to-seller"} · {r.contactName || "—"}</div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="tabular-nums text-ink">{r.offerPrice ? money(r.offerPrice) : "—"}</span>
                    <span className={pill(r.stage === "offer_made" ? "navy" : r.stage === "referral" ? "gray" : "green")}>{r.stageLabel}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <div className="flex flex-col gap-4">
            <section className={`${card} p-4`}>
              <h2 className={cardTitle}>Write an offer</h2>
              <p className="mt-1 text-xs text-muted">Look up a listing by address or MLS #, then fill the Arizona REALTORS® forms.</p>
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
