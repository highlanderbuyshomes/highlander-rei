import { describe, expect, it } from "vitest";
import type { NextRequest } from "next/server";
import { consentRecord, readConsent } from "./consent";

const req = { headers: new Headers({ "x-forwarded-for": "1.2.3.4, 5.6.7.8" }) } as unknown as NextRequest;

describe("consent", () => {
  it("only counts a checked box", () => {
    expect(readConsent({ smsConsent: "yes" })).toEqual({ texts: true, marketing: false });
    expect(readConsent({ smsConsent: "on", smsMarketing: true })).toEqual({ texts: false, marketing: false });
  });
  it("records what was agreed to, where and from which IP", () => {
    const line = consentRecord({ texts: true, marketing: true }, req, "/contact");
    expect(line).toContain("texts about their inquiry + marketing texts");
    expect(line).toContain("/contact");
    expect(line).toContain("IP 1.2.3.4");
    expect(consentRecord({ texts: false, marketing: false }, req, "/contact")).toContain("no texts");
  });
});
