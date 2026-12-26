"use client";

import { useBoard } from "./board-context";
import { useEffect, useMemo, useState, useTransition } from "react";
import { BuyerHeaderTools } from "./buyer-header-tools";
import { useRouter } from "next/navigation";
import { ago, initials, phone } from "@/lib/hub/format";
import { placeInPipeline, refreshBuyers, renameBuyer, sendGhlReply, setBuyerRead, setBuyerStar, setBuyerTag, setOpportunityStatus, syncGhlThread } from "./actions";
import type { OppStatus } from "@/lib/hub/ghl-buyers";
import { TagEditor } from "./contact-bits";
import { BuyBoxEditor, BuyerDialer, BuyerTypeBanner, ContactEditor, NotesLog } from "./buyer-dialer";
import { buyerTypes } from "./dialer-shared";
import { inboxBuyer, saveBuyerEmail } from "./dialer-actions";
import { GhlMark } from "./ghl-mark";
import type { DirectoryBuyer } from "@/lib/hub/buyer-directory";
import { Bubbles, Composer, useOutbox } from "./chat";
import type { BuyerRow } from "@/lib/hub/dispo-inbox";
import type { Stage } from "@/lib/hub/ghl-pipeline";
import { GhlNotice, type GhlStatus } from "./ghl-notice";
import { PageHeader, headerIconBtn } from "../../hub-nav";
import { tagName } from "./tag-search";
import type { BuyBox } from "@/lib/hub/ghl-pipeline";
import { useLockedScreen } from "./use-locked-screen";
import { ActionsMenu, BuyerFilterBar, fits, NO_FILTERS, type Filters, type Option } from "./buyer-list-view";

export type { BuyerRow };

/** Every thread opens its GHL contact. */
const crmHref = (r: BuyerRow) => r.url;
const phoneKey = (p: string | null | undefined) => (p ?? "").replace(/\D/g, "").slice(-10);
const POSITIVE_KEY = "inbox-positive-only";

type Tab = "all" | "unread" | "sent";


function Icon({ d, className = "h-5 w-5" }: { d: React.ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {d}
    </svg>
  );
}
const I = {
  unread: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </>
  ),
  all: (
    <>
      <path d="M22 12h-6l-2 3h-4l-2-3H2" />
      <path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1z" />
    </>
  ),
  recent: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z" />,
  filter: <path d="M3 5h18M6 12h12M10 19h4" />,
  sort: <path d="M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3" />,
  back: <path d="m15 18-6-6 6-6" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 16v-4M12 8h.01" />
    </>
  ),
  open: (
    <>
      <path d="M14 4h6v6M20 4l-9 9" />
      <path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
    </>
  ),
  x: <path d="M18 6 6 18M6 6l12 12" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  chevron: <path d="m9 6 6 6-6 6" />,
  up: <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />,
  chat: (
    <>
      <path d="M12 21a9 9 0 1 0-7.8-4.5L3 21l4.6-1.2A9 9 0 0 0 12 21Z" />
      <path d="M8.5 12h.01M12 12h.01M15.5 12h.01" />
    </>
  ),
  call: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />,
  pin: (
    <>
      <path d="M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </>
  ),
};

function Avatar({ name, size = "h-10 w-10 text-sm" }: { name: string; size?: string }) {
  return <div className={`grid shrink-0 place-items-center rounded-full bg-navy/10 font-semibold text-navy ${size}`}>{initials(name) || "?"}</div>;
}

/** The keyword in bold, centered in view when the message is long. */
function Highlight({ text, kw }: { text: string; kw: string }) {
  const i = kw ? text.toLowerCase().indexOf(kw) : -1;
  if (i < 0) return <>{text}</>;
  const from = Math.max(0, i - 24);
  return (
    <>
      {from > 0 && "…"}
      {text.slice(from, i)}
      <mark className="rounded bg-gold/30 px-0.5 font-semibold text-ink">{text.slice(i, i + kw.length)}</mark>
      {text.slice(i + kw.length)}
    </>
  );
}

const timeLabel = (t: number, now: number) => {
  const d = new Date(t);
  const today = new Date(now);
  if (d.toDateString() === today.toDateString()) return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
};
export function BuyersView({
  rows,
  now,
  syncedAt,
  syncOk,
  initialOpen,
  status,
  ghlError,
  stages,
  stageByPhone,
  boxes,
}: {
  rows: BuyerRow[];
  now: number;
  today: string;
  syncedAt: number;
  syncOk: boolean;
  initialOpen: string | null;
  /** GHL connected and the board's pipeline found; otherwise an empty state stands in for the inbox. */
  status: GhlStatus;
  /** The last inbox sync failed. */
  ghlError?: string | null;
  stages: Stage[];
  stageByPhone: Record<string, string>;
  boxes: (BuyBox & { phone: string | null; email: string | null })[];
}) {
  const board = useBoard();
  const router = useRouter();
  useLockedScreen();
  const [refreshing, startRefresh] = useTransition();
  // Pull fresh replies every 90s; the server syncs GHL texts in the background when stale.
  useEffect(() => {
    const id = setInterval(() => router.refresh(), 90_000);
    return () => clearInterval(id);
  }, [router]);

  const [tab, setTab] = useState<Tab>("all");
  // Positive-only is the default view; remembered per browser.
  const [positiveOnly, setPositiveOnly] = useState(() => {
    try {
      return typeof window === "undefined" || localStorage.getItem(POSITIVE_KEY) !== "0";
    } catch {
      return true;
    }
  });
  const togglePositive = () =>
    setPositiveOnly((v) => {
      try {
        localStorage.setItem(POSITIVE_KEY, v ? "0" : "1");
      } catch {}
      return !v;
    });
  // Shared Buyers toolbar: area, buy box, VIP, search (name, phone, email, tag, market).
  const [state, setState] = useState("");
  const [area, setArea] = useState<string[]>([]);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [q, setQ] = useState("");
  const [msgQ, setMsgQ] = useState("");
  const [oldestFirst, setOldestFirst] = useState(false);
  const [openId, setOpenId] = useState<string | null>(initialOpen);
  // Details sit beside the thread on desktop; below that they're an overlay, so start closed.
  const [details, setDetails] = useState(() => typeof window === "undefined" || window.matchMedia("(min-width: 1024px)").matches);
  // Optimistic read/star so the list reacts before the server round-trip.
  const [local, setLocal] = useState<Record<string, { unread?: number; starred?: boolean; tags?: string[] }>>({});
  const [, startMark] = useTransition();

  // Star = VIP: a buyer tagged "vip" in GHL shows starred too.
  const view = useMemo(
    () =>
      rows.map((r) => {
        const m = { ...r, ...local[r.id] };
        return { ...m, starred: local[r.id]?.starred ?? (r.starred || r.tags.includes("vip")) };
      }),
    [rows, local],
  );
  const label = (r: BuyerRow) => r.label ?? r.auto;

  // Each conversation's buy box (directory, by phone then email) and where they buy (directory + market tags).
  const boxOf = useMemo(() => {
    const byPhone = new Map(boxes.filter((b) => phoneKey(b.phone)).map((b) => [phoneKey(b.phone), b]));
    const byEmail = new Map(boxes.filter((b) => b.email).map((b) => [b.email!.toLowerCase(), b]));
    return (r: BuyerRow) => byPhone.get(phoneKey(r.phone)) ?? byEmail.get((r.email ?? "").toLowerCase()) ?? null;
  }, [boxes]);
  const where = useMemo(() => {
    const title = (t: string) => t.replace(/\b\w/g, (c) => c.toUpperCase());
    const uniq = (a: string[]) => [...new Set(a)];
    return new Map(
      rows.map((r) => {
        const b = boxOf(r);
        const marks = [...r.areas, ...r.tags];
        return [
          r.id,
          {
            states: uniq([...(b?.states ?? []), ...marks.filter((t) => /^[a-z]{2}$/.test(t)).map((t) => t.toUpperCase())]),
            counties: uniq([...(b?.counties ?? []), ...marks.filter((t) => t.endsWith(" county")).map((t) => title(t.slice(0, -7)))]),
            cities: uniq([...(b?.cities ?? []), ...r.areas.filter((t) => !/^[a-z]{2}$/.test(t) && !t.endsWith(" county")).map(title)]),
          },
        ];
      }),
    );
  }, [rows, boxOf]);
  const EMPTY_BOX = { minBeds: null, minBaths: null, minSqft: null, maxSqft: null, minYear: null, funding: null, closeTime: null };
  const inArea = (r: BuyerRow) => {
    const w = where.get(r.id);
    return (
      (!state || !!w?.states.includes(state)) &&
      (!area.length ||
        area.some((a) => {
          const [kind, name] = a.split(/:(.*)/);
          return !!(kind === "county" ? w?.counties : w?.cities)?.includes(name);
        }))
    );
  };
  const boxFits = (r: BuyerRow, f: Filters) => fits(boxOf(r) ?? EMPTY_BOX, f);
  const needle = q.trim().toLowerCase();
  const digits = needle.replace(/\D/g, "");
  const matches = (r: BuyerRow) =>
    !needle ||
    [r.name, r.email, ...r.tags, ...r.areas].some((x) => x?.toLowerCase().includes(needle)) ||
    (digits.length >= 3 && (r.phone ?? "").replace(/\D/g, "").includes(digits));
  // Positive on: only positive conversations. Off: every conversation.
  const base = view.filter((r) => !positiveOnly || label(r) === "positive");
  const filtered = base.filter((r) => inArea(r) && boxFits(r, filters) && matches(r));
  const states = useMemo(() => {
    const c = new Map<string, number>();
    for (const r of rows) for (const s of where.get(r.id)?.states ?? []) c.set(s, (c.get(s) ?? 0) + 1);
    return [...c].sort((a, b) => b[1] - a[1]).map(([s, count]): Option => ({ value: s, label: s, count }));
  }, [rows, where]);
  const areas = useMemo(() => {
    const c = new Map<string, number>();
    for (const r of rows) {
      const w = where.get(r.id)!;
      if (state && !w.states.includes(state)) continue;
      for (const x of w.counties) c.set(`county:${x}`, (c.get(`county:${x}`) ?? 0) + 1);
      for (const x of w.cities) c.set(`city:${x}`, (c.get(`city:${x}`) ?? 0) + 1);
    }
    return [...c]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([k, count]): Option => {
        const [kind, name] = k.split(/:(.*)/);
        return kind === "county" ? { value: k, label: `${name} County`, count, group: "County" } : { value: k, label: name, count, group: "City" };
      });
  }, [rows, where, state]);
  const filterCount = [filters.beds, filters.baths, filters.sqft, filters.year].filter(Boolean).length + filters.funding.length + (filters.within !== null ? 1 : 0);
  const inTab = (r: BuyerRow, t: Tab) =>
    // Sent: we texted last and they haven't answered.
    t === "unread" ? r.unread > 0 : t === "sent" ? !!r.messages.at(-1)?.out : true;
  const kw = msgQ.trim().toLowerCase();
  /** The newest message containing the keyword (or the name matching), for the search box on the left. */
  const hit = (r: BuyerRow) => {
    if (!kw) return null;
    for (let i = r.messages.length - 1; i >= 0; i--) if (r.messages[i].body?.toLowerCase().includes(kw)) return r.messages[i];
    return r.name.toLowerCase().includes(kw) ? r.messages[r.messages.length - 1] : undefined;
  };
  const list = filtered
    .filter((r) => (kw ? hit(r) !== undefined : inTab(r, tab) || r.id === openId))
    .sort((a, b) => (oldestFirst ? a.lastAt - b.lastAt : b.lastAt - a.lastAt));
  const unreadTotal = filtered.filter((r) => r.unread > 0).length;

  const knownTags = useMemo(() => [...new Set(rows.flatMap((r) => r.tags))].sort(), [rows]);
  // Clicking a tag on a buyer searches for it.
  const addTag = (t: string) => setQ(t);

  const open = view.find((r) => r.id === openId) ?? null;

  function select(r: BuyerRow) {
    setOpenId(r.id);
    if (r.unread) {
      setLocal((l) => ({ ...l, [r.id]: { ...l[r.id], unread: 0 } }));
      startMark(() => setBuyerRead(r.id, r.at));
    }
  }
  function star(r: BuyerRow) {
    const on = !r.starred;
    setLocal((l) => ({ ...l, [r.id]: { ...l[r.id], starred: on, ...(r.source === "ghl" ? { tags: on ? [...new Set([...r.tags, "vip"])] : r.tags.filter((t) => t !== "vip") } : {}) } }));
    startMark(async () => {
      const res = await setBuyerStar(r.id, on, board.key);
      if (res.tags && res.ghl) setLocal((l) => ({ ...l, [r.id]: { ...l[r.id], tags: res.tags } }));
    });
  }

  const TABS: { key: Tab; text: string; icon: React.ReactNode }[] = [
    { key: "all", text: "All", icon: I.all },
    { key: "unread", text: "Unread", icon: I.unread },
    { key: "sent", text: "Sent", icon: <path d="M21 3 10 14M21 3l-7 18-4-7-7-4 18-7Z" /> },
  ];

  return (
    <div className="fixed inset-x-0 top-0 flex h-[var(--app-h,100dvh)] flex-col overflow-hidden bg-canvas pt-[env(safe-area-inset-top)] lg:left-[var(--rail-w)]">
      <PageHeader active="inbox" className={openId ? "max-md:hidden" : undefined} tools={
            <BuyerHeaderTools
              status={
                <span
              className={`hidden sm:inline ${syncOk ? "text-muted" : "text-amber-600"}`}
              title={syncOk ? new Date(syncedAt).toLocaleString() : "GHL sync failed — retrying automatically"}
            >
              {syncedAt ? `${syncOk ? "Synced" : "Sync paused"} ${ago(syncedAt, now)}` : "Syncing…"}
            </span>
              }
              actions={
                <>
            <button
              onClick={() => startRefresh(async () => void (await refreshBuyers()))}
              disabled={refreshing}
              title="Refresh"
              aria-label="Refresh"
              className={headerIconBtn}
            >
              <svg viewBox="0 0 24 24" className={`h-[18px] w-[18px] ${refreshing ? "animate-spin" : ""}`} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <path d="M21 3v6h-6" />
              </svg>
            </button>
                </>
              }
            />
      } />
      {ghlError && <div className="shrink-0 bg-amber-50 px-4 py-1.5 text-xs text-amber-800 sm:px-6">GHL inbox sync: {ghlError}</div>}

      {(!status.connected || status.error) && !rows.length ? (
        <GhlNotice status={status} />
      ) : (
      <>
      {/* Same toolbar as List View and Pipeline. */}
      <div className={`shrink-0 px-4 pb-1 pt-4 sm:px-6 md:pb-0 ${open ? "max-md:hidden" : ""}`}>
        <BuyerFilterBar
          view="inbox"
          states={states}
          state={state}
          onState={(v) => {
            setState(v);
            setArea([]);
          }}
          areas={areas}
          area={area}
          onArea={setArea}
          filters={filters}
          onFilters={setFilters}
          filterCount={filterCount}
          preview={(f) => base.filter((r) => inArea(r) && boxFits(r, f) && matches(r)).length}
          q={q}
          onQ={setQ}
          right={
            <>
              <ActionsMenu
                picked={open ? [{ id: open.id, phone: open.phone, email: open.email }] : []}
                crmUrl={(id) => rows.find((r) => r.id === id)?.url ?? null}
                empty="Open a conversation first"
              />
            </>
          }
        />
      </div>
      <main className="flex min-h-0 flex-1 gap-3 p-0 md:p-3 md:px-6">
        {/* Conversation list */}
        <section
          className={`flex min-h-0 w-full flex-col border-line bg-white md:w-[300px] md:shrink-0 lg:w-[320px] md:rounded-xl md:border md:shadow-sm ${open ? "max-md:hidden" : ""}`}
        >
          <div className="flex items-center gap-1 px-4 pt-3">
            <h1 className="flex-1 text-[28px] font-bold leading-tight tracking-tight md:text-lg md:font-semibold">Inbox</h1>
            <Chip on={positiveOnly} onClick={togglePositive} dot="bg-teal-500">
              Positive
            </Chip>
            <button
              onClick={() => setOldestFirst((x) => !x)}
              title={oldestFirst ? "Oldest first" : "Newest first"}
              aria-label="Sort"
              className={`rounded-md p-1.5 hover:bg-canvas ${oldestFirst ? "text-navy" : "text-muted"}`}
            >
              <Icon d={I.sort} />
            </button>
          </div>

          <div className="px-3 pt-2">
            <label className="flex h-9 items-center gap-2 rounded-lg bg-canvas px-2.5 text-sm ring-1 ring-line focus-within:bg-white focus-within:ring-navy/40">
              <Icon d={I.search} className="h-4 w-4 shrink-0 text-muted" />
              <input
                value={msgQ}
                onChange={(e) => setMsgQ(e.target.value)}
                placeholder="Search messages"
                className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted"
              />
              {msgQ && (
                <button onClick={() => setMsgQ("")} aria-label="Clear search" className="text-muted hover:text-ink">
                  <Icon d={I.x} className="h-4 w-4" />
                </button>
              )}
            </label>
          </div>

          <div className={`grid grid-cols-3 border-b border-line px-2 pt-2 ${kw ? "opacity-40" : ""}`}>
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`-mb-px flex flex-col items-center gap-0.5 border-b-2 pb-2 pt-1 text-xs ${
                  tab === t.key ? "border-navy font-medium text-navy" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                <span className="relative">
                  <Icon d={t.icon} />
                  {t.key === "unread" && unreadTotal > 0 && (
                    <span className="absolute -right-3 -top-2 min-w-5 rounded-full bg-navy px-1 text-center text-[10px] font-semibold leading-4 text-white">
                      {unreadTotal}
                    </span>
                  )}
                </span>
                {t.text}
              </button>
            ))}
          </div>


          <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto overflow-x-hidden overscroll-contain px-2 py-2 pb-[max(0.5rem,var(--sab))]">
            {list.map((r) => {
              const shown = hit(r) || r.messages[r.messages.length - 1];
              const on = r.id === openId;
              return (
                <li key={r.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => select(r)}
                    onKeyDown={(e) => e.key === "Enter" && select(r)}
                    className={`group cursor-pointer rounded-lg border px-3 py-2.5 transition-colors ${
                      on ? "border-navy/30 bg-navy/[0.04]" : "border-transparent hover:bg-canvas"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="relative shrink-0">
                        <Avatar name={r.name} size="h-9 w-9 text-xs" />
                        <span className="absolute -bottom-1 -right-1 grid h-[18px] w-[18px] place-items-center rounded-full bg-white text-navy ring-1 ring-line" title="Text">
                          <Icon d={I.chat} className="h-3 w-3" />
                        </span>
                      </div>
                      <span className={`min-w-0 flex-1 truncate text-[15px] ${r.unread ? "font-semibold text-ink" : "font-medium"}`}>{r.name}</span>
                      <span className="shrink-0 text-xs text-muted">{timeLabel(r.lastAt, now)}</span>
                      {r.unread > 0 ? (
                        <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded bg-navy px-1 text-[11px] font-semibold text-white" title={`${r.unread} unread`}>
                          {r.unread}
                        </span>
                      ) : (
                        <span className="w-5 shrink-0" />
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-2 pl-[46px]">
                      <span className={`min-w-0 flex-1 truncate text-sm ${r.unread ? "text-ink" : "text-muted"}`}>
                        {shown?.out && "You: "}
                        {shown ? <Highlight text={shown.body || "Picture"} kw={kw} /> : null}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
            {!list.length && (
              <li className="px-4 py-12 text-center text-sm text-muted">
                {kw ? "No messages match" : tab === "unread" ? "All caught up" : tab === "sent" ? "Nothing waiting on a reply" : "No conversations"}
              </li>
            )}
          </ul>
        </section>

        {/* Thread */}
        {open ? (
          <Thread
            key={open.id}
            r={open}
            now={now}
            details={details}
            onBack={() => setOpenId(null)}
            onDetails={() => setDetails((d) => !d)}
          />
        ) : (
          <section className="hidden min-h-0 flex-1 place-items-center rounded-xl border border-line bg-white text-sm text-muted shadow-sm md:grid">
            <div className="text-center">
              <Icon d={I.all} className="mx-auto mb-2 h-8 w-8 text-line" />
              Pick a conversation
            </div>
          </section>
        )}

        {/* Contact details */}
        {open && details && (
          <>
            <div className="fixed inset-0 z-[80] bg-ink/20 lg:hidden" onClick={() => setDetails(false)} />
            <Details
              key={open.id}
              r={open}
              onTag={addTag}
              picked={needle ? [needle] : []}
              known={knownTags}
              onClose={() => setDetails(false)}
              onStar={() => star(open)}
              stages={stages}
              stageId={
                (open.source === "ghl" && stageByPhone[`c:${open.id.slice(4)}`]) ||
                stageByPhone[`p:${phoneKey(open.phone)}`] ||
                (open.email && stageByPhone[`e:${open.email.toLowerCase()}`]) ||
                ""
              }
            />
          </>
        )}
      </main>
      </>
      )}
    </div>
  );
}

function Thread({
  r,
  now,
  details,
  onBack,
  onDetails,
}: {
  r: BuyerRow;
  now: number;
  details: boolean;
  onBack: () => void;
  onDetails: () => void;
}) {
  const ghl = r.source === "ghl";
  // Where "New" goes: frozen at open so it doesn't jump away once marked read.
  const [readAt] = useState(r.unread ? r.readAt : Infinity);
  const [syncError, setSyncError] = useState<string | null>(null);
  const { messages, send, retry } = useOutbox(r.messages, (body) => sendGhlReply(r.id, body));
  const firstNew = r.messages.findIndex((m) => !m.out && m.at > readAt);

  // GHL threads: pull this conversation straight from GHL on open, then every 20s while it's on
  // screen, so replies and delivery receipts land without waiting for the whole-inbox sync.
  useEffect(() => {
    if (!ghl) return;
    let live = true;
    const pull = () =>
      document.visibilityState === "visible" &&
      syncGhlThread(r.id).then((res) => {
        if (live) setSyncError(res.error ?? null);
      });
    pull();
    const id = setInterval(pull, 20_000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [ghl, r.id]);

  const action = "grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-canvas hover:text-navy";

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white md:rounded-xl md:border md:border-line md:shadow-[0_1px_3px_rgba(16,24,40,0.08)]">
      {/* Who you're texting, with quick actions */}
      <div className="flex shrink-0 items-center gap-3 border-b border-line bg-white px-3 py-2.5 md:px-5 md:py-3">
        <button onClick={onBack} aria-label="Back" className="-ml-1 text-navy md:hidden">
          <Icon d={I.back} className="h-7 w-7" />
        </button>
        <button onClick={onDetails} title="Contact details" className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-navy/10 text-sm font-semibold text-navy">{initials(r.name) || "?"}</span>
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-semibold leading-tight">{r.name}</span>
            <span className="block truncate text-xs tabular-nums text-muted">{[r.phone && phone(r.phone), "GHL"].filter(Boolean).join(" · ")}</span>
          </span>
        </button>
        <div className="flex shrink-0 items-center gap-0.5">
          {r.phone && (
            <a href={`tel:${r.phone}`} title="Call" aria-label="Call" className={action}>
              <Icon d={I.call} className="h-[18px] w-[18px]" />
            </a>
          )}
          <a href={crmHref(r)} target="_blank" rel="noreferrer" title="Open in GHL" aria-label="Open in GHL" className={`${action} max-sm:hidden`}>
            <GhlMark className="h-[18px] w-[18px]" />
          </a>
          <button onClick={onDetails} title="Contact details" aria-label="Contact details" className={`${action} ${details ? "md:bg-navy/[0.07] md:!text-navy" : ""}`}>
            <Icon d={I.info} className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>

      <Bubbles messages={messages} now={now} firstNew={firstNew} receipts={ghl} onRetry={retry} name={r.name} />

      <div className="shrink-0 border-t border-line bg-white px-3 pb-[max(0.625rem,var(--sab))] pt-2.5 md:px-4 md:pb-3 md:pt-3">
        {syncError && <div className="mb-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-xs text-amber-800">{syncError}</div>}
        {r.dnd && <div className="mb-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-xs text-amber-800">Do not disturb is on in GHL. Texts may not send.</div>}
        <Composer onSend={send} />
      </div>
    </section>
  );
}

/** A buyer record made from an inbox thread, for buyers not in the directory yet. */
function threadBuyer(r: BuyerRow, name: string): DirectoryBuyer {
  const cid = r.source === "ghl" ? r.id.slice(4) : null;
  return {
    id: cid ? `g:${cid}` : r.id, contactId: cid, name, company: null, contact: name, vip: r.starred, phone: r.phone, email: r.email,
    states: [], counties: [], cities: [], tags: r.tags, funding: null, closeTime: null, titleCompany: null, minBeds: null, minBaths: null, minSqft: null,
    maxSqft: null, minYear: null, notes: "", deals: [], dealsLastYear: null, proofOfFunds: null, strategies: [], propertyTypes: [],
    priceRanges: [], createdAt: r.messages[0]?.at ?? r.at,
  } as DirectoryBuyer;
}

/** The card's GHL opportunity status buttons, in GHL's order. */
const OPP_STATUSES: { id: OppStatus; label: string; on: string }[] = [
  { id: "open", label: "Open", on: "bg-navy/[0.08] text-navy ring-navy/30" },
  { id: "won", label: "Won", on: "bg-teal-50 text-teal-700 ring-teal-300" },
  { id: "lost", label: "Lost", on: "bg-red-50 text-red-700 ring-red-200" },
  { id: "abandoned", label: "Abandoned", on: "bg-canvas text-muted ring-line" },
];

export function Details({
  r,
  onTag,
  picked,
  known,
  onClose,
  onStar,
  stages,
  stageId,
  opp,
  hideTags,
}: {
  r: BuyerRow;
  onTag: (t: string) => void;
  picked: string[];
  /** Tags already in use across the inbox, for suggestions. */
  known: string[];
  onClose: () => void;
  onStar: () => void;
  stages: Stage[];
  stageId: string;
  /** The card's GHL opportunity: shows Open / Won / Lost / Abandoned. */
  opp?: { id: string; status: OppStatus };
  /** Tags are shown elsewhere (the lead window's left panel). */
  hideTags?: boolean;
}) {
  const board = useBoard();
  const [status, setStatus] = useState<OppStatus | null>(opp?.status ?? null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [savingStatus, startStatus] = useTransition();
  const pickStatus = (next: OppStatus) => {
    if (!opp || next === status) return;
    const prev = status;
    setStatus(next);
    setStatusError(null);
    startStatus(async () => {
      const res = await setOpportunityStatus(opp.id, next, board.key);
      if (res.error) {
        setStatus(prev);
        setStatusError(res.error);
      }
    });
  };
  const ghl = r.source === "ghl";
  const [stage, setStage] = useState(stageId);
  const [stageError, setStageError] = useState<string | null>(null);
  const [placing, startPlace] = useTransition();
  const [name, setName] = useState(r.name);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(r.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const unnamed = !name || /^unknown$/i.test(name.trim());
  const [tab, setTab] = useState<"overview" | "box" | "contact">("overview");
  const [calling, setCalling] = useState(false);
  // Their full buyer record (buy box, company, notes); a stand-in from the thread until it loads, or if they have none.
  const [buyer, setBuyer] = useState<DirectoryBuyer | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [contactId, setContactId] = useState<string | null>(ghl ? r.id.slice(4) : null);
  useEffect(() => {
    let live = true;
    inboxBuyer(r.id, r.phone, r.email, board.key).then(
      (b) => {
        if (!live) return;
        setBuyer(b);
        if (b?.contactId) setContactId(b.contactId);
        setLoaded(true);
      },
      () => live && setLoaded(true),
    );
    return () => {
      live = false;
    };
  }, [r.id, r.phone, r.email, board.key]);
  const typed: DirectoryBuyer = buyer ?? threadBuyer(r, name);
  const b = loaded ? typed : null;
  const [email, setEmail] = useState(r.email ?? "");
  const [mailEdit, setMailEdit] = useState<string | null>(null);
  const [mailError, setMailError] = useState<string | null>(null);
  const [mailSaving, setMailSaving] = useState(false);
  const saveMail = async () => {
    const next = (mailEdit ?? "").trim();
    setMailEdit(null);
    if (next === email) return;
    const prev = email;
    setEmail(next);
    setMailError(null);
    setMailSaving(true);
    const res = await saveBuyerEmail(typed.id, contactId, next, board.key);
    setMailSaving(false);
    if (res.error) {
      setEmail(prev);
      return setMailError(res.error);
    }
    if (res.contactId) setContactId(res.contactId);
    if (buyer) setBuyer({ ...buyer, email: next || null });
  };
  const saved = (nb: DirectoryBuyer, cid: string) => {
    setBuyer(nb);
    setEmail(nb.email ?? "");
    if (cid) setContactId(cid);
  };

  function place(id: string) {
    if (id === stage) return;
    const prev = stage;
    setStage(id);
    setStageError(null);
    startPlace(async () => {
      const res = await placeInPipeline(r.id, id, board.key);
      if (res.error) {
        setStage(prev);
        setStageError(res.error);
      }
    });
  }
  function saveName() {
    const next = draft.trim();
    if (!next || next === name) return setEditing(false);
    const prev = name;
    setName(next);
    setEditing(false);
    setNameError(null);
    startSave(async () => {
      const res = await renameBuyer(r.id, next, board.key);
      if (res.error) {
        setName(prev);
        setNameError(res.error);
      }
    });
  }

  const first = r.messages[0]?.at;
  const canPlace = !!r.phone || ghl;
  const quick = "flex items-center justify-center gap-1.5 rounded-lg border border-line bg-white py-2 text-xs font-semibold text-navy transition-colors hover:border-navy/40 hover:bg-canvas";
  const row = (label: string, value: React.ReactNode) => (
    <div className="flex items-center gap-3 py-2.5">
      <div className="w-20 shrink-0 text-xs font-semibold text-ink">{label}</div>
      <div className="min-w-0 flex-1 text-[13px] text-ink/80 [overflow-wrap:anywhere]">{value || <span className="text-muted">—</span>}</div>
    </div>
  );

  const card = "rounded-xl border border-line bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.08)]";
  const tabBtn = "-mb-px border-b-2 border-transparent px-1 pb-2.5 text-sm font-semibold text-muted transition-colors hover:text-ink aria-selected:border-navy aria-selected:text-navy";

  return (
    <aside className="flex min-h-0 w-full flex-col overflow-hidden border-line bg-canvas max-lg:fixed max-lg:right-0 max-lg:top-0 max-lg:h-[var(--app-h,100dvh)] max-lg:z-[90] max-lg:w-[min(360px,100vw)] max-lg:shadow-[0_24px_60px_-16px_rgba(17,17,16,0.3)] sm:rounded-xl sm:border sm:shadow-[0_1px_3px_rgba(16,24,40,0.08)] lg:w-[320px] lg:shrink-0">
      {/* Who: name, how they feel, quick actions */}
      <div className="shrink-0 border-b border-line bg-white px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex items-start gap-3">
          <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-navy/10 text-base font-semibold text-navy">{unnamed ? "?" : initials(name)}</div>
          <div className="min-w-0 flex-1 pt-0.5">
            {editing ? (
              <input
                autoFocus
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={saveName}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                  if (e.key === "Escape") {
                    setDraft(name);
                    setEditing(false);
                  }
                }}
                placeholder="Full name"
                className="w-full rounded-lg border border-navy/40 bg-white px-2 py-1 text-base font-semibold outline-none ring-2 ring-navy/15"
              />
            ) : (
              <button
                onClick={() => {
                  setDraft(unnamed ? "" : name);
                  setEditing(true);
                }}
                title="Edit name"
                className={`group flex max-w-full items-center gap-1.5 text-left text-[17px] font-semibold leading-snug ${saving ? "opacity-60" : ""}`}
              >
                <span className={`line-clamp-2 break-words ${unnamed ? "text-muted" : ""}`}>{unnamed ? "Add a name" : name}</span>
                <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0 text-muted opacity-0 group-hover:opacity-100" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15.5 4.5 19.5 8.5 9 19H5v-4Z" />
                </svg>
              </button>
            )}
            {buyer?.company && buyer.company !== name && <div className="mt-0.5 truncate text-xs text-muted">{buyer.company}</div>}
          </div>
          <a href={crmHref(r)} target="_blank" rel="noreferrer" title="Open in GHL" aria-label="Open in GHL" className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-canvas">
            <GhlMark />
          </a>
          <button onClick={onClose} aria-label="Close" title="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-canvas text-ink/60 transition-colors hover:bg-line hover:text-ink">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" aria-hidden>
              <path d="M7 7l10 10M17 7 7 17" />
            </svg>
          </button>
        </div>
        {nameError && <div className="mt-2 text-xs text-[#9B3B33]">{nameError}</div>}

        <div className="mt-3 flex gap-2">
          {r.phone ? (
            <a href={`tel:${r.phone}`} onClick={() => setCalling(true)} title="Call" aria-label="Call" className={`${quick} flex-1`}>
              <Icon d={I.call} className="h-4 w-4" />
            </a>
          ) : (
            <span title="No phone number" className={`${quick} flex-1 opacity-40`}>
              <Icon d={I.call} className="h-4 w-4" />
            </span>
          )}
          <button
            onClick={onStar}
            title={r.starred ? "VIP — click to remove the vip tag in GHL" : "Mark VIP (adds the vip tag in GHL)"}
            aria-label={r.starred ? "Remove VIP" : "Mark VIP"}
            aria-pressed={r.starred}
            className={`${quick} flex-1 ${r.starred ? "!border-gold/50 !text-gold" : ""}`}
          >
            <Icon d={I.star} className={`h-4 w-4 ${r.starred ? "fill-current" : ""}`} />
          </button>
        </div>
      </div>

      <div role="tablist" className="flex shrink-0 gap-5 border-b border-line bg-white px-4 pt-2.5">
        {(board.buyerExtras ? (["overview", "box", "contact"] as const) : (["overview", "contact"] as const)).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={tabBtn}>
            {t === "overview" ? "Overview" : t === "box" ? "Buy Box" : "Contact"}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden overscroll-contain p-3 pb-[max(1rem,var(--sab))]">
        {tab === "box" ? (
          b ? <BuyBoxEditor key={b.id} b={b} contactId={contactId} onSaved={saved} /> : <p className="p-2 text-sm text-muted">Loading buy box…</p>
        ) : tab === "contact" ? (
          b ? <ContactEditor key={b.id} b={b} contactId={contactId} onSaved={saved} /> : <p className="p-2 text-sm text-muted">Loading contact…</p>
        ) : (
          <>
        {board.buyerExtras && <BuyerTypeBanner b={typed} types={buyerTypes(typed)} contactId={contactId} onSaved={saved} />}

        {/* The board's GHL pipeline */}
        {stages.length > 0 && (
          <section className={card}>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-medium text-muted">GHL pipeline</span>
              {placing ? (
                <span className="text-[11px] text-muted">Saving…</span>
              ) : stage ? (
                <span className="rounded-full bg-navy/[0.08] px-2 py-0.5 text-[11px] font-medium text-navy">{stages.find((x) => x.id === stage)?.name}</span>
              ) : (
                <span className="text-[11px] text-muted">{canPlace ? "Not on the board" : "Needs a phone number"}</span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {stages.map((x) => {
                const on = stage === x.id;
                return (
                  <button
                    key={x.id}
                    disabled={!canPlace || placing}
                    onClick={() => place(x.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ring-1 ring-inset transition-colors disabled:opacity-50 ${
                      on ? "bg-navy/[0.08] font-medium text-navy ring-navy/30" : "bg-white text-ink ring-line hover:bg-navy/[0.04] hover:ring-navy/30"
                    }`}
                  >
                    {x.name}
                  </button>
                );
              })}
            </div>
            {stageError && <div className="mt-2 text-xs text-red-600">{stageError}</div>}
          </section>
        )}

        {opp && (
          <section className={card}>
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs font-medium text-muted">Opportunity status</span>
              {savingStatus && <span className="text-[11px] text-muted">Saving…</span>}
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {OPP_STATUSES.map((x) => (
                <button
                  key={x.id}
                  disabled={savingStatus}
                  onClick={() => pickStatus(x.id)}
                  aria-pressed={status === x.id}
                  className={`rounded-lg px-2 py-1.5 text-xs font-medium ring-1 ring-inset transition-colors disabled:opacity-50 ${status === x.id ? x.on : "bg-white text-ink ring-line hover:bg-navy/[0.04] hover:ring-navy/30"}`}
                >
                  {x.label}
                </button>
              ))}
            </div>
            {statusError && <div className="mt-2 text-xs text-red-600">{statusError}</div>}
          </section>
        )}

        {!hideTags && (
        <section className={card}>
          <div className="mb-2.5 text-xs font-medium text-muted">Tags</div>
          <TagEditor
            key={r.id}
            tags={r.tags}
            onSet={(tag, on) => setBuyerTag(r.id, tag, on, board.key)}
            removable={ghl}
            suggest={ghl ? "ghl" : "known"}
            known={known}
            picked={picked}
            onPick={onTag}
          />
          {r.areas.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1">
              {r.areas.map((a) => (
                <button
                  key={a}
                  onClick={() => onTag(a)}
                  title={`Search ${tagName(a)}`}
                  className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${
                    picked.includes(a) ? "bg-navy/[0.08] font-medium text-navy ring-navy/30" : "text-ink ring-line hover:bg-canvas"
                  }`}
                >
                  <Icon d={I.pin} className="h-3 w-3" />
                  {tagName(a)}
                </button>
              ))}
            </div>
          )}
        </section>
        )}

        <section className={`${card} !py-2`}>
          <div className="divide-y divide-line/70">
            {row(
              "Phone",
              r.phone && (
                <a href={`tel:${r.phone}`} onClick={board.buyerExtras ? () => setCalling(true) : undefined} className="inline-flex items-center gap-1.5 tabular-nums tracking-[0.01em] text-navy hover:underline">
                  <Icon d={I.call} className="h-3.5 w-3.5 text-muted" />
                  {phone(r.phone)}
                </a>
              ),
            )}
            {row(
              "Email",
              mailEdit !== null ? (
                <input
                  autoFocus
                  type="email"
                  value={mailEdit}
                  onChange={(e) => setMailEdit(e.target.value)}
                  onBlur={saveMail}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                    if (e.key === "Escape") setMailEdit(null);
                  }}
                  placeholder="name@company.com"
                  className="-my-1 h-8 w-full rounded-lg border border-navy/40 bg-white px-2 text-[13px] outline-none ring-2 ring-navy/15"
                />
              ) : (
                <span className={`group flex min-w-0 items-center gap-1.5 ${mailSaving ? "opacity-60" : ""}`}>
                  {email ? (
                    <a href={`mailto:${email}`} title={email} className="inline-flex min-w-0 items-center gap-1.5 text-navy hover:underline">
                      <Icon d={I.unread} className="h-3.5 w-3.5 shrink-0 text-muted" />
                      <span className="truncate">{email}</span>
                    </a>
                  ) : (
                    <button onClick={() => setMailEdit("")} className="font-medium text-muted hover:text-navy">
                      + Add email
                    </button>
                  )}
                  {email && (
                    <button onClick={() => setMailEdit(email)} title="Edit email" aria-label="Edit email" className="shrink-0 rounded p-0.5 text-muted opacity-0 hover:text-navy group-hover:opacity-100 max-lg:opacity-100">
                      <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M15.5 4.5 19.5 8.5 9 19H5v-4Z" />
                      </svg>
                    </button>
                  )}
                </span>
              ),
            )}
            {mailError && <p className="pb-2 text-xs text-[#9B3B33]">{mailError}</p>}
            {r.owners.length > 0 &&
              row(
                "Owners",
                <div className="flex flex-wrap gap-1">
                  {r.owners.map((o) => (
                    <span key={o} title={o} className="flex items-center gap-1 rounded-full bg-canvas py-0.5 pl-0.5 pr-2 text-[11px] ring-1 ring-line">
                      <span className="grid h-4 w-4 place-items-center rounded-full bg-navy/10 text-[8px] font-semibold text-navy">{initials(o)}</span>
                      {o.split(" ")[0]}
                    </span>
                  ))}
                </div>,
              )}
            {row("First text", first && new Date(first).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" }))}
          </div>
        </section>

        <NotesLog key={typed.id} b={typed} contactId={contactId} calls={[]} onContact={(cid) => setContactId(cid)} />
          </>
        )}
      </div>
      {calling && <BuyerDialer key={typed.id} buyers={[typed]} single onClose={() => setCalling(false)} />}
    </aside>
  );
}

function Chip({
  on,
  onClick,
  children,
  title,
  dot,
  warn,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
  title?: string;
  dot?: string;
  warn?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      aria-pressed={on}
      className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition-colors ${
        on ? "bg-navy/[0.08] font-medium text-navy ring-navy/30" : "bg-white text-muted ring-line hover:text-ink"
      }`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${on ? "bg-white" : dot}`} />}
      {children}
      {warn && <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />}
    </button>
  );
}
