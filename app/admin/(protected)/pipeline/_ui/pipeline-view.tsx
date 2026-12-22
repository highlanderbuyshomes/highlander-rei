"use client";

import { useLockedScreen } from "./use-locked-screen";
import { useBoard } from "./board-context";
import { useEffect, useMemo, useOptimistic, useState, useTransition } from "react";
import { BuyerHeaderTools } from "./buyer-header-tools";
import { useRouter } from "next/navigation";
import { initials, phone as fmtPhone } from "@/lib/hub/format";
import type { GhlTask } from "@/lib/hub/ghl";
import type { GhlUser } from "@/lib/hub/ghl";
import type { Opp, Pipeline } from "@/lib/hub/ghl-pipeline";
import {
  addFollowUp,
  addPipelineBuyer,
  loadContactCard,
  moveOpportunity,
  saveContactField,
  saveCustomField,
  sendContactText,
  setBuyingArea,
  setFollowUpDone,
  setGhlContactTag,
  type ContactCard,
} from "./actions";
import { bulkGhl, ghlTeam } from "./bulk-actions";
import { BulkMenu, Check, SelectedActionButton, type BulkItem } from "./bulk-menu";
import { Bubbles, Composer, useOutbox } from "./chat";
import { GhlNotes, TagEditor } from "./contact-bits";
import { tagName } from "./tag-search";
import { AdminNav } from "../../hub-nav";
import { ActionsMenu, BuyerCard, BuyerFilterBar, fits, NO_FILTERS, type Filters, type Option } from "./buyer-list-view";
import { ViewToggle } from "./tabs";
import { BoardTabs } from "./board-tabs";
import { GhlNotice } from "./ghl-notice";
import { BuyerDialer, BuyerTypeBanner, NotesLog } from "./buyer-dialer";
import { GhlMark } from "./ghl-mark";
import { Details, type BuyerRow } from "./buyers-view";
import { setBuyerStar } from "./actions";
import { buyerTypes } from "./dialer-shared";
import { dialerBuyers } from "./dialer-actions";
import type { DirectoryBuyer } from "@/lib/hub/buyer-directory";

const DAY = 86_400_000;
/** Last contacted longer ago than this = the card turns yellow. */
const STALE_DAYS = 7;
const days = (t: number, now: number) => Math.max(0, Math.floor((now - t) / DAY));
/** "now", "5m", "3h", "4d", "6w" */
const short = (t: number, now: number) => {
  const m = Math.max(0, Math.floor((now - t) / 60_000));
  return m < 1 ? "now" : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : m < 20160 ? `${Math.floor(m / 1440)}d` : `${Math.floor(m / 10080)}w`;
};
/** Card color: blue = they wrote and need a reply, white = never contacted, green = contacted in the last 7 days, yellow = longer. */
type Tone = "reply" | "never" | "fresh" | "stale";
const toneOf = (o: Opp, now: number): Tone => (o.needsReply ? "reply" : !o.lastOut ? "never" : now - o.lastOut > STALE_DAYS * DAY ? "stale" : "fresh");
const TONE: Record<Tone, { card: string; tip: string }> = {
  reply: { card: "bg-[#EAF3FF] ring-[#0A7CFF]/40", tip: "Needs a reply" },
  never: { card: "bg-white ring-line", tip: "Never contacted" },
  fresh: { card: "bg-emerald-50 ring-emerald-300/70", tip: "Contacted in the last 7 days" },
  stale: { card: "bg-amber-50 ring-amber-300/80", tip: "Not contacted in over 7 days" },
};

/** A pipeline card as a buyer for the call session, when it has no record in the buyer list yet. */
function cardBuyer(o: Opp): DirectoryBuyer {
  const box = o.box;
  return {
    id: `g:${o.contactId}`, contactId: o.contactId, name: o.contactName, company: o.company, contact: null, vip: box?.vip ?? false,
    phone: o.phone, email: o.email, states: box?.states ?? [], counties: box?.counties ?? [], cities: box?.cities ?? [], tags: o.tags,
    funding: box?.funding ?? null, closeTime: box?.closeTime ?? null, titleCompany: null, minBeds: box?.minBeds ?? null, minBaths: box?.minBaths ?? null,
    minSqft: box?.minSqft ?? null, maxSqft: box?.maxSqft ?? null, minYear: box?.minYear ?? null, notes: "", deals: [], dealsLastYear: null,
    proofOfFunds: null, strategies: [], propertyTypes: [], priceRanges: [], createdAt: o.createdAt,
  };
}

function Svg({ children, className = "h-5 w-5" }: { children: React.ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}
const P = {
  open: (
    <>
      <path d="M14 4h6v6M20 4l-9 9" />
      <path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
    </>
  ),
  x: <path d="M18 6 6 18M6 6l12 12" />,
  call: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />,
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  back: <path d="m15 18-6-6 6-6" />,
};

type Patch = { id: string; stageId?: string };
type Focus = "chat" | "tags" | "notes" | "followups" | "calendar" | null;


export function PipelineView({
  pipeline,
  error,
  connected,
  now,
}: {
  pipeline: Pipeline | null;
  error: string | null;
  connected: boolean;
  ghlUrl: string | null;
  now: number;
  today: string;
}) {
  const board = useBoard();
  const router = useRouter();
  useLockedScreen();
  const [refreshing, startRefresh] = useTransition();
  const [, startMove] = useTransition();
  const [q, setQ] = useState("");
  const [state, setState] = useState("");
  const [area, setArea] = useState<string[]>([]);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  // Which part of the card to jump to when it opens from a card's action bar.
  const [focus, setFocus] = useState<Focus>(null);
  const [texting, setTexting] = useState<string | null>(null);
  const [noting, setNoting] = useState<string | null>(null);
  const openAt = (id: string, f: Focus) => {
    // Texting and notes get their own small windows, not the whole card.
    if (f === "chat") return setTexting(id);
    // Notes, tasks, tags and calendar share one window: tasks, tags and calendar on the left, notes on the right.
    if (f === "notes" || f === "followups" || f === "tags" || f === "calendar") return setNoting(id);
    // Clicking the card itself opens the same buyer card as List View.
    if (!f) {
      const o = pipeline?.opps.find((x) => x.id === id);
      if (o) void openProfile(o);
      return;
    }
    setFocus(f);
    setOpenId(id);
  };
  const [profile, setProfile] = useState<DirectoryBuyer | null>(null);
  const openProfile = async (o: Opp) => {
    setProfile(cardBuyer(o));
    const [found] = await dialerBuyers([o.contactId], board.key).catch(() => [] as DirectoryBuyer[]);
    if (found) setProfile((p) => (p && p.contactId === o.contactId ? found : p));
  };
  const [adding, setAdding] = useState(false);
  // Call session over pipeline cards (the same session as List View).
  const [dialing, setDialing] = useState<DirectoryBuyer[] | null>(null);
  // One buyer called from their card's Call button: the same call screen, smaller.
  const [calling, setCalling] = useState<DirectoryBuyer | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [team, setTeam] = useState<GhlUser[]>([]);
  useEffect(() => {
    if (connected) ghlTeam().then(setTeam);
  }, [connected]);

  // GHL is the source of truth; pull changes made there every 60s.
  useEffect(() => {
    const id = setInterval(() => router.refresh(), 60_000);
    return () => clearInterval(id);
  }, [router]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(id);
  }, [toast]);

  const [opps, patch] = useOptimistic(pipeline?.opps ?? [], (list: Opp[], p: Patch) =>
    list.map((o) => (o.id === p.id ? { ...o, ...Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) } : o)),
  );

  function run(p: Patch, action: () => Promise<{ error?: string }>) {
    startMove(async () => {
      patch(p);
      const res = await action();
      if (res.error) setToast(res.error);
    });
  }
  const move = (o: Opp, stageId: string) => o.stageId !== stageId && run({ id: o.id, stageId }, () => moveOpportunity(o.id, stageId, board.key));

  // Only open cards: won/lost/abandoned aren't used on this board.
  const live = opps.filter((o) => o.status === "open");
  const tags = useMemo(() => {
    const n = new Map<string, number>();
    for (const o of opps) for (const t of o.tags) n.set(t, (n.get(t) ?? 0) + 1);
    return [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [opps]);

  // The directory's filters, over the buyers on the board (matched to the directory by phone or email).
  const inView = live;
  // Where each buyer buys: the directory's record plus any area tags added on the card ("mesa", "pinal county", "az").
  const where = useMemo(() => {
    const cities = new Set(pipeline?.cities ?? []);
    const title = (t: string) => t.replace(/\b\w/g, (c) => c.toUpperCase());
    const uniq = (a: string[]) => [...new Set(a)];
    return new Map(
      opps.map((o) => [
        o.id,
        {
          states: uniq([...(o.box?.states ?? []), ...o.tags.filter((t) => /^[a-z]{2}$/.test(t)).map((t) => t.toUpperCase())]),
          counties: uniq([...(o.box?.counties ?? []), ...o.tags.filter((t) => t.endsWith(" county")).map((t) => title(t.slice(0, -7)))]),
          cities: uniq([...(o.box?.cities ?? []), ...o.tags.filter((t) => cities.has(t)).map(title)]),
        },
      ]),
    );
  }, [opps, pipeline?.cities]);
  const states = useMemo(() => {
    const c = new Map<string, number>();
    for (const o of opps) for (const s of where.get(o.id)?.states ?? []) c.set(s, (c.get(s) ?? 0) + 1);
    return [...c].sort((a, b) => b[1] - a[1]).map(([s, count]): Option => ({ value: s, label: s, count }));
  }, [opps, where]);
  const areas = useMemo(() => {
    const c = new Map<string, number>();
    for (const o of opps) {
      const w = where.get(o.id)!;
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
  }, [opps, state, where]);
  const filterCount = [filters.beds, filters.baths, filters.sqft, filters.year].filter(Boolean).length + filters.funding.length + (filters.within !== null ? 1 : 0);
  const EMPTY_BOX = { minBeds: null, minBaths: null, minSqft: null, maxSqft: null, minYear: null, funding: null, closeTime: null };
  const inArea = (o: Opp) => {
    const w = where.get(o.id);
    return (
      (!state || !!w?.states.includes(state)) &&
      (!area.length ||
        area.some((a) => {
          const [kind, name] = a.split(/:(.*)/);
          return !!(kind === "county" ? w?.counties : w?.cities)?.includes(name);
        }))
    );
  };
  const boxFits = (o: Opp, f: Filters) => fits(o.box ?? EMPTY_BOX, f);

  const needle = q.trim().toLowerCase();
  const digits = needle.replace(/\D/g, "");
  const shown = opps
    .filter((o) => inArea(o) && boxFits(o, filters))
    .filter((o) => o.status === "open")
    .filter(
      (o) =>
        !needle ||
        [o.contactName, o.name, o.company, o.email, o.phone, ...o.tags].some((x) => x?.toLowerCase().includes(needle)) ||
        (digits.length >= 3 && (o.phone ?? "").replace(/\D/g, "").includes(digits)),
    )
    // Waiting on us first, then whoever moved most recently.
    .sort((a, b) => Number(b.needsReply) - Number(a.needsReply) || b.activityAt - a.activityAt);
  const open = opps.find((o) => o.id === openId) ?? null;
  const userName = (id: string | null) => (id ? (team.find((u) => u.id === id)?.name ?? null) : null);

  const toggle = (id: string) =>
    setSelected((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = (ids: string[]) =>
    setSelected((cur) => {
      const next = new Set(cur);
      const all = ids.every((id) => next.has(id));
      for (const id of ids) {
        if (all) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  const picked = live.filter((o) => selected.has(o.id));
  const pickedTags = [...new Set(picked.flatMap((o) => o.tags))].sort();
  /** Cards → buyer records (buy box, notes, deals), in board order; a card with no record still gets called. */
  const startCalls = async (cards: Opp[]) => {
    if (!cards.length) return;
    const found = await dialerBuyers(cards.map((o) => o.contactId), board.key).catch(() => [] as DirectoryBuyer[]);
    const byContact = new Map(found.map((b) => [b.contactId, b]));
    setDialing(cards.map((o) => byContact.get(o.contactId) ?? cardBuyer(o)));
  };
  /** Tapping Call: the buyer dialer opens beside the phone call (Buyers only; elsewhere it just dials). */
  const callOne = async (o: Opp) => {
    if (!board.buyerExtras) return;
    const [found] = await dialerBuyers([o.contactId], board.key).catch(() => [] as DirectoryBuyer[]);
    setCalling(found ?? cardBuyer(o));
  };
  const bulkItems: BulkItem[] = [
    ...(board.buyerExtras
      ? [{ key: "dial", label: "Add to Single Line Dialer", group: "Communications", icon: "phone", form: "confirm", verb: "Start", run: () => void startCalls(picked) } satisfies BulkItem]
      : []),
    { key: "sms", label: "Send an SMS", group: "Communications", icon: "sms", form: "sms", verb: "Send" },
    { key: "email", label: "Send an Email", group: "Communications", icon: "email", form: "email", verb: "Send" },
    { key: "tag-add", label: "Add to Tags", group: "Tag", icon: "tag", form: "tags", verb: "Add tags", allowNew: true, options: tags.map(([t]) => ({ value: t, label: tagName(t) })) },
    { key: "tag-remove", label: "Remove from Tags", group: "Tag", icon: "untag", form: "tags", verb: "Remove tags", danger: true, options: pickedTags.map((t) => ({ value: t, label: tagName(t) })) },
    { key: "assign", label: "Assign Team Member", group: "Team", icon: "plus", form: "pick", verb: "Assign", options: team.map((u) => ({ value: u.id, label: u.name })) },
    { key: "unassign", label: "Unassign Team Member", group: "Team", icon: "minus", form: "confirm", verb: "Unassign", danger: true },
    { key: "stage", label: "Change Stage", group: "Actions", icon: "stage", form: "pick", verb: "Move", options: pipeline?.stages.map((s) => ({ value: s.id, label: s.name })) ?? [] },
  ];

  return (
    <div className="fixed inset-x-0 top-0 flex h-[var(--app-h,100dvh)] flex-col overflow-hidden bg-canvas pt-[env(safe-area-inset-top)] lg:left-[var(--rail-w)]">
      <header className="shrink-0 bg-navy text-white">
        <div className="flex items-center gap-3 px-4 py-3 sm:px-6">
          <AdminNav active={board.nav} />
          <div className="ml-auto flex items-center gap-2 text-sm">
            <BuyerHeaderTools
              actions={
                <>

            <button
              onClick={() => startRefresh(() => router.refresh())}
              disabled={refreshing}
              title="Refresh from GHL"
              aria-label="Refresh"
              className="rounded-md p-1.5 hover:bg-white/10 disabled:opacity-60"
            >
              <Svg className={`h-5 w-5 ${refreshing ? "animate-spin" : ""}`}>
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <path d="M21 3v6h-6" />
              </Svg>
            </button>
                </>
              }
            />
          </div>
        </div>
      </header>

      <BoardTabs view="pipeline" />

      {!pipeline ? (
        <GhlNotice status={{ connected, error }} />
      ) : (
        <main className="flex min-h-0 flex-1 flex-col">
          <div className="px-4 pb-3 pt-4 sm:px-6">
            <BuyerFilterBar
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
              preview={(f) => inView.filter((o) => inArea(o) && boxFits(o, f)).length}
              q={q}
              onQ={setQ}
              right={
                <>
                  <ViewToggle active="pipeline" />
                  {picked.length > 0 && <SelectedActionButton count={picked.length} onOpen={() => setBulkOpen(true)} onClear={() => setSelected(new Set())} />}
                  <ActionsMenu
                    picked={picked.map((o) => ({ id: o.id, phone: o.phone, email: o.email }))}
                    crmUrl={(id) => opps.find((o) => o.id === id)?.url ?? null}
                    empty="Select cards to text or email them"
                    extra={(close) => (
                      <>
                      {board.buyerExtras && (
                      <button
                        onClick={() => {
                          close();
                          void startCalls(picked.length ? picked : shown);
                        }}
                        disabled={!shown.length}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-40"
                      >
                        <Svg className="h-4 w-4">
                          <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
                        </Svg>
                        Single Line Dialer
                        <span className="ml-auto text-xs font-normal text-muted tabular-nums">{picked.length || shown.length}</span>
                      </button>
                      )}
                      <button
                        onClick={() => {
                          close();
                          setAdding(true);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-navy hover:bg-canvas"
                      >
                        <Svg>
                          <path d="M12 5v14M5 12h14" />
                        </Svg>
                        Add {board.noun}
                      </button>
                      </>
                    )}
                  />
                </>
              }
            />
          </div>
          <div className="flex min-h-0 flex-1 snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-4 sm:px-6 md:snap-none">
            {pipeline.stages.map((s) => {
              const cards = shown.filter((o) => o.stageId === s.id);
              const waiting = cards.filter((o) => o.needsReply).length;
              const ids = cards.map((o) => o.id);
              const nPicked = ids.filter((id) => selected.has(id)).length;
              return (
                <section
                  key={s.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOverStage(s.id);
                  }}
                  onDragLeave={() => setOverStage((x) => (x === s.id ? null : x))}
                  onDrop={(e) => {
                    e.preventDefault();
                    const o = opps.find((x) => x.id === dragId);
                    if (o) move(o, s.id);
                    setDragId(null);
                    setOverStage(null);
                  }}
                  className={`flex w-[86vw] max-w-[320px] shrink-0 snap-center flex-col rounded-xl border bg-canvas/60 md:w-[300px] ${
                    overStage === s.id ? "border-navy/40 bg-navy/[0.04]" : "border-line"
                  }`}
                >
                  <div className="px-3 pb-2 pt-2.5">
                    <div className="flex items-center gap-2">
                      {cards.length > 0 && <Check on={nPicked === cards.length} some={nPicked > 0} onChange={() => toggleAll(ids)} label={`Select all in ${s.name}`} />}
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{s.name}</span>
                      {waiting > 0 && (
                        <span className="rounded-full bg-[#0A7CFF] px-1.5 text-[11px] font-semibold leading-5 text-white" title="Waiting on a reply from us">
                          {waiting}
                        </span>
                      )}
                      <span className="rounded-full bg-white px-1.5 text-xs font-medium leading-5 text-muted ring-1 ring-line">{cards.length}</span>
                    </div>
                    {nPicked > 0 && <div className="mt-1 text-xs font-medium text-navy">{nPicked} selected</div>}
                  </div>
                  <ul className="min-h-16 flex-1 space-y-2 overflow-y-auto overscroll-y-contain px-2 pb-2 pt-1">
                    {cards.map((o) => {
                      const tone = toneOf(o, now);
                      const inStage = days(o.stageAt, now);
                      const on = selected.has(o.id);
                      const owner = userName(o.assignedTo);
                      return (
                        <li
                          key={o.id}
                          draggable
                          onDragStart={() => setDragId(o.id)}
                          onDragEnd={() => setDragId(null)}
                          onClick={() => openAt(o.id, null)}
                          title={TONE[tone].tip}
                          className={`group cursor-pointer rounded-xl p-3.5 shadow-sm transition-shadow hover:shadow-md ${TONE[tone].card} ${
                            on ? "ring-2 !ring-navy/70" : "ring-1"
                          } ${dragId === o.id ? "opacity-40" : ""}`}
                        >
                          <div className="flex items-start gap-2.5">
                            <div className="relative h-9 w-9 shrink-0">
                              <div className={`grid h-9 w-9 place-items-center rounded-full bg-navy/10 text-xs font-semibold text-navy transition-opacity ${on || selected.size ? "opacity-0" : "group-hover:opacity-0 max-md:opacity-0"}`}>
                                {initials(o.contactName) || "?"}
                              </div>
                              <div className={`absolute inset-0 grid place-items-center transition-opacity ${on || selected.size ? "opacity-100" : "opacity-0 group-hover:opacity-100 max-md:opacity-100"}`}>
                                <Check on={on} onChange={() => toggle(o.id)} label={`Select ${o.contactName}`} />
                              </div>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline gap-1.5">
                                <span className={`min-w-0 flex-1 truncate text-[15px] group-hover:text-navy ${o.needsReply ? "font-semibold" : "font-medium"}`}>{o.contactName}</span>
                                <span className={`shrink-0 text-[11px] ${tone === "stale" ? "font-medium text-amber-700" : "text-muted"}`} title="Last contacted">
                                  {o.lastOut ? short(o.lastOut, now) : ""}
                                </span>
                              </div>
                            </div>
                          </div>
                          {(o.phone || o.email || o.company) && (
                            <dl className="mt-2 grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-2 gap-y-1 text-[13px]">
                              {o.phone && (
                                <>
                                  <dt className="font-medium text-muted">Phone:</dt>
                                  <dd className="truncate">{fmtPhone(o.phone)}</dd>
                                </>
                              )}
                              {o.email && (
                                <>
                                  <dt className="font-medium text-muted">Email:</dt>
                                  <dd className="truncate" title={o.email}>{o.email}</dd>
                                </>
                              )}
                              {o.company && (
                                <>
                                  <dt className="font-medium text-muted">Business:</dt>
                                  <dd className="truncate" title={o.company}>{o.company}</dd>
                                </>
                              )}
                            </dl>
                          )}
                          {o.lastText && (
                            <div className={`mt-2 line-clamp-2 text-[13px] leading-snug ${o.needsReply ? "text-ink" : "text-muted"}`}>
                              {o.lastText.out && "You: "}
                              {o.lastText.body}
                            </div>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px]">
                            {o.needsReply && <span className="rounded-full bg-[#0A7CFF]/10 px-1.5 py-px font-medium text-[#0A7CFF]">{o.waiting.call && !o.waiting.text ? "Missed call" : "Needs reply"}</span>}
                            <span className="ml-auto flex shrink-0 items-center gap-1.5 text-muted" title="Time in this stage">
                              {inStage}d
                              {owner && (
                                <span title={owner} className="grid h-5 w-5 place-items-center rounded-full bg-navy text-[9px] font-semibold text-white">
                                  {initials(owner)}
                                </span>
                              )}
                            </span>
                          </div>
                          <ActionBar o={o} onOpen={(f) => openAt(o.id, f)} onCall={() => callOne(o)} />
                        </li>
                      );
                    })}
                    {!cards.length && <li className="px-2 py-6 text-center text-xs text-muted">—</li>}
                  </ul>
                </section>
              );
            })}
          </div>
        </main>
      )}

      {open && pipeline && (
        <DealCard
          key={open.id}
          o={open}
          now={now}
          focus={focus}
          stages={pipeline.stages}
          onClose={() => {
            setOpenId(null);
            router.refresh();
          }}
          onMove={(id) => move(open, id)}
          onCall={() => callOne(open)}
          team={team}
        />
      )}
      {bulkOpen && (
        <BulkMenu
          items={bulkItems}
          count={picked.length}
          noun={board.noun}
          onClose={() => setBulkOpen(false)}
          onDone={() => {
            setSelected(new Set());
            router.refresh();
          }}
          onRun={(key, p) => bulkGhl(key, picked.map((o) => ({ id: o.contactId, name: o.contactName, oppId: o.id })), p, board.key)}
        />
      )}
      {dialing && <BuyerDialer buyers={dialing} onClose={() => setDialing(null)} />}
      <BuyerCard buyer={profile} onClose={() => setProfile(null)} onCall={board.buyerExtras ? (b) => setCalling(b) : undefined} />
      {calling && <BuyerDialer key={calling.id} buyers={[calling]} single onClose={() => setCalling(null)} />}
      {noting && pipeline && (() => {
        const t = pipeline.opps.find((x) => x.id === noting);
        return t ? <ToolsWindow key={t.id} o={t} now={now} stages={pipeline.stages} onClose={() => setNoting(null)} /> : null;
      })()}
      {texting && pipeline && (() => {
        const t = pipeline.opps.find((x) => x.id === texting);
        return t ? <TextWindow key={t.id} o={t} now={now} stages={pipeline.stages} onCall={() => callOne(t)} onClose={() => setTexting(null)} /> : null;
      })()}
      {adding && pipeline && <AddBuyer stages={pipeline.stages} onClose={() => setAdding(false)} onError={setToast} />}
      {toast && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-ink px-4 py-2 text-sm text-white shadow-lg" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

/** The whole buyer on one screen: contact and deal on the left (contact first), conversation on the right. */
export function DealCard({
  o,
  now,
  stages,
  team,
  onClose,
  onMove,
  extra,
  onCall,
  focus = null,
}: {
  o: Opp;
  now: number;
  /** Open on this part: the conversation, or scrolled to a section. */
  focus?: Focus;
  stages: { id: string; name: string }[];
  team: GhlUser[];
  onClose: () => void;
  onMove: (stageId: string) => void;
  /** Opens the call screen as the phone dials. */
  onCall?: () => void;
  /** One more quick button, e.g. the directory's own card. */
  extra?: { label: string; onClick: () => void };
}) {
  const board = useBoard();
  const [card, setCard] = useState<ContactCard | null>(null);
  const [tags, setTags] = useState(o.tags);
  const [owner, setOwner] = useState(o.assignedTo ?? "");
  const [ownerError, setOwnerError] = useState<string | null>(null);
  // Phones show one side at a time; the contact comes first.
  const [side, setSide] = useState<"details" | "chat">(focus === "chat" ? "chat" : "details");
  // Scroll to the section the card was opened for, once its contents are in.
  useEffect(() => {
    if (!focus || focus === "chat" || !card) return;
    document.getElementById(`panel-${focus}`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [focus, card]);

  // Load everything once, then keep the conversation fresh every 20s while the card is up.
  useEffect(() => {
    let live = true;
    loadContactCard(o.contactId).then((c) => live && setCard(c));
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      loadContactCard(o.contactId, true).then((c) => live && c.texts && setCard((prev) => (prev ? { ...prev, texts: c.texts } : prev)));
    }, 20_000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [o.contactId]);

  const { messages, send, retry } = useOutbox(card?.texts ?? [], async (body) => {
    const res = await sendContactText(o.contactId, body);
    if (!res.error) {
      const fresh = await loadContactCard(o.contactId, true);
      if (fresh.texts) setCard((prev) => (prev ? { ...prev, texts: fresh.texts } : prev));
    }
    return res;
  });

  const changeOwner = async (id: string) => {
    const before = owner;
    setOwner(id);
    setOwnerError(null);
    const res = await bulkGhl(id ? "assign" : "unassign", [{ id: o.contactId, name: o.contactName, oppId: o.id }], { value: id }, board.key);
    const err = res.error ?? res.failed[0]?.error;
    if (err) {
      setOwner(before);
      setOwnerError(err);
    }
  };

  // Same buyer type bar as the call screen and List View; picks are GHL tags.
  const typed = { ...cardBuyer(o), tags };
  const quick = "flex flex-1 flex-col items-center gap-1 rounded-xl bg-white py-2 text-[11px] font-medium text-navy ring-1 ring-line transition-colors hover:bg-navy/[0.04] hover:ring-navy/30";
  const stage = stages.find((s) => s.id === o.stageId)?.name ?? "";
  const added = card?.added ?? o.createdAt;

  return (
    <>
      <div className="fixed inset-0 z-[80] bg-navy-deep/40 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="fixed inset-x-0 top-0 z-[90] flex h-[var(--app-h,100dvh)] flex-col bg-white shadow-2xl md:inset-auto md:left-1/2 md:top-1/2 md:h-[min(880px,calc(100dvh-3rem))] md:w-[min(1120px,calc(100vw-3rem))] md:-translate-x-1/2 lg:left-[calc(50%+var(--rail-w)/2)] lg:w-[min(1120px,calc(100vw-var(--rail-w)-3rem))] md:-translate-y-1/2 md:overflow-hidden md:rounded-2xl">
        <div className="flex shrink-0 items-center gap-3 border-b border-line bg-white px-3 pb-3 pt-3 max-md:[border-top:env(safe-area-inset-top)_solid_var(--color-navy)] md:px-5">
          <button onClick={onClose} aria-label="Back" className="-ml-1 text-navy md:hidden">
            <Svg className="h-7 w-7">{P.back}</Svg>
          </button>
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-navy text-sm font-semibold text-white">{initials(o.contactName) || "?"}</div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-lg font-semibold leading-tight">{o.contactName}</div>
            <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted">
              {o.company && <span className="truncate">{o.company}</span>}
              {o.company && stage && <span aria-hidden>·</span>}
              {stage && <span className="shrink-0 rounded-full bg-gold-soft px-2 py-px font-medium text-navy">{stage}</span>}
              {stage && <span className="shrink-0">{days(o.stageAt, now)}d in stage</span>}
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" title="Close" className="hidden grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#F0F2F5] text-ink/60 transition-colors hover:bg-[#E4E7EC] hover:text-ink md:grid">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" aria-hidden><path d="M7 7l10 10M17 7 7 17" /></svg>
          </button>
        </div>

        <div className="grid shrink-0 grid-cols-2 border-b border-line text-sm md:hidden">
          {(["details", "chat"] as const).map((k) => (
            <button key={k} onClick={() => setSide(k)} className={`-mb-px border-b-2 py-2.5 font-medium ${side === k ? "border-navy text-navy" : "border-transparent text-muted"}`}>
              {k === "chat" ? "Messages" : "Contact"}
            </button>
          ))}
        </div>

        <div className="flex min-h-0 flex-1">
          {/* Contact and deal */}
          <section
            className={`min-h-0 w-full space-y-4 overflow-y-auto overscroll-contain bg-canvas/60 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-sm md:block md:w-[400px] md:shrink-0 md:border-r md:border-line ${
              side === "details" ? "block" : "hidden"
            }`}
          >
            {board.buyerExtras && <BuyerTypeBanner b={typed} types={buyerTypes(typed)} contactId={o.contactId} onSaved={(nb) => setTags(nb.tags)} />}
            <Panel title="Contact">
              <div className="mb-3 flex gap-2">
                {o.phone && (
                  <a href={`tel:${o.phone}`} onClick={onCall} className={quick}>
                    <Svg>{P.call}</Svg>
                    Call
                  </a>
                )}
                {o.phone && (
                  <button onClick={() => setSide("chat")} className={`${quick} md:hidden`}>
                    <Svg>
                      <path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-5 4V6a1 1 0 0 1 1-1Z" />
                    </Svg>
                    Text
                  </button>
                )}
                {o.email && (
                  <a href={`mailto:${o.email}`} className={quick}>
                    <Svg>{P.mail}</Svg>
                    Email
                  </a>
                )}
                <a href={o.url} target="_blank" rel="noreferrer" className={quick}>
                  <GhlMark className="h-5 w-5" />
                  GHL
                </a>
                {extra && (
                  <button onClick={extra.onClick} className={quick}>
                    <Svg>
                      <rect x="3" y="5" width="18" height="14" rx="2" />
                      <path d="M7 10h6M7 14h10" />
                    </Svg>
                    {extra.label}
                  </button>
                )}
              </div>
              <div className="divide-y divide-line/70">
                {card?.contact ? (
                  (
                    [
                      ["firstName", "First name", "text"],
                      ["lastName", "Last name", "text"],
                      ["phone", "Phone", "tel"],
                      ["email", "Email", "email"],
                      ["companyName", "Company", "text"],
                      ["city", "City", "text"],
                      ["state", "State", "text"],
                    ] as const
                  ).map(([key, name, type]) => <EditRow key={key} name={name} type={type} value={card.contact![key]} onSave={(v) => saveContactField(o.contactId, key, v, board.key)} />)
                ) : (
                  <div className="py-3 text-muted">{card?.error ?? "Loading…"}</div>
                )}
              </div>
            </Panel>

            <Panel title="Pipeline">
              <div className="grid grid-cols-[72px_1fr] items-center gap-x-3 gap-y-2">
                <span className="text-xs text-muted">Stage</span>
                <select value={o.stageId} onChange={(e) => onMove(e.target.value)} className="w-full rounded-lg border border-line bg-white px-2.5 py-2 text-[16px] md:text-sm">
                  {!o.stageId && (
                    <option value="" disabled>
                      Not on the pipeline
                    </option>
                  )}
                  {stages.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <span className="text-xs text-muted">Assigned</span>
                <select value={owner} onChange={(e) => changeOwner(e.target.value)} className="w-full rounded-lg border border-line bg-white px-2.5 py-2 text-[16px] md:text-sm">
                  <option value="">Unassigned</option>
                  {team.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                  {owner && !team.some((u) => u.id === owner) && <option value={owner}>Team member</option>}
                </select>
              </div>
              {ownerError && <div className="mt-2 text-xs text-red-600">{ownerError}</div>}
            </Panel>

            <Panel title="Follow-ups" id="panel-followups">
              <FollowUps key={card ? "loaded" : "loading"} contactId={o.contactId} initial={card?.tasks ?? null} now={now} />
            </Panel>

            {card?.areas && (
              <Panel title="Buying areas">
                <TagEditor tags={card.areas} suggest="known" known={card.areaOptions ?? []} noun="area" onSet={(a, on) => setBuyingArea(o.contactId, a, on, board.key)} />
              </Panel>
            )}

            {card?.fields && card.fields.length > 0 && (
              <Panel title="Buy box">
                <BuyBox contactId={o.contactId} fields={card.fields} />
              </Panel>
            )}

            <Panel title="Tags" id="panel-tags">
              <TagEditor tags={o.tags} onSet={(t, on) => setGhlContactTag(o.contactId, t, on, board.key)} />
            </Panel>

            <Panel title="Notes" id="panel-notes">
              <GhlNotes contactId={o.contactId} now={now} />
            </Panel>

            <div className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-muted">
              {o.source && <span>Source: {o.source}</span>}
              {added ? <span>Added {new Date(added).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}</span> : null}
            </div>
          </section>

          {/* Conversation */}
          <section className={`min-h-0 min-w-0 flex-1 flex-col bg-white md:flex ${side === "chat" ? "flex" : "hidden"}`}>
            {card?.error ? (
              <div className="grid flex-1 place-items-center p-6 text-center text-sm text-muted">{card.error}</div>
            ) : (
              <Bubbles messages={messages} now={now} onRetry={retry} name={o.contactName} empty={<div className="py-16 text-center text-sm text-muted">{card ? "No texts yet" : "Loading…"}</div>} />
            )}
            <div className="shrink-0 border-t border-line/70 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 md:px-3">
              {card?.dnd && <div className="mb-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-xs text-amber-800">Do not disturb is on in GHL. Texts may not send.</div>}
              {o.phone ? <Composer onSend={send} /> : <div className="rounded-xl bg-canvas px-3 py-2 text-center text-xs text-muted">No phone number on this contact</div>}
            </div>
          </section>
        </div>
      </aside>
    </>
  );
}

/** Quick actions under each board card: call, text, tags, notes, follow-ups, book an appointment. */
/** Notes, tasks, tags and calendar for one buyer: tasks, tags and calendar down the left, notes on the right. */
function ToolsWindow({ o, now, stages, onClose }: { o: Opp; now: number; stages: { id: string; name: string }[]; onClose: () => void }) {
  const board = useBoard();
  const b = useMemo(() => cardBuyer(o), [o]);
  const [tasks, setTasks] = useState<GhlTask[] | null>(null);
  useEffect(() => {
    let live = true;
    loadContactCard(o.contactId).then(
      (c) => live && setTasks(c.tasks ?? []),
      () => live && setTasks([]),
    );
    return () => {
      live = false;
    };
  }, [o.contactId]);
  const stage = stages.find((s) => s.id === o.stageId)?.name;
  const upcoming = (tasks ?? []).filter((t) => !t.done && t.due).sort((a, b) => a.due! - b.due!);
  const day = (ms: number) => new Date(ms).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  const time = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const box = "rounded-xl border border-[#D3D8E0] bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.08)]";
  const head = "mb-3 flex items-center justify-between text-xs font-bold uppercase tracking-wide text-navy";
  return (
    <>
      <div className="fixed inset-0 z-[80] bg-navy-deep/25 backdrop-blur-[1px]" onClick={onClose} />
      <div className="fixed inset-x-0 top-0 z-[90] flex h-[var(--app-h,100dvh)] flex-col overflow-hidden bg-[#F5F6F8] md:inset-auto md:left-1/2 md:top-1/2 md:h-[min(640px,calc(100dvh-4rem))] md:w-[min(920px,calc(100vw-3rem))] md:-translate-x-1/2 lg:left-[calc(50%+var(--rail-w)/2)] lg:w-[min(920px,calc(100vw-var(--rail-w)-3rem))] md:-translate-y-1/2 md:rounded-2xl md:border md:border-[#D3D8E0] md:shadow-2xl">
        <div className="flex shrink-0 items-center gap-3 border-b border-[#D3D8E0] bg-white px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-navy to-navy-deep text-sm font-semibold text-white">{initials(o.contactName) || "?"}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold leading-tight">{o.contactName}</span>
            <span className="block truncate text-xs text-muted">{[o.company, stage].filter(Boolean).join(" · ")}</span>
          </span>
          <a href={o.url} target="_blank" rel="noreferrer" title="Open in GHL" aria-label="Open in GHL" className="grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-[#F0F2F5]">
            <GhlMark className="h-[18px] w-[18px]" />
          </a>
          <button onClick={onClose} aria-label="Close" title="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#F0F2F5] text-ink/60 transition-colors hover:bg-[#E4E7EC] hover:text-ink">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" aria-hidden>
              <path d="M7 7l10 10M17 7 7 17" />
            </svg>
          </button>
        </div>
        {/* Split down the middle by a line: tasks, tags, calendar | notes. */}
        <div className="grid min-h-0 flex-1 overflow-y-auto overscroll-contain md:grid-cols-2 md:divide-x md:divide-[#D3D8E0] md:overflow-hidden">
          <div className="min-h-0 space-y-3 p-3 md:overflow-y-auto md:overscroll-contain">
            <section className={box}>
              <div className={head}>Tasks</div>
              {tasks ? <FollowUps contactId={o.contactId} initial={tasks} now={now} /> : <div className="text-sm text-muted">Loading…</div>}
            </section>
            <section className={box}>
              <div className={head}>
                Tags
                {o.tags.length > 0 && <span className="font-semibold normal-case tracking-normal text-muted">{o.tags.length}</span>}
              </div>
              <TagEditor tags={o.tags} onSet={(t, on) => setGhlContactTag(o.contactId, t, on, board.key)} />
            </section>
            <section className={box}>
              <div className={head}>
                Calendar
                <a href={o.url} target="_blank" rel="noreferrer" className="rounded-full bg-navy px-3 py-1 text-[11px] font-semibold normal-case tracking-normal text-white hover:bg-navy-deep">
                  Book in GHL
                </a>
              </div>
              {!tasks ? (
                <div className="text-sm text-muted">Loading…</div>
              ) : upcoming.length ? (
                <ul className="divide-y divide-[#EEF0F3]">
                  {upcoming.map((t) => (
                    <li key={t.id} className="flex items-center gap-3 py-2">
                      <span className={`w-24 shrink-0 text-xs font-semibold ${t.due! < now ? "text-[#9B3B33]" : "text-navy"}`}>{day(t.due!)}</span>
                      <span className="min-w-0 flex-1 truncate text-sm">{t.title}</span>
                      <span className="shrink-0 text-xs text-muted">{time(t.due!)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-sm text-muted">Nothing scheduled.</div>
              )}
            </section>
          </div>
          <div className="min-h-0 p-3 max-md:border-t max-md:border-[#D3D8E0] md:overflow-y-auto md:overscroll-contain">
            <NotesLog b={b} contactId={o.contactId} calls={[]} onContact={() => {}} />
          </div>
        </div>
      </div>
    </>
  );
}

/** Texting from a card: the inbox's thread and right panel in a smaller window. */
function TextWindow({ o, now, stages, onCall, onClose }: { o: Opp; now: number; stages: { id: string; name: string }[]; onCall: () => void; onClose: () => void }) {
  const board = useBoard();
  const [card, setCard] = useState<ContactCard | null>(null);
  const [details, setDetails] = useState(true);
  const [starred, setStarred] = useState(o.tags.some((t) => t.toLowerCase() === "vip"));
  useEffect(() => {
    let live = true;
    loadContactCard(o.contactId).then((c) => live && setCard(c));
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      loadContactCard(o.contactId, true).then((c) => live && c.texts && setCard((prev) => (prev ? { ...prev, texts: c.texts } : prev)));
    }, 20_000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [o.contactId]);
  const { messages, send, retry } = useOutbox(card?.texts ?? [], async (body) => {
    const res = await sendContactText(o.contactId, body);
    if (!res.error) {
      const fresh = await loadContactCard(o.contactId, true);
      if (fresh.texts) setCard((prev) => (prev ? { ...prev, texts: fresh.texts } : prev));
    }
    return res;
  });
  const theirs = messages.filter((m) => !m.out);
  const row: BuyerRow = {
    id: `ghl:${o.contactId}`,
    source: "ghl",
    url: o.url,
    name: o.contactName,
    phone: o.phone,
    email: o.email,
    tags: o.tags,
    areas: [],
    owners: [],
    dealsCount: 0,
    dnd: !!card?.dnd,
    messages,
    at: theirs.at(-1)?.at ?? o.activityAt,
    lastAt: messages.at(-1)?.at ?? o.activityAt,
    unread: 0,
    readAt: now,
    starred,
    auto: "unsure",
    label: null,
    handled: false,
  };
  const star = () => {
    const on = !starred;
    setStarred(on);
    setBuyerStar(row.id, on, board.key).catch(() => setStarred(!on));
  };
  const stage = stages.find((s) => s.id === o.stageId)?.name;
  const action = "grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-[#F0F2F5] hover:text-navy";
  return (
    <>
      <div className="fixed inset-0 z-[80] bg-navy-deep/25 backdrop-blur-[1px]" onClick={onClose} />
      <div className="fixed inset-0 z-[90] flex gap-3 bg-[#EEF0F3] md:inset-auto md:left-1/2 md:top-1/2 md:h-[min(680px,calc(100dvh-4rem))] md:w-[min(1040px,calc(100vw-3rem))] md:-translate-x-1/2 lg:left-[calc(50%+var(--rail-w)/2)] lg:w-[min(1040px,calc(100vw-var(--rail-w)-3rem))] md:-translate-y-1/2 md:rounded-2xl md:p-3 md:shadow-2xl">
        <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white md:rounded-xl md:border md:border-[#D3D8E0] md:shadow-[0_1px_3px_rgba(16,24,40,0.08)]">
          <div className="flex shrink-0 items-center gap-3 border-b border-[#D3D8E0] bg-white px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-5">
            <button onClick={onClose} aria-label="Back" className="-ml-1 text-navy md:hidden">
              <Svg className="h-7 w-7">{P.back}</Svg>
            </button>
            <button onClick={() => setDetails((d) => !d)} title="Contact details" className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-navy to-navy-deep text-sm font-semibold text-white">{initials(o.contactName) || "?"}</span>
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-semibold leading-tight">{o.contactName}</span>
                <span className="block truncate text-xs tabular-nums text-muted">{[o.phone && fmtPhone(o.phone), stage].filter(Boolean).join(" · ")}</span>
              </span>
            </button>
            <div className="flex shrink-0 items-center gap-0.5">
              {o.phone && (
                <a href={`tel:${o.phone}`} onClick={onCall} title="Call" aria-label="Call" className={action}>
                  <Svg className="h-[18px] w-[18px]">{P.call}</Svg>
                </a>
              )}
              <a href={o.url} target="_blank" rel="noreferrer" title="Open in GHL" aria-label="Open in GHL" className={`${action} max-sm:hidden`}>
                <GhlMark className="h-[18px] w-[18px]" />
              </a>
              <button onClick={() => setDetails((d) => !d)} title="Contact details" aria-label="Contact details" className={`${action} ${details ? "md:bg-navy/[0.07] md:!text-navy" : ""}`}>
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 11v5M12 8h.01" />
                </svg>
              </button>
              <button onClick={onClose} aria-label="Close" title="Close" className="ml-1 hidden h-8 w-8 place-items-center rounded-full bg-[#F0F2F5] text-ink/60 transition-colors hover:bg-[#E4E7EC] hover:text-ink md:grid">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" aria-hidden>
                  <path d="M7 7l10 10M17 7 7 17" />
                </svg>
              </button>
            </div>
          </div>
          {card?.error ? (
            <div className="grid flex-1 place-items-center p-6 text-center text-sm text-muted">{card.error}</div>
          ) : (
            <Bubbles messages={messages} now={now} onRetry={retry} name={o.contactName} empty={<div className="py-16 text-center text-sm text-muted">{card ? "No texts yet" : "Loading…"}</div>} />
          )}
          <div className="shrink-0 border-t border-[#D3D8E0] px-3 pb-[max(0.75rem,var(--sab))] pt-3">
            {card?.dnd && <div className="mb-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-xs text-amber-800">Do not disturb is on in GHL. Texts may not send.</div>}
            {o.phone ? <Composer onSend={send} /> : <div className="rounded-xl bg-canvas px-3 py-2 text-center text-xs text-muted">No phone number on this contact</div>}
          </div>
        </section>
        {details && <Details r={row} onTag={() => {}} picked={[]} known={[]} onClose={() => setDetails(false)} onStar={star} stages={stages} stageId={o.stageId} />}
      </div>
    </>
  );
}

function ActionBar({ o, onOpen, onCall }: { o: Opp; onOpen: (f: Focus) => void; onCall: () => void }) {
  const btn = "relative grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-navy/[0.07] hover:text-navy";
  const stop = (f: Focus) => (e: React.MouseEvent) => {
    e.stopPropagation();
    onOpen(f);
  };
  const icon = (d: React.ReactNode) => <Svg className="h-[18px] w-[18px]">{d}</Svg>;
  const alert = (tip: string) => (
    <span title={tip} className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">!</span>
  );
  return (
    <div className="mt-2 flex items-center gap-0.5 border-t border-black/[0.07] pt-1.5" onClick={(e) => e.stopPropagation()}>
      {o.phone ? (
        <a href={`tel:${o.phone}`} onClick={onCall} title={o.waiting.call ? "Call back — they called and we haven't returned it" : "Call"} aria-label="Call" className={`${btn} ${o.waiting.call ? "!text-red-600" : ""}`}>
          {icon(
            <>
              {P.call}
              <path d="M15 3.5a6 6 0 0 1 5.5 5.5M15 7a2.5 2.5 0 0 1 2 2" />
            </>,
          )}
          {o.waiting.call && alert("Missed call")}
        </a>
      ) : null}
      <button onClick={stop("chat")} title={o.waiting.text ? "They messaged and we haven't replied" : "Text"} aria-label="Text" className={`${btn} ${o.waiting.text ? "!text-red-600" : ""}`}>
        {icon(
          <>
            <path d="M12 21a9 9 0 1 0-7.8-4.5L3 21l4.6-1.2A9 9 0 0 0 12 21Z" />
            <path d="M8.5 12h.01M12 12h.01M15.5 12h.01" />
          </>,
        )}
        {o.waiting.text && alert("Unreplied message")}
      </button>
      <button onClick={stop("tags")} title="Tags" aria-label="Tags" className={btn}>
        {icon(
          <>
            <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z" />
            <circle cx="7.5" cy="7.5" r="1.5" />
          </>,
        )}
        {o.tags.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-[#2563EB] px-1 text-[10px] font-semibold leading-none text-white">{o.tags.length}</span>
        )}
      </button>
      <button onClick={stop("notes")} title="Notes" aria-label="Notes" className={btn}>
        {icon(
          <>
            <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z" />
            <path d="M14 3v5h5M9 13h6M9 17h4" />
          </>,
        )}
      </button>
      <button onClick={stop("followups")} title="Follow-ups" aria-label="Follow-ups" className={btn}>
        {icon(
          <>
            <rect x="4" y="4" width="16" height="16" rx="3" />
            <path d="m8.5 12 2.5 2.5 4.5-5" />
          </>,
        )}
      </button>
      <button onClick={stop("calendar")} title="Calendar view" aria-label="Calendar view" className={btn}>
        {icon(
          <>
            <rect x="4" y="5" width="16" height="16" rx="2.5" />
            <path d="M8 3v4M16 3v4M4 10h16M12 13v5M9.5 15.5h5" />
          </>,
        )}
      </button>
    </div>
  );
}

function Panel({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <div id={id} className="scroll-mt-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-line">
      <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{title}</div>
      {children}
    </div>
  );
}

/** Follow-ups are GHL tasks on the contact: what to do next and when. */
function FollowUps({ contactId, initial, now }: { contactId: string; initial: GhlTask[] | null; now: number }) {
  const [tasks, setTasks] = useState(initial ?? []);
  const [title, setTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();

  /** Due at 9am on a day `n` days out. */
  const dueIn = (n: number) => {
    const d = new Date(now + n * DAY);
    d.setHours(9, 0, 0, 0);
    return d.getTime();
  };
  function add(due: number) {
    const t = title.trim() || "Follow up";
    setError(null);
    start(async () => {
      const res = await addFollowUp(contactId, t, due);
      if (res.error || !res.task) return setError(res.error ?? "Couldn't save the follow-up");
      setTasks((list) => [...list, res.task!].sort((a, b) => Number(a.done) - Number(b.done) || (a.due ?? Infinity) - (b.due ?? Infinity)));
      setTitle("");
    });
  }
  function toggle(t: GhlTask) {
    setTasks((list) => list.map((x) => (x.id === t.id ? { ...x, done: !t.done } : x)));
    start(async () => {
      const res = await setFollowUpDone(contactId, t.id, !t.done);
      if (res.error) {
        setError(res.error);
        setTasks((list) => list.map((x) => (x.id === t.id ? { ...x, done: t.done } : x)));
      }
    });
  }
  const when = (t: GhlTask) => {
    if (!t.due) return "";
    const d = Math.round((new Date(t.due).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);
    return d === 0 ? "Today" : d === 1 ? "Tomorrow" : d === -1 ? "Yesterday" : d < 0 ? `${-d}d overdue` : new Date(t.due).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  };

  return (
    <div>
      {initial === null ? (
        <div className="text-xs text-muted">Loading…</div>
      ) : (
        <ul className="space-y-1">
          {tasks.map((t) => {
            const late = !t.done && t.due != null && t.due < now;
            return (
              <li key={t.id} className="flex items-start gap-2">
                <input type="checkbox" checked={t.done} onChange={() => toggle(t)} className="mt-0.5" aria-label={`Done: ${t.title}`} />
                <span className={`min-w-0 flex-1 [overflow-wrap:anywhere] ${t.done ? "text-muted line-through" : ""}`}>{t.title}</span>
                <span className={`shrink-0 text-xs ${late ? "font-medium text-red-600" : "text-muted"}`}>{when(t)}</span>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-2 rounded-xl bg-canvas/70 p-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Follow up"
          className="w-full rounded-md border border-line bg-white px-2 py-1.5 text-[16px] outline-none focus:border-navy/50 md:text-sm"
        />
        <div className="mt-1.5 flex gap-1">
          {(
            [
              ["Today", 0],
              ["Tomorrow", 1],
              ["3 days", 3],
              ["1 week", 7],
            ] as const
          ).map(([text, n]) => (
            <button
              key={text}
              onClick={() => add(n === 0 ? Math.max(now + 3_600_000, dueIn(0)) : dueIn(n))}
              disabled={saving || initial === null}
              className="flex-1 rounded-md bg-white py-1 text-xs font-medium text-navy ring-1 ring-inset ring-line hover:bg-navy/5 disabled:opacity-50"
            >
              {text}
            </button>
          ))}
        </div>
      </div>
      {error && <div className="mt-1 text-xs text-red-600">{error}</div>}
    </div>
  );
}

function AddBuyer({ stages, onClose, onError }: { stages: { id: string; name: string }[]; onClose: () => void; onError: (e: string) => void }) {
  const board = useBoard();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <>
      <div className="fixed inset-0 z-[80] bg-black/30" onClick={onClose} />
      <form
        action={(f) =>
          start(async () => {
            const res = await addPipelineBuyer(f);
            if (res.error) {
              setErr(res.error);
              onError(res.error);
            } else onClose();
          })
        }
        className="fixed left-1/2 top-[15vh] z-[90] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 space-y-3 rounded-xl bg-white p-4 text-sm shadow-2xl"
      >
        <h2 className="font-semibold">Add {board.noun}</h2>
        <input type="hidden" name="board" value={board.key} />
        <input name="name" required placeholder="Name" className="w-full rounded-md border border-line px-2 py-1.5 outline-none focus:border-navy/50" />
        <input name="phone" type="tel" placeholder="Phone" className="w-full rounded-md border border-line px-2 py-1.5 outline-none focus:border-navy/50" />
        <input name="email" type="email" placeholder="Email" className="w-full rounded-md border border-line px-2 py-1.5 outline-none focus:border-navy/50" />
        <select name="stageId" defaultValue={stages[0]?.id} className="w-full rounded-md border border-line bg-white px-2 py-1.5">
          {stages.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        {err && <div className="text-xs text-red-600">{err}</div>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-md px-3 py-1.5 text-muted hover:text-ink">
            Cancel
          </button>
          <button disabled={pending} className="rounded-md bg-navy px-3 py-1.5 font-medium text-white hover:bg-navy-deep disabled:opacity-50">
            {pending ? "Adding…" : "Add"}
          </button>
        </div>
      </form>
    </>
  );
}

type Save = (value: string) => Promise<{ error?: string }>;

/** One editable line: looks like text, saves to GHL when you leave it. */
function EditRow({ name, value, onSave, type = "text", options, long }: { name: string; value: string; onSave: Save; type?: string; options?: string[]; long?: boolean }) {
  const [saved, setSaved] = useState(value);
  const [draft, setDraft] = useState(value);
  const [state, setState] = useState<"idle" | "saving" | "done" | string>("idle");
  async function commit(v: string) {
    if (v.trim() === saved.trim()) return;
    setState("saving");
    const res = await onSave(v);
    if (res.error) return setState(res.error);
    setSaved(v);
    setState("done");
    setTimeout(() => setState((s) => (s === "done" ? "idle" : s)), 1500);
  }
  const failed = !["idle", "saving", "done"].includes(state);
  const box = "min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-1.5 py-1 text-[16px] outline-none hover:border-line focus:border-navy/50 focus:bg-white md:text-sm";
  return (
    <div className="py-1">
      <label className={`flex gap-3 ${long ? "items-start" : "items-center"}`}>
        <span className={`w-2/5 shrink-0 text-xs text-muted ${long ? "pt-1.5" : ""}`}>{name}</span>
        {options?.length ? (
          <select
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              void commit(e.target.value);
            }}
            className={box}
          >
            <option value="" />
            {[...new Set([...options, draft].filter(Boolean))].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        ) : long ? (
          <textarea value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => commit(draft)} rows={2} placeholder="Add" className={`${box} resize-none [field-sizing:content] placeholder:text-muted/50`} />
        ) : (
          <input
            value={draft}
            type={type}
            inputMode={type === "number" ? "decimal" : undefined}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => commit(draft)}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            placeholder="Add"
            className={`${box} placeholder:text-muted/50`}
          />
        )}
        {state === "saving" && <span className="shrink-0 text-[11px] text-muted">Saving…</span>}
        {state === "done" && <span className="shrink-0 text-[11px] text-emerald-600">Saved</span>}
      </label>
      {failed && <div className="pb-1 text-right text-xs text-red-600">{state}</div>}
    </div>
  );
}

/** Pick-several custom field: tap to turn each choice on or off. */
function ChoiceRow({ name, value, options, onSave }: { name: string; value: string[]; options: string[]; onSave: (v: string[]) => Promise<{ error?: string }> }) {
  const [picked, setPicked] = useState(value);
  const [error, setError] = useState<string | null>(null);
  async function toggle(x: string) {
    const prev = picked;
    const next = prev.includes(x) ? prev.filter((p) => p !== x) : [...prev, x];
    setPicked(next);
    const res = await onSave(next);
    setError(res.error ?? null);
    if (res.error) setPicked(prev);
  }
  return (
    <div className="py-1.5">
      <div className="flex items-start gap-3">
        <span className="w-2/5 shrink-0 pt-1 text-xs text-muted">{name}</span>
        <div className="flex min-w-0 flex-1 flex-wrap gap-1 px-1.5">
          {[...new Set([...options, ...picked])].map((x) => (
            <button
              key={x}
              onClick={() => toggle(x)}
              className={`rounded-full px-2 py-0.5 text-xs ring-1 ring-inset ${picked.includes(x) ? "bg-navy text-white ring-navy" : "bg-white text-muted ring-line hover:text-ink"}`}
            >
              {x}
            </button>
          ))}
        </div>
      </div>
      {error && <div className="text-right text-xs text-red-600">{error}</div>}
    </div>
  );
}

/** The contact's GHL custom fields. Filled ones show; the empty ones sit behind a link until needed. */
function BuyBox({ contactId, fields }: { contactId: string; fields: NonNullable<ContactCard["fields"]> }) {
  const board = useBoard();
  const [all, setAll] = useState(false);
  const filled = (f: (typeof fields)[number]) => (Array.isArray(f.value) ? f.value.length > 0 : !!f.value);
  const empty = fields.filter((f) => !filled(f)).length;
  // A short list shows whole; a long one starts with what's filled in.
  const shown = all || fields.length <= 16 ? fields : fields.filter(filled);
  return (
    <div className="divide-y divide-line/70 rounded-xl bg-canvas/70 px-3">
      {shown.map((f) => {
        const multi = /MULTIPLE|CHECKBOX/.test(f.type);
        const text = Array.isArray(f.value) ? f.value.join(", ") : f.value;
        if (multi && f.options.length)
          return <ChoiceRow key={f.id} name={f.name} value={Array.isArray(f.value) ? f.value : f.value ? [f.value] : []} options={f.options} onSave={(v) => saveCustomField(contactId, f.id, v, board.key)} />;
        const date = f.type === "DATE" && (!text || /^\d{4}-\d{2}-\d{2}/.test(text));
        return (
          <EditRow
            key={f.id}
            name={f.name}
            value={date ? text.slice(0, 10) : text}
            type={date ? "date" : /NUMERICAL|MONETORY/.test(f.type) ? "number" : "text"}
            options={/SINGLE|RADIO/.test(f.type) ? f.options : undefined}
            long={f.type === "LARGE_TEXT"}
            onSave={(v) => saveCustomField(contactId, f.id, v, board.key)}
          />
        );
      })}
      {!all && fields.length > 16 && empty > 0 && (
        <button onClick={() => setAll(true)} className="w-full py-2 text-left text-xs font-medium text-[#0A7CFF]">
          + {empty} empty
        </button>
      )}
    </div>
  );
}
