"use client";

/**
 * The admin shell copied from the THC admin's src/app/admin/nav.tsx, in Highlander's colors:
 * a slim navy rail on desktop (hover a page for its sections), and on phones a menu button in each
 * page's header. Pages copied from THC draw their own header with <AdminNav>; Highlander's own pages
 * keep the layout's header (wrapped in <ShellHeader>).
 */

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { BOARDS } from "@/lib/hub/boards";
import { Icon, NAV_ITEMS, navItemsFor, type NavItem, type NavKey } from "./nav-items";

/** Dashboard, Pipeline, E-Sign, Search, Dialer, Tasks, Marketing, Revenue, Settings. */
export const PAGES = NAV_ITEMS;
export type AdminPage = NavKey;

/** Open state for a popover that closes on outside click or Escape. */
export function usePopover() {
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
  return { open, setOpen, ref };
}

const panel =
  "animate-menu-in absolute top-full z-50 mt-2 rounded-2xl border border-line bg-white p-1.5 text-ink shadow-[0_20px_50px_-12px_rgba(16,24,40,0.25)]";
const item = (on: boolean) =>
  `group flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition-colors ${
    on ? "bg-navy/[0.06] text-navy" : "text-ink/80 hover:bg-canvas hover:text-ink"
  }`;
/** Small badge in a menu row: gold when selected. */
const badge = (on: boolean) =>
  `flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold transition-colors ${
    on ? "bg-gold text-navy-deep" : "bg-navy/[0.07] text-navy group-hover:bg-navy/10"
  }`;

/** Highlander's round mark (THC showed its logo here). */
export function HubMark({ className = "h-9 w-9 text-sm" }: { className?: string }) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full bg-white font-semibold tracking-tight text-navy-deep ${className}`}>
      H<span className="text-gold">.</span>
    </span>
  );
}

/** The nav page for a URL (longest match wins). */
export const pageFor = (path: string): NavItem | undefined =>
  [...PAGES].sort((a, b) => b.href.length - a.href.length).find((p) => path === p.href || path.startsWith(p.href + "/"));

/**
 * Menu button, mark and current page name — the left side of a hub page's header.
 * `compact`: hide the page name on phones (the page shows its own section tabs instead).
 */
export function AdminNav({ active, compact = false, role }: { active: AdminPage; compact?: boolean; role?: string }) {
  const { open, setOpen, ref } = usePopover();
  const page = PAGES.find((p) => p.key === active);

  return (
    <div ref={ref} className="relative flex shrink-0 items-center gap-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Menu"
        aria-expanded={open}
        className={`rounded-lg p-1.5 transition-colors hover:bg-white/10 lg:hidden ${open ? "bg-white/10" : ""}`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
          <path className={`origin-center [transform-box:fill-box] transition-transform duration-200 ${open ? "translate-y-[5px] rotate-45" : ""}`} d="M4 7h16" />
          <path className={`transition-opacity duration-150 ${open ? "opacity-0" : ""}`} d="M4 12h16" />
          <path className={`origin-center [transform-box:fill-box] transition-transform duration-200 ${open ? "-translate-y-[5px] -rotate-45" : ""}`} d="M4 17h16" />
        </svg>
      </button>
      <Link href={role === "caller" ? "/admin/dialer" : "/admin/dashboard"} aria-label="Highlander REI home" className="lg:hidden">
        <HubMark />
      </Link>
      <span className={`whitespace-nowrap text-sm font-semibold tracking-tight ${compact ? "max-sm:hidden" : ""}`}>{page?.label}</span>

      {open && (
        <nav className={`${panel} left-0 w-64`} aria-label="Admin navigation">
          {navItemsFor(role).map((p) => {
            const on = p.key === active;
            return (
              <Link key={p.key} href={p.href} onClick={() => setOpen(false)} aria-current={on ? "page" : undefined} className={item(on)}>
                <span className={badge(on)}>
                  <Icon size={16}>{p.icon}</Icon>
                </span>
                <span className="font-medium">{p.label}</span>
                {on && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-gold" />}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

type Sub = { key: string; label: string; href: string };

/** Pop-out sections in the desktop rail, and which one the current URL is on. */
const SUBMENUS: Partial<Record<AdminPage, { items: readonly Sub[]; current: (path: string, q: URLSearchParams) => string }>> = {
  pipeline: {
    items: BOARDS.map((b) => ({ key: b.key, label: b.label, href: b.route })),
    current: (path) => BOARDS.find((b) => path.startsWith(b.route))?.key ?? "sellers",
  },
  marketing: {
    items: [
      { key: "email", label: "Cold emails", href: "/admin/marketing" },
      { key: "signups", label: "Website signups", href: "/admin/marketing?tab=signups" },
    ],
    current: (_, q) => (q.get("tab") === "signups" ? "signups" : "email"),
  },
};

function Flyout({ page, on, onGo }: { page: NavItem; on: boolean; onGo: (e: React.MouseEvent, href: string) => void }) {
  const q = useSearchParams();
  const path = usePathname();
  const menu = SUBMENUS[page.key];
  if (!menu) return null;
  const current = on ? menu.current(path, q) : null;
  return (
    <div className="pointer-events-none invisible absolute left-full top-0 z-50 pl-2 opacity-0 transition-opacity duration-150 group-hover:pointer-events-auto group-hover:visible group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:visible group-focus-within:opacity-100">
      <div className="w-56 rounded-2xl border border-line bg-white p-2.5 text-ink shadow-2xl shadow-navy-deep/15">
        <div className="px-2.5 pb-1.5 pt-1 text-sm font-semibold">{page.label}</div>
        {menu.items.map((t) => (
          <Link
            key={t.key}
            href={t.href}
            onClick={(e) => onGo(e, t.href)}
            aria-current={current === t.key ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors ${
              current === t.key ? "bg-gold-soft/70 font-medium text-navy" : "hover:bg-canvas"
            }`}
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${current === t.key ? "bg-gold" : "bg-navy/25"}`} />
            {t.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Calls `onDone` whenever the URL (path or query) changes: the navigation landed. */
function NavDone({ onDone }: { onDone: () => void }) {
  const path = usePathname();
  const q = useSearchParams().toString();
  useEffect(() => onDone(), [path, q, onDone]);
  return null;
}

/** Desktop rail + page-change bar around every admin page. Callers only see Dialer. */
export function AdminShell({ children, role }: { children: React.ReactNode; role?: string }) {
  const path = usePathname();
  // The item tapped lights up and a thin bar runs at the top until the next page arrives.
  const [pending, setPending] = useState<AdminPage | null>(null);
  const done = useCallback(() => setPending(null), []);
  const active = pending ?? pageFor(path)?.key;
  const go = (key: AdminPage) => (e: React.MouseEvent, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    if (href === window.location.pathname + window.location.search) return;
    setPending(key);
  };
  const items = navItemsFor(role);
  const railItem = (on: boolean) =>
    `flex w-full flex-col items-center gap-1 rounded-lg py-2 text-[10.5px] font-medium leading-none transition-colors ${
      on ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"
    }`;
  const settings = items.find((p) => p.key === "settings");
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-[70] hidden w-[var(--rail-w)] flex-col items-center bg-navy-deep pb-3 pt-5 text-white lg:flex">
        <Link href={role === "caller" ? "/admin/dialer" : "/admin/dashboard"} aria-label="Highlander REI home" className="mb-5">
          <HubMark className="h-10 w-10 text-base" />
        </Link>
        <span className="mb-3 h-px w-9 bg-white/10" />
        <nav className="flex w-full flex-1 flex-col items-center gap-0.5 px-1.5" aria-label="Admin navigation">
          {items
            .filter((p) => p.key !== "settings")
            .map((p) => {
              const on = p.key === active;
              return (
                <div key={p.key} className="group relative w-full">
                  <Link href={p.href} onClick={(e) => go(p.key)(e, p.href)} aria-current={on ? "page" : undefined} className={railItem(on)}>
                    <Icon size={20} className={on ? "text-gold" : undefined}>
                      {p.icon}
                    </Icon>
                    {p.label}
                  </Link>
                  <Suspense>
                    <Flyout page={p} on={on} onGo={go(p.key)} />
                  </Suspense>
                </div>
              );
            })}
        </nav>
        {/* Settings pinned to the bottom of the rail. */}
        {settings && (
          <div className="w-full px-1.5">
            <Link
              href={settings.href}
              onClick={(e) => go("settings")(e, settings.href)}
              aria-current={active === "settings" ? "page" : undefined}
              className={`mt-2 ${railItem(active === "settings")}`}
            >
              <Icon size={20} className={active === "settings" ? "text-gold" : undefined}>
                {settings.icon}
              </Icon>
              Settings
            </Link>
          </div>
        )}
      </aside>
      <Suspense>
        <NavDone onDone={done} />
      </Suspense>
      {pending && (
        <div className="fixed inset-x-0 top-0 z-[80] h-0.5 overflow-hidden lg:left-[var(--rail-w)]" aria-hidden>
          <div className="animate-nav-bar h-full w-1/3 bg-gold" />
        </div>
      )}
      <div className="admin-shell lg:pl-[var(--rail-w)]">{children}</div>
    </>
  );
}

/** The layout's Highlander header, left off on pages that draw their own (NavItem.ownHeader). */
export function ShellHeader({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return pageFor(path)?.ownHeader ? null : <>{children}</>;
}
