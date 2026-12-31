"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { btnPrimary, btnSecondary, card, cardHead, cardTitle, chip, errBox, field, fieldLabel, okBox, pill, seg, segItem } from "../_ui/look";
import type { BuyBox } from "../pipeline/_ui/dialer-shared";
import type { NO_EXTRAS } from "@/lib/homes/store";

type Extras = typeof NO_EXTRAS;
import { homePortalLink, resetHomeActivity, saveHomeBuyBox, sendHomes, setHomeAlerts, setHomeChannel, setHomeTextFrom } from "./home-actions";

type Frequency = "twice_weekly" | "instant" | "daily" | "off";
type Channel = "email" | "text";
type Listing = { mls: string | null; address: string | null; price: number | null; status: string; link: string };

export type ActivityRow = Listing & { buyerId: string; name: string; kind: "view" | "save" | "pass" | "open"; at: string };

export type HomeAlertRow = {
  id: string;
  name: string;
  email: string;
  phone: string;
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
    saved: number;
    passed: number;
    link: string;
    hearts: (Listing & { mls: string })[];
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

const VERB: Record<ActivityRow["kind"], string> = { save: "hearted", view: "viewed", pass: "passed on", open: "opened their page" };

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
      </svg>
    </span>
  );
}

/** A native select that looks like the admin's inputs (its own chevron, no browser arrow). */
function Select({ value, onChange, disabled, children, label }: { value: string; onChange: (v: string) => void; disabled?: boolean; children: React.ReactNode; label: string }) {
  return (
    <div className="relative">
      <select aria-label={label} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={`${field} cursor-pointer appearance-none pr-9 disabled:cursor-default disabled:opacity-60`}>
        {children}
      </select>
      <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="m6 9 6 6 6-6" />
      </svg>
    </div>
  );
}

const num = (n: number | null) => (n == null ? "" : n.toLocaleString("en-US"));
const RETAIL_TYPES = ["Single family", "Townhome", "Condo"];

/** The buy box icon: where they buy at a glance; amber until it has an area. Opens the buy box under the header. */
function BuyBoxButton({ row, open, onClick }: { row: HomeAlertRow; open: boolean; onClick: () => void }) {
  const a = row.box.areas;
  const label = a.length ? `${a[0]}${a.length > 1 ? ` +${a.length - 1}` : ""}` : "Buy box";
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={`Buy box for ${row.name}`}
      title="Buy box"
      onClick={onClick}
      className={`inline-flex h-9 max-w-[11rem] items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
        !row.ready ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100" : open ? "border-navy/30 bg-navy/[0.1] text-navy" : "border-line bg-white text-ink hover:bg-canvas"
      }`}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0">
        <path d="M3 10.5 12 3l9 7.5V21H3z" />
        <path d="M9 21v-6h6v6" />
      </svg>
      <span className="truncate">{label}</span>
      {!row.ready && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />}
    </button>
  );
}

function Toggle<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className={`${seg} w-full`} role="radiogroup" aria-label={label}>
      {options.map(([k, l]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => onChange(k)} className={`${segItem(value === k)} flex-1 px-2`}>
          {l}
        </button>
      ))}
    </div>
  );
}

function NumInput({ label, value, onChange, prefix }: { label: string; value: number | null; onChange: (v: number | null) => void; prefix?: string }) {
  return (
    <label className="block min-w-0">
      <span className={fieldLabel}>{label}</span>
      <span className="relative block">
        {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">{prefix}</span>}
        <input
          inputMode="numeric"
          value={num(value)}
          placeholder="Any"
          onChange={(e) => {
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
function BuyBoxEdit({ row, onDone, onNote }: { row: HomeAlertRow; onDone: () => void; onNote: (n: { ok: boolean; text: string }) => void }) {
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
    <div className="space-y-4 rounded-lg border border-navy/20 bg-canvas/60 p-3">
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
        <NumInput label="Min beds" value={box.minBeds} onChange={set("minBeds")} />
        <NumInput label="Min baths" value={box.minBaths} onChange={set("minBaths")} />
        <NumInput label="Min sq ft" value={box.minSqft} onChange={set("minSqft")} />
        <NumInput label="Max sq ft" value={box.maxSqft} onChange={set("maxSqft")} />
        <NumInput label="Built after" value={box.minYear} onChange={set("minYear")} />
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
          <NumInput label="Min lot (sq ft)" value={ex.lotMin} onChange={setX("lotMin")} />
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
        title={row.ready ? "Alerts" : "Add a city or county to the buy box first"}
        disabled={!row.ready}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors disabled:opacity-50 ${
          on ? "border-navy/20 bg-navy/[0.06] text-navy hover:bg-navy/[0.1]" : "border-line bg-white text-muted hover:text-ink"
        }`}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          {!on && <path d="m2 2 20 20" />}
        </svg>
        {FREQ.find((f) => f.key === alerts)?.label}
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

/** Retail buyers' home search: who's on their page right now, what they hearted, and alerts by email and text. */
export function HomeAlertsView({
  rows,
  activity,
  defaultTestTo,
  numbers,
  textFrom,
}: {
  rows: HomeAlertRow[];
  activity: ActivityRow[];
  defaultTestTo: { email: string; phone: string };
  numbers: { number: string; label: string }[];
  textFrom: string | null;
  schedule: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [feed, setFeed] = useState<"all" | "save" | "view">("all");
  const [who, setWho] = useState<string | null>(null);
  const [testEmail, setTestEmail] = useState(defaultTestTo.email);
  const [testPhone, setTestPhone] = useState(defaultTestTo.phone);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();

  // Live: pull fresh activity every 30 seconds while this tab is open.
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), 30_000);
    return () => clearInterval(t);
  }, [router]);

  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    return rows.filter((r) => !k || `${r.name} ${r.email} ${r.phone} ${r.search} ${r.stage}`.toLowerCase().includes(k));
  }, [rows, q]);
  const feedRows = activity.filter((a) => (feed === "all" || a.kind === feed) && (!who || a.buyerId === who));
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
        return setNote({ ok: true, text: "Opened a preview of their page (your taps there aren't counted). Their link is copied." });
      }
      if (r.to) setNote({ ok: true, text: `Sent to ${r.to}: ${r.homes ?? 0} homes on their page.${r.problems?.length ? ` Not sent: ${r.problems.join("; ")}.` : ""}` });
      else setNote({ ok: true, text: label === "reset" ? "Activity reset." : "Saved." });
    });
  };

  return (
    <div className="space-y-4">
      {/* Sending: where texts come from, where tests go, and the schedule. */}
      <div className={card}>
        <div className={cardHead}>
          <div className={cardTitle}>Home alerts</div>
          {live.length > 0 && (
            <span className={pill("green")}>
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
              {live.length} on their page now
            </span>
          )}
        </div>
        <div className="grid gap-3 px-4 py-3 sm:grid-cols-3">
          <div>
            <label className={fieldLabel}>Texts come from</label>
            <Select label="Texts come from" value={textFrom ?? ""} disabled={!!busy || !numbers.length} onChange={(v) => run("settings", "from", () => setHomeTextFrom(v))}>
              <option value="">{numbers.length ? "Pick a number…" : "No Telnyx numbers"}</option>
              {numbers.map((n) => (
                <option key={n.number} value={n.number}>
                  {n.label ? `${n.label} · ` : ""}
                  {n.number.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3")}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className={fieldLabel} htmlFor="test-email">Test emails go to</label>
            <input id="test-email" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} className={field} type="email" />
          </div>
          <div>
            <label className={fieldLabel} htmlFor="test-phone">Test texts go to</label>
            <input id="test-phone" value={testPhone} onChange={(e) => setTestPhone(e.target.value)} className={field} type="tel" />
          </div>
        </div>
        {!textFrom && <div className="border-t border-line px-4 py-2.5 text-xs text-amber-700">Pick the number texts come from; until then alerts go by email only.</div>}
      </div>

      {note && <div className={note.ok ? okBox : errBox}>{note.text}</div>}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Buyers */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search buyers…" className={`${field} sm:max-w-xs`} />
            <span className="text-xs text-muted">
              {rows.length} {rows.length === 1 ? "buyer" : "buyers"} at Lender Hand Off, Buyer Search, Offers or Under Contract with a buy box
            </span>
          </div>

          {shown.length === 0 ? (
            <div className={`${card} px-6 py-10 text-center text-sm text-muted`}>{q ? "No buyers match that search." : "No buyers here yet. Buyers show up once they reach Lender Hand Off (or later) on the Buyers pipeline and their buy box has a city or county."}</div>
          ) : (
            shown.map((r) => {
              const p = r.portal;
              const now = activeNow(p?.lastSeenAt ?? null);
              const channels = p?.channels ?? ["email", "text"];
              const b = (label: string) => busy === `${r.id}:${label}`;
              return (
                <div key={r.id} className={`${card} min-w-0`}>
                  <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-4 pt-4">
                    <div className="min-w-[11rem] flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="truncate text-sm font-semibold text-ink">{r.name}</span>
                        {now && (
                          <span className={pill("green")}>
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
                            On their page now
                          </span>
                        )}
                      </div>
                      <div className="truncate text-xs text-muted">{[r.email, r.phone].filter(Boolean).join(" · ") || "No email or phone"}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`${pill("navy")} max-sm:hidden`}>{r.stage}</span>
                      {!p && <span className={`${pill("gray")} max-sm:hidden`}>No page yet</span>}
                      <BuyBoxButton row={r} open={editing === r.id} onClick={() => setEditing(editing === r.id ? null : r.id)} />
                      <AlertsMenu
                        row={r}
                        channels={channels}
                        disabled={!!busy}
                        onFreq={(f) => run(r.id, "alerts", () => setHomeAlerts(r.id, f))}
                        onChannel={(c, on) => run(r.id, "channel", () => setHomeChannel(r.id, c, on))}
                      />
                    </div>
                  </div>
                  {editing === r.id && (
                    <div className="px-4 pt-3">
                      <BuyBoxEdit row={r} onDone={() => setEditing(null)} onNote={setNote} />
                    </div>
                  )}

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
                      {p.hearts.length > 0 && (
                        <div className="px-4 pt-3">
                          <div className="mb-1.5 text-xs font-medium text-muted">Hearted</div>
                          <div className="flex flex-wrap gap-1.5">
                            {p.hearts.map((h) => (
                              <a key={h.mls} href={h.link} target="_blank" rel="noopener" className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs text-rose-800 hover:bg-rose-100">
                                <span aria-hidden>♥</span>
                                <span className="truncate">{h.address}</span>
                                {h.price != null && <span className="shrink-0 text-rose-700/70">{money(h.price)}</span>}
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  <div className={`${p && !p.hearts.length ? "" : "mt-3"} flex flex-wrap items-center gap-2 border-t border-line px-4 py-3`}>
                    <button type="button" disabled={!r.ready || !!busy} onClick={() => run(r.id, "link", () => homePortalLink(r.id))} className={btnSecondary}>
                      {b("link") ? "Opening…" : "Preview page"}
                    </button>
                    <button type="button" disabled={!r.ready || (!testEmail && !testPhone) || !!busy} onClick={() => run(r.id, "test", () => sendHomes(r.id, { email: testEmail, phone: testPhone }))} className={btnSecondary}>
                      {b("test") ? "Sending…" : "Send test to me"}
                    </button>
                    <button
                      type="button"
                      disabled={!r.ready || (!r.email && !r.phone) || !!busy}
                      onClick={() => {
                        const how = [channels.includes("email") && r.email ? `email (${r.email})` : null, channels.includes("text") && r.phone ? `text (${r.phone})` : null].filter(Boolean).join(" and ");
                        if (window.confirm(`Send ${r.name} their home page now by ${how || "email"}?`)) run(r.id, "send", () => sendHomes(r.id));
                      }}
                      className={btnPrimary}
                    >
                      {b("send") ? "Sending…" : p?.lastAlertAt ? "Send link again" : "Send to buyer"}
                    </button>
                    {p && (
                      <span className="ml-auto flex gap-3 text-xs">
                        <button type="button" onClick={() => setWho(who === r.id ? null : r.id)} className="font-medium text-navy hover:underline">
                          {who === r.id ? "All activity" : "Their activity"}
                        </button>
                        {(p.views > 0 || p.saved > 0 || p.passed > 0 || p.lastSeenAt) && (
                          <button
                            type="button"
                            disabled={!!busy}
                            onClick={() => window.confirm(`Reset ${r.name}'s activity? Visits, homes viewed, hearted and passed go back to zero. Their link and alerts stay the same.`) && run(r.id, "reset", () => resetHomeActivity(r.id))}
                            className="text-muted hover:text-ink hover:underline"
                          >
                            {b("reset") ? "Resetting…" : "Reset"}
                          </button>
                        )}
                      </span>
                    )}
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
              <div className={cardTitle}>{who ? `${rows.find((r) => r.id === who)?.name ?? "Buyer"}'s activity` : "Live activity"}</div>
              <div className="mt-0.5 text-xs text-muted">Updates every 30 seconds</div>
            </div>
            {who && (
              <button type="button" onClick={() => setWho(null)} className="text-xs font-medium text-navy hover:underline">
                Everyone
              </button>
            )}
          </div>
          <div className="px-4 pt-3">
            <div className={`${seg} w-full`}>
              {(
                [
                  ["all", "All"],
                  ["save", "Hearts"],
                  ["view", "Views"],
                ] as const
              ).map(([k, l]) => (
                <button key={k} type="button" onClick={() => setFeed(k)} className={`${segItem(feed === k)} flex-1`}>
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
