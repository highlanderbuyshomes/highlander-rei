/**
 * E-Sign emails: the signature request each signer gets, and the executed copy sent when everyone has signed.
 * Table layout and inline styles so they render the same in Gmail, Outlook and Apple Mail.
 */

const GREEN = "#047c43";
const INK = "#0f1a14";
const MUTED = "#5f6b64";
const LINE = "#e4e8e5";
const CANVAS = "#f3f5f3";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const firstName = (name: string) => name.trim().split(/[\s,]+/)[0] || "there";

export type EmailSender = { name: string; company: string; phone: string; email: string };

function shell(base: string, preheader: string, body: string, footer: string) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:${CANVAS};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${CANVAS}"><tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:${INK}">
<tr><td style="padding:0 4px 18px"><img src="${base}/brand/highlanderrei-logo.png" width="150" height="37" alt="Highlander REI" style="display:block;border:0;width:150px;height:auto"></td></tr>
<tr><td style="background:#ffffff;border:1px solid ${LINE};border-radius:16px;overflow:hidden">${body}</td></tr>
<tr><td style="padding:18px 8px 0;text-align:center;font-size:11px;line-height:1.6;color:#8a948e">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

const button = (href: string, label: string) => `<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" bgcolor="${GREEN}" style="border-radius:10px">
<a href="${esc(href)}" target="_blank" style="display:block;padding:15px 18px;border-radius:10px;background:${GREEN};color:#ffffff;font-size:15px;font-weight:700;text-align:center;text-decoration:none">${label}</a></td></tr></table>`;

const detailRows = (rows: [string, string][]) =>
  rows
    .filter(([, v]) => v.trim())
    .map(([k, v], i) => `<tr><td style="padding:9px 0;${i ? `border-top:1px solid ${LINE};` : ""}font-size:13px;color:${MUTED};width:42%">${esc(k)}</td><td style="padding:9px 0;${i ? `border-top:1px solid ${LINE};` : ""}font-size:13px;color:${INK};font-weight:600;text-align:right">${esc(v)}</td></tr>`)
    .join("");

export type SignRequestInput = {
  base: string;
  signerName: string;
  /** What they sign as, e.g. "Seller 1" or "Buyer 2". */
  role?: string;
  typeLabel: string;
  address: string;
  /** Shown in the summary box, e.g. Offer price, Buyer, Close of escrow. Blank values are skipped. */
  details: [string, string][];
  /** The forms in the packet, e.g. ["Purchase Contract", "Seller Compensation"]. */
  documents?: string[];
  pages?: number;
  url: string;
  sender: EmailSender;
};

export function signRequestEmail(i: SignRequestInput): { subject: string; html: string; text: string } {
  const subject = `Signature requested: ${i.typeLabel} for ${i.address}`;
  const minutes = i.pages ? Math.max(2, Math.round(i.pages / 4)) : 0;
  const steps = [
    "Open the document and review every page",
    "Tap each highlighted box to sign, initial or date",
    "Finish, and you'll get a fully signed copy by email",
  ];
  const docs = i.documents?.length
    ? `<p style="margin:16px 0 0;font-size:12px;line-height:1.6;color:${MUTED}"><strong style="color:${INK}">Included:</strong> ${i.documents.map(esc).join(" · ")}${i.pages ? ` · ${i.pages} pages` : ""}</p>`
    : "";
  const who = [i.sender.name, i.sender.company].filter(Boolean).map(esc).join(" · ");
  const contact = [i.sender.phone, i.sender.email].filter(Boolean).map(esc).join(" · ");
  const body = `
<div style="height:4px;background:${GREEN}"></div>
<div style="padding:28px 26px 8px">
  <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${GREEN}">Signature requested${i.role ? ` · ${esc(i.role)}` : ""}</div>
  <h1 style="margin:12px 0 8px;font-size:24px;line-height:1.25;letter-spacing:-.3px;color:${INK}">Hi ${esc(firstName(i.signerName))}, your ${esc(i.typeLabel.toLowerCase())} is ready to sign</h1>
  <p style="margin:0;font-size:14px;line-height:1.65;color:${MUTED}">${who ? `${who} sent you` : "You've been sent"} the ${esc(i.typeLabel.toLowerCase())} for <strong style="color:${INK}">${esc(i.address)}</strong>.${minutes ? ` It takes about ${minutes} minutes.` : ""}</p>
</div>
<div style="padding:18px 26px 4px">
  <div style="border:1px solid ${LINE};border-radius:12px;padding:6px 16px">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${detailRows([["Property", i.address], ...i.details])}</table>
  </div>
  ${docs}
</div>
<div style="padding:22px 26px 6px">${button(i.url, "Review &amp; sign")}</div>
<div style="padding:18px 26px 6px">
  ${steps.map((s, n) => `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 10px"><tr><td valign="top" style="width:26px"><div style="width:20px;height:20px;border-radius:10px;background:#e7f3ec;color:${GREEN};font-size:11px;font-weight:700;line-height:20px;text-align:center">${n + 1}</div></td><td style="font-size:13px;line-height:20px;color:${INK}">${s}</td></tr></table>`).join("")}
</div>
${who || contact ? `<div style="margin:10px 26px 0;padding:16px 0 4px;border-top:1px solid ${LINE};font-size:13px;line-height:1.6;color:${MUTED}">Questions? Reply to this email${who ? ` or reach ${esc(i.sender.name || i.sender.company)}` : ""}.${contact ? `<br><span style="color:${INK}">${contact}</span>` : ""}</div>` : ""}
<div style="padding:16px 26px 24px;font-size:11px;line-height:1.6;color:#8a948e;word-break:break-all">Button not working? Copy this link: <a href="${esc(i.url)}" style="color:${GREEN}">${esc(i.url)}</a></div>`;
  const footer = `This link is just for you. Please don't forward it.<br>Electronic signatures are legally binding under the U.S. ESIGN Act and Arizona law.<br>Highlander REI · Phoenix, Arizona`;
  const text = [
    `Hi ${firstName(i.signerName)},`,
    "",
    `${who ? `${[i.sender.name, i.sender.company].filter(Boolean).join(" · ")} sent you` : "You've been sent"} the ${i.typeLabel.toLowerCase()} for ${i.address}${i.role ? ` to sign as ${i.role}` : ""}.`,
    "",
    ...[["Property", i.address], ...i.details].filter(([, v]) => v.trim()).map(([k, v]) => `${k}: ${v}`),
    ...(i.documents?.length ? [`Included: ${i.documents.join(", ")}`] : []),
    "",
    `Review and sign: ${i.url}`,
    "",
    ...(contact ? [`Questions? Reply to this email. ${contact}`] : []),
  ].join("\n");
  return { subject, html: shell(i.base, `${i.typeLabel} for ${i.address}: review and sign`, body, footer), text };
}

export type ExecutedInput = {
  base: string;
  recipientName: string;
  typeLabel: string;
  address: string;
  signers: { name: string; signedAt: Date | null }[];
  pdfUrl: string | null;
  /** File names attached to this email, listed so the recipient knows what's there. */
  attached?: string[];
};

const when = (d: Date) => d.toLocaleString("en-US", { timeZone: "America/Phoenix", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

export function executedEmail(i: ExecutedInput): { subject: string; html: string; text: string } {
  const subject = `Fully signed: ${i.typeLabel} for ${i.address}`;
  const signed = i.signers.map((s) => [s.name, s.signedAt ? `Signed ${when(s.signedAt)}` : "Signed"] as [string, string]);
  const body = `
<div style="height:4px;background:${GREEN}"></div>
<div style="padding:28px 26px 6px">
  <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:${GREEN}">&#10003; Completed</div>
  <h1 style="margin:12px 0 8px;font-size:24px;line-height:1.25;letter-spacing:-.3px;color:${INK}">Everyone has signed</h1>
  <p style="margin:0;font-size:14px;line-height:1.65;color:${MUTED}">Hi ${esc(firstName(i.recipientName))}, the ${esc(i.typeLabel.toLowerCase())} for <strong style="color:${INK}">${esc(i.address)}</strong> is fully executed. Keep this copy for your records.</p>
</div>
<div style="padding:18px 26px 4px">
  <div style="border:1px solid ${LINE};border-radius:12px;padding:6px 16px">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0">${detailRows(signed)}</table>
  </div>
  ${i.attached?.length ? `<p style="margin:14px 0 0;font-size:12px;line-height:1.6;color:${MUTED}"><strong style="color:${INK}">Attached:</strong> ${i.attached.map(esc).join(" · ")}</p>` : ""}
</div>
${i.pdfUrl ? `<div style="padding:22px 26px 26px">${button(i.pdfUrl, "Download the signed copy")}</div>` : `<div style="height:22px"></div>`}`;
  const footer = `Signed electronically through Highlander REI E-Sign.<br>Highlander REI · Phoenix, Arizona`;
  const text = [
    `Hi ${firstName(i.recipientName)},`,
    "",
    `The ${i.typeLabel.toLowerCase()} for ${i.address} is fully executed.`,
    "",
    ...signed.map(([n, s]) => `${n}: ${s}`),
    ...(i.attached?.length ? ["", `Attached: ${i.attached.join(", ")}`] : []),
    ...(i.pdfUrl ? ["", `Download: ${i.pdfUrl}`] : []),
  ].join("\n");
  return { subject, html: shell(i.base, `${i.typeLabel} for ${i.address} is fully signed`, body, footer), text };
}
