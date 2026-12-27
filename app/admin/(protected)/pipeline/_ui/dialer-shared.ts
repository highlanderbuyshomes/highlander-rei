// Buyer call sessions: the rules both the browser and the server use (no server-only imports here).
// Copied from the THC admin's src/app/admin/buyer-list/dialer-shared.ts (deal texts left behind).
import type { DirectoryBuyer } from "@/lib/hub/buyer-directory";

/**
 * Call results for retail buyers, in buying order. When the GHL Buyers pipeline has a stage named like a
 * result ("Showings", "Writing Offer"…), logging it moves the buyer's card there.
 */
export const OUTCOMES = [
  { id: "not-interested", label: "Not interested", dot: "bg-muted", tag: null, skip: false },
  { id: "interested", label: "Interested", dot: "bg-navy/40", tag: null, skip: false },
  { id: "follow-up", label: "Follow up made", dot: "bg-navy/50", tag: null, skip: false },
  { id: "qualified", label: "Qualified", dot: "bg-navy/60", tag: null, skip: false },
  { id: "booked-appointment", label: "Booked appointment", dot: "bg-navy/80", tag: null, skip: false },
  { id: "scheduled-showings", label: "Scheduled showings", dot: "bg-navy", tag: null, skip: false },
  { id: "home-search", label: "Home Search", dot: "bg-gold/60", tag: null, skip: false },
  { id: "showings", label: "Showings", dot: "bg-gold/80", tag: null, skip: false },
  { id: "writing-offer", label: "Writing Offer", dot: "bg-gold", tag: null, skip: false },
  { id: "other", label: "Other", dot: "bg-muted/40", tag: null, skip: false },
] as const;

/**
 * Call results for the other boards, in pipeline order. Ids carry the board so a result reads right in any
 * call history. `kind`: the dialer asks more for it (an appointment's time and how they meet; a walkthrough's
 * time and address, with reminder texts). Like Buyers, a result moves the card to a stage named like it.
 */
type BoardOutcome = { id: string; label: string; dot: string; tag: null; skip: false; kind?: ResultKind };
export type ResultKind = "appointment" | "walkthrough";
const results = (board: string, list: [string, string, ResultKind?][]): BoardOutcome[] => {
  const dots = ["bg-navy/30", "bg-navy/40", "bg-navy/50", "bg-navy/60", "bg-navy/80", "bg-navy", "bg-gold/60", "bg-gold/80", "bg-gold"];
  return list.map(([id, label, kind], i) => ({
    id: `${board}:${id}`,
    label,
    dot: id === "other" || id === "not-interested" ? "bg-muted/40" : dots[Math.min(i, dots.length - 1)],
    tag: null,
    skip: false,
    ...(kind ? { kind } : {}),
  }));
};
export const SELLER_OUTCOMES = results("seller", [
  ["contacted", "Contacted"],
  ["interested", "Interested"],
  ["cash-offer", "Cash Offer"],
  ["listing", "Listing"],
  ["creative-finance", "Creative Finance"],
  ["offer-made", "Offer Made"],
  ["appointment", "Appointment Scheduled", "appointment"],
  ["agreement-signed", "Agreement Signed"],
  ["follow-up", "Follow Up"],
  ["other", "Other"],
]);
export const INVESTOR_OUTCOMES = results("investor", [
  ["contacted", "Contacted"],
  ["interested", "Interested"],
  ["deal-sent", "Deal Sent"],
  ["assigned", "Assigned"],
  ["emd-in", "EMD In"],
  ["walkthrough", "Walkthrough Scheduled", "walkthrough"],
  ["follow-up", "Follow Up"],
  ["not-interested", "Not Interested"],
  ["other", "Other"],
]);
export const AGENT_OUTCOMES = results("agent", [
  ["new-lead", "New Lead"],
  ["contacted", "Contacted"],
  ["investor-friendly", "Investor Friendly"],
  ["deal-sent", "Deal Sent"],
  ["other", "Other"],
]);
const BOARD_OUTCOMES = [...SELLER_OUTCOMES, ...INVESTOR_OUTCOMES, ...AGENT_OUTCOMES];

/**
 * Agent Outreach results that may put someone on the board. Any other result on someone without a card
 * (a listing agent dialed from Deal Search) is logged on their contact only.
 */
export const AGENT_CARD_RESULTS = new Set(["agent:new-lead", "agent:contacted"]);

/** A board's result buttons: Buyers' OUTCOMES, or that board's own list. */
export function boardOutcomes(board: string): OutcomeOption[] {
  if (board === "sellers") return SELLER_OUTCOMES;
  if (board === "investors") return INVESTOR_OUTCOMES;
  if (board === "agents") return AGENT_OUTCOMES;
  return [...OUTCOMES];
}

/** What a result asks for beyond itself: its kind, or "appointment" for an older "Booked appointment" stage result. */
export function resultKind(id: string | null | undefined): ResultKind | null {
  if (!id) return null;
  const hit = BOARD_OUTCOMES.find((o) => o.id === id);
  if (hit) return hit.kind ?? null;
  return isBookedAppointment(outcome(id)?.label) ? "appointment" : null;
}

/** How a seller appointment happens. */
export const MEETING_MODES = [
  { id: "in-person", label: "In person" },
  { id: "phone", label: "Over the phone" },
] as const;
export type MeetingMode = (typeof MEETING_MODES)[number]["id"];

/** Walkthrough reminder texts go out this long before it (ms). */
export const WALKTHROUGH_REMINDERS = [60 * 60_000, 30 * 60_000];

/** How the line went, when there was no real conversation (or alongside one). `skip` = never dial again. */
export const PHONE_STATUSES = [
  { id: "no-answer", label: "No answer", tag: null, skip: false },
  { id: "voicemail", label: "Left voicemail", tag: null, skip: false },
  { id: "busy", label: "Busy", tag: null, skip: false },
  { id: "call-back", label: "Call back later", tag: null, skip: false },
  { id: "wrong-number", label: "Wrong number", tag: "wrong-number", skip: true },
  { id: "disconnected", label: "Disconnected", tag: "disconnected", skip: true },
  { id: "dnc", label: "Do not call", tag: "dnc", skip: true },
] as const;

/** Results logged before the current list, so old history still reads right. */
const LEGACY: Record<string, { label: string; skip: boolean }> = {
  talked: { label: "Talked", skip: false },
  "not-buying": { label: "Not buying now", skip: false },
  "deal-sent": { label: "Deal sent", skip: false },
  underwriting: { label: "Underwriting", skip: false },
  walkthrough: { label: "Scheduled walkthrough", skip: false },
  "emd-sent": { label: "EMD sent", skip: false },
  assigned: { label: "Deal assigned", skip: false },
  vip: { label: "VIP Buyer", skip: false },
};

export type OutcomeId = (typeof OUTCOMES)[number]["id"];
export type StatusId = (typeof PHONE_STATUSES)[number]["id"];
type Result = { id: string; label: string; tag: string | null; skip: boolean };

/** Any result id (outcome, phone status or an older one) → its label and rules. */
export function outcome(id: string | null | undefined): Result | null {
  if (!id) return null;
  const stage = stageOutcome(id);
  if (stage) return stage;
  const hit = OUTCOMES.find((o) => o.id === id) ?? BOARD_OUTCOMES.find((o) => o.id === id) ?? PHONE_STATUSES.find((o) => o.id === id);
  if (hit) return hit;
  return LEGACY[id] ? { id, tag: null, ...LEGACY[id] } : null;
}

/**
 * Boards whose call results are their own GHL pipeline stages (Agent Outreach): one result per stage,
 * id "stage:<stage name>", so a logged call still reads right after the stage is gone.
 */
export const STAGE_PREFIX = "stage:";
export const stageOutcomeId = (stageName: string) => `${STAGE_PREFIX}${stageName}`;
export function stageOutcome(id: string): Result | null {
  if (!id.startsWith(STAGE_PREFIX) || id.length <= STAGE_PREFIX.length) return null;
  return { id, label: id.slice(STAGE_PREFIX.length), tag: null, skip: false };
}
/** A "Booked appointment" result (a pipeline stage named like that): the dialer asks when, and it goes on the calendar. */
export const isBookedAppointment = (label: string | null | undefined) => !!label && /\bbook/i.test(label) && /appoint|appt/i.test(label);

/** A result button in the dialer: Buyers' OUTCOMES, or one per pipeline stage. */
export type OutcomeOption = { id: string; label: string; dot: string; kind?: ResultKind };
const STAGE_DOTS = ["bg-muted", "bg-navy/40", "bg-navy/60", "bg-navy/80", "bg-navy", "bg-gold/60", "bg-gold/80", "bg-gold"];
/** The dialer's result buttons for a board whose results are its stages (in pipeline order). */
export function stageOutcomes(stages: { name: string }[]): OutcomeOption[] {
  return stages.map((s, i) => ({
    id: stageOutcomeId(s.name),
    label: s.name,
    dot: /vip/i.test(s.name) ? "bg-gold ring-2 ring-gold-soft" : STAGE_DOTS[Math.min(i, STAGE_DOTS.length - 1)],
  }));
}

/** One logged call. `outcome`: how it went (or the phone status when there's no outcome); `status`: the line. */
export type CallLog = { at: number; outcome: string; status: string | null; note: string | null; by: string | null };
export const callLabel = (c: Pick<CallLog, "outcome" | "status">) =>
  [outcome(c.outcome)?.label ?? c.outcome, c.status && c.status !== c.outcome ? outcome(c.status)?.label : null].filter(Boolean).join(" · ");

export type SessionOptions = {
  /** Skip buyers called in the last N days (0 = call everyone). */
  recentDays: number;
};
export const DEFAULT_OPTIONS: SessionOptions = { recentDays: 3 };

export type Eligibility = { queue: DirectoryBuyer[]; noPhone: number; recent: number; blocked: number };

/**
 * Tags a "never call" phone status puts on the GHL contact. Tags live on the contact, which every board shares,
 * so a DNC logged on one pipeline blocks calls on all of them.
 */
/** Why this person can't be called (from their GHL tags), or null when they can. */
export function callBlocked(p: { tags?: string[] | null }): string | null {
  const tags = (p.tags ?? []).map((t) => t.toLowerCase());
  if (tags.some((t) => t === "dnc" || t === "do not call" || t === "do-not-call")) return "Do not call";
  if (tags.includes("wrong-number")) return "Wrong number";
  if (tags.includes("disconnected")) return "Disconnected";
  return null;
}

/** Who a call session dials, in the order picked: has a phone, not marked wrong number / DNC, not called lately. */
export function eligible(buyers: DirectoryBuyer[], history: Record<string, CallLog[]>, o: SessionOptions, now: number): Eligibility {
  const out: Eligibility = { queue: [], noPhone: 0, recent: 0, blocked: 0 };
  for (const b of buyers) {
    const calls = history[b.id] ?? [];
    if (!b.phone) out.noPhone++;
    else if (callBlocked(b) || calls.some((c) => outcome(c.outcome)?.skip || outcome(c.status)?.skip)) out.blocked++;
    else if (o.recentDays > 0 && calls[0] && now - calls[0].at < o.recentDays * 86_400_000) out.recent++;
    else out.queue.push(b);
  }
  return out;
}

const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, " ")
      .split(/\s+/)
      .filter((w) => w && !["the", "a", "to", "for"].includes(w))
      .map((w) => w.replace(/(ed|ing|s)$/, "")),
  );

/** The pipeline stage a result moves the card to: same words in any order ("Scheduled walkthrough" ↔ "Walkthrough Scheduled"). */
export function stageFor<S extends { id: string; name: string }>(label: string, stages: S[]): S | null {
  const want = words(label);
  return stages.find((s) => {
    const have = words(s.name);
    return have.size === want.size && [...want].every((w) => have.has(w));
  }) ?? null;
}

/** A buyer's buy box as the call session edits it. Areas: cities, "X County" and state codes. */
export type BuyBox = {
  areas: string[];
  /** One real price range (older bucket values are read in as the span they cover). */
  priceMin: number | null;
  priceMax: number | null;
  propertyTypes: string[];
  strategies: string[];
  funding: string;
  closeTime: string;
  proofOfFunds: string;
  titleCompany: string;
  minBeds: number | null;
  minBaths: number | null;
  minSqft: number | null;
  maxSqft: number | null;
  minYear: number | null;
};

export const buyBoxOf = (b: DirectoryBuyer): BuyBox => ({
  areas: [...b.cities, ...b.counties.map((c) => `${c} County`), ...b.states],
  ...parsePriceRange(b.priceRanges),
  propertyTypes: b.propertyTypes,
  strategies: b.strategies,
  funding: b.funding ?? "",
  closeTime: b.closeTime ?? "",
  proofOfFunds: b.proofOfFunds ?? "",
  titleCompany: b.titleCompany ?? "",
  minBeds: b.minBeds,
  minBaths: b.minBaths,
  minSqft: b.minSqft,
  maxSqft: b.maxSqft,
  minYear: b.minYear,
});

/** "$200k", "$1.2M", "$50,000", "$200" (beside a "k" amount) → dollars. */
function dollars(v: string, thousandsHint: boolean): number | null {
  const m = v.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*([kKmM])?/);
  if (!m) return null;
  let n = Number(m[1]);
  if (/m/i.test(m[2] ?? "")) n *= 1_000_000;
  else if (/k/i.test(m[2] ?? "") || (thousandsHint && n < 1000)) n *= 1000;
  return Math.round(n);
}

/** Price ranges as saved ("$100k-$150k", "Less than $50,000", "More than $250k") → the span they cover. */
export function parsePriceRange(ranges: string[]): { priceMin: number | null; priceMax: number | null } {
  let lo: number | null = null;
  let hi: number | null = null;
  let open = false;
  for (const r of ranges) {
    const k = /k/i.test(r);
    if (/^less than/i.test(r)) {
      lo = 0;
      const n = dollars(r, k);
      if (n != null) hi = Math.max(hi ?? 0, n);
    } else if (/^more than/i.test(r)) {
      const n = dollars(r, k);
      if (n != null) lo = Math.min(lo ?? n, n);
      open = true;
    } else {
      const [a, b] = r.split(/\s*[-–]\s*/);
      const x = a ? dollars(a, k) : null;
      const y = b ? dollars(b, k) : null;
      if (x != null) lo = Math.min(lo ?? x, x);
      if (y != null) hi = Math.max(hi ?? y, y);
    }
  }
  return { priceMin: lo || null, priceMax: open ? null : hi };
}

const short = (n: number) => (n >= 1_000_000 ? `$${+(n / 1_000_000).toFixed(2)}M` : `$${+(n / 1000).toFixed(1)}k`);

/** Min/max → the one range saved to GHL ("$150k-$300k", "More than $1.25M"). */
export function formatPriceRange(min: number | null, max: number | null): string[] {
  if (min && max) return [`${short(Math.min(min, max))}-${short(Math.max(min, max))}`];
  if (min) return [`More than ${short(min)}`];
  if (max) return [`Less than ${short(max)}`];
  return [];
}

/**
 * Kinds of buyer. Set by hand as a GHL tag (`tag`), or read from other tags, buy box strategy and notes.
 * Order = how they're listed.
 */
export const BUYER_TYPES = [
  { id: "wholesaler", label: "Wholesaler", tag: "wholesaler", match: /wholesal(?!e?tail)/i },
  { id: "flipper", label: "Flipper", tag: "flipper", match: /\bflip|fix\s*(?:&|and|n|'n')\s*flip|rehab/i },
  { id: "hold", label: "Buy & Hold", tag: "buy & hold", match: /buy\s*(?:&|and|n)\s*hold|rental|landlord|brrrr?\b|long[- ]term|cash\s*flow|airbnb|vrbo|short[- ]term|\bstr\b/i },
  { id: "creative", label: "Creative Buyer", tag: "creative buyer", match: /creative|sub[- ]?to\b|subject[- ]to|seller[- ]financ|novation/i },
  { id: "developer", label: "Developer", tag: "developer", match: /develop|builder|new construction|infill|\blots?\b|land/i },
  { id: "retail", label: "Retail Buyer", tag: "retail buyer", match: /retail|owner[- ]occup|end[- ]buyer|primary residence|first[- ]time/i },
] as const;

export type BuyerType = (typeof BUYER_TYPES)[number] & { from: string };

/** Who you're talking to: each type found, with where it was seen ("tag “wholesaler”", "buy box", "notes"). */
export function buyerTypes(b: Pick<DirectoryBuyer, "tags" | "strategies" | "notes">): BuyerType[] {
  const out: BuyerType[] = [];
  for (const t of BUYER_TYPES) {
    const tag = b.tags.find((x) => x.toLowerCase() === t.tag) ?? b.tags.find((x) => t.match.test(x));
    const strat = b.strategies.find((x) => t.match.test(x));
    const from = tag ? `tag “${tag}”` : strat ? `buy box: ${strat}` : t.match.test(b.notes ?? "") ? "notes" : null;
    if (from) out.push({ ...t, from });
  }
  return out;
}

/** A person at a buyer: their own GHL contact. */
export type Person = { contactId: string | null; firstName: string; lastName: string; phone: string; email: string };
