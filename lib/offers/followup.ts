/**
 * Follow-up emails for offers Highlander has submitted.
 *
 * Two sequences:
 * - on_market: an MLS offer emailed to the listing agent. Checks in until the offer expires, then once more
 *   to keep the door open.
 * - direct_to_seller: an offer sent straight to a seller (cash offer, Flex Equity, novation…), to the seller.
 *
 * A sequence starts when the offer goes out (or from Offer History), sends one step at a time from
 * /api/cron/offer-followups during Arizona business hours, and stops on its own once the offer moves past
 * "Offer Made", is signed, voided, or has no email to write to. State lives in hub_kv, one map for all offers.
 */
import { kvGet, kvSet } from "@/lib/hub/db";

export type SequenceKind = "on_market" | "direct_to_seller";

export type FollowUpStep = {
  id: string;
  /** Days after the sequence starts. */
  day: number;
  subject: string;
  /** Paragraphs. {address}, {name}, {price}, {expires}, {signLink}, {sender} are filled in. */
  body: string[];
};

export const SEQUENCES: Record<SequenceKind, { label: string; to: string; steps: FollowUpStep[] }> = {
  on_market: {
    label: "On-market offer",
    to: "Listing agent",
    steps: [
      {
        id: "om-1",
        day: 1,
        subject: "Following up on our offer for {address}",
        body: [
          "Hi {name},",
          "Following up on the offer I sent over for {address} at {price}. Did it come through on your end, and has the seller had a chance to look at it?",
          "We're a cash buyer, we can close on the seller's timeline, and the property is being purchased as-is.",
          "Thanks,",
          "{sender}",
        ],
      },
      {
        id: "om-2",
        day: 3,
        subject: "Any feedback on {address}?",
        body: [
          "Hi {name},",
          "Checking back in on our offer for {address}. Any feedback from the seller on price or terms? If something isn't working for them, let me know what would. We have room to work on closing date, earnest money, and possession.",
          "{sender}",
        ],
      },
      {
        id: "om-3",
        day: 6,
        subject: "Our offer on {address}",
        body: [
          "Hi {name},",
          "Our offer on {address} is still on the table{expires}. If the seller has received other offers, we'd appreciate the chance to put our best foot forward before they decide.",
          "{sender}",
        ],
      },
      {
        id: "om-4",
        day: 14,
        subject: "Still interested in {address}",
        body: [
          "Hi {name},",
          "Wanted to let you know we're still interested in {address}. If the current deal falls through or the seller's situation changes, we can move quickly with a cash offer.",
          "{sender}",
        ],
      },
    ],
  },
  direct_to_seller: {
    label: "Direct-to-seller offer",
    to: "Seller",
    steps: [
      {
        id: "ds-1",
        day: 1,
        subject: "Your offer for {address}",
        body: [
          "Hi {name},",
          "Just making sure you received our offer for {address}. Happy to walk through any of it with you. Just reply to this email or give me a call.",
          "{signLink}",
          "{sender}",
        ],
      },
      {
        id: "ds-2",
        day: 3,
        subject: "Any questions about our offer?",
        body: [
          "Hi {name},",
          "Following up on our offer for {address}. We buy as-is, cover the closing costs, and you pick the closing date. If the number or timing isn't quite right, tell me what would work and I'll see what we can do.",
          "{signLink}",
          "{sender}",
        ],
      },
      {
        id: "ds-3",
        day: 7,
        subject: "Checking in on {address}",
        body: [
          "Hi {name},",
          "I wanted to check in once more about {address}. No pressure at all. If you'd like to talk it through, I'm around this week.",
          "{signLink}",
          "{sender}",
        ],
      },
      {
        id: "ds-4",
        day: 14,
        subject: "Our offer for {address} still stands",
        body: [
          "Hi {name},",
          "Our offer for {address} still stands. If your plans have changed or you'd like an updated number, just reply and I'll get back to you the same day.",
          "{sender}",
        ],
      },
      {
        id: "ds-5",
        day: 30,
        subject: "Still here if you need us",
        body: [
          "Hi {name},",
          "It's been about a month since we sent our offer for {address}. If selling is still on your mind, we're here and can put a fresh offer together any time.",
          "{sender}",
        ],
      },
    ],
  },
};

export type FollowUpState = {
  kind: SequenceKind;
  startedAt: string;
  /** Step ids already sent, with when. */
  sent: { id: string; at: string }[];
  stoppedAt?: string;
  stopReason?: string;
};

export const FOLLOWUP_KEY = "offer_followups";

export async function loadFollowUps(): Promise<Record<string, FollowUpState>> {
  const saved = await kvGet<Record<string, FollowUpState>>(FOLLOWUP_KEY).catch(() => null);
  return saved && typeof saved === "object" ? saved : {};
}

export const saveFollowUps = (all: Record<string, FollowUpState>) => kvSet(FOLLOWUP_KEY, all);

/** On-market for MLS offers; everything else Highlander sends a seller is direct-to-seller. */
export const kindFor = (agreementType: string): SequenceKind => (agreementType === "mls_offer" ? "on_market" : "direct_to_seller");

/** Starts (or restarts) an offer's sequence. */
export async function startFollowUp(agreementId: string, kind: SequenceKind, now = new Date()): Promise<void> {
  const all = await loadFollowUps();
  all[agreementId] = { kind, startedAt: now.toISOString(), sent: [] };
  await saveFollowUps(all);
}

/** Starts a sequence only if the offer doesn't have one yet (sending again doesn't reset it). */
export async function ensureFollowUp(agreementId: string, kind: SequenceKind, now = new Date()): Promise<void> {
  const all = await loadFollowUps();
  if (all[agreementId]) return;
  all[agreementId] = { kind, startedAt: now.toISOString(), sent: [] };
  await saveFollowUps(all);
}

export async function stopFollowUp(agreementId: string, reason: string, now = new Date()): Promise<void> {
  const all = await loadFollowUps();
  const s = all[agreementId];
  if (!s || s.stoppedAt) return;
  all[agreementId] = { ...s, stoppedAt: now.toISOString(), stopReason: reason };
  await saveFollowUps(all);
}

const DAY = 86_400_000;

/** The next step to send and when it's due, or null when the sequence is finished or stopped. */
export function nextStep(state: FollowUpState): { step: FollowUpStep; dueAt: Date; index: number; total: number } | null {
  if (state.stoppedAt) return null;
  const steps = SEQUENCES[state.kind].steps;
  const index = steps.findIndex((s) => !state.sent.some((x) => x.id === s.id));
  if (index < 0) return null;
  const step = steps[index];
  return { step, dueAt: new Date(new Date(state.startedAt).getTime() + step.day * DAY), index, total: steps.length };
}

/** Arizona business hours (no daylight saving): weekdays 8 am to 5 pm. */
export function inBusinessHours(now: Date): boolean {
  const az = new Date(now.getTime() - 7 * 3_600_000);
  const day = az.getUTCDay();
  const hour = az.getUTCHours();
  return day >= 1 && day <= 5 && hour >= 8 && hour < 17;
}

/** Why an offer's sequence should stop now, or null to keep going. */
export function stopReasonFor(o: { status: string; stage: string; email: string }): string | null {
  if (o.status === "void") return "Offer voided";
  if (o.status === "signed" || o.status === "completed") return "Offer signed";
  if (o.stage !== "offer_made") return "Offer moved past Offer Made";
  if (!o.email.trim()) return "No email to follow up with";
  return null;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export type StepVars = { address: string; name: string; price: string; expires: string; signLink: string; sender: string };

/** Fills a step's placeholders. Paragraphs that come out empty (an unused {signLink}) are dropped. */
export function renderStep(step: FollowUpStep, v: StepVars): { subject: string; text: string; html: string } {
  const fill = (s: string) =>
    s.replace(/\{(address|name|price|expires|signLink|sender)\}/g, (_, k: keyof StepVars) => {
      if (k === "expires") return v.expires ? ` until ${v.expires}` : "";
      if (k === "signLink") return v.signLink ? `You can review and sign it here: ${v.signLink}` : "";
      if (k === "name") return v.name || "there";
      return v[k];
    });
  const paragraphs = step.body.map(fill).map((p) => p.trim()).filter(Boolean);
  const html = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;font-size:15px;line-height:1.55;color:#111110;max-width:560px">${paragraphs
    .map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/(https?:\/\/\S+)/g, '<a href="$1" style="color:#111110">$1</a>').replace(/\n/g, "<br>")}</p>`)
    .join("")}</div>`;
  return { subject: fill(step.subject), text: paragraphs.join("\n\n"), html };
}
