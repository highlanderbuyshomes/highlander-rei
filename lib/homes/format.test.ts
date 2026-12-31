import { describe, expect, it } from "vitest";
import { isNew, marketLine } from "./format";
import { monthly, wholeSentences } from "./listings";
import { listedOn, toBaths } from "@/lib/integrations/reso-sync";

const now = Date.parse("2026-12-30T18:00:00Z");
const ago = (days: number) => new Date(now - days * 86_400_000).toISOString();

describe("buyer listing facts", () => {
  it("counts a half bath as a half", () => {
    expect(toBaths({ ListingKey: "k", BathroomsTotalInteger: 3, BathroomsFull: 2, BathroomsHalf: 1 })).toBe(2.5);
    expect(toBaths({ ListingKey: "k", BathroomsTotalInteger: 2 })).toBe(2);
    expect(toBaths({ ListingKey: "k" })).toBeUndefined();
  });

  it("dates a listing from when it went on the market", () => {
    const at = new Date(now);
    expect(listedOn({ ListingKey: "k", ListingContractDate: "2026-12-13", OnMarketDate: "2026-12-29" }, at)?.toISOString().slice(0, 10)).toBe("2026-12-29");
    // Coming Soon: on-market date still ahead, so the day it went into the MLS.
    expect(listedOn({ ListingKey: "k", ListingContractDate: "2026-12-30", OnMarketDate: "2027-01-05" }, at)?.toISOString().slice(0, 10)).toBe("2026-12-30");
    expect(listedOn({ ListingKey: "k", OriginalEntryTimestamp: "2026-11-16T20:16:30Z" }, at)?.toISOString().slice(0, 10)).toBe("2026-11-16");
    expect(listedOn({ ListingKey: "k" }, at)).toBeNull();
  });

  it("states HOA dues per month", () => {
    expect(monthly(180, "Monthly")).toBe(180);
    expect(monthly(300, "Quarterly")).toBe(100);
    expect(monthly(1200, "Annually")).toBe(100);
    expect(monthly(85, "")).toBe(85);
    expect(monthly(0, "Monthly")).toBeNull();
  });

  it("says how long it has been on the market", () => {
    expect(marketLine({ status: "Active", listDate: ago(40), comingOn: null }, now)).toBe("40 days on market");
    expect(marketLine({ status: "Active", listDate: ago(0.2), comingOn: null }, now)).toBe("Listed today");
    expect(marketLine({ status: "Coming Soon", listDate: ago(0), comingOn: "2027-01-05" }, now)).toBe("On the market Jan 5");
    expect(isNew({ status: "Active", listDate: ago(40) }, now)).toBe(false);
    expect(isNew({ status: "Active", listDate: ago(5) }, now)).toBe(true);
    expect(isNew({ status: "Coming Soon", listDate: ago(0) }, now)).toBe(false);
  });

  it("ends cut-off remarks at the last full sentence", () => {
    const body = "Beautifully renovated three bedroom home with a new kitchen and a big yard.";
    expect(wholeSentences(`${body}\r\n\r\nBuyer to verify all facts & figur`)).toBe(body);
    expect(wholeSentences("Great home. Big yard.")).toBe("Great home. Big yard.");
    expect(wholeSentences("No punctuation here at all")).toBe("No punctuation here at all");
  });
});
