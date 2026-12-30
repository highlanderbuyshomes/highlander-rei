import { loadAgent } from "@/lib/offers/aar-store";
import { loadBuyerRecords } from "@/lib/hub/ghl-buyers";
import type { DirectoryBuyer } from "@/lib/hub/buyer-directory";
import { searchFromBuyBox } from "./search";
import type { HomeBuyer } from "./store";

// Steven Culebro's brand for the retail home search, and the buyer records it reads.

export type AgentBrand = { name: string; first: string; phone: string; email: string; brokerage: string; license: string; initials: string };

export async function agentBrand(): Promise<AgentBrand> {
  const a = await loadAgent().catch(() => null);
  const name = a?.agentName?.trim() || "Steven Culebro";
  return {
    name,
    first: name.split(/\s+/)[0],
    phone: a?.agentPhone?.trim() ?? "",
    email: a?.agentEmail?.trim() ?? "",
    brokerage: a?.firmName?.trim() ?? "",
    license: a?.agentLicense?.trim() ?? "",
    initials: name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(),
  };
}

/** Where buyer links point. Set HOMES_BASE_URL to a Steven Culebro domain once it's connected. */
export function homesBase(): string {
  return (process.env.HOMES_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://highlanderrei.com").replace(/\/$/, "");
}

/** A buyer's page (or one home on it). `preview` links don't count as the buyer's visits: for you and test emails. */
export const homeLink = (b: Pick<HomeBuyer, "token">, mls?: string, preview = false) =>
  `${homesBase()}/homes/${b.token}${mls ? `/${encodeURIComponent(mls)}` : ""}${preview ? "?preview=1" : ""}`;

/** Buyers-pipeline records (retail and every other kind; callers filter). */
export async function buyerRecords(): Promise<DirectoryBuyer[]> {
  return (await loadBuyerRecords("buyers")).buyers;
}

export async function buyerRecord(id: string): Promise<DirectoryBuyer | null> {
  return (await buyerRecords()).find((b) => b.id === id) ?? null;
}

export const searchOf = searchFromBuyBox;

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || "there";
