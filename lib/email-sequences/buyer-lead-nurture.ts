export type EmailSequenceMessage = {
  id: string;
  type: "informational" | "testimonial";
  day: number;
  subject: string;
  previewText: string;
  body: string[];
  ctaLabel?: string;
  ctaUrl?: string;
};

export type EmailSequence = {
  id: string;
  name: string;
  audience: string;
  cadence: string;
  sourceSite: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  brand: {
    name: string;
    headlineFont: string;
    bodyFont: string;
    accent: string;
    accentHover: string;
    text: string;
    bodyText: string;
    muted: string;
    border: string;
    background: string;
  };
  messages: EmailSequenceMessage[];
};

const siteUrl = "https://stevenculebro.com";

export const buyerLeadNurtureSequence: EmailSequence = {
  id: "buyer-lead-nurture",
  name: "Buyer Lead Nurture Sequence",
  audience: "Buyer leads after initial text follow-up",
  cadence: "One email every 3-4 days after the day 7 text, over about five weeks.",
  sourceSite: siteUrl,
  fromName: "Steven Culebro",
  fromEmail: "steven@stevenculebro.com",
  replyTo: "steven@stevenculebro.com",
  brand: {
    name: "Steven Culebro Real Estate",
    headlineFont: "Cormorant Garamond, Georgia, serif",
    bodyFont: "DM Sans, Arial, sans-serif",
    accent: "#4BB9D4",
    accentHover: "#2E9AB5",
    text: "#1A1A1A",
    bodyText: "#4A4A4A",
    muted: "#8A8A8A",
    border: "#E8E4DC",
    background: "#F4F2EE",
  },
  messages: [
    {
      id: "email-01-preapproval-and-timeline",
      type: "informational",
      day: 1,
      subject: "A few things nobody tells you about buying a home",
      previewText: "The first step is not finding a house. It is getting pre-approved.",
      body: [
        "Hey [First Name],",
        "Since we connected, I wanted to send over a few things that I wish more buyers knew going in.",
        "Most people think the first step is finding a house. It's actually getting pre-approved. Not pre-qualified, pre-approved. That one word difference determines whether a seller takes your offer seriously when you're competing against other buyers.",
        "The second thing is timeline. From the day an offer gets accepted to closing, you're usually looking at 30-45 days. That includes inspections, appraisal, and loan underwriting. Knowing that upfront helps you plan around it instead of being surprised.",
        "If you want, I can walk you through what pre-approval actually looks like and connect you with a lender I trust. No obligation, just useful to have in your back pocket.",
        "Talk soon,",
        "[Your Name]",
      ],
    },
  ],
};

export function getBuyerLeadNurtureEmail(id: string) {
  return buyerLeadNurtureSequence.messages.find((message) => message.id === id);
}

export function renderEmailText(message: EmailSequenceMessage) {
  return [
    `Subject: ${message.subject}`,
    "",
    ...message.body.flatMap((paragraph) => [paragraph, ""]),
    message.ctaLabel && message.ctaUrl ? `${message.ctaLabel}: ${message.ctaUrl}` : undefined,
  ].filter(Boolean).join("\n");
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderEmailHtml(message: EmailSequenceMessage, sequence = buyerLeadNurtureSequence) {
  const { brand } = sequence;
  const cta = message.ctaLabel && message.ctaUrl
    ? `<a href="${escapeHtml(message.ctaUrl)}" style="display:inline-block;margin-top:4px;background:${brand.accent};color:#ffffff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 22px;border-radius:6px;">${escapeHtml(message.ctaLabel)}</a>`
    : "";
  const body = message.body.map((paragraph, index) => {
    const isGreeting = index === 0;
    const isSignature = index >= message.body.length - 2;
    const margin = isGreeting ? "0 0 24px" : isSignature ? "0 0 8px" : "0 0 18px";

    return `<p style="margin:${margin};color:${brand.bodyText};font-size:16px;line-height:1.75;">${escapeHtml(paragraph)}</p>`;
  }).join("");

  return `<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(message.subject)}</title>
  </head>
  <body style="margin:0;background:${brand.background};font-family:${brand.bodyFont};">
    <span style="display:none!important;visibility:hidden;opacity:0;height:0;width:0;overflow:hidden;">${escapeHtml(message.previewText)}</span>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:${brand.background};padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#ffffff;border:1px solid ${brand.border};border-radius:8px;overflow:hidden;">
            <tr>
              <td style="padding:34px 34px 12px;border-bottom:1px solid ${brand.border};">
                <p style="margin:0 0 12px;color:${brand.accent};font-size:12px;font-weight:600;letter-spacing:0.12em;text-transform:uppercase;">${escapeHtml(sequence.brand.name)}</p>
                <h1 style="margin:0;color:${brand.text};font-family:${brand.headlineFont};font-size:32px;line-height:1.12;font-weight:600;">${escapeHtml(message.subject)}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:30px 34px 34px;">
                ${body}
                ${cta}
              </td>
            </tr>
          </table>
          <p style="max-width:640px;margin:18px auto 0;color:${brand.muted};font-size:12px;line-height:1.6;text-align:center;">
            ${escapeHtml(sequence.fromName)} | Real Brokerage, LLC | AZ License: SA702067000 | Equal Housing Opportunity
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function serializeBuyerLeadNurtureSequence() {
  return {
    ...buyerLeadNurtureSequence,
    messages: buyerLeadNurtureSequence.messages.map((message) => ({
      ...message,
      text: renderEmailText(message),
      html: renderEmailHtml(message),
    })),
  };
}
