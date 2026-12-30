import { describe, expect, it } from "vitest";
import { contractHolder, dealStatusOf, fellOutOfContract, listingStatusFrom } from "./offer-status";

describe("listingStatusFrom", () => {
  it("maps ARMLS standard statuses", () => {
    expect(listingStatusFrom("Active")).toBe("active");
    expect(listingStatusFrom("Coming Soon")).toBe("active");
    expect(listingStatusFrom("Active Under Contract")).toBe("under_contract");
    expect(listingStatusFrom("Pending")).toBe("pending");
    expect(listingStatusFrom("Closed")).toBe("closed");
    expect(listingStatusFrom("Canceled")).toBe("off_market");
    expect(listingStatusFrom("Expired")).toBe("off_market");
    expect(listingStatusFrom("")).toBe("unknown");
  });
});

describe("fellOutOfContract", () => {
  it("fires only on under contract or pending back to active", () => {
    expect(fellOutOfContract("pending", "active")).toBe(true);
    expect(fellOutOfContract("under_contract", "active")).toBe(true);
    expect(fellOutOfContract("active", "active")).toBe(false);
    expect(fellOutOfContract("pending", "closed")).toBe(false);
    expect(fellOutOfContract("off_market", "active")).toBe(false);
  });
});

describe("deal status", () => {
  it("prefers the stored value, else follows the pipeline stage", () => {
    expect(dealStatusOf("assigned", "offer_made")).toBe("assigned");
    expect(dealStatusOf(undefined, "signed")).toBe("under_contract");
    expect(dealStatusOf(undefined, "closed")).toBe("closed");
    expect(dealStatusOf("junk", "referral")).toBe("offer_made");
  });
  it("says whose contract a pending listing is", () => {
    expect(contractHolder("pending", "offer_made")).toBe("other");
    expect(contractHolder("pending", "under_contract")).toBe("us");
    expect(contractHolder("active", "under_contract")).toBe(null);
  });
});
