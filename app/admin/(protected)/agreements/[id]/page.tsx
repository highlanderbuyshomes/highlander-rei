import { offerAgreementFields } from "@/lib/offers/offer-esign-store";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";
import { updateAgreementStatus, deleteAgreement, updateAgreement, addSigner, createSignerContact, removeSigner, sendSigningLink, sendSigningLinks, updateSignerEmail } from "../actions";
import { AgreementDetailView } from "./AgreementDetailView";
import type { FieldInput } from "./AgreementFieldEditor";
import { getAgreementFieldIssues, getInitialSigningFields, isAgreementDataField } from "@/lib/agreement-fields";

export const metadata: Metadata = { title: "Agreement | E-Sign | Highlander REI" };

export default async function AgreementDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;

  const [a, contacts] = await Promise.all([
    prisma.agreement.findUnique({
      where: { id },
      include: { signers: { orderBy: { order: "asc" } } },
    }),
    prisma.contact.findMany({ orderBy: { name: "asc" } }),
  ]);
  if (!a) notFound();
  const template = await prisma.agreementTemplate.findUnique({
    where: { type: a.type },
    include: { fields: { orderBy: { page: "asc" } } },
  });

  const updateStatusWithId = updateAgreementStatus.bind(null, a.id);
  const deleteWithId       = deleteAgreement.bind(null, a.id);
  const updateWithId       = updateAgreement.bind(null, a.id);
  const addSignerWithId    = addSigner.bind(null, a.id);
  const sendLinksWithId    = sendSigningLinks.bind(null, a.id);

  const signingUrl = a.signerToken ? `https://highlanderrei.com/sign/${a.signerToken}` : null;
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "https://highlanderrei.com";
  const savedSigningFields = Array.isArray(a.customFields)
    ? (a.customFields as FieldInput[]).filter((field) => !isAgreementDataField(field))
    : [];
  const signingFields = offerAgreementFields(a, a.signers.length) ?? (savedSigningFields.length > 0
    ? savedSigningFields
    : getInitialSigningFields(template?.fields.map((field) => ({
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
        type: a.type,
        seller2Name: a.seller2Name,
        signerCount: a.signers.length,
      }));
  const sendBlockedReasons = getAgreementFieldIssues(signingFields, a.signers.length);
  // The details this agreement's PDF shows: data fields on its template (or saved on it), top to bottom.
  const savedDataFields = Array.isArray(a.customFields) ? (a.customFields as FieldInput[]).filter(isAgreementDataField) : [];
  const dataFields = [...new Set(
    [...(template?.fields ?? []), ...savedDataFields]
      .filter(isAgreementDataField)
      .sort((x, y) => x.page - y.page || x.y - y.y)
      .map((f) => f.type),
  )];

  return (
    <AgreementDetailView
      a={a}
      contacts={contacts.map((c) => ({ id: c.id, name: c.name, email: c.email, phone: c.phone, company: c.company }))}
      actions={{
        updateStatus: updateStatusWithId,
        remove: deleteWithId,
        update: updateWithId,
        addSigner: addSignerWithId,
        removeSigner,
        updateSignerEmail,
        createSignerContact,
        sendSigner: sendSigningLink,
        sendLinks: sendLinksWithId,
      }}
      baseUrl={baseUrl}
      signingUrl={signingUrl}
      emailEnabled={!!process.env.RESEND_API_KEY}
      sendBlockedReasons={sendBlockedReasons}
      dataFields={dataFields}
    />
  );
}
