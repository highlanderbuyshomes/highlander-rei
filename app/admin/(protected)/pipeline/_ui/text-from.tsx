"use client";

import { useEffect, useRef, useState } from "react";
import { useBoard } from "./board-context";
import { prettyNumber } from "./chat";
import { saveTextFrom, textFromOptions } from "./actions";

type Line = { number: string; label: string };
type Options = { lines: Line[]; pipeline: string | null; saved: string | null };

const key = (n: string | null | undefined) => (n ?? "").replace(/\D/g, "").slice(-10);

/** Sample numbers for the playground, where server actions never answer. */
const PREVIEW: Options = {
  lines: [
    { number: "+16025550140", label: "GHL Buyer Number" },
    { number: "+16025550141", label: "Facebook IG Meta Leads" },
    { number: "+16025550142", label: "Google Ads Leads" },
  ],
  pipeline: "+16025550140",
  saved: null,
};

/**
 * Which of our numbers the next text to a contact goes out from. It starts on the board's pipeline number
 * (or the contact's saved one); `once` is a pick for the next text only. `take()` hands the send what to
 * pass as `from` and clears a one-text pick.
 */
export function useTextFrom(contactId: string | null) {
  const board = useBoard();
  const [opts, setOpts] = useState<Options | null>(null);
  const [once, setOnce] = useState<string | null>(null);

  useEffect(() => {
    if (!contactId) return;
    let live = true;
    if (typeof window !== "undefined" && window.__playgroundFetch) {
      queueMicrotask(() => live && setOpts(PREVIEW));
      return () => {
        live = false;
      };
    }
    textFromOptions(contactId, board.key).then((o) => {
      if (live && !o.error) setOpts({ lines: o.lines, pipeline: o.pipeline, saved: o.saved });
    });
    return () => {
      live = false;
    };
  }, [contactId, board.key]);

  const ours = (n: string | null | undefined) => (n && opts?.lines.some((l) => key(l.number) === key(n)) ? n : null);
  const current = ours(once) ?? ours(opts?.saved) ?? opts?.pipeline ?? null;

  function pick(number: string, always: boolean) {
    if (!contactId || !opts) return;
    if (always) {
      const saved = key(number) === key(opts.pipeline) ? null : number;
      setOpts({ ...opts, saved });
      setOnce(null);
      void saveTextFrom(contactId, saved);
    } else {
      setOnce(number);
    }
  }

  function take(): string | null {
    const n = once;
    if (n) setOnce(null);
    return n;
  }

  const chip = opts && opts.lines.length > 0 ? <FromChip opts={opts} current={current} once={!!once} onPick={pick} /> : null;
  return { current, take, chip };
}

/** "From: (602) 838-…" above the text box; tap to choose another of our numbers. */
function FromChip({ opts, current, once, onPick }: { opts: Options; current: string | null; once: boolean; onPick: (n: string, always: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<string | null>(current);
  const [always, setAlways] = useState(false);
  const [q, setQ] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const label = opts.lines.find((l) => key(l.number) === key(current))?.label;

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const shown = opts.lines.filter((l) => !q.trim() || `${l.label} ${l.number} ${prettyNumber(l.number)}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <div ref={box} className="relative mb-1.5">
      <button
        type="button"
        onClick={() => {
          setChoice(current);
          setAlways(false);
          setQ("");
          setOpen((o) => !o);
        }}
        title={label ? `Texting from ${label}` : "Choose the number you text from"}
        className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
          once ? "border-amber-300 bg-amber-50 text-amber-900" : "border-line bg-white text-navy hover:bg-canvas"
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="currentColor" aria-hidden>
          {[5, 12, 19].flatMap((x) => [5, 12].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.9" />))}
          <circle cx="12" cy="19" r="1.9" />
        </svg>
        <span className="truncate tabular-nums">From: {current ? prettyNumber(current) : "GHL default"}</span>
        {once && <span className="shrink-0 text-amber-700">· this text</span>}
      </button>

      {open && (
        <div className="absolute bottom-full left-0 z-30 mb-2 w-[min(22rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-line bg-white shadow-[0_12px_40px_rgba(16,24,40,0.18)]">
          <div className="border-b border-line px-4 pb-2.5 pt-3.5">
            <div className="text-sm font-semibold text-ink">Text from</div>
            {opts.lines.length > 6 && (
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search number" className="mt-2 h-9 w-full rounded-lg border border-line px-3 text-sm outline-none" />
            )}
          </div>
          <div className="max-h-64 overflow-y-auto p-1.5">
            {shown.map((l) => {
              const on = key(l.number) === key(choice);
              const isPipeline = key(l.number) === key(opts.pipeline);
              return (
                <button
                  key={l.number}
                  type="button"
                  onClick={() => setChoice(l.number)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${on ? "bg-navy/[0.07]" : "hover:bg-canvas"}`}
                >
                  <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${on ? "border-navy bg-navy" : "border-line"}`}>
                    {on && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">{l.label}</span>
                    <span className="block text-xs tabular-nums text-muted">{prettyNumber(l.number)}</span>
                  </span>
                  {isPipeline && <span className="shrink-0 rounded-full bg-brand-light/40 px-2 py-0.5 text-[11px] font-medium text-navy">Pipeline</span>}
                </button>
              );
            })}
            {!shown.length && <div className="px-3 py-4 text-center text-sm text-muted">No numbers match</div>}
          </div>
          <div className="flex flex-wrap gap-1.5 border-t border-line px-4 py-2.5">
            {[
              { v: false, t: "Just this text" },
              { v: true, t: "Always for this contact" },
            ].map((o) => (
              <button
                key={o.t}
                type="button"
                onClick={() => setAlways(o.v)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${always === o.v ? "border-navy/30 bg-navy/[0.07] text-navy" : "border-line text-muted hover:text-ink"}`}
              >
                {o.t}
              </button>
            ))}
          </div>
          <div className="flex justify-end gap-2 px-4 pb-3.5">
            <button type="button" onClick={() => setOpen(false)} className="h-8 rounded-full px-3 text-sm text-muted hover:text-ink">
              Cancel
            </button>
            <button
              type="button"
              disabled={!choice}
              onClick={() => {
                if (choice) onPick(choice, always);
                setOpen(false);
              }}
              className="h-8 rounded-full bg-navy px-4 text-sm font-medium text-white transition-colors hover:bg-navy-deep disabled:opacity-50"
            >
              Use number
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
