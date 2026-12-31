import { describe, expect, it } from "vitest";
import { calculateNetProceeds, DEFAULT_CALCULATOR_INPUTS, sanitizeCalculatorInputs } from "./calculator";

describe("cash vs listing calculator", () => {
  it("uses Maricopa-style defaults and returns both nets", () => {
    const result = calculateNetProceeds(DEFAULT_CALCULATOR_INPUTS);
    expect(result.listingSalePrice).toBe(425000);
    expect(result.listingCommission).toBe(Math.round(425000 * 0.055));
    expect(result.listingNet).toBeLessThan(result.listingSalePrice);
    expect(result.cashNet).toBeGreaterThan(0);
    expect(result.listingDays).toBeGreaterThan(result.cashDays);
  });

  it("lets holding costs and repairs change the listing net", () => {
    const base = calculateNetProceeds(DEFAULT_CALCULATOR_INPUTS);
    const heavier = calculateNetProceeds({ ...DEFAULT_CALCULATOR_INPUTS, repairs: 40000, monthsOnMarket: 6 });
    expect(heavier.listingNet).toBeLessThan(base.listingNet);
    expect(heavier.listingHolding).toBeGreaterThan(base.listingHolding);
  });

  it("clamps invalid inputs instead of producing NaN", () => {
    const sanitized = sanitizeCalculatorInputs({ homeValue: Number.NaN, commissionPct: 99, cashDays: -4 });
    expect(sanitized.homeValue).toBe(0);
    expect(sanitized.commissionPct).toBe(10);
    expect(sanitized.cashDays).toBe(1);
    const result = calculateNetProceeds({ homeValue: Number.NaN });
    expect(Number.isFinite(result.listingNet)).toBe(true);
    expect(Number.isFinite(result.cashNet)).toBe(true);
  });
});
