import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";
import { updateAgreementStatus, deleteAgreement, updateAgreement, addSigner, createSignerContact, removeSigner, sendSigningLink, sendSigningLinks, updateSignerEmail } from "../actions";
import CopyButton from "../CopyButton";
import SignerSection from "./SignerSection";
import DeleteAgreementForm from "./DeleteAgreementForm";
import type { FieldInput } from "./AgreementFieldEditor";
import { getAgreementFieldIssues, getInitialSigningFields, isAgreementDataField } from "@/lib/agreement-fields";

const TYPE_LABELS: Record<string, string> = {
  cash_offer:   "Cash Offer",
  flex_equity:  "Flex Equity Program",
  listing:      "Listing Agreement",
  aif_novation: "AIF / Novation Agreement",
};

const STATUS_FLOW = ["draft", "sent", "completed"] as const;
const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  draft:     { label: "New",       color: "#4a4a4a", bg: "#f0efeb",               border: "#d9d6cf" },
  sent:      { label: "Pending",   color: "#237f96", bg: "rgba(26,86,219,0.08)",   border: "rgba(26,86,219,0.25)" },
  signed:    { label: "Completed", color: "#3a7a50", bg: "#eaf6f0",               border: "#b8dfc8" },
  completed: { label: "Completed", color: "#3a7a50", bg: "#eaf6f0",               border: "#b8dfc8" },
  void:      { label: "Void",      color: "#c0392b", bg: "rgba(192,57,43,0.06)",   border: "rgba(192,57,43,0.2)" },
};

const inp: React.CSSProperties = { width: "100%", padding: "10px 12px", fontSize: "13px", color: "#1a1a1a", background: "#ffffff", border: "1px solid #d9d6cf", borderRadius: "6px", outline: "none", fontFamily: "inherit" };
const lbl: React.CSSProperties = { fontSize: "11px", color: "#4a4a4a", textTransform: "uppercase", letterSpacing: "0.8px", marginBottom: "5px", display: "block", fontWeight: 500 };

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

  const statusCfg = STATUS_CONFIG[a.status] ?? STATUS_CONFIG.draft;
  const currentFlowIdx = a.status === "signed" ? 2 : STATUS_FLOW.indexOf(a.status as typeof STATUS_FLOW[number]);
  const updateStatusWithId = updateAgreementStatus.bind(null, a.id);
  const deleteWithId       = deleteAgreement.bind(null, a.id);
  const updateWithId       = updateAgreement.bind(null, a.id);
  const addSignerWithId    = addSigner.bind(null, a.id);
  const sendLinksWithId    = sendSigningLinks.bind(null, a.id);

  const signingUrl = a.signerToken ? `https://highlanderrei.com/sign/${a.signerToken}` : null;
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL ?? "https://highlanderrei.com";
  const canComplete = a.signers.length > 0
    ? a.signers.every((signer) => !!signer.signedAt)
    : !!a.signedAt;
  const savedSigningFields = Array.isArray(a.customFields)
    ? (a.customFields as FieldInput[]).filter((field) => !isAgreementDataField(field))
    : [];
  const signingFields = savedSigningFields.length > 0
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
      });
  const sendBlockedReasons = getAgreementFieldIssues(signingFields, a.signers.length);

  return (
    <div className="agreement-detail-page" style={{ maxWidth: "820px", padding: "32px", margin: "0 auto" }}>
      <div style={{ marginBottom: "20px" }}>
        <Link href="/admin/agreements" style={{ fontSize: "12px", color: "#6b6b66", textDecoration: "none" }}>← Agreements</Link>
      </div>

      {/* Header */}
      <div className="agreement-detail-header" style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: "20px", gap: "16px", flexWrap: "wrap" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "6px" }}>
            <span style={{ fontFamily: "var(--font-display), serif", fontSize: "26px", color: "#1a1a1a", letterSpacing: "2px" }}>
              {TYPE_LABELS[a.type]?.toUpperCase() ?? a.type.toUpperCase()}
            </span>
            <span style={{ fontSize: "11px", fontWeight: 600, letterSpacing: "0.5px", padding: "3px 10px", borderRadius: "20px", background: statusCfg.bg, color: statusCfg.color, border: `1px solid ${statusCfg.border}` }}>
              {statusCfg.label}
            </span>
          </div>
          <div style={{ fontSize: "13px", color: "#4a4a4a" }}>{a.address}</div>
          <div style={{ fontSize: "11px", color: "#6b6b66", marginTop: "3px" }}>
            Created {new Date(a.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
          </div>
        </div>
        <div className="agreement-detail-actions" style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {a.status === "draft" && (
            <a href="#agreement-details" style={{ display: "inline-flex", alignItems: "center", padding: "8px 16px", background: "#1a56db", color: "#ffffff", borderRadius: "6px", fontSize: "12.5px", textDecoration: "none", fontWeight: 600 }}>
              Edit Draft Details
            </a>
          )}
          {a.completedPdfUrl && (
            <a href={a.completedPdfUrl} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 16px", background: "#B8962E", color: "#ffffff", borderRadius: "6px", fontSize: "12.5px", textDecoration: "none", fontWeight: 600 }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
              Executed Agreement
            </a>
          )}
          {a.pdfUrl && (
            <a href={a.pdfUrl} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "8px 16px", border: "1px solid #d9d6cf", borderRadius: "6px", fontSize: "12.5px", color: "#1a1a1a", textDecoration: "none", fontWeight: 500, background: "#ffffff" }}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
              View PDF
            </a>
          )}
        </div>
      </div>

      {!a.pdfUrl && (
        <div style={{ background: "#ffffff", border: "2px dashed #d9d6cf", borderRadius: "14px", padding: "36px 24px", marginBottom: "16px", textAlign: "center" }}>
          <div style={{ fontSize: "32px", marginBottom: "10px", opacity: 0.25 }}>📄</div>
          <div style={{ fontSize: "14px", fontWeight: 600, color: "#4a4a4a", marginBottom: "6px" }}>No fixed template PDF attached</div>
          <div style={{ fontSize: "12px", color: "#6b6b66", marginBottom: "16px" }}>Upload and map this agreement type under Templates, then create a new agreement from it.</div>
          <Link href={`/admin/agreements/templates/${a.type}`} style={{ display: "inline-flex", padding: "9px 18px", background: "#1a1a1a", color: "#fff", borderRadius: "6px", fontSize: "12px", fontWeight: 600, textDecoration: "none" }}>
            Open Template Mapping
          </Link>
        </div>
      )}

      {a.pdfUrl && (
        <div style={{ background: "#ffffff", border: "1px solid #e8e6e1", borderRadius: "14px", padding: "20px 24px", marginBottom: "16px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: "13px", fontWeight: 700, color: "#1a1a1a", marginBottom: "4px" }}>Mapped template document</div>
            <div style={{ fontSize: "12px", color: "#6b6b66", lineHeight: 1.5 }}>
              Edit the draft details below to rebuild this PDF with the latest mapped values. Field positions are managed from Templates.
            </div>
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <a href={a.pdfUrl} target="_blank" rel="noopener noreferrer" style={{ padding: "9px 16px", background: "#1a1a1a", color: "#ffffff", borderRadius: "6px", fontSize: "12px", fontWeight: 600, textDecoration: "none" }}>
              Open Exact PDF
            </a>
            <Link href={`/admin/agreements/templates/${a.type}`} style={{ padding: "9px 16px", background: "#ffffff", color: "#1a1a1a", border: "1px solid #d9d6cf", borderRadius: "6px", fontSize: "12px", fontWeight: 600, textDecoration: "none" }}>
              Edit Template Mappings
            </Link>
          </div>
        </div>
      )}

      {/* Status progression */}
      {a.status !== "void" && (
        <div style={{ background: "#ffffff", border: "1px solid #e8e6e1", borderRadius: "14px", padding: "16px 20px", marginBottom: "16px" }}>
          <div style={{ fontSize: "10px", color: "#6b6b66", textTransform: "uppercase", letterSpacing: "1px", marginBottom: "12px" }}>Status</div>
          <div style={{ display: "flex", alignItems: "center" }}>
            {STATUS_FLOW.map((s, i) => {
              const done = i <= currentFlowIdx;
              const current = i === currentFlowIdx;
              const cfg = STATUS_CONFIG[s];
              const locked = s === "completed" && !canComplete;
              return (
                <div key={s} style={{ display: "flex", alignItems: "center", flex: i < STATUS_FLOW.length - 1 ? 1 : 0 }}>
                  <form action={updateStatusWithId}>
                    <input type="hidden" name="status" value={s} />
                    <button type="submit" disabled={locked} title={locked ? "All signers must sign before completion" : undefined} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", background: "none", border: "none", cursor: locked || i === currentFlowIdx ? "default" : "pointer", opacity: locked ? 0.55 : 1, padding: "0 4px" }}>
                      <div style={{ width: 28, height: 28, borderRadius: "50%", background: done ? (current ? cfg.bg : "#eaf6f0") : "#f0efeb", border: `2px solid ${done ? (current ? cfg.border : "#b8dfc8") : "#d9d6cf"}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {done && !current && <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke="#3a7a50" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                        {current && <div style={{ width: 8, height: 8, borderRadius: "50%", background: cfg.color }} />}
                      </div>
                      <span style={{ fontSize: "10px", fontWeight: current ? 600 : 400, color: current ? cfg.color : done ? "#3a7a50" : "#6b6b66" }}>{cfg.label}</span>
                    </button>
                  </form>
                  {i < STATUS_FLOW.length - 1 && <div style={{ flex: 1, height: 2, background: i < currentFlowIdx ? "#b8dfc8" : "#e8e6e1", margin: "0 2px", marginBottom: "18px" }} />}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Signers */}
      <SignerSection
        agreementId={a.id}
        signers={a.signers.map(s => ({
          id: s.id, name: s.name, email: s.email, order: s.order,
          contactId: s.contactId, emailedAt: s.emailedAt, signedAt: s.signedAt, token: s.token,
        }))}
        contacts={contacts.map(c => ({ id: c.id, name: c.name, email: c.email, phone: c.phone, company: c.company }))}
        addSignerAction={addSignerWithId}
        removeSignerAction={removeSigner}
        updateSignerEmailAction={updateSignerEmail}
        createSignerContactAction={createSignerContact}
        sendSignerAction={sendSigningLink}
        sendLinksAction={sendLinksWithId}
        baseUrl={baseUrl}
        emailEnabled={!!process.env.RESEND_API_KEY}
        readyToSend={a.status === "draft"}
        sendBlockedReasons={sendBlockedReasons}
      />

      {/* Legacy signing link (for old single-signer agreements) */}
      {signingUrl && a.signers.length === 0 && (
        <div style={{ background: "#ffffff", border: "1px solid #e8e6e1", borderRadius: "14px", padding: "20px 24px", marginBottom: "16px" }}>
          <div style={{ fontSize: "10px", color: "#6b6b66", textTransform: "uppercase", letterSpacing: "1px", fontWeight: 600, marginBottom: "12px" }}>Legacy Signing Link</div>
          {a.signedAt ? (
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span style={{ fontSize: "20px" }}>✅</span>
              <div>
                <div style={{ fontSize: "13px", fontWeight: 600, color: "#3a7a50" }}>Signed by {a.signerName ?? "signer"}</div>
                <div style={{ fontSize: "11px", color: "#6b6b66", marginTop: "2px" }}>
                  {new Date(a.signedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
              <input readOnly value={signingUrl} style={{ flex: 1, padding: "9px 12px", fontSize: "12px", border: "1px solid #d9d6cf", borderRadius: "6px", background: "#f4f2ee", color: "#4a4a4a", fontFamily: "var(--font-body)", outline: "none" }} />
              <CopyButton text={signingUrl} />
            </div>
          )}
        </div>
      )}

      {/* Edit form */}
      <form action={updateWithId} id="agreement-details" style={{ scrollMarginTop: "84px" }}>
        <div style={{ background: "#ffffff", border: "1px solid #e8e6e1", borderRadius: "14px", padding: "28px", display: "flex", flexDirection: "column", gap: "20px", marginBottom: "16px" }}>
          <div>
            <div style={{ fontFamily: "var(--font-display), serif", fontSize: "13px", letterSpacing: "1.5px", color: "#1a1a1a", marginBottom: "8px" }}>EDIT MAPPED AGREEMENT DETAILS</div>
            <div style={{ fontSize: "12px", color: "#6b6b66", lineHeight: 1.5, marginBottom: "14px", paddingBottom: "12px", borderBottom: "1px solid #e8e6e1" }}>
              Saving changes regenerates the agreement PDF so its mapped address, pricing, names, title office, and other details stay current.
            </div>
            <div style={{ display: "grid", gap: "14px" }}>
              <div><label style={lbl}>Property Address *</label><input name="address" required defaultValue={a.address} style={inp} /></div>
              <div><label style={lbl}>Seller(s)</label><input name="sellers" required defaultValue={a.sellers} style={inp} /></div>
              <div className="new-agreement-grid-2">
                <div><label style={lbl}>Agreement Date</label><input name="agreementDate" defaultValue={a.agreementDate ?? ""} style={inp} /></div>
                <div><label style={lbl}>Buyer Name</label><input name="companyBuyer" defaultValue={a.companyBuyer ?? ""} style={inp} /></div>
              </div>
              <div className="new-agreement-grid-2">
                <div><label style={lbl}>Seller 1 Name</label><input name="seller1Name" defaultValue={a.seller1Name ?? ""} style={inp} /></div>
                <div><label style={lbl}>Seller 2 Name</label><input name="seller2Name" defaultValue={a.seller2Name ?? ""} style={inp} /></div>
              </div>
              {(a.type === "cash_offer" || a.type === "flex_equity" || a.type === "aif_novation") && (
                <>
                  <div className="new-agreement-grid-2">
                    <div><label style={lbl}>Purchase Price</label><input name="offerPrice" defaultValue={a.offerPrice ?? ""} style={inp} /></div>
                    <div><label style={lbl}>Earnest Money</label><input name="earnestMoney" defaultValue={a.earnestMoney ?? ""} style={inp} /></div>
                  </div>
                  <div className="new-agreement-grid-2">
                    <div><label style={lbl}>Cash at Closing</label><input name="cashAtClosing" defaultValue={a.cashAtClosing ?? ""} style={inp} /></div>
                    <div><label style={lbl}>Inspection Period</label><input name="inspectionPeriod" defaultValue={a.inspectionPeriod ?? ""} style={inp} /></div>
                  </div>
                  <div className="new-agreement-grid-2">
                    <div><label style={lbl}>Title / Attorney Office</label><input name="titleOffice" defaultValue={a.titleOffice ?? ""} style={inp} /></div>
                    <div><label style={lbl}>Days to Closing</label><input name="daysToClosing" defaultValue={a.daysToClosing ?? ""} style={inp} /></div>
                  </div>
                  <div><label style={lbl}>Closing Date</label><input name="closingDate" defaultValue={a.closingDate ?? ""} style={inp} /></div>
                </>
              )}
              {a.type === "listing" && (
                <>
                  <div className="new-agreement-grid-2">
                    <div><label style={lbl}>List Price</label><input name="listPrice" defaultValue={a.listPrice ?? ""} style={inp} /></div>
                    <div><label style={lbl}>Broker Compensation</label><input name="brokerComp" defaultValue={a.brokerComp ?? ""} style={inp} /></div>
                  </div>
                  <div className="new-agreement-grid-2">
                    <div><label style={lbl}>Listing Start</label><input name="listingStart" defaultValue={a.listingStart ?? ""} style={inp} /></div>
                    <div><label style={lbl}>Listing End</label><input name="listingEnd" defaultValue={a.listingEnd ?? ""} style={inp} /></div>
                  </div>
                  <div className="new-agreement-grid-2">
                    <div><label style={lbl}>Agent Name</label><input name="agentName" defaultValue={a.agentName ?? ""} style={inp} /></div>
                    <div><label style={lbl}>Agent Email</label><input name="agentEmail" defaultValue={a.agentEmail ?? ""} style={inp} /></div>
                  </div>
                  <div className="new-agreement-grid-2">
                    <div><label style={lbl}>Agent Phone</label><input name="agentPhone" defaultValue={a.agentPhone ?? ""} style={inp} /></div>
                    <div><label style={lbl}>Agent License</label><input name="agentLicense" defaultValue={a.agentLicense ?? ""} style={inp} /></div>
                  </div>
                  <div className="new-agreement-grid-2">
                    <div><label style={lbl}>Brokerage Name</label><input name="brokerageName" defaultValue={a.brokerageName ?? ""} style={inp} /></div>
                    <div><label style={lbl}>Agency Relationship</label><input name="agencyRelationship" defaultValue={a.agencyRelationship ?? ""} style={inp} /></div>
                  </div>
                </>
              )}
              <div><label style={lbl}>Notes (internal)</label><textarea name="notes" rows={2} defaultValue={a.notes ?? ""} style={{ ...inp, resize: "vertical" }} /></div>
            </div>
          </div>
          <div style={{ borderTop: "1px solid #e8e6e1", paddingTop: "14px" }}>
            <button type="submit" style={{ padding: "9px 22px", background: "#1a1a1a", color: "#ffffff", border: "none", borderRadius: "6px", fontSize: "12.5px", fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}>
              Save Changes & Refresh PDF
            </button>
          </div>
        </div>
      </form>

      {/* Danger zone */}
      <div style={{ background: "#ffffff", border: "1px solid rgba(192,57,43,0.2)", borderRadius: "14px", padding: "20px 24px" }}>
        <div style={{ fontSize: "11px", color: "#c0392b", textTransform: "uppercase", letterSpacing: "1px", fontWeight: 600, marginBottom: "12px" }}>Danger Zone</div>
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          {a.status !== "void" && (
            <form action={updateStatusWithId}>
              <input type="hidden" name="status" value="void" />
              <button type="submit" style={{ padding: "8px 16px", background: "rgba(192,57,43,0.08)", color: "#c0392b", border: "1px solid rgba(192,57,43,0.25)", borderRadius: "6px", fontSize: "12px", cursor: "pointer", fontFamily: "inherit" }}>
                Void Agreement
              </button>
            </form>
          )}
          <DeleteAgreementForm action={deleteWithId} />
        </div>
      </div>
    </div>
  );
}
