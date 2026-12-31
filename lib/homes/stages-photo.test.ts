import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/hub/ghl-buyers", () => ({ buyersPipeline: vi.fn(), loadBuyerRecords: vi.fn() }));
vi.mock("@/lib/offers/aar-store", () => ({ loadAgent: vi.fn() }));
const { alertStages } = await import("./portal");
const { photoUrl, photoHostOk } = await import("./photo");

const names = ["New Leads 🔥", "Attempted Contact", "Contacted", "Booked Appointment 📅", "Appointment No Show", "Hot Leads 🔥", "Lender Hand Off", "Buyer Search", "Offers", "Under Contract", "Closed 🔔", "Nurture (6+ Months Out)", "Lost"];
const stages = names.map((name, position) => ({ id: `s${position}`, name, position }));

describe("Home alerts stages", () => {
  it("are Lender Hand Off through Under Contract", () => {
    expect(alertStages(stages).map((s) => s.name)).toEqual(["Lender Hand Off", "Buyer Search", "Offers", "Under Contract"]);
  });
  it("follow GHL's order, not the list's", () => {
    expect(alertStages([...stages].reverse()).map((s) => s.name)).toEqual(["Lender Hand Off", "Buyer Search", "Offers", "Under Contract"]);
  });
  it("none when the pipeline has no such stage", () => {
    expect(alertStages(stages.slice(0, 3))).toEqual([]);
  });
});

describe("photo links", () => {
  const src = "https://sparkmark-cdn.flexmls.cloud/e1/abc";
  it("go through the resizer for MLS photos only", () => {
    expect(photoUrl(src, 800)).toBe(`/homes/photo?w=800&u=${encodeURIComponent(src)}`);
    expect(photoUrl(src, 1200, "https://stevenculebro.com")).toMatch(/^https:\/\/stevenculebro\.com\/homes\/photo\?w=1200&u=/);
    expect(photoUrl("https://example.com/x.jpg", 800)).toBe("https://example.com/x.jpg");
  });
  it("refuse other hosts", () => {
    expect(photoHostOk("https://evil.example/flexmls.cloud")).toBe(false);
    expect(photoHostOk("http://sparkmark-cdn.flexmls.cloud/x")).toBe(false);
    expect(photoHostOk(src)).toBe(true);
  });
});
