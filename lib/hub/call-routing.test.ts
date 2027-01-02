import { describe, expect, it } from "vitest";
import { DEFAULT_GREETING, cleanRouting, clock, ringChain } from "./call-routing";

describe("cleanRouting", () => {
  it("has safe defaults for nothing stored", () => {
    const r = cleanRouting(null);
    expect(r).toMatchObject({ forward: [], ringSecs: 20, voicemail: { on: true, greeting: DEFAULT_GREETING, audioUrl: null }, drops: [] });
  });
  it("keeps valid forwarding numbers once each, at most five", () => {
    const r = cleanRouting({ forward: ["(602) 555-0101", "6025550101", "junk", "16025550102", "602-555-0103", "602 555 0104", "6025550105", "6025550106"] });
    expect(r.forward).toEqual(["+16025550101", "+16025550102", "+16025550103", "+16025550104", "+16025550105"]);
  });
  it("only allows the listed ring lengths", () => {
    expect(cleanRouting({ ringSecs: 25 }).ringSecs).toBe(25);
    expect(cleanRouting({ ringSecs: 90 }).ringSecs).toBe(20);
  });
  it("drops voicemail drops with no message, and non-https audio", () => {
    const r = cleanRouting({
      drops: [
        { id: "a", name: "Follow up", text: "Hey it's Steven", audioUrl: "http://x.test/a.mp3" },
        { id: "b", name: "Empty", text: "", audioUrl: null },
        { id: "c", name: "Recorded", text: "", audioUrl: "https://x.test/c.mp3" },
      ],
    });
    expect(r.drops.map((d) => [d.id, d.audioUrl])).toEqual([
      ["a", null],
      ["c", "https://x.test/c.mp3"],
    ]);
  });
  it("turns voicemail off only when told to", () => {
    expect(cleanRouting({ voicemail: { on: false } }).voicemail.on).toBe(false);
    expect(cleanRouting({ voicemail: {} }).voicemail.on).toBe(true);
  });
});

describe("ringChain", () => {
  it("rings the cell first, then each forward number, skipping repeats", () => {
    expect(ringChain("602-555-0100", ["+16025550101", "6025550100", "6025550102"])).toEqual(["+16025550100", "+16025550101", "+16025550102"]);
  });
  it("works with no cell saved", () => {
    expect(ringChain(null, ["6025550101"])).toEqual(["+16025550101"]);
  });
});

describe("clock", () => {
  it("formats seconds", () => {
    expect(clock(42)).toBe("0:42");
    expect(clock(125)).toBe("2:05");
  });
});
