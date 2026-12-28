import type { ReactNode } from "react";

export type NavKey = "dashboard" | "inbox" | "list" | "pipeline" | "sign" | "search" | "deals" | "dialer" | "tasks" | "marketing" | "revenue" | "settings";

export type NavItem = {
  key: NavKey;
  href: string;
  label: string;
  icon: ReactNode;
  /**
   * The page draws its own header with <AdminNav> (the screens copied from the THC admin), so the
   * layout's Highlander header is left off. Set it when a hub screen lands on that route.
   */
  ownHeader: boolean;
};

// 24px stroke icons, drawn for Icon() below (stroke 1.8, round caps). Mostly the THC admin's.
export const NAV_ITEMS: NavItem[] = [
  {
    key: "dashboard",
    href: "/admin/dashboard",
    label: "Dashboard",
    ownHeader: true,
    icon: (
      <>
        <rect x="3" y="3" width="7" height="9" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="12" width="7" height="9" rx="1.5" />
        <rect x="3" y="16" width="7" height="5" rx="1.5" />
      </>
    ),
  },
  {
    key: "inbox",
    href: "/admin/inbox",
    label: "Inbox",
    ownHeader: true,
    icon: (
      <>
        <path d="M22 12h-6l-2 3h-4l-2-3H2" />
        <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z" />
      </>
    ),
  },
  {
    key: "pipeline",
    href: "/admin/pipeline",
    label: "Pipeline",
    ownHeader: true,
    icon: (
      <>
        <rect x="3" y="4" width="5" height="16" rx="1.5" />
        <rect x="10" y="4" width="5" height="11" rx="1.5" />
        <rect x="17" y="4" width="4" height="7" rx="1.5" />
      </>
    ),
  },
  {
    key: "list",
    href: "/admin/list",
    label: "Contacts",
    ownHeader: true,
    icon: (
      <>
        <path d="M9 6h12M9 12h12M9 18h12" />
        <circle cx="4.5" cy="6" r="1" />
        <circle cx="4.5" cy="12" r="1" />
        <circle cx="4.5" cy="18" r="1" />
      </>
    ),
  },
  {
    key: "deals",
    href: "/admin/deals",
    label: "Deals",
    ownHeader: false,
    icon: (
      <>
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7" />
        <path d="M3 12.5h18" />
      </>
    ),
  },
  {
    key: "dialer",
    href: "/admin/dialer",
    label: "Dialer",
    ownHeader: false,
    icon: (
      <path d="M21 16.4v2.9a1.9 1.9 0 0 1-2.1 1.9 18.8 18.8 0 0 1-8.2-2.9 18.5 18.5 0 0 1-5.7-5.7A18.8 18.8 0 0 1 2.1 4.4 1.9 1.9 0 0 1 4 2.3h2.9a1.9 1.9 0 0 1 1.9 1.6c.1.9.4 1.8.7 2.7a1.9 1.9 0 0 1-.4 2L7.8 9.8a15.2 15.2 0 0 0 5.7 5.7l1.2-1.2a1.9 1.9 0 0 1 2-.4c.9.3 1.8.6 2.7.7a1.9 1.9 0 0 1 1.6 1.8Z" />
    ),
  },
  {
    key: "sign",
    href: "/admin/agreements",
    label: "E-Sign",
    ownHeader: false,
    icon: (
      <>
        <path d="M15.5 4.5 19.5 8.5 9 19H5v-4Z" />
        <path d="M13 7l4 4" />
        <path d="M3 21h18" />
      </>
    ),
  },
  {
    key: "search",
    href: "/admin/search",
    label: "Search",
    ownHeader: false,
    icon: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m20 20-4.6-4.6" />
        <path d="M7.5 11 10.5 8.3 13.5 11M8.7 10v2.8h3.6V10" />
      </>
    ),
  },
  {
    key: "tasks",
    href: "/admin/tasks",
    label: "Tasks",
    ownHeader: true,
    icon: (
      <>
        <path d="m3 6 1.5 1.5L7.5 4.5M3 12.5 4.5 14l3-3M3 19l1.5 1.5 3-3" />
        <path d="M11 6h10M11 12.5h10M11 19h10" />
      </>
    ),
  },
  {
    key: "marketing",
    href: "/admin/marketing",
    label: "Marketing",
    ownHeader: true,
    icon: (
      <>
        <path d="M3 10v4a1 1 0 0 0 1 1h3l6 4V5L7 9H4a1 1 0 0 0-1 1Z" />
        <path d="M16.5 8.5a5 5 0 0 1 0 7M19.5 5.5a9 9 0 0 1 0 13" />
      </>
    ),
  },
  {
    key: "revenue",
    href: "/admin/revenue",
    label: "Revenue",
    ownHeader: true,
    icon: (
      <>
        <path d="M22 7 13.5 15.5 8.5 10.5 2 17" />
        <path d="M16 7h6v6" />
      </>
    ),
  },
  {
    key: "settings",
    href: "/admin/settings",
    label: "Settings",
    ownHeader: false,
    icon: (
      <>
        <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
        <circle cx="16" cy="7" r="2.2" />
        <circle cx="10" cy="17" r="2.2" />
      </>
    ),
  },
];

/** Callers (VAs) only get the Dialer; everything else is admin-only. */
export function navItemsFor(role?: string) {
  return role === "caller" ? NAV_ITEMS.filter((item) => item.key === "dialer") : NAV_ITEMS;
}

export function activeNavItem(pathname: string) {
  return NAV_ITEMS.find((item) => pathname === item.href || pathname.startsWith(item.href + "/"));
}

export function Icon({ children, size = 18, className }: { children: ReactNode; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}
