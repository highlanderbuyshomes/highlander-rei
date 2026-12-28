"use client";

// Copied from the THC admin's src/app/admin/buyer-header-tools.tsx. Tasks are added and edited on the
// Tasks page; THC's viewer picker is gone (Highlander knows who is signed in).
import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import type { Task } from "@/lib/hub/tasks";
import { ago } from "@/lib/hub/format";
import { loadBuyerHeaderData, setHeaderTaskDone, type BuyerAlert, type BuyerHeaderData } from "./buyer-header-actions";
import { useBoard } from "./board-context";
import { headerIconBtn } from "../../hub-nav";
import { card } from "../../_ui/look";

type Panel = "alerts" | "tasks" | "calendar";
const PANELS: { key: Panel; label: string }[] = [
  { key: "alerts", label: "Notifications" },
  { key: "tasks", label: "Tasks" },
  { key: "calendar", label: "Calendar" },
];
const TZ = "America/Phoenix";
/** YYYY-MM-DD in Phoenix time. */
const dayKey = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: TZ });
const hhmm = (t: number) => new Date(t).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: TZ });

function Icon({ name, className }: { name: Panel; className: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {name === "alerts" && (
        <>
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </>
      )}
      {name === "tasks" && (
        <>
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <path d="m8 12 3 3 5-6" />
        </>
      )}
      {name === "calendar" && (
        <>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M3 10h18M8 3v4M16 3v4" />
        </>
      )}
    </svg>
  );
}

const lastData = new Map<string, BuyerHeaderData>();

/** Pipeline header: Notifications (threads waiting on a reply), Tasks, and a Calendar (GHL appointments + tasks due). */
export function BuyerHeaderTools({ status, actions, allBoards = false }: {
  /** "Synced 2m ago" text on the left. */
  status?: React.ReactNode;
  /** The page's own buttons (open in GHL, refresh), after the divider. */
  actions?: React.ReactNode;
  /** The Dashboard: the bell totals every board's waiting threads (and tasks come from both lists). */
  allBoards?: boolean;
}) {
  const ctx = useBoard();
  const key = allBoards ? null : ctx.key;
  const cacheKey = key ?? "all";
  const [data, setData] = useState<BuyerHeaderData | null>(lastData.get(cacheKey) ?? null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const reload = () =>
    loadBuyerHeaderData(key).then((d) => {
      lastData.set(cacheKey, d);
      setData(d);
    }, () => {});
  useEffect(() => {
    reload();
    const id = setInterval(reload, 90_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload reads only the board key
  }, [cacheKey]);
  useEffect(() => {
    if (!panel) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setPanel(null);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [panel]);
  // The icons draw right away (no jump in the header); their counts and panels arrive with the data.
  const viewerId = data?.viewerId ?? "";
  const today = data?.today ?? "";
  const openTasks = data?.tasks.filter((t) => t.status === "open") ?? [];
  const myOpen = openTasks.filter((t) => t.assigneeIds.includes(viewerId));
  const myOverdue = myOpen.filter((t) => t.due < today).length;
  const todayAppts = data?.appointments.filter((a) => dayKey(a.at) === today).length ?? 0;
  const badges: Record<Panel, number> = { alerts: data?.alerts.length ?? 0, tasks: myOverdue || myOpen.length, calendar: todayAppts + myOpen.filter((t) => t.due === today).length };
  const tone = (k: Panel) => ((k === "alerts" && badges.alerts) || (k === "tasks" && myOverdue) ? "bg-red-500 text-white" : "bg-navy text-white");

  return (
    <>
      <div className="flex items-center justify-end gap-1 text-sm">
      {status}
      <div className="flex items-center gap-0.5">
        {PANELS.map((p) => (
          <button key={p.key} onClick={() => data && setPanel(p.key)} title={p.label} aria-label={p.label} className={headerIconBtn}>
            <Icon name={p.key} className="h-4 w-4" />
            {badges[p.key] > 0 && (
              <span className={`absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-semibold leading-none ring-2 ring-white ${tone(p.key)}`}>
                {badges[p.key]}
              </span>
            )}
          </button>
        ))}
      </div>
      <span className="mx-1 h-5 w-px bg-line max-sm:hidden" />
      {actions}
      </div>
      {panel && data && (
        <div className="fixed inset-0 z-[90] flex justify-end text-ink">
          <button aria-label="Close" onClick={() => setPanel(null)} className="absolute inset-0 bg-ink/20" />
          <aside className="animate-menu-in relative flex h-full w-full max-w-[460px] flex-col border-l border-line bg-canvas shadow-[0_24px_60px_-16px_rgba(17,17,16,0.3)]">
            <div className="flex items-center gap-1 border-b border-line bg-white px-3 pb-2.5 pt-[calc(0.625rem+env(safe-area-inset-top))]">
              {PANELS.map((p) => (
                <button
                  key={p.key}
                  onClick={() => setPanel(p.key)}
                  className={`flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors ${panel === p.key ? "bg-navy/[0.08] text-navy" : "text-muted hover:bg-canvas hover:text-ink"}`}
                >
                  <Icon name={p.key} className="h-4 w-4" />
                  <span className="max-sm:hidden">{p.label}</span>
                  {badges[p.key] > 0 && <span className={`rounded-full px-1.5 text-[11px] font-semibold ${tone(p.key)}`}>{badges[p.key]}</span>}
                </button>
              ))}
              <button onClick={() => setPanel(null)} aria-label="Close" className={`ml-auto ${headerIconBtn}`}>
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-3">
              {panel === "alerts" && <Alerts alerts={data.alerts} now={data.now} />}
              {panel === "tasks" && <Tasks data={data} onChanged={reload} />}
              {panel === "calendar" && <Calendar data={data} onChanged={reload} />}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <section className={`overflow-hidden ${card}`}>{children}</section>;
}

function Alerts({ alerts, now }: { alerts: BuyerAlert[]; now: number }) {
  const telnyx = alerts.filter((a) => a.kind === "call" || a.kind === "text");
  const waiting = alerts.filter((a) => a.kind !== "call" && a.kind !== "text");
  return (
    <>
      {telnyx.length > 0 && <AlertList title="Missed calls & texts" alerts={telnyx} now={now} />}
      <AlertList title="Waiting on a reply" alerts={waiting} now={now} empty={telnyx.length ? "Nothing else waiting" : "All quiet"} />
    </>
  );
}

function AlertList({ title, alerts, now, empty = "All quiet" }: { title: string; alerts: BuyerAlert[]; now: number; empty?: string }) {
  return (
    <Card>
      <div className="flex items-center border-b border-line px-4 py-2.5">
        <h2 className="text-sm font-semibold">{title}</h2>
      </div>
      <ul className="divide-y divide-line">
        {alerts.map((a) => (
          <li key={a.id}>
            <Link href={a.href} className="flex items-start gap-3 px-4 py-2.5 text-sm hover:bg-canvas/70">
              {a.kind === "call" ? (
                <svg viewBox="0 0 24 24" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-label="Missed call">
                  <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
                  <path d="m16 2 6 6M22 2l-6 6" />
                </svg>
              ) : (
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-navy" />
              )}
              <span className="min-w-0 flex-1">
                <span className="flex justify-between gap-2">
                  <span className="truncate font-medium">{a.name}</span>
                  <span className="shrink-0 text-xs text-muted">{ago(a.at, now)}</span>
                </span>
                <span className="block truncate text-xs text-muted">{a.detail}</span>
              </span>
            </Link>
          </li>
        ))}
        {!alerts.length && <li className="px-4 py-5 text-center text-sm text-muted">{empty}</li>}
      </ul>
    </Card>
  );
}

function TaskRow({ t, today, onChanged }: { t: Task; today: string; onChanged: () => void }) {
  const [pending, start] = useTransition();
  const done = t.status === "done";
  const late = !done && t.due < today;
  const dueLabel = t.due === today ? "Today" : new Date(`${t.due}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return (
    <li className={`group flex gap-3 px-4 py-2.5 text-sm ${pending ? "opacity-50" : ""}`}>
      <input
        type="checkbox"
        checked={done}
        onChange={(e) => start(async () => { await setHeaderTaskDone(t.id, e.target.checked); onChanged(); })}
        title={done ? "Reopen" : "Complete"}
        className="check-round -mt-px"
      />
      <div className="min-w-0 flex-1">
        <div className={`flex items-center gap-1.5 ${done ? "text-muted line-through" : "font-medium"}`}>
          {t.priority === "high" && !done && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" title="High priority" />}
          <Link href="/admin/tasks" title="Open in Tasks" className="truncate text-left hover:text-navy hover:underline">
            {t.title}
          </Link>
        </div>
        {(t.leadName || t.notes) && (
          <div className="truncate text-xs text-muted" title={t.notes}>
            {t.leadName && <span className="font-medium text-navy">{t.leadName}</span>}
            {t.leadName && t.notes && " · "}
            {t.notes}
          </div>
        )}
      </div>
      <span className={`shrink-0 text-xs ${done ? "font-medium text-teal-600" : late ? "font-semibold text-red-600" : "font-medium text-amber-600"}`}>{done ? "Done" : dueLabel}</span>
    </li>
  );
}

function Tasks({ data, onChanged }: { data: BuyerHeaderData; onChanged: () => void }) {
  const { viewerId, today } = data;
  const [view, setView] = useState<"mine" | "team" | "done">("mine");
  const shown = (view === "done" ? data.tasks.filter((t) => t.status === "done") : data.tasks.filter((t) => t.status === "open"))
    .filter((t) => view !== "mine" || t.assigneeIds.includes(viewerId))
    .sort((a, b) => (view === "done" ? (b.completedAt ?? 0) - (a.completedAt ?? 0) : a.due.localeCompare(b.due) || (a.priority === "high" ? -1 : 1)));
  return (
    <Card>
      <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        <h2 className="text-sm font-semibold">Tasks</h2>
        <div className="ml-2 flex rounded-lg bg-ink/[0.05] p-0.5 text-xs">
          {(["mine", "team", "done"] as const).map((v) => (
            <button key={v} onClick={() => setView(v)}  className={`rounded-md px-2 py-1 font-medium capitalize disabled:opacity-40 ${view === v ? "bg-white text-ink shadow-sm" : "text-muted hover:text-ink"}`}>
              {v}
            </button>
          ))}
        </div>
        <Link href="/admin/tasks" className="ml-auto inline-flex h-8 items-center rounded-lg border border-line bg-white px-2.5 text-xs font-medium text-ink hover:bg-canvas">
          + Task
        </Link>
      </div>
      <ul className="divide-y divide-line">
        {shown.map((t) => (
          <TaskRow key={t.id} t={t} today={today} onChanged={onChanged} />
        ))}
        {!shown.length && <li className="px-4 py-8 text-center text-sm text-muted">Nothing here</li>}
      </ul>
    </Card>
  );
}

/** Month grid with a dot per day that has tasks or GHL appointments; the picked day's agenda below. */
function Calendar({ data, onChanged }: { data: BuyerHeaderData; onChanged: () => void }) {
  const { today } = data;
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState(today);
  const openTasks = data.tasks.filter((t) => t.status === "open");
  const byDay = useMemo(() => {
    const m = new Map<string, { tasks: Task[]; appts: BuyerHeaderData["appointments"] }>();
    const get = (k: string) => m.get(k) ?? (m.set(k, { tasks: [], appts: [] }), m.get(k)!);
    for (const t of openTasks) get(t.due < today ? today : t.due).tasks.push(t);
    for (const a of data.appointments) get(dayKey(a.at)).appts.push(a);
    return m;
  }, [openTasks, data.appointments, today]);
  const [y, mo] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, mo - 1, 1));
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const lead = first.getUTCDay();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`)];
  const shift = (n: number) => {
    const d = new Date(Date.UTC(y, mo - 1 + n, 1));
    setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  };
  const agenda = byDay.get(day);
  const label = new Date(`${day}T12:00:00`).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });

  return (
    <>
      <Card>
        <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
          <button onClick={() => shift(-1)} aria-label="Previous month" className="rounded p-1 text-muted hover:bg-canvas hover:text-ink">‹</button>
          <h2 className="text-sm font-semibold">{first.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
          <button onClick={() => shift(1)} aria-label="Next month" className="rounded p-1 text-muted hover:bg-canvas hover:text-ink">›</button>
        </div>
        <div className="grid grid-cols-7 gap-1 p-3 text-center text-xs">
          {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
            <div key={i} className="pb-1 font-medium text-muted">{d}</div>
          ))}
          {cells.map((k, i) => {
            if (!k) return <div key={`e${i}`} />;
            const e = byDay.get(k);
            const n = (e?.tasks.length ?? 0) + (e?.appts.length ?? 0);
            const sel = k === day;
            return (
              <button
                key={k}
                onClick={() => setDay(k)}
                className={`flex aspect-square flex-col items-center justify-center rounded-lg text-sm transition ${sel ? "bg-navy text-white" : k === today ? "font-semibold text-navy ring-1 ring-navy/40" : k < today ? "text-muted hover:bg-canvas" : "hover:bg-canvas"}`}
              >
                {Number(k.slice(8))}
                <span className="mt-0.5 flex h-1.5 gap-0.5">
                  {e?.appts.length ? <span className={`h-1.5 w-1.5 rounded-full ${sel ? "bg-white" : "bg-navy"}`} /> : null}
                  {e?.tasks.length ? <span className="h-1.5 w-1.5 rounded-full bg-brand" /> : null}
                </span>
                <span className="sr-only">{n} items</span>
              </button>
            );
          })}
        </div>
        <div className="flex gap-3 border-t border-line px-4 py-2 text-[11px] text-muted">
          <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-navy" />Appointment</span>
          <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-brand" />Task due</span>
        </div>
      </Card>
      <Card>
        <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
          <h2 className="text-sm font-semibold">{label}</h2>
          <Link href="/admin/tasks" className="ml-auto inline-flex h-8 items-center rounded-lg border border-line bg-white px-2.5 text-xs font-medium text-ink hover:bg-canvas">
            + Task
          </Link>
        </div>
        <ul className="divide-y divide-line">
          {agenda?.appts.map((a) => (
            <li key={a.id} className="flex items-start gap-3 px-4 py-2.5 text-sm">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-navy" />
              <span className="min-w-0 flex-1">
                {a.href ? (
                  <a href={a.href} target="_blank" rel="noreferrer" className="block truncate font-medium hover:text-navy hover:underline">{a.title}</a>
                ) : (
                  <span className="block truncate font-medium">{a.title}</span>
                )}
                <span className="block text-xs text-muted">{a.who}</span>
              </span>
              <span className="shrink-0 text-xs text-muted">{hhmm(a.at)}</span>
            </li>
          ))}
          {agenda?.tasks.map((t) => (
            <TaskRow key={t.id} t={t} today={today} onChanged={onChanged} />
          ))}
          {!agenda?.appts.length && !agenda?.tasks.length && <li className="px-4 py-6 text-center text-sm text-muted">Nothing scheduled</li>}
        </ul>
      </Card>
    </>
  );
}
