import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS, NOTIFY_KINDS, allows, parsePrefs } from "./notify-prefs";

describe("notification preferences", () => {
  it("has the five kinds, all on by default, texts forwarded", () => {
    expect(NOTIFY_KINDS).toEqual(["lead", "move", "text", "call", "heart"]);
    expect(DEFAULT_PREFS).toEqual({ push: { lead: true, move: true, text: true, call: true, heart: true }, forwardTexts: true });
  });

  it("treats nothing saved as the defaults", () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs("junk")).toEqual(DEFAULT_PREFS);
  });

  it("keeps saved choices and fills in kinds added later", () => {
    expect(parsePrefs({ push: { text: false }, forwardTexts: false })).toEqual({ push: { lead: true, move: true, text: false, call: true, heart: true }, forwardTexts: false });
  });

  it("ignores non-boolean values", () => {
    expect(parsePrefs({ push: { lead: "no" }, forwardTexts: 0 })).toEqual(DEFAULT_PREFS);
  });

  it("allows an alert unless that kind is off; alerts without a kind always go", () => {
    const p = parsePrefs({ push: { move: false } });
    expect(allows(p, "move")).toBe(false);
    expect(allows(p, "lead")).toBe(true);
    expect(allows(p, undefined)).toBe(true);
  });
});
