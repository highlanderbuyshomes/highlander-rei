"use client";

import { useState, useTransition } from "react";
import AlertsCard from "./AlertsCard";
import { saveNotifyPrefs } from "./notify-actions";
import { NOTIFY_KINDS, NOTIFY_LABELS, type NotifyKind, type NotifyPrefs } from "@/lib/hub/notify-prefs";
import { card, cardTitle, chip, errBox } from "../_ui/look";

/** Settings → Notifications: turn on alerts for this device, then pick which alerts you get. */
export default function NotificationsPanel({ prefs: initial, cell }: { prefs: NotifyPrefs; cell: string | null }) {
  const [prefs, setPrefs] = useState(initial);
  const [err, setErr] = useState<string | null>(null);
  const [, start] = useTransition();

  const save = (next: NotifyPrefs) => {
    const before = prefs;
    setPrefs(next);
    setErr(null);
    start(async () => {
      const r = await saveNotifyPrefs(next);
      if ("error" in r) {
        setPrefs(before);
        setErr(r.error);
      }
    });
  };
  const setPush = (k: NotifyKind, on: boolean) => save({ ...prefs, push: { ...prefs.push, [k]: on } });

  return (
    <div className="flex flex-col gap-4">
      <AlertsCard />

      <section className={`${card} flex flex-col gap-4 p-5 sm:p-6`}>
        <div>
          <h2 className={cardTitle}>What to alert me about</h2>
          <p className="mt-1 text-xs text-muted">Tap to turn each one on or off. It saves right away, for every device you turned alerts on.</p>
        </div>
        {err && <div className={errBox}>{err}</div>}
        <ul className="divide-y divide-line rounded-lg border border-line">
          {NOTIFY_KINDS.map((k) => (
            <li key={k} className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-ink">{NOTIFY_LABELS[k].title}</div>
                <div className="text-xs text-muted">{NOTIFY_LABELS[k].hint}</div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button type="button" className={chip(prefs.push[k])} aria-pressed={prefs.push[k]} onClick={() => setPush(k, !prefs.push[k])}>
                  {prefs.push[k] ? "✓ Phone alert" : "Phone alert off"}
                </button>
                {k === "text" && (
                  <button type="button" className={chip(prefs.forwardTexts)} aria-pressed={prefs.forwardTexts} onClick={() => save({ ...prefs, forwardTexts: !prefs.forwardTexts })}>
                    {prefs.forwardTexts ? "✓ Forward to my cell" : "Forwarding off"}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted">
          {cell ? "Forwarded texts and heart texts go to the cell saved in Phone Numbers." : "Save your cell in Phone Numbers to get texts forwarded."} Calls to Highlander numbers always ring that cell.
        </p>
      </section>
    </div>
  );
}
