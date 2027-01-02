"use client";

// Look copied from the THC admin's revenue page; the numbers are deals entered here by hand.
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { totals, type Period, type RevenueDeal } from "@/lib/hub/revenue-totals";
import { PageHeader, RefreshButton } from "../hub-nav";
import { BuyerHeaderTools } from "../pipeline/_ui/buyer-header-tools";
import { CountUp } from "../dashboard/widgets";
import { removeRevenueDeal, saveRevenueDeal } from "./actions";
import { btnPrimary, btnSecondary, card, cardTitle, pageWide, statLabel, statValue } from "../_ui/look";
import { Menu } from "../dialer/_ui/bits";

/** Whole dollars unless the amount has cents: $27,500 · $1,234.50 */
const usd = { format: (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }) };
const PERIODS: [Period, string][] = [["month", "Month"], ["quarter", "Quarter"], ["year", "Year"]];
/** Date string -> "Mar 31, 2026" without building a Date from it (no timezone shift). */
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const nice = (d: string) => `${MON[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}, ${d.slice(0, 4)}`;

export function RevenueView({ today, deals }: { now: number; today: string; deals: RevenueDeal[] }) {
  const [period, setPeriod] = useState<Period>("month");
  const [year, setYear] = useState<string>("all");
  const [draft, setDraft] = useState<{ edit?: RevenueDeal } | null>(null);

  const years = useMemo(() => [...new Set(deals.map((d) => d.date.slice(0, 4)))].sort().reverse(), [deals]);
  const inYear = year === "all" ? deals : deals.filter((d) => d.date.startsWith(year));
  const rows = totals(inYear, period);
  const sum = (xs: RevenueDeal[]) => xs.reduce((a, d) => a + Math.round(d.amount * 100), 0) / 100;
  const thisYear = today.slice(0, 4);
  const thisMonth = today.slice(0, 7);
  const thisQ = `${thisYear}-Q${Math.ceil(Number(today.slice(5, 7)) / 3)}`;
  const q = (d: RevenueDeal) => `${d.date.slice(0, 4)}-Q${Math.ceil(Number(d.date.slice(5, 7)) / 3)}`;
  const max = Math.max(1, ...rows.map((r) => r.total));
  const list = [...inYear].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="min-h-screen bg-canvas">
      <PageHeader active="revenue" tools={<BuyerHeaderTools allBoards actions={<RefreshButton title="Refresh" />} />} />

      <main className={`${pageWide} space-y-6`}>
        {/* Keyed on the filters: the tiles roll up again whenever Month / Quarter / Year or the year changes. */}
        <section key={`${period}:${year}`} className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="This month" value={sum(deals.filter((d) => d.date.startsWith(thisMonth)))} />
          <Stat label="This quarter" value={sum(deals.filter((d) => q(d) === thisQ))} />
          <Stat label={`Year ${thisYear}`} value={sum(deals.filter((d) => d.date.startsWith(thisYear)))} />
          <Stat label="All time" value={sum(deals)} />
        </section>

        <section className={`overflow-hidden ${card}`}>
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
            <h2 className={`${cardTitle} mr-1`}>Revenue</h2>
            <Menu
              icon="stages"
              title="Group by"
              label={`By ${PERIODS.find(([p]) => p === period)![1].toLowerCase()}`}
              value={[period]}
              options={PERIODS.map(([p, label]) => ({ value: p, label }))}
              onChange={([v]) => setPeriod(v as Period)}
            />
            <Menu
              icon="clock"
              title="Year"
              label={year === "all" ? "All years" : year}
              value={[year]}
              options={[{ value: "all", label: "All years" }, ...years.map((y) => ({ value: y, label: y }))]}
              onChange={([v]) => setYear(v)}
            />
            <button onClick={() => setDraft({})} className={`${btnPrimary} ml-auto`}>
              + Add deal
            </button>
          </div>
          {rows.length === 0 ? (
            <p className="px-4 py-10 text-center text-sm text-muted">No deals yet. Add one to start tracking revenue.</p>
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.key} className="px-4 py-3">
                  <div className="flex items-baseline gap-3">
                    <span className="font-medium">{r.label}</span>
                    <span className="text-xs text-muted">
                      {r.count} {r.count === 1 ? "deal" : "deals"}
                    </span>
                    <span className="ml-auto font-semibold tabular-nums">
                      <CountUp value={r.total} format="usd0" ms={900} />
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-ink/[0.05]">
                    <div className="h-full rounded-full bg-navy/70" style={{ width: `${(r.total / max) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={`overflow-hidden ${card}`}>
          <div className="border-b border-line px-4 py-3">
            <h2 className={cardTitle}>Deals</h2>
          </div>
          {list.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">Nothing to show.</p>
          ) : (
            <ul className="divide-y divide-line">
              {list.map((d) => (
                <li key={d.id} className="group flex items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-canvas/60">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{d.address || "No address"}</div>
                    <div className="truncate text-xs text-muted">
                      {nice(d.date)}
                      {d.note && ` · ${d.note}`}
                    </div>
                  </div>
                  <span className="font-semibold tabular-nums">{usd.format(d.amount)}</span>
                  <span className="flex sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                    <button onClick={() => setDraft({ edit: d })} title="Edit" aria-label="Edit deal" className={rowIcon}>
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M15.5 4.5 19.5 8.5 9 19H5v-4Z" />
                      </svg>
                    </button>
                    <DeleteButton id={d.id} />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <DealDialog draft={draft} onClose={() => setDraft(null)} today={today} />
    </div>
  );
}

const rowIcon = "grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-canvas hover:text-ink";

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className={`${card} px-4 py-4`}>
      <div className={statLabel}>{label}</div>
      <div className={`${statValue} max-sm:text-xl`}>
        <CountUp value={value} format="usd0" />
      </div>
    </div>
  );
}

function DeleteButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => confirm("Delete this deal?") && start(() => removeRevenueDeal(id))}
      title="Delete"
      aria-label="Delete deal"
      className={`${rowIcon} hover:!bg-red-50 hover:!text-red-600 disabled:opacity-50`}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
      </svg>
    </button>
  );
}

function DealDialog(p: { draft: { edit?: RevenueDeal } | null; onClose: () => void; today: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const d = p.draft;
  useEffect(() => {
    if (d && !ref.current?.open) ref.current?.showModal();
    if (!d && ref.current?.open) ref.current.close();
  }, [d]);
  return (
    <dialog ref={ref} onClose={p.onClose} className="m-auto max-h-[calc(100dvh-24px)] w-[min(420px,calc(100vw-24px))] rounded-xl border border-line p-0 shadow-[0_24px_60px_-16px_rgba(17,17,16,0.3)] backdrop:bg-ink/30">
      {d && <DealForm key={d.edit?.id ?? "new"} edit={d.edit} today={p.today} onClose={p.onClose} />}
    </dialog>
  );
}

function DealForm({ edit, today, onClose }: { edit?: RevenueDeal; today: string; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const input = "w-full rounded-lg border border-line px-3 py-2 text-base outline-none focus:border-navy/40 sm:text-sm";
  return (
    <form
      action={(f) =>
        start(async () => {
          const err = await saveRevenueDeal(f);
          if (err) setError(err);
          else onClose();
        })
      }
      className="space-y-3 p-5"
    >
      <h3 className="text-[15px] font-semibold">{edit ? "Edit deal" : "Add deal"}</h3>
      {edit && <input type="hidden" name="dealId" value={edit.id} />}
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs font-medium text-muted">
          Date
          <input type="date" name="date" required defaultValue={edit?.date ?? today} className={`${input} mt-1`} />
        </label>
        <label className="text-xs font-medium text-muted">
          Amount (USD)
          <input name="amount" required inputMode="decimal" defaultValue={edit ? edit.amount.toFixed(2) : ""} placeholder="0.00" className={`${input} mt-1`} />
        </label>
      </div>
      <input name="address" defaultValue={edit?.address} placeholder="Property address" className={input} />
      <textarea name="note" rows={2} defaultValue={edit?.note} placeholder="Note" className={input} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose} className={btnSecondary}>
          Cancel
        </button>
        <button disabled={pending} className={btnPrimary}>
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
