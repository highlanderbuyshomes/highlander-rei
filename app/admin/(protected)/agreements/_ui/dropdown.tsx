"use client";

// THC E-Sign's Dropdown (src/app/admin/sign/sign-admin.tsx): a clean popover in place of the browser's select,
// with a check on the current choice. Arrow keys, Enter and Escape work; a click outside closes it.
// With `name` it also posts its value with the form.
import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export type Opt = { value: string; label: string; count?: number };

export function Dropdown({
  value,
  options,
  onChange,
  label,
  name,
  icon,
  disabled,
  placeholder,
  variant = "field",
  align = "left",
  className = "",
}: {
  value: string;
  options: Opt[];
  onChange: (v: string) => void;
  label: string;
  name?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  /** Shown when no option matches `value` (a form field with nothing chosen yet). */
  placeholder?: string;
  variant?: "field" | "filter";
  align?: "left" | "right";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const current = options.find((o) => o.value === value) ?? (placeholder !== undefined ? null : options[0]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const show = () => {
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") return setOpen(false);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return show();
      setActive((a) => (a + (e.key === "ArrowDown" ? 1 : options.length - 1)) % options.length);
    }
    if ((e.key === "Enter" || e.key === " ") && open) {
      e.preventDefault();
      pick(options[active].value);
    }
  };

  const trigger =
    variant === "filter"
      ? "h-9 rounded-lg bg-canvas/70 px-2.5 hover:bg-canvas focus-visible:bg-white focus-visible:ring-2 focus-visible:ring-navy/15"
      : "h-10 rounded-lg border border-line bg-white px-3 hover:border-navy/30 focus-visible:border-navy/50 focus-visible:ring-4 focus-visible:ring-navy/10";

  return (
    <div ref={box} className={`relative min-w-0 ${variant === "filter" ? "flex-1 sm:flex-none" : ""} ${className}`} onKeyDown={onKey}>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        onClick={() => (open ? setOpen(false) : show())}
        className={`flex w-full items-center gap-2 text-left text-sm font-medium text-ink outline-none transition disabled:cursor-default disabled:bg-canvas disabled:text-muted ${trigger}`}
      >
        {icon}
        <span className={`min-w-0 flex-1 truncate ${current ? "" : "font-normal text-muted/70"}`}>{current?.label ?? placeholder}</span>
        {current?.count !== undefined && <span className="text-xs tabular-nums text-muted">{current.count}</span>}
        {!disabled && <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} strokeWidth={2} />}
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label={label}
          className={`animate-menu-in absolute top-full z-30 mt-1.5 min-w-full overflow-hidden rounded-xl border border-line/80 bg-white p-1 shadow-[0_8px_24px_rgba(16,24,40,0.08)] ${align === "right" ? "right-0" : "left-0"}`}
        >
          {options.map((o, k) => {
            const on = o.value === value;
            return (
              <li key={o.value} role="option" aria-selected={on}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(k)}
                  onClick={() => pick(o.value)}
                  className={`flex w-full items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-2 text-left text-sm transition-colors ${
                    k === active ? "bg-canvas" : ""
                  } ${on ? "font-medium text-navy" : "text-ink"}`}
                >
                  <span className="flex-1">{o.label}</span>
                  {o.count !== undefined && <span className="text-xs tabular-nums text-muted">{o.count}</span>}
                  <Check className={`h-3.5 w-3.5 shrink-0 ${on ? "text-navy" : "invisible"}`} strokeWidth={2.5} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
