import { describe, expect, it } from "vitest";
import { isStartText, isStopText } from "./sms-optout";

describe("opt-out keywords", () => {
  it("reads STOP and its kin as the whole text", () => {
    for (const t of ["STOP", "stop", " Stop. ", "UNSUBSCRIBE", "Cancel!", "opt out", "STOPALL"]) expect(isStopText(t)).toBe(true);
  });
  it("leaves ordinary texts alone", () => {
    for (const t of ["Please stop by the house", "don't stop", "end of month works", "Hey"]) expect(isStopText(t)).toBe(false);
  });
  it("reads START as opting back in", () => {
    expect(isStartText("START")).toBe(true);
    expect(isStartText("unstop")).toBe(true);
    expect(isStartText("start the offer")).toBe(false);
  });
});
