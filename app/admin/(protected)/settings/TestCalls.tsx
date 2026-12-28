"use client";

import { useState, useTransition } from "react";
import { phone as fmtNumber } from "@/lib/hub/format";
import { btnSecondary, card, cardTitle, field } from "../_ui/look";
import { testCall } from "./number-actions";

type Result = { tone: "ok" | "err"; text: string };

/** Calls a number from each Telnyx line; the call says which line it is, so you know each one works. */
export default function TestCalls({ numbers, defaultTo }: { numbers: { number: string; label: string }[]; defaultTo: string }) {
  const [to, setTo] = useState(fmtNumber(defaultTo));
  const [results, setResults] = useState<Record<string, Result>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();

  const run = (from: string) => {
    setBusy(from);
    start(async () => {
      const r = await testCall(from, to).catch(() => ({ error: "Couldn't start the call." }));
      setResults((m) => ({ ...m, [from]: "error" in r ? { tone: "err", text: r.error } : { tone: "ok", text: `Calling ${to}. Pick up and you'll hear which line it is.` } }));
      setBusy(null);
    });
  };

  return (
    <section className={`${card} flex flex-col gap-3 p-5 sm:p-6`}>
      <div>
        <h2 className={cardTitle}>Test calls</h2>
        <p className="mt-1 text-xs text-muted">Calls this number from a Telnyx line. Answer and a voice says which line called, so you know it&apos;s connected.</p>
      </div>
      <label className="flex flex-wrap items-center gap-2 text-xs text-muted">
        Call
        <input type="tel" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Number to call" className={`${field} max-w-[200px]`} />
      </label>
      {numbers.length === 0 ? (
        <p className="text-xs text-muted">No Telnyx numbers yet.</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {numbers.map((n) => {
            const r = results[n.number];
            return (
              <li key={n.number} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
                <div className="min-w-[160px] flex-1">
                  <div className="text-sm font-semibold tabular-nums text-ink">{fmtNumber(n.number)}</div>
                  <div className="text-xs text-muted">{n.label}</div>
                </div>
                {r && <span className={`max-w-[360px] text-xs ${r.tone === "ok" ? "text-emerald-700" : "text-red-700"}`}>{r.text}</span>}
                <button type="button" className={`${btnSecondary} h-8 px-3 text-xs`} disabled={busy !== null} onClick={() => run(n.number)}>
                  {busy === n.number ? "Calling…" : "Test call"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
