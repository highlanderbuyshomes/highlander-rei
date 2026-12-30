/**
 * One saved offer (an mls_offer agreement) as a filled Arizona REALTORS® packet: which forms go with it, who
 * the buyer is, and the finished PDF.
 */
import { prisma } from "@/lib/prisma";
import { isAarFormKey, type AarFormKey } from "./aar-forms";
import { renderPacket } from "./aar-render";
import { formFiles, loadAgent } from "./aar-store";
import { companyBuyer, isAddendumKey, packetForms, type AddendumKey, type OfferAgent, type OfferBuyer } from "./aar-values";
import type { TdOffer } from "./transaction-desk";

/** Saved with the offer in customFields.offerPacket. `buyer` null means the default buyer (Highlander). */
export type OfferPacketMeta = {
  forms: AarFormKey[];
  buyer: Omit<OfferBuyer, "signs"> | null;
  /** A second buyer: Highlander itself (`company`), True Home Capital, or anyone else. Null for one buyer. */
  buyer2: (Omit<OfferBuyer, "signs"> & { company?: boolean }) | null;
  legal: string;
  wholesale: boolean;
  additionalTerms: string;
  sewer: "sewer" | "septic" | "";
  addenda: AddendumKey[];
  addendaOther: string;
  yearBuilt: number | null;
  hoa: boolean;
  listing: { agentMls: string; agentLicense: string; officeMls: string };
  emailedTo?: string;
  emailedAt?: string;
};

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export function readPacketMeta(customFields: unknown): OfferPacketMeta {
  const m = obj(obj(customFields).offerPacket);
  const forms = Array.isArray(m.forms) ? m.forms.filter(isAarFormKey) : [];
  const b = obj(m.buyer);
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  return {
    forms: forms.length ? forms : ["purchase_contract"],
    buyer: s(b.name).trim() ? { name: s(b.name), signer: s(b.signer), street: s(b.street), city: s(b.city), state: s(b.state), zip: s(b.zip), phone: s(b.phone), email: s(b.email) } : null,
    buyer2: (() => {
      const b2 = obj(m.buyer2);
      if (b2.company === true) return { name: "", signer: "", street: "", city: "", state: "", zip: "", phone: "", email: "", company: true };
      return s(b2.name).trim() ? { name: s(b2.name), signer: s(b2.signer), street: s(b2.street), city: s(b2.city), state: s(b2.state), zip: s(b2.zip), phone: s(b2.phone), email: s(b2.email) } : null;
    })(),
    legal: s(m.legal),
    wholesale: m.wholesale === true,
    additionalTerms: s(m.additionalTerms),
    sewer: m.sewer === "sewer" || m.sewer === "septic" ? m.sewer : "",
    addenda: Array.isArray(m.addenda) ? m.addenda.filter(isAddendumKey) : [],
    addendaOther: s(m.addendaOther),
    yearBuilt: typeof m.yearBuilt === "number" ? m.yearBuilt : null,
    hoa: m.hoa === true,
    listing: { agentMls: s(obj(m.listing).agentMls), agentLicense: s(obj(m.listing).agentLicense), officeMls: s(obj(m.listing).officeMls) },
    emailedTo: s(m.emailedTo) || undefined,
    emailedAt: s(m.emailedAt) || undefined,
  };
}

/** An outside buyer never gets a signature typed for them: they sign the offer themselves. */
export const buyerFor = (meta: OfferPacketMeta, agent: OfferAgent): OfferBuyer =>
  meta.buyer ? { ...meta.buyer, signs: false } : companyBuyer(agent);

/** The second buyer, if any. Highlander as buyer 2 is signed like buyer 1; anyone else signs through E-Sign. */
export function buyer2For(meta: OfferPacketMeta, agent: OfferAgent): OfferBuyer | null {
  if (!meta.buyer2) return null;
  if (meta.buyer2.company) return companyBuyer(agent);
  const { company: _company, ...b } = meta.buyer2;
  void _company;
  return { ...b, signs: false };
}

/** Does buyer 2 sign through E-Sign (anyone but Highlander itself)? */
export const buyer2SignsInEsign = (meta: OfferPacketMeta) => !!meta.buyer2 && !meta.buyer2.company;

export async function loadOffer(id: string) {
  const a = await prisma.agreement.findUnique({ where: { id }, select: { id: true, type: true, address: true, customFields: true } });
  if (!a || a.type !== "mls_offer") return null;
  const offer = obj(a.customFields).mlsOffer as TdOffer | undefined;
  if (!offer?.streetAddress) return null;
  return { id: a.id, offer, meta: readPacketMeta(a.customFields), customFields: obj(a.customFields) };
}

export const packetFileName = (offer: TdOffer) =>
  `Offer - ${offer.streetAddress.replace(/[^\w .#-]+/g, "").trim() || "property"}.pdf`;

export async function buildOfferPdf(id: string) {
  const loaded = await loadOffer(id);
  if (!loaded) return null;
  const agent = await loadAgent();
  const { offer, meta } = loaded;
  const forms = packetForms(meta.forms, meta.wholesale);
  const files = await formFiles(forms);
  const { pdf, missing, layout } = await renderPacket({
    offer, agent, buyer: buyerFor(meta, agent), buyer2: buyer2For(meta, agent), forms, legal: meta.legal,
    wholesale: meta.wholesale, additionalTerms: meta.additionalTerms, sewer: meta.sewer, listing: meta.listing,
    addenda: meta.addenda, addendaOther: meta.addendaOther, yearBuilt: meta.yearBuilt, hoa: meta.hoa,
  }, files);
  return { pdf, missing, layout, offer, meta, fileName: packetFileName(offer), customFields: loaded.customFields };
}
