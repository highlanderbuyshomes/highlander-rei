// Facebook deal posts: a Deal Search listing packaged with Steven Culebro branding, which Grok posts to
// Facebook, and the comments/messages (inquiries) Grok brings back. Pure helpers only, so the client,
// server actions and the Grok API all share them.

export const FB_TAGS = ["Discounted Home Opportunity", "Investor Special", "Just Listed", "Price Improvement", "Fix & Flip"] as const;
export type FbStyle = "night" | "light";
export type FbStatus = "draft" | "queued" | "posted";
export type FbWhen = "next" | "evening" | "morning";
export const WHEN_LABEL: Record<FbWhen, string> = { next: "Next open slot (Grok decides)", evening: "Today, 6:00 PM", morning: "Tomorrow, 8:00 AM" };
export const STATUS_LABEL: Record<FbStatus, string> = { draft: "Packaged", queued: "Queued for Grok", posted: "Posted" };

export const BRAND = {
  name: "Steven Culebro",
  phone: "(602) 780-1049",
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
  postUrl: string | null;
  reach: number | null;
  postedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type InquiryStatus = "new" | "replied" | "ghl";
export const INQUIRY_LABEL: Record<InquiryStatus, string> = { new: "New", replied: "Grok replied", ghl: "In GHL" };

export type FbInquiry = {
  id: string;
  dealId: string;
  name: string;
  /** "comment" or "message" (Messenger). */
  kind: "comment" | "message";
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

/** What Grok gets for a queued post: everything it needs to publish without opening Highlander. */
export function grokPayload(d: FbDeal, origin: string) {
  return {
    id: d.id,
    status: d.status,
    graphicUrl: `${origin}/api/fb-deals/graphic?id=${encodeURIComponent(d.id)}`,
    caption: d.caption,
    headline: d.headline,
    where: d.where,
    when: d.when,
    deal: { city: d.city, area: d.area, price: d.price, arv: d.arv, beds: d.beds, baths: d.baths, sqft: d.sqft, mlsNumber: d.mlsNumber },
    replyGuide: `Reply fast and friendly as ${BRAND.name}. Give the area (${d.area}), never the street address, and ask for their phone number so Steven can text the address, photos and numbers. Report every comment and message to POST /api/grok/inquiries.`,
  };
}
