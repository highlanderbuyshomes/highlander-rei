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

function Field({ label, name, defaultValue, type = "text", required, placeholder, hint }: { label: string; name: string; defaultValue?: string | number | null; type?: string; required?: boolean; placeholder?: string; hint?: string }) {
  return <label className={styles.offerField}>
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
  const L = listing ?? (e ? { mlsNumber: e.mlsNumber, streetAddress: e.streetAddress, city: e.city, county: e.county, zip: e.zip, apn: e.apn, legal: m?.legal ?? "", status: null, listPrice: null, arv: null, arvRangePct: null, asIs: null, conservativeArv: null, listAgent: e.listAgent, listOffice: e.listOffice, listAgentPhone: e.listAgentPhone, listAgentEmail: e.listAgentEmail, yearBuilt: m?.yearBuilt ?? null, hoa: m?.hoa ?? null, sewer: m?.sewer ?? "" } : null);

  return (
    <main className={styles.shell}>

      <div className={styles.offerPage}>
        {editing && <div className={styles.offerSaved}><p><strong>Editing your saved offer</strong> on {e!.streetAddress}. Saving updates it and its PDF. <Link href={`/admin/agreements/${editing.id}`}>Back to the offer</Link></p></div>}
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
            <p className={styles.offerMeta}>MLS {L.mlsNumber} · {L.status ?? "—"} · List {money(L.listPrice)} · ARV {money(L.arv)}{L.arvRangePct ? ` ±${L.arvRangePct}%` : ""} · Clean as-is {money(L.asIs)}{L.conservativeArv ? ` · 70–75%: ${money(L.conservativeArv * 0.7)}–${money(L.conservativeArv * 0.75)}` : ""}</p>
            <div className={styles.offerGrid}>
              <Field label="Street address" name="streetAddress" defaultValue={e?.streetAddress ?? L.streetAddress} required />
              <Field label="City" name="city" defaultValue={e?.city ?? L.city} required />
              <Field label="County" name="county" defaultValue={e?.county ?? L.county} />
              <Field label="ZIP" name="zip" defaultValue={e?.zip ?? L.zip} required />
              <Field label="Seller name(s)" name="sellers" defaultValue={e?.sellers} placeholder="Leave blank if unknown" />
              <Field label="APN" name="apn" defaultValue={e?.apn ?? L.apn} placeholder="Leave blank if unknown" />
              <Field label="Legal description" name="legal" defaultValue={m?.legal ?? L.legal} placeholder="Leave blank if unknown" />
            </div>
          </section>

          <section className={styles.offerCard}>
            <h2>Terms</h2>
            <div className={styles.offerGrid}>
              <Field label="Offer price" name="price" defaultValue={e?.price} required placeholder="310,000" />
              <Field label="Earnest money" name="earnestMoney" defaultValue={e?.earnestMoney ?? d.earnestMoney} />
              <Field label="Close of escrow" name="closeOfEscrow" type="date" defaultValue={e?.closeOfEscrow ?? d.closeOfEscrow} required />
              <Field label="Inspection period (days)" name="inspectionDays" type="number" defaultValue={e?.inspectionDays ?? d.inspectionDays} />
              <Field label="Offer expires" name="offerExpiresDate" type="date" defaultValue={e?.offerExpiresDate ?? d.offerExpiresDate} required />
              <Field label="Expiration time" name="offerExpiresTime" defaultValue={e?.offerExpiresTime ?? d.offerExpiresTime} />
              <label className={styles.offerField}><span>Possession</span>
                <select name="possession" defaultValue={e?.possession ?? d.possession}><option value="close_of_escrow">At close of escrow</option><option value="other">Other (see notes)</option></select>
              </label>
              <fieldset className={styles.offerChecks}><legend>Personal property included</legend>
                {(["refrigerator", "washer", "dryer"] as const).map((p) => <label key={p}><input type="checkbox" name={`pp_${p}`} defaultChecked={e?.personalProperty.includes(p)} />{p[0].toUpperCase() + p.slice(1)}</label>)}
              </fieldset>
            </div>
          </section>

          <section className={styles.offerCard}>
            <h2>Title / escrow</h2>
            <TitleFields presets={titles} initial={e ? { titleCompany: e.titleCompany, titleOfficer: e.titleOfficer, titleStreet: e.titleStreet ?? "", titleCity: e.titleCity ?? "", titleState: e.titleState || "AZ", titleZip: e.titleZip ?? "", titlePhone: e.titlePhone, titleEmail: e.titleEmail } : undefined} />
          </section>

          <section className={styles.offerCard}>
            <h2>Home warranty &amp; compensation</h2>
            <div className={styles.offerGrid}>
              <Field label="Home warranty cost" name="warrantyCost" defaultValue={e?.warrantyCost} placeholder="Blank = none" />
              <label className={styles.offerField}><span>Warranty paid by</span>
                <select name="warrantyPaidBy" defaultValue={e?.warrantyPaidBy ?? "seller"}><option value="seller">Seller</option><option value="buyer">Buyer</option></select>
              </label>
              <Field label="Seller compensation" name="sellerComp" defaultValue={e?.sellerComp} placeholder="e.g. 2.5% or $7,500" hint="Seller Compensation Addendum" />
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
            <label className={`${styles.offerField} ${styles.offerNotes}`}><span>Notes for this offer</span><textarea name="notes" rows={3} defaultValue={editNotes} /></label>
          </section>

          <section className={styles.offerCard}>
            <h2>Buyer</h2>
            <fieldset className={styles.offerChecks}><legend>Who is buying</legend>
              <label><input type="radio" name="buyerKind" value="company" defaultChecked={buyerKind === "company"} />{agent.companyName || "Highlander REI LLC"}{agent.agentName ? `, signed by ${agent.agentName}` : ""}</label>
              <label><input type="radio" name="buyerKind" value="second" defaultChecked={buyerKind === "second"} />{second.name}{second.signer ? `, signed by ${second.signer} through E-Sign` : ""}</label>
              <label><input type="radio" name="buyerKind" value="other" defaultChecked={buyerKind === "other"} />Another buyer (they sign the offer themselves)</label>
            </fieldset>
            <div className={styles.offerGrid}>
              <Field label="Buyer name" name="buyerName" defaultValue={other?.name} placeholder="Only for another buyer" />
              <Field label="Email" name="buyerEmail" type="email" defaultValue={other?.email} />
              <Field label="Phone" name="buyerPhone" defaultValue={other?.phone} />
              <Field label="Street" name="buyerStreet" defaultValue={other?.street} />
              <Field label="City" name="buyerCity" defaultValue={other?.city} />
              <Field label="ZIP" name="buyerZip" defaultValue={other?.zip} />
            </div>
          </section>

          <section className={styles.offerCard}>
            <h2>Property & addenda (1f)</h2>
            <div className={styles.offerGrid}>
              <Field label="Year built" name="yearBuilt" type="number" defaultValue={(m?.yearBuilt ?? L.yearBuilt) ? String(m?.yearBuilt ?? L.yearBuilt) : ""} placeholder="From the MLS" />
            </div>
            <div className={styles.offerFormList}>
              <label>
                <input type="radio" name="builtEra" value="1978plus" defaultChecked={builtBefore1978(m ? m.yearBuilt : L.yearBuilt) === false} />
                <span><strong>Built 1978 or later</strong><small>Buyer initials line 182 (4d).</small></span>
              </label>
              <label>
                <input type="radio" name="builtEra" value="pre1978" defaultChecked={builtBefore1978(m ? m.yearBuilt : L.yearBuilt) === true} />
                <span><strong>Built before 1978</strong><small>Lead-Based Paint Disclosure is required: ticked in 1f, and Buyer initials line 181.</small></span>
              </label>
              <label>
                <input type="radio" name="hoa" value="yes" defaultChecked={(m ? m.hoa : L.hoa) === true} />
                <span><strong>In an HOA</strong><small>The H.O.A. addendum is required: ticked in 1f.</small></span>
              </label>
              <label>
                <input type="radio" name="hoa" value="no" defaultChecked={(m ? m.hoa : L.hoa) === false} />
                <span><strong>No HOA</strong></span>
              </label>
            </div>
            <h3 className={styles.offerSubhead}>Other addenda to tick in 1f</h3>
            <div className={styles.offerFormList}>
              {ADDENDA.filter(([key]) => key !== "hoa" && key !== "lead_paint").map(([key, label]) => (
                <label key={key}>
                  <input type="checkbox" name="addenda" value={key} defaultChecked={m ? m.addenda.includes(key) : key === "wastewater" && L.sewer === "septic"} />
                  <span><strong>{label}</strong></span>
                </label>
              ))}
            </div>
            <div className={styles.offerGrid}>
              <Field label="Other addendum" name="addendaOther" defaultValue={m?.addendaOther} placeholder="Name it to tick Other" />
            </div>
            <p className={styles.offerHint}>Additional Clause and Seller Compensation are ticked when those forms go with the offer. A septic listing ticks On-site Wastewater on its own.</p>
          </section>

          <section className={styles.offerCard}>
            <h2>Additional terms (8a)</h2>
            <label className={`${styles.offerField} ${styles.offerNotes}`}><span>Terms typed into 8a</span><textarea name="additionalTerms" rows={3} defaultValue={m?.additionalTerms} placeholder="Optional" /></label>
            <div className={styles.offerFormList}>
              <label>
                <input type="checkbox" name="wholesale" defaultChecked={m?.wholesale} />
                <span><strong>Wholesale Additional Terms</strong><small>Adds your wholesale terms to 8a and includes the Additional Clause Addendum with Wholesale Buyer disclosed.</small></span>
              </label>
            </div>
          </section>

          <section className={styles.offerCard}>
            <h2>Forms in this offer</h2>
            <div className={styles.offerFormList}>
              {AAR_FORM_ORDER.map((key) => {
                const f = AAR_FORMS[key];
                return <label key={key}>
                  <input type="checkbox" name="forms" value={key} defaultChecked={m ? m.forms.includes(key) : key === "purchase_contract" || key === "seller_comp"} />
                  <span><strong>{f.name}</strong><small>{f.hint}{stored[key] ? "" : " Not uploaded yet."}</small></span>
                </label>;
              })}
            </div>
          </section>

          <button type="submit" className={styles.newOffer}>{editing ? "Save changes" : "Save offer"}</button>
        </form>}
      </div>
    </main>
  );
}
