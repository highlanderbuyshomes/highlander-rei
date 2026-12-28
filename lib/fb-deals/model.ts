// Facebook deal posts: a Deal Search listing packaged with Steven Culebro branding, which Grok posts to
// Facebook, and the comments/messages (inquiries) Grok brings back. Pure helpers only, so the client,
// server actions and the Grok API all share them.

export const FB_TAGS = ["Discounted Home Opportunity", "Investor Special", "Just Listed", "Price Improvement", "Fix & Flip"] as const;
export type FbStyle = "night" | "light";
/**
 * draft → asking (permission text sent to the listing agent) → agent_ok (they said yes) → queued (Grok's) → posted.
 * declined: the agent said no. Grok only ever sees queued deals.
 */
export type FbStatus = "draft" | "asking" | "agent_ok" | "declined" | "queued" | "posted";
export type FbWhen = "next" | "evening" | "morning";
export const WHEN_LABEL: Record<FbWhen, string> = { next: "Next open slot (Grok decides)", evening: "Today, 6:00 PM", morning: "Tomorrow, 8:00 AM" };
export const STATUS_LABEL: Record<FbStatus, string> = { draft: "Packaged", asking: "Waiting on agent", agent_ok: "Agent said yes", declined: "Agent said no", queued: "Queued for Grok", posted: "Posted" };
/** Progress bar step: 1 asked, 2 agent okay, 3 queued, 4 posted. */
export const STATUS_STEP: Record<FbStatus, number> = { draft: 0, asking: 1, declined: 1, agent_ok: 2, queued: 3, posted: 4 };
/** Grok may get it: the listing agent said yes (or it already went out). */
export const cleared = (s: FbStatus) => s === "agent_ok" || s === "queued" || s === "posted";

export type AgentAnswer = "yes" | "no" | "unclear";
export type Permission = {
  agentName: string;
  agentPhone: string;
  /** Our Telnyx number it went from; the agent's reply comes back to it. */
  from: string;
  template: string;
  text: string;
  sentAt: string;
  reply: string | null;
  replyAt: string | null;
  answer: AgentAnswer | null;
  /** "text": read from their reply. "manual": you marked it (they called, emailed…). */
  answeredBy: "text" | "manual" | null;
};

/** Permission texts to the listing agent. {agent} first name, {me} sender's first name, {address} street, {city}. */
export const PERMISSION_TEMPLATES = [
  {
    id: "retail",
    label: "Retail buyers",
    text: "Hi {agent}, it's {me} with eXp Realty. I came across {address} while looking for deals for my investors, and I think it could be a great fit for some retail buyers too. Would you mind if I shared it in a couple of Facebook groups to help bring you a buyer?",
  },
  {
    id: "short",
    label: "Short and direct",
    text: "Hi {agent}, {me} with eXp here. Would it be okay if I posted {address} in a few Facebook buyer groups? I think it would get good traction with buyers.",
  },
  {
    id: "investor",
    label: "Investor angle",
    text: "Hey {agent}, it's {me} with eXp Realty. I've got investors looking in {city} and {address} caught my eye. Mind if I share it in a couple of Facebook investor groups to drum up some offers for you?",
  },
] as const;

/** One line of the permission record: a text we sent, or the agent's answer. Kept even if the deal is removed. */
export type PermissionRecord = {
  id: string;
  at: string;
  /** override: sent to Grok without the agent's yes on record. */
  kind: "asked" | "reply" | "marked" | "override";
  dealId: string;
  mlsNumber: string;
  address: string;
  agentName: string;
  agentPhone: string;
  /** Our number (asked) or theirs (reply). */
  from: string;
  to: string;
  text: string;
  answer: AgentAnswer | null;
  /** Who marked it, for "marked". */
  by: string | null;
};

export function fillPermission(template: string, v: { agentName: string; me: string; address: string; city: string }) {
  const first = v.agentName.trim().split(/\s+/)[0] || "there";
  const street = v.address.split(",")[0].trim() || v.address.trim();
  return template.replaceAll("{agent}", first).replaceAll("{me}", v.me || "Steven").replaceAll("{address}", street).replaceAll("{city}", v.city);
}

const YES_PHRASES = /\b(no (?:problem|worries|issue|issues)|not a problem|that'?s fine|yes|yea|yeah|yep|yup|sure|ok|okay|k|go ahead|go for it|absolutely|of course|fine by me|fine|that works|sounds good|please do|by all means|definitely|for sure|feel free)\b|👍|✅/i;
const NO_PHRASES = /\b(no|nope|nah|not okay|not ok|don'?t|do not|please don'?t|rather you didn'?t|rather not|can'?t|cannot|not allowed|not permitted|seller (?:doesn'?t|does not|won'?t|wouldn'?t)|pass)\b|👎/i;
const NOT_NO = /\b(no (?:problem|worries|issue|issues)|not a problem|don'?t mind|do not mind|doesn'?t mind|wouldn'?t mind)\b/gi;

/** Reads a listing agent's reply: yes, no, or unclear (a question, a "call me", mixed signals). */
export function readAgentReply(text: string): AgentAnswer {
  const t = text.trim();
  if (!t) return "unclear";
  const noHit = NO_PHRASES.test(t.replace(NOT_NO, " "));
  const yesHit = YES_PHRASES.test(t) || NOT_NO.test(t);
  NOT_NO.lastIndex = 0;
  if (noHit && !yesHit) return "no";
  // "Yes but not on Marketplace", "ok as long as…": conditions are for you to read.
  const hedged = /\b(but|except|only if|as long as|unless|first)\b|\?\s*$/i.test(t);
  if (yesHit && !noHit && !hedged) return "yes";
  return "unclear";
}

/** Highlander's Telnyx line for Facebook deals: on every post, and the number listing agents are asked from. */
export const FB_DEALS_NUMBER = "+14809192344";

/** Who to credit a buyer's text to: the opportunity source in GHL. */
export const FB_LEAD_SOURCE = "Facebook Post Lead";

export const INQUIRY_KIND_LABEL: Record<FbInquiry["kind"], string> = { comment: "Comment", message: "Message", text: "Text" };

const sameNumber = (a: string | null | undefined, b: string) => !!a && a.replace(/\D/g, "").slice(-10) === b.replace(/\D/g, "").slice(-10);
/** True when a text came in on the Facebook deals number. */
export const toFbNumber = (to: string | null | undefined) => sameNumber(to, FB_DEALS_NUMBER);

/**
 * The deal a buyer's text is about: a live (queued or posted) deal whose street, area or city the text
 * names, longest name first ("Avondale" beats nothing, "Adams St" beats "Phoenix"). With no name in the
 * text, the newest deal posted in the last 14 days. Null when nothing fits.
 */
export function dealForText<D extends Pick<FbDeal, "id" | "status" | "address" | "city" | "area" | "postedAt" | "updatedAt">>(text: string, deals: D[], now = Date.now()): D | null {
  const live = deals.filter((d) => d.status === "posted" || d.status === "queued");
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, " ")} `;
  const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  let best: { d: D; len: number } | null = null;
  for (const d of live) {
    const street = norm(streetOnly(d.address)).replace(/^(n|s|e|w|ne|nw|se|sw|north|south|east|west)\s+/, "");
    for (const name of [street, norm(d.area ?? ""), norm(d.city)]) {
      if (name.length < 3 || !t.includes(` ${name} `)) continue;
      if (!best || name.length > best.len) best = { d, len: name.length };
    }
  }
  if (best) return best.d;
  const recent = live
    .filter((d) => d.status === "posted")
    .map((d) => ({ d, at: new Date(d.postedAt ?? d.updatedAt).getTime() || 0 }))
    .filter((x) => now - x.at < 14 * 864e5)
    .sort((a, b) => b.at - a.at);
  return recent[0]?.d ?? null;
}

export const BRAND = {
  name: "Steven Culebro",
  phone: "(480) 919-2344",
  brokerage: "eXp Realty",
  logo: "https://stevenculebro.com/newlogo.png",
  expLogo: "https://stevenculebro.com/exp-logo-white.svg",
};

export type FbDeal = {
  id: string;
  /** The Deal Search listing id and MLS #. */
  listingId: string;
  mlsNumber: string;
  address: string;
  city: string;
  zip: string;
  /** What the post shows instead of the street address, e.g. "19th Ave & Indian School". */
  area: string;
  price: number | null;
  arv: number | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  reasons: string[];
  photos: string[];
  cover: string | null;
  style: FbStyle;
  tag: string;
  headline: string;
  caption: string;
  hideAddress: boolean;
  where: { page: boolean; groups: boolean; marketplace: boolean };
  when: FbWhen;
  status: FbStatus;
  /** The permission text to the listing agent and their answer. */
  permission: Permission | null;
  /** Who listed it, from the MLS (editable): every post ends "Listing courtesy of {name} with {office}". */
  listingAgent?: ListingCredit | null;
  /** Sent to Grok without the listing agent's yes on record (who pressed Override, and when). */
  override?: { by: string | null; at: string } | null;
  postUrl: string | null;
  reach: number | null;
  postedAt: string | null;
  /** Each Facebook group (or the Page) it went to, logged from the deal panel or by Grok. */
  groupPosts?: GroupPost[];
  createdAt: string;
  updatedAt: string;
};

export type ListingCredit = { name: string; office: string };

/** "Listing courtesy of Jane Doe with HomeSmart" (or without "with …" when the brokerage is unknown). */
export function courtesyLine(d: Pick<FbDeal, "listingAgent" | "permission">): string | null {
  const name = d.listingAgent?.name.trim() || (d.permission && d.permission.agentName !== "Listing agent" ? d.permission.agentName.trim() : "");
  if (!name) return null;
  const office = d.listingAgent?.office.trim();
  return office ? `Listing courtesy of ${name} with ${office}` : `Listing courtesy of ${name}`;
}

const COURTESY_RE = /^.*listing courtesy of.*$/gim;

/** The caption as it goes out: exactly one, current "Listing courtesy of …" line, at the end. */
export function postCaption(d: Pick<FbDeal, "caption" | "listingAgent" | "permission">): string {
  const line = courtesyLine(d);
  const body = d.caption.replace(COURTESY_RE, "").replace(/\n{3,}/g, "\n\n").trimEnd();
  return line ? `${body}\n\n${line}` : body;
}

/** A Facebook group you post deals in (Deals page → Post to groups). */
export type FbGroup = { id: string; name: string; url: string | null };
export type GroupPost = { group: string; url: string | null; at: string; by: "you" | "grok" };

export const cleanUrl = (v: unknown) => (typeof v === "string" && /^https:\/\/\S+$/.test(v.trim()) ? v.trim().slice(0, 500) : null);

export type InquiryStatus = "new" | "replied" | "ghl";
export const INQUIRY_LABEL: Record<InquiryStatus, string> = { new: "New", replied: "Grok replied", ghl: "In GHL" };

export type FbInquiry = {
  id: string;
  dealId: string;
  name: string;
  /** "comment", "message" (Messenger) or "text" (a text to the Facebook deals number). */
  kind: "comment" | "message" | "text";
  /** Where it came in: the page, a group's name, Messenger. */
  source: string;
  text: string;
  grokReply: string | null;
  phone: string | null;
  email: string | null;
  status: InquiryStatus;
  contactId: string | null;
  at: string;
};

export const money = (n: number | null | undefined) => (n == null ? "—" : `$${Math.round(n).toLocaleString("en-US")}`);
export const thousands = (n: number | null | undefined) => (n == null ? "—" : `$${Math.round(n / 1000)}k`);
const has = (n: number | null | undefined): n is number => n != null && n > 0;
export const bedBath = (d: Pick<FbDeal, "beds" | "baths">) => `${has(d.beds) ? d.beds : "—"} / ${has(d.baths) ? d.baths : "—"}`;

/** "1907 W Cheery Lynn Rd" → "W Cheery Lynn Rd": the street with its number dropped. */
export function streetOnly(address: string) {
  const street = address.split(",")[0].trim();
  return street.replace(/^\d+[A-Za-z]?\s+/, "") || street;
}

export function defaultHeadline(d: Pick<FbDeal, "beds" | "city">) {
  return has(d.beds) ? `${d.beds}-Bed Value Play in ${d.city}` : `Value Play in ${d.city}`;
}

// Deal Search's reasons ("36% of rough ARV (verify)") are for us, not buyers, so the caption leaves them out.
export function defaultCaption(d: Pick<FbDeal, "city" | "area" | "beds" | "baths" | "sqft" | "price" | "arv">) {
  const size = [has(d.beds) && `${d.beds} bed`, has(d.baths) && `${d.baths} bath`, has(d.sqft) && `${d.sqft.toLocaleString("en-US")} sq ft`].filter(Boolean).join(" · ");
  const numbers = [d.price != null && `Asking ${thousands(d.price)}`, d.arv != null && `ARV ~${thousands(d.arv)}`].filter(Boolean).join(" · ");
  return [
    `🏡 ${d.city.toUpperCase()} OPPORTUNITY · ${d.area}`,
    "",
    size,
    numbers,
    "",
    "Investors and owner-occupants: this one won't last. Text me for the address, photos and numbers.",
    "",
    `📲 ${BRAND.phone}`,
    `${BRAND.name} · ${BRAND.brokerage}`,
  ]
    .filter((line, i, all) => line !== "" || all[i - 1] !== "")
    .join("\n");
}

/** The location line on the graphic: the area when the street number is hidden. */
export function placeLine(d: Pick<FbDeal, "city" | "area" | "address" | "hideAddress">) {
  return `${d.city}, AZ · ${d.hideAddress ? d.area : d.address.split(",")[0]}`;
}

export function whereLabel(w: FbDeal["where"]) {
  const parts = [w.page && "Page", w.groups && "investor groups", w.marketplace && "Marketplace"].filter(Boolean) as string[];
  return parts.length ? parts.join(" + ").replace(/^./, (c) => c.toUpperCase()) : "Nowhere picked";
}

export function newId(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** What Grok gets for a queued post: everything it needs to publish without opening Highlander. `sig` signs the graphic link. */
export function grokPayload(d: FbDeal, origin: string, sig: string | null = null) {
  return {
    id: d.id,
    status: d.status,
    graphicUrl: `${origin}/api/fb-deals/graphic?id=${encodeURIComponent(d.id)}${sig ? `&sig=${sig}` : ""}`,
    caption: postCaption(d),
    headline: d.headline,
    where: d.where,
    when: d.when,
    deal: { city: d.city, area: d.area, price: d.price, arv: d.arv, beds: d.beds, baths: d.baths, sqft: d.sqft, mlsNumber: d.mlsNumber },
    replyGuide: `Reply fast and friendly as ${BRAND.name}. Give the area (${d.area}), never the street address, and ask them to text ${BRAND.phone} (or leave their number) so Steven can send the address, photos and numbers. Report every comment and message back to Highlander.`,
  };
}
