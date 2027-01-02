"use client";

import { useState, useTransition } from "react";
import { phone as fmtNumber } from "@/lib/hub/format";
import { btnSecondary, card, field } from "../_ui/look";
import { CardHead, Icon } from "./SettingsIcon";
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
      setResults((m) => ({ ...m, [from]: "error" in r ? { tone: "err", text: r.error } : { tone: "ok", text: `Calling ${to}…` } }));
      setBusy(null);
    });
  };

  return (
    <section className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
      <CardHead icon="outgoing" title="Test calls" />
      <label className="relative block">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted">
          <Icon name="phone" className="h-4 w-4" />
        </span>
        <input type="tel" value={to} onChange={(e) => setTo(e.target.value)} placeholder="Number to call" aria-label="Number to call" className={`${field} pl-9 sm:max-w-[260px]`} />
      </label>
      {numbers.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line px-4 py-4 text-center text-sm text-muted">No Telnyx numbers yet</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {numbers.map((n) => {
            const r = results[n.number];
            return (
              <li key={n.number} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold tabular-nums text-ink">{fmtNumber(n.number)}</div>
                  <div className="truncate text-xs text-muted">{n.label}</div>
                </div>
                <button type="button" className={btnSecondary} disabled={busy !== null || !to} onClick={() => run(n.number)}>
                  <Icon name="outgoing" className="h-4 w-4 text-muted" />
                  {busy === n.number ? "Calling…" : "Call"}
                </button>
                {r && <p className={`basis-full text-xs ${r.tone === "ok" ? "text-teal-700" : "text-red-700"}`}>{r.text}</p>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
