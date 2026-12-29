import { describe, expect, it } from "vitest";
import { AAR_FORMS, AAR_FORM_ORDER } from "./aar-forms";
import { companyBuyer, defaultForms, EMPTY_AGENT, formValues, initialsOf, parseComp, type OfferAgent, type PacketInput } from "./aar-values";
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
    const full = input({ forms: [...AAR_FORM_ORDER], offer: { ...offer, sellers: "Sam Seller", inspectionDays: 7 }, legal: "Lot 1" });
    for (const key of AAR_FORM_ORDER) {
      const values = formValues(key, full);
      const unused = AAR_FORMS[key].fields.map((f) => f.key).filter((k) => !(k in values));
      // Either-or answers: only one of each pair is ever filled.
      const optional = new Set(["sellerIn9c", "salePct", "compAmtCheck", "compAmt", "escrowStreet", "escrowCity", "escrowState", "escrowZip"]);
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
    expect([v.coeMonth, v.coeDay, v.coeYear]).toEqual(["January", "28", "27"]);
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
    expect(v.date).toBe("December 29, 2026");
    expect(v.saleAmt).toBe("7,500.00");
    expect(v.salePct).toBeUndefined();
    expect(v.premises).toBe("3413 N 67th Ln, Phoenix, AZ 85033");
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

describe("helpers", () => {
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
    expect(readPacketMeta(null)).toEqual({ forms: ["purchase_contract"], buyer: null, legal: "", emailedTo: undefined, emailedAt: undefined });
    expect(readPacketMeta({ offerPacket: { forms: ["seller_comp", "bogus"] } }).forms).toEqual(["seller_comp"]);
  });
});
