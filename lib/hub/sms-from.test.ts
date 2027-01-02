import { describe, expect, it } from "vitest";
import { addSent, chooseFrom, pipelineNumber } from "./sms-from";

const lines = [
  { number: "+16025550101", label: "GHL Buyer Number" },
  { number: "+16025550102", label: "Facebook IG Meta Leads" },
];

describe("chooseFrom", () => {
  it("defaults to the pipeline number", () => {
    expect(chooseFrom({ lines, pipeline: "+16025550101" })).toBe("+16025550101");
  });
  it("uses the contact's saved number over the pipeline", () => {
    expect(chooseFrom({ lines, pipeline: "+16025550101", saved: "+16025550102" })).toBe("+16025550102");
  });
  it("uses a one-text pick over both, matching however it's written", () => {
    expect(chooseFrom({ lines, pipeline: "+16025550101", saved: "+16025550101", once: "(602) 555-0102" })).toBe("+16025550102");
  });
  it("ignores a pick that isn't one of our numbers", () => {
    expect(chooseFrom({ lines, pipeline: "+16025550101", saved: "+14805559999" })).toBe("+16025550101");
  });
  it("is null with no pipeline number, so GHL picks", () => {
    expect(chooseFrom({ lines })).toBeNull();
  });
});

describe("pipelineNumber", () => {
  it("is the number set to the board's audience", () => {
    const withRoles = [
      { number: "+16025550101", role: "sellers" },
      { number: "+16025550102", role: "buyers" },
    ];
    expect(pipelineNumber(withRoles, "buyers")).toBe("+16025550102");
    expect(pipelineNumber(withRoles, "agents")).toBeNull();
  });
});

describe("addSent", () => {
  it("keeps only the newest 300", () => {
    let m: Record<string, string> = {};
    for (let i = 0; i < 305; i++) m = addSent(m, `m${i}`, "+16025550101");
    expect(Object.keys(m)).toHaveLength(300);
    expect(m.m0).toBeUndefined();
    expect(m.m304).toBe("+16025550101");
  });
});
