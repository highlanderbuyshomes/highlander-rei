"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { addContactNote, addTags, ghlConfig, upsertContact } from "@/lib/hub/ghl";
import { listingPhotos } from "@/lib/fb-deals/photos";
import { dealForListing, findDeal, loadDeals, loadFbSettings, loadInquiries, removeDeal, saveDeal, saveFbSettings, updateDeal, updateInquiry } from "@/lib/fb-deals/store";
import { BRAND, FB_DEALS_NUMBER, FB_TAGS, PERMISSION_TEMPLATES, cleanUrl, cleared, defaultCaption, defaultHeadline, money, newId, postCaption, streetOnly, type FbDeal, type FbGroup, type FbStatus, type FbWhen, type InquiryStatus, type ListingCredit } from "@/lib/fb-deals/model";
import { markPosted } from "@/lib/fb-deals/grok-ops";
import { grokWrite } from "@/lib/fb-deals/xai";
import { applyAnswer, noteOnAgent, recordPermission } from "@/lib/fb-deals/permission";
import { loadListingExtras } from "@/lib/search/listing-extras";
import { textLines, telnyxSms } from "@/lib/hub/text-lines";
import { pickDefault } from "@/lib/hub/number-roles";
import { senderFirstName } from "../search/agent-lead";

export type ListingSeed = {
  listingId: string;
  mlsNumber: string;
  address: string;
  city: string;
  zip: string;
  subdivision: string | null;
  price: number | null;
  arv: number | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  reasons: string[];
};

/** listingId → status, for the dots on Deal Search's Facebook buttons. */
export async function packagedListings(): Promise<Record<string, FbStatus>> {
  await requireAdmin();
  return Object.fromEntries((await loadDeals()).map((d) => [d.listingId, d.status]));
}

const titleCase = (s: string) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** The listing's saved package, or a fresh one built from the listing; plus its MLS photos. */
export type PermissionKit = {
  /** The listing's agents with a phone. */
  agents: { name: string; phone: string; role: string }[];
  /** The listing agent and brokerage from the MLS, for "Listing courtesy of …". */
  credit: ListingCredit | null;
  /** Telnyx numbers the permission text can go from (replies come back to Highlander). */
  lines: { number: string; label: string }[];
  defaultFrom: string | null;
  me: string;
  problem: string | null;
};

async function permissionKit(listingId: string): Promise<PermissionKit> {
  const [extras, lines, me] = await Promise.all([loadListingExtras(listingId).catch(() => null), textLines().catch(() => []), senderFirstName().catch(() => "Steven")]);
  const tel = lines.filter((l) => l.via === "telnyx" && !l.disabled);
  const agents = (extras?.agents ?? []).filter((a) => a.phone).map((a) => ({ name: a.name, phone: a.phone!, role: a.role }));
  const problem = !tel.length ? "No Telnyx number can text yet. Permission texts go from Telnyx so the agent's reply comes back here." : !agents.length ? (extras?.mlsError ? "The MLS lookup for the listing agent failed. Try again in a moment." : "No phone number for the listing agent on this record.") : null;
  const lead = extras?.agents.find((a) => a.role === "Listing agent") ?? extras?.agents[0];
  const credit = lead?.name ? { name: lead.name, office: lead.office ?? "" } : null;
  return { agents, credit, lines: tel.map((l) => ({ number: l.number, label: l.label })), defaultFrom: tel.find((l) => l.number.replace(/\D/g, "").endsWith(FB_DEALS_NUMBER.slice(-10)))?.number ?? pickDefault(tel, "agents", null)?.number ?? null, me, problem };
}

export async function openFbPackage(seed: ListingSeed): Promise<{ deal: FbDeal; saved: boolean; kit: PermissionKit }> {
  await requireAdmin();
  const [existing, photos, kit] = await Promise.all([dealForListing(seed.listingId), listingPhotos(seed.mlsNumber), permissionKit(seed.listingId)]);
  if (existing) return { deal: { ...existing, permission: existing.permission ?? null, listingAgent: existing.listingAgent ?? kit.credit, photos: existing.photos.length ? existing.photos : photos }, saved: true, kit };
  const area = seed.subdivision ? titleCase(seed.subdivision) : streetOnly(seed.address);
  const base = { ...seed, area, reasons: seed.reasons.slice(0, 3) };
  const now = new Date().toISOString();
  return {
    saved: false,
    kit,
    deal: {
      id: newId("fb"),
      ...base,
      photos,
      cover: photos[0] ?? null,
      style: "night",
      tag: FB_TAGS[0],
      headline: defaultHeadline(base),
      caption: postCaption({ caption: defaultCaption(base), listingAgent: kit.credit, permission: null }),
      listingAgent: kit.credit,
      hideAddress: true,
      where: { page: true, groups: true, marketplace: false },
      when: "next",
      status: "draft",
      permission: null,
      postUrl: null,
      reach: null,
      postedAt: null,
      createdAt: now,
      updatedAt: now,
    },
  };
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const url = (v: unknown) => (typeof v === "string" && /^https:\/\/\S+$/.test(v) ? v.slice(0, 1000) : null);

/**
 * Save the package; `queue` hands it to Grok, which needs the listing agent's yes first,
 * unless `override` (you pressed Override: written to Permission records).
 */
export async function saveFbPackage(input: FbDeal, queue: boolean, override = false): Promise<FbDeal> {
  await requireAdmin();
  const prev = await findDeal(input.id);
  const overriding = queue && !(prev && cleared(prev.status));
  if (overriding && !override) throw new Error("The listing agent hasn't said yes yet.");
  let deal = cleanDeal(input, prev, queue);
  if (overriding) deal = { ...deal, override: await logOverride(deal, prev?.status ?? "draft") };
  await saveDeal(deal);
  revalidatePath("/admin/deals");
  return deal;
}

/** Writes the override to Permission records and returns what goes on the deal. */
async function logOverride(deal: FbDeal, was: FbStatus): Promise<NonNullable<FbDeal["override"]>> {
  const by = await senderFirstName().catch(() => null);
  const why = was === "declined" ? "after the agent said no" : "without the agent's yes on record";
  await recordPermission(deal, { kind: "override", from: "", to: "", text: `Sent to Grok ${why} (Override in Highlander)`, answer: null, by });
  return { by, at: new Date().toISOString() };
}

function credit(v: unknown): ListingCredit | null {
  const c = v as Partial<ListingCredit> | null | undefined;
  const name = str(c?.name, 80);
  return name ? { name, office: str(c?.office, 80) } : null;
}

function cleanDeal(input: FbDeal, prev: FbDeal | null, queue: boolean): FbDeal {
  const photos = (Array.isArray(input.photos) ? input.photos : []).map(url).filter((u): u is string => !!u).slice(0, 20);
  return {
    id: prev?.id ?? (/^fb_[a-z0-9]+$/.test(input.id) ? input.id : newId("fb")),
    listingId: str(input.listingId, 120),
    mlsNumber: str(input.mlsNumber, 40),
    address: str(input.address, 200),
    city: str(input.city, 80),
    zip: str(input.zip, 12),
    area: str(input.area, 80) || streetOnly(str(input.address, 200)),
    price: num(input.price),
    arv: num(input.arv),
    beds: num(input.beds),
    baths: num(input.baths),
    sqft: num(input.sqft),
    reasons: (Array.isArray(input.reasons) ? input.reasons : []).map((r) => str(r, 60)).slice(0, 4),
    photos,
    cover: url(input.cover) ?? photos[0] ?? null,
    style: input.style === "light" ? "light" : "night",
    tag: str(input.tag, 40) || FB_TAGS[0],
    headline: str(input.headline, 90),
    caption: postCaption({ caption: str(input.caption, 1900), listingAgent: credit(input.listingAgent), permission: prev?.permission ?? null }),
    listingAgent: credit(input.listingAgent),
    hideAddress: input.hideAddress !== false,
    where: { page: !!input.where?.page, groups: !!input.where?.groups, marketplace: !!input.where?.marketplace },
    when: (["next", "evening", "morning"] as FbWhen[]).includes(input.when) ? input.when : "next",
    status: prev?.status === "posted" ? "posted" : queue ? "queued" : (prev?.status ?? "draft"),
    permission: prev?.permission ?? null,
    override: prev?.override ?? null,
    postUrl: prev?.postUrl ?? null,
    reach: prev?.reach ?? null,
    postedAt: prev?.postedAt ?? null,
    createdAt: prev?.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

/** Text the listing agent for permission (from a Telnyx number) and save the package as waiting on them. */
export async function askAgentPermission(input: FbDeal, ask: { agentName: string; agentPhone: string; from: string; template: string; text: string }): Promise<{ deal: FbDeal } | { error: string }> {
  await requireAdmin();
  const text = ask.text.trim().slice(0, 640);
  if (!text) return { error: "Write the message first." };
  if (!/\d{10}/.test(ask.agentPhone.replace(/\D/g, ""))) return { error: "That agent phone number doesn't look right." };
  const kit = await permissionKit(str(input.listingId, 120));
  if (!kit.lines.some((l) => l.number === ask.from)) return { error: "Pick one of Highlander's Telnyx numbers to text from." };
  try {
    await telnyxSms(ask.from, ask.agentPhone, text);
  } catch (e) {
    return { error: e instanceof Error ? e.message.slice(0, 200) : "Telnyx didn't send it." };
  }
  const prev = await findDeal(input.id);
  const base = cleanDeal(input, prev, false);
  const deal: FbDeal = {
    ...base,
    status: base.status === "posted" || base.status === "queued" ? base.status : "asking",
    permission: {
      agentName: str(ask.agentName, 80),
      agentPhone: str(ask.agentPhone, 30),
      from: ask.from,
      template: PERMISSION_TEMPLATES.some((t) => t.id === ask.template) ? ask.template : "custom",
      text,
      sentAt: new Date().toISOString(),
      reply: null,
      replyAt: null,
      answer: null,
      answeredBy: null,
    },
  };
  await saveDeal(deal);
  await recordPermission(deal, { kind: "asked", from: ask.from, to: deal.permission!.agentPhone, text, answer: null });
  await noteOnAgent({ name: deal.permission!.agentName, phone: deal.permission!.agentPhone }, deal, text);
  revalidatePath("/admin/deals");
  return { deal };
}

/** The agent answered some other way (call, email): mark it yourself. */
export async function markAgentAnswer(id: string, answer: "yes" | "no"): Promise<FbDeal | null> {
  await requireAdmin();
  const deal = await findDeal(id);
  if (!deal) return null;
  const withAsk: FbDeal = deal.permission
    ? deal
    : { ...deal, permission: { agentName: "Listing agent", agentPhone: "", from: "", template: "manual", text: "", sentAt: new Date().toISOString(), reply: null, replyAt: null, answer: null, answeredBy: null } };
  if (!deal.permission) await updateDeal(id, { permission: withAsk.permission });
  const next = await applyAnswer(withAsk, answer, "manual", null, await senderFirstName().catch(() => null));
  revalidatePath("/admin/deals");
  return next;
}

export async function setAutoQueueOnYes(on: boolean) {
  await requireAdmin();
  await saveFbSettings({ ...(await loadFbSettings()), autoQueueOnYes: on });
  revalidatePath("/admin/deals");
}

export async function repostFbDeal(id: string, override = false) {
  await requireAdmin();
  const deal = await findDeal(id);
  if (!deal) throw new Error("That deal is gone.");
  if (!cleared(deal.status)) {
    if (!override) throw new Error("The listing agent hasn't said yes yet.");
    await updateDeal(id, { status: "queued", override: await logOverride(deal, deal.status) });
    revalidatePath("/admin/deals");
    return;
  }
  await updateDeal(id, { status: "queued" });
  revalidatePath("/admin/deals");
}

export async function deleteFbDeal(id: string) {
  await requireAdmin();
  await removeDeal(id);
  revalidatePath("/admin/deals");
}

export async function setInquiryStatus(id: string, status: InquiryStatus) {
  await requireAdmin();
  await updateInquiry(id, { status });
  revalidatePath("/admin/deals");
}

/** Add the person to GHL as a buyer lead, with a note of what they asked about. */
export async function inquiryToGhl(id: string): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  if (!ghlConfig()) return { ok: false, error: "GHL isn't connected." };
  const inq = (await loadInquiries()).find((i) => i.id === id);
  if (!inq) return { ok: false, error: "That inquiry is gone." };
  if (!inq.phone && !inq.email) return { ok: false, error: "No phone or email yet. Grok asks for one in its reply." };
  const deal = await findDeal(inq.dealId);
  try {
    const contactId = inq.contactId ?? (await upsertContact({ name: inq.name, phone: inq.phone, email: inq.email, tags: ["buyer", "facebook deal"], source: "Facebook deal post" }));
    const about = deal ? `${deal.address}, ${deal.city} (MLS ${deal.mlsNumber})` : "a Facebook deal post";
    await Promise.all([
      addContactNote(contactId, `Facebook ${inq.kind} on ${about} via ${inq.source}:\n"${inq.text}"${inq.grokReply ? `\n\nGrok replied: "${inq.grokReply}"` : ""}`),
      addTags(contactId, ["buyer", "facebook deal"]).catch(() => null),
    ]);
    await updateInquiry(id, { status: "ghl", contactId });
    revalidatePath("/admin/deals");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message.slice(0, 160) : "GHL didn't take it." };
  }
}

// ---- Grok writing (xAI API) and Facebook groups ----

const CAPTION_RULES = `You write Facebook posts for ${BRAND.name}, a Phoenix-area agent with ${BRAND.brokerage}, sharing a discounted home with buyers in Facebook groups.
Rules: open with "Discounted Home Opportunity". Plain, warm, confident; no hype words like "steal" or "won't last". No hashtags.
Never give the street address or MLS number: say the area and city. Give beds, baths, square feet and price when known.
End by asking buyers to text ${BRAND.phone} for the address, photos and numbers. At most 4 emojis. Under 900 characters.
Leave out any "Listing courtesy of" line: Highlander adds the listing agent and brokerage itself.
Reply with the post text only.`;

const ARV_NOTE = "ARV is the estimated value after repairs: mention it only as 'est. ARV'.";

/** Grok writes the caption from the deal's details. */
export async function grokCaption(d: Pick<FbDeal, "city" | "area" | "beds" | "baths" | "sqft" | "price" | "arv" | "tag" | "caption">): Promise<{ text?: string; error?: string }> {
  await requireAdmin();
  const facts = [
    `City: ${d.city}`,
    `Area: ${d.area}`,
    d.beds ? `Beds: ${d.beds}` : null,
    d.baths ? `Baths: ${d.baths}` : null,
    d.sqft ? `Sq ft: ${d.sqft}` : null,
    d.price ? `Price: $${Math.round(d.price).toLocaleString("en-US")}` : null,
    d.arv ? `Est. ARV: $${Math.round(d.arv).toLocaleString("en-US")} (${ARV_NOTE})` : null,
    `Tag on the graphic: ${d.tag}`,
  ].filter(Boolean);
  try {
    const text = await grokWrite(CAPTION_RULES, `${facts.join("\n")}\n\nThe current caption, for tone:\n${d.caption}`);
    return { text: text.slice(0, 2000) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Grok didn't answer." };
  }
}

/** Grok drafts a reply to a buyer's comment, message or text. Nothing is sent: you copy it. */
export async function grokReply(inquiryId: string): Promise<{ text?: string; error?: string }> {
  await requireAdmin();
  const inq = (await loadInquiries()).find((i) => i.id === inquiryId);
  if (!inq) return { error: "That inquiry is gone." };
  const deal = inq.dealId ? await findDeal(inq.dealId) : null;
  const where = inq.kind === "text" ? "a text message" : inq.kind === "message" ? "a Facebook message" : "a public Facebook comment";
  const system = `You reply for ${BRAND.name} (${BRAND.brokerage}) to a buyer asking about a home he shared on Facebook. Reply in ${where}: short (under 300 characters), friendly, human.
${inq.kind === "comment" ? `It's public: never give the street address; ask them to text ${BRAND.phone} or DM.` : "It's private: you may offer to send the address, photos and numbers, and ask for the best time to talk."}
Don't promise anything about the price or the seller. Reply with the message only.`;
  const about = deal ? `The home: ${[deal.beds && `${deal.beds} bd`, deal.baths && `${deal.baths} ba`, deal.sqft && `${deal.sqft} sq ft`].filter(Boolean).join(", ")} in ${deal.area}, ${deal.city}, listed at ${money(deal.price)}.` : "Which home they mean isn't known.";
  try {
    return { text: (await grokWrite(system, `${about}\n\n${inq.name} wrote: "${inq.text}"`, 300)).slice(0, 1000) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Grok didn't answer." };
  }
}

const GROUP_MAX = 40;

/** Your Facebook groups list (Deals → Post to groups). */
export async function saveFbGroup(name: string, url: string): Promise<{ groups?: FbGroup[]; error?: string }> {
  await requireAdmin();
  const n = name.replace(/\s+/g, " ").trim().slice(0, 120);
  if (!n) return { error: "Give the group a name." };
  const link = url.trim() ? cleanUrl(url) : null;
  if (url.trim() && !link) return { error: "The link should start with https://" };
  const s = await loadFbSettings();
  if (s.groups.some((g) => g.name.toLowerCase() === n.toLowerCase())) return { error: "That group is already on the list." };
  if (s.groups.length >= GROUP_MAX) return { error: `Up to ${GROUP_MAX} groups.` };
  const groups = [...s.groups, { id: newId("grp"), name: n, url: link }];
  await saveFbSettings({ ...s, groups });
  revalidatePath("/admin/deals");
  return { groups };
}

export async function removeFbGroup(id: string): Promise<FbGroup[]> {
  await requireAdmin();
  const s = await loadFbSettings();
  const groups = s.groups.filter((g) => g.id !== id);
  await saveFbSettings({ ...s, groups });
  revalidatePath("/admin/deals");
  return groups;
}

/** You posted a deal in a group yourself (or took it back off the list). */
export async function setGroupPosted(dealId: string, group: string, posted: boolean): Promise<{ deal?: FbDeal; error?: string }> {
  await requireAdmin();
  if (posted) {
    const r = await markPosted(dealId, { group }, "you");
    if ("error" in r) return { error: r.error === "no such deal" ? "That deal is gone." : "The listing agent hasn't okayed this deal yet." };
    revalidatePath("/admin/deals");
    return { deal: r.deal };
  }
  const cur = await findDeal(dealId);
  if (!cur) return { error: "That deal is gone." };
  const deal = await updateDeal(dealId, { groupPosts: (cur.groupPosts ?? []).filter((g) => g.group !== group) });
  revalidatePath("/admin/deals");
  return { deal: deal ?? undefined };
}
