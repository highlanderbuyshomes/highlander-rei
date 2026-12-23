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
  ["arv", "ARV Accuracy"],
  ["billing", "Billing"],
] as const;

export const SCREENS: Screen[] = [
  { group: "Dashboard", label: "Dashboard", href: "/playground/dashboard" },
  ...BOARDS.flatMap(([key, label]) => [
    { group: `Pipeline · ${label}`, label: "List View", href: `/playground/pipeline/${key}` },
    { group: `Pipeline · ${label}`, label: "Pipeline", href: `/playground/pipeline/${key}?tab=pipeline` },
    { group: `Pipeline · ${label}`, label: "Inbox", href: `/playground/pipeline/${key}?tab=inbox` },
    { group: `Pipeline · ${label}`, label: "Thread + contact panel", href: `/playground/pipeline/${key}?tab=inbox&c=ghl:ghl-${key}-1` },
  ]),
  { group: "E-Sign", label: "Documents", href: "/playground/esign" },
  { group: "E-Sign", label: "Documents · all", href: "/playground/esign?status=all" },
  { group: "E-Sign", label: "New agreement", href: "/playground/esign/new" },
  { group: "E-Sign", label: "Agreement detail", href: "/playground/esign/detail" },
  { group: "E-Sign", label: "Templates", href: "/playground/esign?tab=templates" },
  { group: "E-Sign", label: "Template fields", href: "/playground/esign/template-fields", note: "No PDF loaded" },
  { group: "Search", label: "Deal Search", href: "/playground/search", note: "Map needs a Maps key" },
  { group: "Dialer", label: "Buyer dialer", href: "/playground/dialer" },
  { group: "Tasks", label: "Tasks", href: "/playground/tasks" },
  { group: "Marketing", label: "Cold emails", href: "/playground/marketing" },
  { group: "Marketing", label: "Website signups", href: "/playground/marketing?tab=signups" },
  { group: "Revenue", label: "Revenue", href: "/playground/revenue" },
  ...SETTINGS_TABS.map(([key, label]) => ({ group: "Settings", label, href: `/playground/settings?tab=${key}` })),
  { group: "Login", label: "Sign in", href: "/playground/login" },
  { group: "Login", label: "Sign in · error", href: "/playground/login?error=1" },
];

/** The playground screen for an admin URL, keeping its query; null when there isn't one. */
export function toPlayground(url: URL): string | null {
  const path = url.pathname.replace(/\/+$/, "");
  const q = url.search;
  const simple = ["dashboard", "search", "dialer", "tasks", "marketing", "revenue", "settings", "login"];
  const seg = path.split("/").slice(2);
  if (path.startsWith("/admin/") && seg.length === 1 && simple.includes(seg[0])) return `/playground/${seg[0]}${q}`;
  if (path === "/admin" || path === "/admin/pipeline") return "/playground/pipeline/sellers";
  if (seg[0] === "pipeline" && seg.length === 2) return `/playground/pipeline/${seg[1]}${q}`;
  if (seg[0] === "agreements") {
    if (seg.length === 1) return `/playground/esign${q}`;
    if (seg[1] === "new") return `/playground/esign/new${q}`;
    if (seg[1] === "templates") return "/playground/esign/template-fields";
    return "/playground/esign/detail";
  }
  if (seg[0] === "password") return "/playground/settings?tab=password";
  return null;
}
