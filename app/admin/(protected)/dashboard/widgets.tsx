"use client";

// Copied from the THC admin (count-up.tsx, queue-toolbar.tsx Picker/Ico) for the Dashboard, in Highlander's look.
import { useEffect, useRef, useState } from "react";
import { duration, initials } from "@/lib/hub/format";

/** int: 1,234 · pct: 60% · dur: 5m / 2h / 3d from milliseconds · usd: $1,234.50 · usd0: $1,235 */
export type CountFormat = "int" | "pct" | "dur" | "usd" | "usd0";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const usd0 = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const fmt = (n: number, f: CountFormat) =>
  f === "pct" ? `${Math.round(n)}%` : f === "dur" ? duration(n) : f === "usd" ? usd.format(n) : f === "usd0" ? usd0.format(n) : Math.round(n).toLocaleString("en-US");
const easeOutExpo = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));

/** A number that rolls up to its value on load (and from the old value when it changes). Reduced motion: the final number. */
export function CountUp({ value, format = "int", ms = 1100 }: { value: number; format?: CountFormat; ms?: number }) {
  const el = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const set = (n: number) => {
      const t = fmt(n, format);
      if (node.firstChild) node.firstChild.nodeValue = t;
      else node.textContent = t;
    };
    const start = from.current;
    if (start === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      from.current = value;
      set(value);
      return;
    }
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / ms);
      set(start + (value - start) * easeOutExpo(t));
      if (t < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    set(start);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      set(value);
    };
  }, [value, format, ms]);
  return (
    <span ref={el} className="tabular-nums">
      {fmt(value, format)}
    </span>
  );
}

function Svg({ children, className = "h-4 w-4" }: { children: React.ReactNode; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

export const QICON = {
  filter: <path d="M4 5h16l-6.2 7.4V18l-3.6 2v-7.6z" />,
  dots: (
    <>
      <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </>
  ),
  phone: (
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
  ),
  sms: <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />,
  check: <path d="M5 12l5 5L20 7" />,
  board: (
    <>
      <rect x="3" y="4" width="5" height="16" rx="1.5" />
      <rect x="10" y="4" width="5" height="11" rx="1.5" />
      <rect x="17" y="4" width="4" height="7" rx="1.5" />
    </>
  ),
};

export function Ico({ name, className = "h-3.5 w-3.5" }: { name: keyof typeof QICON; className?: string }) {
  return <Svg className={className}>{QICON[name]}</Svg>;
}

export type PickOption = { value: string; label: string; count?: number; avatar?: boolean; /** Small note on the right when not chosen ("Current"). */ hint?: string };

/** Toolbar dropdown: icon + label trigger, rounded panel, check on the chosen row. */
export function Picker({
  icon,
  value,
  options,
  onChange,
  align = "left",
  iconOnly = false,
  title,
  fill = false,
  badge = false,
  wide = false,
}: {
  icon: keyof typeof QICON;
  value: string;
  options: PickOption[];
  onChange: (v: string) => void;
  align?: "left" | "right";
  iconOnly?: boolean;
  title?: string;
  /** Phones: stretch to the cell and open from the left edge so the menu stays on screen. */
  fill?: boolean;
  /** Icon-only: a green dot on the button (a filter other than the default is on). */
  badge?: boolean;
  /** Full width of its container, menu too (a side panel). */
  wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const chosen = options.find((o) => o.value === value) ?? options[0];
  return (
    <div ref={ref} className={`relative ${fill ? "max-sm:min-w-0 max-sm:flex-1" : ""} ${wide ? "w-full" : ""}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title={iconOnly ? (badge ? `${title}: ${chosen?.label}` : title) : undefined}
        aria-label={iconOnly ? (title ? `${title}: ${chosen?.label}` : chosen?.label) : undefined}
        className={`relative flex h-9 items-center gap-2 rounded-lg max-sm:gap-1 border border-line bg-white ${iconOnly ? "w-9 justify-center" : "px-3 max-sm:px-2.5"} ${
          fill ? "max-sm:w-full" : ""
        } ${wide ? "w-full" : ""} text-sm font-medium text-ink transition-colors hover:bg-canvas ${open ? "ring-2 ring-ink/10" : ""}`}
      >
        <Svg className={`shrink-0 ${iconOnly ? "h-4 w-4 text-ink/70" : "h-4 w-4 text-muted"} ${fill ? "max-sm:hidden" : ""}`}>{QICON[icon]}</Svg>
        {iconOnly && badge && <span aria-hidden className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-navy ring-2 ring-white" />}
        {!iconOnly && (
          <>
            <span className={`min-w-0 flex-1 truncate text-left ${wide ? "" : "max-w-[160px]"}`}>{chosen?.label}</span>
            <Svg className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""} ${fill ? "max-sm:hidden" : ""}`}>
              <path d="m6 9 6 6 6-6" />
            </Svg>
          </>
        )}
      </button>
      {open && (
        <div
          className={`animate-menu-in absolute top-full z-40 mt-2 rounded-xl border border-line bg-white p-1.5 shadow-[0_24px_60px_-16px_rgba(17,17,16,0.3)] ${
            wide ? "inset-x-0" : `w-64 ${align === "right" ? "right-0" : "left-0"}`
          } ${fill ? "max-sm:left-0 max-sm:right-auto" : ""}`}
        >
          {title && iconOnly && <div className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-wide text-muted">{title}</div>}
          {options.map((o, i) => {
            const on = o.value === value;
            return (
              <div key={o.value}>
                {i === 1 && options[0].avatar && <div className="mx-2 my-1 h-px bg-line" />}
                <button
                  type="button"
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${on ? "bg-ink/[0.05] font-medium" : "hover:bg-canvas"}`}
                >
                  {o.avatar && (
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[11px] font-semibold ${on ? "bg-navy text-white" : "bg-ink/[0.06] text-ink/70"}`}>
                      {i === 0 ? <Svg className="h-3.5 w-3.5">{QICON.user}</Svg> : initials(o.label)}
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate">{o.label}</span>
                  {on ? (
                    <Svg className="h-4 w-4 text-navy">
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </Svg>
                  ) : o.count != null ? (
                    <span className="text-xs tabular-nums text-muted">{o.count}</span>
                  ) : o.hint ? (
                    <span className="text-[11px] text-muted">{o.hint}</span>
                  ) : null}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
