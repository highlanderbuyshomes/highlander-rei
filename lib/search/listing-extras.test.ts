import { expect, test, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
const { agentsFrom } = await import("./listing-extras");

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
