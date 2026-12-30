import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { stampPdf } from "@/lib/stamp-pdf";
import { put } from "@vercel/blob";
import { Resend } from "resend";
import { getInitialSigningFields, isAgreementDataField, resolveAgreementFields, type AgreementField } from "@/lib/agreement-fields";
import { offerAgreementFields, readOfferEsign } from "@/lib/offers/offer-esign-store";
import { executedEmail } from "@/lib/esign/emails";
import { splitOfferPacket } from "@/lib/offers/offer-split";

const MAX_REQUEST_SIZE = 750_000;
const MAX_SIGNATURE_SIZE = 500_000;
const MAX_FIELDS = 50;

const TYPE_LABELS: Record<string, string> = {
  cash_offer:   "Cash Offer",
  flex_equity:  "Flex Equity Program",
  listing:      "Listing Agreement",
  aif_novation: "AIF / Novation Agreement",
  mls_offer:    "Purchase Offer",
};

function invalid(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

function cleanFields(value: unknown): Record<string, string> | null {
  if (value === undefined) return {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const entries = Object.entries(value);
  if (entries.length > MAX_FIELDS) return null;

  const fields: Record<string, string> = {};
  for (const [key, fieldValue] of entries) {
    if (key.length > 100 || typeof fieldValue !== "string" || fieldValue.length > 2_000) return null;
    fields[key] = fieldValue;
  }
  return fields;
}

function cleanFieldIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > MAX_FIELDS) return null;
  if (!value.every((id) => typeof id === "string" && id.length > 0 && id.length <= 100)) return null;
  return [...new Set(value)];
}

async function finalizeAgreement(agreementId: string) {
  const agreement = await prisma.agreement.findUnique({
    where: { id: agreementId },
    include: {
      signers: { orderBy: { order: "asc" } },
    },
  });
  if (!agreement) return;

  const typeLabel = TYPE_LABELS[agreement.type] ?? agreement.type;

  // ── 1. Stamp PDF ─────────────────────────────────────────────────────────
  let completedPdfUrl: string | null = null;
  let completedPdfBytes: Buffer | null = null;

  if (agreement.pdfUrl && process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      // Use per-agreement custom fields if saved, otherwise fall back to template fields
      const savedCustomFields = Array.isArray(agreement.customFields)
        ? (agreement.customFields as AgreementField[]).filter((field) => !isAgreementDataField(field))
        : [];
      const customFields = savedCustomFields.length > 0 ? savedCustomFields : null;

      let stampFields: { id: string; type: string; page: number; x: number; y: number; width: number; height: number; signerIndex: number }[];

      const offerFields = offerAgreementFields(agreement, agreement.signers.length);
      if (offerFields) {
        stampFields = offerFields.map((f, i) => ({ ...f, id: f.id ?? `of-${i}` }));
      } else if (customFields) {
        stampFields = customFields.map((f, i) => ({ ...f, id: f.id ?? `cf-${i}` }));
      } else {
        const template = await prisma.agreementTemplate.findUnique({
          where: { type: agreement.type },
          include: { fields: { orderBy: { page: "asc" } } },
        });
        stampFields = getInitialSigningFields((template?.fields ?? []).map((field) => ({
          ...field,
          label: field.label ?? undefined,
        })), {
          type: agreement.type,
          seller2Name: agreement.seller2Name,
          signerCount: agreement.signers.length,
        }).map((field, index) => ({ ...field, id: field.id ?? `tf-${index}` }));
      }

      if (stampFields.length) {
        const pdfRes = await fetch(agreement.pdfUrl);
        const pdfBytes = await pdfRes.arrayBuffer();

        const signers = agreement.signers
          .filter(s => s.signedAt && s.fieldData)
          .map(s => ({
            order: s.order,
            fieldData: s.fieldData as Record<string, string>,
          }));

        const stamped = await stampPdf(pdfBytes, stampFields, signers);

        completedPdfBytes = Buffer.from(stamped);
        const blob = await put(
          `agreements/executed-${agreementId}-${Date.now()}.pdf`,
          completedPdfBytes,
          { access: "public", contentType: "application/pdf" }
        );
        completedPdfUrl = blob.url;

        await prisma.agreement.update({
          where: { id: agreementId },
          data:  { completedPdfUrl },
        });
      }
    } catch (err) {
      console.error("PDF stamping failed:", err);
    }
  }

  // ── 2. Send completion emails ─────────────────────────────────────────────
  const resendKey  = process.env.RESEND_API_KEY;
  const fromEmail  = process.env.RESEND_FROM_EMAIL ?? "noreply@highlanderrei.com";
  const adminEmail = process.env.ADMIN_EMAIL ?? process.env.RESEND_FROM_EMAIL;

  if (!resendKey) return;

  const resend = new Resend(resendKey);

  const pdfLink = completedPdfUrl ?? agreement.pdfUrl;
  const base = (process.env.NEXT_PUBLIC_BASE_URL ?? "https://highlanderrei.com").replace(/\/+$/, "");
  const safeAddress = agreement.address.replace(/[^\w .,#&()-]+/g, "").trim() || "property";
  const whole = completedPdfBytes ? [{ filename: `${typeLabel} - ${safeAddress} (signed).pdf`, content: completedPdfBytes }] : [];

  // The archive copy: each signed form as its own PDF (an offer packet is split by form), to SIGNED_COPY_EMAILS.
  let perForm = whole;
  if (completedPdfBytes && agreement.type === "mls_offer") {
    const layout = readOfferEsign(agreement.customFields)?.layout ?? [];
    const split = await splitOfferPacket(completedPdfBytes, layout, agreement.address).catch(() => []);
    if (split.length) perForm = split.map((f) => ({ ...f, filename: f.filename.replace(/\.pdf$/, " (signed).pdf") }));
  }
  const archive = (process.env.SIGNED_COPY_EMAILS ?? "admin@flipwithhighlander.com").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);

  const recipients = [
    ...agreement.signers.map((s) => ({ name: s.name, email: s.email })),
    ...(adminEmail ? [{ name: "team", email: adminEmail }] : []),
    { name: "team", email: "acquisitions@highlanderrei.com" },
    ...archive.map((email) => ({ name: "team", email })),
  ];
  const uniqueRecipients = [...new Map(recipients.map((r) => [r.email.toLowerCase(), r])).values()];

  await Promise.allSettled(
    uniqueRecipients.map((r) => {
      const attachments = archive.includes(r.email.toLowerCase()) ? perForm : whole;
      const mail = executedEmail({
        base,
        recipientName: r.name,
        typeLabel,
        address: agreement.address,
        signers: agreement.signers.map((s) => ({ name: s.name, signedAt: s.signedAt })),
        pdfUrl: pdfLink,
        attached: attachments.map((a) => a.filename),
      });
      return resend.emails.send({
        from: `Highlander REI <${fromEmail.replace(/^.*<([^>]+)>.*$/, "$1")}>`,
        to: r.email,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        attachments: attachments.length ? attachments : undefined,
      });
    }),
  );
}

export async function POST(req: NextRequest) {
  try {
    const contentLength = Number(req.headers.get("content-length") ?? 0);
    if (contentLength > MAX_REQUEST_SIZE) return invalid("Signature submission is too large.", 413);

    const { token, signerName, signatureData, signatureType, fieldData, appliedFieldIds } = await req.json();
    if (typeof token !== "string" || !token || token.length > 100) return invalid("Invalid signing link.");
    if (typeof signerName !== "string" || !signerName.trim() || signerName.length > 200) return invalid("A valid signer name is required.");
    if (signatureType !== "draw" && signatureType !== "type") return invalid("Choose a valid signature method.");
    if (typeof signatureData !== "string" || !signatureData || signatureData.length > MAX_SIGNATURE_SIZE) return invalid("A valid signature is required.");
    if (signatureType === "draw" && !signatureData.startsWith("data:image/png;base64,")) return invalid("Drawn signature data is invalid.");
    if (signatureType === "type" && signatureData.trim() !== signerName.trim()) return invalid("Typed signature must match the signer name.");

    const cleanedFields = cleanFields(fieldData);
    if (!cleanedFields) return invalid("One or more agreement fields are invalid.");
    const cleanedAppliedFieldIds = cleanFieldIds(appliedFieldIds);
    if (!cleanedAppliedFieldIds) return invalid("The signing field record is invalid.");

    // Try new AgreementSigner system first
    const signer = await prisma.agreementSigner.findUnique({
      where: { token },
      include: { agreement: true },
    });

    if (signer) {
      if (signer.signedAt) return NextResponse.json({ error: "Already signed" }, { status: 409 });
      if (signer.agreement.status === "void") return invalid("This agreement has been voided.", 409);
      if (!signer.agreement.pdfUrl) return invalid("This agreement document is unavailable.", 409);

      const savedFields = Array.isArray(signer.agreement.customFields)
        ? (signer.agreement.customFields as AgreementField[])
            .filter((field) => !isAgreementDataField(field))
            .map((field, index) => ({ ...field, id: field.id ?? `cf-${index}` }))
        : [];
      const offerFields = offerAgreementFields(
        signer.agreement,
        await prisma.agreementSigner.count({ where: { agreementId: signer.agreementId } }),
      );
      let signingFields = offerFields ?? savedFields;
      if (signingFields.length === 0 && !offerFields) {
        const template = await prisma.agreementTemplate.findUnique({
          where: { type: signer.agreement.type },
          include: { fields: { orderBy: { page: "asc" } } },
        });
        signingFields = resolveAgreementFields((template?.fields ?? []).map((field) => ({
          ...field,
          label: field.label ?? undefined,
        })), {
          type: signer.agreement.type,
          seller2Name: signer.agreement.seller2Name,
          signerCount: await prisma.agreementSigner.count({ where: { agreementId: signer.agreementId } }),
        });
      }
      const requiredClickIds = signingFields
        .filter((field) => field.signerIndex === signer.order && (field.type === "signature" || field.type === "initials"))
        .map((field) => field.id)
        .filter((id): id is string => !!id);
      if (requiredClickIds.length === 0) return invalid("No signature fields are mapped for this signer.", 409);
      if (requiredClickIds.some((id) => !cleanedAppliedFieldIds.includes(id))) {
        return invalid("Click every assigned signature and initials field before finishing.", 409);
      }

      const storedData = {
        ...cleanedFields,
        signatureData,
        signatureType,
        appliedFieldIds: cleanedAppliedFieldIds,
      };

      const updated = await prisma.agreementSigner.updateMany({
        where: { id: signer.id, signedAt: null },
        data: {
          signedAt:  new Date(),
          fieldData: storedData,
        },
      });
      if (updated.count === 0) return invalid("This agreement has already been signed.", 409);

      const remaining = await prisma.agreementSigner.count({
        where: { agreementId: signer.agreementId, signedAt: null },
      });

      if (remaining === 0) {
        await prisma.agreement.updateMany({
          where: { id: signer.agreementId, status: { not: "void" } },
          data:  { status: "completed" },
        });
        // Complete the executed PDF before returning so serverless shutdown
        // cannot interrupt the final export.
        await finalizeAgreement(signer.agreementId);
      }

      return NextResponse.json({ ok: true });
    }

    // Fallback: legacy Agreement.signerToken
    const agreement = await prisma.agreement.findUnique({ where: { signerToken: token } });
    if (!agreement) return NextResponse.json({ error: "Not found" }, { status: 404 });
    if (agreement.signedAt) return NextResponse.json({ error: "Already signed" }, { status: 409 });
    if (agreement.status === "void") return invalid("This agreement has been voided.", 409);
    if (!agreement.pdfUrl) return invalid("This agreement document is unavailable.", 409);

    const updated = await prisma.agreement.updateMany({
      where: { id: agreement.id, signedAt: null, status: { not: "void" } },
      data: {
        signedAt:   new Date(),
        signerName: signerName.trim(),
        status:     "signed",
      },
    });
    if (updated.count === 0) return invalid("This agreement has already been signed or voided.", 409);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Sign error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
