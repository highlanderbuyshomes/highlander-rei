"use client";

import { useLockedScreen } from "./use-locked-screen";
import { useBoard, useCallLink } from "./board-context";
import { useEffect, useMemo, useOptimistic, useState, useSyncExternalStore, useTransition } from "react";
import { BuyerHeaderTools } from "./buyer-header-tools";
import { usePathname, useRouter } from "next/navigation";
import { initials, phone as fmtPhone } from "@/lib/hub/format";
import type { GhlTask } from "@/lib/hub/ghl";
import type { GhlUser } from "@/lib/hub/ghl";
import type { Opp, Pipeline } from "@/lib/hub/ghl-pipeline";
import type { BoardKey } from "@/lib/hub/boards";
import {
  addFollowUp,
  addPipelineBuyer,
  loadContactCard,
  moveOpportunity,
  saveContactField,
  renameOpportunity,
  saveCustomField,
  sendContactText,
  setBuyingArea,
  setFollowUpDone,
  setGhlContactTag,
  type ContactCard,
} from "./actions";
import { bulkGhl, ghlTeam } from "./bulk-actions";
import { BulkIcon, BulkMenu, Check, type BulkItem } from "./bulk-menu";
import { Bubbles, Composer, useOutbox } from "./chat";
import { useTextFrom } from "./text-from";
import { GhlNotes, TagEditor } from "./contact-bits";
import { tagName } from "./tag-search";
import { PageHeader, headerIconBtn } from "../../hub-nav";
import { ActionsMenu, BuyerCard, BuyerFilterBar, DIAL_ICON, fits, MenuItem, MenuLabel, NO_FILTERS, type Filters, type Option } from "./buyer-list-view";
import { GhlNotice } from "./ghl-notice";
import { BuyerDialer, BuyerTypeBanner, NotesLog } from "./buyer-dialer";
import { GhlMark } from "./ghl-mark";
import { Details, type BuyerRow } from "./buyers-view";
import { appointmentCalendarConnected, bookCardAppointment, clearCardAlert, setBuyerStar } from "./actions";
import { buyerTypes, callBlocked } from "./dialer-shared";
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
/** Card edge color: blue = they wrote and need a reply, none = never contacted, green = contacted in the last 7 days, amber = longer. */
type Tone = "reply" | "never" | "fresh" | "stale";
const toneOf = (o: Opp, now: number): Tone => (o.needsReply ? "reply" : !o.lastOut ? "never" : now - o.lastOut > STALE_DAYS * DAY ? "stale" : "fresh");
// Each card's contact status, as a dot by its last-contacted time.
const TONE: Record<Tone, { dot: string; tip: string }> = {
  reply: { dot: "bg-navy", tip: "Needs a reply" },
  never: { dot: "bg-ink/20", tip: "Never contacted" },
  fresh: { dot: "bg-emerald-500", tip: "Contacted in the last 7 days" },
  stale: { dot: "bg-amber-500", tip: "Not contacted in over 7 days" },
};
const cardIcon = "h-3.5 w-3.5 shrink-0 text-muted/80";
const CARD_ICONS = {
  phone: <path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />,
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3.5 6.5 8.5 6 8.5-6" />
    </>
  ),
  company: <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16M16 9h2a2 2 0 0 1 2 2v10M3 21h18M8 7h4M8 11h4M8 15h4" />,
};

/** A pipeline card as a buyer for the call session, when it has no record in the buyer list yet. */
/** The seller's property address with a copy button, at the top of the lead window's left panel. */
/** A fact at the top of the lead window's left panel: the seller's property, the investor's entity. Copy it; with
 *  `onSave`, tap the pencil (or the empty line) to edit it in place — Enter saves, Esc cancels. */
function AddressCopy({
  address,
  label = "Property",
  empty = "No address on file",
  what = "address",
  onSave,
}: {
  address: string | null;
  label?: string;
  empty?: string;
  what?: string;
  onSave?: (value: string) => Promise<{ error?: string }>;
}) {
  const [copied, setCopied] = useState(false);
  const [value, setValue] = useState(address ?? "");
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const icon = "grid h-8 w-8 shrink-0 place-items-center rounded-lg transition-colors";
  const edit = () => {
    setError(null);
    setDraft(value);
  };
  const save = async () => {
    if (draft == null) return;
    const next = draft.trim();
    setDraft(null);
    if (next === value || !onSave) return;
    const prev = value;
    setValue(next);
    setSaving(true);
    const res = await onSave(next).catch(() => ({ error: "Couldn't reach GHL" }));
    setSaving(false);
    if (res.error) {
      setValue(prev);
      setError(res.error);
    }
  };
  return (
    <section className="rounded-xl border border-line bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.08)]">
      <div className="flex items-center gap-1">
        <div className="min-w-0 flex-1 text-[11px] font-medium uppercase tracking-[0.08em] text-muted/80">{label}</div>
        {draft == null && value && (
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(value).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              });
            }}
            title={copied ? "Copied" : `Copy ${what}`}
            aria-label={`Copy ${what}`}
            className={`${icon} -my-1.5 ${copied ? "bg-emerald-50 text-emerald-600" : "text-muted hover:bg-canvas hover:text-navy"}`}
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              {copied ? <path d="m5 12 5 5 9-10" /> : <><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></>}
            </svg>
          </button>
        )}
        {draft == null && onSave && (
          <button type="button" onClick={edit} title={`Edit ${what}`} aria-label={`Edit ${what}`} className={`${icon} -my-1.5 text-muted hover:bg-canvas hover:text-navy`}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M15.5 4.5 19.5 8.5 9 19H5v-4Z" />
            </svg>
          </button>
        )}
      </div>
      {draft != null ? (
        <div className="mt-2 space-y-2">
          <input
            autoFocus
            onFocus={(e) => e.currentTarget.select()}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void save();
              if (e.key === "Escape") setDraft(null);
            }}
            placeholder={label}
            aria-label={label}
            className="h-9 w-full rounded-lg border border-navy/40 bg-white px-2.5 text-[16px] font-semibold text-ink outline-none ring-2 ring-navy/15 md:text-sm"
          />
          <div className="flex justify-end gap-1.5">
          <button type="button" onClick={() => setDraft(null)} title="Cancel" aria-label="Cancel" className={`${icon} text-muted hover:bg-canvas hover:text-ink`}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" aria-hidden><path d="M7 7l10 10M17 7 7 17" /></svg>
          </button>
          <button type="button" onClick={() => void save()} title="Save" aria-label="Save" className={`${icon} bg-navy text-white hover:bg-navy-deep`}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 12 5 5 9-10" /></svg>
          </button>
          </div>
        </div>
      ) : value ? (
        <div className={`mt-1 text-sm font-semibold leading-snug text-ink ${saving ? "opacity-60" : ""}`}>{value}</div>
      ) : onSave ? (
        <button type="button" onClick={edit} className="mt-1 text-sm text-muted hover:text-navy">
          {empty} · <span className="font-medium text-navy">Add</span>
        </button>
      ) : (
        <div className="mt-1 text-sm text-muted">{empty}</div>
      )}
      {error && <div className="mt-2 text-xs text-[#9B3B33]">{error}</div>}
    </section>
  );
}

/** Sellers' cards are named for the property in GHL: that address heads the card, the contact's name under it. */
const addressTitle = (o: Opp, board: BoardKey) => (board === "sellers" && o.name && o.name !== o.contactName ? o.name : null);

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
    // Clicking the card itself opens the lead window (tags + notes | texts | contact), as everywhere in the CRM.
    if (!f) return setTexting(id);
    setFocus(f);
    setOpenId(id);
  };
  const [profile, setProfile] = useState<DirectoryBuyer | null>(null);
  const [adding, setAdding] = useState(false);
  // Call session over pipeline cards (the same session as List View).
  const [dialing, setDialing] = useState<DirectoryBuyer[] | null>(null);
  // One buyer called from their card's Call button: the same call screen, smaller.
  const [calling, setCalling] = useState<DirectoryBuyer | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // The selected cards' action (from the Actions menu) whose form is open.
  const [bulkStart, setBulkStart] = useState<string | null>(null);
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
  /** Tapping Call: the single-line dialer opens beside the phone call, on every board. Not for do-not-call contacts. */
  const callOne = async (o: Opp) => {
    if (callBlocked(o)) return;
    const [found] = await dialerBuyers([o.contactId], board.key).catch(() => [] as DirectoryBuyer[]);
    setCalling(found ?? cardBuyer(o));
  };
  const bulkItems: BulkItem[] = [
    { key: "dial", label: "Add to Single Line Dialer", group: "Communications", icon: "phone", form: "confirm", verb: "Start", run: () => void startCalls(picked) },
    { key: "sms", label: "Send an SMS", group: "Communications", icon: "sms", form: "sms", verb: "Send" },
    { key: "email", label: "Send an Email", group: "Communications", icon: "email", form: "email", verb: "Send" },
    { key: "tag-add", label: "Add to Tags", group: "Tag", icon: "tag", form: "tags", verb: "Add tags", allowNew: true, options: tags.map(([t]) => ({ value: t, label: tagName(t) })) },
    { key: "tag-remove", label: "Remove from Tags", group: "Tag", icon: "untag", form: "tags", verb: "Remove tags", danger: true, options: pickedTags.map((t) => ({ value: t, label: tagName(t) })) },
    { key: "assign", label: "Assign Team Member", group: "Team", icon: "plus", form: "pick", verb: "Assign", options: team.map((u) => ({ value: u.id, label: u.name })) },
    { key: "unassign", label: "Unassign Team Member", group: "Team", icon: "minus", form: "confirm", verb: "Unassign", danger: true },
    { key: "stage", label: "Change Stage", group: "Actions", icon: "stage", form: "pick", verb: "Move", options: pipeline?.stages.map((s) => ({ value: s.id, label: s.name })) ?? [] },
  ];

  return (
    <div className="fixed inset-x-0 top-[var(--app-top,0px)] flex h-[var(--app-h,100dvh)] flex-col overflow-hidden bg-canvas pt-[env(safe-area-inset-top)] lg:left-[var(--rail-w)]">
      <PageHeader active="pipeline" tools={
            <BuyerHeaderTools
              actions={
                <>

            <button
              onClick={() => startRefresh(() => router.refresh())}
              disabled={refreshing}
              title="Refresh from GHL"
              aria-label="Refresh"
              className={headerIconBtn}
            >
              <Svg className={`h-[18px] w-[18px] ${refreshing ? "animate-spin" : ""}`}>
                <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                <path d="M21 3v6h-6" />
              </Svg>
            </button>
                </>
              }
            />
      } />

      {!pipeline ? (
        <GhlNotice status={{ connected, error }} />
      ) : (
        <main className="flex min-h-0 flex-1 flex-col">
          <div className="px-4 pb-3 pt-4 sm:px-6">
            <BuyerFilterBar
              view="pipeline"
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
                  <ActionsMenu
                    picked={picked.map((o) => ({ id: o.id, phone: o.phone, email: o.email }))}
                    crmUrl={(id) => opps.find((o) => o.id === id)?.url ?? null}
                    empty="Select cards to text or email them"
                    noun="card"
                    extra={(close) => (
                      <>
                        {picked.length > 0 && (
                          <>
                            <MenuLabel>
                              For selected ·{" "}
                              <button
                                type="button"
                                onClick={() => {
                                  close();
                                  setSelected(new Set());
                                }}
                                className="font-medium normal-case tracking-normal text-navy hover:underline"
                              >
                                Clear
                              </button>
                            </MenuLabel>
                            {bulkItems
                              .filter((i) => i.key !== "dial")
                              .map((i) => (
                                <MenuItem
                                  key={i.key}
                                  onClick={() => {
                                    close();
                                    if (i.run) i.run();
                                    else setBulkStart(i.key);
                                  }}
                                  disabled={!!i.disabled}
                                  title={i.disabled}
                                  icon={<BulkIcon name={i.icon} className={`h-4 w-4 ${i.danger ? "text-red-500" : ""}`} />}
                                  label={i.label}
                                />
                              ))}
                            <MenuLabel>Calls</MenuLabel>
                          </>
                        )}
                        <MenuItem
                          primary
                          onClick={() => {
                            close();
                            void startCalls(picked.length ? picked : shown);
                          }}
                          disabled={!shown.length}
                          icon={DIAL_ICON}
                          label="Single Line Dialer"
                          hint={(picked.length || shown.length) === 1 ? `Start a call session with this ${board.noun}` : `Call ${picked.length || shown.length} ${board.nounPlural}${picked.length ? "" : " in view"}, one by one`}
                        />
                        <MenuItem
                          onClick={() => {
                            close();
                            setAdding(true);
                          }}
                          icon={
                            <Svg className="h-4 w-4">
                              <path d="M12 5v14M5 12h14" />
                            </Svg>
                          }
                          label={`Add ${board.noun}`}
                        />
                      </>
                    )}
                  />
                </>
              }
            />
          </div>
          <div className="flex min-h-0 flex-1 snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-[calc(1rem+var(--sab,0px))] sm:px-6 md:snap-none">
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
                  className={`flex w-[86vw] max-w-[320px] shrink-0 snap-center flex-col rounded-xl border bg-ink/[0.025] md:w-[300px] ${
                    overStage === s.id ? "border-navy/40 bg-navy/[0.04]" : "border-line"
                  }`}
                >
                  <div className="px-3 pb-2 pt-2.5">
                    <div className="flex items-center gap-2">
                      {cards.length > 0 && <Check on={nPicked === cards.length} some={nPicked > 0} onChange={() => toggleAll(ids)} label={`Select all in ${s.name}`} />}
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{s.name}</span>
                      {waiting > 0 && (
                        <span className="rounded-full bg-navy px-1.5 text-[11px] font-semibold leading-5 text-white" title="Waiting on a reply from us">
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
                          className={`group cursor-pointer rounded-xl bg-white p-3.5 shadow-[0_1px_2px_rgba(17,17,16,0.04)] transition-[box-shadow,opacity] hover:shadow-[0_4px_14px_-6px_rgba(17,17,16,0.18)] ${
                            on ? "ring-2 ring-navy/60" : "ring-1 ring-line hover:ring-ink/15"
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
                                <span className={`min-w-0 flex-1 truncate text-[15px] group-hover:text-navy ${o.needsReply ? "font-semibold" : "font-medium"}`}>
                                  {addressTitle(o, board.key) ?? o.contactName}
                                </span>
                                <span className={`flex shrink-0 items-center gap-1.5 text-[11px] tabular-nums ${tone === "stale" ? "font-medium text-amber-700" : "text-muted"}`} title={`${TONE[tone].tip}${o.lastOut ? " · last contacted" : ""}`}>
                                  <span className={`h-1.5 w-1.5 rounded-full ${TONE[tone].dot}`} aria-label={TONE[tone].tip} role="img" />
                                  {o.lastOut ? short(o.lastOut, now) : ""}
                                </span>
                              </div>
                              {addressTitle(o, board.key) && <div className="truncate text-[13px] text-muted">{o.contactName}</div>}
                            </div>
                          </div>
                          {(o.phone || o.email || o.company) && (
                            <div className="mt-2.5 space-y-1 text-[13px] text-ink/85">
                              {o.phone && (
                                <div className="flex items-center gap-2">
                                  <Svg className={cardIcon}>{CARD_ICONS.phone}</Svg>
                                  <span className="truncate tabular-nums">{fmtPhone(o.phone)}</span>
                                </div>
                              )}
                              {o.email && (
                                <div className="flex items-center gap-2" title={o.email}>
                                  <Svg className={cardIcon}>{CARD_ICONS.mail}</Svg>
                                  <span className="truncate">{o.email}</span>
                                </div>
                              )}
                              {o.company && (
                                <div className="flex items-center gap-2" title={o.company}>
                                  <Svg className={cardIcon}>{CARD_ICONS.company}</Svg>
                                  <span className="truncate">{o.company}</span>
                                </div>
                              )}
                            </div>
                          )}
                          <div className="mt-2.5 flex items-center gap-1.5 text-[11px]">
                            {o.needsReply && <span className="shrink-0 rounded-full bg-navy/10 px-2 py-0.5 font-medium text-navy">{o.waiting.call && !o.waiting.text ? "Missed call" : "Needs reply"}</span>}
                            {o.source && (
                              <span className="min-w-0 truncate rounded-full bg-ink/[0.05] px-2 py-0.5 text-ink/65" title={`Source: ${o.source}`}>
                                {o.source}
                              </span>
                            )}
                            <span className="ml-auto flex shrink-0 items-center gap-1.5 tabular-nums text-muted" title="Time in this stage">
                              {inStage > 0 ? `${inStage}d` : "Today"}
                              {owner && (
                                <span title={owner} className="grid h-5 w-5 place-items-center rounded-full bg-navy/10 text-[9px] font-semibold text-navy">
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
      {bulkStart && (
        <BulkMenu
          key={bulkStart}
          start={bulkStart}
          items={bulkItems}
          count={picked.length}
          noun={board.noun}
          onClose={() => setBulkStart(null)}
          onDone={() => {
            setSelected(new Set());
            router.refresh();
          }}
          onRun={(key, p) => bulkGhl(key, picked.map((o) => ({ id: o.contactId, name: o.contactName, oppId: o.id })), p, board.key)}
        />
      )}
      {dialing && <BuyerDialer buyers={dialing} onClose={() => setDialing(null)} />}
      <BuyerCard buyer={profile} onClose={() => setProfile(null)} onCall={(b) => setCalling(b)} />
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
        <div className="fixed bottom-4 left-1/2 z-[100] -translate-x-1/2 rounded-lg bg-ink px-4 py-2 text-sm text-white shadow-lg" role="status">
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
  const callLink = useCallLink();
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

  const textFrom = useTextFrom(o.contactId);
  const { messages, send, retry } = useOutbox(
    card?.texts ?? [],
    async (body) => {
      const res = await sendContactText(o.contactId, body, { from: textFrom.take(), board: board.key });
      if (!res.error) {
        const fresh = await loadContactCard(o.contactId, true);
        if (fresh.texts) setCard((prev) => (prev ? { ...prev, texts: fresh.texts } : prev));
      }
      return res;
    },
    textFrom.current,
  );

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
      <div className="fixed inset-0 z-[80] bg-ink/30" onClick={onClose} />
      <aside className="fixed inset-x-0 top-[var(--app-top,0px)] z-[90] flex h-[var(--app-h,100dvh)] flex-col bg-white shadow-2xl md:inset-auto md:left-1/2 md:top-1/2 md:h-[min(880px,calc(100dvh-3rem))] md:w-[min(1120px,calc(100vw-3rem))] md:-translate-x-1/2 lg:left-[calc(50%+var(--rail-w)/2)] lg:w-[min(1120px,calc(100vw-var(--rail-w)-3rem))] md:-translate-y-1/2 md:overflow-hidden md:rounded-xl">
        <div className="flex shrink-0 items-center gap-3 border-b border-line bg-white px-3 pb-3 pt-3 max-md:[border-top:env(safe-area-inset-top)_solid_var(--color-navy)] md:px-5">
          <button onClick={onClose} aria-label="Back" className="-ml-1 text-navy md:hidden">
            <Svg className="h-7 w-7">{P.back}</Svg>
          </button>
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-navy/10 text-sm font-semibold text-navy">{initials(o.contactName) || "?"}</div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-lg font-semibold leading-tight">{o.contactName}</div>
            <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted">
              {o.company && <span className="truncate">{o.company}</span>}
              {o.company && stage && <span aria-hidden>·</span>}
              {stage && <span className="shrink-0 rounded-full bg-navy/10 px-2 py-px font-medium text-navy">{stage}</span>}
              {stage && <span className="shrink-0">{days(o.stageAt, now)}d in stage</span>}
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" title="Close" className="hidden grid h-8 w-8 shrink-0 place-items-center rounded-full bg-canvas text-ink/60 transition-colors hover:bg-line hover:text-ink md:grid">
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
                  <a {...callLink({ phone: o.phone, contactId: o.contactId, tags: o.tags, name: o.contactName })} onClick={onCall} className={quick}>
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
              {o.phone && textFrom.chip}
            {o.phone ? <Composer onSend={send} placeholder={`Send SMS to ${fmtPhone(o.phone)}`} /> : <div className="rounded-xl bg-canvas px-3 py-2 text-center text-xs text-muted">No phone number on this contact</div>}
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
  const [booking, setBooking] = useState(false);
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
  const box = "rounded-xl border border-line bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.08)]";
  const head = "mb-3 flex items-center justify-between text-sm font-semibold text-ink";
  return (
    <>
      <div className="fixed inset-0 z-[80] bg-ink/30" onClick={onClose} />
      <div className="fixed inset-x-0 top-[var(--app-top,0px)] z-[90] flex h-[var(--app-h,100dvh)] flex-col overflow-hidden bg-canvas md:inset-auto md:left-1/2 md:top-1/2 md:h-[min(640px,calc(100dvh-4rem))] md:w-[min(920px,calc(100vw-3rem))] md:-translate-x-1/2 lg:left-[calc(50%+var(--rail-w)/2)] lg:w-[min(920px,calc(100vw-var(--rail-w)-3rem))] md:-translate-y-1/2 md:rounded-xl md:border md:border-line md:shadow-[0_24px_60px_-16px_rgba(17,17,16,0.3)]">
        <div className="flex shrink-0 items-center gap-3 border-b border-line bg-white px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-navy/10 text-sm font-semibold text-navy">{initials(o.contactName) || "?"}</span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[15px] font-semibold leading-tight">{o.contactName}</span>
            <span className="block truncate text-xs text-muted">{[o.company, stage].filter(Boolean).join(" · ")}</span>
          </span>
          <a href={o.url} target="_blank" rel="noreferrer" title="Open in GHL" aria-label="Open in GHL" className="grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-canvas">
            <GhlMark className="h-[18px] w-[18px]" />
          </a>
          <button onClick={onClose} aria-label="Close" title="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-canvas text-ink/60 transition-colors hover:bg-line hover:text-ink">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" aria-hidden>
              <path d="M7 7l10 10M17 7 7 17" />
            </svg>
          </button>
        </div>
        {/* Split down the middle by a line: tasks, tags, calendar | notes. */}
        <div className="grid min-h-0 flex-1 overflow-y-auto overscroll-contain md:grid-cols-2 md:divide-x md:divide-line md:overflow-hidden">
          <div className="min-h-0 space-y-3 p-3 md:overflow-y-auto md:overscroll-contain">
            <section className={box}>
              <div className={head}>Tasks</div>
              {tasks ? <FollowUps key={tasks.length} contactId={o.contactId} initial={tasks} now={now} /> : <div className="text-sm text-muted">Loading…</div>}
            </section>
            <section className={box}>
              <div className={head}>
                Tags
                {o.tags.length > 0 && <span className="font-medium text-muted">{o.tags.length}</span>}
              </div>
              <TagEditor tags={o.tags} onSet={(t, on) => setGhlContactTag(o.contactId, t, on, board.key)} />
            </section>
            <section className={box}>
              <div className={head}>
                Calendar
                {!booking && (
                  <button onClick={() => setBooking(true)} className="inline-flex h-8 items-center rounded-lg bg-navy px-3 text-xs font-medium text-white hover:bg-navy-deep">
                    Book
                  </button>
                )}
              </div>
              {booking && (
                <BookForm
                  o={o}
                  onCancel={() => setBooking(false)}
                  onBooked={(t) => {
                    setTasks((list) => [...(list ?? []), t]);
                    setBooking(false);
                  }}
                />
              )}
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
          <div className="min-h-0 p-3 max-md:border-t max-md:border-line md:overflow-y-auto md:overscroll-contain">
            <NotesLog b={b} contactId={o.contactId} calls={[]} onContact={() => {}} />
          </div>
        </div>
      </div>
    </>
  );
}

/** Book an appointment from the card (Google Calendar + a GHL task and note), instead of going to GHL. */
function BookForm({ o, onCancel, onBooked }: { o: Opp; onCancel: () => void; onBooked: (t: GhlTask) => void }) {
  const pathname = usePathname();
  const [when, setWhen] = useState("");
  const [mode, setMode] = useState<"in-person" | "phone">("in-person");
  const [note, setNote] = useState("");
  const [calendar, setCalendar] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();
  useEffect(() => {
    let live = true;
    appointmentCalendarConnected().then((c) => live && setCalendar(c), () => live && setCalendar(false));
    return () => {
      live = false;
    };
  }, []);
  const field = "h-10 rounded-lg border border-line bg-white px-3 text-base text-ink outline-none focus:border-navy sm:text-sm";
  const save = () =>
    start(async () => {
      setError(null);
      const res = await bookCardAppointment(o.contactId, o.contactName, new Date(when).getTime(), mode, note);
      if (!res.task) return setError(res.error ?? "Couldn't book it");
      if (res.error) setError(res.error);
      onBooked(res.task);
    });
  return (
    <div className="mb-3 space-y-2 rounded-lg bg-canvas/70 p-3">
      <div className="flex flex-wrap gap-2">
        <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} aria-label="Appointment date and time" className={`${field} min-w-0 flex-1`} />
        <select value={mode} onChange={(e) => setMode(e.target.value as "in-person" | "phone")} aria-label="How you'll meet" className={field}>
          <option value="in-person">In person</option>
          <option value="phone">Over the phone</option>
        </select>
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" className={`${field} w-full`} />
      {calendar === false && (
        <p className="text-xs text-muted">
          Google Calendar isn&apos;t connected, so this saves as a GHL task only.{" "}
          <a href={`/api/auth/google/calendar?back=${encodeURIComponent(pathname)}`} className="font-medium text-navy underline underline-offset-2">
            Connect calendar
          </a>
        </p>
      )}
      {error && <p className="text-xs text-[#9B3B33]">{error}</p>}
      <div className="flex justify-end gap-2">
        <button onClick={onCancel} className="h-9 rounded-lg px-3 text-sm font-medium text-muted hover:text-ink">
          Cancel
        </button>
        <button onClick={save} disabled={!when || saving} className="h-9 rounded-lg bg-navy px-3.5 text-sm font-medium text-white hover:bg-navy-deep disabled:opacity-40">
          {saving ? "Booking…" : "Book appointment"}
        </button>
      </div>
    </div>
  );
}

/**
 * A lead's window (a card's texts, or a lead opened from the Dashboard): tags and notes on the left, the
 * text thread in the middle, contact info with stage and opportunity status on the right.
 */
export function TextWindow({ o, now, stages, onCall, onClose }: { o: Opp; now: number; stages: { id: string; name: string }[]; onCall: () => void; onClose: () => void }) {
  const board = useBoard();
  // Sellers: the property they're selling (the card's name in GHL), shown with a copy button.
  const address = addressTitle(o, board.key);
  const lead = useMemo(() => cardBuyer(o), [o]);
  const callLink = useCallLink();
  const [card, setCard] = useState<ContactCard | null>(null);
  // Large screens show the contact beside the texts; phones open on the conversation (tap the name for details).
  const [details, setDetails] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  // Tags and notes sit in the left panel when it's showing (large screens); otherwise they stay in the right one.
  const wide = useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia("(min-width: 1024px)");
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => true,
  );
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
  const textFrom = useTextFrom(o.contactId);
  const { messages, send, retry } = useOutbox(
    card?.texts ?? [],
    async (body) => {
      const res = await sendContactText(o.contactId, body, { from: textFrom.take(), board: board.key });
      if (!res.error) {
        const fresh = await loadContactCard(o.contactId, true);
        if (fresh.texts) setCard((prev) => (prev ? { ...prev, texts: fresh.texts } : prev));
      }
      return res;
    },
    textFrom.current,
  );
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
  // Sellers: the property (the card's name in GHL), copyable and editable in place.
  const property = <AddressCopy address={address} onSave={(v) => renameOpportunity(o.id, v, board.key)} />;
  // Investors: the entity they buy under (GHL company name), copyable like a seller's address.
  const entity = (
    <AddressCopy
      address={o.company || null}
      label="Entity"
      empty="No entity on file"
      what="entity name"
      onSave={(v) => saveContactField(o.contactId, "companyName", v, board.key)}
    />
  );
  const action = "grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-canvas hover:text-navy";
  return (
    <>
      <div className="fixed inset-0 z-[80] bg-ink/30" onClick={onClose} />
      <div className="fixed inset-x-0 top-[var(--app-top,0px)] z-[90] flex h-[var(--app-h,100dvh)] gap-3 bg-canvas md:inset-auto md:left-1/2 md:top-1/2 md:h-[min(720px,calc(100dvh-4rem))] md:w-[min(1320px,calc(100vw-3rem))] md:-translate-x-1/2 lg:left-[calc(50%+var(--rail-w)/2)] lg:w-[min(1320px,calc(100vw-var(--rail-w)-3rem))] md:-translate-y-1/2 md:rounded-xl md:p-3 md:shadow-[0_24px_60px_-16px_rgba(17,17,16,0.3)]">
        <aside className="hidden min-h-0 w-[300px] shrink-0 flex-col gap-3 overflow-y-auto overscroll-contain lg:flex">
          {/* Sellers always get the property up top, with copy; a missing address says so. */}
          {board.key === "sellers" && property}
          {board.key === "investors" && entity}
          <section className="rounded-xl border border-line bg-white p-4 shadow-[0_1px_3px_rgba(16,24,40,0.08)]">
            <div className="mb-3 flex items-center justify-between text-sm font-semibold text-ink">
              Tags
              {o.tags.length > 0 && <span className="font-medium text-muted">{o.tags.length}</span>}
            </div>
            <TagEditor tags={o.tags} onSet={(t, on) => setGhlContactTag(o.contactId, t, on, board.key)} />
          </section>
          <NotesLog b={lead} contactId={o.contactId} calls={[]} onContact={() => {}} />
        </aside>
        <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white md:rounded-xl md:border md:border-line md:shadow-[0_1px_3px_rgba(16,24,40,0.08)]">
          <div className="flex shrink-0 items-center gap-3 border-b border-line bg-white px-3 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:px-5">
            <button onClick={onClose} aria-label="Back" className="-ml-1 text-navy md:hidden">
              <Svg className="h-7 w-7">{P.back}</Svg>
            </button>
            <button onClick={() => setDetails((d) => !d)} title="Contact details" className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-navy/10 text-sm font-semibold text-navy">{initials(o.contactName) || "?"}</span>
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-semibold leading-tight">{o.contactName}</span>
                <span className="block truncate text-xs tabular-nums text-muted">{[!wide && address, o.phone && fmtPhone(o.phone), stage].filter(Boolean).join(" · ")}</span>
              </span>
            </button>
            <div className="flex shrink-0 items-center gap-0.5">
              {o.phone && (
                <a {...callLink({ phone: o.phone, contactId: o.contactId, tags: o.tags, name: o.contactName })} onClick={onCall} title="Call" aria-label="Call" className={action}>
                  <Svg className="h-[18px] w-[18px]">{P.call}</Svg>
                </a>
              )}
              <a href={o.url} target="_blank" rel="noreferrer" title="Open in GHL" aria-label="Open in GHL" className={`${action} max-sm:hidden`}>
                <GhlMark className="h-[18px] w-[18px]" />
              </a>
              <button onClick={() => setDetails((d) => !d)} title="Contact details" aria-label="Contact details" className={`${action} max-md:hidden ${details ? "md:bg-navy/[0.07] md:!text-navy" : ""}`}>
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 11v5M12 8h.01" />
                </svg>
              </button>
              <button onClick={onClose} aria-label="Close" title="Close" className="ml-1 hidden h-8 w-8 place-items-center rounded-full bg-canvas text-ink/60 transition-colors hover:bg-line hover:text-ink md:grid">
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
          <div className="shrink-0 border-t border-line px-3 pb-[calc(0.5rem+var(--sab))] pt-3">
            {card?.dnd && <div className="mb-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-xs text-amber-800">Do not disturb is on in GHL. Texts may not send.</div>}
            {o.phone && textFrom.chip}
            {o.phone ? <Composer onSend={send} placeholder={`Send SMS to ${fmtPhone(o.phone)}`} /> : <div className="rounded-xl bg-canvas px-3 py-2 text-center text-xs text-muted">No phone number on this contact</div>}
          </div>
        </section>
        {details && (
          <Details
            r={row}
            onTag={() => {}}
            picked={[]}
            known={[]}
            onClose={() => setDetails(false)}
            onStar={star}
            stages={stages}
            stageId={o.stageId}
            inLeadWindow={wide}
            top={wide ? undefined : board.key === "sellers" ? property : board.key === "investors" ? entity : undefined}
          />
        )}
      </div>
    </>
  );
}

function ActionBar({ o, onOpen, onCall }: { o: Opp; onOpen: (f: Focus) => void; onCall: () => void }) {
  const callLink = useCallLink();
  const btn = "relative grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-navy/[0.07] hover:text-navy";
  const stop = (f: Focus) => (e: React.MouseEvent) => {
    e.stopPropagation();
    onOpen(f);
  };
  const icon = (d: React.ReactNode) => <Svg className="h-[18px] w-[18px]">{d}</Svg>;
  // The red ! stays in the corner until it's cleared (click it), they're replied to, or read in GHL.
  const [cleared, setCleared] = useState(false);
  // Once the board catches up (no longer waiting), forget the clear so their next message shows the ! again.
  const flagged = o.waiting.text || o.waiting.call;
  const [wasFlagged, setWasFlagged] = useState(flagged);
  if (flagged !== wasFlagged) {
    setWasFlagged(flagged);
    if (!flagged) setCleared(false);
  }
  const waiting = { call: o.waiting.call && !cleared, text: o.waiting.text && !cleared };
  const clear = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setCleared(true);
    void clearCardAlert(o.contactId).then((r) => r.error && setCleared(false));
  };
  const alert = (tip: string) => (
    <span
      role="button"
      tabIndex={0}
      onClick={clear}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && clear(e as unknown as React.MouseEvent)}
      title={`${tip}. Click to clear`}
      aria-label={`${tip}. Clear`}
      className="absolute -right-1 -top-1 grid h-4 min-w-4 cursor-pointer place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white hover:bg-red-600"
    >
      !
    </span>
  );
  return (
    <div className="mt-2 flex items-center gap-0.5 border-t border-black/[0.07] pt-1.5" onClick={(e) => e.stopPropagation()}>
      {o.phone ? (
        <a {...callLink({ phone: o.phone, contactId: o.contactId, tags: o.tags, name: o.contactName })} onClick={onCall} title={waiting.call ? "Call back — they called and we haven't returned it" : "Call"} aria-label="Call" className={btn}>
          {icon(
            <>
              {P.call}
              <path d="M15 3.5a6 6 0 0 1 5.5 5.5M15 7a2.5 2.5 0 0 1 2 2" />
            </>,
          )}
          {waiting.call && alert("Missed call")}
        </a>
      ) : null}
      <button onClick={stop("chat")} title={waiting.text ? "They messaged and we haven't replied" : "Text"} aria-label="Text" className={btn}>
        {icon(
          <>
            <path d="M12 21a9 9 0 1 0-7.8-4.5L3 21l4.6-1.2A9 9 0 0 0 12 21Z" />
            <path d="M8.5 12h.01M12 12h.01M15.5 12h.01" />
          </>,
        )}
        {waiting.text && alert("Unreplied message")}
      </button>
      <button onClick={stop("tags")} title="Tags" aria-label="Tags" className={btn}>
        {icon(
          <>
            <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z" />
            <circle cx="7.5" cy="7.5" r="1.5" />
          </>,
        )}
        {o.tags.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-navy px-1 text-[10px] font-semibold leading-none text-white">{o.tags.length}</span>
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
    <div id={id} className="scroll-mt-4 rounded-xl border border-line bg-white p-4 shadow-[0_1px_2px_rgba(17,17,16,0.04)]">
      <div className="mb-2.5 text-sm font-semibold text-ink">{title}</div>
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
      <div className="fixed inset-0 z-[80] bg-ink/30" onClick={onClose} />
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
        className="fixed left-1/2 top-[15vh] z-[90] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 space-y-3 rounded-xl border border-line bg-white p-4 text-sm shadow-[0_24px_60px_-16px_rgba(17,17,16,0.3)]"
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
          <button disabled={pending} className="inline-flex h-9 items-center rounded-lg bg-navy px-3.5 font-medium text-white hover:bg-navy-deep disabled:opacity-50">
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
        {state === "done" && <span className="shrink-0 text-[11px] text-teal-600">Saved</span>}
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
              className={`rounded-full px-2 py-0.5 text-xs ring-1 ring-inset ${picked.includes(x) ? "bg-navy/[0.06] font-medium text-navy ring-navy/30" : "bg-white text-muted ring-line hover:text-ink"}`}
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
        <button onClick={() => setAll(true)} className="w-full py-2 text-left text-xs font-medium text-navy">
          + {empty} empty
        </button>
      )}
    </div>
  );
}
