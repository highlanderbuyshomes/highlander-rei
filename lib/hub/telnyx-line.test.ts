import { describe, expect, it } from "vitest";
import { e164, hasRealLastName, lineFromMissedNote, parseIso, resolveLine, sameLine } from "./telnyx-line";

describe("Telnyx line helpers", () => {
  it("normalizes US numbers", () => {
    expect(e164("(480) 919-2344")).toBe("+14809192344");
    expect(e164("4809192344")).toBe("+14809192344");
    expect(e164("+14809192344")).toBe("+14809192344");
    expect(e164("123")).toBeNull();
  });

  it("treats the same line written two ways as one number", () => {
    expect(sameLine("+14809192344", "(480) 919-2344")).toBe(true);
    expect(sameLine("+14809192344", "+14807912957")).toBe(false);
  });

  it("reads a historical missed-call note", () => {
    expect(lineFromMissedNote("📞 Missed call to Facebook Deals Number · (480) 919-2344")).toBe("+14809192344");
    expect(resolveLine(null, "📞 Missed call to Facebook Deals Number · (480) 919-2344")).toBe("+14809192344");
    expect(resolveLine("+14807912957", "📞 Missed call to Facebook Deals Number · (480) 919-2344")).toBe("+14807912957");
  });

  it("knows when a last name is real", () => {
    expect(hasRealLastName("")).toBe(false);
    expect(hasRealLastName(null)).toBe(false);
    expect(hasRealLastName("4809192344")).toBe(false);
    expect(hasRealLastName("(480) 919-2344", "+14809192344")).toBe(false);
    expect(hasRealLastName("Lee")).toBe(true);
  });

  it("parses ISO timestamps", () => {
    expect(parseIso("2026-12-31T00:00:00.000Z")).toBe(Date.parse("2026-12-31T00:00:00.000Z"));
    expect(parseIso("yesterday")).toBeNull();
    expect(parseIso(1)).toBeNull();
  });
});
