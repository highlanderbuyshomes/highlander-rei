"use client";

import { useEffect, useRef, useState } from "react";

/** "harlingen" -> "Harlingen", "tx" -> "TX". */
export const tagName = (t: string) => (t.length <= 2 ? t.toUpperCase() : t.replace(/\b\w/g, (c) => c.toUpperCase()));

export function TagSearch({
  tags,
  suggestions,
  onAdd,
  onRemove,
}: {
  tags: string[];
  suggestions: [string, number][];
  onAdd: (t: string) => void;
  onRemove: (t: string) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const query = q.trim().toLowerCase();
  const matches = suggestions.filter(([t]) => t.includes(query)).slice(0, 8);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  function pick(t: string) {
    onAdd(t);
    setQ("");
    setHi(0);
    input.current?.focus();
  }

  return (
    <div ref={box} className="relative max-w-md">
      <div
        onClick={() => input.current?.focus()}
        className="flex min-h-9 cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1 focus-within:border-navy/50 focus-within:ring-2 focus-within:ring-navy/10"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-muted" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        {tags.map((t) => (
          <span key={t} className="flex items-center gap-1 rounded-full border border-navy/30 bg-navy/[0.06] py-0.5 pl-2.5 pr-1 text-xs font-medium text-navy">
            {tagName(t)}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onRemove(t);
              }}
              aria-label={`Remove ${tagName(t)}`}
              className="rounded-full px-1 text-white/70 hover:bg-white/15 hover:text-white"
            >
              ×
            </button>
          </span>
        ))}
        <input
          ref={input}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setHi(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setHi((h) => Math.min(h + 1, matches.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setHi((h) => Math.max(h - 1, 0));
            } else if (e.key === "Enter" && matches[hi]) {
              e.preventDefault();
              pick(matches[hi][0]);
            } else if (e.key === "Backspace" && !q && tags.length) {
              onRemove(tags[tags.length - 1]);
            } else if (e.key === "Escape") {
              setOpen(false);
              input.current?.blur();
            }
          }}
          placeholder={tags.length ? "" : "Search tags or markets"}
          className="min-w-24 flex-1 bg-transparent py-0.5 text-sm outline-none placeholder:text-muted"
        />
      </div>
      {open && (matches.length > 0 || query) && (
        <ul className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-line bg-white py-1 text-sm shadow-lg">
          {matches.map(([t, n], i) => (
            <li key={t}>
              <button
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => pick(t)}
                onMouseEnter={() => setHi(i)}
                className={`flex w-full items-center justify-between px-3 py-1.5 text-left ${i === hi ? "bg-canvas" : ""}`}
              >
                <span>{tagName(t)}</span>
                <span className="text-xs tabular-nums text-muted">{n}</span>
              </button>
            </li>
          ))}
          {!matches.length && <li className="px-3 py-1.5 text-muted">No matches</li>}
        </ul>
      )}
    </div>
  );
}
