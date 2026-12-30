import type { ListingFacts } from "./search";
import type { AgentBrand } from "./portal";

// Steven Culebro's home emails: a buyer's homes, one column, built for phones.

export const SC = { ink: "#1b2a41", accent: "#a8834f", bg: "#f5f2ec", line: "#e6e0d6", muted: "#6b6f76" };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const money = (n: number | null) => (n == null ? "" : `$${Math.round(n).toLocaleString("en-US")}`);
export const factsLine = (l: Pick<ListingFacts, "beds" | "baths" | "sqft">) =>
  [l.beds != null ? `${l.beds} bd` : null, l.baths != null ? `${l.baths} ba` : null, l.sqft ? `${l.sqft.toLocaleString("en-US")} sq ft` : null].filter(Boolean).join(" · ");

export type EmailHome = ListingFacts & { photo: string | null; url: string };

export function homesEmail(i: {
  brand: AgentBrand;
  firstName: string;
  kind: "welcome" | "alert";
  searchTitle: string;
  homes: EmailHome[];
  total: number;
  link: string;
  test?: { buyerName: string };
}): { subject: string; html: string; text: string } {
  const n = i.homes.length;
  const subject = `${i.test ? "[Test] " : ""}${
    i.kind === "welcome" ? `${i.firstName}, your home search is ready` : `${n} new ${n === 1 ? "home" : "homes"} for you${i.homes[0] ? ` in ${i.homes[0].city}` : ""}`
  }`;
  const intro =
    i.kind === "welcome"
      ? `I set up a private page with every home for sale that fits what you're looking for. It updates on its own, and I'll email you when something new hits the market.`
      : `${n === 1 ? "A new home" : `${n} new homes`} just came on the market that ${n === 1 ? "fits" : "fit"} your search.`;

  const card = (h: EmailHome) => `
<tr><td style="padding:0 0 18px">
  <a href="${esc(h.url)}" style="text-decoration:none;color:${SC.ink};display:block">
    ${h.photo ? `<img src="${esc(h.photo)}" width="536" alt="${esc(h.address)}" style="display:block;width:100%;max-width:536px;height:auto;border-radius:12px;border:0">` : `<div style="height:140px;border-radius:12px;background:${SC.line}"></div>`}
    <div style="padding:12px 2px 0">
      <div style="font-size:22px;font-weight:700;letter-spacing:-0.3px">${money(h.price)}</div>
      <div style="font-size:14px;color:${SC.ink};margin-top:3px">${esc(factsLine(h))}</div>
      <div style="font-size:14px;color:${SC.muted};margin-top:2px">${esc(h.address)}, ${esc(h.city)} ${esc(h.zip)}</div>
      ${h.office ? `<div style="font-size:11px;color:${SC.muted};margin-top:4px">Listing courtesy of ${esc(h.office)}</div>` : ""}
    </div>
  </a>
</td></tr>`;

  const contact = [i.brand.phone, i.brand.email].filter(Boolean).map(esc).join(" · ");
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${SC.bg};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${SC.ink}">
${i.test ? `<div style="background:#fff4d6;color:#7a5a00;font-size:13px;padding:10px 16px;text-align:center">Test copy: this is exactly what ${esc(i.test.buyerName)} would receive.</div>` : ""}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${SC.bg}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:584px">
  <tr><td style="padding:0 4px 18px">
    <div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;letter-spacing:3px;color:${SC.ink}">STEVEN CULEBRO</div>
    <div style="font-size:11px;letter-spacing:2px;color:${SC.accent};margin-top:3px">REALTOR®${i.brand.brokerage ? ` · ${esc(i.brand.brokerage.toUpperCase())}` : ""}</div>
  </td></tr>
  <tr><td style="background:#ffffff;border-radius:16px;padding:24px 24px 8px">
    <div style="font-size:24px;font-weight:700;letter-spacing:-0.4px;line-height:1.25">Hi ${esc(i.firstName)},</div>
    <p style="font-size:16px;line-height:1.55;margin:10px 0 6px">${intro}</p>
    <p style="font-size:13px;color:${SC.muted};margin:0 0 20px">Your search: ${esc(i.searchTitle)}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${i.homes.map(card).join("")}</table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="padding:2px 0 22px">
      <a href="${esc(i.link)}" style="display:block;text-align:center;background:${SC.ink};color:#ffffff;text-decoration:none;font-size:16px;font-weight:600;padding:16px 20px;border-radius:12px">${i.total > n ? `See all ${i.total} homes` : "Open my home search"}</a>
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
