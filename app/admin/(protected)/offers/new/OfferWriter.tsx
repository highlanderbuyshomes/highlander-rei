import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { loadMlsOfferPrefill } from "@/lib/offers/load-mls-offer";
import { defaultOfferTerms } from "@/lib/offers/transaction-desk";
import { emailOfferPacket, saveMlsOffer } from "./actions";
import { AAR_FORMS, AAR_FORM_ORDER } from "@/lib/offers/aar-forms";
import { loadAgent, loadForms, loadTitlePresets } from "@/lib/offers/aar-store";
import { loadOffer } from "@/lib/offers/offer-packet";
import { ADDENDA, builtBefore1978, secondBuyer } from "@/lib/offers/aar-values";
import TitleFields from "./TitleFields";
import styles from "../offers.module.css";

const money = (v: number | null) => (v == null ? "—" : v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }));

const MAIL: Record<string, string> = {
  sent: "Emailed to the listing agent, with you copied.",
  nokey: "Email isn't set up (RESEND_API_KEY).",
  noagent: "This offer has no listing agent email. Add it, save again, then email.",
  forms: "Couldn't build the PDF. Check the forms in Settings → Offer forms.",
  missing: "That offer wasn't found.",
  failed: "The email didn't go through. Try again, or download the PDF and send it yourself.",
};

function Field({ label, name, defaultValue, type = "text", required, placeholder, hint, wide }: { label: string; name: string; defaultValue?: string | number | null; type?: string; required?: boolean; placeholder?: string; hint?: string; wide?: boolean }) {
  return <label className={`${styles.offerField} ${wide ? styles.offerWide : ""}`}>
    <span>{label}{required ? " *" : ""}</span>
    <input name={name} type={type} defaultValue={defaultValue ?? ""} required={required} placeholder={placeholder} inputMode={type === "text" && /price|money|cost/i.test(name) ? "decimal" : undefined} />
    {hint && <small>{hint}</small>}
  </label>;
}

export type OfferWriterParams = { mls?: string; q?: string; saved?: string; error?: string; mail?: string; edit?: string };

/** Where Generate Offer lives (E-Sign). Lookups, saves and emails come back here. */
export const GENERATE_PATH = "/admin/agreements/generate";

/** Listings whose street address matches what was typed, for picking one to write an offer on. */
async function findListings(q: string) {
  return prisma.mlsListing.findMany({
    where: { property: { streetAddress: { contains: q, mode: "insensitive" } } },
    take: 12,
    orderBy: { mlsNumber: "desc" },
    select: { mlsNumber: true, mlsStatus: true, listPrice: true, property: { select: { streetAddress: true, city: true, zip: true } } },
  });
}

export default async function OfferWriter({ params }: { params: OfferWriterParams }) {
  await requireAdmin();
  const { saved, error, mail } = params;
  // ?edit=<offer id> reopens a saved offer with every field filled in; saving updates it in place.
  const editing = params.edit ? await loadOffer(params.edit) : null;
  const e = editing?.offer;
  const m = editing?.meta;
  const editNotes = editing ? (await prisma.agreement.findUnique({ where: { id: editing.id }, select: { notes: true } }))?.notes ?? "" : "";
  const typed = (e?.mlsNumber ?? params.q ?? params.mls ?? "").trim();
  // An MLS number loads the listing; anything else searches addresses.
  const mlsNumber = /^\d{5,}$/.test(typed) ? typed : (params.mls?.trim() ?? "");
  const matches = typed && !/^\d{5,}$/.test(typed) ? await findListings(typed) : [];
  const listing = mlsNumber ? await loadMlsOfferPrefill(mlsNumber) : null;
  const d = defaultOfferTerms();
  const [agent, stored, savedOffer, titles] = await Promise.all([loadAgent(), loadForms(), saved ? loadOffer(saved) : null, loadTitlePresets()]);
  const second = secondBuyer(agent);
  const agentReady = Boolean(agent.agentName.trim() && agent.firmName.trim());
  const buyerKind = !m?.buyer ? "company" : m.buyer.name === second.name ? "second" : "other";
  const other = buyerKind === "other" ? m?.buyer : null;
  // The form shows for a synced listing, or for a saved offer even if its listing has since left the sync.
  const L = listing ?? (e ? { mlsNumber: e.mlsNumber, streetAddress: e.streetAddress, city: e.city, county: e.county, zip: e.zip, apn: e.apn, legal: m?.legal ?? "", sellers: e.sellers ?? "", status: null, listPrice: null, arv: null, arvRangePct: null, asIs: null, conservativeArv: null, listAgent: e.listAgent, listOffice: e.listOffice, listAgentPhone: e.listAgentPhone, listAgentEmail: e.listAgentEmail, yearBuilt: m?.yearBuilt ?? null, hoa: m?.hoa ?? null, sewer: m?.sewer ?? "" } : null);

  return (
    <main className={styles.shell}>

      <div className={styles.offerPage}>
        {editing && <div className={styles.offerSaved}><p><strong>Editing offer</strong> · <Link href={`/admin/agreements/${editing.id}`}>Back</Link></p></div>}
        {params.edit && !editing && <div className={styles.offerError}>That offer wasn&apos;t found.</div>}
        {error === "locked" && <div className={styles.offerError}>Someone has already signed this offer, so it can&apos;t be changed.</div>}
        {!editing && <form action={GENERATE_PATH} className={styles.offerLookup}>
          <label className={styles.offerField}><span>Property address or MLS #</span><input name="q" defaultValue={typed} placeholder="123 Main St or 7050463" /></label>
          <button type="submit" className={styles.offerSecondary}>Find listing</button>
        </form>}

        {!editing && typed && !mlsNumber && <div className={styles.offerCard}>
          <h2>{matches.length ? `Listings matching “${typed}”` : `No synced listing matches “${typed}”`}</h2>
          {matches.length > 0 && <ul className={styles.offerMatches}>
            {matches.map((m) => (
              <li key={m.mlsNumber}>
                <Link href={`${GENERATE_PATH}?mls=${encodeURIComponent(m.mlsNumber)}`}>
                  <strong>{m.property.streetAddress.toLowerCase().includes(m.property.city.toLowerCase()) ? m.property.streetAddress : `${m.property.streetAddress}, ${m.property.city} ${m.property.zip}`}</strong>
                  <span>MLS {m.mlsNumber} · {m.mlsStatus ?? "—"} · {money(m.listPrice)}</span>
                </Link>
              </li>
            ))}
          </ul>}
        </div>}

        {savedOffer && <div className={styles.offerSaved}>
          <p><strong>Offer saved</strong> for {savedOffer.offer.streetAddress}: {savedOffer.meta.forms.map((f) => AAR_FORMS[f].name).join(", ")}.</p>
          {savedOffer.meta.forms.some((f) => !stored[f]) && <p>Not uploaded yet, so left out: {savedOffer.meta.forms.filter((f) => !stored[f]).map((f) => AAR_FORMS[f].name).join(", ")}. Add {savedOffer.meta.forms.filter((f) => !stored[f]).length > 1 ? "them" : "it"} in <Link href="/admin/settings?tab=offers">Settings → Offer forms</Link>.</p>}
          <div className={styles.offerActions}>
            <a className={styles.newOffer} href={`/admin/offers/${savedOffer.id}/offer-pdf`} target="_blank" rel="noopener noreferrer">Download offer PDF</a>
            <form action={emailOfferPacket}>
              <input type="hidden" name="id" value={savedOffer.id} />
              <input type="hidden" name="mls" value={mlsNumber} />
              <button type="submit" className={styles.offerSecondary} disabled={!savedOffer.offer.listAgentEmail}>
                {savedOffer.offer.listAgentEmail ? `Email to ${savedOffer.offer.listAgent || savedOffer.offer.listAgentEmail}` : "No listing agent email"}
              </button>
            </form>
          </div>
          {savedOffer.meta.emailedAt && <p>Emailed to {savedOffer.meta.emailedTo} on {new Date(savedOffer.meta.emailedAt).toLocaleString("en-US", { timeZone: "America/Phoenix", dateStyle: "medium", timeStyle: "short" })}.</p>}
          {mail && MAIL[mail] && <p className={mail === "sent" ? undefined : styles.offerMailError}>{MAIL[mail]}</p>}
        </div>}
        {!agentReady && <div className={styles.offerError}>Add your agent and brokerage details in <Link href="/admin/settings?tab=offers">Settings → Offer forms</Link> so they go on the contract.</div>}
        {error === "price" && <div className={styles.offerError}>Enter an offer price.</div>}
        {mlsNumber && !L && <div className={styles.offerError}>MLS {mlsNumber} isn&apos;t in the synced ARMLS data.</div>}

        {L && <form action={saveMlsOffer} className={styles.offerForm}>
          <input type="hidden" name="mlsNumber" value={L.mlsNumber} />
          {editing && <input type="hidden" name="editId" value={editing.id} />}
          <section className={styles.offerCard}>
            <h2>{L.streetAddress}</h2>
            <p className={styles.offerMeta}>MLS {L.mlsNumber} · {L.status ?? "—"} · List {money(L.listPrice)} · ARV {money(L.arv)} · As-is {money(L.asIs)}{L.conservativeArv ? ` · 70–75% ${money(L.conservativeArv * 0.7)}–${money(L.conservativeArv * 0.75)}` : ""}</p>
            <div className={styles.offerGrid}>
              <Field label="Street address" name="streetAddress" defaultValue={e?.streetAddress ?? L.streetAddress} required />
              <Field label="City" name="city" defaultValue={e?.city ?? L.city} required />
              <Field label="County" name="county" defaultValue={e?.county ?? L.county} />
              <Field label="ZIP" name="zip" defaultValue={e?.zip ?? L.zip} required />
              <Field label="Seller(s)" name="sellers" defaultValue={e?.sellers || L.sellers} />
              <Field label="APN" name="apn" defaultValue={e?.apn ?? L.apn} />
              <Field label="Legal description" name="legal" defaultValue={m?.legal ?? L.legal} wide />
            </div>
          </section>

          <section className={styles.offerCard}>
            <h2>Terms</h2>
            <div className={styles.offerGrid}>
              <Field label="Offer price" name="price" defaultValue={e?.price} required />
              <Field label="Earnest money" name="earnestMoney" defaultValue={e?.earnestMoney ?? d.earnestMoney} />
              <Field label="Close of escrow" name="closeOfEscrow" type="date" defaultValue={e?.closeOfEscrow ?? d.closeOfEscrow} required />
              <Field label="Inspection days" name="inspectionDays" type="number" defaultValue={e?.inspectionDays ?? d.inspectionDays} />
              <Field label="Offer expires" name="offerExpiresDate" type="date" defaultValue={e?.offerExpiresDate ?? d.offerExpiresDate} required />
              <Field label="Expires at" name="offerExpiresTime" defaultValue={e?.offerExpiresTime ?? d.offerExpiresTime} />
              <label className={styles.offerField}><span>Possession</span>
                <select name="possession" defaultValue={e?.possession ?? d.possession}><option value="close_of_escrow">Close of escrow</option><option value="other">Other (see notes)</option></select>
              </label>
            </div>
            <fieldset className={styles.offerChecks}><legend>Included</legend>
              {(["refrigerator", "washer", "dryer"] as const).map((p) => <label key={p}><input type="checkbox" name={`pp_${p}`} defaultChecked={e?.personalProperty.includes(p)} />{p[0].toUpperCase() + p.slice(1)}</label>)}
            </fieldset>
          </section>

          <section className={styles.offerCard}>
            <h2>Title / escrow</h2>
            <TitleFields presets={titles} initial={e ? { titleCompany: e.titleCompany, titleOfficer: e.titleOfficer, titleStreet: e.titleStreet ?? "", titleCity: e.titleCity ?? "", titleState: e.titleState || "AZ", titleZip: e.titleZip ?? "", titlePhone: e.titlePhone, titleEmail: e.titleEmail } : undefined} />
          </section>

          <section className={styles.offerCard}>
            <h2>Warranty &amp; compensation</h2>
            <div className={styles.offerGrid}>
              <Field label="Home warranty" name="warrantyCost" defaultValue={e?.warrantyCost} placeholder="None" />
              <label className={styles.offerField}><span>Paid by</span>
                <select name="warrantyPaidBy" defaultValue={e?.warrantyPaidBy ?? "seller"}><option value="seller">Seller</option><option value="buyer">Buyer</option></select>
              </label>
              <Field label="Seller compensation" name="sellerComp" defaultValue={e?.sellerComp} placeholder="2.5% or $7,500" />
            </div>
          </section>

          <section className={styles.offerCard}>
            <h2>Listing agent</h2>
            <div className={styles.offerGrid}>
              <Field label="Agent" name="listAgent" defaultValue={e?.listAgent ?? L.listAgent} />
              <Field label="Brokerage" name="listOffice" defaultValue={e?.listOffice ?? L.listOffice} />
              <Field label="Phone" name="listAgentPhone" defaultValue={e?.listAgentPhone ?? L.listAgentPhone} />
              <Field label="Email" name="listAgentEmail" type="email" defaultValue={e?.listAgentEmail ?? L.listAgentEmail} />
            </div>
          </section>

          <section className={styles.offerCard}>
            <h2>Buyer</h2>
            <fieldset className={styles.offerChecks}>
              <label><input type="radio" name="buyerKind" value="company" defaultChecked={buyerKind === "company"} />{agent.companyName || "Highlander REI LLC"}{agent.agentName ? ` · ${agent.agentName}` : ""}</label>
              <label><input type="radio" name="buyerKind" value="second" defaultChecked={buyerKind === "second"} />{second.name}{second.signer ? ` · ${second.signer}` : ""}</label>
              <label><input type="radio" name="buyerKind" value="other" defaultChecked={buyerKind === "other"} />Another buyer</label>
            </fieldset>
            {/* Shown only when "Another buyer" is picked (CSS :has). */}
            <div className={`${styles.offerGrid} ${styles.otherBuyer}`}>
              <Field label="Buyer name" name="buyerName" defaultValue={other?.name} />
              <Field label="Email" name="buyerEmail" type="email" defaultValue={other?.email} />
              <Field label="Phone" name="buyerPhone" defaultValue={other?.phone} />
              <Field label="Street" name="buyerStreet" defaultValue={other?.street} />
              <Field label="City" name="buyerCity" defaultValue={other?.city} />
              <Field label="ZIP" name="buyerZip" defaultValue={other?.zip} />
            </div>
          </section>

          <section className={styles.offerCard}>
            <h2>Property &amp; addenda</h2>
            <div className={styles.offerGrid}>
              <Field label="Year built" name="yearBuilt" type="number" defaultValue={(m?.yearBuilt ?? L.yearBuilt) ? String(m?.yearBuilt ?? L.yearBuilt) : ""} />
              <label className={styles.offerField}><span>Built</span>
                <select name="builtEra" defaultValue={{ true: "pre1978", false: "1978plus", null: "" }[String(builtBefore1978(m ? m.yearBuilt : L.yearBuilt)) as "true" | "false" | "null"]}>
                  <option value="">Unknown</option><option value="1978plus">1978 or later</option><option value="pre1978">Before 1978 (lead paint)</option>
                </select>
              </label>
              <label className={styles.offerField}><span>HOA</span>
                <select name="hoa" defaultValue={{ true: "yes", false: "no", null: "" }[String((m ? m.hoa : L.hoa) ?? null) as "true" | "false" | "null"]}>
                  <option value="">Unknown</option><option value="no">No</option><option value="yes">Yes</option>
                </select>
              </label>
              <Field label="Other addendum" name="addendaOther" defaultValue={m?.addendaOther} />
            </div>
            <fieldset className={styles.offerChecks}><legend>Addenda</legend>
              {ADDENDA.filter(([key]) => key !== "hoa" && key !== "lead_paint").map(([key, label]) => (
                <label key={key}><input type="checkbox" name="addenda" value={key} defaultChecked={m ? m.addenda.includes(key) : key === "wastewater" && L.sewer === "septic"} />{label}</label>
              ))}
            </fieldset>
          </section>

          <section className={styles.offerCard}>
            <h2>Additional terms</h2>
            <label className={styles.offerField}><textarea name="additionalTerms" rows={3} defaultValue={m?.additionalTerms} aria-label="Additional terms" /></label>
            <fieldset className={styles.offerChecks}>
              <label><input type="checkbox" name="wholesale" defaultChecked={m?.wholesale} />Wholesale terms</label>
            </fieldset>
          </section>

          <section className={styles.offerCard}>
            <h2>Forms</h2>
            <fieldset className={styles.offerChecks}>
              {AAR_FORM_ORDER.map((key) => (
                <label key={key} title={AAR_FORMS[key].hint}>
                  <input type="checkbox" name="forms" value={key} defaultChecked={m ? m.forms.includes(key) : key === "purchase_contract" || key === "seller_comp"} />
                  {AAR_FORMS[key].name}{stored[key] ? "" : <em className={styles.offerMissing}>not uploaded</em>}
                </label>
              ))}
            </fieldset>
          </section>

          <section className={styles.offerCard}>
            <h2>Notes</h2>
            <label className={styles.offerField}><textarea name="notes" rows={2} defaultValue={editNotes} aria-label="Notes" /></label>
          </section>

          <button type="submit" className={styles.newOffer}>{editing ? "Save changes" : "Save offer"}</button>
        </form>}
      </div>
    </main>
  );
}
