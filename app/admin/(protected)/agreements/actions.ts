"use server";

import { offerAgreementFields, prepareOfferForSigning } from "@/lib/offers/offer-esign-store";
import { ensureFollowUp, kindFor } from "@/lib/offers/followup";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { put } from "@vercel/blob";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomUUID } from "crypto";
import { Resend } from "resend";
import { AGREEMENT_DATA_FIELDS, getAgreementFieldIssues, getInitialSigningFields, isAgreementDataField, isTemplateAnnotationField, resolveAgreementFields, type AgreementField } from "@/lib/agreement-fields";
import { stampAgreementData } from "@/lib/stamp-pdf";

const TYPE_LABELS: Record<string, string> = {
  cash_offer:   "Cash Offer",
  flex_equity:  "Flex Equity Program",
  listing:      "Listing Agreement",
  aif_novation: "AIF / Novation Agreement",
  mls_offer:    "Purchase Offer",
};
const AGREEMENT_TYPES = new Set(Object.keys(TYPE_LABELS));
const AGREEMENT_STATUSES = new Set(["draft", "sent", "signed", "completed", "void"]);
const MAX_PDF_SIZE = 20 * 1024 * 1024;

function hasBlobToken() {
  return !!process.env.BLOB_READ_WRITE_TOKEN;
}

function requireBlobToken() {
  if (!hasBlobToken()) throw new Error("Document storage is not configured.");
}

function shouldGeneratePdf() {
  if (hasBlobToken()) return true;
  if (process.env.NODE_ENV === "production") requireBlobToken();
  return false;
}

function validatePdf(file: File) {
  if (file.type !== "application/pdf") throw new Error("Agreement documents must be PDF files.");
  if (file.size > MAX_PDF_SIZE) throw new Error("Agreement PDFs must be 20 MB or smaller.");
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[char] ?? char);
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

type NewSigner = {
  name: string;
  email: string;
  contactType: "seller" | "buyer";
  contactId?: string;
};

type TemplateValues = Record<string, string | null | undefined>;

function getAgreementDataValues(agreement: {
  createdAt: Date;
  agreementDate: string | null;
  seller1Name: string | null;
  seller2Name: string | null;
  companyBuyer: string | null;
  address: string;
  offerPrice: string | null;
  earnestMoney: string | null;
  cashAtClosing: string | null;
  inspectionPeriod: string | null;
  titleOffice: string | null;
  daysToClosing: string | null;
  closingDate: string | null;
  listPrice: string | null;
  listingStart: string | null;
  listingEnd: string | null;
  agentName: string | null;
  agentEmail: string | null;
  agentPhone: string | null;
  agentLicense: string | null;
  brokerageName: string | null;
  agencyRelationship: string | null;
  brokerComp: string | null;
}): TemplateValues {
  return {
    agreementDate: agreement.agreementDate ?? agreement.createdAt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
    seller1Name: agreement.seller1Name,
    seller2Name: agreement.seller2Name,
    buyerName: agreement.companyBuyer,
    propertyAddress: agreement.address,
    purchasePrice: agreement.offerPrice,
    earnestMoney: agreement.earnestMoney,
    cashAtClosing: agreement.cashAtClosing,
    inspectionPeriod: agreement.inspectionPeriod,
    titleOffice: agreement.titleOffice,
    daysToClosing: agreement.daysToClosing,
    closingDate: agreement.closingDate,
    listPrice: agreement.listPrice,
    listingStart: agreement.listingStart,
    listingEnd: agreement.listingEnd,
    agentName: agreement.agentName,
    agentEmail: agreement.agentEmail,
    agentPhone: agreement.agentPhone,
    agentLicense: agreement.agentLicense,
    brokerageName: agreement.brokerageName,
    agencyRelationship: agreement.agencyRelationship,
    brokerComp: agreement.brokerComp,
  };
}

async function upsertSignerContact(name: string, email: string, contactType: "seller" | "buyer") {
  return prisma.contact.upsert({
    where: { email },
    create: { name, email, contactType },
    update: { name, contactType },
    select: { id: true },
  });
}

async function createFromMappedTemplate({
  type,
  seller2Name,
  signerCount,
  values,
  allowIncomplete = false,
}: {
  type: string;
  seller2Name: string | null;
  signerCount: number;
  values: TemplateValues;
  allowIncomplete?: boolean;
}) {
  requireBlobToken();
  const template = await prisma.agreementTemplate.findUnique({
    where: { type },
    include: { fields: { orderBy: { page: "asc" } } },
  });
  if (!template?.pdfUrl) {
    throw new Error(`Upload and map the ${TYPE_LABELS[type] ?? "agreement"} template before creating an agreement.`);
  }

  const resolvedFields = resolveAgreementFields(template.fields.map((field) => ({
    id: field.id,
    type: field.type,
    label: field.label ?? undefined,
    page: field.page,
    x: field.x,
    y: field.y,
    width: field.width,
    height: field.height,
    signerIndex: field.signerIndex,
  })), {
    type,
    seller2Name,
    signerCount,
  });
  const signingFields = resolvedFields.filter((field) => !isAgreementDataField(field) && !isTemplateAnnotationField(field));
  const fieldIssues = getAgreementFieldIssues(signingFields, signerCount);
  if (fieldIssues.length > 0 && !allowIncomplete) {
    throw new Error(`${TYPE_LABELS[type] ?? "Agreement"} template is not ready: ${fieldIssues[0]}`);
  }

  const templateResponse = await fetch(template.pdfUrl);
  if (!templateResponse.ok) throw new Error("The agreement template PDF could not be loaded.");
  const filledPdf = await stampAgreementData(
    await templateResponse.arrayBuffer(),
    resolvedFields.map((field, index) => ({ ...field, id: field.id ?? `field-${index}` })),
    values,
  );
  const blob = await put(`agreements/${type}-${Date.now()}.pdf`, Buffer.from(filledPdf), {
    access: "public",
    contentType: "application/pdf",
  });

  return { pdfUrl: blob.url, customFields: fieldIssues.length > 0 ? [] : signingFields };
}

async function refreshMappedAgreementPdf(agreement: Parameters<typeof getAgreementDataValues>[0] & {
  id: string;
  type: string;
}) {
  const template = await prisma.agreementTemplate.findUnique({
    where: { type: agreement.type },
    include: { fields: { orderBy: { page: "asc" } } },
  });
  if (!template?.pdfUrl) return null;

  const overlayFields = template.fields.filter((field) => isAgreementDataField(field) || isTemplateAnnotationField(field));
  if (overlayFields.length === 0) return null;

  const templateResponse = await fetch(template.pdfUrl);
  if (!templateResponse.ok) throw new Error("The mapped agreement template could not be loaded.");
  const filledPdf = await stampAgreementData(
    await templateResponse.arrayBuffer(),
    overlayFields,
    getAgreementDataValues(agreement),
  );
  const blob = await put(`agreements/${agreement.type}-${agreement.id}-${Date.now()}.pdf`, Buffer.from(filledPdf), {
    access: "public",
    contentType: "application/pdf",
  });
  return blob.url;
}

export async function createAgreement(formData: FormData) {
  await requireAdmin();
  try {
    return await createAgreementRecord(formData);
  } catch (error) {
    console.error("Agreement creation failed:", error);
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "Agreement could not be created. Please try again.",
    };
  }
}

async function createAgreementRecord(formData: FormData) {
  const type    = String(formData.get("type")    ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  if (!AGREEMENT_TYPES.has(type) || !address) throw new Error("Missing or invalid required fields");

  let sellers: string;
  let pdfUrl: string | null = null;
  let customFields: AgreementField[] | undefined;
  let seller1Name: string | null = null;
  let seller2Name: string | null = null;
  let agreementDate: string | null = null;
  let cashAtClosing: string | null = null;
  let offerPrice: string | null = null;
  let earnestMoney: string | null = null;
  let titleOffice: string | null = null;
  let daysToClosing: string | null = null;
  let inspectionPeriod: string | null = null;
  let agentName: string | null = null;
  let agentEmail: string | null = null;
  let agentPhone: string | null = null;
  let agentLicense: string | null = null;
  let brokerageName: string | null = null;
  let listPrice: string | null = null;
  let agencyRelationship: string | null = null;
  let brokerComp: string | null = null;
  let listingStart: string | null = null;
  let listingEnd: string | null = null;

  const today = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  const g = (key: string) => String(formData.get(key) ?? "").trim() || null;
  const intent = formData.get("intent") === "review" ? "review" : "draft";
  const signers: NewSigner[] = [];
  const buyerSignerName = g("buyerSignerName");
  const buyerSignerEmail = g("buyerSignerEmail")?.toLowerCase() ?? null;
  if (!buyerSignerName || !buyerSignerEmail || !isValidEmail(buyerSignerEmail)) {
    throw new Error("Every agreement requires a valid buyer name and email.");
  }
  const addBuyerSigner = () => {
    signers.push({ name: buyerSignerName, email: buyerSignerEmail, contactType: "buyer" });
  };

  if (type === "flex_equity") {
    seller1Name      = g("seller1Name");
    seller2Name      = g("seller2Name");
    agreementDate    = g("agreementDate");
    offerPrice       = g("offerPrice");
    earnestMoney     = g("earnestMoney");
    cashAtClosing    = g("cashAtClosing");
    inspectionPeriod = g("inspectionPeriod");
    titleOffice      = g("titleOffice");
    daysToClosing    = g("daysToClosing");

    if (!seller1Name || !offerPrice || !earnestMoney || !cashAtClosing) {
      throw new Error("Missing required fields for Flex Equity agreement");
    }

    const seller1Email = g("seller1Email")?.toLowerCase() ?? null;
    const seller2Email = g("seller2Email")?.toLowerCase() ?? null;
    if (!seller1Email || !isValidEmail(seller1Email)) throw new Error("Enter a valid email for Seller 1.");
    if (seller2Name && (!seller2Email || !isValidEmail(seller2Email))) throw new Error("Enter a valid email for Seller 2.");
    signers.push({ name: seller1Name, email: seller1Email, contactType: "seller" });
    if (seller2Name && seller2Email) signers.push({ name: seller2Name, email: seller2Email, contactType: "seller" });
    addBuyerSigner();
    sellers = seller2Name ? `${seller1Name}, ${seller2Name}` : seller1Name;

    const mappedTemplate = await createFromMappedTemplate({
      type,
      seller2Name,
      signerCount: signers.length,
      allowIncomplete: intent === "draft",
      values: {
        agreementDate: agreementDate ?? today,
        seller1Name,
        seller2Name,
        buyerName: buyerSignerName,
        propertyAddress: address,
        purchasePrice: offerPrice,
        earnestMoney,
        cashAtClosing,
        inspectionPeriod,
        titleOffice,
        daysToClosing,
      },
    });
    if (mappedTemplate) {
      pdfUrl = mappedTemplate.pdfUrl;
      customFields = mappedTemplate.customFields;
    } else if (shouldGeneratePdf()) {
      const { generateFlexEquityPDF } = await import("./pdf-templates/generateFlexEquityPDF");
      const pdfBuffer = await generateFlexEquityPDF({
        agreementDate:    agreementDate ?? today,
        seller1Name,
        seller2Name:      seller2Name      ?? undefined,
        buyerName:        buyerSignerName,
        address,
        purchasePrice:    offerPrice,
        earnestMoney,
        cashAtClosing,
        inspectionPeriod: inspectionPeriod ?? undefined,
        titleOffice:      titleOffice      ?? undefined,
        daysToClosing:    daysToClosing    ?? undefined,
      });

      const blob = await put(`agreements/flex-equity-${Date.now()}.pdf`, pdfBuffer, {
        access: "public",
        contentType: "application/pdf",
      });
      pdfUrl = blob.url;
    }

  } else if (type === "cash_offer") {
    seller1Name   = g("seller1Name");
    seller2Name   = g("seller2Name");
    agreementDate = g("agreementDate");
    offerPrice    = g("offerPrice");
    earnestMoney  = g("earnestMoney");
    cashAtClosing = g("cashAtClosing");
    titleOffice   = g("titleOffice");
    daysToClosing = g("daysToClosing");

    if (!seller1Name || !offerPrice || !earnestMoney || !cashAtClosing) {
      throw new Error("Missing required fields for Cash Offer agreement");
    }

    const seller1Email = g("seller1Email")?.toLowerCase() ?? null;
    const seller2Email = g("seller2Email")?.toLowerCase() ?? null;
    if (!seller1Email || !isValidEmail(seller1Email)) throw new Error("Enter a valid email for Seller 1.");
    if (seller2Name && (!seller2Email || !isValidEmail(seller2Email))) throw new Error("Enter a valid email for Seller 2.");
    signers.push({ name: seller1Name, email: seller1Email, contactType: "seller" });
    if (seller2Name && seller2Email) signers.push({ name: seller2Name, email: seller2Email, contactType: "seller" });
    addBuyerSigner();
    sellers = seller2Name ? `${seller1Name}, ${seller2Name}` : seller1Name;

    const mappedTemplate = await createFromMappedTemplate({
      type,
      seller2Name,
      signerCount: signers.length,
      allowIncomplete: intent === "draft",
      values: {
        agreementDate: agreementDate ?? today,
        seller1Name,
        seller2Name,
        buyerName: buyerSignerName,
        propertyAddress: address,
        purchasePrice: offerPrice,
        earnestMoney,
        cashAtClosing,
        titleOffice,
        daysToClosing,
      },
    });
    if (mappedTemplate) {
      pdfUrl = mappedTemplate.pdfUrl;
      customFields = mappedTemplate.customFields;
    } else if (shouldGeneratePdf()) {
      const { generateCashOfferPDF } = await import("./pdf-templates/generateCashOfferPDF");
      const pdfBuffer = await generateCashOfferPDF({
        agreementDate: agreementDate ?? today,
        seller1Name,
        seller2Name: seller2Name ?? undefined,
        buyerName: buyerSignerName,
        address,
        purchasePrice: offerPrice,
        earnestMoney,
        cashAtClosing,
        titleOffice:   titleOffice   ?? undefined,
        daysToClosing: daysToClosing ?? undefined,
      });
      const blob = await put(`agreements/cash-offer-${Date.now()}.pdf`, pdfBuffer, {
        access: "public",
        contentType: "application/pdf",
      });
      pdfUrl = blob.url;
    }

  } else if (type === "aif_novation") {
    seller1Name = g("seller1Name");
    seller2Name = g("seller2Name");
    agreementDate = g("agreementDate");
    offerPrice = g("offerPrice");
    earnestMoney = g("earnestMoney");
    cashAtClosing = g("cashAtClosing");
    inspectionPeriod = g("inspectionPeriod");
    titleOffice = g("titleOffice");
    daysToClosing = g("daysToClosing");

    if (!seller1Name || !offerPrice || !earnestMoney || !cashAtClosing || !inspectionPeriod || !titleOffice || !daysToClosing) {
      throw new Error("Missing required fields for AIF / Novation Agreement");
    }

    const seller1Email = g("seller1Email")?.toLowerCase() ?? null;
    const seller2Email = g("seller2Email")?.toLowerCase() ?? null;
    if (!seller1Email || !isValidEmail(seller1Email)) throw new Error("Enter a valid email for Seller 1.");
    if (seller2Name && (!seller2Email || !isValidEmail(seller2Email))) throw new Error("Enter a valid email for Seller 2.");
    signers.push({ name: seller1Name, email: seller1Email, contactType: "seller" });
    if (seller2Name && seller2Email) signers.push({ name: seller2Name, email: seller2Email, contactType: "seller" });
    addBuyerSigner();
    sellers = seller2Name ? `${seller1Name}, ${seller2Name}` : seller1Name;

    const mappedTemplate = await createFromMappedTemplate({
      type,
      seller2Name,
      signerCount: signers.length,
      allowIncomplete: intent === "draft",
      values: {
        agreementDate: agreementDate ?? today,
        seller1Name,
        seller2Name,
        buyerName: buyerSignerName,
        propertyAddress: address,
        purchasePrice: offerPrice,
        earnestMoney,
        cashAtClosing,
        inspectionPeriod,
        titleOffice,
        daysToClosing,
      },
    });
    if (!mappedTemplate) {
      throw new Error("Upload the AIF / Novation Agreement template PDF before creating an agreement.");
    }
    pdfUrl = mappedTemplate.pdfUrl;
    customFields = mappedTemplate.customFields;

  } else {
    // Listing Agreement
    seller1Name   = g("seller1Name");
    seller2Name   = g("seller2Name");
    agreementDate = g("agreementDate");
    listPrice     = g("listPrice");
    listingStart  = g("listingStart");
    listingEnd    = g("listingEnd");
    agentName     = g("agentName");
    agentEmail    = g("agentEmail");
    agentPhone    = g("agentPhone");
    agentLicense  = g("agentLicense");
    brokerageName = g("brokerageName");
    agencyRelationship = g("agencyRelationship");
    brokerComp    = g("brokerComp");

    if (!seller1Name || !listPrice || !listingStart || !listingEnd) {
      throw new Error("Missing required fields for Listing Agreement");
    }

    const seller1Email = g("seller1Email")?.toLowerCase() ?? null;
    const seller2Email = g("seller2Email")?.toLowerCase() ?? null;
    if (!seller1Email || !isValidEmail(seller1Email)) throw new Error("Enter a valid email for Seller 1.");
    if (seller2Name && (!seller2Email || !isValidEmail(seller2Email))) throw new Error("Enter a valid email for Seller 2.");
    signers.push({ name: seller1Name, email: seller1Email, contactType: "seller" });
    if (seller2Name && seller2Email) signers.push({ name: seller2Name, email: seller2Email, contactType: "seller" });
    addBuyerSigner();
    sellers = seller2Name ? `${seller1Name}, ${seller2Name}` : seller1Name;

    const mappedTemplate = await createFromMappedTemplate({
      type,
      seller2Name,
      signerCount: signers.length,
      allowIncomplete: intent === "draft",
      values: {
        agreementDate: agreementDate ?? today,
        seller1Name,
        seller2Name,
        buyerName: buyerSignerName,
        propertyAddress: address,
        listPrice,
        listingStart,
        listingEnd,
        agentName,
        agentEmail,
        agentPhone,
        agentLicense,
        brokerageName,
        agencyRelationship,
        brokerComp,
      },
    });
    if (mappedTemplate) {
      pdfUrl = mappedTemplate.pdfUrl;
      customFields = mappedTemplate.customFields;
    } else if (shouldGeneratePdf()) {
      const { generateListingAgreementPDF } = await import("./pdf-templates/generateListingAgreementPDF");
      const pdfBuffer = await generateListingAgreementPDF({
        agreementDate: agreementDate ?? today,
        seller1Name,
        seller2Name: seller2Name ?? undefined,
        address,
        listPrice,
        listingStart,
        listingEnd,
        agentName:         agentName ?? undefined,
        brokerageName:     brokerageName ?? undefined,
        brokerComp:        brokerComp ?? undefined,
        agencyRelationship: agencyRelationship ?? undefined,
      });
      const blob = await put(`agreements/listing-${Date.now()}.pdf`, pdfBuffer, {
        access: "public",
        contentType: "application/pdf",
      });
      pdfUrl = blob.url;
    }
  }

  if (!customFields) {
    const template = await prisma.agreementTemplate.findUnique({
      where: { type },
      include: { fields: { orderBy: { page: "asc" } } },
    });
    if (template?.fields.length) {
      customFields = getInitialSigningFields(template.fields.map((field) => ({
        id: field.id,
        type: field.type,
        label: field.label ?? undefined,
        page: field.page,
        x: field.x,
        y: field.y,
        width: field.width,
        height: field.height,
        signerIndex: field.signerIndex,
      })), {
        type,
        seller2Name,
        signerCount: signers.length,
      });
    }
  }

  for (const signer of signers) {
    signer.contactId = (await upsertSignerContact(signer.name, signer.email, signer.contactType)).id;
  }

  const agreement = await prisma.agreement.create({
    data: {
      type,
      address,
      sellers,
      companyBuyer: buyerSignerName,
      seller1Name,
      seller2Name,
      agreementDate: agreementDate ?? today,
      cashAtClosing,
      offerPrice,
      earnestMoney,
      titleOffice,
      daysToClosing,
      inspectionPeriod,
      agentName,
      agentEmail,
      agentPhone,
      agentLicense,
      brokerageName,
      listPrice,
      agencyRelationship,
      brokerComp,
      listingStart,
      listingEnd,
      signerName:  signers[0]?.name ?? null,
      signerEmail: signers[0]?.email ?? null,
      notes:       formData.get("notes")       ? String(formData.get("notes"))       : null,
      pdfUrl,
      customFields,
      status: "draft",
      signers: {
        create: signers.map((signer, order) => ({
          name: signer.name,
          email: signer.email,
          contactId: signer.contactId,
          order,
          token: randomUUID(),
        })),
      },
    },
  });

  revalidatePath("/admin/agreements");
  return {
    ok: true as const,
    redirectTo: `/admin/agreements/${agreement.id}${intent === "review" ? "?review=send" : ""}`,
  };
}

export async function updateAgreementStatus(id: string, formData: FormData) {
  await requireAdmin();
  const status = String(formData.get("status") ?? "");
  if (!AGREEMENT_STATUSES.has(status)) throw new Error("Invalid agreement status");
  if (status === "signed" || status === "completed") {
    const agreement = await prisma.agreement.findUnique({
      where: { id },
      select: { signedAt: true, signers: { select: { signedAt: true } } },
    });
    if (!agreement) throw new Error("Agreement not found");
    const allSigned = agreement.signers.length > 0
      ? agreement.signers.every((signer) => !!signer.signedAt)
      : !!agreement.signedAt;
    if (!allSigned) throw new Error("All signers must sign before the agreement can be completed.");
  }
  await prisma.agreement.update({ where: { id }, data: { status } });
  revalidatePath("/admin/agreements");
  revalidatePath(`/admin/agreements/${id}`);
}

export async function updateAgreement(id: string, formData: FormData) {
  await requireAdmin();
  // Only the details on the form change: the form shows just the fields the template uses.
  const g = (key: string) => (formData.has(key) ? String(formData.get(key) ?? "").trim() || null : undefined);
  const address = String(formData.get("address") ?? "").trim();
  if (!address) throw new Error("Property address is required.");

  const agreement = await prisma.agreement.update({
    where: { id },
    data: {
      address,
      sellers: formData.has("sellers") ? String(formData.get("sellers") ?? "").trim() : undefined,
      agreementDate: g("agreementDate"),
      seller1Name: g("seller1Name"),
      seller2Name: g("seller2Name"),
      companyBuyer: g("companyBuyer"),
      offerPrice: g("offerPrice"),
      earnestMoney: g("earnestMoney"),
      cashAtClosing: g("cashAtClosing"),
      inspectionPeriod: g("inspectionPeriod"),
      titleOffice: g("titleOffice"),
      daysToClosing: g("daysToClosing"),
      closingDate: g("closingDate"),
      listPrice: g("listPrice"),
      listingStart: g("listingStart"),
      listingEnd: g("listingEnd"),
      agentName: g("agentName"),
      agentEmail: g("agentEmail"),
      agentPhone: g("agentPhone"),
      agentLicense: g("agentLicense"),
      brokerageName: g("brokerageName"),
      agencyRelationship: g("agencyRelationship"),
      brokerComp: g("brokerComp"),
      signerName: g("signerName"),
      signerEmail: g("signerEmail"),
      notes:       formData.get("notes")       ? String(formData.get("notes"))       : null,
    },
  });

  try {
    const pdfUrl = await refreshMappedAgreementPdf(agreement);
    if (pdfUrl) {
      await prisma.agreement.update({
        where: { id },
        data: { pdfUrl },
      });
    }
  } catch (error) {
    console.error("Draft mapped PDF refresh failed:", error);
    throw new Error("Your details were saved, but the mapped PDF could not be refreshed. Check the template and try again.");
  }

  revalidatePath("/admin/agreements");
  revalidatePath(`/admin/agreements/${id}`);
  redirect(`/admin/agreements/${id}`);
}

export async function deleteAgreement(id: string) {
  await requireAdmin();
  await prisma.agreement.delete({ where: { id } });
  revalidatePath("/admin/agreements");
  revalidatePath("/admin/agreements/history");
  redirect("/admin/agreements/history");
}

// ── Signer management ──────────────────────────────────────────────────────────

export async function addSigner(agreementId: string, formData: FormData) {
  await requireAdmin();
  const name      = String(formData.get("name")      ?? "").trim();
  const email     = String(formData.get("email")     ?? "").trim().toLowerCase();
  const selectedContactId = formData.get("contactId") ? String(formData.get("contactId")) : null;
  if (!name || !email || !isValidEmail(email)) return;
  const contactId = selectedContactId ?? (await upsertSignerContact(name, email, "seller")).id;

  const last = await prisma.agreementSigner.findFirst({
    where: { agreementId },
    orderBy: { order: "desc" },
    select: { order: true },
  });

  await prisma.agreementSigner.create({
    data: {
      agreementId,
      contactId,
      name,
      email,
      order: (last?.order ?? -1) + 1,
      token: randomUUID(),
    },
  });

  revalidatePath(`/admin/agreements/${agreementId}`);
}

export async function updateSignerEmail(signerId: string, formData: FormData) {
  await requireAdmin();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!isValidEmail(email)) return { ok: false, error: "Enter a valid email address." };

  const signer = await prisma.agreementSigner.findUnique({ where: { id: signerId }, include: { contact: true } });
  if (!signer) return { ok: false, error: "Signer not found." };
  if (signer.signedAt) return { ok: false, error: "Signed recipient details cannot be changed." };

  const contactType = signer.contact?.contactType === "buyer" ? "buyer" : "seller";
  const contact = await upsertSignerContact(signer.name, email, contactType);
  await prisma.agreementSigner.update({
    where: { id: signerId },
    data: { email, contactId: contact.id, emailedAt: null },
  });
  revalidatePath(`/admin/agreements/${signer.agreementId}`);
  return { ok: true };
}

export async function createSignerContact(signerId: string) {
  await requireAdmin();
  const signer = await prisma.agreementSigner.findUnique({ where: { id: signerId } });
  if (!signer) return { ok: false, error: "Signer not found." };
  const contact = await upsertSignerContact(signer.name, signer.email.toLowerCase(), signer.order === 0 ? "seller" : "buyer");
  await prisma.agreementSigner.update({ where: { id: signerId }, data: { contactId: contact.id } });
  revalidatePath(`/admin/agreements/${signer.agreementId}`);
  revalidatePath("/admin/contacts");
  return { ok: true };
}

export async function removeSigner(signerId: string) {
  await requireAdmin();
  const s = await prisma.agreementSigner.findUnique({ where: { id: signerId } });
  if (!s) return;
  await prisma.agreementSigner.delete({ where: { id: signerId } });
  revalidatePath(`/admin/agreements/${s.agreementId}`);
}

export async function sendSigningLinks(agreementId: string) {
  return deliverSigningLinks(agreementId);
}

export async function sendSigningLink(signerId: string) {
  await requireAdmin();
  const signer = await prisma.agreementSigner.findUnique({ where: { id: signerId } });
  if (!signer) return { ok: false, error: "Signer not found." };
  if (signer.signedAt) return { ok: false, error: "This signer has already completed the agreement." };
  return deliverSigningLinks(signer.agreementId, signerId);
}

async function deliverSigningLinks(agreementId: string, signerId?: string) {
  await requireAdmin();

  const agreement = await prisma.agreement.findUnique({
    where: { id: agreementId },
    include: { signers: { orderBy: { order: "asc" } } },
  });
  if (!agreement) return { ok: false, error: "Agreement not found." };
  if (agreement.signers.length === 0) return { ok: false, error: "Add at least one signer before sending." };
  if (agreement.type === "mls_offer") {
    const prepared = await prepareOfferForSigning(agreement.id);
    if (!prepared.ok) return { ok: false, error: prepared.error };
    const fresh = await prisma.agreement.findUnique({ where: { id: agreement.id }, select: { pdfUrl: true, customFields: true } });
    agreement.pdfUrl = fresh?.pdfUrl ?? prepared.pdfUrl;
    agreement.customFields = fresh?.customFields ?? agreement.customFields;
    const offerFields = offerAgreementFields(agreement, agreement.signers.length) ?? [];
    const issues = getAgreementFieldIssues(offerFields, agreement.signers.length);
    if (issues.length > 0) return { ok: false, error: issues[0] };
  }
  if (!agreement.pdfUrl) return { ok: false, error: "Attach or generate the agreement PDF before sending signing links." };
  const savedFields = Array.isArray(agreement.customFields)
    ? (agreement.customFields as AgreementField[]).filter((field) => !isAgreementDataField(field))
    : [];
  let fields: AgreementField[] | null = savedFields.length > 0 ? savedFields : null;
  if (!fields && agreement.type !== "mls_offer") {
    const template = await prisma.agreementTemplate.findUnique({
      where: { type: agreement.type },
      include: { fields: { orderBy: { page: "asc" } } },
    });
    fields = getInitialSigningFields(template?.fields.map((field) => ({
      id: field.id,
      type: field.type,
      label: field.label ?? undefined,
      page: field.page,
      x: field.x,
      y: field.y,
      width: field.width,
      height: field.height,
      signerIndex: field.signerIndex,
    })) ?? [], {
      type: agreement.type,
      seller2Name: agreement.seller2Name,
      signerCount: agreement.signers.length,
    });
  }
  const fieldIssues = agreement.type === "mls_offer" ? [] : getAgreementFieldIssues(fields, agreement.signers.length);
  if (fieldIssues.length > 0) return { ok: false, error: fieldIssues[0] };
  if (agreement.type !== "mls_offer" && fields && savedFields.length === 0 && fields.length > 0) {
    await prisma.agreement.update({
      where: { id: agreementId },
      data: { customFields: fields },
    });
  }

  const template = await prisma.agreementTemplate.findUnique({
    where: { type: agreement.type },
    include: { fields: { orderBy: { page: "asc" } } },
  });
  const pdfOverlayFields = template?.fields.filter((field) => isAgreementDataField(field) || isTemplateAnnotationField(field)) ?? [];
  const dataFields = pdfOverlayFields.filter(isAgreementDataField);
  if (template?.pdfUrl && pdfOverlayFields.length > 0) {
    try {
      const dataValues = getAgreementDataValues(agreement);
      const optionalDataTypes = new Set(["data:seller2Name"]);
      const missingDataField = dataFields.find((field) => {
        if (optionalDataTypes.has(field.type)) return false;
        return !dataValues[field.type.slice(5)]?.trim();
      });
      if (missingDataField) {
        const label = AGREEMENT_DATA_FIELDS.find(([type]) => type === missingDataField.type)?.[1] ?? missingDataField.label ?? "mapped agreement detail";
        return { ok: false, error: `Enter ${label} before sending so the mapped PDF is complete.` };
      }
      const templateResponse = await fetch(template.pdfUrl);
      if (!templateResponse.ok) throw new Error("The mapped agreement template could not be loaded.");
      const filledPdf = await stampAgreementData(
        await templateResponse.arrayBuffer(),
        pdfOverlayFields,
        dataValues,
      );
      const blob = await put(`agreements/${agreement.type}-${agreement.id}-${Date.now()}.pdf`, Buffer.from(filledPdf), {
        access: "public",
        contentType: "application/pdf",
      });
      agreement.pdfUrl = blob.url;
      await prisma.agreement.update({
        where: { id: agreement.id },
        data: { pdfUrl: blob.url },
      });
    } catch (error) {
      console.error("Mapped agreement refresh failed:", error);
      return { ok: false, error: "The mapped agreement details could not be prepared. Check the template mappings and try again." };
    }
  }

  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? "https://highlanderrei.com").replace(/\/+$/, "");
  const resendKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL ?? "noreply@highlanderrei.com";
  if (!resendKey) return { ok: false, error: "Email delivery is not configured. Add RESEND_API_KEY first." };
  const resend = new Resend(resendKey);

  const recipients = signerId
    ? agreement.signers.filter((signer) => signer.id === signerId && !signer.signedAt)
    : agreement.signers.filter((signer) => !signer.signedAt);
  if (recipients.length === 0) return { ok: false, error: "All signers have already completed this agreement." };

  let sent = 0;
  for (const signer of recipients) {
    const signingUrl = `${baseUrl}/sign/${encodeURIComponent(signer.token)}`;
    const typeLabel = TYPE_LABELS[agreement.type] ?? agreement.type;
    const safeName = escapeHtml(signer.name);
    const safeTypeLabel = escapeHtml(typeLabel);
    const safeAddress = escapeHtml(agreement.address);
    const safeSigningUrl = escapeHtml(signingUrl);

    const { error } = await resend.emails.send({
      from: fromEmail,
      to: signer.email,
      subject: `Action required: Please sign your ${typeLabel}`,
      html: `
        <div style="margin:0;padding:32px 12px;background:#f4f4f6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#111110">
          <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e8e8ec;border-radius:18px;overflow:hidden">
            <div style="padding:22px 24px;border-bottom:1px solid #eeeeef">
              <span style="font-size:14px;font-weight:750;letter-spacing:1.7px">HIGHLANDER REI</span>
            </div>
            <div style="padding:30px 24px 26px">
              <span style="display:inline-block;padding:6px 10px;border-radius:20px;background:#f2f2f4;color:#666670;font-size:10px;font-weight:700;letter-spacing:.8px;text-transform:uppercase">Signature requested</span>
              <h1 style="font-size:25px;line-height:1.2;letter-spacing:-.5px;margin:20px 0 10px">Hi ${safeName}, your agreement is ready.</h1>
              <p style="font-size:14px;color:#666670;line-height:1.65;margin:0 0 22px">Use our guided signing flow to review the exact PDF, choose your signature and initials, and finish securely.</p>
              <div style="padding:16px 17px;border:1px solid #e8e8ec;border-radius:13px;margin-bottom:20px">
                <div style="font-size:11px;color:#888891;text-transform:uppercase;letter-spacing:.8px;font-weight:700;margin-bottom:6px">${safeTypeLabel}</div>
                <div style="font-size:14px;color:#111110;font-weight:700;line-height:1.5">${safeAddress}</div>
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">
                <tr><td align="center" bgcolor="#111110" style="border-radius:12px">
                  <a href="${safeSigningUrl}" target="_blank" style="display:block;background:#111110;color:#ffffff;padding:15px 18px;border-radius:12px;font-size:14px;font-weight:700;text-align:center;text-decoration:none">Start signing</a>
                </td></tr>
              </table>
              <p style="font-size:11px;color:#aaaab2;line-height:1.55;margin:20px 0 0;word-break:break-all">If the button does not open, tap this secure link:<br/><a href="${safeSigningUrl}" target="_blank" style="color:#1a56db;text-decoration:underline">${safeSigningUrl}</a></p>
            </div>
          </div>
          <p style="max-width:560px;margin:16px auto 0;text-align:center;font-size:10px;color:#aaaab2;letter-spacing:.3px">Secured by Highlander REI · Legally binding electronic signatures</p>
          </div>
      `,
    });
    if (error) {
      console.error("Signing email delivery failed:", { signerId: signer.id, error });
      continue;
    }

    await prisma.agreementSigner.update({
      where: { id: signer.id },
      data:  { emailedAt: new Date() },
    });
    sent += 1;
  }

  if (sent === 0) return { ok: false, error: "No signing links were delivered. Check the email configuration and try again." };

  await prisma.agreement.update({
    where: { id: agreementId },
    data:  { status: "sent" },
  });
  // Offers to sellers get follow-up emails until they sign (E-Sign → Offer History).
  if (agreement.type !== "listing") await ensureFollowUp(agreementId, kindFor(agreement.type)).catch(() => undefined);

  revalidatePath("/admin/agreements");
  revalidatePath(`/admin/agreements/${agreementId}`);
  return { ok: true, sent };
}

export async function saveAgreementFields(
  agreementId: string,
  fields: AgreementField[]
) {
  await requireAdmin();
  const target = await prisma.agreement.findUnique({ where: { id: agreementId }, select: { type: true } });
  // An offer's boxes come from the Arizona REALTORS® forms map; saving an array here would erase the offer.
  if (target?.type === "mls_offer") throw new Error("Offer signature boxes are placed automatically.");
  const signerCount = await prisma.agreementSigner.count({ where: { agreementId } });
  const signingFields = fields.filter((field) => !isAgreementDataField(field));
  const issues = getAgreementFieldIssues(signingFields, signerCount);
  if (issues.length > 0) throw new Error(issues[0]);
  await prisma.agreement.update({
    where: { id: agreementId },
    data:  { customFields: signingFields },
  });
  revalidatePath(`/admin/agreements/${agreementId}`);
}
