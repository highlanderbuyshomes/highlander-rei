import { telnyxSms } from "@/lib/hub/text-lines";
import type { AgentBrand } from "./portal";

/** The text that carries a buyer's link: from Steven by name, with the opt-out line carriers expect. */
export function homesText(i: { brand: Pick<AgentBrand, "name" | "brokerage">; firstName: string; fresh: number; total: number; area: string; link: string; test?: { buyerName: string } }): string {
  const who = `${i.brand.name}${i.brand.brokerage ? ` with ${i.brand.brokerage}` : ""}`;
  const where = i.area ? ` in ${i.area}` : "";
  const what =
    i.fresh > 0
      ? `${i.fresh} new ${i.fresh === 1 ? "home" : "homes"}${where} just hit the market for your search`
      : `${i.total} ${i.total === 1 ? "home" : "homes"}${where} ${i.total === 1 ? "fits" : "fit"} your search right now`;
  return `${i.test ? `[Test of ${i.test.buyerName}'s text] ` : ""}Hi ${i.firstName}, it's ${who}. ${what}: ${i.link} Reply STOP to opt out.`;
}

/** The first city/county of the search, for the text ("in Avondale"). */
export const areaOf = (s: { cities: string[]; counties: string[] }) => s.cities[0] ?? (s.counties[0] ? `${s.counties[0]} County` : "");

export const smsNumber = (p: string) => {
  const d = p.replace(/\D/g, "");
  return d.length === 10 ? `+1${d}` : d.length === 11 && d.startsWith("1") ? `+${d}` : null;
};

export async function textHomes(from: string, to: string, text: string): Promise<void> {
  const num = smsNumber(to);
  if (!num) throw new Error("No mobile number for this buyer.");
  await telnyxSms(from, num, text);
}
