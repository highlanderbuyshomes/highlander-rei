import { describe, expect, it } from "vitest";
import { firstOf, ownerOf } from "./load-mls-offer";

describe("MLS tax fields", () => {
  it("reads owner names under the names feeds use, not Ownership", () => {
    expect(ownerOf({ OwnerName: "JANE DOE", Ownership: "Fee Simple" })).toBe("JANE DOE");
    expect(ownerOf({ Owner1Name: "A SMITH", Owner2Name: "B SMITH" })).toBe("A SMITH & B SMITH");
    expect(ownerOf({ TaxOwnerName: "TRUST X" })).toBe("TRUST X");
    expect(ownerOf({ Ownership: "Fee Simple" })).toBe("");
  });
  it("takes the first filled key", () => {
    expect(firstOf({ ParcelNumber: "", TaxParcelNumber: "123-45-678" }, ["ParcelNumber", "TaxParcelNumber"])).toBe("123-45-678");
  });
});
