"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { btnPrimary, btnSecondary, card, cardHead, cardTitle, chip, errBox, field, fieldLabel, okBox, pill, seg, segItem } from "../_ui/look";
import { homePortalLink, resetHomeActivity, sendHomes, setHomeAlerts, setHomeChannel, setHomeTextFrom } from "./home-actions";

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

const FREQ: { key: Frequency; label: string }[] = [
  { key: "off", label: "Off" },
  { key: "twice_weekly", label: "2× week" },
  { key: "daily", label: "Daily" },
  { key: "instant", label: "Instant" },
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

/** Retail buyers' home search: who's on their page right now, what they hearted, and alerts by email and text. */
export function HomeAlertsView({
  rows,
  activity,
  defaultTestTo,
  numbers,
  textFrom,
  schedule,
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
          <div className="min-w-0">
            <div className={cardTitle}>Home alerts</div>
            <div className="mt-0.5 text-xs text-muted">
              Each buyer&apos;s buy box becomes a private page on stevenculebro.com. Twice a week ({schedule}, Arizona time) they get their link by email and text, with what&apos;s new.
            </div>
          </div>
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

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Buyers */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search buyers…" className={`${field} sm:max-w-xs`} />
            <span className="text-xs text-muted">
              {rows.length} {rows.length === 1 ? "buyer" : "buyers"} at Lender Hand Off, Buyer Search, Offers or Under Contract with a buy box
            </span>
          </div>

          {shown.length === 0 ? (
            <div className={`${card} px-6 py-10 text-center text-sm text-muted`}>No buyers here yet. Buyers show up once they reach Lender Hand Off (or later) on the Buyers pipeline and their buy box has a city or county.</div>
          ) : (
            shown.map((r) => {
              const p = r.portal;
              const now = activeNow(p?.lastSeenAt ?? null);
              const channels = p?.channels ?? ["email", "text"];
              const b = (label: string) => busy === `${r.id}:${label}`;
              return (
                <div key={r.id} className={`${card} overflow-hidden`}>
                  <div className="flex items-start justify-between gap-3 px-4 pt-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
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
                    <span className="flex shrink-0 flex-wrap justify-end gap-1.5">
                      <span className={pill("navy")}>{r.stage}</span>
                      {!p && <span className={pill("gray")}>No page yet</span>}
                    </span>
                  </div>
                  <div className={`px-4 pt-2 text-sm ${r.ready ? "text-ink" : "text-amber-700"}`}>{r.ready ? r.search : "Buy box needs a city or county"}</div>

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

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pt-3">
                    <span className="text-xs font-medium text-muted">Alerts</span>
                    <div className={seg} role="radiogroup" aria-label={`Alerts for ${r.name}`}>
                      {FREQ.map((f) => (
                        <button
                          key={f.key}
                          type="button"
                          role="radio"
                          aria-checked={(p?.alerts ?? "off") === f.key}
                          disabled={!r.ready || !!busy}
                          onClick={() => run(r.id, "alerts", () => setHomeAlerts(r.id, f.key))}
                          className={`${segItem((p?.alerts ?? "off") === f.key)} px-2.5 disabled:opacity-50`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-1.5">
                      {(["email", "text"] as Channel[]).map((c) => {
                        const has = c === "email" ? !!r.email : !!r.phone;
                        const on = has && channels.includes(c);
                        return (
                          <button
                            key={c}
                            type="button"
                            aria-pressed={on}
                            disabled={!r.ready || !has || !!busy}
                            title={has ? undefined : c === "email" ? "No email on file" : "No phone on file"}
                            onClick={() => run(r.id, "channel", () => setHomeChannel(r.id, c, !on))}
                            className={`${chip(on)} disabled:opacity-50`}
                          >
                            {on ? "✓ " : ""}
                            {c === "email" ? "Email" : "Text"}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line px-4 py-3">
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
