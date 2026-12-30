"use server";

import { redirect } from "next/navigation";
import { Resend } from "resend";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { PERSONAL_PROPERTY, TD_TEMPLATE, type PersonalProperty, type TdOffer } from "@/lib/offers/transaction-desk";
import { AAR_FORMS, isAarFormKey } from "@/lib/offers/aar-forms";
import { loadAgent, upsertTitlePreset } from "@/lib/offers/aar-store";
import { loadMlsOfferPrefill } from "@/lib/offers/load-mls-offer";
import { isAddendumKey, packetForms, secondBuyer } from "@/lib/offers/aar-values";
import { buildOfferPdf, readPacketMeta, type OfferPacketMeta } from "@/lib/offers/offer-packet";
import { ensureFollowUp } from "@/lib/offers/followup";
import { prepareOfferForSigning } from "@/lib/offers/offer-esign-store";
import { revalidatePath } from "next/cache";

const money = (v: FormDataEntryValue | null) => { const n = Number(String(v ?? "").replace(/[$,\s]/g, "")); return Number.isFinite(n) && n > 0 ? n : null; };
const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** Saves an MLS offer draft (type mls_offer) for entry into Transaction Desk. */
export async function saveMlsOffer(formData: FormData) {
  await requireAdmin();
  const price = money(formData.get("price"));
  const mlsNumber = text(formData, "mlsNumber");
  const editId = text(formData, "editId");
  const retry = editId ? `/admin/agreements/generate?edit=${encodeURIComponent(editId)}` : `/admin/agreements/generate?mls=${encodeURIComponent(mlsNumber)}`;
  if (!mlsNumber || price == null) redirect(`${retry}&error=price`);
  // Editing: only while nobody has signed, so every signer signs the same pages.
  const existing = editId
    ? await prisma.agreement.findUnique({ where: { id: editId }, select: { type: true, customFields: true, signers: { select: { signedAt: true } } } })
    : null;
  if (editId && (!existing || existing.type !== "mls_offer")) redirect(`${retry}&error=missing`);
  if (existing?.signers.some((s) => s.signedAt)) redirect(`${retry}&error=locked`);

  const offer: TdOffer = {
    mlsNumber,
    streetAddress: text(formData, "streetAddress"), city: text(formData, "city"), county: text(formData, "county"), zip: text(formData, "zip"),
    sellers: text(formData, "sellers"), apn: text(formData, "apn"),
    price: price!, earnestMoney: money(formData.get("earnestMoney")) ?? 5000,
    closeOfEscrow: text(formData, "closeOfEscrow"), inspectionDays: Number(text(formData, "inspectionDays")) || 10,
    offerExpiresDate: text(formData, "offerExpiresDate"), offerExpiresTime: text(formData, "offerExpiresTime") || "5:00 PM",
    titleCompany: text(formData, "titleCompany"), titleOfficer: text(formData, "titleOfficer"), titlePhone: text(formData, "titlePhone"), titleEmail: text(formData, "titleEmail"),
    titleStreet: text(formData, "titleStreet"), titleCity: text(formData, "titleCity"), titleState: text(formData, "titleState") || "AZ", titleZip: text(formData, "titleZip"),
    warrantyCost: money(formData.get("warrantyCost")), warrantyPaidBy: text(formData, "warrantyPaidBy") === "buyer" ? "buyer" : "seller",
    sellerComp: text(formData, "sellerComp"),
    possession: text(formData, "possession") === "other" ? "other" : "close_of_escrow",
    personalProperty: PERSONAL_PROPERTY.filter((p) => formData.get(`pp_${p}`) === "on") as PersonalProperty[],
    listAgent: text(formData, "listAgent"), listOffice: text(formData, "listOffice"), listAgentPhone: text(formData, "listAgentPhone"), listAgentEmail: text(formData, "listAgentEmail"),
  };

  const [agent, listing] = await Promise.all([loadAgent(), loadMlsOfferPrefill(mlsNumber).catch(() => null)]);
  // Anything left blank on the form is filled from the MLS record: seller, APN, listing agent (legal, year built and
  // HOA below). What was typed always wins.
  if (listing) {
    offer.sellers ||= listing.sellers;
    offer.apn ||= listing.apn;
    offer.listAgent ||= listing.listAgent;
    offer.listOffice ||= listing.listOffice;
    offer.listAgentPhone ||= listing.listAgentPhone;
    offer.listAgentEmail ||= listing.listAgentEmail;
  }
  const hoaChoice = text(formData, "hoa");
  const wholesale = formData.get("wholesale") === "on";
  const outside = text(formData, "buyerKind") === "other" && text(formData, "buyerName");
  const second = text(formData, "buyerKind") === "second";
  if (formData.get("saveTitle") === "on" && offer.titleCompany) {
    await upsertTitlePreset({
      name: offer.titleCompany, officer: offer.titleOfficer, phone: offer.titlePhone, email: offer.titleEmail,
      street: offer.titleStreet ?? "", city: offer.titleCity ?? "", state: offer.titleState || "AZ", zip: offer.titleZip ?? "",
    }).catch(() => undefined);
  }
  const packet: OfferPacketMeta = {
    forms: formData.getAll("forms").filter(isAarFormKey),
    buyer: second
      ? secondBuyer(agent)
      : outside
      ? { name: text(formData, "buyerName"), signer: "", street: text(formData, "buyerStreet"), city: text(formData, "buyerCity"), state: text(formData, "buyerState") || "AZ", zip: text(formData, "buyerZip"), phone: text(formData, "buyerPhone"), email: text(formData, "buyerEmail") }
      : null,
    buyer2: (() => {
      const k = text(formData, "buyer2Kind");
      // The same entity twice is one buyer.
      if (k && k !== "other" && k === text(formData, "buyerKind")) return null;
      if (k === "company") return { name: "", signer: "", street: "", city: "", state: "", zip: "", phone: "", email: "", company: true };
      if (k === "second") return secondBuyer(agent);
      if (k === "other" && text(formData, "buyer2Name"))
        return { name: text(formData, "buyer2Name"), signer: "", street: text(formData, "buyer2Street"), city: text(formData, "buyer2City"), state: "AZ", zip: text(formData, "buyer2Zip"), phone: text(formData, "buyer2Phone"), email: text(formData, "buyer2Email") };
      return null;
    })(),
    legal: text(formData, "legal") || listing?.legal || "",
    wholesale,
    additionalTerms: text(formData, "additionalTerms").slice(0, 4000),
    sewer: listing?.sewer ?? readPacketMeta(existing?.customFields).sewer,
    addenda: formData.getAll("addenda").filter(isAddendumKey),
    addendaOther: text(formData, "addendaOther").slice(0, 80),
    yearBuilt: yearOf(text(formData, "yearBuilt"), text(formData, "builtEra")) ?? listing?.yearBuilt ?? null,
    hoa: hoaChoice ? hoaChoice === "yes" : listing?.hoa === true,
    listing: { agentMls: listing?.listAgentMls ?? "", agentLicense: listing?.listAgentLicense ?? "", officeMls: listing?.listOfficeMls ?? "" },
  };
  if (packet.forms.length === 0) packet.forms = ["purchase_contract"];
  packet.forms = packetForms(packet.forms, wholesale);

  const prev = (existing?.customFields ?? {}) as Record<string, unknown>;
  const prevPacket = (prev.offerPacket ?? {}) as Partial<OfferPacketMeta>;
  if (existing) {
    // Keep when it was emailed; keep the deal stage, follow-ups and anything else stored on the offer.
    if (prevPacket.emailedTo) packet.emailedTo = prevPacket.emailedTo;
    if (prevPacket.emailedAt) packet.emailedAt = prevPacket.emailedAt;
  }
  const columns = {
      address: offer.streetAddress,
      sellers: offer.sellers,
      companyBuyer: packet.buyer?.name ?? (agent.companyName || "Highlander REI LLC"),
      offerPrice: String(offer.price),
      listPrice: listing?.listPrice ? String(listing.listPrice) : null,
      closingDate: offer.closeOfEscrow,
      earnestMoney: String(offer.earnestMoney),
      inspectionPeriod: String(offer.inspectionDays),
      titleOffice: offer.titleCompany || null,
      agentName: offer.listAgent || null,
      agentEmail: offer.listAgentEmail || null,
      agentPhone: offer.listAgentPhone || null,
      brokerageName: offer.listOffice || null,
      notes: text(formData, "notes") || null,
  };
  if (existing) {
    await prisma.agreement.update({
      where: { id: editId },
      data: { ...columns, customFields: { ...prev, mlsOffer: offer, offerPacket: packet } as object },
    });
    // A packet already built for signing is rebuilt so signers get the new terms.
    if (prev.offerEsign) {
      await prepareOfferForSigning(editId);
    }
    revalidatePath(`/admin/agreements/${editId}`);
    revalidatePath("/admin/agreements/history");
    redirect(`/admin/agreements/${editId}`);
  }
  const agreement = await prisma.agreement.create({
    data: {
      type: "mls_offer",
      status: "draft",
      ...columns,
      customFields: { mlsOffer: offer, offerPacket: packet, transactionDesk: { template: TD_TEMPLATE, status: "ready" }, offerPipelineStage: "offer_made" },
    },
  });
  redirect(`/admin/agreements/generate?mls=${encodeURIComponent(mlsNumber)}&saved=${agreement.id}`);
}

/** The year built. The era picked decides lead-based paint; a typed year that disagrees with it gives way. */
function yearOf(year: string, era: string): number | null {
  const y = Number(year);
  const typed = Number.isInteger(y) && y > 1700 && y <= new Date().getFullYear() + 2 ? y : null;
  if (era === "pre1978") return typed && typed < 1978 ? typed : 1977;
  if (era === "1978plus") return typed && typed >= 1978 ? typed : 1978;
  return typed;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Emails the filled offer PDF to the listing agent, from Highlander, with a short cover note. */
export async function emailOfferPacket(formData: FormData) {
  await requireAdmin();
  const id = text(formData, "id");
  const mls = text(formData, "mls");
  const back = (q: string) => redirect(`/admin/agreements/generate?mls=${encodeURIComponent(mls)}&saved=${encodeURIComponent(id)}&${q}`);
  const key = process.env.RESEND_API_KEY;
  if (!key) back("mail=nokey");

  let built: Awaited<ReturnType<typeof buildOfferPdf>> = null;
  try {
    built = await buildOfferPdf(id);
  } catch {
    back("mail=forms");
  }
  if (!built) back("mail=missing");
  const { offer, pdf, fileName, missing, meta, customFields } = built!;
  const to = offer.listAgentEmail.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) back("mail=noagent");

  const agent = await loadAgent();
  const from = process.env.RESEND_FROM_EMAIL ?? "noreply@highlanderrei.com";
  const first = offer.listAgent.trim().split(/\s+/)[0] || "there";
  const price = offer.price.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  const forms = meta.forms.filter((f) => !missing.includes(f)).map((f) => AAR_FORMS[f].name);
  const sig = [agent.agentName, agent.firmName, agent.agentPhone, agent.agentEmail].filter(Boolean).map(esc).join("<br/>");

  const { error } = await new Resend(key).emails.send({
    from: agent.agentName ? `${agent.agentName} <${from.replace(/^.*<|>.*$/g, "")}>` : from,
    to,
    ...(agent.agentEmail ? { replyTo: agent.agentEmail, cc: agent.agentEmail } : {}),
    subject: `Offer: ${offer.streetAddress} (${price})`,
    html: `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:14px;line-height:1.6;color:#111110">
<p>Hi ${esc(first)},</p>
<p>Attached is our offer on <strong>${esc(offer.streetAddress)}</strong>, ${esc(offer.city)}: ${esc(price)} with close of escrow on ${esc(offer.closeOfEscrow)}.</p>
<p>Included: ${forms.map(esc).join(", ")}.</p>
<p>Please confirm you received it. Thank you!</p>
<p>${sig}</p></div>`,
    attachments: [{ filename: fileName, content: Buffer.from(pdf) }],
  });
  if (error) back("mail=failed");

  await prisma.agreement.update({
    where: { id },
    data: { customFields: { ...customFields, offerPacket: { ...meta, emailedTo: to, emailedAt: new Date().toISOString() } } as object },
  });
  // The listing agent's follow-up emails start with the offer (Offer History shows and stops them).
  await ensureFollowUp(id, "on_market").catch(() => undefined);
  back("mail=sent");
}
