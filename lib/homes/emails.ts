import type { ListingFacts } from "./search";
import type { AgentBrand } from "./portal";

// Steven Culebro's home emails: a buyer's homes, one column, built for phones.

// stevenculebro.com: charcoal, off-white, sand, teal; Cormorant Garamond headings over DM Sans.
export const SC = { ink: "#1a1a1a", accent: "#4bb9d4", bg: "#f4f2ee", paper: "#fafaf8", line: "#e5e2dc", muted: "#6f6f6f", bar: "#222222" };
const SERIF = "'Cormorant Garamond',Georgia,'Times New Roman',serif";
const SANS = "'DM Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const LOGO = process.env.HOMES_LOGO_URL || "https://stevenculebro.com/newlogo.png";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const money = (n: number | null) => (n == null ? "" : `$${Math.round(n).toLocaleString("en-US")}`);
export const factsLine = (l: Pick<ListingFacts, "beds" | "baths" | "sqft">) =>
  [l.beds != null ? `${l.beds} bd` : null, l.baths != null ? `${l.baths} ba` : null, l.sqft ? `${l.sqft.toLocaleString("en-US")} sq ft` : null].filter(Boolean).join(" · ");

export type EmailHome = ListingFacts & { photo: string | null; url: string };

export function homesEmail(i: {
  brand: AgentBrand;
  firstName: string;
  kind: "welcome" | "alert" | "digest";
  searchTitle: string;
  homes: EmailHome[];
  total: number;
  link: string;
  test?: { buyerName: string };
}): { subject: string; html: string; text: string } {
  const n = i.homes.length;
  const subject = `${i.test ? "[Test] " : ""}${
    i.kind === "welcome" ? `${i.firstName}, your home search is ready` : i.kind === "digest" ? `${i.firstName}, your homes this week` : `${n} new ${n === 1 ? "home" : "homes"} for you${i.homes[0] ? ` in ${i.homes[0].city}` : ""}`
  }`;
  const intro =
    i.kind === "welcome"
      ? `I set up a private page with every home for sale that fits what you're looking for. It updates on its own, and I'll send you what's new twice a week.`
      : i.kind === "digest"
      ? `Here's where your search stands: ${i.total} ${i.total === 1 ? "home fits" : "homes fit"} right now. A few of the newest are below.`
      : `${n === 1 ? "A new home" : `${n} new homes`} just came on the market that ${n === 1 ? "fits" : "fit"} your search.`;

  const card = (h: EmailHome) => `
<tr><td style="padding:0 0 18px">
  <a href="${esc(h.url)}" style="text-decoration:none;color:${SC.ink};display:block">
    ${h.photo ? `<img src="${esc(h.photo)}" width="536" alt="${esc(h.address)}" style="display:block;width:100%;max-width:536px;height:auto;border:0">` : `<div style="height:140px;background:${SC.line}"></div>`}
    <div style="padding:14px 0 0">
      <div style="font-family:${SERIF};font-size:30px;line-height:1">${money(h.price)}</div>
      <div style="font-size:14px;color:${SC.ink};margin-top:8px">${esc(factsLine(h))}</div>
      <div style="font-size:14px;color:${SC.muted};margin-top:2px">${esc(h.address)}, ${esc(h.city)} ${esc(h.zip)}</div>
      ${h.office ? `<div style="font-size:11px;color:${SC.muted};margin-top:4px">Listing courtesy of ${esc(h.office)}</div>` : ""}
    </div>
  </a>
</td></tr>`;

  const contact = [i.brand.phone, i.brand.email].filter(Boolean).map(esc).join(" · ");
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;1,300&family=DM+Sans:wght@400;500&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:${SC.bg};font-family:${SANS};color:${SC.ink}">
${i.test ? `<div style="background:${SC.accent};color:#0a0e1a;font-size:13px;padding:10px 16px;text-align:center">Test copy: this is exactly what ${esc(i.test.buyerName)} would receive.</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SC.bg}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:584px">
  <tr><td style="background:${SC.paper};padding:20px 24px;border-bottom:1px solid ${SC.line}">
    <img src="${LOGO}" height="48" alt="${esc(i.brand.name)} Real Estate" style="display:inline-block;height:48px;width:auto;border:0;vertical-align:middle">
    <span style="display:inline-block;vertical-align:middle;margin-left:14px;padding-left:14px;border-left:1px solid ${SC.line};font-size:11px;letter-spacing:2px;color:${SC.ink}">${i.brand.brokerage ? esc(i.brand.brokerage.toUpperCase()) : "REALTOR®"}</span>
  </td></tr>
  <tr><td style="background:${SC.paper};padding:30px 24px 10px">
    <div style="font-size:11px;letter-spacing:2px;color:${SC.accent};text-transform:uppercase">&#8212;&#8212;&nbsp; ${i.kind === "welcome" ? "Your private home search" : i.kind === "digest" ? "Your homes this week" : "New on the market"}</div>
    <div style="font-family:${SERIF};font-size:38px;line-height:1.08;margin-top:12px">Hi ${esc(i.firstName)}, <em style="font-weight:300">${i.kind === "welcome" ? "welcome home." : "take a look."}</em></div>
    <p style="font-size:16px;line-height:1.6;margin:14px 0 6px;color:#3a3a3a">${intro}</p>
    <p style="font-size:12px;letter-spacing:1px;text-transform:uppercase;color:${SC.muted};margin:0 0 24px">Your search: ${esc(i.searchTitle)}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${i.homes.map(card).join("")}</table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:2px 0 22px">
      <a href="${esc(i.link)}" style="display:block;text-align:center;background:${SC.ink};color:#ffffff;text-decoration:none;font-size:13px;letter-spacing:2px;text-transform:uppercase;padding:18px 20px">${i.total > n ? `See all ${i.total} homes` : "Open my home search"}</a>
    </td></tr></table>
  </td></tr>
  <tr><td style="padding:18px 8px 0;font-size:14px;line-height:1.6;color:${SC.ink}">
    Want to see one in person? Just reply, or call or text me.<br>
    <strong>${esc(i.brand.name)}</strong>${contact ? `<br><span style="color:${SC.muted}">${contact}</span>` : ""}
  </td></tr>
  <tr><td style="padding:18px 8px 0;font-size:11px;line-height:1.5;color:${SC.muted}">
    Listing information is provided by the Arizona Regional Multiple Listing Service (ARMLS) and is deemed reliable but not guaranteed.
    You're getting this because you asked ${esc(i.brand.first)} for home alerts. Reply "stop" and I'll turn them off.
  </td></tr>
</table></td></tr></table></body></html>`;

  const text = [
    `Hi ${i.firstName},`,
    "",
    intro,
    `Your search: ${i.searchTitle}`,
    "",
    ...i.homes.map((h) => `${money(h.price)} · ${factsLine(h)}\n${h.address}, ${h.city} ${h.zip}\n${h.url}\n`),
    `${i.total > n ? `See all ${i.total} homes` : "Open my home search"}: ${i.link}`,
    "",
    `${i.brand.name}${i.brand.phone ? ` · ${i.brand.phone}` : ""}`,
    "Listing information provided by ARMLS, deemed reliable but not guaranteed.",
  ].join("\n");
  return { subject, html, text };
}
