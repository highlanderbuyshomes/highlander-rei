"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { btnPrimary, btnSecondary, card, cardHead, cardTitle, chip, errBox, field, fieldLabel, okBox, pill } from "../_ui/look";
import type { BuyBox } from "../pipeline/_ui/dialer-shared";
import { BoardProvider } from "../pipeline/_ui/board-context";
import { TextWindow } from "../pipeline/_ui/pipeline-view";
import type { BuyerCardData } from "./home-actions";
import type { NO_EXTRAS } from "@/lib/homes/store";

type Extras = typeof NO_EXTRAS;
import { buyerCard, clearHomeHearts, homePortalLink, resetHomeActivity, setHomeContact, saveHomeBuyBox, sendHomes, setHomeAlerts, setHomeChannel, setHomeTextFrom } from "./home-actions";

type Frequency = "twice_weekly" | "instant" | "daily" | "off";
type Channel = "email" | "text";
type Listing = { mls: string | null; address: string | null; price: number | null; status: string; link: string; photo?: string | null; facts?: string };

export type ActivityRow = Listing & { buyerId: string; name: string; kind: "view" | "save" | "pass" | "open" | "share"; at: string };

export type HomeAlertRow = {
  id: string;
  name: string;
  email: string;
  phone: string;
  /** True when the email / phone was changed here (alerts only; the GHL contact keeps its own). */
  custom: { email: boolean; phone: boolean };
  /** Buyers-pipeline stage (Lender Hand Off, Buyer Search, Offers, Under Contract). */
  stage: string;
  search: string;
  ready: boolean;
  box: BuyBox;
  contactId: string | null;
  extras: Extras;
  portal: null | {
    alerts: Frequency;
    channels: Channel[];
    lastSeenAt: string | null;
    lastAlertAt: string | null;
    views: number;
    /** Times they opened their page. */
    visits: number;
    saved: number;
    passed: number;
    link: string;
    hearts: (Listing & { mls: string; at: string | null })[];
    viewed: (Listing & { mls: string; at: string; count: number })[];
    /** Homes shared from the page (by the buyer, or by someone on their link: who). */
    shares: (Listing & { mls: string; at: string; who: string | null })[];
    /** When the buyer gave their phone and email on their page. */
    optedInAt: string | null;
    /** When Steven last cleared their hearts (newer hearts are new). */
    heartsSeenAt: string | null;
    /** Hearts, shares and views (theirs and their link's people's), newest first: for the week filter. kept: still hearted. */
    timeline: { mls: string; kind: "view" | "save" | "share"; at: string; who: string | null; kept: boolean }[];
    /** Each home in the timeline. */
    homes: Record<string, Listing & { mls: string }>;
    /** People the buyer shared the link with who opted in (each also a GHL contact). */
    members: { id: string; name: string; phone: string; email: string; inGhl: boolean; createdAt: string; lastSeenAt: string | null; passed: number; hearts: (Listing & { mls: string; at: string | null })[] }[];
  };
};

const FREQ: { key: Frequency; label: string; full: string }[] = [
  { key: "off", label: "Off", full: "Off" },
  { key: "twice_weekly", label: "2× week", full: "Twice a week" },
  { key: "daily", label: "Daily", full: "Daily" },
  { key: "instant", label: "Instant", full: "Instant" },
];

const ago = (iso: string | null) => {
  if (!iso) return "Never";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return `${Math.round(m / 1440)}d ago`;
};
/** Did something on their page in the last 5 minutes. */
const activeNow = (iso: string | null) => !!iso && Date.now() - Date.parse(iso) < 5 * 60_000;
const money = (n: number | null) => (n == null ? "" : n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1000)}K`);

const VERB: Record<ActivityRow["kind"], string> = { save: "hearted", view: "viewed", pass: "passed on", open: "opened their page", share: "shared" };

function KindIcon({ kind }: { kind: ActivityRow["kind"] }) {
  const tone = kind === "save" ? "bg-rose-50 text-rose-600" : kind === "view" ? "bg-navy/[0.07] text-navy" : kind === "pass" ? "bg-ink/[0.05] text-muted" : "bg-teal-500/10 text-teal-700";
  return (
    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${tone}`} aria-hidden>
      <svg width="15" height="15" viewBox="0 0 24 24" fill={kind === "save" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {kind === "save" && <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />}
        {kind === "view" && (
          <>
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
          </>
        )}
        {kind === "pass" && <path d="M18 6 6 18M6 6l12 12" />}
        {kind === "open" && <path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" />}
        {kind === "share" && <path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />}
      </svg>
    </span>
  );
}

const prettyNumber = (n: string) => n.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");

/** Pick the number texts come from: a clean list (name over number, check on the one in use). */
function NumberPicker({ value, numbers, disabled, onPick }: { value: string | null; numbers: { number: string; label: string }[]; disabled?: boolean; onPick: (n: string) => void }) {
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
  const cur = numbers.find((n) => n.number === value);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled || !numbers.length}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-11 w-full items-center gap-3 rounded-lg border bg-white px-3 text-left transition-colors disabled:opacity-60 ${open ? "border-navy/40 ring-2 ring-navy/15" : "border-line hover:border-navy/30"}`}
      >
        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${cur ? "bg-navy/[0.07] text-navy" : "bg-amber-50 text-amber-600"}`} aria-hidden>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </svg>
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          {cur ? (
            <>
              <span className="block truncate text-sm font-medium text-ink">{cur.label || "Telnyx number"}</span>
              <span className="block text-xs tabular-nums text-muted">{prettyNumber(cur.number)}</span>
            </>
          ) : (
            <span className="block text-sm text-muted">{numbers.length ? "Pick a number" : "No Telnyx numbers"}</span>
          )}
        </span>
        <svg className={`shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <ul role="listbox" className="absolute left-0 right-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-[0_16px_40px_-10px_rgba(16,24,40,0.28)]">
          {numbers.map((n) => {
            const on = n.number === value;
            return (
              <li key={n.number}>
                <button
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => {
                    setOpen(false);
                    if (!on) onPick(n.number);
                  }}
                  className={`flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-canvas ${on ? "bg-navy/[0.04]" : ""}`}
                >
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-sm font-medium text-ink">{n.label || "Telnyx number"}</span>
                    <span className="block text-xs tabular-nums text-muted">{prettyNumber(n.number)}</span>
                  </span>
                  {on && <span className="text-sm text-navy">✓</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

const num = (n: number | null) => (n == null ? "" : n.toLocaleString("en-US"));
const range = (lo: number | null, hi: number | null, f: (n: number) => string) =>
  lo != null && hi != null ? `${f(lo)}–${f(hi)}` : lo != null ? `${f(lo)}+` : hi != null ? `Up to ${f(hi)}` : "Any";
const RETAIL_TYPES = ["Single family", "Townhome", "Condo", "Mobile home"];
/** "Mobile home", "Manufactured", "Mfg/Mobile Housing"… */
const isMobileType = (t: string) => /mobile|manufactured|mfg|modular|pre-?fab/i.test(t);

function Toggle<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={label}>
      {options.map(([k, l]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => onChange(k)} className={chip(value === k)}>
          {l}
        </button>
      ))}
    </div>
  );
}

/** A round icon button that opens a floating card (closes on outside click or Escape). */
function IconPop({ label, icon, badge, tone = "plain", disabled, width = "w-80", modal, children }: { label: string; icon: React.ReactNode; badge?: number; tone?: "plain" | "on" | "rose"; disabled?: boolean; width?: string; modal?: boolean; children: (close: () => void) => React.ReactNode }) {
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
  const tones = { plain: "border-line bg-white text-muted hover:text-ink", on: "border-navy/20 bg-navy/[0.06] text-navy hover:bg-navy/[0.1]", rose: "border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100" };
  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" aria-label={label} title={label} aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={() => setOpen((o) => !o)} className={`relative grid h-9 w-9 place-items-center rounded-full border transition-colors disabled:opacity-50 ${tones[tone]} ${open ? "ring-2 ring-navy/15" : ""}`}>
        {icon}
        {badge ? <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ink px-1 text-[10px] font-semibold tabular-nums text-white">{badge}</span> : null}
      </button>
      {open && modal && (
        // A big card in the middle of the screen (too wide to hang off a small icon).
        <div onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)} className="fixed inset-0 z-40 flex items-start justify-center overflow-y-auto bg-ink/25 p-4 pt-[6vh] sm:p-8 sm:pt-[8vh]">
          <div role="dialog" aria-label={label} className="w-full max-w-5xl overflow-hidden rounded-2xl border border-line bg-white text-ink shadow-[0_30px_80px_-20px_rgba(16,24,40,0.45)]">
            {children(() => setOpen(false))}
          </div>
        </div>
      )}
      {open && !modal && (
        <div role="dialog" aria-label={label} className={`absolute right-0 z-30 mt-2 ${width} max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-line bg-white text-ink shadow-[0_16px_40px_-10px_rgba(16,24,40,0.28)]`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

const Svg = ({ children, fill = "none" }: { children: React.ReactNode; fill?: string }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);
const HOME = <path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" />;
const HEART = <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />;
const PULSE = <path d="M22 12h-4l-3 9L9 3l-3 9H2" />;

const popHead = "flex items-center justify-between gap-2 border-b border-line px-4 py-2.5";
const popTitle = "text-xs font-semibold uppercase tracking-wide text-muted";

/** The buy box, read-only, in the home icon's card. */
function BuyBoxCard({ box, extras: x, ready, onEdit, title = "Buy box" }: { box: BuyBox; extras: Extras; ready: boolean; onEdit?: () => void; title?: string }) {
  const rows: [string, string][] = [
    ["Where", box.areas.length ? box.areas.join(", ") : "Add a city or county"],
    ["Price", range(box.priceMin, box.priceMax, (n) => money(n))],
    ["Beds", range(box.minBeds, x.bedsMax, String)],
    ["Baths", range(box.minBaths, x.bathsMax, String)],
    ["Sq ft", range(box.minSqft, box.maxSqft, num)],
  ];
  if (x.lotMin != null || x.lotMax != null) rows.push(["Lot (sq ft)", range(x.lotMin, x.lotMax, num)]);
  if (box.minYear != null) rows.push(["Built", `${box.minYear}+`]);
  if (box.propertyTypes.length) rows.push(["Type", box.propertyTypes.join(", ")]);
  if (box.propertyTypes.some(isMobileType)) {
    const rent = x.land !== "owned" && (x.lotRentMin != null || x.lotRentMax != null) ? ` ${range(x.lotRentMin, x.lotRentMax, (n) => money(n))}/mo` : "";
    rows.push(["Land", x.land === "owned" ? "Owns the land" : x.land === "lot_rent" ? `Lot rent${rent}` : `Owned or lot rent${rent}`]);
  }
  if (x.stories !== "any") rows.push(["Stories", x.stories === "single" ? "1 story" : "2+ story"]);
  if (x.garageMin != null) rows.push(["Garage", `${x.garageMin}+ spaces`]);
  if (x.hoa === "none") rows.push(["HOA", "No HOA"]);
  else if (x.hoaMax != null) rows.push(["HOA", `Up to ${money(x.hoaMax)}/mo`]);
  const musts = [x.pool && "Pool", x.rvGate && "RV gate", x.carport && "Carport"].filter(Boolean);
  if (musts.length) rows.push(["Must have", musts.join(", ")]);
  return (
    <>
      <div className={popHead}>
        <span className={popTitle}>{title}</span>
        {onEdit && (
          <button type="button" onClick={onEdit} className="text-xs font-medium text-navy hover:underline">
            Edit
          </button>
        )}
      </div>
      <dl className="divide-y divide-line px-4">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-4 py-2 text-sm">
            <dt className="shrink-0 text-muted">{k}</dt>
            <dd className={`min-w-0 text-right font-medium ${k === "Where" && !ready ? "text-amber-700" : v === "Any" ? "text-muted" : "text-ink"}`}>{v}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

/** One home in a floating list: address, price and status, opening their page's view of it. */
function HomeLine({ h, right }: { h: Listing; right: React.ReactNode }) {
  return (
    <li>
      <a href={h.link} target="_blank" rel="noopener" className="flex items-center gap-3 px-4 py-2.5 hover:bg-canvas">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-ink">{h.address ?? `MLS #${h.mls}`}</span>
          <span className="block text-xs text-muted">{[h.price != null ? money(h.price) : null, h.status && h.status !== "Active" ? h.status : null].filter(Boolean).join(" · ") || "\u00a0"}</span>
        </span>
        <span className="shrink-0 text-right text-xs text-muted">{right}</span>
      </a>
    </li>
  );
}

type Portal = NonNullable<HomeAlertRow["portal"]>;

/** One home as a photo tile, with what the buyer did with it. */
function HomeTile({ h, tags }: { h: Listing; tags: React.ReactNode }) {
  return (
    <a href={h.link} target="_blank" rel="noopener" className="group block overflow-hidden rounded-xl border border-line bg-white transition hover:border-ink/25 hover:shadow-sm">
      <div className="relative aspect-[4/3] bg-canvas">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {h.photo ? <img src={h.photo} alt="" loading="lazy" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-xs text-muted">No photo</div>}
        <div className="absolute left-2 top-2 flex flex-wrap gap-1">{tags}</div>
      </div>
      <div className="px-3 py-2.5">
        <div className="text-sm font-semibold tabular-nums text-ink">{h.price != null ? money(h.price) : "—"}</div>
        <div className="truncate text-xs text-ink/80">{h.address ?? `MLS #${h.mls}`}</div>
        {h.facts && <div className="truncate text-xs text-muted">{h.facts}</div>}
      </div>
    </a>
  );
}

const Tag = ({ tone, children }: { tone: "rose" | "navy" | "teal"; children: React.ReactNode }) => (
  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold shadow-sm ${tone === "rose" ? "bg-rose-600 text-white" : tone === "navy" ? "bg-navy text-white" : "bg-teal-600 text-white"}`}>{children}</span>
);

type Kind = "save" | "share" | "view";
const KIND_LABEL: Record<Kind, string> = { save: "Hearted", share: "Shared", view: "Viewed" };
const WEEK = 7 * 24 * 3_600_000;

/** "Dec 22 – 28" for a week that ends `end` ms ago-ish. */
const weekLabel = (i: number, now: number) => {
  if (i === 0) return "This week";
  if (i === 1) return "Last week";
  const f = (d: number) => new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${f(now - (i + 1) * WEEK + 86_400_000)} – ${f(now - i * WEEK)}`;
};

/** The filter icon's menu: which week, and which of hearted / shared / viewed. */
function ActivityFilter({ weeks, week, setWeek, kinds, setKinds, now }: { weeks: number; week: number | null; setWeek: (w: number | null) => void; kinds: Kind[]; setKinds: (k: Kind[]) => void; now: number }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);
  const active = week != null || kinds.length < 3;
  const opt = "flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm hover:bg-canvas";
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className={`flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition ${active ? "border-navy/30 bg-navy/[0.06] text-navy" : "border-line text-muted hover:text-ink"}`}>
        <Svg><path d="M3 5h18M6 12h12M10 19h4" /></Svg>
        {week == null ? "All time" : weekLabel(week, now)}
        {kinds.length < 3 && ` · ${kinds.map((k) => KIND_LABEL[k]).join(", ") || "None"}`}
      </button>
      {open && (
        <div className="absolute right-0 z-10 mt-2 w-60 rounded-xl border border-line bg-white p-2 shadow-[0_16px_40px_-10px_rgba(16,24,40,0.28)]">
          <div className="px-2.5 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Show</div>
          {(["save", "share", "view"] as Kind[]).map((k) => (
            <button key={k} type="button" onClick={() => setKinds(kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k])} className={opt}>
              {KIND_LABEL[k]}
              <span className={`grid h-4 w-4 place-items-center rounded border text-[10px] ${kinds.includes(k) ? "border-navy bg-navy text-white" : "border-line"}`}>{kinds.includes(k) ? "✓" : ""}</span>
            </button>
          ))}
          <div className="mt-1 border-t border-line px-2.5 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Week</div>
          <div className="max-h-56 overflow-y-auto">
            {[null, ...Array.from({ length: weeks }, (_, i) => i)].map((w) => (
              <button key={w ?? "all"} type="button" onClick={() => { setWeek(w); setOpen(false); }} className={`${opt} ${w === week ? "font-semibold text-navy" : ""}`}>
                {w == null ? "All time" : weekLabel(w, now)}
                {w === week && <span>✓</span>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Everything a buyer did on their page: what they love (hearts, and homes they keep reopening or shared),
 * what they keep coming back to, and what they sent to someone. The filter narrows it to a week and to
 * hearted / shared / viewed, to see what they're into lately.
 */
function ActivityPanel({ name, p, live, onClose }: { name: string; p: Portal; live: boolean; onClose: () => void }) {
  const first = name.split(" ")[0];
  const [now] = useState(() => Date.now());
  const [week, setWeek] = useState<number | null>(null);
  const [kinds, setKinds] = useState<Kind[]>(["save", "share", "view"]);
  const oldest = p.timeline.length ? Date.parse(p.timeline[p.timeline.length - 1].at) : now;
  const weeks = Math.max(1, Math.min(26, Math.ceil((now - oldest) / WEEK)));
  const inWeek = (at: string) => week == null || (now - Date.parse(at) >= week * WEEK && now - Date.parse(at) < (week + 1) * WEEK);
  const tl = p.timeline.filter((t) => inWeek(t.at) && kinds.includes(t.kind));

  const home = (m: string) => p.homes[m] ?? { mls: m, address: `MLS #${m}`, price: null, status: "", link: "#" };
  const views = new Map<string, { count: number; at: string }>();
  const hearts = new Map<string, { at: string; who: string | null }>();
  const shares: { mls: string; at: string; who: string | null }[] = [];
  for (const t of tl) {
    if (t.kind === "view") views.set(t.mls, { count: (views.get(t.mls)?.count ?? 0) + 1, at: views.get(t.mls)?.at ?? t.at });
    if (t.kind === "save" && t.kept && !hearts.has(t.mls)) hearts.set(t.mls, { at: t.at, who: t.who });
    if (t.kind === "share") shares.push({ mls: t.mls, at: t.at, who: t.who });
  }
  const sharedCount = new Map<string, number>();
  for (const s of shares) sharedCount.set(s.mls, (sharedCount.get(s.mls) ?? 0) + 1);
  // Strongest signal first: a heart, each share, then each extra look.
  const score = (m: string) => (hearts.has(m) ? 5 : 0) + (sharedCount.get(m) ?? 0) * 4 + Math.max(0, (views.get(m)?.count ?? 0) - 1) * 2;
  const loves = [...new Set([...hearts.keys(), ...sharedCount.keys(), ...views.keys()])].filter((m) => score(m) > 0).sort((a, b) => score(b) - score(a)).slice(0, 8);
  const comeBack = [...views].sort((a, b) => b[1].count - a[1].count || b[1].at.localeCompare(a[1].at));
  const tagsFor = (m: string) => (
    <>
      {hearts.has(m) && <Tag tone="rose">♥ Hearted</Tag>}
      {(views.get(m)?.count ?? 0) > 1 && <Tag tone="navy">{views.get(m)!.count} views</Tag>}
      {sharedCount.has(m) && <Tag tone="teal">Shared{sharedCount.get(m)! > 1 ? ` ×${sharedCount.get(m)}` : ""}</Tag>}
    </>
  );
  const stats: [string, string | number][] = [
    ["Last visit", live ? "Now" : p.lastSeenAt ? ago(p.lastSeenAt) : "Never"],
    ["Visits", p.visits],
    ["Viewed", views.size],
    ["Hearted", hearts.size],
    ["Shared", shares.length],
    ["Not for me", p.passed],
  ];
  const col = "min-w-0 rounded-xl border border-line";
  const period = week == null ? "" : ` ${weekLabel(week, now).toLowerCase()}`;
  return (
    <div>
      <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
        <div className="min-w-0">
          <div className="text-lg font-semibold text-ink">{name}&apos;s activity</div>
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
            {stats.map(([k, v]) => (
              <span key={k}>
                {k} <span className={`font-semibold tabular-nums ${k === "Last visit" && live ? "text-emerald-600" : "text-ink"}`}>{v}</span>
              </span>
            ))}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ActivityFilter weeks={weeks} week={week} setWeek={setWeek} kinds={kinds} setKinds={setKinds} now={now} />
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-canvas hover:text-ink">
            <Svg><path d="M18 6 6 18M6 6l12 12" /></Svg>
          </button>
        </div>
      </div>
      <div className="max-h-[72vh] space-y-6 overflow-y-auto px-6 py-5">
        <section>
          <h3 className="mb-3 text-sm font-semibold text-ink">What {first} really likes{period}</h3>
          {loves.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{loves.map((m) => <HomeTile key={m} h={home(m)} tags={tagsFor(m)} />)}</div>
          ) : (
            <div className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">{week == null ? "Nothing stands out yet. Hearts, shares and homes they reopen show up here." : "Nothing in this week."}</div>
          )}
        </section>
        <div className="grid gap-4 lg:grid-cols-3">
          {kinds.includes("view") && (
            <section className={col}>
              <div className={popHead}>
                <span className={popTitle}>Keeps coming back to</span>
                <span className="text-xs text-muted">{comeBack.length}</span>
              </div>
              {comeBack.length ? (
                <ul className="max-h-80 divide-y divide-line overflow-y-auto">
                  {comeBack.map(([m, v]) => <HomeLine key={m} h={home(m)} right={<><span className={`block font-semibold ${v.count > 1 ? "text-navy" : ""}`}>{v.count} view{v.count === 1 ? "" : "s"}</span>{ago(v.at)}</>} />)}
                </ul>
              ) : emptyLine("No homes viewed.")}
            </section>
          )}
          {kinds.includes("save") && (
            <section className={col}>
              <div className={popHead}>
                <span className={popTitle}>Hearted</span>
                <span className="text-xs text-muted">{hearts.size}</span>
              </div>
              {hearts.size ? <ul className="max-h-80 divide-y divide-line overflow-y-auto">{[...hearts].map(([m, h]) => <HomeLine key={m} h={home(m)} right={<><span className="text-rose-600">♥ {ago(h.at)}</span>{h.who && <span className="block">by {h.who}</span>}</>} />)}</ul> : emptyLine("No hearts.")}
            </section>
          )}
          {kinds.includes("share") && (
            <section className={col}>
              <div className={popHead}>
                <span className={popTitle}>Shared</span>
                <span className="text-xs text-muted">{shares.length}</span>
              </div>
              {shares.length ? <ul className="max-h-80 divide-y divide-line overflow-y-auto">{shares.map((s, i) => <HomeLine key={`${s.mls}-${i}`} h={home(s.mls)} right={<>{ago(s.at)}{s.who && <span className="block">by {s.who}</span>}</>} />)}</ul> : emptyLine("Nothing shared.")}
            </section>
          )}
        </div>
        <section className={col}>
          <div className={popHead}>
            <span className={popTitle}>Also on this link</span>
            <span className="text-xs text-muted">{p.optedInAt ? `${first} opted in ${ago(p.optedInAt).toLowerCase()}` : "Not opted in yet"}</span>
          </div>
          {p.members.length ? (
            <ul className="divide-y divide-line">
              {p.members.map((m) => (
                <li key={m.id} className="px-4 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-medium text-ink">{m.name}</span>
                    <span className="shrink-0 text-xs text-muted">joined {ago(m.createdAt).toLowerCase()}</span>
                  </div>
                  <div className="truncate text-xs text-muted">{[m.phone, m.email, m.inGhl ? "in GHL" : null].filter(Boolean).join(" · ")}</div>
                  <div className="mt-0.5 text-xs text-muted">
                    <span className="text-rose-600">♥ {m.hearts.length}</span> · {m.passed} not for me{m.lastSeenAt ? ` · last seen ${ago(m.lastSeenAt).toLowerCase()}` : ""}
                  </div>
                </li>
              ))}
            </ul>
          ) : emptyLine("Nobody else yet. If they share their link, whoever opts in shows here.")}
        </section>
      </div>
    </div>
  );
}

/** All hearts with who and when, as a big card: new ones (since Steven last cleared) on top. */
function HeartsPanel({ row, p, onClose, onNote }: { row: HomeAlertRow; p: Portal; onClose: () => void; onNote: (n: { ok: boolean; text: string }) => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const all = [...p.hearts.map((h) => ({ h, who: null as string | null })), ...p.members.flatMap((m) => m.hearts.map((h) => ({ h, who: m.name })))].sort((a, b) => (b.h.at ?? "").localeCompare(a.h.at ?? ""));
  const isNew = (at: string | null) => !p.heartsSeenAt || (at ?? "") > p.heartsSeenAt;
  const fresh = all.filter((x) => isNew(x.h.at));
  const seen = all.filter((x) => !isNew(x.h.at));
  const clear = () =>
    start(async () => {
      const r = await clearHomeHearts(row.id);
      if ("error" in r) return onNote({ ok: false, text: r.error });
      onNote({ ok: true, text: `Cleared ${row.name}'s new hearts.` });
      router.refresh();
    });
  const grid = (list: typeof all, newOnes: boolean) => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {list.map(({ h, who }) => (
        <HomeTile key={`${who ?? "b"}-${h.mls}`} h={h} tags={<>{newOnes && <Tag tone="rose">New</Tag>}<Tag tone="navy">♥ {who ? who.split(" ")[0] : row.name.split(" ")[0]} · {ago(h.at)}</Tag></>} />
      ))}
    </div>
  );
  return (
    <div>
      <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
        <div className="text-lg font-semibold text-ink">{row.name}&apos;s hearts</div>
        <div className="flex shrink-0 items-center gap-2">
          {fresh.length > 0 && (
            <button type="button" onClick={clear} disabled={pending} className={btnSecondary}>
              {pending ? "Clearing…" : "Clear new"}
            </button>
          )}
          <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-canvas hover:text-ink">
            <Svg><path d="M18 6 6 18M6 6l12 12" /></Svg>
          </button>
        </div>
      </div>
      <div className="max-h-[72vh] space-y-6 overflow-y-auto px-6 py-5">
        {!all.length && <div className="rounded-xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted">No hearts yet. When {row.name.split(" ")[0]} (or someone on their link) hearts a home, it shows here.</div>}
        {fresh.length > 0 && (
          <section>
            <h3 className="mb-3 text-sm font-semibold text-ink">New</h3>
            {grid(fresh, true)}
          </section>
        )}
        {seen.length > 0 && (
          <section>
            <h3 className="mb-3 text-sm font-semibold text-muted">Seen</h3>
            {grid(seen, false)}
          </section>
        )}
      </div>
    </div>
  );
}

const emptyLine = (text: string) => <div className="px-4 py-6 text-center text-sm text-muted">{text}</div>;

function NumInput({ label, value, onChange, prefix, decimal }: { label: string; value: number | null; onChange: (v: number | null) => void; prefix?: string; decimal?: boolean }) {
  // Halves (2.5 baths) need the typed text kept as is while it's being typed ("2." isn't a number yet).
  const [text, setText] = useState(value == null ? "" : decimal ? String(value) : num(value));
  return (
    <label className="block min-w-0">
      <span className={fieldLabel}>{label}</span>
      <span className="relative block">
        {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">{prefix}</span>}
        <input
          inputMode={decimal ? "decimal" : "numeric"}
          value={decimal ? text : num(value)}
          placeholder="Any"
          onChange={(e) => {
            if (decimal) {
              const d = e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
              setText(d);
              onChange(d && d !== "." ? Number(d) : null);
              return;
            }
            const d = e.target.value.replace(/[^\d]/g, "");
            onChange(d ? Number(d) : null);
          }}
          className={`${field} tabular-nums ${prefix ? "pl-6" : ""}`}
        />
      </span>
    </label>
  );
}

/** Edit the buy box right here; saves to the buyer's GHL contact (the Buyers pipeline reads the same). */
function BuyBoxEdit({ row, onDone, onNote, bare }: { row: HomeAlertRow; onDone: () => void; onNote: (n: { ok: boolean; text: string }) => void; bare?: boolean }) {
  const router = useRouter();
  const [box, setBox] = useState<BuyBox>(row.box);
  const [ex, setEx] = useState<Extras>(row.extras);
  const setX = <K extends keyof Extras>(k: K) => (v: Extras[K]) => setEx((x) => ({ ...x, [k]: v }));
  const [area, setArea] = useState("");
  const [pending, start] = useTransition();
  const set = <K extends keyof BuyBox>(k: K) => (v: BuyBox[K]) => setBox((b) => ({ ...b, [k]: v }));
  const addArea = () => {
    const parts = area.split(",").map((a) => a.trim()).filter(Boolean);
    if (parts.length) setBox((b) => ({ ...b, areas: [...b.areas, ...parts.filter((p) => !b.areas.some((a) => a.toLowerCase() === p.toLowerCase()))] }));
    setArea("");
  };
  const save = () =>
    start(async () => {
      const typed = area.trim() ? [...box.areas, ...area.split(",").map((a) => a.trim()).filter(Boolean)] : box.areas;
      const next = { ...box, areas: typed };
      const changed = JSON.stringify(next) !== JSON.stringify(row.box);
      const r = await saveHomeBuyBox(row.id, row.contactId, changed ? next : null, row.box.areas, ex);
      if ("error" in r) return onNote({ ok: false, text: r.error });
      onNote({ ok: true, text: `Saved ${row.name}'s buy box.` });
      onDone();
      router.refresh();
    });
  const types = [...RETAIL_TYPES, ...box.propertyTypes.filter((t) => !RETAIL_TYPES.some((r) => r.toLowerCase() === t.toLowerCase()))];
  const hasType = (t: string) => box.propertyTypes.some((p) => p.toLowerCase() === t.toLowerCase());

  return (
    <div className={bare ? "space-y-5" : "space-y-4 rounded-lg border border-navy/20 bg-canvas/60 p-3"}>
      <div>
        <span className={fieldLabel}>Where</span>
        <div className={`${field} flex !h-auto min-h-9 flex-wrap items-center gap-1.5 py-1.5`}>
          {box.areas.map((a) => (
            <span key={a} className="inline-flex items-center gap-1 rounded-full bg-navy/[0.07] px-2 py-0.5 text-xs font-medium text-navy">
              {a}
              <button type="button" aria-label={`Remove ${a}`} onClick={() => set("areas")(box.areas.filter((x) => x !== a))} className="text-navy/60 hover:text-navy">
                ×
              </button>
            </span>
          ))}
          <input
            value={area}
            onChange={(e) => setArea(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addArea();
              } else if (e.key === "Backspace" && !area && box.areas.length) set("areas")(box.areas.slice(0, -1));
            }}
            onBlur={addArea}
            placeholder={box.areas.length ? "Add another" : "City, “Maricopa County” or a zip"}
            className="min-w-[8rem] flex-1 bg-transparent text-sm outline-none"
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <NumInput label="Min price" value={box.priceMin} onChange={set("priceMin")} prefix="$" />
        <NumInput label="Max price" value={box.priceMax} onChange={set("priceMax")} prefix="$" />
        <NumInput label="Built after" value={box.minYear} onChange={set("minYear")} />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <NumInput label="Min beds" value={box.minBeds} onChange={set("minBeds")} />
        <NumInput label="Max beds" value={ex.bedsMax} onChange={setX("bedsMax")} />
        <NumInput label="Min baths" value={box.minBaths} onChange={set("minBaths")} decimal />
        <NumInput label="Max baths" value={ex.bathsMax} onChange={setX("bathsMax")} decimal />
        <NumInput label="Min home sq ft" value={box.minSqft} onChange={set("minSqft")} />
        <NumInput label="Max home sq ft" value={box.maxSqft} onChange={set("maxSqft")} />
        <NumInput label="Min lot sq ft" value={ex.lotMin} onChange={setX("lotMin")} />
        <NumInput label="Max lot sq ft" value={ex.lotMax} onChange={setX("lotMax")} />
      </div>
      <div>
        <span className={fieldLabel}>Home type</span>
        <div className="flex flex-wrap gap-1.5">
          {types.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={hasType(t)}
              onClick={() => set("propertyTypes")(hasType(t) ? box.propertyTypes.filter((p) => p.toLowerCase() !== t.toLowerCase()) : [...box.propertyTypes, t])}
              className={chip(hasType(t))}
            >
              {hasType(t) ? "✓ " : ""}
              {t}
            </button>
          ))}
        </div>
        {box.propertyTypes.some(isMobileType) && (
          <div className="mt-3 space-y-3 rounded-lg border border-line bg-white/70 p-3">
            <div>
              <span className={fieldLabel}>Mobile home land</span>
              <Toggle label="Mobile home land" value={ex.land} onChange={setX("land")} options={[["any", "Either"], ["owned", "Owns the land"], ["lot_rent", "Lot rent"]]} />
            </div>
            {ex.land !== "owned" && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <NumInput label="Min lot rent / month" value={ex.lotRentMin} onChange={setX("lotRentMin")} prefix="$" />
                <NumInput label="Max lot rent / month" value={ex.lotRentMax} onChange={setX("lotRentMax")} prefix="$" />
              </div>
            )}
          </div>
        )}
      </div>
      <div className="space-y-3 border-t border-line pt-3">
        <div className="text-xs font-semibold text-ink">Must haves</div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["pool", "Pool"],
              ["rvGate", "RV gate"],
              ["carport", "Carport"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={ex[k]} onClick={() => setX(k)(!ex[k])} className={chip(ex[k])}>
              {ex[k] ? "✓ " : ""}
              {l}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <span className={fieldLabel}>Stories</span>
            <Toggle label="Stories" value={ex.stories} onChange={setX("stories")} options={[["any", "Any"], ["single", "1 story"], ["multi", "2+ story"]]} />
          </div>
          <div>
            <span className={fieldLabel}>HOA</span>
            <Toggle label="HOA" value={ex.hoa} onChange={setX("hoa")} options={[["any", "OK"], ["none", "No HOA"]]} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <NumInput label="Min garage spaces" value={ex.garageMin} onChange={setX("garageMin")} />
          {ex.hoa === "any" && <NumInput label="Max HOA / month" value={ex.hoaMax} onChange={setX("hoaMax")} prefix="$" />}
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDone} disabled={pending} className={btnSecondary}>
          Cancel
        </button>
        <button type="button" onClick={save} disabled={pending} className={btnPrimary}>
          {pending ? "Saving…" : "Save buy box"}
        </button>
      </div>
    </div>
  );
}

/** The buy box in a big card (about the dialer's size): edit on the left, what's saved now on the right. */
function BuyBoxPanel({ row, onClose, onNote }: { row: HomeAlertRow; onClose: () => void; onNote: (n: { ok: boolean; text: string }) => void }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
        <div className="text-lg font-semibold text-ink">{row.name}&apos;s buy box</div>
        <button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-canvas hover:text-ink">
          <Svg><path d="M18 6 6 18M6 6l12 12" /></Svg>
        </button>
      </div>
      <div className="grid max-h-[78vh] gap-6 overflow-y-auto px-6 py-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <BuyBoxEdit key={row.box.areas.join("|")} row={row} onDone={onClose} onNote={onNote} bare />
        <aside className="h-fit overflow-hidden rounded-xl border border-line lg:sticky lg:top-0">
          <BuyBoxCard box={row.box} extras={row.extras} ready={row.ready} title="Saved now" />
        </aside>
      </div>
    </div>
  );
}

/** The email or phone alerts go to: click to change it (just for alerts), Enter or Save to keep it. */
function ContactField({ buyerId, field, value, custom, onNote }: { buyerId: string; field: "email" | "phone"; value: string; custom: boolean; onNote: (n: { ok: boolean; text: string }) => void }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const [pending, start] = useTransition();
  const label = field === "email" ? "Email" : "Phone";
  const save = () =>
    start(async () => {
      const r = await setHomeContact(buyerId, field, draft);
      if ("error" in r) return onNote({ ok: false, text: r.error });
      setEditing(false);
      onNote({ ok: true, text: `${label} for alerts ${r.value ? `is now ${r.value}` : "cleared"}.` });
      router.refresh();
    });
  if (editing)
    return (
      <span className="inline-flex items-center gap-1.5">
        <input
          autoFocus
          type={field === "email" ? "email" : "tel"}
          value={draft}
          disabled={pending}
          placeholder={field === "email" ? "name@example.com" : "(602) 555-0100"}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") {
              setDraft(value);
              setEditing(false);
            }
          }}
          className={`${field === "email" ? "w-56" : "w-36"} h-7 rounded-md border border-navy/30 bg-white px-2 text-xs text-ink outline-none focus:ring-2 focus:ring-navy/15`}
        />
        <button type="button" onClick={save} disabled={pending} className="h-7 rounded-md bg-navy px-2 text-xs font-medium text-white disabled:opacity-50">
          {pending ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          onClick={() => {
            setDraft(value);
            setEditing(false);
          }}
          className="text-xs text-muted hover:text-ink"
        >
          Cancel
        </button>
      </span>
    );
  return (
    <button
      type="button"
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      title={`Change the ${field} alerts go to${custom ? " (changed here; the GHL contact keeps its own)" : ""}`}
      className="group inline-flex max-w-full items-center gap-1 rounded text-muted hover:text-navy"
    >
      <span className={`truncate ${value ? "" : "italic"} underline decoration-dotted decoration-line underline-offset-2 group-hover:decoration-navy/40`}>{value || `Add ${field}`}</span>
      {custom && <span className="rounded bg-navy/[0.07] px-1 text-[10px] font-medium text-navy">alerts only</span>}
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 opacity-0 group-hover:opacity-100" aria-hidden>
        <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
      </svg>
    </button>
  );
}

/** The bell: how often and how (email, text), in a menu. */
function AlertsMenu({ row, channels, disabled, onFreq, onChannel }: { row: HomeAlertRow; channels: Channel[]; disabled: boolean; onFreq: (f: Frequency) => void; onChannel: (c: Channel, on: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const alerts = row.portal?.alerts ?? "off";
  const on = alerts !== "off";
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

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Alerts for ${row.name}: ${FREQ.find((f) => f.key === alerts)?.label}`}
        title={row.ready ? `Alerts: ${FREQ.find((f) => f.key === alerts)?.full}` : "Add a city or county to the buy box first"}
        disabled={!row.ready}
        onClick={() => setOpen((o) => !o)}
        className={`grid h-9 w-9 place-items-center rounded-full border transition-colors disabled:opacity-50 ${
          on ? "border-navy/20 bg-navy/[0.06] text-navy hover:bg-navy/[0.1]" : "border-line bg-white text-muted hover:text-ink"
        }`}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          {!on && <path d="m2 2 20 20" />}
        </svg>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-1.5 w-56 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-[0_12px_32px_-8px_rgba(16,24,40,0.25)]">
          <div className="px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted">How often</div>
          {FREQ.map((f) => (
            <button
              key={f.key}
              type="button"
              role="menuitemradio"
              aria-checked={alerts === f.key}
              disabled={disabled}
              onClick={() => {
                if (alerts !== f.key) onFreq(f.key);
                setOpen(false);
              }}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-sm text-ink hover:bg-canvas disabled:opacity-50"
            >
              {f.full}
              {alerts === f.key && <span className="text-navy">✓</span>}
            </button>
          ))}
          <div className="mt-1 border-t border-line px-3 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted">Send by</div>
          {(["email", "text"] as Channel[]).map((c) => {
            const has = c === "email" ? !!row.email : !!row.phone;
            const checked = has && channels.includes(c);
            return (
              <button
                key={c}
                type="button"
                role="menuitemcheckbox"
                aria-checked={checked}
                disabled={disabled || !has}
                onClick={() => onChannel(c, !checked)}
                className="flex w-full items-center justify-between px-3 py-2 text-left text-sm text-ink hover:bg-canvas disabled:opacity-50"
              >
                <span>
                  {c === "email" ? "Email" : "Text"}
                  {!has && <span className="ml-1.5 text-xs text-muted">{c === "email" ? "no email on file" : "no phone on file"}</span>}
                </span>
                <span className={`grid h-4 w-4 place-items-center rounded border text-[10px] ${checked ? "border-navy bg-navy text-white" : "border-line"}`}>{checked ? "✓" : ""}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** The gear by the search box: a floating card with Home alerts settings (no clipping, so pickers can open). */
function SettingsPop({ warn, children }: { warn: boolean; children: (close: () => void) => React.ReactNode }) {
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
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Home alert settings"
        title="Home alert settings"
        onClick={() => setOpen((o) => !o)}
        className={`relative grid h-10 w-10 place-items-center rounded-full border transition-colors ${open ? "border-navy/20 bg-navy/[0.06] text-navy" : "border-line bg-white text-muted hover:text-ink"}`}
      >
        <Svg>
          <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
          <circle cx="12" cy="12" r="3" />
        </Svg>
        {warn && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-amber-500" aria-hidden />}
      </button>
      {open && (
        <div role="dialog" aria-label="Home alert settings" className="absolute right-0 z-30 mt-2 w-[30rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-line bg-white text-ink shadow-[0_24px_60px_-16px_rgba(16,24,40,0.35)]">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

/** One row in the gear menu: icon tile, title, a short line under it. */
function MenuItem({ icon, title, hint, danger, off, onClick }: { icon: React.ReactNode; title: string; hint: string; danger?: boolean; off: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={off}
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent"
    >
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${danger ? "bg-rose-50 text-rose-600" : "bg-navy/[0.06] text-navy"}`}>{icon}</span>
      <span className="min-w-0">
        <span className={`block text-sm font-medium ${danger ? "text-rose-600" : "text-ink"}`}>{title}</span>
        <span className="block truncate text-xs text-muted">{hint}</span>
      </span>
    </button>
  );
}

/** The gear on a buyer's card: preview their page, send a test to me, reset their activity. */
function MoreMenu({ name, disabled, busy, canPreview, canTest, testTo, canReset, onPreview, onTest, onReset }: { name: string; disabled: boolean; busy: "link" | "test" | "reset" | null; canPreview: boolean; canTest: boolean; testTo: string | null; canReset: boolean; onPreview: () => void; onTest: () => void; onReset: () => void }) {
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
  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More for ${name}`}
        title="More"
        onClick={() => setOpen((o) => !o)}
        className={`grid h-8 w-8 place-items-center rounded-full border transition-colors ${open ? "border-navy/20 bg-navy/[0.06] text-navy" : "border-line bg-white text-muted hover:text-ink"}`}
      >
        {busy ? (
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
        ) : (
          <Svg>
            <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
            <circle cx="12" cy="12" r="3" />
          </Svg>
        )}
      </button>
      {open && (
        <div role="menu" aria-label={`More for ${name}`} className="absolute bottom-full left-0 z-20 mb-2 w-72 max-w-[calc(100vw-3rem)] rounded-2xl border border-line bg-white p-1.5 shadow-[0_18px_44px_-12px_rgba(16,24,40,0.3)]">
          <MenuItem
            off={disabled || !canPreview}
            onClick={pick(onPreview)}
            title="Preview their page"
            hint={canPreview ? "Opens in a new tab · link copied" : "Needs an area in the buy box"}
            icon={
              <Svg>
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
              </Svg>
            }
          />
          <MenuItem
            off={disabled || !canTest}
            onClick={pick(onTest)}
            title="Send test to me"
            hint={testTo ? `To ${testTo}` : "Add your email or phone at the top"}
            icon={
              <Svg>
                <path d="m22 2-7 20-4-9-9-4Z" />
                <path d="M22 2 11 13" />
              </Svg>
            }
          />
          <div className="mx-2.5 my-1 border-t border-line" />
          <MenuItem
            danger
            off={disabled || !canReset}
            onClick={pick(onReset)}
            title="Reset activity"
            hint={canReset ? "Visits, views and hearts back to zero" : "Nothing to reset yet"}
            icon={
              <Svg>
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </Svg>
            }
          />
        </div>
      )}
    </div>
  );
}

/** Retail buyers' home search: who's on their page right now, what they hearted, and alerts by email and text. */
export function HomeAlertsView({
  rows,
  activity,
  defaultTestTo,
  numbers,
  textFrom,
  sampleCards,
}: {
  rows: HomeAlertRow[];
  /** Playground only: each row's pipeline card as sample data (its server actions never run there). */
  sampleCards?: Record<string, BuyerCardData>;
  activity: ActivityRow[];
  defaultTestTo: { email: string; phone: string };
  numbers: { number: string; label: string }[];
  textFrom: string | null;
  schedule: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [feed, setFeed] = useState<"all" | "save" | "view">("all");
  const [testEmail, setTestEmail] = useState(defaultTestTo.email);
  const [testPhone, setTestPhone] = useState(defaultTestTo.phone);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();
  const [deal, setDeal] = useState<BuyerCardData | null>(null);
  const [clock] = useState(() => Date.now());
  const openCard = (r: HomeAlertRow) => {
    const sample = sampleCards?.[r.id];
    if (sample) return setDeal(sample);
    const contactId = r.contactId ?? (r.id.startsWith("g:") ? r.id.slice(2) : null);
    if (!contactId) return setNote({ ok: false, text: `${r.name} isn't linked to a GHL contact.` });
    setBusy(`${r.id}:card`);
    start(async () => {
      const res = await buyerCard(contactId);
      setBusy(null);
      if ("error" in res) return setNote({ ok: false, text: res.error });
      setDeal(res);
    });
  };

  // Live: pull fresh activity every 30 seconds while this tab is open.
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), 30_000);
    return () => clearInterval(t);
  }, [router]);

  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    return rows.filter((r) => !k || `${r.name} ${r.email} ${r.phone} ${r.search} ${r.stage}`.toLowerCase().includes(k));
  }, [rows, q]);
  const feedRows = activity.filter((a) => feed === "all" || a.kind === feed);
  const live = rows.filter((r) => activeNow(r.portal?.lastSeenAt ?? null));

  const run = (id: string, label: string, fn: () => Promise<unknown>) => {
    setBusy(`${id}:${label}`);
    setNote(null);
    start(async () => {
      const r = (await fn()) as { error?: string; link?: string; homes?: number; to?: string; problems?: string[] };
      setBusy(null);
      if (r.error) return setNote({ ok: false, text: r.error });
      if (label === "link" && r.link) {
        await navigator.clipboard?.writeText(r.link).catch(() => {});
        window.open(`${r.link}?preview=1`, "_blank", "noopener");
        return;
      }
      if (r.to) setNote({ ok: true, text: `Sent to ${r.to}: ${r.homes ?? 0} homes on their page.${r.problems?.length ? ` Not sent: ${r.problems.join("; ")}.` : ""}` });
      else setNote({ ok: true, text: label === "reset" ? "Activity reset." : "Saved." });
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-xs">
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search buyers" aria-label="Search buyers" className={`${field} pl-9`} />
        </div>
        <div className="ml-auto flex items-center gap-2">
          {live.length > 0 && (
            <span
              role="status"
              aria-label={`${live.length} on their page now`}
              title={`${live.length} on their page now`}
              className="relative grid h-10 w-10 place-items-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700"
            >
              <Svg>
                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                <circle cx="12" cy="12" r="3" />
              </Svg>
              <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-white bg-emerald-600 px-1 text-[10px] font-semibold tabular-nums text-white">
                <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500 opacity-40" aria-hidden />
                <span className="relative">{live.length}</span>
              </span>
            </span>
          )}
          <SettingsPop warn={!textFrom}>
            {(close) => (
              <>
                <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
                  <div className="text-base font-semibold text-ink">Home alert settings</div>
                  <button type="button" onClick={close} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-canvas hover:text-ink">
                    <Svg><path d="M18 6 6 18M6 6l12 12" /></Svg>
                  </button>
                </div>
                <div className="space-y-5 px-5 py-5">
                  <div>
                    <span className={fieldLabel}>Texts come from</span>
                    <NumberPicker value={textFrom} numbers={numbers} disabled={!!busy} onPick={(n) => run("settings", "from", () => setHomeTextFrom(n))} />
                    {!textFrom && <p className="mt-1.5 text-xs text-amber-700">Pick a number. Until then, alerts go by email only.</p>}
                  </div>
                  <div>
                    <span className={fieldLabel}>Send tests to me at</span>
                    <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-white focus-within:border-navy/40 focus-within:ring-2 focus-within:ring-navy/15">
              <label className="flex h-11 min-w-0 items-center gap-2 px-3 ">
                <svg className="shrink-0 text-muted" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-10 6L2 7" />
                </svg>
                <input aria-label="Test emails go to" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} type="email" placeholder="Email" className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted" />
              </label>
              <label className="flex h-11 min-w-0 items-center gap-2 px-3 ">
                <svg className="shrink-0 text-muted" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <rect x="6" y="2" width="12" height="20" rx="2" />
                  <path d="M11 18h2" />
                </svg>
                <input aria-label="Test texts go to" value={testPhone} onChange={(e) => setTestPhone(e.target.value)} type="tel" placeholder="Phone" className="min-w-0 flex-1 bg-transparent text-sm tabular-nums text-ink outline-none placeholder:text-muted" />
              </label>
                    </div>
                  </div>
                </div>
              </>
            )}
          </SettingsPop>
        </div>
      </div>

      {note && <div className={note.ok ? okBox : errBox}>{note.text}</div>}

      {deal && (
        <BoardProvider board="buyers" contactBase={deal.contactBase}>
          <TextWindow
            key={deal.opp.id}
            o={deal.opp}
            now={clock}
            stages={deal.stages}
            onCall={() => {}}
            onClose={() => {
              setDeal(null);
              router.refresh();
            }}
          />
        </BoardProvider>
      )}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Buyers */}
        <div className="space-y-3">
          {shown.length === 0 ? (
            <div className={`${card} px-6 py-10 text-center text-sm text-muted`}>{q ? "No buyers match that search." : "No buyers here yet. Buyers show up once they reach Lender Hand Off (or later) on the Buyers pipeline and their buy box has a city or county."}</div>
          ) : (
            shown.map((r) => {
              const p = r.portal;
              const now = activeNow(p?.lastSeenAt ?? null);
              // New hearts (theirs and their link's people's) since the hearts were last cleared.
              const newHearts = p ? [...p.hearts, ...p.members.flatMap((m) => m.hearts)].filter((h) => !p.heartsSeenAt || (h.at ?? "") > p.heartsSeenAt).length : 0;
              const channels = p?.channels ?? ["email", "text"];
              const b = (label: string) => busy === `${r.id}:${label}`;
              return (
                <div key={r.id} className={`${card} min-w-0`}>
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-4 pt-4">
                    <div className="min-w-[11rem] flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <button
                          type="button"
                          onClick={() => openCard(r)}
                          disabled={b("card")}
                          title={`Open ${r.name}'s card`}
                          className="truncate text-left text-sm font-semibold text-ink decoration-navy/40 underline-offset-4 hover:text-navy hover:underline disabled:opacity-60"
                        >
                          {r.name}
                        </button>
                        {b("card") && <span className="h-3 w-3 animate-spin rounded-full border-2 border-navy border-t-transparent" aria-hidden />}
                        {now && (
                          <span role="status" aria-label="On their page now" title="On their page now" className="relative grid h-6 w-6 shrink-0 place-items-center rounded-full bg-emerald-50 text-emerald-700">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-white bg-emerald-500">
                              <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500 opacity-60" />
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <ContactField buyerId={r.id} field="email" value={r.email} custom={r.custom.email} onNote={setNote} />
                        <ContactField buyerId={r.id} field="phone" value={r.phone} custom={r.custom.phone} onNote={setNote} />
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                      <span className={`${pill("navy")} mr-1 max-sm:hidden`}>{r.stage}</span>
                      <IconPop label="Buy box" icon={<Svg>{HOME}</Svg>} tone={r.ready ? "plain" : "rose"} modal>
                        {(close) => <BuyBoxPanel row={r} onClose={close} onNote={setNote} />}
                      </IconPop>
                      <IconPop label={`Hearts (${newHearts} new)`} icon={<Svg fill={p?.hearts.length ? "currentColor" : "none"}>{HEART}</Svg>} tone={newHearts ? "rose" : "plain"} badge={newHearts} modal disabled={!p}>
                        {(close) => p && <HeartsPanel row={r} p={p} onClose={close} onNote={setNote} />}
                      </IconPop>
                      <IconPop label="Their activity" icon={<Svg>{PULSE}</Svg>} tone={now ? "on" : "plain"} modal disabled={!p}>
                        {(close) => p && <ActivityPanel name={r.name} p={p} live={!!now} onClose={close} />}
                      </IconPop>
                      <AlertsMenu
                        row={r}
                        channels={channels}
                        disabled={!!busy}
                        onFreq={(f) => run(r.id, "alerts", () => setHomeAlerts(r.id, f))}
                        onChannel={(c, on) => run(r.id, "channel", () => setHomeChannel(r.id, c, on))}
                      />
                    </div>
                  </div>

                  {p && (
                    <>
                      <div className="mt-3 grid grid-cols-4 divide-x divide-line border-y border-line bg-canvas/60 text-center">
                        {[
                          ["Last visit", now ? "Now" : ago(p.lastSeenAt)],
                          ["Viewed", p.views],
                          ["Hearted", p.saved],
                          ["Last sent", ago(p.lastAlertAt)],
                        ].map(([k, v]) => (
                          <div key={k} className="px-2 py-2">
                            <div className="text-[11px] text-muted">{k}</div>
                            <div className="mt-0.5 truncate text-sm font-semibold tabular-nums text-ink">{v}</div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}

                  <div className={`${p ? "" : "mt-3 border-t border-line"} flex items-center justify-between gap-2 px-4 py-2`}>
                    <MoreMenu
                      name={r.name}
                      disabled={!!busy}
                      busy={b("link") ? "link" : b("test") ? "test" : b("reset") ? "reset" : null}
                      canPreview={r.ready}
                      canTest={r.ready && !!(testEmail || testPhone)}
                      testTo={testEmail || testPhone || null}
                      canReset={!!p && (p.views > 0 || p.saved > 0 || p.passed > 0 || !!p.lastSeenAt)}
                      onPreview={() => run(r.id, "link", () => homePortalLink(r.id))}
                      onTest={() => run(r.id, "test", () => sendHomes(r.id, { email: testEmail, phone: testPhone }))}
                      onReset={() => window.confirm(`Reset ${r.name}'s activity? Visits, homes viewed, hearted and passed go back to zero. Their link and alerts stay the same.`) && run(r.id, "reset", () => resetHomeActivity(r.id))}
                    />
                    <button
                      type="button"
                      disabled={!r.ready || (!r.email && !r.phone) || !!busy}
                      onClick={() => {
                        const how = [channels.includes("email") && r.email ? `email (${r.email})` : null, channels.includes("text") && r.phone ? `text (${r.phone})` : null].filter(Boolean).join(" and ");
                        if (window.confirm(`Send ${r.name} their home page now by ${how || "email"}?`)) run(r.id, "send", () => sendHomes(r.id));
                      }}
                      title={!r.ready ? "Add a city, ZIP or county to the buy box first" : !r.email && !r.phone ? "Add an email or phone first" : undefined}
                      className={`${btnPrimary.replace("h-9", "h-8")} min-w-[5.5rem]`}
                    >
                      {b("send") ? "Sending…" : "Send"}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Live activity */}
        <aside className={`${card} lg:sticky lg:top-4`}>
          <div className={cardHead}>
            <div className="min-w-0">
              <div className={cardTitle}>Live activity</div>
            </div>
          </div>
          <div className="px-4 pt-3">
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Show">
              {(
                [
                  ["all", "All"],
                  ["save", "Hearts"],
                  ["view", "Views"],
                ] as const
              ).map(([k, l]) => (
                <button key={k} type="button" role="radio" aria-checked={feed === k} onClick={() => setFeed(k)} className={chip(feed === k)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          {feedRows.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-muted">Nothing yet. When a buyer opens their page, views a home or hearts one, it shows up here.</div>
          ) : (
            <ul className="max-h-[70vh] divide-y divide-line overflow-y-auto px-2 py-2">
              {feedRows.map((a, i) => (
                <li key={`${a.buyerId}:${a.at}:${i}`}>
                  <a href={a.link} target="_blank" rel="noopener" className="flex items-start gap-3 rounded-lg px-2 py-2.5 hover:bg-canvas">
                    <KindIcon kind={a.kind} />
                    <span className="min-w-0 flex-1 text-sm leading-snug">
                      <span className="font-medium text-ink">{a.name}</span> <span className="text-muted">{VERB[a.kind]}</span>
                      {a.address && <span className="block truncate text-ink">{a.address}</span>}
                      <span className="block text-xs text-muted">
                        {[a.price != null ? money(a.price) : null, a.status && a.status !== "Active" ? a.status : null, ago(a.at)].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
