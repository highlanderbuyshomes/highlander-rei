import { Resend } from "resend";

/**
 * Email for the hub screens. THC's src/lib/mail.ts sent through Gmail (nodemailer); Highlander sends through
 * Resend like the rest of this app (RESEND_API_KEY, RESEND_FROM_EMAIL). Same sendMail / openMailer shape.
 */

type Mail = {
  to: string;
  cc?: string;
  subject: string;
  text: string;
  html?: string;
  /** Display name on the From line. */
  fromName?: string;
  /** From address; must be on a domain verified in Resend. Defaults to RESEND_FROM_EMAIL. */
  fromAddress?: string;
  replyTo?: string;
  /** Message-ID being replied to, so mail clients thread the reply. */
  inReplyTo?: string;
  /** List-Unsubscribe target (mailto: or https:) for bulk mail. */
  unsubscribe?: string;
  attachments?: { filename: string; content: Buffer; contentType: string }[];
};

function client() {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn("Email not sent: RESEND_API_KEY not set");
    return null;
  }
  return new Resend(key);
}

async function send(resend: Resend, m: Mail) {
  const { fromName = "Highlander REI", fromAddress, inReplyTo, unsubscribe, attachments, ...rest } = m;
  const from = `${fromName} <${fromAddress ?? process.env.RESEND_FROM_EMAIL ?? "noreply@highlanderrei.com"}>`;
  const headers: Record<string, string> = {};
  if (inReplyTo) Object.assign(headers, { "In-Reply-To": inReplyTo, References: inReplyTo });
  if (unsubscribe) headers["List-Unsubscribe"] = `<${unsubscribe}>`;
  const { error } = await resend.emails.send({
    ...rest,
    from,
    headers,
    attachments: attachments?.map((a) => ({ filename: a.filename, content: a.content, contentType: a.contentType })),
  });
  if (error) throw new Error(`Email failed: ${error.message}`);
}

/** Returns false when email isn't set up, so callers can carry on. */
export async function sendMail(m: Mail) {
  const resend = client();
  if (!resend) return false;
  await send(resend, m);
  return true;
}

/** One sender for many messages (a blast). Null when email isn't set up. */
export function openMailer() {
  const resend = client();
  if (!resend) return null;
  return {
    send: (m: Mail) => send(resend, m),
    close: () => {},
  };
}
