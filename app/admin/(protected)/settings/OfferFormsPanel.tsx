// Settings → Offer forms: the agent/brokerage on every offer, Highlander's buyer entity, and the four blank
// Arizona REALTORS® forms the offer writer fills.
import { AAR_FORMS, AAR_FORM_ORDER } from "@/lib/offers/aar-forms";
import type { StoredForms } from "@/lib/offers/aar-store";
import type { OfferAgent, TitlePreset } from "@/lib/offers/aar-values";
import { deleteTitlePreset, saveOfferAgent, saveTitlePreset, uploadOfferForm } from "./offer-actions";
import { btnPrimary, card as baseCard, errBox, field, fieldLabel, okBox } from "../_ui/look";
import { CardHead, Icon, rowBtn } from "./SettingsIcon";
import UploadPdf from "./UploadPdf";

const section = "border-t border-line pt-5 text-[11px] font-semibold uppercase tracking-wider text-muted";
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
        <CardHead icon="briefcase" title="Agent and brokerage" />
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

        <h3 className={section}>Default buyer</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input name="companyName" label="Buyer entity" value={a.companyName} className="sm:col-span-3" />
          <Input name="companyStreet" label="Street" value={a.companyStreet} />
          <Input name="companyCity" label="City" value={a.companyCity} />
          <div className="grid grid-cols-2 gap-3">
            <Input name="companyState" label="State" value={a.companyState} />
            <Input name="companyZip" label="ZIP" value={a.companyZip} />
          </div>
        </div>

        <h3 className={section}>Second buyer</h3>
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

        <h3 className={section}>Buyer-Broker agreement</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input name="geoArea" label="Area" value={a.geoArea} />
          <Input name="buyerBrokerComp" label="Your compensation" value={a.buyerBrokerComp} placeholder="2.5% or $7,500" />
          <Input name="buyerBrokerDays" label="Term (days)" value={a.buyerBrokerDays} type="number" />
        </div>

        <div className="flex justify-end">
          <button type="submit" className={btnPrimary}>Save</button>
        </div>
      </form>

      <div className={card}>
        <CardHead icon="shield" title="Title companies" />
        {titles.length > 0 && (
          <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
            {titles.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <div className="min-w-0 text-sm">
                  <div className="font-medium text-ink">{t.name}{t.officer && <span className="font-normal text-muted"> · {t.officer}</span>}</div>
                  <div className="mt-0.5 text-xs text-muted">{[t.street, t.city, [t.state, t.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ") || "No address"}{(t.email || t.phone) && ` · ${[t.email, t.phone].filter(Boolean).join(" · ")}`}</div>
                </div>
                <form action={deleteTitlePreset}>
                  <input type="hidden" name="id" value={t.id} />
                  <button type="submit" aria-label={`Remove ${t.name}`} title="Remove" className={`${rowBtn} hover:!bg-red-50 hover:!text-red-600`}><Icon name="trash" /></button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form action={saveTitlePreset} className="mt-4 grid gap-3 sm:grid-cols-3">
          {([["name", "Title company", "sm:col-span-2"], ["officer", "Escrow officer", ""], ["street", "Street", ""], ["city", "City", ""], ["state", "State", ""], ["zip", "ZIP", ""], ["email", "Email", ""], ["phone", "Phone", ""]] as const).map(([name, label, cls]) => (
            <label key={name} className={cls}>
              <span className={fieldLabel}>{label}</span>
              <input name={name} defaultValue={name === "state" ? "AZ" : ""} required={name === "name"} className={field} />
            </label>
          ))}
          <div className="flex items-end justify-end sm:col-span-3"><button type="submit" className={btnPrimary}><Icon name="plus" className="h-4 w-4" />Add</button></div>
        </form>
      </div>

      <div className={card}>
        <CardHead icon="file" title="Blank forms" />
        <ul className="mt-4 divide-y divide-line rounded-lg border border-line">
          {AAR_FORM_ORDER.map((key) => {
            const f = AAR_FORMS[key];
            const s = forms[key];
            return (
              <li key={key} className="flex items-center justify-between gap-3 px-3 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full ${s ? "bg-teal-500/10 text-teal-700" : "bg-amber-500/10 text-amber-700"}`} title={s ? "Uploaded" : "Not uploaded"} aria-label={s ? "Uploaded" : "Not uploaded"} role="img">
                      <Icon name={s ? "check" : "upload"} className="h-3 w-3" />
                    </span>
                    <span className="text-sm font-medium text-ink">{f.name}</span>
                  </div>
                  <p className="mt-0.5 pl-7 text-xs text-muted">
                    Rev. {f.revision} · {f.pageCount} {f.pageCount === 1 ? "page" : "pages"}
                    {s && <> · {s.fileName}, {new Date(s.uploadedAt).toLocaleDateString("en-US", { timeZone: "America/Phoenix" })}{s.pages !== f.pageCount && <span className="text-amber-700"> · {s.pages} pages: a different revision?</span>}</>}
                  </p>
                </div>
                <form action={uploadOfferForm} className="flex shrink-0 items-center gap-2">
                  <input type="hidden" name="form" value={key} />
                  <UploadPdf label={f.name} replace={!!s} />
                </form>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
