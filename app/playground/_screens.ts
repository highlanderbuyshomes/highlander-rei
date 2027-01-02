// Every playground screen (the index lists these) and the /admin → /playground link mapping.
// A plain module: the index page, the client guard and the screen route all read it.

export type Screen = { href: string; label: string; group: string; note?: string };

const BOARDS = [
  ["sellers", "Sellers"],
  ["buyers", "Buyers"],
  ["agents", "Agent Outreach"],
  ["investors", "Investors"],
] as const;

const SETTINGS_TABS = [
  ["password", "Password"],
  ["team", "Team"],
  ["connections", "API Connections"],
  ["boards", "Boards & Signups"],
  ["dialer", "Dialer"],
  ["numbers", "Phone Numbers"],
  ["notifications", "Notifications"],
  ["arv", "ARV Accuracy"],
  ["offers", "Offer Forms"],
  ["templates", "Templates"],
] as const;

export const SCREENS: Screen[] = [
  { group: "Dashboard", label: "Dashboard", href: "/playground/dashboard" },
  { group: "Inbox · All boards", label: "Inbox (phones)", href: "/playground/inbox/all" },
  { group: "Inbox · All boards", label: "Thread", href: "/playground/inbox/all?c=ghl:ghl-buyers-1" },
  ...BOARDS.flatMap(([key, label]) => [
    { group: `Inbox · ${label}`, label: "Inbox", href: `/playground/inbox/${key}` },
    { group: `Inbox · ${label}`, label: "Thread + contact panel", href: `/playground/inbox/${key}?c=ghl:ghl-${key}-1` },
  ]),
  ...BOARDS.map(([key, label]) => ({ group: "List", label, href: `/playground/list/${key}` })),
  ...BOARDS.map(([key, label]) => ({ group: "Pipeline", label, href: `/playground/pipeline/${key}` })),
  { group: "E-Sign", label: "Documents", href: "/playground/esign" },
  { group: "E-Sign", label: "Documents · all", href: "/playground/esign?status=all" },
  { group: "E-Sign", label: "New agreement", href: "/playground/esign/new" },
  { group: "E-Sign", label: "Agreement detail", href: "/playground/esign/detail" },
  { group: "E-Sign", label: "Templates", href: "/playground/esign?tab=templates" },
  { group: "E-Sign", label: "Template fields", href: "/playground/esign/template-fields", note: "No PDF loaded" },
  { group: "Search", label: "Deal Search", href: "/playground/search", note: "Map needs a Maps key" },
  { group: "Dialer", label: "Source · Pipeline", href: "/playground/dialer" },
  { group: "Dialer", label: "Source · Upload list (preview)", href: "/playground/dialer?source=upload" },
  { group: "Dialer", label: "Source · Upload list (saved lists)", href: "/playground/dialer?source=upload&preview=0" },
  { group: "Dialer", label: "Source · GHL contacts (smart list)", href: "/playground/dialer?source=ghl" },
  { group: "Dialer", label: "Source · GHL not connected", href: "/playground/dialer?source=ghl&ghl=0" },
  { group: "Dialer", label: "Dialing (mid-session)", href: "/playground/dialer?session=1" },
  { group: "Dialer", label: "Buyers call session", href: "/playground/dialer?view=buyers" },
  { group: "Tasks", label: "Tasks", href: "/playground/tasks" },
  { group: "Marketing", label: "Email Marketing", href: "/playground/marketing" },
  { group: "Marketing", label: "Website signups", href: "/playground/marketing?tab=signups" },
  { group: "Marketing", label: "Home alerts", href: "/playground/marketing?tab=homes" },
  { group: "Revenue", label: "Revenue", href: "/playground/revenue" },
  ...SETTINGS_TABS.map(([key, label]) => ({ group: "Settings", label, href: `/playground/settings?tab=${key}` })),
  { group: "Login", label: "Sign in", href: "/playground/login" },
  { group: "Login", label: "Sign in · error", href: "/playground/login?error=1" },
];

const VIEWS: string[] = ["inbox", "list", "pipeline"];

/** The playground screen for an admin URL, keeping its query; null when there isn't one. */
export function toPlayground(url: URL): string | null {
  const path = url.pathname.replace(/\/+$/, "");
  const q = url.search;
  const simple = ["dashboard", "search", "dialer", "tasks", "marketing", "revenue", "settings", "login"];
  const seg = path.split("/").slice(2);
  if (path.startsWith("/admin/") && seg.length === 1 && simple.includes(seg[0])) return `/playground/${seg[0]}${q}`;
  if (path === "/admin") return "/playground/dashboard";
  if (VIEWS.includes(seg[0]) && seg.length === 1) return `/playground/${seg[0]}/sellers`;
  if (VIEWS.includes(seg[0]) && seg.length === 2) {
    // Old `?tab=` links (List, Pipeline and Inbox used to be tabs of the Pipeline page).
    const tab = url.searchParams.get("tab") ?? url.searchParams.get("view");
    const c = url.searchParams.get("c");
    const view = tab === "directory" ? "list" : tab && VIEWS.includes(tab) ? tab : c ? "inbox" : seg[0];
    return `/playground/${view}/${seg[1]}${view === "inbox" && c ? `?c=${encodeURIComponent(c)}` : ""}`;
  }
  if (seg[0] === "agreements") {
    if (seg.length === 1) return `/playground/esign${q}`;
    if (seg[1] === "new") return `/playground/esign/new${q}`;
    if (seg[1] === "templates") return "/playground/esign/template-fields";
    return "/playground/esign/detail";
  }
  if (seg[0] === "password") return "/playground/settings?tab=password";
  return null;
}
