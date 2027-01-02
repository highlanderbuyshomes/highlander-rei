// Which alerts each admin gets (Settings → Notifications). Saved per user in hub_kv as notify_prefs:<userId>;
// nothing saved means everything on.

export const NOTIFY_KINDS = ["lead", "move", "text", "call", "heart"] as const;
export type NotifyKind = (typeof NOTIFY_KINDS)[number];
export type NotifyPrefs = { push: Record<NotifyKind, boolean>; forwardTexts: boolean };

export const NOTIFY_LABELS: Record<NotifyKind, { title: string; hint: string }> = {
  lead: { title: "New leads", hint: "Website forms and signups" },
  move: { title: "Pipeline moves", hint: "A lead changes stage or moves to another board" },
  text: { title: "Text messages", hint: "Texts to any Highlander number" },
  call: { title: "Missed calls", hint: "Calls to a Highlander number nobody picked up" },
  heart: { title: "Homes clients like", hint: "A client hearts a home on their Home alerts page" },
};

export const DEFAULT_PREFS: NotifyPrefs = { push: { lead: true, move: true, text: true, call: true, heart: true }, forwardTexts: true };

export const prefsKey = (userId: string) => `notify_prefs:${userId}`;

const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);

export function parsePrefs(v: unknown): NotifyPrefs {
  const o = v && typeof v === "object" ? (v as { push?: Record<string, unknown>; forwardTexts?: unknown }) : {};
  const push = Object.fromEntries(NOTIFY_KINDS.map((k) => [k, bool(o.push?.[k], DEFAULT_PREFS.push[k])])) as Record<NotifyKind, boolean>;
  return { push, forwardTexts: bool(o.forwardTexts, DEFAULT_PREFS.forwardTexts) };
}

/** Whether a push of this kind goes to someone with these prefs (an alert with no kind, like the test, always does). */
export const allows = (p: NotifyPrefs, kind: NotifyKind | undefined) => !kind || p.push[kind];
