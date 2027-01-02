"use client";

// THC's Control Center speed-to-lead view (src/app/admin/control-center.tsx) as the Dashboard, rebuilt on the
// four GHL pipelines. Metric definitions: lib/hub/speed-to-lead.ts.
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore, useTransition } from "react";
import type { DashboardData } from "@/lib/hub/dashboard";
import { BOARDS, boardHref, boardOf, type BoardKey } from "@/lib/hub/boards";
import { ago, duration, initials } from "@/lib/hub/format";
import {
  DAY,
  RANGES,
  TOUCH_GOAL,
  contactRate,
  inboundLeads,
  queues as buildQueues,
  speedToLead,
  touchCount,
  type DashLead,
  type Queue,
} from "@/lib/hub/speed-to-lead";
import { PageHeader, RefreshButton } from "../hub-nav";
import { BuyerHeaderTools } from "../pipeline/_ui/buyer-header-tools";
import { GhlNotice } from "../pipeline/_ui/ghl-notice";
import { card, pageWide } from "../_ui/look";
import { dismissLead, undismissLead } from "./actions";
import { loadLead } from "../pipeline/_ui/actions";
import { BoardProvider } from "../pipeline/_ui/board-context";
import { TextWindow } from "../pipeline/_ui/pipeline-view";
import type { Opp } from "@/lib/hub/ghl-pipeline";
import { CountUp, Ico, Picker, type CountFormat } from "./widgets";

type BoardPick = "all" | BoardKey;
const BOARD_PICKS: { key: BoardPick; label: string }[] = [{ key: "all", label: "All" }, ...BOARDS];
const QUEUES: { key: Queue; label: string; tip: string }[] = [
  { key: "awaiting", label: "Awaiting reply", tip: "Open cards whose last call or text from them came in after our last call or text" },
  { key: "new", label: "New leads", tip: "Cards created in the picked window (⋯)" },
  { key: "hot", label: "Hot leads", tip: "Open cards tagged hot in GHL, or starred in the inbox" },
];
const RANGE_KEY = "hub:dash-range";
const readRange = () => {
  try {
    return localStorage.getItem(RANGE_KEY) ?? RANGES[0].value;
  } catch {
    return RANGES[0].value;
  }
};
const subscribeRange = (cb: () => void) => {
  window.addEventListener(RANGE_KEY, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(RANGE_KEY, cb);
    window.removeEventListener("storage", cb);
  };
};
type SortKey = "attempt" | "touches";
type Sort = { key: SortKey; dir: "asc" | "desc" } | null;
const SORT_COLS: { key: SortKey; label: string; short: string; asc: string; desc: string }[] = [
  { key: "attempt", label: "Last attempt", short: "Attempt", asc: "Oldest attempt first", desc: "Newest attempt first" },
  { key: "touches", label: "Touches", short: "Touches", asc: "Fewest touches first", desc: "Most touches first" },
];
/** Finder-style: first click sorts ascending, second flips, third goes back to the tab's own order. */
const nextSort = (cur: Sort, key: SortKey): Sort => (cur?.key !== key ? { key, dir: "asc" } : cur.dir === "asc" ? { key, dir: "desc" } : null);
const lastAttempt = (l: DashLead) => l.lastOut?.at ?? 0;
/** Rows drawn per tab (a big list import would otherwise draw thousands). */
const MAX_ROWS = 200;
const inboxHref = (l: DashLead) => boardHref("inbox", boardOf(l.board).key, `ghl:${l.contactId}`);

export function DashboardView({ data, now, initialBoard, tools, contactBase = null }: {
  data: DashboardData;
  now: number;
  initialBoard: BoardPick;
  /** GHL contact link base (Call links open the contact there), as the board pages pass it. */
  contactBase?: string | null;
  /** Header tools; defaults to the bell / tasks / calendar / refresh set. */
  tools?: React.ReactNode;
}) {
  const { connected, users, errors } = data;
  const router = useRouter();
  const [board, setBoardState] = useState<BoardPick>(initialBoard);
  const setBoard = (b: BoardPick) => {
    setBoardState(b);
    window.history.replaceState(null, "", b === "all" ? "/admin/dashboard" : `/admin/dashboard?board=${b}`);
  };
  const [queue, setQueue] = useState<Queue>("awaiting");
  // A clicked lead opens in the lead window (tags + notes | texts | contact, stage and status), not the Inbox page.
  const [lead, setLead] = useState<{ board: BoardKey; opp: Opp; stages: { id: string; name: string }[] } | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [leadError, setLeadError] = useState<string | null>(null);
  const openLead = async (l: DashLead) => {
    setOpening(l.id);
    setLeadError(null);
    const res = await loadLead(l.board, { opp: l.id }).catch((e) => ({ error: String(e) }) as Awaited<ReturnType<typeof loadLead>>);
    setOpening(null);
    if (res.opp && res.stages) setLead({ board: l.board, opp: res.opp, stages: res.stages });
    else if (res.error) setLeadError(res.error);
    else router.push(inboxHref(l));
  };
  const [rep, setRep] = useState("all");
  const [sort, setSort] = useState<Sort>(null);
  const [hidden, setHidden] = useState<Record<string, number>>({});
  const [undo, setUndo] = useState<DashLead | null>(null);
  const [, startDismiss] = useTransition();
  const rangeKey = useSyncExternalStore(subscribeRange, readRange, () => RANGES[0].value);
  const pickRange = (v: string) => {
    try {
      localStorage.setItem(RANGE_KEY, v);
    } catch {}
    window.dispatchEvent(new Event(RANGE_KEY));
  };
  const range = RANGES.find((r) => r.value === rangeKey) ?? RANGES[0];
  const userName = useMemo(() => new Map(users.map((u) => [u.id, u.name])), [users]);

  const leads = useMemo(() => (board === "all" ? data.leads : data.leads.filter((l) => l.board === board)), [data.leads, board]);
  const dismissed = useMemo(() => ({ ...data.dismissed, ...hidden }), [data.dismissed, hidden]);
  const q = useMemo(() => buildQueues(leads, { days: range.days, now, rep, dismissed }), [leads, range.days, now, rep, dismissed]);
  const newBy = useMemo(
    () => Object.fromEntries(RANGES.map((r) => [r.value, buildQueues(leads, { days: r.days, now, rep, dismissed: {} }).new.length])),
    [leads, now, rep],
  );
  const inbound = inboundLeads(leads, range.days, now).length;
  const rate = contactRate(leads, range.days, now);
  const speed = speedToLead(leads, now);
  const reps = users.filter((u) => u.id === rep || leads.some((l) => l.reps.includes(u.id)));

  const base = q[queue];
  const rows = useMemo(() => {
    const out = [...base];
    if (sort) {
      const val = sort.key === "attempt" ? lastAttempt : touchCount;
      const sign = sort.dir === "asc" ? 1 : -1;
      out.sort((a, b) => sign * (val(a) - val(b)));
    }
    return out.slice(0, MAX_ROWS);
  }, [base, sort]);

  function dismiss(l: DashLead) {
    setHidden((h) => ({ ...h, [l.contactId]: Date.now() }));
    setUndo(l);
    startDismiss(() => dismissLead(l.contactId));
  }
  function restore(l: DashLead) {
    setHidden((h) => ({ ...h, [l.contactId]: 0 }));
    setUndo(null);
    startDismiss(() => undismissLead(l.contactId));
  }
  useEffect(() => {
    if (!undo) return;
    const id = setTimeout(() => setUndo(null), 10_000);
    return () => clearTimeout(id);
  }, [undo]);

  const dash = !connected;
  const boardErrors = errors.filter((e) => board === "all" || e.key === board);

  return (
    <div className="min-h-screen bg-canvas">
      <PageHeader active="dashboard" tools={tools ?? <BuyerHeaderTools allBoards actions={<RefreshButton title="Refresh from GHL" />} />} />

      <main className={`${pageWide} space-y-5`}>
        {!connected && (
          <section className={card}>
            <GhlNotice status={{ connected: false, error: null }} what="the dashboard" />
          </section>
        )}
        {boardErrors.map((e) => (
          <div key={e.key} className="rounded-lg border border-amber-600/20 bg-amber-500/[0.07] px-4 py-2.5 text-sm text-amber-800">
            <span className="font-medium">{boardOf(e.key).label}:</span> {e.error}
          </div>
        ))}

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Kpi
            label={`New leads · ${range.short}`}
            value={dash ? null : q.new.length}
            tone={q.new.length ? "warn" : "good"}
            tip="Cards created in the window, on the picked pipelines"
            onClick={() => setQueue("new")}
            active={queue === "new"}
          />
          <Kpi
            label="Hot leads"
            value={dash ? null : q.hot.length}
            tone={q.hot.length ? "warn" : "good"}
            tip="Open cards tagged hot in GHL, or starred in the inbox"
            onClick={() => setQueue("hot")}
            active={queue === "hot"}
          />
          <Kpi label={`Inbound leads · ${range.short}`} value={dash ? null : inbound} tip="New leads whose GHL source isn't a list import" />
          <Kpi
            label={`Contact rate · ${range.short}`}
            value={dash ? null : rate.rate}
            format="pct"
            tip={`${rate.contacted} of ${rate.of} inbound leads have a two-way conversation or moved past the first stage`}
          />
          <Kpi
            label="Speed to lead · 7D"
            value={dash ? null : speed}
            format="dur"
            className="max-lg:col-span-2"
            tip="Median time from card created to our first call or text, inbound leads of the last 7 days"
            tone={speed == null ? undefined : speed <= 5 * 60_000 ? "good" : speed <= 60 * 60_000 ? "warn" : "bad"}
          />
        </section>

        <section className={`${card} overflow-visible`}>
          <div className="flex flex-wrap items-center gap-x-2 border-b border-line px-4 pt-3 sm:px-5">
            <div className="-mb-px flex min-w-0 flex-1 gap-5 overflow-x-auto [scrollbar-width:none] max-sm:basis-full max-sm:gap-0">
              {QUEUES.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setQueue(t.key)}
                  title={t.tip}
                  className={`shrink-0 whitespace-nowrap border-b-2 px-1 pb-3 text-sm font-medium transition-colors max-sm:flex-1 ${
                    queue === t.key ? "border-navy text-ink" : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  <span className="max-sm:hidden">{t.label}</span>
                  <span className="sm:hidden">{t.label.split(" ")[0]}</span>
                  <span className="ml-1.5 rounded-full bg-ink/[0.05] px-1.5 py-0.5 text-xs tabular-nums text-ink/70">{q[t.key].length}</span>
                </button>
              ))}
            </div>
            <div className="mb-2.5 flex shrink-0 items-center gap-2 max-sm:order-first max-sm:mb-3 max-sm:w-full max-sm:gap-1.5">
              <Picker
                fill
                icon="user"
                align="right"
                value={rep}
                onChange={setRep}
                options={[{ value: "all", label: "Everyone", avatar: true }, ...reps.map((u) => ({ value: u.id, label: u.name, avatar: true }))]}
              />
              <Picker
                iconOnly
                icon="filter"
                align="right"
                title="Board"
                badge={board !== "all"}
                value={board}
                onChange={(v) => setBoard(v as BoardPick)}
                options={BOARD_PICKS.map((b) => ({ value: b.key, label: b.label }))}
              />
              <div className="flex gap-1.5 sm:hidden">
                {SORT_COLS.map((c) => (
                  <SortHead key={c.key} col={c} sort={sort} onClick={() => setSort(nextSort(sort, c.key))} chip />
                ))}
              </div>
              <Picker
                iconOnly
                icon="dots"
                align="right"
                title="Show leads from"
                value={range.value}
                onChange={pickRange}
                options={RANGES.map((r) => ({ value: r.value, label: r.label, count: newBy[r.value] }))}
              />
            </div>
          </div>
          <div className="max-h-[640px] overflow-auto rounded-b-xl">
            <table className="stack w-full text-sm">
              <thead className="sticky top-0 z-10 bg-white text-left text-[11px] uppercase tracking-wide text-muted shadow-[0_1px_0_var(--color-line)]">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Lead</th>
                  <th className="px-2 py-2.5 font-medium">Status</th>
                  <th className="hidden px-2 py-2.5 font-medium lg:table-cell">Source</th>
                  <th className="px-2 py-2.5 font-medium">Rep</th>
                  {queue === "awaiting" && <th className="px-2 py-2.5 font-medium">Waiting</th>}
                  {SORT_COLS.map((c) => (
                    <th key={c.key} className="px-2 py-2.5 font-medium" aria-sort={sort?.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}>
                      <SortHead col={c} sort={sort} onClick={() => setSort(nextSort(sort, c.key))} />
                    </th>
                  ))}
                  <th className="px-5 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => {
                  const wait = l.lastIn ? now - l.lastIn.at : 0;
                  return (
                    <tr
                      key={`${l.board}:${l.id}`}
                      onClick={(e) => {
                        if (!(e.target as HTMLElement).closest("a,button")) void openLead(l);
                      }}
                      aria-busy={opening === l.id}
                      className="cursor-pointer border-b border-line/70 last:border-0 hover:bg-canvas/70 aria-busy:opacity-60"
                    >
                      <td className="px-5 py-3 max-sm:min-w-0 max-sm:flex-1">
                        <div className="flex items-center gap-1.5 font-medium text-ink">
                          <button type="button" onClick={() => void openLead(l)} className="truncate text-left hover:underline">
                            {l.name}
                          </button>
                          {l.hot && (
                            <span title="Hot lead" className="shrink-0">
                              🔥
                            </span>
                          )}
                        </div>
                        {l.sub && <div className="truncate text-xs text-muted">{l.sub}</div>}
                      </td>
                      <td className="px-2 py-3 max-sm:order-3 max-sm:-mt-1 max-sm:basis-full">
                        <div className="max-sm:text-xs max-sm:font-medium">
                          {l.stage}
                          <span className="font-normal text-muted sm:hidden"> · {boardOf(l.board).label}</span>
                        </div>
                        <div className="text-xs text-muted max-sm:hidden">{boardOf(l.board).label}</div>
                      </td>
                      <td className="hidden max-w-[220px] truncate px-2 py-3 text-ink/60 lg:table-cell">{l.source ?? "—"}</td>
                      <td className="px-2 py-3 max-sm:order-1 max-sm:self-center">
                        <div className="flex -space-x-1.5">
                          {l.reps.length ? (
                            l.reps.map((id) => <Avatar key={id} name={userName.get(id) ?? "?"} />)
                          ) : (
                            <span className="text-xs text-muted">—</span>
                          )}
                        </div>
                      </td>
                      {queue === "awaiting" && (
                        <td className="px-2 py-3 max-sm:order-4 max-sm:self-center max-sm:whitespace-nowrap">
                          <span className="mr-1 text-xs text-muted sm:hidden">Waiting</span>
                          <span className={`font-medium tabular-nums ${waitTone(wait)}`}>{duration(wait)}</span>
                          {l.lastIn && <div className="text-xs text-muted max-sm:hidden">{l.lastIn.kind}</div>}
                        </td>
                      )}
                      <td className="px-2 py-3 max-sm:order-4 max-sm:self-center">
                        <LastAttempt lead={l} now={now} />
                      </td>
                      <td className="px-2 py-3 max-sm:order-4 max-sm:min-w-28 max-sm:flex-1 max-sm:self-center">
                        <TouchBar lead={l} />
                      </td>
                      <td className={`px-5 py-3 max-sm:order-2 max-sm:self-center ${queue === "awaiting" ? "" : "max-sm:hidden"}`}>
                        {queue === "awaiting" && (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => dismiss(l)}
                              title="Done: no reply needed (comes back if they message again)"
                              aria-label={`Done with ${l.name}`}
                              className="grid h-8 w-8 place-items-center rounded-full border border-line bg-white text-muted transition-colors hover:border-teal-500 hover:text-teal-600"
                            >
                              <Ico name="check" className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {!rows.length && (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-muted">
                      {connected ? "All clear" : "Connect GHL to see leads"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {base.length > rows.length && (
              <div className="border-t border-line px-5 py-2.5 text-xs text-muted">
                Showing {rows.length} of {base.length}
              </div>
            )}
          </div>
        </section>
      </main>

      {undo && (
        <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-4 rounded-lg bg-ink px-4 py-2.5 text-sm text-white shadow-lg">
          <span>{undo.name} cleared</span>
          <button type="button" onClick={() => restore(undo)} className="font-semibold text-navy hover:underline">
            Undo
          </button>
        </div>
      )}

      {leadError && (
        <div role="alert" className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-4 rounded-lg bg-ink px-4 py-2.5 text-sm text-white shadow-lg">
          <span>{leadError}</span>
          <button type="button" onClick={() => setLeadError(null)} className="font-semibold text-white/70 hover:text-white">
            Dismiss
          </button>
        </div>
      )}

      {lead && (
        <BoardProvider board={lead.board} contactBase={contactBase}>
          <TextWindow key={lead.opp.id} o={lead.opp} now={now} stages={lead.stages} onCall={() => {}} onClose={() => setLead(null)} />
        </BoardProvider>
      )}
    </div>
  );
}

function TouchBar({ lead }: { lead: DashLead }) {
  const t = lead.touches;
  const n = touchCount(lead);
  const pct = Math.min(100, (n / TOUCH_GOAL) * 100);
  const done = n >= TOUCH_GOAL;
  return (
    <div className="w-36 max-sm:w-full">
      <div className="flex items-baseline justify-between">
        <span className={`text-[13px] font-semibold tabular-nums ${done ? "text-teal-600" : "text-ink"}`}>
          {n}
          <span className="font-normal text-muted">/{TOUCH_GOAL}</span>
        </span>
        <span className="flex items-center gap-1.5 text-[11px] tabular-nums text-muted">
          <span className="flex items-center gap-0.5" title="Calls">
            <Ico name="phone" className="h-3 w-3" />
            {t?.call ?? 0}
          </span>
          <span className="flex items-center gap-0.5" title="Texts">
            <Ico name="sms" className="h-3 w-3" />
            {t?.text ?? 0}
          </span>
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/[0.06]">
        <div
          className={`h-full rounded-full transition-[width] ${done ? "bg-navy" : "bg-gradient-to-r from-brand to-brand-light"}`}
          style={{ width: `${Math.max(pct, n ? 4 : 0)}%` }}
        />
      </div>
    </div>
  );
}

function SortHead({ col, sort, onClick, chip: asChip }: { col: (typeof SORT_COLS)[number]; sort: Sort; onClick: () => void; chip?: boolean }) {
  const dir = sort?.key === col.key ? sort.dir : null;
  return (
    <button
      type="button"
      onClick={onClick}
      title={dir ? `${col[dir]} · click to ${dir === "asc" ? "reverse" : "clear"}` : `Sort by ${col.label.toLowerCase()}`}
      className={`group inline-flex items-center gap-1 whitespace-nowrap hover:text-ink ${dir ? "text-ink" : ""} ${
        asChip ? `h-9 justify-center rounded-lg border px-2 text-xs font-medium ${dir ? "border-ink/20 bg-ink/[0.05]" : "border-line bg-white text-muted"}` : "uppercase tracking-wide"
      }`}
    >
      {asChip ? col.short : col.label}
      <svg viewBox="0 0 24 24" className={`h-3.5 w-3.5 ${dir ? "" : asChip ? "hidden" : "opacity-40 group-hover:opacity-80"}`} fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {dir === "asc" ? <path d="M12 19V5M6 11l6-6 6 6" /> : dir === "desc" ? <path d="M12 5v14M6 13l6 6 6-6" /> : <path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" />}
      </svg>
    </button>
  );
}

function LastAttempt({ lead, now }: { lead: DashLead; now: number }) {
  const o = lead.lastOut;
  if (!o?.at) return <span className="inline-flex items-center rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700 ring-1 ring-red-600/15">Never</span>;
  const age = now - o.at;
  const tone =
    age >= 3 * DAY ? "bg-red-50 text-red-700 ring-red-600/15" : age >= DAY ? "bg-amber-50 text-amber-700 ring-amber-600/15" : "bg-teal-50 text-teal-700 ring-teal-600/15";
  return (
    <span
      title={`${o.kind} · ${new Date(o.at).toLocaleString("en-US", { timeZone: "America/Phoenix" })}`}
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium tabular-nums ring-1 ${tone}`}
    >
      <Ico name={o.kind === "call" ? "phone" : "sms"} className="h-3 w-3" />
      {ago(o.at, now)}
    </span>
  );
}

function waitTone(ms: number) {
  const h = ms / 3_600_000;
  return h > 24 ? "text-red-600" : h > 2 ? "text-amber-600" : "text-teal-600";
}

function Avatar({ name }: { name: string }) {
  return (
    <span title={name} className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-ink/85 text-[10px] font-semibold text-white ring-2 ring-white">
      {initials(name)}
    </span>
  );
}

function Kpi(p: {
  label: string;
  value: number | null;
  format?: CountFormat;
  tone?: "good" | "warn" | "bad";
  tip?: string;
  onClick?: () => void;
  active?: boolean;
  className?: string;
}) {
  const dot = { good: "bg-teal-500", warn: "bg-amber-500", bad: "bg-red-500" }[p.tone ?? "good"];
  const Tag = p.onClick ? "button" : "div";
  return (
    <Tag
      type={p.onClick ? "button" : undefined}
      onClick={p.onClick}
      title={p.tip}
      className={`relative overflow-hidden rounded-xl border bg-white px-4 py-3.5 text-left sm:py-4 shadow-[0_1px_2px_rgba(17,17,16,0.04)] transition sm:px-5 ${
        p.active ? "border-navy ring-1 ring-navy" : "border-line"
      } ${p.onClick ? "hover:border-navy/40" : ""} ${p.className ?? ""}`}
    >
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
        <span className="truncate">{p.label}</span>
        {/* Good / needs attention / bad, as a dot beside the label; the number stays ink. */}
        {p.value != null && p.tone && <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />}
      </div>
      <div className="mt-2 text-[28px] font-semibold leading-none tracking-tight tabular-nums text-ink max-sm:text-2xl">
        {p.value == null ? "—" : <CountUp value={p.value} format={p.format} />}
      </div>
    </Tag>
  );
}
