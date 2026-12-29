/**
 * Turns one saved offer (the Submit an Offer form), the agent profile (Settings → Offer forms) and the buyer
 * into the answers typed on each Arizona REALTORS® form. Pure: no storage, so it is tested directly.
 */
import type { AarFormKey } from "./aar-forms";
import type { TdOffer } from "./transaction-desk";

/** The licensed agent and brokerage on every offer, saved once in Settings → Offer forms. */
export type OfferAgent = {
  agentName: string;
  agentMls: string;
  agentLicense: string;
  agentPhone: string;
  agentEmail: string;
  firmName: string;
  firmMls: string;
  firmLicense: string;
  firmStreet: string;
  firmCity: string;
  firmState: string;
  firmZip: string;
  /** The default buyer: Highlander's own entity, signed by the agent. */
  companyName: string;
  companyStreet: string;
  companyCity: string;
  companyState: string;
  companyZip: string;
  /** Buyer-Broker agreement defaults. */
  geoArea: string;
  buyerBrokerComp: string;
  buyerBrokerDays: number;
};

export const EMPTY_AGENT: OfferAgent = {
  agentName: "", agentMls: "", agentLicense: "", agentPhone: "", agentEmail: "",
  firmName: "", firmMls: "", firmLicense: "", firmStreet: "", firmCity: "", firmState: "AZ", firmZip: "",
  companyName: "Highlander REI LLC", companyStreet: "", companyCity: "", companyState: "AZ", companyZip: "",
  geoArea: "Maricopa County, Arizona", buyerBrokerComp: "", buyerBrokerDays: 180,
};

/** Who is buying. `signs` is true only when Highlander may put this buyer's signature on the offer. */
export type OfferBuyer = {
  name: string;
  /** The person who signs, e.g. the agent for Highlander REI LLC. */
  signer: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  email: string;
  signs: boolean;
};

export function companyBuyer(agent: OfferAgent): OfferBuyer {
  return {
    name: agent.companyName.trim() || "Highlander REI LLC",
    signer: agent.agentName,
    street: agent.companyStreet, city: agent.companyCity, state: agent.companyState, zip: agent.companyZip,
    phone: agent.agentPhone, email: agent.agentEmail,
    signs: Boolean(agent.agentName.trim()),
  };
}

export type PacketInput = {
  offer: TdOffer;
  agent: OfferAgent;
  buyer: OfferBuyer;
  forms: AarFormKey[];
  /** Legal description, when known (Premises line 7). */
  legal?: string;
  now?: Date;
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const X = "X";

/** Today in Arizona as { y, m, d }. */
function azToday(now: Date) {
  const s = now.toLocaleDateString("en-CA", { timeZone: "America/Phoenix" });
  const [y, m, d] = s.split("-").map(Number);
  return { y, m, d };
}
const mdy = ({ y, m, d }: { y: number; m: number; d: number }) => `${String(m).padStart(2, "0")}/${String(d).padStart(2, "0")}/${String(y).slice(2)}`;
const ymdParts = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return y && m && d ? { y, m, d } : null;
};
const longDate = (p: { y: number; m: number; d: number }) => `${MONTHS[p.m - 1]} ${p.d}, ${p.y}`;
const addDays = (p: { y: number; m: number; d: number }, n: number) => {
  const t = new Date(Date.UTC(p.y, p.m - 1, p.d + n));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
};
export const dollars = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "SC" from "Steven Culebro"; "HR" from "Highlander REI LLC" never happens because a person signs. */
export const initialsOf = (name: string) => name.trim().split(/\s+/).filter(Boolean).map((w) => w[0]!.toUpperCase()).slice(0, 3).join("");

/** "2.5%" → { pct: "2.5" } · "$7,500" or "7500" → { amt: "7,500.00" } · blank → {}. */
export function parseComp(raw: string): { pct?: string; amt?: string } {
  const s = raw.trim();
  if (!s) return {};
  const pct = s.match(/^(\d+(?:\.\d+)?)\s*%$/);
  if (pct) return { pct: pct[1] };
  const n = Number(s.replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && n > 0 ? { amt: dollars(n) } : {};
}

const join = (...parts: (string | undefined)[]) => parts.map((p) => p?.trim()).filter(Boolean).join(", ");
const cityStateZip = (city: string, state: string, zip: string) => [join(city, state), zip.trim()].filter(Boolean).join(" ");

/** The answers for one form, keyed by the field keys in aar-forms.ts. Blank answers are left out. */
export function formValues(form: AarFormKey, input: PacketInput): Record<string, string> {
  const { offer: o, agent: a, buyer: b } = input;
  const today = azToday(input.now ?? new Date());
  const signDate = mdy(today);
  const premises = join(o.streetAddress, o.city, cityStateZip("", "AZ", o.zip));
  const out: Record<string, string> = {};
  const set = (k: string, v: string | number | null | undefined) => {
    const s = v == null ? "" : String(v).trim();
    if (s) out[k] = s;
  };
  const signature = (prefix: string, who: string) => {
    if (!b.signs) return;
    set(`${prefix}Sign`, who);
    set(`${prefix}SignDate`, signDate);
  };

  if (form === "purchase_contract") {
    set("buyerName", b.name);
    if (o.sellers.trim()) set("sellerNames", o.sellers);
    else out.sellerIn9c = X;
    set("street", o.streetAddress);
    set("apn", o.apn);
    set("city", o.city);
    set("county", o.county);
    set("zip", o.zip);
    set("legal", input.legal);
    set("price", dollars(o.price));
    set("earnest", dollars(o.earnestMoney));
    out.emWire = X;
    out.emEscrow = X;
    const coe = ymdParts(o.closeOfEscrow);
    if (coe) {
      set("coeMonth", MONTHS[coe.m - 1]);
      set("coeDay", coe.d);
      set("coeYear", String(coe.y).slice(2));
    }
    if (input.forms.includes("seller_comp")) out.addendaSellerComp = X;
    set("escrowCompany", join(o.titleCompany, o.titleOfficer ? `Attn: ${o.titleOfficer}` : ""));
    set("escrowEmail", o.titleEmail);
    set("escrowPhone", o.titlePhone);
    if (o.inspectionDays && o.inspectionDays !== 10) set("inspectionDays", o.inspectionDays);
    const exp = ymdParts(o.offerExpiresDate);
    if (exp) {
      set("expiresMonthDay", `${MONTHS[exp.m - 1]} ${exp.d}`);
      set("expiresYear", exp.y);
    }
    set("expiresTime", o.offerExpiresTime);
    set("agentName", a.agentName);
    set("agentMls", a.agentMls);
    set("agentLicense", a.agentLicense);
    set("firmName", a.firmName);
    set("firmMls", a.firmMls);
    set("firmAddress", join(a.firmStreet, a.firmCity));
    set("firmState", a.firmState);
    set("firmZip", a.firmZip);
    set("firmLicense", a.firmLicense);
    set("agentPhone", a.agentPhone);
    set("agentEmail", a.agentEmail);
    out.agencyBuyer = X;
    signature("buyer", b.signer || b.name);
    set("buyerPrinted", b.signer && b.signer !== b.name ? `${b.name}, by ${b.signer}` : b.name);
    set("buyerAddress", b.street);
    set("buyerCityStateZip", cityStateZip(b.city, b.state, b.zip));
    if (b.signs) set("buyerInitials", initialsOf(b.signer || b.name));
  }

  if (form === "seller_comp") {
    out.originBuyer = X;
    set("date", longDate(today));
    set("buyerName", b.name);
    set("sellerNames", o.sellers);
    set("premises", premises);
    const comp = parseComp(o.sellerComp);
    if (comp.pct || comp.amt) out.saleCheck = X;
    set("salePct", comp.pct);
    set("saleAmt", comp.amt);
    signature("buyer", b.signer || b.name);
    if (b.signs) out.signerIsBuyer = X;
  }

  if (form === "agency_disclosure") {
    set("firmName", a.firmName);
    set("agentName", a.agentName);
    out.repBuyer = X;
    out.ackBuyer = X;
    set("clientPrinted", b.signer && b.signer !== b.name ? `${b.name}, by ${b.signer}` : b.name);
    signature("client", b.signer || b.name);
    if (b.signs) set("clientInitials", initialsOf(b.signer || b.name));
  }

  if (form === "buyer_broker") {
    set("clientName", b.name);
    set("firmName", a.firmName);
    set("agentName", a.agentName);
    set("termStart", longDate(today));
    set("termEnd", longDate(addDays(today, a.buyerBrokerDays > 0 ? a.buyerBrokerDays : 180)));
    out.propResidential = X;
    set("geoArea", a.geoArea);
    out.agencyAsSetForth = X;
    const comp = parseComp(a.buyerBrokerComp);
    if (comp.pct) { out.compPctCheck = X; set("compPct", comp.pct); }
    else if (comp.amt) { out.compAmtCheck = X; set("compAmt", comp.amt); }
    signature("client", b.signer || b.name);
    if (b.signs) set("clientInitials", initialsOf(b.signer || b.name));
    set("clientPrinted", b.signer && b.signer !== b.name ? `${b.name}, by ${b.signer}` : b.name);
    set("clientAddress", b.street);
    set("clientCity", b.city);
    set("clientState", b.state);
    set("clientZip", b.zip);
    set("clientPhone", b.phone);
    set("clientEmail", b.email);
    set("firmStreet", a.firmStreet);
    set("firmCity", a.firmCity);
    set("firmState", a.firmState);
    set("firmZip", a.firmZip);
    if (a.agentName.trim()) {
      set("agentSign", a.agentName);
      set("agentSignDate", signDate);
    }
  }

  return out;
}

/** Forms ticked by default: the contract always; Seller Compensation when it's filled in. */
export function defaultForms(offer: Pick<TdOffer, "sellerComp">): AarFormKey[] {
  return offer.sellerComp.trim() ? ["purchase_contract", "seller_comp"] : ["purchase_contract"];
}
