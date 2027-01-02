import { describe, expect, it } from "vitest";
import { manualNumber, numberKey, parseNumberSettings, pickDefault, resolveSetting, suggestSetting } from "./number-roles";

describe("number roles", () => {
  it("keys numbers by their last 10 digits", () => expect(numberKey("+1 (480) 791-2957")).toBe("4807912957"));

  it("names GHL numbers from GHL's own names", () => {
    expect(suggestSetting("ghl", "Steven's buyer number")).toEqual({ label: "GHL Buyer Number", role: "buyers" });
    expect(suggestSetting("ghl", "Steven's Seller number")).toEqual({ label: "GHL Seller Number", role: "sellers" });
    expect(suggestSetting("ghl", "Text blast")).toEqual({ label: "Text Blast Number", role: "blast" });
    expect(suggestSetting("telnyx", "buyer")).toBeNull();
  });

  it("prefers a saved setting over the suggestion", () => {
    const saved = { "4807912957": { label: "Seller line", role: "sellers" as const } };
    expect(resolveSetting("telnyx", "+14807912957", saved)).toEqual({ label: "Seller line", role: "sellers" });
    expect(resolveSetting("ghl", "+16025550100", saved, "Steven's buyer number").label).toBe("GHL Buyer Number");
    expect(resolveSetting("telnyx", "+16025550100", null)).toEqual({ label: "Telnyx", role: null });
    expect(resolveSetting("telnyx", "+1 (480) 919-2344", null)).toEqual({ label: "Buyer iMessage Number", role: "buyers" });
    expect(resolveSetting("telnyx", "+14809192344", { "4809192344": { label: "FB line", role: "agents" } })).toEqual({ label: "FB line", role: "agents" });
  });

  it("reads the settings form", () => {
    const form: Record<string, string> = { "label:4807912957": "  Telnyx   Seller ", "role:4807912957": "sellers", "label:4807904067": "", "role:4807904067": "nope" };
    expect(parseNumberSettings(["+14807912957", "+14807904067"], (k) => form[k] ?? null)).toEqual({ "4807912957": { label: "Telnyx Seller", role: "sellers" } });
  });

  it("keeps hand-added numbers even when blank, and reads typed numbers", () => {
    expect(parseNumberSettings(["4805550100"], () => "", { "4805550100": { label: "x", role: null, manual: true } })).toEqual({ "4805550100": { label: "", role: null, manual: true } });
    expect(manualNumber("+1 (480) 555-0100")).toBe("4805550100");
    expect(manualNumber("555-0100")).toBeNull();
  });

  it("starts on the number for the audience", () => {
    const lines = [
      { id: "a", role: "sellers" as const },
      { id: "b", role: "blast" as const },
      { id: "c", role: null, disabled: "x" },
    ];
    expect(pickDefault(lines, "blast", "a")?.id).toBe("b");
    expect(pickDefault(lines, "blast", "b")?.id).toBe("b");
    expect(pickDefault(lines, "investors", "a")?.id).toBe("a");
    expect(pickDefault(lines, null, null)?.id).toBe("a");
  });
});
