import { describe, expect, it } from "vitest";
import { defaultCaption, defaultHeadline, placeLine, streetOnly, whereLabel } from "./model";
import { photosFrom } from "./photos";

const deal = { city: "Phoenix", area: "W Cheery Lynn Rd", beds: 3, baths: 1.75, sqft: 1268, price: 285000, arv: 372000, reasons: ["DOM 60+", "As-is", "Extra"], address: "1907 W Cheery Lynn Rd", hideAddress: true };

describe("fb deal copy", () => {
  it("drops the house number", () => {
    expect(streetOnly("1907 W Cheery Lynn Rd, Phoenix")).toBe("W Cheery Lynn Rd");
    expect(streetOnly("Main St")).toBe("Main St");
  });
  it("hides or shows the street on the graphic", () => {
    expect(placeLine(deal)).toBe("Phoenix, AZ · W Cheery Lynn Rd");
    expect(placeLine({ ...deal, hideAddress: false })).toBe("Phoenix, AZ · 1907 W Cheery Lynn Rd");
  });
  it("writes a caption with numbers, no street number and no hashtags", () => {
    const c = defaultCaption(deal);
    expect(c).toContain("Asking $285k · ARV ~$372k");
    expect(c).not.toContain("DOM 60+");
    expect(defaultCaption({ ...deal, baths: 0, beds: 0 })).not.toMatch(/0 bath|0 bed/);
    expect(c).not.toContain("1907");
    expect(c).not.toContain("#");
    expect(c).not.toMatch(/\n\n\n/);
  });
  it("headline and where", () => {
    expect(defaultHeadline(deal)).toBe("3-Bed Value Play in Phoenix");
    expect(defaultHeadline({ city: "Mesa", beds: null })).toBe("Value Play in Mesa");
    expect(whereLabel({ page: true, groups: true, marketplace: false })).toBe("Page + investor groups");
    expect(whereLabel({ page: false, groups: false, marketplace: false })).toBe("Nowhere picked");
  });
});

describe("photosFrom", () => {
  it("keeps https photos in order and skips the rest", () => {
    const rec = { Media: [{ MediaURL: "https://x/2.jpg", Order: 2 }, { MediaURL: "https://x/1.jpg", Order: 1, MediaCategory: "Photo" }, { MediaURL: "http://x/insecure.jpg" }, { MediaURL: "https://x/tour.mp4", MediaType: "video/mp4" }, { MediaURL: "https://x/plan.pdf", MediaCategory: "Document" }] };
    expect(photosFrom(rec)).toEqual(["https://x/1.jpg", "https://x/2.jpg"]);
    expect(photosFrom(null)).toEqual([]);
    expect(photosFrom({ Media: "nope" })).toEqual([]);
  });
});
