/**
 * Gets a saved offer ready for E-Sign: builds its packet PDF, stores it as the agreement's document, and
 * remembers the page layout so signature boxes land on the right pages.
 */
import { put } from "@vercel/blob";
import type { AgreementField } from "@/lib/agreement-fields";
import { prisma } from "@/lib/prisma";
import { AAR_FORM_ORDER, AAR_FORMS, isAarFormKey } from "./aar-forms";
import { packetForms } from "./aar-values";
import { offerSigningFields, type PacketPage } from "./offer-esign";
import { buildOfferPdf, buyer2SignsInEsign, readPacketMeta } from "./offer-packet";

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

/** customFields.offerEsign: the packet the signers see. */
export function readOfferEsign(customFields: unknown): { pdfUrl: string; layout: PacketPage[] } | null {
  const e = obj(obj(customFields).offerEsign);
  const layout = Array.isArray(e.layout)
    ? e.layout.map(obj).filter((p) => isAarFormKey(p.form) && typeof p.page === "number").map((p) => ({ form: p.form, page: p.page }) as PacketPage)
    : [];
  return typeof e.pdfUrl === "string" && e.pdfUrl && layout.length ? { pdfUrl: e.pdfUrl, layout } : null;
}

/** The signing boxes for an offer agreement, or null when it isn't an offer. */
export function offerAgreementFields(agreement: { type: string; customFields: unknown }, signerCount: number): AgreementField[] | null {
  if (agreement.type !== "mls_offer") return null;
  const meta = readPacketMeta(agreement.customFields);
  // Before the packet is built, expect every chosen form with all its pages.
  const forms = packetForms(meta.forms, meta.wholesale);
  const layout = readOfferEsign(agreement.customFields)?.layout
    ?? AAR_FORM_ORDER.filter((f) => forms.includes(f)).flatMap((form) => AAR_FORMS[form].pages.map((page) => ({ form, page })));
  return offerSigningFields(layout, { signerCount, outsideBuyer: !!meta.buyer, wholesale: meta.wholesale, buyer2: buyer2SignsInEsign(meta) });
}

/**
 * Builds the offer packet and makes it the agreement's document. Skipped once anyone has signed, so every
 * signer signs the same pages.
 */
export async function prepareOfferForSigning(agreementId: string): Promise<{ ok: true; pdfUrl: string } | { ok: false; error: string }> {
  const agreement = await prisma.agreement.findUnique({
    where: { id: agreementId },
    select: { type: true, pdfUrl: true, customFields: true, signers: { select: { signedAt: true } } },
  });
  if (!agreement || agreement.type !== "mls_offer") return { ok: false, error: "Offer not found." };
  const existing = readOfferEsign(agreement.customFields);
  if (existing && agreement.signers.some((s) => s.signedAt)) return { ok: true, pdfUrl: existing.pdfUrl };

  let built: Awaited<ReturnType<typeof buildOfferPdf>>;
  try {
    built = await buildOfferPdf(agreementId);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "The offer PDF could not be built." };
  }
  if (!built) return { ok: false, error: "Offer not found." };

  // Public with an unguessable name: the signing page and the signed-copy step load it by URL.
  const blob = await put(`agreements/mls_offer-${agreementId}.pdf`, Buffer.from(built.pdf), {
    access: "public",
    contentType: "application/pdf",
    addRandomSuffix: true,
  });
  await prisma.agreement.update({
    where: { id: agreementId },
    data: {
      pdfUrl: blob.url,
      customFields: { ...built.customFields, offerEsign: { pdfUrl: blob.url, layout: built.layout, builtAt: new Date().toISOString() } },
    },
  });
  return { ok: true, pdfUrl: blob.url };
}
