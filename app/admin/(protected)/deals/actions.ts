"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { addContactNote, addTags, ghlConfig, upsertContact } from "@/lib/hub/ghl";
import { listingPhotos } from "@/lib/fb-deals/photos";
import { dealForListing, findDeal, loadDeals, loadInquiries, removeDeal, saveDeal, updateDeal, updateInquiry } from "@/lib/fb-deals/store";
import { FB_TAGS, defaultCaption, defaultHeadline, newId, streetOnly, type FbDeal, type FbStatus, type FbWhen, type InquiryStatus } from "@/lib/fb-deals/model";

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
export async function openFbPackage(seed: ListingSeed): Promise<{ deal: FbDeal; saved: boolean }> {
  await requireAdmin();
  const [existing, photos] = await Promise.all([dealForListing(seed.listingId), listingPhotos(seed.mlsNumber)]);
  if (existing) return { deal: { ...existing, photos: existing.photos.length ? existing.photos : photos }, saved: true };
  const area = seed.subdivision ? titleCase(seed.subdivision) : streetOnly(seed.address);
  const base = { ...seed, area, reasons: seed.reasons.slice(0, 3) };
  const now = new Date().toISOString();
  return {
    saved: false,
    deal: {
      id: newId("fb"),
      ...base,
      photos,
      cover: photos[0] ?? null,
      style: "night",
      tag: FB_TAGS[0],
      headline: defaultHeadline(base),
      caption: defaultCaption(base),
      hideAddress: true,
      where: { page: true, groups: true, marketplace: false },
      when: "next",
      status: "draft",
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

/** Save the package; `queue` hands it to Grok. A posted package stays posted when edited. */
export async function saveFbPackage(input: FbDeal, queue: boolean): Promise<FbDeal> {
  await requireAdmin();
  const prev = await findDeal(input.id);
  const photos = (Array.isArray(input.photos) ? input.photos : []).map(url).filter((u): u is string => !!u).slice(0, 20);
  const deal: FbDeal = {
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
    caption: str(input.caption, 2000),
    hideAddress: input.hideAddress !== false,
    where: { page: !!input.where?.page, groups: !!input.where?.groups, marketplace: !!input.where?.marketplace },
    when: (["next", "evening", "morning"] as FbWhen[]).includes(input.when) ? input.when : "next",
    status: prev?.status === "posted" ? "posted" : queue ? "queued" : (prev?.status ?? "draft"),
    postUrl: prev?.postUrl ?? null,
    reach: prev?.reach ?? null,
    postedAt: prev?.postedAt ?? null,
    createdAt: prev?.createdAt ?? new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await saveDeal(deal);
  revalidatePath("/admin/deals");
  return deal;
}

export async function repostFbDeal(id: string) {
  await requireAdmin();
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
