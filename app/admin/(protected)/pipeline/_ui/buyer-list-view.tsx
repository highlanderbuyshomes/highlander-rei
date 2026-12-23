"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { BuyerHeaderTools } from "./buyer-header-tools";
import { btnPrimary, btnSecondary, card, th } from "../../_ui/look";
import type { DirectoryBuyer } from "@/lib/hub/buyer-directory";
import { ago, initials, phone as fmtPhone } from "@/lib/hub/format";
import { addBuyerDeal, refreshBuyerList, removeBuyerDeal, setBuyerVip } from "./actions";
import { PageHeader, headerIconBtn } from "../../hub-nav";
import { BoardPicker, type BoardView } from "./board-tabs";
import { GhlNotice, type GhlStatus } from "./ghl-notice";
import { useBoard, useCallLink, useGhlContactUrl } from "./board-context";
import { BuyerDialer, BuyerProfile } from "./buyer-dialer";
import { GhlMark } from "./ghl-mark";

const FUNDING = ["Cash", "Hard money", "Private money", "Conventional", "DSCR"];
const BEDS = ["1", "2", "3", "4", "5"];
const BATHS = ["1", "1.5", "2", "2.5", "3"];
/** "Closes within" choices → max days. */
const WITHIN: [string, number][] = [
  ["7 days", 7],
  ["14 days", 14],
  ["21 days", 21],
  ["30 days", 30],
];

export type Filters = { beds: string; baths: string; sqft: string; year: string; funding: string[]; within: number | null };
export const NO_FILTERS: Filters = { beds: "", baths: "", sqft: "", year: "", funding: [], within: null };

const displayName = (b: DirectoryBuyer) => b.company || b.name || (b.phone ? fmtPhone(b.phone) : "Unknown");
const person = (b: DirectoryBuyer) => b.contact || b.name || null;

function VipBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full bg-gold-soft px-1.5 py-px text-[10px] font-semibold tracking-wide text-[#8a6d1c] ring-1 ring-gold/30 ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-2.5 w-2.5" fill="currentColor" aria-hidden>
        <path d="m12 2.5 2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8Z" />
      </svg>
      VIP
    </span>
  );
}

/** Contact name on a row (opens nothing of its own; the row opens the card). */
function ContactLink({ show }: { b: DirectoryBuyer; show: string | null }) {
  return show ? <span className="font-medium">{show}</span> : null;
}

const dealCount = (b: DirectoryBuyer) => b.deals.length;
const n = (v: string) => (v.trim() === "" ? null : Number(v.replace(/,/g, "")));

/** "1-2 weeks" → 14, "10 days" → 10, "More than 3 weeks" → 999. */
function closeDays(t: string | null) {
  if (!t) return null;
  if (/more than/i.test(t)) return 999;
  const nums = [...t.matchAll(/\d+(\.\d+)?/g)].map((m) => Number(m[0]));
  if (!nums.length) return null;
  const top = Math.max(...nums);
  return /week/i.test(t) ? top * 7 : /month/i.test(t) ? top * 30 : top;
}

/** Does this buyer's buy box take a property like the one in the filters? Blank criteria = takes anything. */
export function fits(b: Pick<DirectoryBuyer, "minBeds" | "minBaths" | "minSqft" | "maxSqft" | "minYear" | "funding" | "closeTime">, f: Filters) {
  const beds = n(f.beds), baths = n(f.baths), sqft = n(f.sqft), year = n(f.year);
  if (beds !== null && b.minBeds !== null && beds < b.minBeds) return false;
  if (baths !== null && b.minBaths !== null && baths < b.minBaths) return false;
  if (sqft !== null && ((b.minSqft !== null && sqft < b.minSqft) || (b.maxSqft !== null && sqft > b.maxSqft))) return false;
  if (year !== null && b.minYear !== null && year < b.minYear) return false;
  if (f.funding.length && !f.funding.some((x) => x.toLowerCase() === (b.funding ?? "").toLowerCase())) return false;
  if (f.within !== null) {
    const d = closeDays(b.closeTime);
    if (d === null || d > f.within) return false;
  }
  return true;
}

/** Popover that closes on outside click or Escape. */
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function Svg({ children, className = "h-4 w-4" }: { children: React.ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}
const Chevron = ({ open = false }: { open?: boolean }) => (
  <Svg className={`h-3.5 w-3.5 text-muted transition-transform ${open ? "rotate-180" : ""}`}>
    <path d="m6 9 6 6 6-6" />
  </Svg>
);
const Check = () => (
  <Svg className="h-4 w-4 text-navy">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Svg>
);
const X = ({ className = "h-3 w-3" }: { className?: string }) => (
  <Svg className={className}>
    <path d="M18 6 6 18M6 6l12 12" />
  </Svg>
);

export const ICON = {
  tag: (
    <>
      <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" />
      <circle cx="7.5" cy="7.5" r="1.2" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </>
  ),
  map: (
    <>
      <path d="m9 4-6 2.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5Z" />
      <path d="M9 4v13.5M15 6.5V20" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
      <circle cx="15" cy="6" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="18" r="2" />
    </>
  ),
  bed: (
    <>
      <path d="M3 18V6M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5" />
      <circle cx="7" cy="10.5" r="1.5" />
    </>
  ),
  bath: (
    <>
      <path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Z" />
      <path d="M6 12V5.5A1.5 1.5 0 0 1 9 5.5M7 19l-1 2M17 19l1 2" />
    </>
  ),
  ruler: (
    <>
      <path d="m3 17 14-14 4 4L7 21Z" />
      <path d="m7 13 2 2M10 10l2 2M13 7l2 2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  cash: (
    <>
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6 12h.01M18 12h.01" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  phone: (
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </>
  ),
};

/** Toolbar trigger: icon + label, navy when something is chosen. */
export const trigger = (on: boolean, open: boolean) =>
  `flex h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors ${
    on ? "border-navy/30 bg-navy/[0.06] text-navy" : "border-line bg-white text-ink hover:bg-canvas"
  } ${open ? "ring-2 ring-navy/15" : ""}`;
const panel = "animate-menu-in absolute left-0 top-full z-40 mt-2 rounded-xl border border-line bg-white shadow-[0_20px_50px_-12px_rgba(17,17,16,0.25)]";

/** Pill colors per funding type. */
function fundingTone(f: string | null) {
  const v = (f ?? "").toLowerCase();
  if (v === "cash") return "bg-teal-50 text-teal-700 ring-teal-600/15";
  if (v.includes("hard")) return "bg-amber-50 text-amber-700 ring-amber-600/15";
  if (v.includes("private")) return "bg-violet-50 text-violet-700 ring-violet-600/15";
  return "bg-sky-50 text-sky-700 ring-sky-600/15";
}

export type Option = { value: string; label: string; count: number; group?: string };

/** Searchable dropdown with counts; `multi` keeps it open and toggles checkboxes. */
export function Select({
  icon,
  placeholder,
  allLabel,
  options,
  values,
  onChange,
  searchable = false,
  multi = false,
}: {
  icon: React.ReactNode;
  placeholder: string;
  allLabel: string;
  options: Option[];
  values: string[];
  onChange: (v: string[]) => void;
  searchable?: boolean;
  multi?: boolean;
}) {
  const { open, setOpen, ref } = usePopover();
  const [q, setQ] = useState("");
  const chosen = options.filter((o) => values.includes(o.value));
  const needle = q.trim().toLowerCase();
  const shown = options.filter((o) => !needle || o.label.toLowerCase().includes(needle));
  const groups = [...new Set(shown.map((o) => o.group ?? ""))];
  const pick = (v: string) => {
    if (multi && v) {
      onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
      return;
    }
    onChange(v ? [v] : []);
    setOpen(false);
    setQ("");
  };
  const label = !chosen.length ? placeholder : chosen.length === 1 ? chosen[0].label : `${chosen[0].label} +${chosen.length - 1}`;
  const row = (on: boolean) =>
    `flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${on ? "bg-navy/[0.06] font-medium text-navy" : "hover:bg-canvas"}`;
  const box = (on: boolean) => (
    <span className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border transition-colors ${on ? "border-navy bg-navy text-white" : "border-line bg-white"}`}>
      {on && (
        <Svg className="h-3 w-3">
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </Svg>
      )}
    </span>
  );

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className={trigger(values.length > 0, open)}>
        <Svg className="h-4 w-4 shrink-0 opacity-70">{icon}</Svg>
        <span className="max-w-[160px] truncate">{label}</span>
        <Chevron open={open} />
      </button>
      {open && (
        <div className={`${panel} w-72 p-1.5`}>
          {searchable && (
            <div className="relative mb-1.5">
              <Svg className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted">{ICON.search}</Svg>
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search"
                className="w-full rounded-lg bg-canvas py-2 pl-8 pr-2.5 text-base outline-none focus:ring-2 focus:ring-navy/15 sm:text-sm"
              />
            </div>
          )}
          <div className="max-h-80 overflow-y-auto">
            {!needle && (
              <button onClick={() => pick("")} className={row(!values.length)}>
                <span className="flex-1">{allLabel}</span>
                {!values.length && <Check />}
              </button>
            )}
            {groups.map((g) => (
              <div key={g}>
                {g && <div className="px-2.5 pb-1 pt-2.5 text-xs font-medium text-muted">{g}</div>}
                {shown
                  .filter((o) => (o.group ?? "") === g)
                  .map((o) => {
                    const on = values.includes(o.value);
                    return (
                      <button key={o.value} onClick={() => pick(o.value)} className={row(on)}>
                        {multi && box(on)}
                        <span className="min-w-0 flex-1 truncate">{o.label}</span>
                        {!multi && on ? <Check /> : <span className="text-xs tabular-nums text-muted">{o.count}</span>}
                      </button>
                    );
                  })}
              </div>
            ))}
            {!shown.length && <div className="px-2.5 py-3 text-sm text-muted">No matches</div>}
          </div>
          {multi && values.length > 0 && (
            <div className="mt-1.5 flex items-center justify-between border-t border-line px-1 pt-1.5">
              <button onClick={() => onChange([])} className="rounded-md px-2 py-1.5 text-sm text-muted hover:text-ink">
                Clear
              </button>
              <button onClick={() => setOpen(false)} className={`${btnPrimary} h-8 px-3`}>
                Done · {values.length}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function BuyerListView({
  buyers,
  syncedAt,
  status,
  now,
}: {
  buyers: DirectoryBuyer[];
  syncedAt: number;
  /** GHL connected and this board's pipeline found; otherwise an empty state stands in for the list. */
  status: GhlStatus;
  now: number;
}) {
  const [state, setState] = useState("");
  const [area, setArea] = useState<string[]>([]);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Call session: the picked buyers, or everyone the filters show when none are picked.
  const [dialing, setDialing] = useState<DirectoryBuyer[] | null>(null);
  // One buyer called from their card: the same call screen, smaller.
  const [calling, setCalling] = useState<DirectoryBuyer | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  // A row opens the buyer card: brief, buy box, contact.
  const [refreshing, startRefresh] = useTransition();
  const board = useBoard();
  const callLink = useCallLink();

  const states = useMemo(() => {
    const c = new Map<string, number>();
    for (const b of buyers) for (const s of b.states) c.set(s, (c.get(s) ?? 0) + 1);
    return [...c].sort((a, b) => b[1] - a[1]).map(([s, count]): Option => ({ value: s, label: s, count }));
  }, [buyers]);

  const inState = useMemo(() => buyers.filter((b) => !state || b.states.includes(state)), [buyers, state]);

  const areas = useMemo(() => {
    const c = new Map<string, number>();
    for (const b of inState) {
      for (const x of b.counties) c.set(`county:${x}`, (c.get(`county:${x}`) ?? 0) + 1);
      for (const x of b.cities) c.set(`city:${x}`, (c.get(`city:${x}`) ?? 0) + 1);
    }
    return [...c]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([k, count]): Option => {
        const [kind, name] = k.split(/:(.*)/);
        return kind === "county" ? { value: k, label: `${name} County`, count, group: "County" } : { value: k, label: name, count, group: "City" };
      });
  }, [inState]);

  const needle = q.trim().toLowerCase();
  const digits = needle.replace(/\D/g, "");
  const shown = useMemo(
    () =>
      inState
        .filter((b) => {
          if (area.length) {
            const hit = area.some((a) => {
              const [kind, name] = a.split(/:(.*)/);
              return (kind === "county" ? b.counties : b.cities).includes(name);
            });
            if (!hit) return false;
          }
          if (!fits(b, filters)) return false;
          if (!needle) return true;
          const hay = [b.company, b.name, b.contact, b.email, ...b.cities, ...b.tags].join(" ").toLowerCase();
          return hay.includes(needle) || (digits.length >= 3 && (b.phone ?? "").replace(/\D/g, "").includes(digits));
        })
        .sort((a, b) => Number(b.vip) - Number(a.vip) || dealCount(b) - dealCount(a) || Number(!!b.name || !!b.company) - Number(!!a.name || !!a.company) || b.createdAt - a.createdAt),
    [inState, area, filters, needle, digits],
  );

  const chips: { label: string; clear: () => void }[] = [
    ...(state ? [{ label: state, clear: () => (setState(""), setArea([])) }] : []),
    ...area.map((v) => ({ label: areas.find((a) => a.value === v)?.label ?? v.split(":")[1], clear: () => setArea((xs) => xs.filter((x) => x !== v)) })),
    ...(filters.beds ? [{ label: `${filters.beds} bd`, clear: () => setFilters((f) => ({ ...f, beds: "" })) }] : []),
    ...(filters.baths ? [{ label: `${filters.baths} ba`, clear: () => setFilters((f) => ({ ...f, baths: "" })) }] : []),
    ...(filters.sqft ? [{ label: `${Number(filters.sqft.replace(/,/g, "")).toLocaleString()} sqft`, clear: () => setFilters((f) => ({ ...f, sqft: "" })) }] : []),
    ...(filters.year ? [{ label: `Built ${filters.year}`, clear: () => setFilters((f) => ({ ...f, year: "" })) }] : []),
    ...filters.funding.map((x) => ({ label: x, clear: () => setFilters((f) => ({ ...f, funding: f.funding.filter((y) => y !== x) })) })),
    ...(filters.within !== null ? [{ label: `Closes ≤ ${filters.within} days`, clear: () => setFilters((f) => ({ ...f, within: null })) }] : []),
  ];
  const filterCount = [filters.beds, filters.baths, filters.sqft, filters.year].filter(Boolean).length + filters.funding.length + (filters.within !== null ? 1 : 0);

  const picked = shown.filter((b) => selected.has(b.id));
  const allOn = shown.length > 0 && picked.length === shown.length;
  const toggle = (id: string) =>
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const open = buyers.find((b) => b.id === openId) ?? null;

  return (
    <div className="min-h-screen">
      <PageHeader active="list" tools={
            <BuyerHeaderTools
              status={
                <span className="hidden text-muted sm:inline">{syncedAt ? `Synced ${ago(syncedAt, now)}` : "Syncing…"}</span>
              }
              actions={
                <>
            <button
              onClick={() => startRefresh(() => refreshBuyerList(board.key))}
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

      {(!status.connected || status.error) && !buyers.length ? (
        <GhlNotice status={status} />
      ) : (
      /* Full width with the same padding as Pipeline and Inbox, so the toolbar doesn't move between views. */
      <main className={`space-y-3 px-4 pt-4 sm:px-6 ${picked.length ? "pb-40 sm:pb-28" : "pb-5"}`}>
        <BuyerFilterBar
          view="list"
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
          preview={(f) => inState.filter((b) => fits(b, f)).length}
          q={q}
          onQ={setQ}
          right={
            <>
              {!picked.length && <ActionsMenu
                picked={picked}
                empty={`Select ${board.nounPlural} to text or email`}
                extra={!board.buyerExtras ? undefined : (close) => (
                  <button
                    onClick={() => {
                      close();
                      setDialing(picked.length ? picked : shown);
                    }}
                    disabled={!shown.length}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-semibold text-teal-700 hover:bg-teal-50 disabled:opacity-40"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
                    </svg>
                    Single Line Dialer
                    <span className="ml-auto text-xs font-normal text-muted tabular-nums">{picked.length || shown.length}</span>
                  </button>
                )}
              />}
            </>
          }
        />

        {chips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {chips.map((c) => (
              <button
                key={c.label}
                onClick={c.clear}
                className="group flex h-8 items-center gap-1.5 rounded-full border border-navy/30 bg-navy/[0.06] pl-3 pr-2 text-sm font-medium text-navy hover:border-navy/50"
              >
                {c.label}
                <span className="rounded-full p-0.5 text-muted group-hover:bg-navy/10 group-hover:text-navy">
                  <X />
                </span>
              </button>
            ))}
            <button
              onClick={() => {
                setState("");
                setArea([]);
                setFilters(NO_FILTERS);
              }}
              className="px-2 text-xs font-medium text-muted hover:text-ink"
            >
              Clear all
            </button>
          </div>
        )}

        <section className={`overflow-hidden ${card}`}>
          <div className="overflow-x-auto">
            <table className="stack w-full text-sm sm:min-w-[960px]">
              <thead className={`bg-canvas/60 text-left ${th}`}>
                <tr className="border-b border-line">
                  <th className="w-12 py-2.5 pl-4 pr-2">
                    <input
                      type="checkbox"
                      checked={allOn}
                      onChange={() => setSelected(allOn ? new Set() : new Set(shown.map((b) => b.id)))}
                      aria-label="Select all"
                    />
                  </th>
                  <th className="px-2 py-2.5 font-semibold">{board.Noun}</th>
                  <th className="px-2 py-2.5 font-semibold">State</th>
                  <th className="px-2 py-2.5 font-semibold">Funding</th>
                  <th className="px-2 py-2.5 font-semibold">Closing</th>
                  <th className="px-2 py-2.5 text-center font-semibold">Deals</th>
                  <th className="px-2 py-2.5 font-semibold">Contact</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {shown.map((b) => {
                  const on = selected.has(b.id);
                  const deals = dealCount(b);
                  const market = [...b.cities, ...b.counties.map((c) => `${c} Co.`)].slice(0, 3).join(" · ");
                  return (
                    <tr key={b.id} onClick={() => setOpenId(b.id)} className={`group cursor-pointer transition-colors ${on ? "bg-navy/[0.04]" : "hover:bg-canvas/70"}`}>
                      <td className="py-3 pl-4 pr-2 max-sm:order-first max-sm:!pt-2.5" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" checked={on} onChange={() => toggle(b.id)} aria-label={`Select ${displayName(b)}`} />
                      </td>
                      <td className="min-w-0 px-2 py-3 max-sm:basis-[calc(100%-40px)]">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy/10 text-xs font-semibold text-navy">
                            {initials(displayName(b).replace(/[()\d-]/g, "").trim() || "?")}
                          </span>
                          <div className="min-w-0">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <span className={`min-w-0 truncate font-semibold ${b.company || b.name ? "text-ink" : "text-muted"}`}>{displayName(b)}</span>
                              {b.vip && <VipBadge className="shrink-0" />}
                            </div>
                            <div className="truncate text-xs text-muted">
                              <ContactLink b={b} show={b.company ? person(b) : b.contact} />
                              {(b.company ? person(b) : b.contact) && market ? " · " : ""}
                              {market || (!(b.company ? person(b) : b.contact) ? "\u00a0" : "")}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td data-label="State" className="px-2 py-3 max-sm:!pl-[34px]">
                        {b.states.length ? (
                          <div className="flex gap-1">
                            {b.states.map((s) => (
                              <span key={s} className="rounded-md bg-ink/[0.05] px-1.5 py-0.5 text-xs font-medium text-ink/80">
                                {s}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td data-label="Funding" className="px-2 py-3">
                        {b.funding ? (
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${fundingTone(b.funding)}`}>{b.funding}</span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td data-label="Closing" className="px-2 py-3">
                        {b.closeTime ? (
                          <span className="flex items-center gap-1.5 whitespace-nowrap">
                            <Svg className="h-3.5 w-3.5 text-muted">{ICON.clock}</Svg>
                            {b.closeTime}
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td data-label="Deals" className="px-2 py-3 text-center">
                        <span
                          className={`inline-grid h-7 min-w-7 place-items-center rounded-full px-2 text-xs font-semibold tabular-nums ${
                            deals ? "bg-navy/10 text-navy" : "text-muted"
                          }`}
                        >
                          {deals}
                        </span>
                      </td>
                      <td className="px-2 py-3 max-sm:basis-full max-sm:!pl-[34px]">
                        <div className="space-y-0.5 text-xs">
                          {b.phone && (
                            <a
                              {...callLink({ phone: b.phone, contactId: b.contactId, buyerId: b.id })}
                              title="Call"
                              onClick={(e) => {
                                e.stopPropagation();
                                setCalling(b);
                              }}
                              className="group/call -ml-1 flex w-fit items-center gap-1.5 rounded-md px-1 py-0.5 tabular-nums text-ink/80 hover:bg-navy/[0.07] hover:text-navy"
                            >
                              <Svg className="h-3.5 w-3.5 text-muted group-hover/call:text-navy">{ICON.phone}</Svg>
                              {fmtPhone(b.phone)}
                            </a>
                          )}
                          {b.email && (
                            <div className="flex max-w-[240px] items-center gap-1.5 text-muted">
                              <Svg className="h-3.5 w-3.5 shrink-0">{ICON.mail}</Svg>
                              <span className="truncate">{b.email}</span>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="pr-3 text-muted/50 group-hover:text-navy max-sm:hidden">
                        <Svg className="h-4 w-4">
                          <path d="m9 6 6 6-6 6" />
                        </Svg>
                      </td>
                    </tr>
                  );
                })}
                {!shown.length && (
                  <tr>
                    <td colSpan={8} className="px-4 py-14 text-center text-muted">
                      {buyers.length
                        ? `No ${board.nounPlural} match`
                        : `Loading ${board.nounPlural} from GHL — refresh in a moment`}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-line bg-canvas/40 px-4 py-2 text-xs text-muted tabular-nums">
            {shown.length} of {buyers.length} {board.nounPlural}
          </div>
        </section>
      </main>
      )}

      <BuyerCard buyer={open} onClose={() => setOpenId(null)} onCall={board.buyerExtras ? setCalling : undefined} />
      {picked.length > 0 && (
        <SelectionBar
          picked={picked}
          total={shown.length}
          noun={picked.length === 1 ? board.noun : board.nounPlural}
          onAll={picked.length < shown.length ? () => setSelected(new Set(shown.map((b) => b.id))) : undefined}
          onClear={() => setSelected(new Set())}
          onDial={board.buyerExtras ? () => setDialing(picked) : undefined}
        />
      )}
      {dialing && <BuyerDialer buyers={dialing} onClose={() => setDialing(null)} />}
      {calling && <BuyerDialer key={calling.id} buyers={[calling]} single onClose={() => setCalling(null)} />}
    </div>
  );
}

function Section({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted">
        <Svg className="h-3.5 w-3.5">{icon}</Svg>
        {label}
      </div>
      {children}
    </div>
  );
}

/** State and County / City, for the phone Filters panel (they're their own dropdowns on bigger screens). */
type Where = { states: Option[]; state: string; onState: (v: string) => void; areas: Option[]; area: string[]; onArea: (v: string[]) => void };

export function FiltersMenu({
  value,
  onChange,
  count,
  preview,
  where,
}: {
  value: Filters;
  onChange: (f: Filters) => void;
  count: number;
  preview: (f: Filters) => number;
  where?: Where;
}) {
  const { open, setOpen, ref } = usePopover();
  const { buyerExtras, noun, nounPlural } = useBoard();
  const [areaQ, setAreaQ] = useState("");
  const whereCount = where ? (where.state ? 1 : 0) + where.area.length : 0;
  const needle = areaQ.trim().toLowerCase();
  const areaShown = where
    ? [
        ...where.areas.filter((o) => where.area.includes(o.value)),
        ...where.areas.filter((o) => !where.area.includes(o.value) && (!needle || o.label.toLowerCase().includes(needle))).slice(0, needle ? 30 : 12),
      ]
    : [];
  const set = (patch: Partial<Filters>) => onChange({ ...value, ...patch });
  const chip = (on: boolean) =>
    `h-8 rounded-full border px-3 text-sm transition-colors ${
      on ? "border-navy/30 bg-navy/[0.06] font-medium text-navy" : "border-line bg-white text-ink/75 hover:bg-canvas hover:text-ink"
    }`;
  const numberField = (k: "sqft" | "year", placeholder: string, suffix?: string) => (
    <div className="relative">
      <input
        inputMode="numeric"
        value={value[k]}
        onChange={(e) => set({ [k]: e.target.value } as Partial<Filters>)}
        placeholder={placeholder}
        className="h-10 w-full rounded-lg border border-line bg-white px-3 text-base outline-none transition focus:border-navy/40 focus:ring-2 focus:ring-navy/15 sm:text-sm"
      />
      {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">{suffix}</span>}
    </div>
  );
  const matches = preview(value);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Filters"
        className={`${trigger(count + whereCount > 0, open)} ${where ? "relative max-sm:w-9 max-sm:justify-center max-sm:px-0" : ""}`}
      >
        <Svg className="h-4 w-4 opacity-70">{ICON.sliders}</Svg>
        <span className={where ? "max-sm:hidden" : ""}>Filters</span>
        {count > 0 && <span className={`grid h-5 min-w-5 place-items-center rounded-full bg-navy px-1 text-[11px] font-semibold text-white ${where ? "max-sm:hidden" : ""}`}>{count}</span>}
        {where && count + whereCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-navy px-1 text-[10px] font-semibold text-white sm:hidden">{count + whereCount}</span>
        )}
      </button>
      {open && (
        <div className={`${panel} w-[min(380px,calc(100vw-32px))] overflow-hidden max-sm:fixed max-sm:inset-x-3 max-sm:top-[calc(env(safe-area-inset-top)+4.5rem)] max-sm:w-auto`}>
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <span className="text-sm font-semibold">Filters</span>
            <button
              onClick={() => {
                onChange(NO_FILTERS);
                if (where && window.matchMedia("(max-width: 639px)").matches) {
                  where.onState("");
                  where.onArea([]);
                }
              }}
              disabled={!count && !(whereCount && typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches)}
              className="text-sm font-medium text-muted hover:text-ink disabled:opacity-40"
            >
              Reset
            </button>
          </div>
          <div className="max-h-[60vh] space-y-5 overflow-y-auto overscroll-contain px-4 py-4">
            {where && (
              <>
                <div className="sm:hidden">
                  <Section icon={ICON.pin} label="State">
                    <div className="flex flex-wrap gap-1.5">
                      <button onClick={() => where.onState("")} className={chip(!where.state)}>
                        All
                      </button>
                      {where.states.map((o) => (
                        <button key={o.value} onClick={() => where.onState(where.state === o.value ? "" : o.value)} className={chip(where.state === o.value)}>
                          {o.label}
                        </button>
                      ))}
                    </div>
                  </Section>
                </div>
                <div className="sm:hidden">
                  <Section icon={ICON.map} label="County / City">
                    <div className="relative mb-2">
                      <Svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted">{ICON.search}</Svg>
                      <input
                        value={areaQ}
                        onChange={(e) => setAreaQ(e.target.value)}
                        placeholder="Search counties and cities"
                        className="h-10 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-base outline-none transition focus:border-navy/40 focus:ring-2 focus:ring-navy/15"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {areaShown.map((o) => {
                        const on = where.area.includes(o.value);
                        return (
                          <button key={o.value} onClick={() => where.onArea(on ? where.area.filter((x) => x !== o.value) : [...where.area, o.value])} className={chip(on)}>
                            {o.label}
                          </button>
                        );
                      })}
                      {!areaShown.length && <span className="text-sm text-muted">{needle ? "No matches" : "No areas yet"}</span>}
                    </div>
                  </Section>
                </div>
              </>
            )}
            {/* Buy-box filters: Buyers only. */}
            {buyerExtras && (
            <>
            <Section icon={ICON.bed} label="Beds">
              <div className="flex gap-1.5">
                {BEDS.map((v) => (
                  <button key={v} onClick={() => set({ beds: value.beds === v ? "" : v })} className={`${chip(value.beds === v)} flex-1`}>
                    {v === "5" ? "5+" : v}
                  </button>
                ))}
              </div>
            </Section>
            <Section icon={ICON.bath} label="Baths">
              <div className="flex gap-1.5">
                {BATHS.map((v) => (
                  <button key={v} onClick={() => set({ baths: value.baths === v ? "" : v })} className={`${chip(value.baths === v)} flex-1 px-0`}>
                    {v === "3" ? "3+" : v}
                  </button>
                ))}
              </div>
            </Section>
            <div className="grid grid-cols-2 gap-3">
              <Section icon={ICON.ruler} label="Sqft">
                {numberField("sqft", "1,500", "sqft")}
              </Section>
              <Section icon={ICON.calendar} label="Year built">
                {numberField("year", "1985")}
              </Section>
            </div>
            <Section icon={ICON.cash} label="Funding">
              <div className="flex flex-wrap gap-1.5">
                {FUNDING.map((f) => {
                  const on = value.funding.includes(f);
                  return (
                    <button key={f} onClick={() => set({ funding: on ? value.funding.filter((x) => x !== f) : [...value.funding, f] })} className={chip(on)}>
                      {f}
                    </button>
                  );
                })}
              </div>
            </Section>
            <Section icon={ICON.clock} label="Closes within">
              <div className="grid grid-cols-4 gap-1.5">
                {WITHIN.map(([label, d]) => (
                  <button key={d} onClick={() => set({ within: value.within === d ? null : d })} className={`${chip(value.within === d)} px-0`}>
                    {label}
                  </button>
                ))}
              </div>
            </Section>
            </>
            )}
          </div>
          <div className="border-t border-line bg-canvas/50 px-4 py-3">
            <button
              onClick={() => setOpen(false)}
              className="h-10 w-full rounded-lg bg-navy text-sm font-medium text-white transition hover:bg-navy-deep"
            >
              Show {matches} {matches === 1 ? noun : nounPlural}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The Buyers toolbar, the same on List View, Pipeline and Inbox: area and buy-box filters, VIP, search; `right` = view switch and actions. */
export function BuyerFilterBar({
  states,
  state,
  onState,
  areas,
  area,
  onArea,
  filters,
  onFilters,
  filterCount,
  preview,
  q,
  onQ,
  right,
  view,
}: {
  view: BoardView;
  states: Option[];
  state: string;
  onState: (v: string) => void;
  areas: Option[];
  area: string[];
  onArea: (v: string[]) => void;
  filters: Filters;
  onFilters: (f: Filters) => void;
  filterCount: number;
  preview: (f: Filters) => number;
  q: string;
  onQ: (v: string) => void;
  right: React.ReactNode;
}) {
  const { buyerExtras } = useBoard();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <BoardPicker view={view} />
      {/* Phones: State and County / City live inside Filters, which is just an icon beside search. */}
      <div className="max-sm:hidden">
        <Select icon={ICON.pin} placeholder="State" allLabel="All states" options={states} values={state ? [state] : []} onChange={(v) => onState(v[0] ?? "")} />
      </div>
      <div className="max-sm:hidden">
        <Select icon={ICON.map} placeholder="County / City" allLabel="All areas" options={areas} values={area} onChange={onArea} searchable multi />
      </div>
      {/* Elsewhere than Buyers there are no buy-box filters, so on bigger screens there's nothing left in it. */}
      <div className={`max-sm:order-1 ${buyerExtras ? "" : "sm:hidden"}`}>
        <FiltersMenu value={filters} onChange={onFilters} count={filterCount} preview={preview} where={{ states, state, onState, areas, area, onArea }} />
      </div>
      {/* Search sits on the right, next to the view toggle and Actions; full width under them on phones. */}
      <div className="relative w-full max-sm:order-3 sm:ml-auto sm:w-64">
        <Svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted">{ICON.search}</Svg>
        <input
          value={q}
          onChange={(e) => onQ(e.target.value)}
          placeholder="Search name, phone, email, tag"
          className="h-9 w-full rounded-lg border border-line bg-white pl-9 pr-3 text-base outline-none transition focus:border-navy/40 focus:ring-2 focus:ring-navy/15 sm:text-sm"
        />
      </div>
      <div className="ml-auto flex items-center gap-2 max-sm:order-2 sm:ml-0">{right}</div>
    </div>
  );
}

type Reachable = { id: string; phone: string | null; email: string | null };
const PHONE_PATH = "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z";

/**
 * What you can do with the picked buyers, pinned to the bottom while any are picked: dial them in the
 * Single Line Dialer, text, email, call (one buyer, through LeadConnector) or copy their numbers/emails.
 * Esc clears the selection.
 */
function SelectionBar({
  picked,
  total,
  noun,
  onAll,
  onClear,
  onDial,
}: {
  picked: DirectoryBuyer[];
  total: number;
  noun: string;
  /** Select everyone the filters show; left out when they already are. */
  onAll?: () => void;
  onClear: () => void;
  /** Start the Single Line Dialer on the picked buyers (Buyers only). */
  onDial?: () => void;
}) {
  const ghlUrl = useGhlContactUrl();
  const callLink = useCallLink();
  const [copied, setCopied] = useState("");
  const { open: copyOpen, setOpen: setCopyOpen, ref: copyRef } = usePopover();
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && !copyOpen && onClear();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClear, copyOpen]);

  const phones = picked.map((b) => b.phone).filter((p): p is string => !!p);
  const emails = picked.map((b) => b.email).filter((e): e is string => !!e);
  const one = picked.length === 1 ? picked[0] : null;
  // One buyer: text from GHL so it goes out on our number and is logged. Several: a group text.
  const smsHref = !phones.length ? undefined : (one && ghlUrl(one.contactId ?? null)) || (phones.length === 1 ? `sms:${phones[0]}` : `sms://open?addresses=${phones.join(",")}`);
  const call = one?.phone ? callLink({ phone: one.phone, contactId: one.contactId, buyerId: one.id }) : null;
  const copy = async (label: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopyOpen(false);
    setCopied(label);
    setTimeout(() => setCopied(""), 1600);
  };

  const action =
    "flex flex-col items-center justify-center gap-1 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium text-white/85 transition-colors hover:bg-white/10 hover:text-white aria-disabled:pointer-events-none aria-disabled:opacity-35 sm:flex-row sm:gap-2 sm:text-sm";
  const n = (x: number) => <span className="hidden rounded-full bg-white/15 px-1.5 text-[11px] tabular-nums sm:inline">{x}</span>;

  return (
    <div role="toolbar" aria-label={`${picked.length} selected`} className="fixed inset-x-3 bottom-3 z-30 sm:inset-x-auto sm:bottom-6 sm:left-1/2 sm:-translate-x-1/2 lg:ml-[38px]">
      <div className="animate-rise flex flex-col gap-2 rounded-2xl bg-navy-deep p-2 text-white shadow-[0_24px_60px_-12px_rgba(6,40,24,0.55)] ring-1 ring-black/10 sm:flex-row sm:items-center sm:gap-1">
        <div className="flex items-center gap-2 px-2 sm:pr-3">
          <span className="grid h-7 min-w-7 place-items-center rounded-full bg-gold px-2 text-sm font-semibold tabular-nums text-navy-deep">{picked.length}</span>
          <span className="whitespace-nowrap text-sm font-medium">{noun} selected</span>
          {onAll && (
            <button onClick={onAll} className="whitespace-nowrap text-sm font-medium text-gold-soft/90 underline-offset-2 hover:underline">
              Select all {total}
            </button>
          )}
          <button onClick={onClear} aria-label="Clear selection" title="Clear (Esc)" className="ml-auto grid h-8 w-8 place-items-center rounded-lg text-white/70 hover:bg-white/10 hover:text-white sm:hidden">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <span aria-hidden className="hidden h-7 w-px bg-white/15 sm:block" />

        <div className={`grid gap-1 ${onDial ? "grid-cols-5" : "grid-cols-4"} sm:flex sm:items-center`}>
          {onDial && (
            <button onClick={onDial} className="flex flex-col items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-gold px-3 py-2 text-xs font-semibold text-navy-deep transition-colors hover:bg-[#c9a63c] sm:flex-row sm:gap-2 sm:px-4 sm:text-sm">
              <Svg className="h-4 w-4">
                <path d={PHONE_PATH} />
              </Svg>
              <span className="sm:hidden">Dial</span>
              <span className="hidden sm:inline">Start dialer</span>
            </button>
          )}
          <a href={smsHref} target={one && smsHref?.startsWith("http") ? "leadconnector" : undefined} aria-disabled={!phones.length} className={action}>
            <Svg className="h-4 w-4">
              <path d="M21 12a8.5 8.5 0 0 1-12.4 7.6L3 21l1.4-5.1A8.5 8.5 0 1 1 21 12Z" />
            </Svg>
            {phones.length > 1 ? <><span className="sm:hidden">Text</span><span className="hidden sm:inline">Group text</span></> : "Text"}
            {phones.length > 1 && n(phones.length)}
          </a>
          <a href={emails.length ? `mailto:?bcc=${emails.join(",")}` : undefined} aria-disabled={!emails.length} className={action}>
            <Svg className="h-4 w-4">
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m3 7 9 6 9-6" />
            </Svg>
            Email
            {emails.length > 1 && n(emails.length)}
          </a>
          <a
            {...(call ?? { href: undefined })}
            aria-disabled={!call}
            title={call ? "Call through LeadConnector" : "Pick one buyer to call, or use the dialer for several"}
            className={action}
          >
            <Svg className="h-4 w-4">
              <path d={PHONE_PATH} />
            </Svg>
            Call
          </a>
          <div ref={copyRef} className="relative">
            <button onClick={() => setCopyOpen((o) => !o)} aria-expanded={copyOpen} aria-disabled={!phones.length && !emails.length} className={`${action} w-full`}>
              <Svg className="h-4 w-4">
                {copied ? <path d="m5 12 5 5L20 7" /> : <><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></>}
              </Svg>
              {copied ? "Copied" : "Copy"}
              <Svg className="hidden h-3 w-3 opacity-70 sm:block">
                <path d="m6 15 6-6 6 6" />
              </Svg>
            </button>
            {copyOpen && (
              <div className="animate-menu-in absolute bottom-full right-0 mb-2 w-52 rounded-xl border border-line bg-white p-1.5 text-ink shadow-[0_20px_50px_-12px_rgba(17,17,16,0.3)]">
                <button onClick={() => copy("phones", phones.map(fmtPhone).join("\n"))} disabled={!phones.length} className="flex w-full items-center rounded-lg px-2.5 py-2 text-left text-sm hover:bg-canvas disabled:opacity-40">
                  Phone numbers
                  <span className="ml-auto text-xs text-muted tabular-nums">{phones.length}</span>
                </button>
                <button onClick={() => copy("emails", emails.join(", "))} disabled={!emails.length} className="flex w-full items-center rounded-lg px-2.5 py-2 text-left text-sm hover:bg-canvas disabled:opacity-40">
                  Emails
                  <span className="ml-auto text-xs text-muted tabular-nums">{emails.length}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        <span aria-hidden className="hidden h-7 w-px bg-white/15 sm:block" />
        <button onClick={onClear} aria-label="Clear selection" title="Clear (Esc)" className="hidden h-9 w-9 place-items-center rounded-xl text-white/70 hover:bg-white/10 hover:text-white sm:grid">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

/** Gold Actions menu: text, email, call, copy numbers/emails for the picked buyers. `extra` goes on top. */
export function ActionsMenu({
  picked,
  crmUrl = () => null,
  extra,
  empty = "Select buyers first",
}: {
  picked: Reachable[];
  /** Where a single buyer opens to call/text from our number; null = no such link. */
  crmUrl?: (id: string) => string | null;
  extra?: (close: () => void) => React.ReactNode;
  empty?: string;
}) {
  const { open, setOpen, ref } = usePopover();
  const [copied, setCopied] = useState("");
  const phones = picked.map((b) => b.phone).filter((p): p is string => !!p);
  const emails = picked.map((b) => b.email).filter((e): e is string => !!e);
  // One contact: text/call from GHL (when there's a link) so it goes out on our number and is logged. Several: group text.
  const single = picked.length === 1 && phones.length === 1 ? crmUrl(picked[0].id) : null;
  const smsHref = single ?? (phones.length === 1 ? `sms:${phones[0]}` : `sms://open?addresses=${phones.join(",")}`);
  const copy = async (label: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(""), 1500);
  };
  const row = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-canvas aria-disabled:pointer-events-none aria-disabled:opacity-40";
  const count = (x: number) => <span className="ml-auto text-xs text-muted tabular-nums">{x}</span>;

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className={`${btnSecondary} px-3`}
      >
        Actions
        <Svg className="h-3.5 w-3.5">
          <path d="m6 9 6 6 6-6" />
        </Svg>
      </button>
      {open && (
        <div className="animate-menu-in absolute right-0 top-full z-40 mt-2 w-56 rounded-xl border border-line bg-white p-1.5 shadow-[0_20px_50px_-12px_rgba(17,17,16,0.25)]">
          {extra && (
            <>
              {extra(() => setOpen(false))}
              <div className="my-1 border-t border-line" />
            </>
          )}
          {!picked.length && <div className="px-2.5 py-2 text-sm text-muted">{empty}</div>}
          <a href={phones.length ? smsHref : undefined} target={single ? "_blank" : undefined} rel="noreferrer" aria-disabled={!phones.length} className={row}>
            <Svg>
              <path d="M21 12a8.5 8.5 0 0 1-12.4 7.6L3 21l1.4-5.1A8.5 8.5 0 1 1 21 12Z" />
            </Svg>
            {phones.length > 1 ? "Group text" : "Text"}
            {count(phones.length)}
          </a>
          <a href={emails.length ? `mailto:?bcc=${emails.join(",")}` : undefined} aria-disabled={!emails.length} className={row}>
            <Svg>
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="m3 7 9 6 9-6" />
            </Svg>
            Email
            {count(emails.length)}
          </a>
          <a
            href={single ?? (phones.length === 1 && picked.length === 1 ? `tel:${phones[0]}` : undefined)}
            target={single ? "_blank" : undefined}
            rel="noreferrer"
            aria-disabled={!(picked.length === 1 && phones.length === 1)}
            className={row}
            title={single ? "Opens the contact in GHL" : "Call"}
          >
            <Svg>
              <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
            </Svg>
            {single ? "Call in GHL" : "Call"}
          </a>
          <div className="my-1 border-t border-line" />
          <button onClick={() => copy("phones", phones.map(fmtPhone).join("\n"))} aria-disabled={!phones.length} className={row}>
            <Svg>
              <rect x="9" y="9" width="12" height="12" rx="2" />
              <path d="M5 15V5a2 2 0 0 1 2-2h10" />
            </Svg>
            {copied === "phones" ? "Copied" : "Copy phone numbers"}
          </button>
          <button onClick={() => copy("emails", emails.join(", "))} aria-disabled={!emails.length} className={row}>
            <Svg>
              <rect x="9" y="9" width="12" height="12" rx="2" />
              <path d="M5 15V5a2 2 0 0 1 2-2h10" />
            </Svg>
            {copied === "emails" ? "Copied" : "Copy emails"}
          </button>
        </div>
      )}
    </div>
  );
}

/** `onCall`: open the buyer dialer (Buyers only); without it the phone number just dials. */
export function BuyerCard({ buyer, onClose, onCall }: { buyer: DirectoryBuyer | null; onClose: () => void; onCall?: (b: DirectoryBuyer) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (buyer && !ref.current?.open) ref.current?.showModal();
    if (!buyer && ref.current?.open) ref.current.close();
  }, [buyer]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && ref.current?.close()}
      className="m-auto h-[min(780px,calc(100dvh-48px))] max-h-none w-[min(860px,calc(100vw-24px))] max-w-none overflow-hidden rounded-xl border border-line bg-canvas p-0 shadow-[0_24px_60px_-16px_rgba(17,17,16,0.3)] backdrop:bg-ink/30"
    >
      {buyer && <CardBody key={buyer.id} b={buyer} onClose={() => ref.current?.close()} onCall={onCall && (() => onCall(buyer))} />}
    </dialog>
  );
}

function CardBody({ b, onClose, onCall }: { b: DirectoryBuyer; onClose: () => void; onCall?: () => void }) {
  const [showDeals, setShowDeals] = useState(false);
  const [pending, start] = useTransition();
  const [vipError, setVipError] = useState<string | null>(null);
  const ghlHref = useGhlContactUrl()(b.contactId ?? null);
  const call = useCallLink()({ phone: b.phone, contactId: b.contactId, buyerId: b.id });
  const deals = dealCount(b);
  const board = useBoard();


  return (
    <div className={`flex h-full flex-col transition-opacity ${pending ? "opacity-60" : ""}`}>
      <div className="border-b border-line bg-white px-5 pb-3.5 pt-4">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-navy/10 text-sm font-semibold text-navy">
            {initials(displayName(b).replace(/[()\d-]/g, "").trim() || "?")}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-2 text-lg font-semibold leading-snug">
              <span className="truncate">{displayName(b)}</span>
              {b.vip && <VipBadge />}
            </h3>
            <div className="truncate text-sm text-muted">{[...b.cities, ...b.counties.map((c) => `${c} County`), ...b.states].join(" · ") || "No market set"}</div>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              onClick={() =>
                start(async () => {
                  const res = await setBuyerVip(b.id, !b.vip, board.key);
                  setVipError(res.error ?? null);
                })
              }
              title={b.vip ? "Remove VIP" : "Mark VIP"}
              aria-pressed={b.vip}
              className={`rounded-md p-1.5 hover:bg-canvas ${b.vip ? "text-gold" : "text-muted hover:text-gold"}`}
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill={b.vip ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden>
                <path d="m12 2.5 2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8Z" />
              </svg>
            </button>
            {ghlHref && (
              <a
                href={ghlHref}
                target="_blank"
                rel="noreferrer"
                title="Open in GHL"
                aria-label="Open in GHL"
                className="grid h-8 w-8 place-items-center rounded-full hover:bg-canvas"
              >
                <GhlMark />
              </a>
            )}
            <button onClick={onClose} aria-label="Close" title="Close" className="ml-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-canvas text-ink/60 transition-colors hover:bg-line hover:text-ink">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.25} strokeLinecap="round" aria-hidden><path d="M7 7l10 10M17 7 7 17" /></svg>
            </button>
          </div>
        </div>

        {/* One quiet line: call, email, deals with us. */}
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 pl-14 text-sm">
          {b.phone && (
            <a
              {...call}
              onClick={onCall}
              title="Call"
              className="inline-flex items-center gap-1.5 font-medium tabular-nums text-navy hover:underline"
            >
              <Svg className="h-3.5 w-3.5 text-muted">{ICON.phone}</Svg>
              {fmtPhone(b.phone)}
            </a>
          )}
          {b.email && (
            <a href={`mailto:${b.email}`} className="inline-flex min-w-0 max-w-full items-center gap-1.5 font-medium text-navy hover:underline">
              <Svg className="h-3.5 w-3.5 shrink-0 text-muted">{ICON.mail}</Svg>
              <span className="truncate">{b.email}</span>
            </a>
          )}
          <button onClick={() => setShowDeals((s) => !s)} className="inline-flex items-center gap-1 text-muted hover:text-navy">
            <span className="font-semibold tabular-nums text-ink">{deals}</span> {deals === 1 ? "deal" : "deals"} closed
            <Svg className={`h-3.5 w-3.5 transition-transform ${showDeals ? "rotate-180" : ""}`}>
              <path d="m6 9 6 6 6-6" />
            </Svg>
          </button>
        </div>
        {vipError && <p className="mt-2 pl-14 text-xs text-[#9B3B33]">VIP didn&apos;t reach GHL: {vipError}</p>}
      </div>

      {showDeals && (
        <div className="border-b border-line bg-white px-5 pb-3">
          <div className="rounded-xl bg-canvas p-3">
          {b.deals.length > 0 ? (
            <ul className="divide-y divide-line">
              {b.deals.map((d) => (
                <li key={d.id} className="group flex items-center gap-3 py-1.5 text-sm">
                  <span className="min-w-0 flex-1 truncate">{d.address}</span>
                  {d.closedOn && (
                    <span className="text-xs tabular-nums text-muted">
                      {new Date(`${d.closedOn}T12:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    </span>
                  )}
                  <button
                    onClick={() => start(() => removeBuyerDeal(d.id))}
                    aria-label="Remove"
                    className="text-muted opacity-0 hover:text-red-600 group-hover:opacity-100 max-sm:opacity-100"
                  >
                    <Svg className="h-3.5 w-3.5">
                      <path d="M18 6 6 18M6 6l12 12" />
                    </Svg>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="py-1 text-sm text-muted">No deals yet</div>
          )}
          <AddDeal onAdd={(a, d) => start(() => addBuyerDeal(b.id, a, d))} />
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        <BuyerProfile b={b} />
      </div>
    </div>
  );
}

function AddDeal({ onAdd }: { onAdd: (address: string, date: string) => void }) {
  const [address, setAddress] = useState("");
  const [date, setDate] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!address.trim()) return;
        onAdd(address, date);
        setAddress("");
        setDate("");
      }}
      className="mt-2 flex flex-wrap gap-2"
    >
      <input
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        placeholder="Address"
        className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-white px-3 text-base outline-none focus:border-navy/40 sm:text-sm"
      />
      <input
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
        className="h-9 rounded-lg border border-line bg-white px-2 text-sm outline-none focus:border-navy/40"
      />
      <button className={btnPrimary}>Add</button>
    </form>
  );
}
