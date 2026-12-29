import { describe, expect, it } from "vitest";
import { inBusinessHours, kindFor, nextStep, renderStep, SEQUENCES, stopReasonFor, type FollowUpState } from "./followup";

const start = "2026-12-28T17:00:00.000Z"; // Monday 10 am Arizona

describe("offer follow-ups", () => {
  it("pick the sequence by offer type", () => {
    expect(kindFor("mls_offer")).toBe("on_market");
    expect(kindFor("cash_offer")).toBe("direct_to_seller");
    expect(kindFor("flex_equity")).toBe("direct_to_seller");
  });

  it("send steps in order, each on its day", () => {
    const s: FollowUpState = { kind: "on_market", startedAt: start, sent: [] };
    const first = nextStep(s)!;
    expect(first.step.id).toBe("om-1");
    expect(first.dueAt.toISOString()).toBe("2026-12-29T17:00:00.000Z");
    const second = nextStep({ ...s, sent: [{ id: "om-1", at: start }] })!;
    expect(second.step.id).toBe("om-2");
    expect(second.index).toBe(1);
    const all = SEQUENCES.on_market.steps.map((x) => ({ id: x.id, at: start }));
    expect(nextStep({ ...s, sent: all })).toBeNull();
    expect(nextStep({ ...s, stoppedAt: start })).toBeNull();
  });

  it("only send during Arizona business hours on weekdays", () => {
    expect(inBusinessHours(new Date("2026-12-29T17:00:00Z"))).toBe(true); // Tue 10 am
    expect(inBusinessHours(new Date("2026-12-29T14:00:00Z"))).toBe(false); // Tue 7 am
    expect(inBusinessHours(new Date("2026-12-30T00:30:00Z"))).toBe(false); // Tue 5:30 pm
    expect(inBusinessHours(new Date("2027-01-02T18:00:00Z"))).toBe(false); // Saturday
  });

  it("stop once the offer moves on or there's no one to write to", () => {
    expect(stopReasonFor({ status: "sent", stage: "offer_made", email: "a@b.co" })).toBeNull();
    expect(stopReasonFor({ status: "sent", stage: "accepted", email: "a@b.co" })).toMatch(/past/);
    expect(stopReasonFor({ status: "signed", stage: "signed", email: "a@b.co" })).toMatch(/signed/);
    expect(stopReasonFor({ status: "void", stage: "offer_made", email: "a@b.co" })).toMatch(/voided/);
    expect(stopReasonFor({ status: "draft", stage: "offer_made", email: "" })).toMatch(/No email/);
  });

  it("fill in the email and drop an unused signing line", () => {
    const step = SEQUENCES.direct_to_seller.steps[0];
    const vars = { address: "123 Main St", name: "Pat", price: "$200,000", expires: "", signLink: "", sender: "Steven Culebro" };
    const plain = renderStep(step, vars);
    expect(plain.subject).toBe("Your offer for 123 Main St");
    expect(plain.text).toContain("Hi Pat,");
    expect(plain.text).not.toContain("sign it here");
    const withLink = renderStep(step, { ...vars, signLink: "https://highlanderrei.com/sign/abc" });
    expect(withLink.text).toContain("https://highlanderrei.com/sign/abc");
    expect(withLink.html).toContain('href="https://highlanderrei.com/sign/abc"');
    expect(renderStep(step, { ...vars, address: "<b>x</b>" }).html).not.toContain("<b>x</b>");
  });
});
