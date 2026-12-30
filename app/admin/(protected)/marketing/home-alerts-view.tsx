"use client";

import { useMemo, useState, useTransition } from "react";
import { btnPrimary, btnSecondary, card, cardHead, cardTitle, errBox, field, okBox, pill } from "../_ui/look";
import { emailHomes, homePortalLink, resetHomeActivity, setHomeAlerts } from "./home-actions";

export type HomeAlertRow = {
  id: string;
  name: string;
  email: string;
  retail: boolean;
  search: string;
  ready: boolean;
  portal: null | { alerts: "instant" | "daily" | "off"; lastSeenAt: string | null; lastAlertAt: string | null; views: number; saved: number; passed: number; link: string };
};

const ago = (iso: string | null) => {
  if (!iso) return "Never";
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 60) return `${Math.max(1, m)}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return `${Math.round(m / 1440)}d ago`;
};

/** Retail buyers' home search: each Buyers-pipeline buy box as a private Steven Culebro page with alerts. */
export function HomeAlertsView({ rows, defaultTestTo }: { rows: HomeAlertRow[]; defaultTestTo: string }) {
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<"retail" | "all">("retail");
  const [testTo, setTestTo] = useState(defaultTestTo);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();

  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    return rows.filter((r) => (only === "all" || r.retail || r.portal) && (!k || `${r.name} ${r.email} ${r.search}`.toLowerCase().includes(k)));
  }, [rows, q, only]);

  const run = (id: string, label: string, fn: () => Promise<{ ok?: true; error?: string; link?: string; homes?: number; to?: string } | { link: string } | { error: string }>) => {
    setBusy(`${id}:${label}`);
    setNote(null);
    start(async () => {
      const r = (await fn()) as { error?: string; link?: string; homes?: number; to?: string };
      setBusy(null);
      if (r.error) return setNote({ ok: false, text: r.error });
      if (label === "link" && r.link) {
        await navigator.clipboard?.writeText(r.link).catch(() => {});
        window.open(`${r.link}?preview=1`, "_blank", "noopener");
        return setNote({ ok: true, text: "Opened a preview of their page (your taps there aren't counted). Their link is copied." });
      }
      if (r.to) setNote({ ok: true, text: `Sent to ${r.to}: ${r.homes ?? 0} homes on their page.` });
      else setNote({ ok: true, text: label === "reset" ? "Activity reset." : "Saved." });
    });
  };

  return (
    <div className="space-y-4">
      <div className={card}>
        <div className={cardHead}>
          <div>
            <div className={cardTitle}>Home alerts</div>
            <div className="mt-0.5 text-xs text-muted">Each buyer&apos;s buy box from the Buyers pipeline becomes a private page of homes for sale, with new-listing emails from you.</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search buyers…" className={`${field} sm:max-w-xs`} />
          <select value={only} onChange={(e) => setOnly(e.target.value as "retail" | "all")} className={`${field.replace("w-full", "w-full sm:w-44")}`}>
            <option value="retail">Retail buyers</option>
            <option value="all">Every buyer</option>
          </select>
          <label className="ml-auto flex items-center gap-2 text-xs text-muted">
            Send tests to
            <input value={testTo} onChange={(e) => setTestTo(e.target.value)} className={`${field.replace("w-full", "w-60")}`} type="email" />
          </label>
        </div>
      </div>

      {note && <div className={note.ok ? okBox : errBox}>{note.text}</div>}

      {shown.length === 0 ? (
        <div className={`${card} px-6 py-10 text-center text-sm text-muted`}>No retail buyers yet. Tag a buyer “retail buyer” on the Buyers pipeline, or switch to Every buyer.</div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {shown.map((r) => (
            <div key={r.id} className={`${card} p-4`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-ink">{r.name}</div>
                  <div className="truncate text-xs text-muted">{r.email || "No email"}</div>
                </div>
                {r.portal ? (
                  <span className={pill(r.portal.alerts === "off" ? "gray" : "green")}>{r.portal.alerts === "off" ? "Alerts off" : r.portal.alerts === "daily" ? "Daily alerts" : "Instant alerts"}</span>
                ) : (
                  <span className={pill("gray")}>No page yet</span>
                )}
              </div>
              <div className={`mt-2 text-sm ${r.ready ? "text-ink" : "text-amber-700"}`}>{r.ready ? r.search : "Buy box needs a city or county"}</div>
              {r.portal && (
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                  <span>Last visit <span className="text-ink">{ago(r.portal.lastSeenAt)}</span></span>
                  <span>Homes viewed <span className="text-ink">{r.portal.views}</span></span>
                  <span>Saved <span className="text-ink">{r.portal.saved}</span></span>
                  <span>Passed <span className="text-ink">{r.portal.passed}</span></span>
                  <span>Last alert <span className="text-ink">{ago(r.portal.lastAlertAt)}</span></span>
                  {(r.portal.views > 0 || r.portal.saved > 0 || r.portal.passed > 0 || r.portal.lastSeenAt) && (
                    <button
                      type="button"
                      disabled={!!busy}
                      onClick={() => window.confirm(`Reset ${r.name}'s activity? Visits, homes viewed, saved and passed go back to zero. Their link and alerts stay the same.`) && run(r.id, "reset", () => resetHomeActivity(r.id))}
                      className="ml-auto text-xs font-medium text-muted underline underline-offset-2 hover:text-ink"
                    >
                      {busy === `${r.id}:reset` ? "Resetting…" : "Reset activity"}
                    </button>
                  )}
                </div>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" disabled={!r.ready || !!busy} onClick={() => run(r.id, "link", () => homePortalLink(r.id))} className={btnSecondary}>
                  {busy === `${r.id}:link` ? "Opening…" : "Preview page"}
                </button>
                <button type="button" disabled={!r.ready || !testTo || !!busy} onClick={() => run(r.id, "test", () => emailHomes(r.id, testTo))} className={btnSecondary}>
                  {busy === `${r.id}:test` ? "Sending…" : "Send test to me"}
                </button>
                <button
                  type="button"
                  disabled={!r.ready || !r.email || !!busy}
                  onClick={() => window.confirm(`Email ${r.name} (${r.email}) their home page now?`) && run(r.id, "send", () => emailHomes(r.id))}
                  className={btnPrimary}
                >
                  {busy === `${r.id}:send` ? "Sending…" : r.portal?.lastAlertAt ? "Resend link" : "Send to buyer"}
                </button>
                <select
                  aria-label="Alerts"
                  disabled={!r.ready || !!busy}
                  value={r.portal?.alerts ?? "off"}
                  onChange={(e) => run(r.id, "alerts", () => setHomeAlerts(r.id, e.target.value as "instant" | "daily" | "off"))}
                  className={`${field.replace("w-full", "w-auto")} ml-auto`}
                >
                  <option value="off">Alerts off</option>
                  <option value="instant">New listings, right away</option>
                  <option value="daily">Daily at 7am</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
