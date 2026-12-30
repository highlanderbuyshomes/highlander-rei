import { describe, expect, it } from "vitest";
import { getAgreementFieldIssues } from "@/lib/agreement-fields";
import { AAR_FORMS, type AarFormKey } from "./aar-forms";
import { offerSigningFields, offerSignerLabels, type PacketPage } from "./offer-esign";

const layoutOf = (forms: AarFormKey[]): PacketPage[] => forms.flatMap((form) => AAR_FORMS[form].pages.map((page) => ({ form, page })));
const packet = layoutOf(["purchase_contract", "seller_comp", "additional_clause"]);

describe("offer signing boxes", () => {
  it("give a Highlander offer's sellers their signatures, initials and dates", () => {
    const fields = offerSigningFields(packet, { signerCount: 1, outsideBuyer: false, wholesale: true });
    expect(fields.every((f) => f.signerIndex === 0)).toBe(true);
    expect(fields.filter((f) => f.type === "signature")).toHaveLength(3);
    expect(fields.filter((f) => f.type === "date")).toHaveLength(3);
    // 9 contract page footers + 2 on page 10 + the wholesale line on the Additional Clause Addendum
    expect(fields.filter((f) => f.type === "initials")).toHaveLength(12);
    expect(getAgreementFieldIssues(fields, 1)).toEqual([]);
  });

  it("put the seller's 9c signature on the contract's last page", () => {
    const sig = offerSigningFields(packet, { signerCount: 1, outsideBuyer: false, wholesale: false }).find((f) => f.type === "signature")!;
    expect(sig.page).toBe(10);
    expect(sig.y).toBeGreaterThan(0.7);
    expect(sig.y).toBeLessThan(0.78);
  });

  it("drop the wholesale initials when it isn't a wholesale deal", () => {
    const fields = offerSigningFields(packet, { signerCount: 1, outsideBuyer: false, wholesale: false });
    expect(fields.filter((f) => f.type === "initials")).toHaveLength(11);
  });

  it("let an outside buyer sign first, then the sellers", () => {
    const fields = offerSigningFields(packet, { signerCount: 3, outsideBuyer: true, wholesale: true });
    const buyer = fields.filter((f) => f.signerIndex === 0);
    expect(buyer.filter((f) => f.type === "signature")).toHaveLength(3);
    expect(buyer.filter((f) => f.type === "initials")).toHaveLength(12);
    expect(fields.some((f) => f.signerIndex === 2 && f.type === "signature")).toBe(true);
    expect(offerSignerLabels(true, 3)).toEqual(["Buyer", "Seller 1", "Seller 2"]);
    expect(getAgreementFieldIssues(fields, 3)).toEqual([]);
  });

  it("number pages by where the form sits in the packet", () => {
    const fields = offerSigningFields(layoutOf(["seller_comp"]), { signerCount: 1, outsideBuyer: false, wholesale: false });
    expect(fields.map((f) => f.page)).toEqual([1, 1]);
    expect(new Set(fields.map((f) => f.id)).size).toBe(fields.length);
    expect(fields.every((f) => f.id!.length <= 100 && f.x > 0 && f.x + f.width < 1)).toBe(true);
  });
});

describe("second buyer in E-Sign", () => {
  it("gives Buyer 2 the right-hand buyer boxes, before the sellers", () => {
    const layout = AAR_FORMS.purchase_contract.pages.map((page) => ({ form: "purchase_contract" as const, page }));
    const fields = offerSigningFields(layout, { signerCount: 2, outsideBuyer: false, wholesale: false, buyer2: true });
    const b2 = fields.filter((f) => f.signerIndex === 0);
    expect(b2.every((f) => f.label?.startsWith("Buyer 2"))).toBe(true);
    expect(b2.some((f) => f.type === "signature" && f.x > 0.5)).toBe(true);
    expect(fields.filter((f) => f.signerIndex === 1).every((f) => f.label?.startsWith("Seller 1"))).toBe(true);
    expect(offerSignerLabels(true, 4, true)).toEqual(["Buyer 1", "Buyer 2", "Seller 1", "Seller 2"]);
  });
});
