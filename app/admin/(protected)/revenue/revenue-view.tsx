"use client";

// Look copied from the THC admin's revenue page; the numbers are deals entered here by hand.
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { totals, type Period, type RevenueDeal } from "@/lib/hub/revenue-totals";
import { AdminNav } from "../hub-nav";
import { BuyerHeaderTools } from "../pipeline/_ui/buyer-header-tools";
import { removeRevenueDeal, saveRevenueDeal } from "./actions";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const PERIODS: [Period, string][] = [["month", "Month"], ["quarter", "Quarter"], ["year", "Year"]];
/** Date string -> "Mar 31, 2026" without building a Date from it (no timezone shift). */
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const nice = (d: string) => `${MON[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}, ${d.slice(0, 4)}`;

export function RevenueView({ today, deals }: { now: number; today: string; deals: RevenueDeal[] }) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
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
      <header className="bg-navy text-white">
        <div className="mx-auto flex max-w-[1400px] items-center gap-3 px-4 py-3 sm:px-6">
          <AdminNav active="revenue" />
          <div className="ml-auto flex items-center gap-2 text-sm">
            <BuyerHeaderTools
              allBoards
              actions={
                <button
                  onClick={() => startRefresh(() => router.refresh())}
                  disabled={refreshing}
                  title="Refresh"
                  aria-label="Refresh"
                  className="rounded-md p-1.5 hover:bg-white/10 disabled:opacity-60"
                >
                  <svg viewBox="0 0 24 24" className={`h-5 w-5 ${refreshing ? "animate-spin" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                    <path d="M21 3v6h-6" />
                  </svg>
                </button>
              }
            />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] space-y-5 px-4 py-5 sm:px-6">
        <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="This month" value={sum(deals.filter((d) => d.date.startsWith(thisMonth)))} />
          <Stat label="This quarter" value={sum(deals.filter((d) => q(d) === thisQ))} />
          <Stat label={`Year ${thisYear}`} value={sum(deals.filter((d) => d.date.startsWith(thisYear)))} />
          <Stat label="All time" value={sum(deals)} />
        </section>

        <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
            <h2 className="font-semibold">Revenue</h2>
            <div className="flex rounded-md bg-canvas p-0.5 text-sm">
              {PERIODS.map(([p, label]) => (
                <button key={p} onClick={() => setPeriod(p)} aria-pressed={period === p} className={`rounded px-3 py-1 ${period === p ? "bg-white font-medium shadow-sm" : "text-muted"}`}>
                  {label}
                </button>
              ))}
            </div>
            <select value={year} onChange={(e) => setYear(e.target.value)} aria-label="Year" className="rounded-md border border-line bg-white px-2 py-1.5 text-sm outline-none focus:border-navy">
              <option value="all">All years</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <button onClick={() => setDraft({})} className="ml-auto rounded-lg bg-navy px-3 py-1.5 text-sm font-medium text-white hover:bg-navy-deep">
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
                    <span className="ml-auto font-semibold tabular-nums">{usd.format(r.total)}</span>
                  </div>
                  <div className="mt-2 h-1.5 rounded-full bg-canvas">
                    <div className="h-full rounded-full bg-gold" style={{ width: `${(r.total / max) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-line bg-white shadow-sm">
          <div className="border-b border-line px-4 py-2.5">
            <h2 className="font-semibold">Deals</h2>
          </div>
          {list.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">Nothing to show.</p>
          ) : (
            <ul className="divide-y divide-line">
              {list.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
                  <span className="w-28 shrink-0 text-muted">{nice(d.date)}</span>
                  <div className="min-w-0 flex-1 basis-48">
                    <div className="truncate font-medium">{d.address || "No address"}</div>
                    {d.note && <div className="truncate text-xs text-muted">{d.note}</div>}
                  </div>
                  <span className="font-semibold tabular-nums">{usd.format(d.amount)}</span>
                  <span className="flex gap-1">
                    <button onClick={() => setDraft({ edit: d })} className="rounded-md px-2 py-1 text-muted hover:bg-canvas hover:text-ink">
                      Edit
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

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-line bg-white px-4 py-3 shadow-sm">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums">{usd.format(value)}</div>
    </div>
  );
}

function DeleteButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => confirm("Delete this deal?") && start(() => removeRevenueDeal(id))}
      className="rounded-md px-2 py-1 text-muted hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
    >
      Delete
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
    <dialog ref={ref} onClose={p.onClose} className="m-auto max-h-[calc(100dvh-24px)] w-[min(420px,calc(100vw-24px))] rounded-xl p-0 shadow-xl">
      {d && <DealForm key={d.edit?.id ?? "new"} edit={d.edit} today={p.today} onClose={p.onClose} />}
    </dialog>
  );
}

function DealForm({ edit, today, onClose }: { edit?: RevenueDeal; today: string; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const field = "w-full rounded-lg border border-line px-3 py-2 text-base outline-none focus:border-navy sm:text-sm";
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
      <h3 className="font-semibold">{edit ? "Edit deal" : "Add deal"}</h3>
      {edit && <input type="hidden" name="dealId" value={edit.id} />}
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs font-medium text-muted">
          Date
          <input type="date" name="date" required defaultValue={edit?.date ?? today} className={`${field} mt-1`} />
        </label>
        <label className="text-xs font-medium text-muted">
          Amount (USD)
          <input name="amount" required inputMode="decimal" defaultValue={edit ? edit.amount.toFixed(2) : ""} placeholder="0.00" className={`${field} mt-1`} />
        </label>
      </div>
      <input name="address" defaultValue={edit?.address} placeholder="Property address" className={field} />
      <textarea name="note" rows={2} defaultValue={edit?.note} placeholder="Note" className={field} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" onClick={onClose} className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-canvas">
          Cancel
        </button>
        <button disabled={pending} className="rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white hover:bg-navy-deep disabled:opacity-50">
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
