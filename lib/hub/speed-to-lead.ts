/**
 * Speed-to-lead metrics for the Dashboard (THC's Control Center, rebuilt on the four GHL pipelines).
 * Pure functions only (no GHL, no database), so the server, the client view and the tests share them.
 *
 * Definitions (every one reads the boards picked on the Dashboard):
 * - New leads: opportunities created inside the window (10, 30 or 90 days), any status.
 * - Inbound leads: new leads whose GHL source is not a list import (source matching LIST_SOURCE: import,
 *   CSV, upload, bulk, list, skip trace, PropStream, cold …). The source is used, not who wrote first,
 *   because on a web-form lead we text first; first-message direction would count it as outbound.
 * - Hot: the contact carries a "hot" / "hot lead" tag (any case), or is starred in the hub inbox.
 * - Contact rate: share of the window's inbound leads with a two-way conversation (at least one message
 *   from them and one from us) or whose card has moved past the pipeline's first stage.
 * - Speed to lead: median time from the card's creation to our first outbound call or text, over inbound
 *   leads created in the last 7 days that we have reached (a first touch before the card existed is skipped).
 * - Awaiting reply: an open card whose latest message from them (call or text) is newer than our latest
 *   outbound, unless it was marked done (✓) after that message.
 * - Touches: our outbound calls + texts (from the last 100 messages GHL keeps per conversation), out of 30.
 */
import type { BoardKey } from "./boards";

export const DAY = 86_400_000;
export const TOUCH_GOAL = 30;
/** Windows on the ⋯ menu; the first is the default. */
export const RANGES = [
  { value: "10", label: "Last 10 days", short: "10D", days: 10 },
  { value: "30", label: "Last 30 days", short: "30D", days: 30 },
  { value: "90", label: "Last 90 days", short: "90D", days: 90 },
] as const;
export const SPEED_DAYS = 7;

export type Kind = "call" | "text";
export type Touch = { at: number; kind: Kind };
/** What one contact's GHL conversation says, kept in kv `ghl_activity` (contactId → Activity). */
export type Activity = {
  /** Our outbound calls and texts. */
  calls: number;
  texts: number;
  firstOut: number | null;
  lastOut: Touch | null;
  lastIn: Touch | null;
  firstIn: number | null;
};

export type DashLead = {
  /** Opportunity id. */
  id: string;
  contactId: string;
  board: BoardKey;
  name: string;
  /** Sellers: the property address (the GHL card name, else the contact address). Other boards: null. */
  sub: string | null;
  stage: string;
  /** Still in the pipeline's first stage. */
  firstStage: boolean;
  open: boolean;
  source: string | null;
  reps: string[];
  hot: boolean;
  createdAt: number;
  lastIn: Touch | null;
  /** at 0 kind text when only GHL's "last outbound date" is known. */
  lastOut: Touch | null;
  firstOut: number | null;
  /** null when we have no message history for them yet. */
  touches: { call: number; text: number } | null;
};

/** GHL message → call or text; null for anything that isn't one (emails, activity notes). */
export function messageKind(type: string | null | undefined): Kind | null {
  const t = (type ?? "").toUpperCase();
  if (/CALL|VOICEMAIL|PHONE|IVR/.test(t)) return "call";
  if (/SMS|WHATSAPP|FACEBOOK|INSTAGRAM|GMB|LIVE_CHAT|WEBCHAT/.test(t)) return "text";
  return null;
}

export type RawMessage = { direction?: string | null; messageType?: string | null; dateAdded?: string | null };

/** One conversation's messages (any order) → the Activity they show. Null when none is a call or text. */
export function summarize(msgs: RawMessage[]): Activity | null {
  const a: Activity = { calls: 0, texts: 0, firstOut: null, lastOut: null, lastIn: null, firstIn: null };
  let any = false;
  for (const m of msgs) {
    const kind = messageKind(m.messageType);
    const at = m.dateAdded ? new Date(m.dateAdded).getTime() : NaN;
    if (!kind || !Number.isFinite(at)) continue;
    any = true;
    if (m.direction === "inbound") {
      if (!a.lastIn || at > a.lastIn.at) a.lastIn = { at, kind };
      if (a.firstIn == null || at < a.firstIn) a.firstIn = at;
    } else {
      if (kind === "call") a.calls++;
      else a.texts++;
      if (!a.lastOut || at > a.lastOut.at) a.lastOut = { at, kind };
      if (a.firstOut == null || at < a.firstOut) a.firstOut = at;
    }
  }
  return any ? a : null;
}

const minOf = (a: number | null, b: number | null) => (a == null ? b : b == null ? a : Math.min(a, b));
const later = (a: Touch | null, b: Touch | null) => (!a ? b : !b ? a : b.at >= a.at ? b : a);

/**
 * A fresh summary on top of the stored one. GHL returns only the latest 100 messages, so the firsts keep the
 * earliest ever seen and the counts never go down.
 */
export function mergeActivity(prev: Activity | null | undefined, next: Activity): Activity {
  if (!prev) return next;
  return {
    calls: Math.max(prev.calls, next.calls),
    texts: Math.max(prev.texts, next.texts),
    firstOut: minOf(prev.firstOut, next.firstOut),
    firstIn: minOf(prev.firstIn, next.firstIn),
    lastOut: later(prev.lastOut, next.lastOut),
    lastIn: later(prev.lastIn, next.lastIn),
  };
}

/** Sources that mean a list import, not someone reaching out. */
export const LIST_SOURCE = /import|csv|upload|bulk|\blist\b|skip ?trac|propstream|batch|cold|nationwide/i;
/** "hot", "Hot Lead", "hot leads", "hot-lead", "hot_lead", "🔥", "🔥 hot" (any case). */
export const HOT_TAG = /^(?:🔥|(?:🔥\s*)?hot(?:[\s_-]*leads?)?)$/iu;

export const isHot = (tags: string[], starred = false) => starred || tags.some((t) => HOT_TAG.test(t.trim()));
export const isInbound = (l: Pick<DashLead, "source">) => !LIST_SOURCE.test(l.source ?? "");
export const inWindow = (createdAt: number, days: number, now: number) => createdAt > now - days * DAY && createdAt <= now;

export const newLeads = <L extends DashLead>(leads: L[], days: number, now: number) => leads.filter((l) => inWindow(l.createdAt, days, now));
export const inboundLeads = <L extends DashLead>(leads: L[], days: number, now: number) => newLeads(leads, days, now).filter(isInbound);

export const contacted = (l: DashLead) => (!!l.lastIn && !!l.lastOut) || !l.firstStage;

/** { rate 0–100 or null when there are no inbound leads, contacted, of }. */
export function contactRate(leads: DashLead[], days: number, now: number) {
  const inbound = inboundLeads(leads, days, now);
  const n = inbound.filter(contacted).length;
  return { rate: inbound.length ? Math.round((n / inbound.length) * 100) : null, contacted: n, of: inbound.length };
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Median ms from card created to our first call/text, inbound leads of the last 7 days; null when none reached. */
export function speedToLead(leads: DashLead[], now: number, days = SPEED_DAYS): number | null {
  const gaps = inboundLeads(leads, days, now)
    .filter((l) => l.firstOut != null && l.firstOut >= l.createdAt)
    .map((l) => l.firstOut! - l.createdAt);
  return median(gaps);
}

/** contactId → when its row was marked done (ms). */
export type Dismissed = Record<string, number>;

export function isAwaiting(l: DashLead, dismissed: Dismissed = {}) {
  if (!l.open || !l.lastIn) return false;
  if (l.lastIn.at <= (l.lastOut?.at ?? 0)) return false;
  return !(dismissed[l.contactId] >= l.lastIn.at);
}

export const touchCount = (l: Pick<DashLead, "touches">) => (l.touches ? l.touches.call + l.touches.text : 0);

export type Queue = "awaiting" | "new" | "hot";

/** One row per contact: the first one seen wins (callers sort first). */
function onePerContact<L extends DashLead>(leads: L[]) {
  const seen = new Set<string>();
  return leads.filter((l) => !seen.has(l.contactId) && (seen.add(l.contactId), true));
}

const lastTouch = (l: DashLead) => Math.max(l.lastIn?.at ?? 0, l.lastOut?.at ?? 0) || l.createdAt;

/**
 * The three tabs. Awaiting: freshest reply first. New: cards created in the window (any status, same as the tile), newest first.
 * Hot: open hot cards, longest since the last call or text first. `rep` "all" = everyone.
 */
export function queues<L extends DashLead>(leads: L[], o: { days: number; now: number; rep: string; dismissed?: Dismissed }) {
  const mine = leads.filter((l) => o.rep === "all" || l.reps.includes(o.rep));
  const awaiting = onePerContact(mine.filter((l) => isAwaiting(l, o.dismissed)).sort((a, b) => b.lastIn!.at - a.lastIn!.at));
  const fresh = onePerContact(newLeads(mine, o.days, o.now).sort((a, b) => b.createdAt - a.createdAt));
  const hot = onePerContact(mine.filter((l) => l.open && l.hot).sort((a, b) => lastTouch(a) - lastTouch(b)));
  return { awaiting, new: fresh, hot };
}
