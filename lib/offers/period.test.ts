import { describe, expect, it } from "vitest";
import { anchorOf, inWindow, windowOf } from "./period";

describe("offer periods", () => {
  const now = new Date("2026-12-30T05:00:00Z"); // Dec 29, 10 pm Arizona

  it("anchor on today's Arizona date", () => {
    expect(anchorOf(undefined, now).toISOString().slice(0, 10)).toBe("2026-12-29");
    expect(anchorOf("2026-03-04", now).toISOString().slice(0, 10)).toBe("2026-03-04");
    expect(anchorOf("junk", now).toISOString().slice(0, 10)).toBe("2026-12-29");
  });

  it("run weeks Monday to Sunday", () => {
    const w = windowOf("week", anchorOf("2026-12-29", now))!;
    expect(w.label).toBe("Dec 28 – Jan 3, 2027");
    expect(w.start.toISOString()).toBe("2026-12-28T07:00:00.000Z");
    expect(w.prev).toBe("2026-12-21");
    expect(w.next).toBe("2027-01-04");
  });

  it("step months and years", () => {
    const m = windowOf("month", anchorOf("2026-12-29", now))!;
    expect([m.label, m.prev, m.next]).toEqual(["Dec 2026", "2026-11-01", "2027-01-01"]);
    const y = windowOf("year", anchorOf("2026-12-29", now))!;
    expect([y.label, y.prev, y.next]).toEqual(["2026", "2025-01-01", "2027-01-01"]);
    expect(windowOf("all", now)).toBeNull();
  });

  it("count an offer by its Arizona date", () => {
    const m = windowOf("month", anchorOf("2026-12-01", now))!;
    expect(inWindow(new Date("2027-01-01T05:00:00Z"), m)).toBe(true); // Dec 31, 10 pm Arizona
    expect(inWindow(new Date("2027-01-01T08:00:00Z"), m)).toBe(false);
    expect(inWindow(new Date(), null)).toBe(true);
  });
});
