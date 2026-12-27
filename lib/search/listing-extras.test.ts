import { expect, test, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
const { agentsFrom, loanLines, mortgageFrom } = await import("./listing-extras");

test("listing and co-listing agents, direct phone first", () => {
  const agents = agentsFrom({
    ListAgentFullName: "Dana Smith", ListAgentDirectPhone: "480-555-0101", ListAgentOfficePhone: "480-555-0199", ListOfficeName: "HomeSmart",
    CoListAgentFirstName: "Lee", CoListAgentLastName: "Wong", CoListOfficePhone: "602-555-0102", ListAgentEmail: "dana@x.com",
  });
  expect(agents).toEqual([
    { role: "Listing agent", name: "Dana Smith", phone: "480-555-0101", email: "dana@x.com", office: "HomeSmart" },
    { role: "Co-listing agent", name: "Lee Wong", phone: "602-555-0102", email: null, office: null },
  ]);
  expect(agentsFrom({ ListPrice: 1 })).toEqual([]);
});

test("loan fields are picked out and labelled; agent and buyer fields are not", () => {
  const lines = loanLines({ ExistingFirstLoanType: "Conventional", AssumableYN: true, BuyerFinancing: "Cash", ListAgentFullName: "x", City: "Mesa", openMortgageBalance: 210000 }, "MLS");
  expect(lines.map((l) => l.label)).toEqual(["Existing First Loan Type", "Assumable YN", "Open Mortgage Balance"]);
  expect(lines[1].value).toBe("Yes");
});

test("owed = value − equity; 100% equity is free and clear", () => {
  expect(mortgageFrom(400_000, 150_000, null, [])).toMatchObject({ estimatedOwed: 250_000, freeAndClear: false });
  expect(mortgageFrom(400_000, null, 25, [])).toMatchObject({ estimatedEquity: 100_000, estimatedOwed: 300_000 });
  expect(mortgageFrom(400_000, 400_000, 100, [])).toMatchObject({ estimatedOwed: 0, freeAndClear: true });
  expect(mortgageFrom(null, null, null, [])).toMatchObject({ estimatedOwed: null, freeAndClear: null });
});
