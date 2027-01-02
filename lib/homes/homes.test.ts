import { describe, expect, it } from "vitest";
import { homesEmail } from "./emails";
import { homeTypes, misfit, searchFromBuyBox, searchReady, type ListingFacts } from "./search";
import { splitAreas } from "@/lib/hub/buyer-records";
import { applyEvent, newMember, NO_EXTRAS, searchTitle, whoIs, type HomeBuyer } from "./store";

const box = {
  id: "g:abc",
  cities: ["Avondale", "85323"],
  counties: ["Maricopa County"],
  priceRanges: ["$300k - $400k"],
  minBeds: 3,
  minBaths: 2,
  minSqft: 1500,
  maxSqft: null,
  minYear: null,
  propertyTypes: ["Single Family", "Land"],
};

const home: ListingFacts = {
  mls: "7000001", status: "Active", price: 365000, listDate: "2026-12-28T00:00:00Z", address: "123 W Main St", city: "Avondale", zip: "85323",
  county: "Maricopa", beds: 3, baths: 2, sqft: 1620, lotSqft: 6000, yearBuilt: 2004, subType: "Single Family Residence", pool: false, dom: 2, comingOn: null, garage: 2, stories: 1, hoaMonthly: null, landLease: false, lotRent: null, hoa: false, carport: null, rvGate: false,
  remarks: "", office: "Sample Realty", latitude: null, longitude: null,
};

describe("searchFromBuyBox", () => {
  it("turns a buy box into a home search", () => {
    const s = searchFromBuyBox(box);
    expect(s.cities).toEqual(["Avondale"]);
    expect(s.zips).toEqual(["85323"]);
    expect(s.counties).toEqual(["Maricopa"]);
    expect([s.priceMin, s.priceMax]).toEqual([300000, 400000]);
    expect(s.types).toEqual(["house"]);
    expect(searchReady(s)).toBe(true);
    expect(searchTitle({ ...s, counties: [], zips: [] })).toBe("3+ bd · 2+ ba · 1,500+ sq ft · under $400K in Avondale");
  });

  it("takes several cities, ZIPs and counties from the buy box field, as typed", () => {
    // What the editors save to GHL's "Buying areas" field, read back the way the buyer records do.
    const areas = splitAreas("Tolleson, Goodyear AZ, 85395, 85353-1234, Avondale 85323, Maricopa County");
    const s = searchFromBuyBox({ ...box, cities: areas.cities, counties: areas.counties });
    expect(s.cities).toEqual(["Tolleson", "Goodyear", "Avondale"]);
    expect(s.zips).toEqual(["85395", "85353", "85323"]);
    expect(s.counties).toEqual(["Maricopa"]);
    const at = (city: string, zip: string) => misfit({ ...home, city, zip, county: "Pinal" }, s);
    expect(at("Goodyear", "85338")).toBeNull();
    expect(at("Phoenix", "85353")).toBeNull();
    expect(at("Buckeye", "85326")).toBe("area");
  });

  it("needs an area", () => {
    expect(searchReady(searchFromBuyBox({ ...box, cities: [], counties: [] }))).toBe(false);
  });
});

describe("misfit", () => {
  const s = searchFromBuyBox({ ...box, counties: [] });
  it("accepts a home that fits", () => expect(misfit(home, s)).toBeNull());
  it("checks each rule", () => {
    expect(misfit({ ...home, city: "Goodyear", zip: "85338" }, s)).toBe("area");
    expect(misfit({ ...home, price: 420000 }, s)).toBe("price");
    expect(misfit({ ...home, beds: 2 }, s)).toBe("beds");
    expect(misfit({ ...home, baths: 1.5 }, s)).toBe("baths");
    expect(misfit({ ...home, sqft: 1200 }, s)).toBe("sqft");
    expect(misfit({ ...home, subType: "Condominium" }, s)).toBe("type");
  });
  it("matches a zip in the buy box", () => expect(misfit({ ...home, city: "Phoenix" }, s)).toBeNull());
  it("reads property types", () => expect(homeTypes(["Townhome", "Condo", "Duplex"])).toEqual(["townhouse", "condo"]));
});

describe("applyEvent", () => {
  const blank = (): HomeBuyer => ({ id: "g:1", token: "t".repeat(16), name: "A", email: "", phone: "", alerts: "off", createdAt: "", lastAlertAt: null, lastCheckedAt: null, lastSeenAt: null, sent: [], saved: [], passed: [], events: [] });
  it("keeps saved and passed apart", () => {
    const b = blank();
    applyEvent(b, "1", "save");
    applyEvent(b, "1", "pass");
    expect(b.saved).toEqual([]);
    expect(b.passed).toEqual(["1"]);
  });
  it("counts a quick reopen as one view", () => {
    const b = blank();
    applyEvent(b, "1", "view", "2026-12-30T10:00:00Z");
    applyEvent(b, "1", "view", "2026-12-30T10:20:00Z");
    applyEvent(b, "1", "view", "2026-12-30T12:00:00Z");
    expect(b.events.filter((e) => e.kind === "view")).toHaveLength(2);
  });
});

describe("homesEmail", () => {
  const brand = { name: "Steven Culebro", first: "Steven", phone: "602-555-0100", email: "s@example.com", brokerage: "eXp Realty", license: "", initials: "SC" };
  it("shows each home with its listing office and a link to the page", () => {
    const m = homesEmail({ brand, firstName: "Azuvena", kind: "welcome", homes: [{ ...home, photo: "https://cdn.example/1.jpg", url: "https://x/homes/t/7000001" }], total: 12, link: "https://x/homes/t" });
    expect(m.subject).toBe("Azuvena, your home search is ready");
    expect(m.html).toContain("$365,000");
    expect(m.html).toContain("Listing courtesy of Sample Realty");
    expect(m.html).not.toContain("3+ bd");
    expect(m.html).toContain("See all 12 homes");
    expect(m.html).toContain("stevenculebro.com/newlogo-white.png");
    expect(m.html).toContain("exp-realty-white.png");
    expect(m.html).toContain("one click away from your dream home");
  });
  it("marks a test copy", () => {
    const m = homesEmail({ brand, firstName: "Azuvena", kind: "alert", homes: [{ ...home, photo: null, url: "u" }], total: 1, link: "l", test: { buyerName: "Azuvena Quijada" } });
    expect(m.subject).toBe("[Test] 1 new home for you in Avondale");
    expect(m.html).toContain("Test copy for Azuvena Quijada");
  });
  it("writes Spanish for Spanish leads", () => {
    const m = homesEmail({ brand, firstName: "Azuvena", kind: "alert", homes: [{ ...home, photo: null, url: "u" }], total: 9, fresh: 3, link: "l", lang: "es" });
    expect(m.subject).toBe("3 casas nuevas para ti en Avondale");
    expect(m.html).toContain("Estás a un solo clic de la casa de tus sueños.");
    expect(m.html).toContain("Ver las 9 casas");
    expect(m.html).not.toContain("pies²");
  });
  it("picks Spanish from the lead source or tags", async () => {
    const { langOf } = await import("./emails");
    expect(langOf({ source: "Facebook Spanish", tags: [] })).toBe("es");
    expect(langOf({ source: "Facebook", tags: ["fb - español"] })).toBe("es");
    expect(langOf({ source: "Facebook", tags: ["retail buyer"] })).toBe("en");
    expect(langOf({})).toBe("en");
  });
});

describe("resetActivity", () => {
  it("clears what the buyer did and keeps the rest", async () => {
    const { resetActivity: reset } = await import("./store");
    const b: HomeBuyer = { id: "g:1", token: "t".repeat(16), name: "A", email: "", phone: "", alerts: "daily", createdAt: "", lastAlertAt: "x", lastCheckedAt: "y", lastSeenAt: "z", sent: ["1"], saved: ["2"], passed: ["3"], events: [{ mls: "2", kind: "view", at: "z" }] };
    reset(b);
    expect([b.events, b.saved, b.passed, b.lastSeenAt]).toEqual([[], [], [], null]);
    expect([b.alerts, b.sent, b.token]).toEqual(["daily", ["1"], "t".repeat(16)]);
  });
});

describe("must-haves", () => {
  const s = { ...searchFromBuyBox(box) };
  it("needs a pool, RV gate or carport only when asked", () => {
    expect(misfit(home, { ...s, rvGate: true })).toBe("rv");
    expect(misfit({ ...home, rvGate: true }, { ...s, rvGate: true })).toBeNull();
    expect(misfit(home, { ...s, carport: true })).toBe("carport");
    expect(misfit({ ...home, carport: 1 }, { ...s, carport: true })).toBeNull();
  });
  it("checks garage, lot, stories and HOA", () => {
    expect(misfit(home, { ...s, garageMin: 3 })).toBe("garage");
    expect(misfit(home, { ...s, lotMin: 8000 })).toBe("lot");
    expect(misfit({ ...home, stories: 2 }, { ...s, stories: "single" })).toBe("stories");
    expect(misfit({ ...home, stories: null }, { ...s, stories: "single" })).toBeNull();
    expect(misfit(home, { ...s, stories: "multi" })).toBe("stories");
    expect(misfit({ ...home, hoa: true, hoaMonthly: 90 }, { ...s, hoa: "none" })).toBe("hoa");
    expect(misfit({ ...home, hoa: true, hoaMonthly: 90 }, { ...s, hoaMax: 100 })).toBeNull();
    expect(misfit({ ...home, hoa: true, hoaMonthly: 150 }, { ...s, hoaMax: 100 })).toBe("hoa");
  });
});

describe("mobile homes", () => {
  const s = { ...searchFromBuyBox(box) };
  const mobile = { ...home, subType: "Mfg/Mobile Housing" };
  const park = { ...mobile, landLease: true, lotRent: 750 };
  it("reads ARMLS mobile and modular types", () => {
    expect(homeTypes(["Mobile home"])).toEqual(["mobile"]);
    expect(homeTypes(["Mfg/Mobile Housing", "Modular/Pre-Fab"])).toEqual(["mobile"]);
  });
  it("shows lot-rent homes only to buyers who picked mobile homes", () => {
    expect(misfit(park, { ...s, types: [] })).toBe("land");
    expect(misfit(park, { ...s, types: ["house"] })).toBe("type");
    expect(misfit(park, { ...s, types: ["mobile"] })).toBeNull();
  });
  it("filters on owning the land or lot rent", () => {
    const m = { ...s, types: ["mobile" as const] };
    expect(misfit(park, { ...m, land: "owned" })).toBe("land");
    expect(misfit(mobile, { ...m, land: "owned" })).toBeNull();
    expect(misfit(mobile, { ...m, land: "lot_rent" })).toBe("land");
    expect(misfit(park, { ...m, land: "lot_rent", lotRentMax: 700 })).toBe("lot rent");
    expect(misfit(park, { ...m, land: "lot_rent", lotRentMin: 500, lotRentMax: 800 })).toBeNull();
    expect(misfit(park, { ...m, lotRentMin: 800 })).toBe("lot rent");
  });
});

describe("buy box caps", () => {
  const s0 = { ...searchFromBuyBox({ id: "g:1", cities: ["Avondale"], counties: [], priceRanges: [], minBeds: 3, minBaths: 2, minSqft: 1500, maxSqft: 2500, minYear: null, propertyTypes: [] }), ...NO_EXTRAS };
  const fit = { mls: "1", status: "Active", price: 400000, listDate: null, address: "1 Main St", city: "Avondale", zip: "85323", county: "Maricopa", beds: 4, baths: 2.5, sqft: 2000, lotSqft: 7000, yearBuilt: 2005, subType: "Single Family - Detached", pool: false, dom: 1, remarks: "", office: "", latitude: null, longitude: null } as unknown as ListingFacts;
  it("keep homes inside max beds, baths, lot and sq ft", () => {
    expect(misfit(fit, { ...s0, bedsMax: 4, bathsMax: 3, lotMax: 8000 })).toBeNull();
  });
  it("drop homes over a cap", () => {
    expect(misfit({ ...fit, beds: 5 }, { ...s0, bedsMax: 4 })).toBe("beds");
    expect(misfit({ ...fit, baths: 3 }, { ...s0, bathsMax: 2.5 })).toBe("baths");
    expect(misfit({ ...fit, lotSqft: 12000 }, { ...s0, lotMax: 10000 })).toBe("lot");
    expect(misfit({ ...fit, sqft: 2600 }, s0)).toBe("sqft");
  });
});

describe("shared link opt-in", () => {
  const owner = { id: "g:1", name: "Ana Buyer", email: "ana@x.com", phone: "+16025550100", sendTo: { email: "ana.alt@x.com" }, members: [] } as unknown as HomeBuyer;
  it("knows the buyer by any of their phones or emails", () => {
    expect(whoIs(owner, { phone: "(602) 555-0100", email: "new@x.com" })).toBe("owner");
    expect(whoIs(owner, { phone: "4805550000", email: "ANA.ALT@x.com" })).toBe("owner");
  });
  it("treats anyone else as new, then finds them again", () => {
    expect(whoIs(owner, { phone: "4805550000", email: "sis@x.com" })).toBeNull();
    const m = newMember({ name: "Sis", phone: "4805550000", email: "sis@x.com", contactId: null });
    const b = { ...owner, members: [m] } as HomeBuyer;
    expect(whoIs(b, { phone: "+1 480 555 0000", email: "other@x.com" })).toBe(m);
  });
  it("keeps a member's hearts apart from the buyer's", () => {
    const m = newMember({ name: "Sis", phone: "4805550000", email: "sis@x.com", contactId: null });
    const b = { ...owner, saved: [], passed: [], events: [], members: [m] } as unknown as HomeBuyer;
    applyEvent(m, "123", "save");
    expect(m.saved).toEqual(["123"]);
    expect(b.saved).toEqual([]);
  });
});
