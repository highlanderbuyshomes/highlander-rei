"use client";

// Copied from the THC admin (src/app/admin/due-date-picker.tsx).
import { useState } from "react";

/** Dates are "YYYY-MM-DD". Math runs in UTC so the local time zone never shifts a day. */
const DAY = 86_400_000;
const toMs = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => toIso(toMs(iso) + n * DAY);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const dow = (iso: string) => new Date(toMs(iso)).getUTCDay();

function quick(today: string) {
  const nextMonday = addDays(today, ((8 - dow(today)) % 7) || 7);
  return [
    { label: "Today", value: today },
    { label: "Tomorrow", value: addDays(today, 1) },
    { label: "In 3 days", value: addDays(today, 3) },
    { label: "Next Mon", value: nextMonday },
    { label: "In 2 weeks", value: addDays(today, 14) },
  ];
}

function label(iso: string, today: string) {
  if (iso === today) return "Today";
  if (iso === addDays(today, 1)) return "Tomorrow";
  if (iso === addDays(today, -1)) return "Yesterday";
  return new Date(toMs(iso)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(iso.slice(0, 4) !== today.slice(0, 4) ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
}

/** Sunday-first grid of 6 weeks for the month starting at `first` ("YYYY-MM-01"). */
function grid(first: string) {
  const start = addDays(first, -dow(first));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

/** Due date for a task: a pill that opens quick picks and a month calendar in place. Posts as `name`. */
export function DueDatePicker({ name, defaultValue, today }: { name: string; defaultValue: string; today: string }) {
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(`${defaultValue.slice(0, 7)}-01`);
  const [y, m] = month.split("-").map(Number);
  const shift = (n: number) => setMonth(toIso(Date.UTC(y, m - 1 + n, 1)));
  const pick = (d: string) => {
    setValue(d);
    setMonth(`${d.slice(0, 7)}-01`);
    setOpen(false);
  };
  const late = value < today;

  return (
    <div className="min-w-0 flex-1">
      <input type="hidden" name={name} value={value} />
      <button
        type="button"
        onClick={() => {
          setMonth(`${value.slice(0, 7)}-01`);
          setOpen((o) => !o);
        }}
        aria-expanded={open}
        aria-label="Due date"
        className={`flex h-10 w-full items-center gap-2.5 rounded-xl border bg-white pl-3 pr-2.5 text-sm transition ${
          open ? "border-navy/40 ring-4 ring-navy/[0.07]" : "border-line hover:border-navy/30"
        }`}
      >
        <svg viewBox="0 0 24 24" className={`h-4 w-4 ${late ? "text-red-500" : "text-navy"}`} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4.5" width="18" height="16" rx="3" />
          <path d="M3 9.5h18M8 2.5v4M16 2.5v4" />
        </svg>
        <span className={`font-medium ${late ? "text-red-600" : "text-ink"}`}>{label(value, today)}</span>
        <svg viewBox="0 0 20 20" className={`ml-auto h-4 w-4 text-muted transition ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          <path d="M5.5 7.5 10 12l4.5-4.5" />
        </svg>
      </button>

      {open && (
        <div className="mt-2 overflow-hidden rounded-2xl border border-line bg-white shadow-[0_12px_32px_-12px_rgba(16,24,40,0.22)] animate-[pop_.16s_ease-out]">
          <div className="flex flex-wrap gap-1.5 border-b border-line bg-canvas/60 p-2">
            {quick(today).map((q) => (
              <button
                key={q.label}
                type="button"
                onClick={() => pick(q.value)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                  value === q.value ? "bg-navy text-white" : "bg-white text-ink/80 ring-1 ring-line hover:text-ink hover:ring-navy/30"
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>
          <div className="p-3">
            <div className="mb-2 flex items-center justify-between">
              <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink">
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="M12 5 7 10l5 5" /></svg>
              </button>
              <div className="text-sm font-semibold text-ink">
                {MONTHS[m - 1]} <span className="text-muted">{y}</span>
              </div>
              <button type="button" onClick={() => shift(1)} aria-label="Next month" className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-ink">
                <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><path d="m8 5 5 5-5 5" /></svg>
              </button>
            </div>
            <div className="grid grid-cols-7 text-center text-[11px] font-medium uppercase tracking-wider text-muted">
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
                <div key={d} className="pb-1.5">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-y-0.5">
              {grid(month).map((d) => {
                const inMonth = d.slice(0, 7) === month.slice(0, 7);
                const sel = d === value;
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => pick(d)}
                    className={`mx-auto grid h-9 w-9 place-items-center rounded-full text-sm tabular-nums transition ${
                      sel
                        ? "bg-navy font-semibold text-white shadow-sm"
                        : d < today
                          ? "text-ink/30 hover:bg-navy/10"
                          : inMonth
                            ? "text-ink hover:bg-navy/10"
                            : "text-ink/35 hover:bg-navy/10"
                    } ${d === today && !sel ? "font-semibold ring-1 ring-brand" : ""}`}
                  >
                    {Number(d.slice(8))}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
