"use client";

import { useState, useTransition } from "react";
import AlertsCard from "./AlertsCard";
import { saveNotifyPrefs } from "./notify-actions";
import { NOTIFY_KINDS, NOTIFY_LABELS, type NotifyKind, type NotifyPrefs } from "@/lib/hub/notify-prefs";
import { card, chip, errBox } from "../_ui/look";
import { CardHead, Icon } from "./SettingsIcon";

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
        <CardHead icon="list" title="Alert me about" />
        {err && <div className={errBox}>{err}</div>}
        <ul className="divide-y divide-line rounded-lg border border-line">
          {NOTIFY_KINDS.map((k) => (
            <li key={k} className="flex min-h-[52px] flex-wrap items-center justify-between gap-2 px-3 py-2">
              <div className="min-w-0 text-sm font-medium text-ink" title={NOTIFY_LABELS[k].hint}>
                {NOTIFY_LABELS[k].title}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {k === "text" && (
                  <button type="button" className={chip(prefs.forwardTexts)} aria-pressed={prefs.forwardTexts} onClick={() => save({ ...prefs, forwardTexts: !prefs.forwardTexts })} title={cell ? "Forward to your cell" : "Save your cell in Phone Numbers first"}>
                    <Icon name="forward" className="h-3.5 w-3.5" />
                    To my cell
                  </button>
                )}
                <button type="button" className={chip(prefs.push[k])} aria-pressed={prefs.push[k]} onClick={() => setPush(k, !prefs.push[k])}>
                  <Icon name="bell" className="h-3.5 w-3.5" />
                  Alert
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
