import type { ListingFacts } from "./search";
import type { AgentBrand } from "./portal";
import { factsLine } from "./format";

// Steven Culebro's home emails: one featured home and the link to the rest, built for phones.
// English by default; Spanish for buyers who came in through Spanish (Facebook) marketing.

// stevenculebro.com: charcoal, off-white, sand, teal; Cormorant Garamond headings over DM Sans.
export const SC = { ink: "#1a1a1a", accent: "#4bb9d4", bg: "#f4f2ee", paper: "#fafaf8", line: "#e5e2dc", muted: "#6f6f6f", bar: "#1a1a1a" };
const SANS = "'DM Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
// White marks on a dark bar, so they read in light and dark mode. Both load from stevenculebro.com
// (its /homes/… paths forward to this app's public/homes/).
const LOGO = process.env.HOMES_LOGO_URL || "https://stevenculebro.com/newlogo-white.png";
const EXP_LOGO = process.env.HOMES_BROKER_LOGO_URL || "https://stevenculebro.com/homes/brand/exp-realty-white.png";

export type Lang = "en" | "es";

/** Spanish for buyers whose GHL lead source or tags name Spanish marketing ("Facebook Spanish", "español"…). */
export function langOf(rec: { source?: string | null; tags?: string[] | null }): Lang {
  return [rec.source ?? "", ...(rec.tags ?? [])].some((v) => /spanish|espa[ñn]ol/i.test(v)) ? "es" : "en";
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const money = (n: number | null) => (n == null ? "" : `$${Math.round(n).toLocaleString("en-US")}`);
export { factsLine };

/** "3 rec. · 2 baños · 1,640 pies²" */
export const factsLineEs = (l: Pick<ListingFacts, "beds" | "baths" | "sqft">) =>
  [l.beds != null ? `${l.beds} rec.` : null, l.baths != null ? `${l.baths} ${l.baths === 1 ? "baño" : "baños"}` : null, l.sqft ? `${l.sqft.toLocaleString("en-US")} pies²` : null].filter(Boolean).join(" · ");

export type EmailHome = ListingFacts & { photo: string | null; url: string };
type Kind = "welcome" | "alert" | "digest";

const COPY = {
  en: {
    subject: (k: Kind, name: string, n: number, city?: string) =>
      k === "welcome" ? `${name}, your home search is ready` : k === "digest" ? `${name}, your homes this week` : `${n} new ${n === 1 ? "home" : "homes"} for you${city ? ` in ${city}` : ""}`,
    intro: (k: Kind, n: number) =>
      k === "welcome"
        ? "I made you a private page with the homes for sale that fit what you're looking for."
        : k === "digest"
        ? `Here's one of the newest homes for you.`
        : `${n === 1 ? "A new home" : `${n} new homes`} just came on the market for you.`,
    hi: (name: string) => `Hi ${name},`,
    facts: factsLine,
    courtesy: (o: string) => `Listing courtesy of ${o}`,
    oneClick: "You're just one click away from your dream home.",
    cta: (total: number, n: number) => (total > n ? `See all ${total} homes` : "Open my home search"),
    mls: "Listing information is provided by the Arizona Regional Multiple Listing Service (ARMLS) and is deemed reliable but not guaranteed.",
    why: (first: string) => `You're getting this because you asked ${first} for home alerts. Reply "stop" and I'll turn them off.`,
    mlsText: "Listing information provided by ARMLS, deemed reliable but not guaranteed.",
  },
  es: {
    subject: (k: Kind, name: string, n: number, city?: string) =>
      k === "welcome" ? `${name}, tu búsqueda de casas está lista` : k === "digest" ? `${name}, tus casas de esta semana` : `${n} ${n === 1 ? "casa nueva" : "casas nuevas"} para ti${city ? ` en ${city}` : ""}`,
    intro: (k: Kind, n: number) =>
      k === "welcome"
        ? "Te preparé una página privada con las casas en venta que se ajustan a lo que buscas."
        : k === "digest"
        ? "Esta es una de las casas más nuevas para ti."
        : `${n === 1 ? "Acaba de salir al mercado una casa nueva" : `Acaban de salir al mercado ${n} casas nuevas`} para ti.`,
    hi: (name: string) => `Hola ${name},`,
    facts: factsLineEs,
    courtesy: (o: string) => `Cortesía de ${o}`,
    oneClick: "Estás a un solo clic de la casa de tus sueños.",
    cta: (total: number, n: number) => (total > n ? `Ver las ${total} casas` : "Abrir mi búsqueda de casas"),
    mls: "La información de los listados la proporciona el Arizona Regional Multiple Listing Service (ARMLS) y se considera confiable, pero no está garantizada.",
    why: (first: string) => `Recibes este correo porque le pediste a ${first} alertas de casas. Responde "stop" y las desactivo.`,
    mlsText: "Información de ARMLS, se considera confiable pero no está garantizada.",
  },
};

export function homesEmail(i: {
  brand: AgentBrand;
  firstName: string;
  kind: Kind;
  /** Homes that fit; the first is the featured one. */
  homes: EmailHome[];
  /** How many fit in all ("new" count for alerts is `homes.length` as passed by the sender). */
  total: number;
  link: string;
  lang?: Lang;
  /** How many are new (alerts); defaults to the homes passed. */
  fresh?: number;
  test?: { buyerName: string };
}): { subject: string; html: string; text: string } {
  const t = COPY[i.lang ?? "en"];
  const n = i.fresh ?? i.homes.length;
  const feature = i.homes[0];
  const subject = `${i.test ? "[Test] " : ""}${t.subject(i.kind, i.firstName, n, feature?.city)}`;
  const intro = t.intro(i.kind, n);
  const cta = t.cta(i.total, feature ? 1 : 0);

  const contact = [i.brand.phone, i.brand.email].filter(Boolean).map(esc).join(" &middot; ");
  // The bar's color is also a background image: Gmail's dark mode recolors background colors, not images.
  const bar = `background-color:${SC.bar};background-image:linear-gradient(${SC.bar},${SC.bar})`;
  const html = `<!DOCTYPE html><html lang="${i.lang ?? "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${SC.bg};font-family:${SANS};color:${SC.ink}">
${i.test ? `<div style="background:${SC.accent};color:#0a0e1a;font-size:13px;padding:8px 16px;text-align:center">Test copy for ${esc(i.test.buyerName)}${i.lang === "es" ? " (Spanish)" : ""}</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SC.bg}"><tr><td align="center" style="padding:24px 12px 32px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:584px">
  <tr><td bgcolor="${SC.bar}" style="${bar};padding:18px 24px">
    <img src="${LOGO}" height="48" alt="${esc(i.brand.name)}" style="display:inline-block;height:48px;width:auto;border:0;vertical-align:middle">
    <span style="display:inline-block;width:1px;height:34px;background:#4a4a4a;vertical-align:middle;margin:0 16px"></span>
    <img src="${EXP_LOGO}" height="30" alt="${esc(i.brand.brokerage || "eXp Realty")}" style="display:inline-block;height:30px;width:auto;border:0;vertical-align:middle">
  </td></tr>
  <tr><td style="background:${SC.paper};padding:28px 24px 28px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
  <tr><td style="font-size:16px;line-height:1.55">
    <div style="font-weight:600">${t.hi(esc(i.firstName))}</div>
    <div style="margin-top:6px;color:#444444">${intro}</div>
  </td></tr>
  ${
    feature
      ? `<tr><td style="padding:22px 0 0">
    <a href="${esc(feature.url)}" style="text-decoration:none;color:${SC.ink};display:block">
      ${feature.photo ? `<img src="${esc(feature.photo)}" width="536" alt="${esc(feature.address)}" style="display:block;width:100%;max-width:536px;height:auto;border:0">` : ""}
      <div style="padding-top:12px;font-size:22px;font-weight:600">${money(feature.price)}</div>
      <div style="padding-top:2px;font-size:15px">${esc(t.facts(feature))}</div>
      <div style="padding-top:2px;font-size:14px;color:${SC.muted}">${esc(feature.address)}, ${esc(feature.city)}</div>
    </a>
  </td></tr>`
      : ""
  }
  <tr><td style="padding:26px 0 0;text-align:center">
    <div style="font-size:15px;color:#444444;margin-bottom:12px">${t.oneClick}</div>
    <a href="${esc(i.link)}" style="display:block;background:${SC.ink};color:#ffffff;text-decoration:none;font-size:16px;font-weight:600;padding:16px 20px">${cta}</a>
  </td></tr>
  </table>
  </td></tr>
  <tr><td style="padding:20px 8px 0;font-size:14px;line-height:1.5;color:#444444">
    ${esc(i.brand.name)}${contact ? `<br><span style="color:${SC.muted}">${contact}</span>` : ""}
  </td></tr>
  <tr><td style="padding:16px 8px 0;font-size:11px;line-height:1.5;color:#8a8a8a">
    ${feature?.office ? `${esc(t.courtesy(feature.office))}. ` : ""}${t.mls} ${esc(t.why(i.brand.first))}
  </td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    t.hi(i.firstName),
    "",
    intro,
    "",
    ...(feature ? [`${money(feature.price)} · ${t.facts(feature)}\n${feature.address}, ${feature.city}\n${feature.url}\n`] : []),
    t.oneClick,
    `${cta}: ${i.link}`,
    "",
    `${i.brand.name}${i.brand.phone ? ` · ${i.brand.phone}` : ""}`,
    t.mlsText,
  ].join("\n");
  return { subject, html, text };
}
