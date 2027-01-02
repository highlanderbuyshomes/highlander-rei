import type { TextLine } from "@/lib/hub/text-lines";
import { EMPTY_AGENT, type OfferAgent } from "@/lib/offers/aar-values";
// Settings: team list, Boards & Signups, ARV accuracy run.
import type { HubSettings } from "@/lib/hub/settings";
import type { ArvAccuracySummary } from "@/lib/search/backtest";
import { TEAM } from "./team";

const DAY = 24 * 3600_000;

export const settingsTeam = TEAM.map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role }));

export const hubSettings: HubSettings = {
  ghl: { connected: true, missing: [] },
  pipelines: ["Sellers", "Buyers", "Agent Outreach", "Investors", "Dispo (old)"],
  pipelinesError: null,
  boardPipelines: { sellers: "Sellers" },
  dealUrl: "https://example.com/deals",
  origins: ["https://example.com"],
};

const stats = (n: number, medianMiss: number, bias: number) => ({ n, medianMiss, bias, within5: 38, within10: 64, within15: 81, p70: medianMiss * 1.6 });

export const arvSamples = [
  { id: "arv-1", address: "4512 N 32nd St", zip: "85018", status: "Closed", condition: "Remodeled", price: 512000, priceHigh: null, note: null },
  { id: "arv-2", address: "1847 E Baseline Rd", zip: "85204", status: "Closed", condition: "Clean", price: 365000, priceHigh: 375000, note: "Pool, no HOA" },
  { id: "arv-3", address: "9921 W Bell Rd", zip: "85382", status: "Pending", condition: "Remodeled", price: 449000, priceHigh: null, note: null },
];

export function arvRun(now: number): { createdAt: Date; summary: ArvAccuracySummary } {
  return {
    createdAt: new Date(now - 3 * DAY),
    summary: {
      ranAt: new Date(now - 3 * DAY).toISOString(),
      arv: { total: 412, overall: stats(412, 6.8, -1.2), tiers: { "<300k": stats(88, 8.1, -2.4), "300-450k": stats(190, 6.2, -0.8), "450-700k": stats(104, 6.9, 0.4), "700k+": stats(30, 9.7, 3.1) }, insideRangePct: 72 },
      asIs: { total: 655, overall: stats(655, 5.4, 0.6), tiers: { "<300k": stats(160, 6.0, 1.1), "300-450k": stats(301, 4.9, 0.3) }, insideRangePct: 77 },
      samples: arvSamples.map((s, i) => ({ ...s, estimate: Math.round(s.price * (1 + [0.031, -0.044, 0.012][i])), rangePct: 7, missPct: [3.1, -4.4, 1.2][i], counted: s.status === "Closed" })),
      pending: { under700: stats(54, 4.8, -2.0), over700: null },
    },
  };
}

/** Settings → Phone Numbers: sample lines (555 numbers, not real). */
export const settingsLines: TextLine[] = [
  { id: "t1", via: "telnyx", number: "+14805550101", label: "Buyer iMessage Number", role: "buyers" },
  { id: "t2", via: "telnyx", number: "+14805550102", label: "Seller Line", role: "sellers" },
  { id: "t3", via: "telnyx", number: "+14805550103", label: "Home Alerts", role: null },
  { id: "g1", via: "ghl", number: "+16235550104", label: "GHL Agent Number", role: "agents", sourceName: "Agents" },
];

/** Settings → Offer Forms: a filled-in sample agent. */
export const offerAgent: OfferAgent = {
  ...EMPTY_AGENT,
  agentName: "Sample Agent", agentMls: "SA123", agentLicense: "SA000000", agentPhone: "(480) 555-0199", agentEmail: "agent@example.com",
  firmName: "Sample Realty", firmMls: "SR1", firmLicense: "LC000000", firmStreet: "100 Main St", firmCity: "Phoenix", firmZip: "85004",
};
