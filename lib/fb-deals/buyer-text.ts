import { addContactNote, addTags, contactName, getContact, ghlConfig, upsertContact } from "@/lib/hub/ghl";
import { addToNewLead, findContact } from "@/lib/hub/ghl-pipeline";
import type { InboundText } from "@/lib/hub/telnyx-inbound";
import { BRAND, dealForText, FB_LEAD_SOURCE, newId, toFbNumber, type FbInquiry } from "./model";
import { addInquiry, loadDeals, loadInquiries } from "./store";
import { logTelnyxText } from "@/lib/hub/telnyx-activity";

const key = (p: string | null) => (p ?? "").replace(/\D/g, "").slice(-10);
const pretty = (p: string) => {
  const d = key(p);
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : p;
};

/**
 * A buyer texted the Facebook deals number (the one on every post). Logs it on the Deals page's
 * Inquiries, and in GHL: the contact (created if new), a note, and a card at "New Lead" in the Buyers
 * pipeline with source "Facebook Post Lead" (left alone if they already have an open card).
 * Returns false when the text wasn't to that number, so the caller handles it the usual way.
 * Listing agents answering a permission text are read before this (permission.ts) and never get here.
 */
export async function recordBuyerText(m: InboundText): Promise<boolean> {
  if (!toFbNumber(m.to)) return false;
  const deal = dealForText(m.text, await loadDeals());
  const about = deal ? `${deal.address}, ${deal.city}` : "a Facebook deal post";
  const text = [m.text, ...m.media.map((u) => `Picture: ${u}`)].filter(Boolean).join("\n").slice(0, 1000);

  let contactId: string | null = null;
  let name = pretty(m.from);
  let logged = false;
  if (ghlConfig()) {
    try {
      const found = await findContact(m.from, null);
      if (found) name = contactName(await getContact(found).catch(() => ({}) as never)) || name;
      contactId = found ?? (await upsertContact({ name: "", phone: m.from, tags: ["buyer", "facebook deal"], source: FB_LEAD_SOURCE }));
      await Promise.all([
        addContactNote(contactId, `Texted ${BRAND.phone} (Facebook deals number) about ${about}:\n"${text}"`),
        addTags(contactId, ["buyer", "facebook deal"]).catch(() => null),
        addToNewLead(contactId, deal ? `${name} · ${deal.city}` : name, FB_LEAD_SOURCE),
        // The Buyers Inbox and the bell.
        logTelnyxText({ contactId, name: name === pretty(m.from) ? "" : name, from: m.from, to: m.to, text: m.text, media: m.media, messageId: m.id, card: false }),
      ]);
      logged = true;
    } catch (e) {
      console.error("fb buyer text: couldn't log in GHL", e instanceof Error ? e.message : "unknown error");
    }
  }
  // Keep the local thread even when GHL is down, so the Buyer Lead Manager can still see the text.
  if (!logged) {
    await logTelnyxText({ contactId, name: name === pretty(m.from) ? "" : name, from: m.from, to: m.to, text: m.text, media: m.media, messageId: m.id, card: false }).catch((e) => {
      console.error("fb buyer text: couldn't log locally", e instanceof Error ? e.message : "unknown error");
    });
  }

  // One inquiry per buyer per day: follow-up texts go on the GHL contact, not as new rows.
  const dayAgo = Date.now() - 864e5;
  const repeat = (await loadInquiries()).some((i) => i.kind === "text" && key(i.phone) === key(m.from) && new Date(i.at).getTime() > dayAgo);
  if (!repeat) {
    const inq: FbInquiry = {
      id: newId("inq"),
      dealId: deal?.id ?? "",
      name,
      kind: "text",
      source: `Text to ${BRAND.phone}`,
      text,
      grokReply: null,
      phone: m.from,
      email: null,
      status: contactId ? "ghl" : "new",
      contactId,
      at: new Date().toISOString(),
    };
    await addInquiry(inq);
  }
  return true;
}
