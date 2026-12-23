"use client";

// The dialing view: one contact big and clear, a tel: Call button, notes, and outcome buttons that save and
// move on. Keys: 1–8 pick an outcome, N skips, Enter calls. Phone: one column, Call + outcomes stick to the bottom.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { boardHref, boardOf } from "@/lib/hub/boards";
import { ago, phone as fmtPhone } from "@/lib/hub/format";
import type { DialContact, Outcome } from "@/lib/hub/dialer";
import type { GhlNote } from "@/lib/hub/ghl";
import { btnSecondary, card, field, pill } from "../../_ui/look";
import { dialerNotes } from "../../pipeline/_ui/dialer-actions";
import { PhoneIcon } from "./bits";

export type Job = { id: number; contact: DialContact; outcomeId: string; note: string; state: "saving" | "failed"; error?: string };

/** Outcome button colors: good ones green, dead ends red, the rest plain. */
const TONE: Record<string, string> = {
  hot: "border-teal-600/30 bg-teal-500/[0.08] text-teal-800 hover:bg-teal-500/15",
  appointment: "border-teal-600/30 bg-teal-500/[0.08] text-teal-800 hover:bg-teal-500/15",
  "follow-up": "border-navy/25 bg-navy/[0.05] text-navy hover:bg-navy/10",
  "wrong-number": "border-red-600/20 bg-white text-red-700 hover:bg-red-50",
  dnc: "border-red-600/20 bg-white text-red-700 hover:bg-red-50",
};
const toneOf = (id: string) => TONE[id] ?? "border-line bg-white text-ink hover:bg-canvas";

export function DialSession({
  label,
  queue,
  index,
  doneCount,
  outcomes,
  canSave,
  now,
  jobs,
  seedNotes,
  onOutcome,
  onSkip,
  onPause,
  onEnd,
  onRetry,
}: {
  label: string;
  queue: DialContact[];
  index: number;
  doneCount: number;
  outcomes: Outcome[];
  canSave: boolean;
  now: number;
  jobs: Job[];
  seedNotes?: Record<string, GhlNote[]>;
  onOutcome: (outcomeId: string, note: string) => void;
  onSkip: () => void;
  onPause: () => void;
  onEnd: () => void;
  onRetry: () => void;
}) {
  const c = queue[index] as DialContact | undefined;
  const [note, setNote] = useState("");
  const [notes, setNotes] = useState<{ key: string; list: GhlNote[] } | null>(null);
  const callRef = useRef<HTMLAnchorElement>(null);
  const failed = jobs.filter((j) => j.state === "failed");
  const saving = jobs.filter((j) => j.state === "saving").length;

  // A fresh notes box for each contact.
  const [noteFor, setNoteFor] = useState(c?.key);
  if (c?.key !== noteFor) {
    setNoteFor(c?.key);
    setNote("");
  }

  useEffect(() => {
    if (!c?.contactId || seedNotes?.[c.contactId]) return;
    const key = c.key;
    let live = true;
    dialerNotes(c.contactId)
      .then((r) => live && r.notes && setNotes({ key, list: r.notes.slice(0, 3) }))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [c?.key, c?.contactId, seedNotes]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || t?.closest("input, textarea, select, [contenteditable]")) return;
      if (/^[1-9]$/.test(e.key) && canSave) {
        const o = outcomes[Number(e.key) - 1];
        if (o) {
          e.preventDefault();
          onOutcome(o.id, note);
        }
      } else if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        onSkip();
      } else if (e.key === "Enter" && callRef.current) {
        e.preventDefault();
        callRef.current.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [outcomes, note, canSave, onOutcome, onSkip]);

  const shownNotes = !c ? [] : c.contactId && seedNotes?.[c.contactId] ? seedNotes[c.contactId] : notes?.key === c.key ? notes.list : [];
  const last = c?.lastOutcome ? outcomes.find((o) => o.id === c.lastOutcome)?.label : null;
  const pct = queue.length ? Math.round((Math.min(doneCount, queue.length) / queue.length) * 100) : 0;
  const next = queue.slice(index + 1, index + 9);

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 pb-64 pt-4 sm:px-6 lg:px-8 lg:pb-8 lg:pt-6">
      <div className="mb-4 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2 text-sm">
            <span className="font-semibold tabular-nums text-ink">
              {Math.min(index + 1, queue.length)} of {queue.length}
            </span>
            <span className="truncate text-muted">{label}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink/[0.06]">
            <div className="h-full rounded-full bg-navy transition-[width]" style={{ width: `${pct}%` }} />
          </div>
        </div>
        <button type="button" className={btnSecondary} onClick={onPause}>
          Pause
        </button>
        <button type="button" className={`${btnSecondary} max-sm:hidden`} onClick={onEnd}>
          End session
        </button>
      </div>

      {!c ? (
        <div className={`${card} px-6 py-14 text-center`}>
          <div className="text-lg font-semibold text-ink">That&apos;s the whole list</div>
          <p className="mt-1 text-sm text-muted">{doneCount} done</p>
          <button type="button" className={`${btnSecondary} mt-4`} onClick={onEnd}>
            Back to sources
          </button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <section className={`${card} p-5 sm:p-6`} aria-label="Current contact">
            <div className="flex flex-wrap items-center gap-1.5">
              {c.board && <span className={pill("navy")}>{boardOf(c.board).label}</span>}
              {c.stage && <span className={pill("gray")}>{c.stage}</span>}
              {c.lastCalledAt ? (
                <span className={pill("amber")}>
                  Called {ago(c.lastCalledAt, now)}
                  {last ? ` · ${last}` : ""}
                </span>
              ) : (
                <span className={pill("green")}>Never called</span>
              )}
            </div>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{c.name}</h2>
            <div className="mt-1 text-xl tabular-nums text-ink/80">{c.phone ? fmtPhone(c.phone) : "No phone"}</div>
            {c.address && <div className="mt-1 text-sm text-muted">{c.address}</div>}
            {c.email && <div className="text-sm text-muted">{c.email}</div>}
            {c.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1">
                {c.tags.slice(0, 10).map((t) => (
                  <span key={t} className="rounded-full bg-ink/[0.05] px-2 py-0.5 text-xs text-ink/70">
                    {t}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3 max-lg:hidden">
              <a ref={callRef} href={c.phone ? `tel:${c.phone}` : undefined} className="inline-flex h-12 items-center gap-2 rounded-xl bg-navy px-6 text-base font-semibold text-white transition-colors hover:bg-navy-deep">
                <PhoneIcon className="h-5 w-5" />
                Call {c.phone ? fmtPhone(c.phone) : ""}
              </a>
            </div>

            <label className="mt-5 block">
              <span className="mb-1 block text-xs font-medium text-muted">Notes</span>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} className={`${field} h-auto resize-y py-2`} />
            </label>

            <div className="mt-4 max-lg:hidden">
              <OutcomeGrid outcomes={outcomes} disabled={!canSave} onPick={(id) => onOutcome(id, note)} />
              <div className="mt-3 flex items-center gap-3 text-xs text-muted">
                <button type="button" onClick={onSkip} className="font-medium text-ink hover:underline">
                  Skip <kbd className="ml-1 rounded border border-line px-1 font-sans text-[10px]">N</kbd>
                </button>
                {!canSave && <span>GHL not connected</span>}
              </div>
            </div>

            {(shownNotes.length > 0 || (c.contactId && c.board)) && (
              <div className="mt-5 border-t border-line pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-muted">Latest notes</span>
                  {c.contactId && (
                    <Link href={boardHref("inbox", c.board ?? "sellers", `ghl:${c.contactId}`)} className="text-xs font-medium text-navy hover:underline">
                      Open in Inbox
                    </Link>
                  )}
                </div>
                {shownNotes.length ? (
                  <ul className="space-y-2">
                    {shownNotes.map((n) => (
                      <li key={n.id} className="rounded-lg bg-canvas px-3 py-2 text-sm text-ink/85">
                        <div className="whitespace-pre-line">{n.body}</div>
                        <div className="mt-0.5 text-xs text-muted">{ago(n.at, now)}</div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="text-sm text-muted">No notes</div>
                )}
              </div>
            )}
          </section>

          <aside className="flex flex-col gap-4">
            {(failed.length > 0 || saving > 0) && (
              <div className={`${card} p-4 text-sm`}>
                {saving > 0 && <div className="text-muted">Saving {saving}…</div>}
                {failed.length > 0 && (
                  <div className="flex items-center justify-between gap-2 text-red-700">
                    <span>
                      {failed.length} not synced to GHL
                      <span className="block text-xs text-muted">{failed[0].error}</span>
                    </span>
                    <button type="button" className={`${btnSecondary} h-8`} onClick={onRetry}>
                      Retry
                    </button>
                  </div>
                )}
              </div>
            )}
            <section className={card} aria-label="Up next">
              <div className="border-b border-line px-4 py-3 text-sm font-semibold text-ink">Up next</div>
              {next.length ? (
                <ul className="divide-y divide-line">
                  {next.map((x, i) => (
                    <li key={x.key} className="flex items-center gap-3 px-4 py-2.5">
                      <span className="w-5 text-xs tabular-nums text-muted">{index + i + 2}</span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm text-ink">{x.name}</div>
                        <div className="truncate text-xs text-muted">{[x.phone && fmtPhone(x.phone), x.stage ?? x.address].filter(Boolean).join(" · ")}</div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="px-4 py-3 text-sm text-muted">Last one.</div>
              )}
            </section>
          </aside>
        </div>
      )}

      {c && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_-12px_rgba(17,17,16,0.2)] backdrop-blur lg:hidden">
          <div className="mb-2 flex gap-2">
            <a href={c.phone ? `tel:${c.phone}` : undefined} className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-navy text-base font-semibold text-white">
              <PhoneIcon className="h-5 w-5" />
              Call
            </a>
            <button type="button" onClick={onSkip} className={`${btnSecondary} h-12 rounded-xl px-5`}>
              Skip
            </button>
          </div>
          <OutcomeGrid outcomes={outcomes} disabled={!canSave} onPick={(id) => onOutcome(id, note)} compact />
        </div>
      )}
    </div>
  );
}

function OutcomeGrid({ outcomes, disabled, onPick, compact = false }: { outcomes: Outcome[]; disabled: boolean; onPick: (id: string) => void; compact?: boolean }) {
  return (
    <div className={`grid gap-2 ${compact ? "grid-cols-4" : "grid-cols-2 sm:grid-cols-4"}`}>
      {outcomes.map((o, i) => (
        <button
          key={o.id}
          type="button"
          disabled={disabled}
          onClick={() => onPick(o.id)}
          title={`${o.label} · tags “${o.tag}”`}
          className={`flex items-center gap-2 rounded-lg border text-left font-medium transition-colors disabled:cursor-default disabled:opacity-40 ${toneOf(o.id)} ${
            compact ? "h-11 justify-center px-1 text-center text-[11px] leading-tight" : "h-11 px-3 text-sm"
          }`}
        >
          {!compact && <kbd className="grid h-5 w-5 shrink-0 place-items-center rounded border border-current/20 font-sans text-[10px] opacity-60">{i + 1}</kbd>}
          <span className={compact ? "line-clamp-2" : "truncate"}>{o.label}</span>
        </button>
      ))}
    </div>
  );
}
