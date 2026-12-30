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
  /** The second buyer entity (True Home Capital LLC), signed by its own manager through E-Sign. */
  company2Name: string;
  company2Signer: string;
  company2Street: string;
  company2City: string;
  company2State: string;
  company2Zip: string;
  /** Buyer-Broker agreement defaults. */
  geoArea: string;
  buyerBrokerComp: string;
  buyerBrokerDays: number;
};

export const EMPTY_AGENT: OfferAgent = {
  agentName: "", agentMls: "", agentLicense: "", agentPhone: "", agentEmail: "",
  firmName: "", firmMls: "", firmLicense: "", firmStreet: "", firmCity: "", firmState: "AZ", firmZip: "",
  companyName: "Highlander REI LLC", companyStreet: "", companyCity: "", companyState: "AZ", companyZip: "",
  company2Name: "True Home Capital LLC", company2Signer: "Fatthi Sadeddin", company2Street: "", company2City: "", company2State: "AZ", company2Zip: "",
  geoArea: "Maricopa County, Arizona", buyerBrokerComp: "", buyerBrokerDays: 180,
};

/** A saved title / escrow company. */
export type TitlePreset = { id: string; name: string; officer: string; phone: string; email: string; street: string; city: string; state: string; zip: string };

/**
 * The second entity as the buyer. Its manager signs for it through E-Sign, so Highlander never types
 * their signature.
 */
export function secondBuyer(agent: OfferAgent): Omit<OfferBuyer, "signs"> {
  return {
    name: agent.company2Name.trim() || "True Home Capital LLC",
    signer: agent.company2Signer.trim(),
    street: agent.company2Street, city: agent.company2City, state: agent.company2State || "AZ", zip: agent.company2Zip,
    phone: "", email: "",
  };
}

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
  /** A second buyer on the same offer, e.g. Highlander REI LLC and True Home Capital LLC together. */
  buyer2?: OfferBuyer | null;
  forms: AarFormKey[];
  /** Legal description, when known (Premises line 7). */
  legal?: string;
  /** Wholesale deal: adds WHOLESALE_TERMS to 8a (and the packet adds the Additional Clause Addendum). */
  wholesale?: boolean;
  /** Typed into 8a Additional Terms, above the wholesale terms. */
  additionalTerms?: string;
  /** 1f boxes ticked on the offer (HOA and lead-based paint are added when the property needs them). */
  addenda?: AddendumKey[];
  /** 1f Other: the addendum's name. */
  addendaOther?: string;
  /** Year the home was built; before 1978 needs the Lead-Based Paint Disclosure (4d). */
  yearBuilt?: number | null;
  /** In a homeowners' association: the H.O.A. addendum is required. */
  hoa?: boolean;
  /** 6f, from the MLS listing. */
  sewer?: "sewer" | "septic" | "";
  /** Seller's broker codes from the MLS listing (9a). */
  listing?: { agentMls?: string; agentLicense?: string; officeMls?: string };
  now?: Date;
};

/** The 1f addenda boxes besides Additional Clause and Seller Compensation (those follow the forms chosen). */
export const ADDENDA = [
  ["buyer_contingency", "Buyer Contingency", "addendaBuyerContingency"],
  ["water_well", "Domestic Water Well", "addendaWaterWell"],
  ["hoa", "H.O.A.", "addendaHoa"],
  ["lead_paint", "Lead-Based Paint Disclosure", "addendaLeadPaint"],
  ["loan_assumption", "Loan Assumption", "addendaLoanAssumption"],
  ["wastewater", "On-site Wastewater Treatment Facility", "addendaWastewater"],
  ["seller_financing", "Seller Financing", "addendaSellerFinancing"],
  ["short_sale", "Short Sale", "addendaShortSale"],
  ["solar", "Solar Addendum", "addendaSolar"],
] as const;
export type AddendumKey = (typeof ADDENDA)[number][0];
export const isAddendumKey = (v: unknown): v is AddendumKey => ADDENDA.some(([k]) => k === v);

/** Built before 1978: federal lead-based paint disclosure applies. Unknown year → null. */
export const builtBefore1978 = (year: number | null | undefined) => (year && year > 1700 ? year < 1978 : null);

/** The 1f boxes to tick: what was chosen, plus HOA, lead-based paint and septic when the property needs them. */
export function requiredAddenda(input: Pick<PacketInput, "addenda" | "hoa" | "yearBuilt" | "sewer">): AddendumKey[] {
  const set = new Set<AddendumKey>(input.addenda ?? []);
  if (input.hoa) set.add("hoa");
  if (builtBefore1978(input.yearBuilt)) set.add("lead_paint");
  if (input.sewer === "septic") set.add("wastewater");
  return ADDENDA.map(([k]) => k).filter((k) => set.has(k));
}

/** 8a Additional Terms on a wholesale deal, as Steven writes them. */
export const WHOLESALE_TERMS = [
  "Seller is aware that buyer intends to resale or hold for potential profit.",
  "In the event of default, sole remedy shall be the earnest money deposit.",
  "",
  "Buyer is an investor looking to purchase the property for investment purposes.",
  "The buyer will find the best fit for the property including but not limited to fixing,",
  "remodeling, adding on to, rebuilding, reselling, wholesaling, to investment partners,",
  "leasing or converting into a vacation rental property.",
  "",
  "Property to be purchased as-is with no repairs, credits, or concessions by the seller.",
  "",
  "Seller may leave unwanted personal items at close of escrow.",
  "",
  "All other terms and conditions to remain the same.",
].join("\n");

/** Wraps text to `width` characters per line, keeping blank lines and the writer's own line breaks. */
export function wrapLines(text: string, width = 85): string[] {
  const out: string[] = [];
  for (const para of text.replace(/\r/g, "").split("\n")) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) { out.push(""); continue; }
    let line = "";
    for (const w of words) {
      if (line && line.length + 1 + w.length > width) { out.push(line); line = w; }
      else line = line ? `${line} ${w}` : w;
    }
    out.push(line);
  }
  while (out.length && out[out.length - 1] === "") out.pop();
  return out;
}

/** 8a: the typed terms, then the wholesale terms when it's a wholesale deal. */
export function additionalTermsText(input: Pick<PacketInput, "additionalTerms" | "wholesale">): string {
  return [input.additionalTerms?.trim(), input.wholesale ? WHOLESALE_TERMS : ""].filter(Boolean).join("\n\n");
}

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
const fullMdy = ({ y, m, d }: { y: number; m: number; d: number }) => `${String(m).padStart(2, "0")}/${String(d).padStart(2, "0")}/${y}`;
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
  const premises = [o.streetAddress, o.city, "AZ", o.zip].map((s) => s.trim()).filter(Boolean).join(" ");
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
  const b2 = input.buyer2 ?? null;
  /** Both buyers' names for the "BUYER:" lines. */
  const buyerNames = b2 ? `${b.name} and ${b2.name}` : b.name;
  /** Buyer 2's signature block, typed only when Highlander may sign for them. */
  const buyer2 = (opts: { printed?: boolean; address?: boolean; initials?: boolean }) => {
    if (!b2) return;
    if (b2.signs) {
      set("buyer2Sign", b2.signer || b2.name);
      set("buyer2SignDate", signDate);
      if (opts.initials) set("buyer2Initials", initialsOf(b2.signer || b2.name));
    }
    if (opts.printed) set("buyer2Printed", b2.signer && b2.signer !== b2.name ? `${b2.name}, by ${b2.signer}` : b2.name);
    if (opts.address) {
      set("buyer2Address", b2.street);
      set("buyer2CityStateZip", cityStateZip(b2.city, b2.state, b2.zip));
    }
  };

  if (form === "purchase_contract") {
    set("buyerName", buyerNames);
    buyer2({ printed: true, address: true, initials: true });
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
    set("earnestNote", "to be deposited with escrow company");
    if (o.price > o.earnestMoney) set("balance", dollars(o.price - o.earnestMoney));
    set("balanceNote", "Cash / Hard Money");
    out.emWire = X;
    out.emEscrow = X;
    out.financingOther = X;
    set("financingOtherText", "Cash / Hard Money");
    const coe = ymdParts(o.closeOfEscrow);
    if (coe) {
      set("coeMonth", coe.m);
      set("coeDay", coe.d);
      set("coeYear", String(coe.y).slice(2));
    }
    if (input.forms.includes("additional_clause")) out.addendaAdditionalClause = X;
    if (input.forms.includes("seller_comp")) out.addendaSellerComp = X;
    for (const key of requiredAddenda(input)) out[ADDENDA.find(([k]) => k === key)![2]] = X;
    if (input.addendaOther?.trim()) {
      out.addendaOtherCheck = X;
      set("addendaOther", input.addendaOther);
    }
    const pre1978 = builtBefore1978(input.yearBuilt);
    if (b.signs && pre1978 !== null) set(pre1978 ? "leadInitialsPre1978" : "leadInitials1978", initialsOf(b.signer || b.name));
    if (input.sewer === "sewer") out.sewer = X;
    if (input.sewer === "septic") out.septic = X;
    if (o.warrantyCost == null) out.warrantyDeclined = X;
    set("additionalTerms", additionalTermsText(input));
    set("escrowCompany", join(o.titleCompany, o.titleOfficer ? `Attn: ${o.titleOfficer}` : ""));
    set("escrowStreet", o.titleStreet);
    set("escrowCity", o.titleCity);
    if (o.titleStreet?.trim() || o.titleCity?.trim()) set("escrowState", o.titleState || "AZ");
    set("escrowZip", o.titleZip);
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
    set("listAgentName", o.listAgent);
    set("listAgentMls", input.listing?.agentMls);
    set("listAgentLicense", input.listing?.agentLicense);
    set("listFirmName", o.listOffice);
    set("listFirmMls", input.listing?.officeMls);
    set("listAgentPhone", o.listAgentPhone);
    set("listAgentEmail", o.listAgentEmail);
    if (o.listAgent.trim() || o.listOffice.trim()) out.listAgencySeller = X;
    set("sellerPrinted", o.sellers);
  }

  if (form === "additional_clause") {
    set("buyerName", buyerNames);
    buyer2({ printed: true, initials: !!input.wholesale });
    set("sellerNames", o.sellers);
    set("premises", premises);
    set("date", fullMdy(today));
    if (input.wholesale) {
      out.wholesaler = X;
      out.wholesaleBuyer = X;
    }
    signature("buyer", b.signer || b.name);
    if (b.signs && input.wholesale) set("buyerInitials", initialsOf(b.signer || b.name));
    set("buyerPrinted", b.name);
  }

  if (form === "seller_comp") {
    out.originBuyer = X;
    set("date", fullMdy(today));
    set("buyerName", buyerNames);
    buyer2({});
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

/** A wholesale deal always carries the Additional Clause Addendum (wholesaler status disclosure). */
export const packetForms = (forms: AarFormKey[], wholesale: boolean): AarFormKey[] =>
  wholesale && !forms.includes("additional_clause") ? [...forms, "additional_clause"] : forms;
