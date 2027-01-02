"use client";

// Small pieces the Dialer's screens share: the board dropdown, the GHL tag picker, the toast.
import { useEffect, useRef, useState } from "react";
import { usePopover } from "../../hub-nav";

export const Svg = ({ className, children }: { className: string; children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

export const PhoneIcon = ({ className = "h-4 w-4" }: { className?: string }) => (
  <Svg className={className}>
    <path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />
  </Svg>
);

export const ICONS = {
  board: (
    <>
      <rect x="3" y="4" width="5" height="16" rx="1.5" />
      <rect x="10" y="4" width="5" height="11" rx="1.5" />
      <rect x="17" y="4" width="4" height="7" rx="1.5" />
    </>
  ),
  stages: <path d="M4 6h16M7 12h10M10 18h4" />,
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l2.5 2.5" />
    </>
  ),
  list: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />,
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" />
    </>
  ),
  tag: (
    <>
      <path d="M3 12V4h8l10 10-8 8z" />
      <circle cx="7.5" cy="8.5" r="1.2" />
    </>
  ),
};

export type MenuOption = { value: string; label: string; hint?: string };

/**
 * Toolbar dropdown in the Dashboard "Everyone" picker's look: icon + label trigger, rounded panel, option
 * names only with a check on the chosen ones. `multi` keeps the menu open and toggles. `actions`: plain rows
 * under a divider (New smart list, Upload CSV…).
 */
export function Menu({
  icon,
  label,
  title,
  options,
  value,
  onChange,
  multi = false,
  actions = [],
  align = "left",
  className = "",
}: {
  icon?: keyof typeof ICONS;
  label: string;
  title: string;
  options: MenuOption[];
  value: string[];
  onChange: (v: string[]) => void;
  multi?: boolean;
  actions?: { label: string; run: () => void }[];
  align?: "left" | "right";
  className?: string;
}) {
  const { open, setOpen, ref } = usePopover();
  return (
    <div ref={ref} className={`relative min-w-0 ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`${title}: ${label}`}
        className={`flex h-9 w-full items-center gap-2 rounded-lg border border-line bg-white px-3 text-sm font-medium text-ink transition-colors hover:bg-canvas ${open ? "ring-2 ring-ink/10" : ""}`}
      >
        {icon && <Svg className="h-4 w-4 shrink-0 text-muted">{ICONS[icon]}</Svg>}
        <span className="min-w-0 max-w-[220px] flex-1 truncate text-left">{label}</span>
        <Svg className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="m6 9 6 6 6-6" />
        </Svg>
      </button>
      {open && (
        <div
          role="listbox"
          aria-label={title}
          aria-multiselectable={multi || undefined}
          className={`animate-menu-in absolute top-full z-40 mt-2 max-h-80 w-64 overflow-auto rounded-xl border border-line bg-white p-1.5 shadow-[0_24px_60px_-16px_rgba(17,17,16,0.3)] ${align === "right" ? "right-0" : "left-0"}`}
        >
          {options.map((o) => {
            const on = value.includes(o.value);
            return (
              <button
                key={o.value}
                type="button"
                role="option"
                aria-selected={on}
                onClick={() => {
                  if (multi) onChange(on ? value.filter((v) => v !== o.value) : [...value, o.value]);
                  else {
                    onChange([o.value]);
                    setOpen(false);
                  }
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${on ? "bg-ink/[0.05] font-medium" : "hover:bg-canvas"}`}
              >
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {o.hint && <span className="shrink-0 text-xs tabular-nums text-muted">{o.hint}</span>}
                {on && (
                  <Svg className="h-4 w-4 shrink-0 text-navy">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </Svg>
                )}
              </button>
            );
          })}
          {actions.length > 0 && (
            <>
              {options.length > 0 && <div className="mx-2 my-1 h-px bg-line" />}
              {actions.map((a) => (
                <button
                  key={a.label}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    a.run();
                  }}
                  className="flex w-full items-center rounded-lg px-2.5 py-2 text-left text-sm text-ink transition-colors hover:bg-canvas"
                >
                  {a.label}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Pick GHL tags: type to filter the location's tags; picked ones show as chips. */
export function TagPicker({ label, value, options, onChange, tone = "navy" }: { label: string; value: string[]; options: string[]; onChange: (v: string[]) => void; tone?: "navy" | "red" }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const query = q.trim().toLowerCase();
  const matches = options.filter((t) => !value.includes(t) && t.includes(query)).slice(0, 8);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  const add = (t: string) => {
    onChange([...value, t]);
    setQ("");
    input.current?.focus();
  };
  const chipTone = tone === "red" ? "border-red-600/25 bg-red-500/[0.06] text-red-700" : "border-navy/30 bg-navy/[0.06] text-navy";
  return (
    <div ref={box} className="relative">
      <div className="mb-1 text-xs font-medium text-muted">{label}</div>
      <div
        onClick={() => input.current?.focus()}
        className="flex min-h-9 cursor-text flex-wrap items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1 focus-within:border-navy/40 focus-within:ring-2 focus-within:ring-navy/15"
      >
        {value.map((t) => (
          <span key={t} className={`flex items-center gap-0.5 rounded-full border py-0.5 pl-2.5 pr-1 text-xs font-medium ${chipTone}`}>
            {t}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange(value.filter((x) => x !== t));
              }}
              aria-label={`Remove ${t}`}
              className="grid h-4 w-4 place-items-center rounded-full opacity-60 hover:bg-ink/10 hover:opacity-100"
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
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && matches[0]) {
              e.preventDefault();
              add(matches[0]);
            } else if (e.key === "Backspace" && !q && value.length) onChange(value.slice(0, -1));
            else if (e.key === "Escape") setOpen(false);
          }}
          placeholder={value.length ? "" : "Search tags"}
          aria-label={label}
          className="min-w-20 flex-1 bg-transparent py-0.5 text-sm outline-none placeholder:text-muted"
        />
      </div>
      {open && (matches.length > 0 || query) && (
        <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-64 overflow-auto rounded-lg border border-line bg-white py-1 text-sm shadow-lg">
          {matches.map((t) => (
            <li key={t}>
              <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => add(t)} className="flex w-full px-3 py-1.5 text-left hover:bg-canvas">
                {t}
              </button>
            </li>
          ))}
          {!matches.length && <li className="px-3 py-1.5 text-muted">No matches</li>}
        </ul>
      )}
    </div>
  );
}

export type Toast = { id: number; text: string; tone: "ok" | "err"; action?: { label: string; run: () => void } };

/** Bottom toasts; each goes after 5 seconds. */
export function Toasts({ toasts, dismiss }: { toasts: Toast[]; dismiss: (id: number) => void }) {
  useEffect(() => {
    if (!toasts.length) return;
    const t = setTimeout(() => dismiss(toasts[0].id), 5000);
    return () => clearTimeout(t);
  }, [toasts, dismiss]);
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex max-w-md items-center gap-3 rounded-lg px-4 py-2.5 text-sm shadow-lg ${t.tone === "err" ? "bg-red-700 text-white" : "bg-ink text-white"}`}
        >
          <span className="min-w-0 flex-1">{t.text}</span>
          {t.action && (
            <button
              type="button"
              onClick={() => {
                t.action!.run();
                dismiss(t.id);
              }}
              className="shrink-0 font-semibold underline-offset-2 hover:underline"
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
