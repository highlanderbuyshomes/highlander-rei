"use client";

// Website opt-ins (Steven's site -> /api/signup): who traded their info for the MLS deal.
import { useState } from "react";
import type { Signup } from "@/lib/hub/signups";
import { phone as fmtPhone } from "@/lib/hub/format";
import { btnSecondary, card, cardTitle, pill, th } from "../_ui/look";

const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Phoenix" });
/** One CSV cell; a leading = + - @ is neutralized so a spreadsheet never runs it as a formula. */
const cell = (v: string) => {
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function SignupsView({ signups }: { signups: Signup[] }) {
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const digits = needle.replace(/\D/g, "");
  const shown = needle
    ? signups.filter((s) => `${s.name} ${s.email ?? ""} ${s.source}`.toLowerCase().includes(needle) || (digits.length >= 3 && (s.phone ?? "").includes(digits)))
    : signups;

  const exportCsv = () => {
    const head = ["Name", "Email", "Phone", "Source", "In GHL", "Signed up"];
    const lines = shown.map((s) => [s.name, s.email ?? "", s.phone ?? "", s.source, s.ghlContactId ? "yes" : "no", s.createdAt].map(cell).join(","));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv" }));
    a.download = `website-signups-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <section className={`overflow-hidden ${card}`}>
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
        <h2 className={cardTitle}>Website signups</h2>
        <span className={pill("gray")}>{signups.length}</span>
        <div className="ml-auto flex w-full gap-2 sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-56">
              <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" aria-hidden>
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search signups" aria-label="Search signups" className="h-9 w-full rounded-lg border border-line pl-9 pr-3 text-base outline-none focus:border-navy/40 focus:ring-2 focus:ring-navy/15 sm:text-sm" />
          </div>
          <button onClick={exportCsv} disabled={!shown.length} className={btnSecondary}>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />
            </svg>
            Export CSV
          </button>
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-muted">{signups.length ? "No one matches." : "No signups yet. Opt-ins from your website show up here."}</p>
      ) : (
        <>
          <table className="w-full text-sm max-md:hidden">
            <thead className={`bg-canvas/60 text-left ${th}`}>
              <tr>
                <th className="px-4 py-2.5 font-medium">Name</th>
                <th className="px-4 py-2.5 font-medium">Email</th>
                <th className="px-4 py-2.5 font-medium">Phone</th>
                <th className="px-4 py-2.5 font-medium">Source</th>
                <th className="px-4 py-2.5 font-medium">GHL</th>
                <th className="px-4 py-2.5 text-right font-medium">Signed up</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((s) => (
                <tr key={s.id} className="transition-colors hover:bg-canvas/60">
                  <td className="max-w-[220px] truncate px-4 py-2.5 font-medium">{s.name || "—"}</td>
                  <td className="max-w-[260px] truncate px-4 py-2.5">{s.email ?? "—"}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 tabular-nums">{s.phone ? fmtPhone(s.phone) : "—"}</td>
                  <td className="max-w-[160px] truncate px-4 py-2.5 text-muted">{s.source || "—"}</td>
                  <td className="px-4 py-2.5">
                    <Synced on={!!s.ghlContactId} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right text-muted">{when(s.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-line md:hidden">
            {shown.map((s) => (
              <li key={s.id} className="px-4 py-3 text-sm">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-medium">{s.name || s.email || "—"}</span>
                  <Synced on={!!s.ghlContactId} />
                </div>
                <div className="mt-0.5 truncate text-muted">{[s.email, s.phone && fmtPhone(s.phone)].filter(Boolean).join(" · ")}</div>
                <div className="mt-0.5 text-xs text-muted">
                  {when(s.createdAt)}
                  {s.source ? ` · ${s.source}` : ""}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Synced({ on }: { on: boolean }) {
  return <span className={pill(on ? "green" : "gray")}>{on ? "In GHL" : "Not synced"}</span>;
}
