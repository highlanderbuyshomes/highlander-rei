/**
 * Sends the follow-up emails that are due. Called by /api/cron/offer-followups (GitHub Actions, hourly).
 */
import { Resend } from "resend";
import { loadAgent } from "./aar-store";
import { inBusinessHours, loadFollowUps, nextStep, renderStep, saveFollowUps, stopReasonFor } from "./followup";
import { loadOfferRows } from "./offer-list";

const money = (n: number) => (n ? `$${Math.round(n).toLocaleString("en-US")}` : "our offer price");

/** The bare address out of "Name <addr@x.com>". */
const bareEmail = (s: string) => {
  const m = s.match(/<([^>]+)>/);
  return (m ? m[1] : s).trim();
};

export async function runFollowUps(now = new Date(), opts: { force?: boolean; limit?: number } = {}) {
  const result = { checked: 0, sent: 0, stopped: 0, failed: 0, skipped: "" };
  if (!opts.force && !inBusinessHours(now)) return { ...result, skipped: "outside business hours" };
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ...result, skipped: "RESEND_API_KEY not set" };

  const all = await loadFollowUps();
  const active = Object.keys(all).filter((id) => !all[id].stoppedAt);
  if (active.length === 0) return result;

  const [rows, agent] = await Promise.all([loadOfferRows({ take: 2000 }), loadAgent()]);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const resend = new Resend(key);
  const fromAddr = bareEmail(process.env.RESEND_FROM_EMAIL ?? "noreply@highlanderrei.com");
  const from = agent.agentName ? `${agent.agentName} <${fromAddr}>` : fromAddr;
  const base = (process.env.NEXT_PUBLIC_BASE_URL ?? "https://highlanderrei.com").replace(/\/+$/, "");
  const sender = [agent.agentName, agent.companyName || "Highlander REI", agent.agentPhone].filter(Boolean).join("\n");

  for (const id of active) {
    if (result.sent >= (opts.limit ?? 40)) break;
    result.checked++;
    const state = all[id];
    const row = byId.get(id);
    const stop = !row
      ? "Offer deleted"
      : row.deal !== "offer_made"
        ? `Deal is ${row.dealLabel.toLowerCase()}`
        : row.listingStatus === "closed" || row.listingStatus === "off_market"
          ? `Listing is ${row.listingStatus === "closed" ? "closed" : "off market"}`
          : row.listingStatus === "pending" || row.listingStatus === "under_contract"
            ? "Listing went under contract with another buyer"
            : stopReasonFor({ status: row.status, stage: row.stage, email: row.contactEmail });
    if (stop || !row) {
      all[id] = { ...state, stoppedAt: now.toISOString(), stopReason: stop ?? "Offer deleted" };
      result.stopped++;
      continue;
    }
    const next = nextStep(state);
    if (!next) {
      all[id] = { ...state, stoppedAt: now.toISOString(), stopReason: "Sequence finished" };
      continue;
    }
    if (next.dueAt > now) continue;

    const unsigned = row.signers.find((s) => !s.signedAt);
    const mail = renderStep(next.step, {
      address: row.address,
      name: row.contactName.split(/[\s,&]+/)[0] ?? "",
      price: money(row.offerPrice),
      expires: "",
      signLink: row.kind === "direct_to_seller" && unsigned ? `${base}/sign/${encodeURIComponent(unsigned.token)}` : "",
      sender,
    });
    const { error } = await resend.emails.send({
      from,
      to: row.contactEmail,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      ...(agent.agentEmail ? { replyTo: agent.agentEmail } : {}),
    });
    if (error) {
      result.failed++;
      continue;
    }
    all[id] = { ...state, sent: [...state.sent, { id: next.step.id, at: now.toISOString() }] };
    result.sent++;
  }
  await saveFollowUps(all);
  return result;
}
