import { loadAgent } from "@/lib/offers/aar-store";
import { buyersPipeline, loadBuyerRecords } from "@/lib/hub/ghl-buyers";
import type { DirectoryBuyer } from "@/lib/hub/buyer-directory";
import { searchFromBuyBox } from "./search";
import { extrasOf, type HomeBuyer, type HomeSearch } from "./store";

// Steven Culebro's brand for the retail home search, and the buyer records it reads.

export type AgentBrand = { name: string; first: string; phone: string; email: string; brokerage: string; license: string; initials: string };

/** "2134793113" → "(213) 479-3113". */
export function prettyPhone(p: string): string {
  const d = p.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  return d.length === 10 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` : p.trim();
}

/**
 * Steven Culebro as retail buyers see him (pages and emails). The phone is stevenculebro.com's public line,
 * not the offer-writing agent phone in Settings; HOMES_AGENT_PHONE overrides it.
 */
export async function agentBrand(): Promise<AgentBrand> {
  const a = await loadAgent().catch(() => null);
  const name = a?.agentName?.trim() || "Steven Culebro";
  return {
    name,
    first: name.split(/\s+/)[0],
    phone: prettyPhone(process.env.HOMES_AGENT_PHONE || "(602) 780-1049"),
    email: a?.agentEmail?.trim() ?? "",
    // Buyers see "eXp Realty", not the legal "eXp Realty LLC" the offers use.
    brokerage: (a?.firmName ?? "").replace(/,?\s*L\.?L\.?C\.?\s*$/i, "").trim(),
    license: a?.agentLicense?.trim() ?? "",
    initials: name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(),
  };
}

/** Where buyer links point: stevenculebro.com, whose vercel.json forwards /homes/… and /_next/… to this app. */
export function homesBase(): string {
  return (process.env.HOMES_BASE_URL || "https://stevenculebro.com").replace(/\/$/, "");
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

/** The buyer's search: the GHL buy box plus the must-haves saved on their page. */
export const searchOf = (rec: DirectoryBuyer, b?: Pick<HomeBuyer, "extras"> | null): HomeSearch => ({ ...searchFromBuyBox(rec), ...extrasOf(b) });

type Stage = { id: string; name: string; position?: number };

/**
 * The Buyers-pipeline stages that get a home page and alerts: Lender Hand Off and everything after it, up to
 * (not including) Closed, Nurture and Lost. Leads still being contacted aren't shown.
 */
export function alertStages(stages: Stage[]): Stage[] {
  const ordered = [...stages].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const start = ordered.findIndex((s) => /lender/i.test(s.name));
  const from = start === -1 ? ordered.findIndex((s) => /buyer search/i.test(s.name)) : start;
  if (from === -1) return [];
  const out: Stage[] = [];
  for (const s of ordered.slice(from)) {
    if (/closed|nurture|lost|dead/i.test(s.name)) break;
    out.push(s);
  }
  return out;
}

/** Buyers in those stages: the only ones Home alerts lists or emails (emails also need an area in the buy box). */
export async function alertBuyerRecords(): Promise<(DirectoryBuyer & { stageName: string })[]> {
  const [records, pipeline] = await Promise.all([buyerRecords(), buyersPipeline("buyers").catch(() => null)]);
  const stages = new Map(alertStages(pipeline?.stages ?? []).map((s) => [s.id, s.name]));
  return records
    // Buyers with no area yet are listed too, so their buy box can be filled in on Home alerts (the page marks
    // them; alerts and links wait until there's a city, county or ZIP, and runHomeAlerts checks it again).
    .filter((r) => r.stageId && stages.has(r.stageId))
    .map((r) => ({ ...r, stageName: stages.get(r.stageId!)! }));
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || "there";
