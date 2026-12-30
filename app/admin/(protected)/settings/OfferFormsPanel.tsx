// Settings → Offer forms: the agent/brokerage on every offer, Highlander's buyer entity, and the four blank
// Arizona REALTORS® forms the offer writer fills.
import { AAR_FORMS, AAR_FORM_ORDER } from "@/lib/offers/aar-forms";
import type { StoredForms } from "@/lib/offers/aar-store";
import type { OfferAgent, TitlePreset } from "@/lib/offers/aar-values";
import { deleteTitlePreset, saveOfferAgent, saveTitlePreset, uploadOfferForm } from "./offer-actions";
import { btnPrimary, btnSecondary, card as baseCard, cardTitle, errBox, field, fieldLabel, okBox, pill } from "../_ui/look";

const card = `${baseCard} p-5 sm:p-6`;

const OK: Record<string, string> = {
  "offer-agent": "Offer details saved.",
  "offer-form": "Form uploaded.",
  "offer-title": "Title company saved.",
  "offer-title-removed": "Title company removed.",
  "offer-form-pages": "Form uploaded, but its page count isn't the revision Highlander was set up for. Check a test offer before sending one.",
};
const ERR: Record<string, string> = {
  "offer-save": "Couldn't save. Try again.",
  "offer-title": "Give the title company a name.",
  "offer-form": "Pick which form you're uploading.",
  "offer-nofile": "Choose a PDF first.",
  "offer-notpdf": "That file isn't a PDF Highlander can open.",
  "offer-big": "PDFs must be 15 MB or smaller.",
  "offer-locked": "That PDF is locked against changes (print only), so Highlander can't type on it. Download a copy from your forms library that allows filling.",
  "offer-scan": "That PDF is a picture of the form (a scan or image copy), so filled offers would print soft and faded. Upload the original PDF instead.",
  "offer-storage": "File storage isn't set up (BLOB_READ_WRITE_TOKEN), or the upload failed.",
};

function Input({ name, label, value, placeholder, type = "text", className = "" }: { name: keyof OfferAgent; label: string; value: string | number; placeholder?: string; type?: string; className?: string }) {
  return (
    <label className={className}>
      <span className={fieldLabel}>{label}</span>
      <input name={name} type={type} defaultValue={value} placeholder={placeholder} className={field} />
    </label>
  );
}

export default function OfferFormsPanel({ agent: a, forms, titles, ok, err }: { agent: OfferAgent; forms: StoredForms; titles: TitlePreset[]; ok?: string; err?: string }) {
  return (
    <div className="flex flex-col gap-4">
      {ok && OK[ok] && <div className={okBox}>{OK[ok]}</div>}
      {err && ERR[err] && <div className={errBox}>{ERR[err]}</div>}

      <form action={saveOfferAgent} className={`${card} flex flex-col gap-5`}>
        <div>
          <h2 className={cardTitle}>Agent and brokerage</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">Goes in the buyer&apos;s broker section of every offer. Your name is also your typed signature and initials on offers Highlander REI LLC signs.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input name="agentName" label="Your name" value={a.agentName} />
          <Input name="agentMls" label="Agent MLS code" value={a.agentMls} />
          <Input name="agentLicense" label="Agent license #" value={a.agentLicense} />
          <Input name="agentPhone" label="Phone" value={a.agentPhone} />
          <Input name="agentEmail" label="Email" value={a.agentEmail} type="email" className="sm:col-span-2" />
          <Input name="firmName" label="Brokerage" value={a.firmName} />
          <Input name="firmMls" label="Firm MLS code" value={a.firmMls} />
          <Input name="firmLicense" label="Firm license #" value={a.firmLicense} />
          <Input name="firmStreet" label="Firm street" value={a.firmStreet} />
          <Input name="firmCity" label="City" value={a.firmCity} />
          <div className="grid grid-cols-2 gap-3">
            <Input name="firmState" label="State" value={a.firmState} />
            <Input name="firmZip" label="ZIP" value={a.firmZip} />
          </div>
        </div>

        <div className="border-t border-line pt-5">
          <h2 className={cardTitle}>Default buyer</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">The buyer on new offers, signed by you (the agent name above).</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input name="companyName" label="Buyer entity" value={a.companyName} className="sm:col-span-3" />
          <Input name="companyStreet" label="Street" value={a.companyStreet} />
          <Input name="companyCity" label="City" value={a.companyCity} />
          <div className="grid grid-cols-2 gap-3">
            <Input name="companyState" label="State" value={a.companyState} />
            <Input name="companyZip" label="ZIP" value={a.companyZip} />
          </div>
        </div>

        <div className="border-t border-line pt-5">
          <h2 className={cardTitle}>Second buyer</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">Pick it on Submit an Offer. Its signer signs through E-Sign; Highlander never types their signature.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input name="company2Name" label="Buyer entity" value={a.company2Name} className="sm:col-span-2" />
          <Input name="company2Signer" label="Signed by" value={a.company2Signer} />
          <Input name="company2Street" label="Street" value={a.company2Street} />
          <Input name="company2City" label="City" value={a.company2City} />
          <div className="grid grid-cols-2 gap-3">
            <Input name="company2State" label="State" value={a.company2State} />
            <Input name="company2Zip" label="ZIP" value={a.company2Zip} />
          </div>
        </div>

        <div className="border-t border-line pt-5">
          <h2 className={cardTitle}>Buyer-Broker agreement</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">Filled in when a Buyer-Broker agreement goes with an offer.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input name="geoArea" label="Area" value={a.geoArea} />
          <Input name="buyerBrokerComp" label="Your compensation" value={a.buyerBrokerComp} placeholder="2.5% or $7,500" />
          <Input name="buyerBrokerDays" label="Term (days)" value={a.buyerBrokerDays} type="number" />
        </div>

        <div>
          <button type="submit" className={`${btnPrimary} h-9 px-4`}>Save</button>
        </div>
      </form>

      <div className={card}>
        <h2 className={cardTitle}>Title companies</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">Saved companies to pick on Submit an Offer. They fill section 3a: company, office address, email and phone.</p>
        {titles.length > 0 && (
          <ul className="mt-4 divide-y divide-line">
            {titles.map((t) => (
              <li key={t.id} className="flex items-start justify-between gap-3 py-3">
                <div className="min-w-0 text-sm">
                  <div className="font-medium text-ink">{t.name}{t.officer && <span className="font-normal text-muted"> · {t.officer}</span>}</div>
                  <div className="mt-0.5 text-xs text-muted">{[t.street, t.city, [t.state, t.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ") || "No address"}{(t.email || t.phone) && ` · ${[t.email, t.phone].filter(Boolean).join(" · ")}`}</div>
                </div>
                <form action={deleteTitlePreset}>
                  <input type="hidden" name="id" value={t.id} />
                  <button type="submit" className={`${btnSecondary} h-8 px-3`}>Remove</button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={saveTitlePreset} className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-3">
          {([["name", "Title company", "sm:col-span-2"], ["officer", "Escrow officer", ""], ["street", "Street", ""], ["city", "City", ""], ["state", "State", ""], ["zip", "ZIP", ""], ["email", "Email", ""], ["phone", "Phone", ""]] as const).map(([name, label, cls]) => (
            <label key={name} className={cls}>
              <span className={fieldLabel}>{label}</span>
              <input name={name} defaultValue={name === "state" ? "AZ" : ""} required={name === "name"} className={field} />
            </label>
          ))}
          <div className="flex items-end"><button type="submit" className={`${btnPrimary} h-9 px-4`}>Save title company</button></div>
        </form>
      </div>

      <div className={card}>
        <h2 className={cardTitle}>Blank forms</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Upload each blank form once, from your Arizona REALTORS® forms library. Highlander types the answers on top and never changes the form&apos;s wording. Files are kept in Highlander&apos;s storage, not in its code.
        </p>
        <ul className="mt-4 divide-y divide-line">
          {AAR_FORM_ORDER.map((key) => {
            const f = AAR_FORMS[key];
            const s = forms[key];
            return (
              <li key={key} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-ink">{f.name}</span>
                    <span className={pill(s ? "green" : "amber")}>{s ? "Uploaded" : "Not uploaded"}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">
                    Rev. {f.revision} · {f.pageCount} {f.pageCount === 1 ? "page" : "pages"}
                    {s && <> · {s.fileName}, {new Date(s.uploadedAt).toLocaleDateString("en-US", { timeZone: "America/Phoenix" })}{s.pages !== f.pageCount && <span className="text-amber-700"> · {s.pages} pages: a different revision?</span>}</>}
                  </p>
                </div>
                <form action={uploadOfferForm} className="flex shrink-0 items-center gap-2">
                  <input type="hidden" name="form" value={key} />
                  <input type="file" name="file" accept="application/pdf" required aria-label={`${f.name} PDF`} className="max-w-[220px] text-xs text-muted file:mr-2 file:rounded-md file:border-0 file:bg-ink/[0.06] file:px-2.5 file:py-1.5 file:text-xs file:font-medium file:text-ink" />
                  <button type="submit" className={`${btnSecondary} h-8 px-3`}>{s ? "Replace" : "Upload"}</button>
                </form>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
