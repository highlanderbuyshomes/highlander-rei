"use server";

import { requireHubAdmin } from "@/lib/hub/auth";
import { addContactNote, ghl, ghlConfig, upsertContact } from "@/lib/hub/ghl";
import { buyersPipeline, refreshGhlBuyers, setMirrorCard, type RawOpp } from "@/lib/hub/ghl-buyers";
import { pickAgentStage } from "@/lib/search/agent-stage";
import { revalidateBoards } from "@/lib/hub/revalidate-boards";

export type AgentLeadInput = {
  name: string;
  phone: string | null;
  email: string | null;
  office: string | null;
  /** The listing they were reached about. */
  listing: { address: string; mlsNumber: string };
  how: "Called" | "Texted" | "Emailed";
};

/**
 * A listing agent reached from Deal Search becomes an Agent Outreach lead: the GHL contact (matched by
 * phone/email, else created) gets a card on the Agent Outreach board unless they already have one there,
 * and a note saying which listing it was about.
 */
export async function addAgentLead(a: AgentLeadInput): Promise<{ ok: true; created: boolean } | { error: string }> {
  await requireHubAdmin();
  const cfg = ghlConfig();
  if (!cfg) return { error: "GHL isn't connected." };
  if (!a.name.trim() || (!a.phone && !a.email)) return { error: "Agent needs a name and a phone or email." };
  try {
    const p = await buyersPipeline("agents");
    if (!p) return { error: "No Agent Outreach pipeline in GHL." };
    const contactId = await upsertContact({ name: a.name, phone: a.phone, email: a.email, company: a.office, tags: ["listing agent"], source: "Deal Search" });

    const qs = new URLSearchParams({ location_id: cfg.locationId, pipeline_id: p.id, contact_id: contactId, limit: "20" });
    const { opportunities } = await ghl<{ opportunities: RawOpp[] }>(`/opportunities/search?${qs}`);
    let created = false;
    if (!opportunities.length) {
      const stageId = pickAgentStage(p.stages)?.id;
      if (!stageId) return { error: "The Agent Outreach pipeline has no stages." };
      const res = await ghl<{ opportunity: { id: string } }>("/opportunities/", {
        method: "POST",
        body: { locationId: cfg.locationId, pipelineId: p.id, pipelineStageId: stageId, contactId, name: a.name, status: "open", source: "Deal Search" },
      });
      await setMirrorCard(contactId, { id: res.opportunity.id, stageId }, "agents");
      created = true;
    }
    await addContactNote(contactId, `${a.how} from Deal Search about ${a.listing.address} (MLS #${a.listing.mlsNumber}).`).catch(() => null);
    if (created) {
      await refreshGhlBuyers([contactId], "agents").catch(() => null);
      revalidateBoards();
    }
    return { ok: true, created };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}
