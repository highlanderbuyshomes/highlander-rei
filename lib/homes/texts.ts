import { telnyxSms } from "@/lib/hub/text-lines";
import type { AgentBrand } from "./portal";

/** The text that carries a buyer's link, from Steven by name. No opt-out line: these buyers opted in (carriers still honor STOP). */
export function homesText(i: { brand: Pick<AgentBrand, "name" | "first" | "brokerage">; firstName: string; fresh: number; total: number; area: string; link: string; lang?: "en" | "es"; test?: { buyerName: string } }): string {
  const test = i.test ? `[Test of ${i.test.buyerName}'s text] ` : "";
  if (i.lang === "es") {
    const who = `${i.brand.first || i.brand.name}${i.brand.brokerage ? ` de ${i.brand.brokerage}` : ""}`;
    const where = i.area ? ` en ${i.area}` : "";
    const what =
      i.fresh > 0
        ? `${i.fresh === 1 ? "Acaba de salir al mercado 1 casa nueva" : `Acaban de salir al mercado ${i.fresh} casas nuevas`}${where} para ti.`
        : `${i.total} ${i.total === 1 ? "casa" : "casas"}${where} ${i.total === 1 ? "se ajusta" : "se ajustan"} a lo que buscas.`;
    return `${test}Hola ${i.firstName}, soy ${who}. ${what} Estás a un solo clic de la casa de tus sueños: ${i.link}`;
  }
  // First name only ("it's Steven with eXp Realty").
  const who = `${i.brand.first || i.brand.name}${i.brand.brokerage ? ` with ${i.brand.brokerage}` : ""}`;
  const where = i.area ? ` in ${i.area}` : "";
  const what =
    i.fresh > 0
      ? `${i.fresh} new ${i.fresh === 1 ? "home" : "homes"}${where} just hit the market for you.`
      : `${i.total} ${i.total === 1 ? "home" : "homes"}${where} ${i.total === 1 ? "fits" : "fit"} what you're looking for.`;
  return `${test}Hi ${i.firstName}, it's ${who}. ${what} You're just one click away from your dream home: ${i.link}`;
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
