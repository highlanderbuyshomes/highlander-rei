// One agreement, in THC's E-Sign look (cards, Lucide icons, status chips, numbered steps). Presentational:
// page.tsx loads the agreement and binds the server actions; behaviour lives in actions.ts as before.
import Link from "next/link";
import { Ban, Check, ChevronLeft, CircleCheck, CloudUpload, Download, FileText, Pencil, Settings2, TriangleAlert } from "lucide-react";
import { esignStatus } from "@/lib/esign-status";
import CopyButton from "../CopyButton";
import { Area, Chip, Field, TYPE_LABELS, card, docLook, primaryBtn, secondaryBtn, shortDate, dangerBtn } from "../_ui/look";
import SignerSection from "./SignerSection";
import DeleteAgreementForm from "./DeleteAgreementForm";

type Signer = { id: string; name: string; email: string; order: number; contactId: string | null; emailedAt: Date | null; signedAt: Date | null; token: string };
type Contact = { id: string; name: string; email: string; phone: string | null; company: string | null };

export type DetailAgreement = {
  id: string;
  type: string;
  status: string;
  address: string;
  sellers: string;
  createdAt: Date;
  pdfUrl: string | null;
  completedPdfUrl: string | null;
  signerName: string | null;
  signerToken: string | null;
  signedAt: Date | null;
  agreementDate: string | null;
  companyBuyer: string | null;
  seller1Name: string | null;
  seller2Name: string | null;
  offerPrice: string | null;
  earnestMoney: string | null;
  cashAtClosing: string | null;
  inspectionPeriod: string | null;
  titleOffice: string | null;
  daysToClosing: string | null;
  closingDate: string | null;
  listPrice: string | null;
  brokerComp: string | null;
  listingStart: string | null;
  listingEnd: string | null;
  agentName: string | null;
  agentEmail: string | null;
  agentPhone: string | null;
  agentLicense: string | null;
  brokerageName: string | null;
  agencyRelationship: string | null;
  notes: string | null;
  signers: Signer[];
};

export type DetailActions = {
  updateStatus: (formData: FormData) => Promise<void>;
  remove: () => Promise<void>;
  update: (formData: FormData) => Promise<void>;
  addSigner: (formData: FormData) => Promise<void>;
  removeSigner: (id: string) => Promise<void>;
  updateSignerEmail: (id: string, formData: FormData) => Promise<{ ok: boolean; error?: string }>;
  createSignerContact: (id: string) => Promise<{ ok: boolean; error?: string }>;
  sendSigner: (id: string) => Promise<{ ok: boolean; error?: string; sent?: number }>;
  sendLinks: () => Promise<{ ok: boolean; error?: string; sent?: number }>;
};

const STATUS_FLOW = [
  { key: "draft", label: "Draft" },
  { key: "sent", label: "Sent" },
  { key: "completed", label: "Completed" },
] as const;

const grid2 = "grid grid-cols-1 gap-3 sm:grid-cols-2";

type Key = keyof DetailAgreement;
/** Each template data field (lib/agreement-fields.ts) and the agreement column it fills. */
const DATA_INPUTS: Record<string, { name: string; label: string }> = {
  "data:agreementDate": { name: "agreementDate", label: "Agreement date" },
  "data:seller1Name": { name: "seller1Name", label: "Seller 1 name" },
  "data:seller2Name": { name: "seller2Name", label: "Seller 2 name" },
  "data:buyerName": { name: "companyBuyer", label: "Buyer name" },
  "data:purchasePrice": { name: "offerPrice", label: "Purchase price" },
  "data:earnestMoney": { name: "earnestMoney", label: "Earnest money" },
  "data:cashAtClosing": { name: "cashAtClosing", label: "Cash at closing" },
  "data:inspectionPeriod": { name: "inspectionPeriod", label: "Inspection period" },
  "data:titleOffice": { name: "titleOffice", label: "Title / attorney office" },
  "data:daysToClosing": { name: "daysToClosing", label: "Days to closing" },
  "data:closingDate": { name: "closingDate", label: "Closing date" },
  "data:listPrice": { name: "listPrice", label: "List price" },
  "data:listingStart": { name: "listingStart", label: "Listing start" },
  "data:listingEnd": { name: "listingEnd", label: "Listing end" },
  "data:agentName": { name: "agentName", label: "Agent name" },
  "data:agentEmail": { name: "agentEmail", label: "Agent email" },
  "data:agentPhone": { name: "agentPhone", label: "Agent phone" },
  "data:agentLicense": { name: "agentLicense", label: "Agent license" },
  "data:brokerageName": { name: "brokerageName", label: "Brokerage name" },
  "data:agencyRelationship": { name: "agencyRelationship", label: "Agency relationship" },
  "data:brokerComp": { name: "brokerComp", label: "Broker compensation" },
};

export function AgreementDetailView({
  a,
  contacts,
  actions,
  baseUrl,
  signingUrl,
  emailEnabled,
  sendBlockedReasons,
  dataFields,
}: {
  a: DetailAgreement;
  contacts: Contact[];
  actions: DetailActions;
  baseUrl: string;
  signingUrl: string | null;
  emailEnabled: boolean;
  sendBlockedReasons: string[];
  /** The template's data fields (data:*), in page order: the only details this agreement's PDF shows. */
  dataFields: string[];
}) {
  const state = esignStatus(a);
  const look = docLook(a.status);
  const currentFlowIdx = a.status === "signed" ? 2 : STATUS_FLOW.findIndex((s) => s.key === a.status);
  const canComplete = a.signers.length > 0 ? a.signers.every((signer) => !!signer.signedAt) : !!a.signedAt;
  const tile = state === "signed" ? "bg-teal-50 text-teal-600" : state === "cancelled" ? "bg-canvas text-muted" : "bg-navy/[0.06] text-navy";
  // MLS offers are AAR packets built from the offer itself: they're edited in Generate Offer, not here.
  const offer = a.type === "mls_offer";
  const nobodySigned = !a.signedAt && a.signers.every((s) => !s.signedAt);
  const editOfferHref = `/admin/agreements/generate?edit=${a.id}`;
  const inputs = dataFields.filter((k) => k !== "data:propertyAddress").map((k) => DATA_INPUTS[k]).filter(Boolean);

  return (
    <div className="min-h-[calc(100vh-56px)] bg-canvas">
      <div className="w-full min-w-0 max-w-4xl space-y-4 px-4 py-6 sm:px-6 lg:px-8">
        <Link href="/admin/agreements/history" className="inline-flex items-center gap-1 text-sm text-muted transition hover:text-navy">
          <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          Offer History
        </Link>

        {/* Header */}
        <header className={`${card} flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5`}>
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tile}`}>
              <FileText className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-semibold tracking-tight text-ink">{offer ? "MLS Offer" : TYPE_LABELS[a.type] ?? a.type}</h1>
                <Chip look={look} />
              </div>
              <div className="truncate text-sm text-ink/80">{a.address}</div>
              <div className="text-xs text-muted">Created {shortDate(a.createdAt)}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {offer
              ? nobodySigned && a.status !== "void" && (
                  <Link href={editOfferHref} className={`${secondaryBtn} h-9`}>
                    <Pencil className="h-4 w-4" strokeWidth={1.75} />
                    Edit offer
                  </Link>
                )
              : a.status === "draft" && (
                  <a href="#agreement-details" className={`${secondaryBtn} h-9`}>
                    <Pencil className="h-4 w-4" strokeWidth={1.75} />
                    Edit draft details
                  </a>
                )}
            {a.completedPdfUrl && (
              <a href={a.completedPdfUrl} target="_blank" rel="noopener noreferrer" className={`${primaryBtn} h-9`}>
                <Download className="h-4 w-4" strokeWidth={1.75} />
                Executed agreement
              </a>
            )}
            {a.pdfUrl && (
              <a href={a.pdfUrl} target="_blank" rel="noopener noreferrer" className={`${secondaryBtn} h-9`}>
                <FileText className="h-4 w-4" strokeWidth={1.75} />
                View PDF
              </a>
            )}
          </div>
        </header>

        {/* The document: the offer packet for an MLS offer, else the mapped template PDF. */}
        {offer ? (
          <section className={`${card} flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5`}>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-ink">Offer packet</div>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">
                {nobodySigned
                  ? "Built from the offer's terms on the AAR forms. To change price, dates, title, buyer, addenda or forms, edit the offer."
                  : "Someone has signed, so the offer's terms are locked."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href={`/admin/offers/${a.id}/offer-pdf`} target="_blank" rel="noopener noreferrer" className={`${primaryBtn} h-9`}>
                Open offer PDF
              </a>
              {nobodySigned && a.status !== "void" && (
                <Link href={editOfferHref} className={`${secondaryBtn} h-9`}>
                  <Pencil className="h-4 w-4" strokeWidth={1.75} />
                  Edit offer
                </Link>
              )}
            </div>
          </section>
        ) : a.pdfUrl ? (
          <section className={`${card} flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5`}>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-ink">Mapped template document</div>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">
                Edit the draft details below to rebuild this PDF with the latest mapped values. Field positions are managed from Templates.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href={a.pdfUrl} target="_blank" rel="noopener noreferrer" className={`${primaryBtn} h-9`}>
                Open exact PDF
              </a>
              <Link href={`/admin/agreements/templates/${a.type}`} className={`${secondaryBtn} h-9`}>
                <Settings2 className="h-4 w-4" strokeWidth={1.75} />
                Edit template mappings
              </Link>
            </div>
          </section>
        ) : (
          <section className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-line bg-white px-6 py-9 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-canvas text-muted">
              <CloudUpload className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <div className="text-sm font-semibold text-ink">No fixed template PDF attached</div>
            <p className="max-w-sm text-xs text-muted">Upload and map this agreement type under Templates, then create a new agreement from it.</p>
            <Link href={`/admin/agreements/templates/${a.type}`} className={`${primaryBtn} mt-2 h-9`}>
              Open template mapping
            </Link>
          </section>
        )}

        {/* Status progression */}
        {a.status !== "void" ? (
          <section className={`${card} p-4 sm:p-5`}>
            <div className="mb-3 text-xs font-medium text-muted">Status</div>
            <ol className="flex items-start">
              {STATUS_FLOW.map((s, i) => {
                const done = i <= currentFlowIdx;
                const current = i === currentFlowIdx;
                const locked = s.key === "completed" && !canComplete;
                return (
                  <li key={s.key} className={`flex items-start ${i < STATUS_FLOW.length - 1 ? "flex-1" : ""}`}>
                    <form action={actions.updateStatus}>
                      <input type="hidden" name="status" value={s.key} />
                      <button
                        type="submit"
                        disabled={locked}
                        title={locked ? "All signers must sign before completion" : undefined}
                        className={`flex flex-col items-center gap-1.5 px-1 ${locked ? "cursor-default opacity-55" : current ? "cursor-default" : "cursor-pointer"}`}
                      >
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full border-2 transition ${
                            current ? "border-navy bg-navy/[0.08]" : done ? "border-teal-300 bg-teal-50" : "border-line bg-canvas"
                          }`}
                        >
                          {current ? <span className="h-2 w-2 rounded-full bg-navy" /> : done ? <Check className="h-3.5 w-3.5 text-teal-600" strokeWidth={2.5} /> : null}
                        </span>
                        <span className={`text-xs ${current ? "font-semibold text-navy" : done ? "text-teal-700" : "text-muted"}`}>{s.label}</span>
                      </button>
                    </form>
                    {i < STATUS_FLOW.length - 1 && <span className={`mx-1 mt-3.5 h-0.5 flex-1 rounded-full ${i < currentFlowIdx ? "bg-teal-300" : "bg-line"}`} />}
                  </li>
                );
              })}
            </ol>
          </section>
        ) : (
          <section className={`${card} flex items-center gap-3 p-4 text-sm text-muted sm:p-5`}>
            <Ban className="h-4 w-4 shrink-0" strokeWidth={1.75} />
            This agreement was voided. Signing links no longer work.
          </section>
        )}

        {/* Signers */}
        <SignerSection
          agreementId={a.id}
          signers={a.signers.map((s) => ({
            id: s.id, name: s.name, email: s.email, order: s.order,
            contactId: s.contactId, emailedAt: s.emailedAt, signedAt: s.signedAt, token: s.token,
          }))}
          contacts={contacts}
          addSignerAction={actions.addSigner}
          removeSignerAction={actions.removeSigner}
          updateSignerEmailAction={actions.updateSignerEmail}
          createSignerContactAction={actions.createSignerContact}
          sendSignerAction={actions.sendSigner}
          sendLinksAction={actions.sendLinks}
          baseUrl={baseUrl}
          emailEnabled={emailEnabled}
          readyToSend={a.status === "draft"}
          sendBlockedReasons={sendBlockedReasons}
        />

        {/* Legacy signing link (for old single-signer agreements) */}
        {signingUrl && a.signers.length === 0 && (
          <section className={`${card} p-4 sm:p-5`}>
            <div className="mb-3 text-xs font-medium text-muted">Legacy signing link</div>
            {a.signedAt ? (
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-teal-50 text-teal-600">
                  <CircleCheck className="h-4 w-4" strokeWidth={2} />
                </span>
                <div>
                  <div className="text-sm font-semibold text-teal-700">Signed by {a.signerName ?? "signer"}</div>
                  <div className="text-xs text-muted">
                    {new Date(a.signedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex min-w-0 items-center gap-2">
                <input readOnly value={signingUrl} className="h-9 min-w-0 flex-1 rounded-lg bg-canvas px-3 text-xs text-ink/80 outline-none" />
                <CopyButton text={signingUrl} />
              </div>
            )}
          </section>
        )}

        {/* Edit form: only the details this agreement's template puts on the PDF. */}
        {!offer && (
        <form action={actions.update} id="agreement-details" className={`${card} scroll-mt-20 space-y-4 p-4 sm:p-6`}>
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-ink">Agreement details</h2>
            <p className="text-xs leading-relaxed text-muted">
              {inputs.length
                ? "These are the details this agreement's template fills in on the PDF. Saving rebuilds the PDF with them."
                : "This agreement's template doesn't fill in any details on the PDF. Map fields to it under Templates."}
            </p>
          </div>
          <Field label="Property address *" name="address" required defaultValue={a.address} />
          {inputs.length > 0 && (
            <div className={grid2}>
              {inputs.map((f) => (
                <Field key={f.name} label={f.label} name={f.name} defaultValue={(a[f.name as Key] as string | null) ?? ""} />
              ))}
            </div>
          )}
          <Area label="Notes (internal)" name="notes" rows={2} defaultValue={a.notes ?? ""} />
          <div className="border-t border-line/60 pt-4">
            <button type="submit" className={primaryBtn}>
              Save changes &amp; refresh PDF
            </button>
          </div>
        </form>
        )}

        {/* Danger zone */}
        <section className="rounded-xl border border-red-200/70 bg-white p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2 text-xs font-medium text-red-600">
            <TriangleAlert className="h-3.5 w-3.5" strokeWidth={2} />
            Danger zone
          </div>
          <div className="flex flex-wrap gap-2">
            {a.status !== "void" && (
              <form action={actions.updateStatus}>
                <input type="hidden" name="status" value="void" />
                <button type="submit" className={dangerBtn}>
                  <Ban className="h-4 w-4" strokeWidth={1.75} />
                  Void agreement
                </button>
              </form>
            )}
            <DeleteAgreementForm action={actions.remove} />
          </div>
        </section>
      </div>
    </div>
  );
}

