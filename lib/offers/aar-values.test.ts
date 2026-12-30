import { describe, expect, it } from "vitest";
import { AAR_FORMS, AAR_FORM_ORDER } from "./aar-forms";
import { secondBuyer, ADDENDA, builtBefore1978, requiredAddenda, additionalTermsText, companyBuyer, defaultForms, EMPTY_AGENT, formValues, initialsOf, packetForms, parseComp, WHOLESALE_TERMS, wrapLines, type OfferAgent, type PacketInput } from "./aar-values";
import { sewerOf } from "./load-mls-offer";
import { readPacketMeta, buyerFor } from "./offer-packet";
import type { TdOffer } from "./transaction-desk";

const agent: OfferAgent = {
  ...EMPTY_AGENT,
  agentName: "Pat Agent", agentMls: "PA1", agentLicense: "SA1", agentPhone: "(480) 555-0100", agentEmail: "pat@example.com",
  firmName: "Sample Realty", firmMls: "SR1", firmLicense: "LC1", firmStreet: "1 Main St", firmCity: "Phoenix", firmZip: "85004",
  companyStreet: "2 Oak Rd", companyCity: "Phoenix", companyZip: "85001", buyerBrokerComp: "2.5%",
};

const offer: TdOffer = {
  mlsNumber: "1", streetAddress: "3413 N 67th Ln", city: "Phoenix", county: "Maricopa", zip: "85033", sellers: "", apn: "102-34-567",
  price: 250000, earnestMoney: 5000, closeOfEscrow: "2027-01-28", inspectionDays: 10, offerExpiresDate: "2026-12-30", offerExpiresTime: "5:00 PM",
  titleCompany: "Sample Title", titleOfficer: "Lee", titlePhone: "(602) 555-0199", titleEmail: "escrow@example.com",
  warrantyCost: null, warrantyPaidBy: "seller", sellerComp: "$7,500", possession: "close_of_escrow", personalProperty: [],
  listAgent: "Jo List", listOffice: "List Co", listAgentPhone: "", listAgentEmail: "jo@example.com",
};

const input = (over: Partial<PacketInput> = {}): PacketInput => ({
  offer, agent, buyer: companyBuyer(agent), forms: ["purchase_contract", "seller_comp"], now: new Date("2026-12-29T18:00:00Z"), ...over,
});

describe("form positions", () => {
  it("stay on the page and on pages the form has", () => {
    for (const key of AAR_FORM_ORDER) {
      const f = AAR_FORMS[key];
      for (const field of f.fields) {
        expect(field.page, `${key}.${field.key}`).toBeGreaterThanOrEqual(1);
        expect(field.page, `${key}.${field.key}`).toBeLessThanOrEqual(f.pageCount);
        expect(field.x + field.w, `${key}.${field.key}`).toBeLessThanOrEqual(612);
        expect(field.y, `${key}.${field.key}`).toBeLessThanOrEqual(792);
      }
      expect(f.pages.every((p) => p >= 1 && p <= f.pageCount)).toBe(true);
    }
  });

  it("only use keys formValues can fill", () => {
    const full = input({
      forms: [...AAR_FORM_ORDER], offer: { ...offer, sellers: "Sam Seller", inspectionDays: 7 }, legal: "Lot 1",
      wholesale: true, sewer: "sewer", listing: { agentMls: "jl1", agentLicense: "SA9", officeMls: "lc01" },
      buyer2: { ...companyBuyer(agent), name: "Second Buyer LLC", signer: "Sam Second" },
    });
    for (const key of AAR_FORM_ORDER) {
      const values = formValues(key, full);
      const unused = AAR_FORMS[key].fields.map((f) => f.key).filter((k) => !(k in values));
      // Either-or answers: only one of each pair is ever filled.
      const optional = new Set(["sellerIn9c", "salePct", "compAmtCheck", "compAmt", "septic", "listAgentPhone", "escrowStreet", "escrowCity", "escrowState", "escrowZip", "leadInitials1978", "leadInitialsPre1978", "addendaOther", "addendaOtherCheck", ...ADDENDA.map(([, , f]) => f)]);
      expect(unused.filter((k) => !optional.has(k)), key).toEqual([]);
    }
  });
});

describe("formValues", () => {
  it("fills the purchase contract for Highlander", () => {
    const v = formValues("purchase_contract", input());
    expect(v.buyerName).toBe("Highlander REI LLC");
    expect(v.sellerIn9c).toBe("X");
    expect(v.sellerNames).toBeUndefined();
    expect(v.price).toBe("250,000.00");
    expect(v.earnest).toBe("5,000.00");
    expect([v.coeMonth, v.coeDay, v.coeYear]).toEqual(["1", "28", "27"]);
    expect(v.earnestNote).toBe("to be deposited with escrow company");
    expect(v.balance).toBe("245,000.00");
    expect(v.balanceNote).toBe("Cash / Hard Money");
    expect(v.financingOther).toBe("X");
    expect(v.financingOtherText).toBe("Cash / Hard Money");
    expect(v.warrantyDeclined).toBe("X");
    expect(v.addendaAdditionalClause).toBeUndefined();
    expect(v.additionalTerms).toBeUndefined();
    expect(v.listAgentName).toBe("Jo List");
    expect(v.listFirmName).toBe("List Co");
    expect(v.listAgencySeller).toBe("X");
    expect(v.addendaSellerComp).toBe("X");
    expect(v.inspectionDays).toBeUndefined();
    expect(v.escrowCompany).toBe("Sample Title, Attn: Lee");
    expect(v.expiresMonthDay).toBe("December 30");
    expect(v.buyerSign).toBe("Pat Agent");
    expect(v.buyerSignDate).toBe("12/29/26");
    expect(v.buyerPrinted).toBe("Highlander REI LLC, by Pat Agent");
    expect(v.buyerInitials).toBe("PA");
    expect(v.buyerCityStateZip).toBe("Phoenix, AZ 85001");
    expect(v.agencyBuyer).toBe("X");
  });

  it("writes the seller's name when known and the inspection days when not ten", () => {
    const v = formValues("purchase_contract", input({ offer: { ...offer, sellers: "Sam Seller", inspectionDays: 7 }, forms: ["purchase_contract"] }));
    expect(v.sellerNames).toBe("Sam Seller");
    expect(v.sellerIn9c).toBeUndefined();
    expect(v.inspectionDays).toBe("7");
    expect(v.addendaSellerComp).toBeUndefined();
  });

  it("never signs for an outside buyer", () => {
    const meta = readPacketMeta({ offerPacket: { forms: ["purchase_contract"], buyer: { name: "Jane Buyer", email: "jane@example.com" } } });
    const v = formValues("purchase_contract", input({ buyer: buyerFor(meta, agent) }));
    expect(v.buyerName).toBe("Jane Buyer");
    expect(v.buyerSign).toBeUndefined();
    expect(v.buyerInitials).toBeUndefined();
    expect(v.buyerPrinted).toBe("Jane Buyer");
  });

  it("fills the Seller Compensation Addendum with a dollar amount", () => {
    const v = formValues("seller_comp", input());
    expect(v.originBuyer).toBe("X");
    expect(v.date).toBe("12/29/2026");
    expect(v.saleAmt).toBe("7,500.00");
    expect(v.salePct).toBeUndefined();
    expect(v.premises).toBe("3413 N 67th Ln Phoenix AZ 85033");
  });

  it("fills the Buyer-Broker term and compensation", () => {
    const v = formValues("buyer_broker", input({ forms: ["buyer_broker"] }));
    expect(v.termStart).toBe("December 29, 2026");
    expect(v.termEnd).toBe("June 27, 2027");
    expect(v.compPctCheck).toBe("X");
    expect(v.compPct).toBe("2.5");
    expect(v.agentSign).toBe("Pat Agent");
  });
});

describe("1f addenda and year built", () => {
  it("require lead-based paint before 1978 and H.O.A. in an HOA", () => {
    expect(builtBefore1978(1965)).toBe(true);
    expect(builtBefore1978(1978)).toBe(false);
    expect(builtBefore1978(null)).toBeNull();
    expect(requiredAddenda({ yearBuilt: 1965, hoa: true, addenda: ["solar"], sewer: "septic" })).toEqual(["hoa", "lead_paint", "wastewater", "solar"]);
    expect(requiredAddenda({ yearBuilt: 1999, hoa: false })).toEqual([]);
  });
  it("tick the 1f boxes and the matching 4d initials", () => {
    const old = formValues("purchase_contract", input({ yearBuilt: 1960, hoa: true, addenda: ["short_sale"], addendaOther: "Pool Barrier" }));
    expect([old.addendaHoa, old.addendaLeadPaint, old.addendaShortSale, old.addendaOtherCheck, old.addendaOther]).toEqual(["X", "X", "X", "X", "Pool Barrier"]);
    expect(old.leadInitialsPre1978).toBe("PA");
    expect(old.leadInitials1978).toBeUndefined();
    const fresh = formValues("purchase_contract", input({ yearBuilt: 2004 }));
    expect([fresh.addendaHoa, fresh.addendaLeadPaint, fresh.leadInitials1978]).toEqual([undefined, undefined, "PA"]);
  });
});

describe("title company and buyers", () => {
  it("fill the title company's office address in 3a", () => {
    const v = formValues("purchase_contract", input({ offer: { ...offer, titleStreet: "100 N Main St", titleCity: "Phoenix", titleState: "AZ", titleZip: "85004" } }));
    expect([v.escrowStreet, v.escrowCity, v.escrowState, v.escrowZip]).toEqual(["100 N Main St", "Phoenix", "AZ", "85004"]);
    expect(formValues("purchase_contract", input()).escrowState).toBeUndefined();
  });
  it("make True Home Capital LLC the buyer, signed by Fatthi Sadeddin, without typing his signature", () => {
    const b = { ...secondBuyer(EMPTY_AGENT), signs: false };
    expect([b.name, b.signer]).toEqual(["True Home Capital LLC", "Fatthi Sadeddin"]);
    const v = formValues("purchase_contract", input({ buyer: b }));
    expect(v.buyerName).toBe("True Home Capital LLC");
    expect(v.buyerPrinted).toBe("True Home Capital LLC, by Fatthi Sadeddin");
    expect(v.buyerSign).toBeUndefined();
    expect(v.buyerInitials).toBeUndefined();
  });
});

describe("wholesale deals", () => {
  it("add the wholesale terms to 8a after any typed terms, and tick Additional Clause", () => {
    const v = formValues("purchase_contract", input({ wholesale: true, additionalTerms: "Buyer to close with cash.", forms: packetForms(["purchase_contract"], true) }));
    expect(v.additionalTerms).toBe(`Buyer to close with cash.\n\n${WHOLESALE_TERMS}`);
    expect(v.addendaAdditionalClause).toBe("X");
  });
  it("disclose Wholesale Buyer on the Additional Clause Addendum", () => {
    const v = formValues("additional_clause", input({ wholesale: true, forms: ["purchase_contract", "additional_clause"] }));
    expect([v.wholesaler, v.wholesaleBuyer, v.buyerInitials]).toEqual(["X", "X", "PA"]);
    expect(v.date).toBe("12/29/2026");
    expect(v.buyerPrinted).toBe("Highlander REI LLC");
  });
  it("always carry the Additional Clause Addendum", () => {
    expect(packetForms(["purchase_contract"], true)).toEqual(["purchase_contract", "additional_clause"]);
    expect(packetForms(["purchase_contract"], false)).toEqual(["purchase_contract"]);
  });
  it("fit the 8a lines", () => {
    const lines = wrapLines(additionalTermsText({ wholesale: true }), 89);
    expect(lines.every((l) => l.length <= 89)).toBe(true);
    expect(lines).toHaveLength(13);
    expect(lines.length).toBeLessThanOrEqual(46);
  });
});

describe("helpers", () => {
  it("reads the MLS sewer field", () => {
    expect(sewerOf(["Public Sewer"])).toBe("sewer");
    expect(sewerOf("Septic Tank")).toBe("septic");
    expect(sewerOf(null)).toBe("");
  });
  it("parses compensation", () => {
    expect(parseComp("2.5%")).toEqual({ pct: "2.5" });
    expect(parseComp("$7,500")).toEqual({ amt: "7,500.00" });
    expect(parseComp("")).toEqual({});
    expect(parseComp("negotiable")).toEqual({});
  });
  it("makes initials", () => expect(initialsOf("Steven  Culebro")).toBe("SC"));
  it("ticks Seller Compensation only when it's filled in", () => {
    expect(defaultForms({ sellerComp: "" })).toEqual(["purchase_contract"]);
    expect(defaultForms({ sellerComp: "2%" })).toEqual(["purchase_contract", "seller_comp"]);
  });
  it("reads saved packet details safely", () => {
    expect(readPacketMeta(null)).toMatchObject({ forms: ["purchase_contract"], buyer: null, legal: "", wholesale: false, additionalTerms: "", sewer: "" });
    expect(readPacketMeta({ offerPacket: { forms: ["seller_comp", "bogus"] } }).forms).toEqual(["seller_comp"]);
  });
});

describe("two buyers", () => {
  it("names both, types Highlander's signature, and leaves True Home Capital's for E-Sign", () => {
    const v = formValues("purchase_contract", input({ buyer: companyBuyer(agent), buyer2: { ...secondBuyer(agent), signs: false } }));
    expect(v.buyerName).toBe("Highlander REI LLC and True Home Capital LLC");
    expect(v.buyerSign).toBe("Pat Agent");
    expect(v.buyer2Printed).toBe("True Home Capital LLC, by Fatthi Sadeddin");
    expect(v.buyer2Sign).toBeUndefined();
    expect(v.buyer2Initials).toBeUndefined();
  });
  it("reads buyer 2 back from a saved offer", () => {
    const meta = readPacketMeta({ offerPacket: { forms: ["purchase_contract"], buyer2: { company: true } } });
    expect(meta.buyer2?.company).toBe(true);
    expect(readPacketMeta({ offerPacket: {} }).buyer2).toBe(null);
  });
});
