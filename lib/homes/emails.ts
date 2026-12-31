import type { ListingFacts } from "./search";
import type { AgentBrand } from "./portal";
import { factsLine } from "./format";

// Steven Culebro's home emails: one featured home and the link to the rest, built for phones.
// English by default; Spanish for buyers who came in through Spanish (Facebook) marketing.

// stevenculebro.com: charcoal, off-white, sand, teal; Cormorant Garamond headings over DM Sans.
export const SC = { ink: "#1a1a1a", accent: "#4bb9d4", bg: "#f4f2ee", paper: "#fafaf8", line: "#e5e2dc", muted: "#6f6f6f", bar: "#1a1a1a" };
const SERIF = "'Cormorant Garamond',Georgia,'Times New Roman',serif";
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
    intro: (k: Kind, n: number, total: number) =>
      k === "welcome"
        ? "I set up a private page with every home for sale that fits what you're looking for. It updates on its own, and I'll send you what's new twice a week."
        : k === "digest"
        ? `Here's where your search stands: ${total} ${total === 1 ? "home fits" : "homes fit"} right now. Here's one of the newest.`
        : `${n === 1 ? "A new home" : `${n} new homes`} just came on the market that ${n === 1 ? "fits" : "fit"} your search.${n > 1 ? " Here's the newest." : ""}`,
    kicker: (k: Kind) => (k === "welcome" ? "Your private home search" : k === "digest" ? "Your homes this week" : "New on the market"),
    hi: (name: string, k: Kind) => `Hi ${name}, <em style="font-weight:300">${k === "welcome" ? "welcome home." : "take a look."}</em>`,
    search: "Your search",
    facts: factsLine,
    courtesy: (o: string) => `Listing courtesy of ${o}`,
    oneClick: "You're just one click away from your dream home.",
    cta: (total: number, n: number) => (total > n ? `See all ${total} homes` : "Open my home search"),
    contact: "Want to see one in person? Just reply, or call or text me.",
    mls: "Listing information is provided by the Arizona Regional Multiple Listing Service (ARMLS) and is deemed reliable but not guaranteed.",
    why: (first: string) => `You're getting this because you asked ${first} for home alerts. Reply "stop" and I'll turn them off.`,
    mlsText: "Listing information provided by ARMLS, deemed reliable but not guaranteed.",
  },
  es: {
    subject: (k: Kind, name: string, n: number, city?: string) =>
      k === "welcome" ? `${name}, tu búsqueda de casas está lista` : k === "digest" ? `${name}, tus casas de esta semana` : `${n} ${n === 1 ? "casa nueva" : "casas nuevas"} para ti${city ? ` en ${city}` : ""}`,
    intro: (k: Kind, n: number, total: number) =>
      k === "welcome"
        ? "Preparé una página privada con todas las casas en venta que se ajustan a lo que buscas. Se actualiza sola, y te enviaré lo nuevo dos veces por semana."
        : k === "digest"
        ? `Así va tu búsqueda: ${total} ${total === 1 ? "casa se ajusta" : "casas se ajustan"} a lo que buscas ahora mismo. Esta es una de las más nuevas.`
        : `${n === 1 ? "Acaba de salir al mercado una casa nueva que se ajusta" : `Acaban de salir al mercado ${n} casas nuevas que se ajustan`} a tu búsqueda.${n > 1 ? " Esta es la más nueva." : ""}`,
    kicker: (k: Kind) => (k === "welcome" ? "Tu búsqueda privada de casas" : k === "digest" ? "Tus casas de esta semana" : "Nuevo en el mercado"),
    hi: (name: string, k: Kind) => `Hola ${name}, <em style="font-weight:300">${k === "welcome" ? "tu nuevo hogar te espera." : "échale un vistazo."}</em>`,
    search: "Tu búsqueda",
    facts: factsLineEs,
    courtesy: (o: string) => `Cortesía de ${o}`,
    oneClick: "Estás a un solo clic de la casa de tus sueños.",
    cta: (total: number, n: number) => (total > n ? `Ver las ${total} casas` : "Abrir mi búsqueda de casas"),
    contact: "¿Quieres ver alguna en persona? Solo responde a este correo, o llámame o mándame un mensaje.",
    mls: "La información de los listados la proporciona el Arizona Regional Multiple Listing Service (ARMLS) y se considera confiable, pero no está garantizada.",
    why: (first: string) => `Recibes este correo porque le pediste a ${first} alertas de casas. Responde "stop" y las desactivo.`,
    mlsText: "Información de ARMLS, se considera confiable pero no está garantizada.",
  },
};

export function homesEmail(i: {
  brand: AgentBrand;
  firstName: string;
  kind: Kind;
  searchTitle: string;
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
  const intro = t.intro(i.kind, n, i.total);
  const cta = t.cta(i.total, feature ? 1 : 0);

  const card = (h: EmailHome) => `
<tr><td style="padding:0 0 8px">
  <a href="${esc(h.url)}" style="text-decoration:none;color:${SC.ink};display:block">
    ${h.photo ? `<img src="${esc(h.photo)}" width="536" alt="${esc(h.address)}" style="display:block;width:100%;max-width:536px;height:auto;border:0">` : `<div style="height:140px;background:${SC.line}"></div>`}
    <div style="padding:14px 0 0">
      <div style="font-family:${SERIF};font-size:30px;line-height:1">${money(h.price)}</div>
      <div style="font-size:14px;color:${SC.ink};margin-top:8px">${esc(t.facts(h))}</div>
      <div style="font-size:14px;color:${SC.muted};margin-top:2px">${esc(h.address)}, ${esc(h.city)} ${esc(h.zip)}</div>
      ${h.office ? `<div style="font-size:11px;color:${SC.muted};margin-top:4px">${esc(t.courtesy(h.office))}</div>` : ""}
    </div>
  </a>
</td></tr>`;

  const contact = [i.brand.phone, i.brand.email].filter(Boolean).map(esc).join(" · ");
  // The bar's color is also a background image: Gmail's dark mode recolors background colors, not images.
  const bar = `background-color:${SC.bar};background-image:linear-gradient(${SC.bar},${SC.bar})`;
  const html = `<!DOCTYPE html><html lang="${i.lang ?? "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>${esc(subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;1,300&family=DM+Sans:wght@400;500&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:${SC.bg};font-family:${SANS};color:${SC.ink}">
${i.test ? `<div style="background:${SC.accent};color:#0a0e1a;font-size:13px;padding:10px 16px;text-align:center">Test copy: this is exactly what ${esc(i.test.buyerName)} would receive${i.lang === "es" ? " (in Spanish)" : ""}.</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SC.bg}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:584px">
  <tr><td bgcolor="${SC.bar}" style="${bar};padding:18px 24px">
    <img src="${LOGO}" height="48" alt="${esc(i.brand.name)} Real Estate" style="display:inline-block;height:48px;width:auto;border:0;vertical-align:middle">
    <span style="display:inline-block;width:1px;height:34px;background:#4a4a4a;vertical-align:middle;margin:0 16px"></span>
    <img src="${EXP_LOGO}" height="30" alt="${esc(i.brand.brokerage || "eXp Realty")}" style="display:inline-block;height:30px;width:auto;border:0;vertical-align:middle">
  </td></tr>
  <tr><td style="background:${SC.paper};padding:30px 24px 10px">
    <div style="font-size:11px;letter-spacing:2px;color:${SC.accent};text-transform:uppercase">&#8212;&#8212;&nbsp; ${t.kicker(i.kind)}</div>
    <div style="font-family:${SERIF};font-size:38px;line-height:1.08;margin-top:12px">${t.hi(esc(i.firstName), i.kind)}</div>
    <p style="font-size:16px;line-height:1.6;margin:14px 0 6px;color:#3a3a3a">${intro}</p>
    <p style="font-size:12px;letter-spacing:1px;text-transform:uppercase;color:${SC.muted};margin:0 0 24px">${t.search}: ${esc(i.searchTitle)}</p>
    ${feature ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${card(feature)}</table>` : ""}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:14px 0 24px">
      <div style="font-family:${SERIF};font-size:24px;line-height:1.2;text-align:center;margin:0 0 14px"><em style="font-weight:300">${t.oneClick}</em></div>
      <a href="${esc(i.link)}" style="display:block;text-align:center;background:${SC.ink};color:#ffffff;text-decoration:none;font-size:13px;letter-spacing:2px;text-transform:uppercase;padding:18px 20px">${cta}</a>
    </td></tr></table>
  </td></tr>
  <tr><td style="padding:18px 8px 0;font-size:14px;line-height:1.6;color:${SC.ink}">
    ${t.contact}<br>
    <strong>${esc(i.brand.name)}</strong>${contact ? `<br><span style="color:${SC.muted}">${contact}</span>` : ""}
  </td></tr>
  <tr><td style="padding:18px 8px 0;font-size:11px;line-height:1.5;color:${SC.muted}">
    ${t.mls}
    ${esc(t.why(i.brand.first))}
  </td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    i.lang === "es" ? `Hola ${i.firstName},` : `Hi ${i.firstName},`,
    "",
    intro,
    `${t.search}: ${i.searchTitle}`,
    "",
    ...(feature ? [`${money(feature.price)} · ${t.facts(feature)}\n${feature.address}, ${feature.city} ${feature.zip}\n${feature.url}\n`] : []),
    t.oneClick,
    `${cta}: ${i.link}`,
    "",
    `${i.brand.name}${i.brand.phone ? ` · ${i.brand.phone}` : ""}`,
    t.mlsText,
  ].join("\n");
  return { subject, html, text };
}
