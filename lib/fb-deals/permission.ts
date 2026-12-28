import { addContactNote, ghlConfig, upsertContact } from "@/lib/hub/ghl";
import { newId, readAgentReply, type AgentAnswer, type FbDeal, type FbStatus, type PermissionRecord } from "./model";
import { addPermissionRecord, dealAwaitingAgent, loadFbSettings, updateDeal } from "./store";

/** Where a deal goes on the agent's answer: yes → agent_ok (or straight to Grok when auto is on), no → declined. */
export function statusAfter(answer: AgentAnswer, autoQueue: boolean): FbStatus | null {
  if (answer === "yes") return autoQueue ? "queued" : "agent_ok";
  if (answer === "no") return "declined";
  return null;
}

/** Writes one line to the permanent permission record. */
export async function recordPermission(deal: FbDeal, line: Pick<PermissionRecord, "kind" | "from" | "to" | "text" | "answer"> & { by?: string | null }) {
  const p = deal.permission;
  await addPermissionRecord({
    id: newId("perm"),
    at: new Date().toISOString(),
    dealId: deal.id,
    mlsNumber: deal.mlsNumber,
    address: `${deal.address}, ${deal.city}`,
    agentName: p?.agentName ?? "Listing agent",
    agentPhone: p?.agentPhone ?? "",
    by: line.by ?? null,
    ...line,
  });
}

export async function applyAnswer(deal: FbDeal, answer: AgentAnswer, by: "text" | "manual", reply: string | null = null, who: string | null = null) {
  if (!deal.permission) return null;
  if (by === "manual") await recordPermission(deal, { kind: "marked", from: "", to: "", text: `Marked "${answer}" in Highlander`, answer, by: who });
  const { autoQueueOnYes } = await loadFbSettings();
  const next = statusAfter(answer, autoQueueOnYes);
  return updateDeal(deal.id, {
    status: next ?? "asking",
    permission: { ...deal.permission, answer, answeredBy: by, reply: reply ?? deal.permission.reply, replyAt: reply ? new Date().toISOString() : deal.permission.replyAt },
  });
}

/**
 * A text came in on a Telnyx number. If it's from a listing agent we asked for permission, read their
 * answer and move the deal on. Returns the deal it matched, or null.
 */
export async function recordAgentReply(from: string, text: string) {
  const deal = await dealAwaitingAgent(from);
  if (!deal) return null;
  const answer = readAgentReply(text);
  await recordPermission(deal, { kind: "reply", from, to: deal.permission!.from, text: text.slice(0, 1000), answer });
  // A later unclear text ("thanks!") doesn't undo a yes already read from an earlier one.
  if (answer === "unclear" && deal.status === "agent_ok") return updateDeal(deal.id, { permission: { ...deal.permission!, reply: text.slice(0, 1000), replyAt: new Date().toISOString() } });
  return applyAnswer(deal, answer, "text", text.slice(0, 1000));
}

/** Best effort: the permission text on the agent's GHL contact, so the conversation is in one place. */
export async function noteOnAgent(agent: { name: string; phone: string }, deal: FbDeal, text: string) {
  if (!ghlConfig()) return;
  try {
    const id = await upsertContact({ name: agent.name, phone: agent.phone, tags: ["listing agent"], source: "Deal Search" });
    await addContactNote(id, `Asked to post ${deal.address}, ${deal.city} (MLS ${deal.mlsNumber}) on Facebook:\n"${text}"`);
  } catch {}
}
