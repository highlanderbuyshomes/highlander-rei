import { describe, expect, it } from "vitest";
import { joinOwners, legalFrom, parseOwners, splitStreet } from "./county-parcel";

describe("parseOwners", () => {
  it("gives a second owner the shared last name", () => {
    expect(parseOwners("PALMER DORIS M TR/RALPH L TR")).toEqual(["Doris M. Palmer, Trustee", "Ralph L. Palmer, Trustee"]);
  });
  it("keeps a second owner's own last name", () => {
    expect(parseOwners("BETH JOHN M/VALENZUELA CARLOS JR")).toEqual(["John M. Beth", "Carlos Valenzuela Jr."]);
  });
  it("handles one owner, three owners and companies", () => {
    expect(parseOwners("SMITH JANE")).toEqual(["Jane Smith"]);
    expect(parseOwners("LEE ANN/BOB/PARK KIM")).toEqual(["Ann Lee", "Bob Lee", "Kim Park"]);
    expect(parseOwners("OPENDOOR PROPERTY TRUST I")).toEqual(["Opendoor Property Trust I"]);
    expect(parseOwners("ABC HOMES LLC")).toEqual(["Abc Homes LLC"]);
  });
  it("joins names for the contract", () => {
    expect(joinOwners(["A", "B"])).toBe("A and B");
    expect(joinOwners(["A", "B", "C"])).toBe("A, B and C");
  });
});

describe("legalFrom", () => {
  it("writes the plat legal", () => {
    expect(legalFrom({ LOT_NUM: "554", SUBNAME: "SUN CITY UNIT 6", MCR_BOOK: "103", MCR_PAGE: "45" })).toBe(
      "Lot 554, SUN CITY UNIT 6, according to Book 103 of Maps, Page 45, records of Maricopa County, Arizona",
    );
    expect(legalFrom({ SUBNAME: "X" })).toBe("");
  });
});

describe("splitStreet", () => {
  it("pulls number and street name", () => {
    expect(splitStreet("10317 W ANDOVER Avenue")).toEqual({ num: "10317", name: "ANDOVER" });
    expect(splitStreet("41127 N Iron Horse Way")).toEqual({ num: "41127", name: "IRON HORSE" });
    expect(splitStreet("Main St")).toBe(null);
  });
});
