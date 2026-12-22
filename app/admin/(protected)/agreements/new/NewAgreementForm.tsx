"use client";

// Restyled after THC's E-Sign send form (numbered steps, Dropdown, Lucide icons). Fields, names and the
// createAgreement call are unchanged.
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronLeft, CircleAlert, FileText, Info, LoaderCircle, Plus, X } from "lucide-react";
import { createAgreement } from "../actions";
import { Dropdown } from "../_ui/dropdown";
import { Area, Field, Step, card, label, primaryBtn, secondaryBtn } from "../_ui/look";

const TYPE_OPTIONS = [
  { value: "cash_offer", label: "Cash Offer" },
  { value: "flex_equity", label: "Flex Equity Program" },
  { value: "aif_novation", label: "AIF / Novation Agreement" },
  { value: "listing", label: "Listing Agreement" },
];

const AGENCY_OPTIONS = [
  { value: "", label: "Select…" },
  { value: "Seller's Agent", label: "Seller's Agent" },
  { value: "Transaction Broker", label: "Transaction Broker" },
  { value: "Dual Agent", label: "Dual Agent" },
];

const grid2 = "grid grid-cols-1 gap-3 sm:grid-cols-2";

export default function NewAgreementForm({ defaultType }: { defaultType: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [pendingIntent, setPendingIntent] = useState<"draft" | "review" | null>(null);
  const [type, setType] = useState(TYPE_OPTIONS.some((o) => o.value === defaultType) ? defaultType : "");
  const [agency, setAgency] = useState("");
  const [hasSeller2, setHasSeller2] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const isFlexEquity  = type === "flex_equity";
  const isCashOffer   = type === "cash_offer";
  const isListing     = type === "listing";
  const isAifNovation = type === "aif_novation";
  const hasTerms = isFlexEquity || isCashOffer || isAifNovation || isListing;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // The type picker is a custom dropdown (hidden input), so the browser can't enforce `required` on it.
    if (!type) {
      setSubmitError("Choose an agreement type.");
      return;
    }
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const intent = submitter?.value === "review" ? "review" : "draft";
    setPending(true);
    setPendingIntent(intent);
    setSubmitError("");
    try {
      const formData = new FormData(e.currentTarget);
      formData.set("intent", intent);
      const result = await createAgreement(formData);
      if (!result.ok) {
        setSubmitError(result.error);
        return;
      }
      router.push(result.redirectTo);
      router.refresh();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : "Agreement could not be created. Please try again.");
    } finally {
      setPending(false);
      setPendingIntent(null);
    }
  }

  let n = 0;
  return (
    <div className="min-h-[calc(100vh-56px)] bg-canvas">
      <div className="mx-auto w-full min-w-0 max-w-[720px] px-4 py-6 sm:px-6">
        <Link href="/admin/agreements" className="inline-flex items-center gap-1 text-sm text-muted transition hover:text-navy">
          <ChevronLeft className="h-4 w-4" strokeWidth={1.75} />
          E-Sign
        </Link>
        <h1 className="mt-2 mb-5 text-xl font-semibold tracking-tight text-ink">New agreement</h1>

        <form onSubmit={handleSubmit} className={`${card} min-w-0 space-y-6 p-4 sm:p-6`}>
          {/* ── Agreement ── */}
          <div className="space-y-3">
            <Step n={++n} title="Agreement" />
            <div className="block min-w-0">
              <span className={label}>Agreement type *</span>
              <div className="mt-1">
                <Dropdown
                  name="type"
                  label="Agreement type"
                  placeholder="Select type…"
                  value={type}
                  onChange={(v) => { setType(v); setHasSeller2(false); setSubmitError(""); }}
                  icon={<FileText className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.75} />}
                  options={TYPE_OPTIONS}
                />
              </div>
            </div>
            <Field label="Property address *" name="address" required placeholder="1234 W Camelback Rd, Phoenix, AZ 85013" />
            <Field
              label="Agreement date"
              hint="blank uses today"
              name="agreementDate"
              placeholder={new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
            />
          </div>

          {/* ── Sellers (all types) ── */}
          {type && (
            <div className="space-y-3 border-t border-line/60 pt-5">
              <Step n={++n} title="Sellers" />
              <div className={grid2}>
                <Field label="Seller 1 full name *" name="seller1Name" required placeholder="John Smith" />
                <Field label="Seller 1 email *" name="seller1Email" type="email" required placeholder="john@example.com" />
              </div>
              {hasSeller2 ? (
                <div className="relative rounded-xl bg-canvas/60 p-3">
                  <button
                    type="button"
                    onClick={() => setHasSeller2(false)}
                    className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
                  >
                    <X className="h-3 w-3" strokeWidth={2} />
                    Remove
                  </button>
                  <div className={grid2}>
                    <Field label="Seller 2 full name" name="seller2Name" placeholder="Jane Smith" />
                    <Field label="Seller 2 email" name="seller2Email" type="email" placeholder="jane@example.com" />
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setHasSeller2(true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-dashed border-line px-3 text-sm font-medium text-muted transition hover:border-navy/40 hover:text-navy"
                >
                  <Plus className="h-4 w-4" strokeWidth={2} />
                  Add seller 2
                </button>
              )}
            </div>
          )}

          {/* ── AIF / Novation note ── */}
          {isAifNovation && (
            <div className="flex gap-2.5 rounded-xl bg-sky-50 px-3.5 py-3 text-sm text-sky-800">
              <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              Uses the uploaded AIF / Novation Agreement template. Signers will receive the template PDF with e-sign fields.
            </div>
          )}

          {/* ── Terms ── */}
          {hasTerms && (
            <div className="space-y-3 border-t border-line/60 pt-5">
              <Step n={++n} title={isListing ? "Listing terms" : "Deal terms"} />
              {(isFlexEquity || isCashOffer || isAifNovation) && (
                <>
                  <div className={grid2}>
                    <Field label="Purchase price *" name="offerPrice" required placeholder="$150,000" />
                    <Field label="Earnest money deposit *" name="earnestMoney" required placeholder="$1,000" />
                  </div>
                  <div className={grid2}>
                    <Field label="Cash at closing *" name="cashAtClosing" required placeholder="$149,000" />
                    <Field label={`Inspection period${isAifNovation ? " *" : ""}`} name="inspectionPeriod" required={isAifNovation} placeholder="10 Business Days" />
                  </div>
                  <div className={grid2}>
                    <Field label={`Title / attorney office${isAifNovation ? " *" : ""}`} name="titleOffice" required={isAifNovation} placeholder="Magnus AZ Title Agency" />
                    <Field label={`Days to closing${isAifNovation ? " *" : ""}`} name="daysToClosing" required={isAifNovation} placeholder="30" />
                  </div>
                </>
              )}
              {isListing && (
                <>
                  <div className={grid2}>
                    <Field label="Listing price *" name="listPrice" required placeholder="$250,000" />
                    <Field label="Broker compensation" name="brokerComp" placeholder="3%" />
                  </div>
                  <div className={grid2}>
                    <Field label="Listing start date *" name="listingStart" required placeholder="January 1, 2026" />
                    <Field label="Listing end date *" name="listingEnd" required placeholder="June 30, 2026" />
                  </div>
                  <div className={grid2}>
                    <Field label="Agent name" name="agentName" placeholder="Chase Christianson" />
                    <Field label="Brokerage name" name="brokerageName" placeholder="Highlander REI LLC" />
                  </div>
                  <div className={grid2}>
                    <Field label="Agent email" name="agentEmail" type="email" placeholder="agent@example.com" />
                    <Field label="Agent phone" name="agentPhone" placeholder="(602) 555-0100" />
                  </div>
                  <div className={grid2}>
                    <Field label="Agent license" name="agentLicense" placeholder="License number" />
                    <div className="block min-w-0">
                      <span className={label}>Agency relationship</span>
                      <div className="mt-1">
                        <Dropdown name="agencyRelationship" label="Agency relationship" value={agency} onChange={setAgency} options={AGENCY_OPTIONS} />
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ── Buyer signer (all types) ── */}
          {type && (
            <div className="space-y-3 border-t border-line/60 pt-5">
              <Step n={++n} title="Buyer signer" />
              <p className="text-xs leading-relaxed text-muted">
                Required for every agreement. Shared or test inboxes are allowed; each signer role receives its own signing link.
              </p>
              <div className={grid2}>
                <Field label="Buyer full name *" name="buyerSignerName" required placeholder="Full legal name or company representative" />
                <Field label="Buyer email *" name="buyerSignerEmail" type="email" required placeholder="buyer@example.com" />
              </div>
            </div>
          )}

          {/* ── Notes ── */}
          <div className="space-y-3 border-t border-line/60 pt-5">
            <Step n={++n} title="Notes" />
            <Area label="Internal notes" name="notes" rows={2} placeholder="Any notes…" />
          </div>

          {submitError && (
            <div role="alert" className="flex gap-2.5 rounded-xl bg-red-50 px-3.5 py-3 text-sm text-red-700">
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
              <div className="min-w-0">
                <div>{submitError}</div>
                {submitError.includes("template is not ready") && (
                  <Link href={`/admin/agreements/templates/${type}`} className="mt-1.5 inline-block font-semibold text-red-800 underline-offset-2 hover:underline">
                    Map template signing fields
                  </Link>
                )}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2 border-t border-line/60 pt-5 sm:flex-row">
            <button type="submit" name="intent" value="review" disabled={pending} className={`${primaryBtn} sm:flex-[2]`}>
              {pendingIntent === "review" ? <LoaderCircle className="h-4 w-4 animate-spin" strokeWidth={2} /> : null}
              {pendingIntent === "review" ? "Generating…" : "Review & send"}
              {pendingIntent !== "review" && <ArrowRight className="h-4 w-4" strokeWidth={2} />}
            </button>
            <button type="submit" name="intent" value="draft" disabled={pending} className={`${secondaryBtn} sm:flex-1`}>
              {pendingIntent === "draft" ? "Saving…" : "Save draft"}
            </button>
            <Link href="/admin/agreements" className={`${secondaryBtn} border-transparent text-muted`}>
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
