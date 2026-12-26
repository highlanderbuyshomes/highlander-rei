"use server";

// Copied from the THC admin's src/app/admin/bulk-actions.ts: the GHL bulk actions only (seller-lead
// bulk actions and deal-blast emails were left behind).
import { revalidateBoards } from "@/lib/hub/revalidate-boards";
import type { BoardKey } from "@/lib/hub/boards";
import { after } from "next/server";
import { requireHubAdmin } from "@/lib/hub/auth";
import { sql } from "@/lib/hub/db";
import { crmTeam } from "@/lib/hub/team";
import { addTags, cleanTags, locationUsers, removeTags, sendEmail, sendSms, setContactOwner, type GhlUser } from "@/lib/hub/ghl";
import { ghlRowId } from "@/lib/hub/ghl-inbox";
import { patchMirrorContactTags, patchMirrorOpp, refreshGhlBuyers } from "@/lib/hub/ghl-buyers";
import { moveOpp, setOppOwner } from "@/lib/hub/ghl-pipeline";
import { pool } from "@/lib/hub/pool";
import { personalize, type BulkPayload, type BulkResult, type BulkTarget } from "./bulk-shared";

const MAX = 500;
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const html = (text: string) => `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">${escape(text).replace(/\n/g, "<br>")}</div>`;

/** Runs `fn` for each target (4 at a time) and counts what worked. */
async function each(targets: BulkTarget[], fn: (t: BulkTarget) => Promise<unknown>): Promise<BulkResult> {
  const out: BulkResult = { done: 0, failed: [] };
  await pool(targets.slice(0, MAX), 4, async (t) => {
    try {
      await fn(t);
      out.done++;
    } catch (e) {
      out.failed.push({ name: t.name, error: message(e) });
    }
  });
  return out;
}

export async function ghlTeam(): Promise<GhlUser[]> {
  await requireHubAdmin();
  return locationUsers().then(crmTeam).catch(() => []);
}

/** Contacts on a board (GHL contacts): texts, emails, tags, owner, stage. */
export async function bulkGhl(action: string, targets: BulkTarget[], p: BulkPayload, board: BoardKey = "buyers"): Promise<BulkResult> {
  await requireHubAdmin();
  if (!targets.length) return { done: 0, failed: [], error: "Nothing selected" };
  const tags = cleanTags(p.tags ?? []);
  let res: BulkResult;
  switch (action) {
    case "sms": {
      const text = (p.message ?? "").trim();
      if (!text) return { done: 0, failed: [], error: "Write a message" };
      res = await each(targets, (t) => sendSms(t.id, personalize(text, t.name)));
      break;
    }
    case "email": {
      const subject = (p.subject ?? "").trim();
      const body = (p.message ?? "").trim();
      if (!subject || !body) return { done: 0, failed: [], error: "Add a subject and a message" };
      res = await each(targets, (t) => sendEmail(t.id, personalize(subject, t.name), html(personalize(body, t.name))));
      break;
    }
    case "tag-add":
    case "tag-remove": {
      if (!tags.length) return { done: 0, failed: [], error: "Pick at least one tag" };
      res = await each(targets, async (t) => {
        const now = action === "tag-add" ? await addTags(t.id, tags) : await removeTags(t.id, tags);
        await sql`UPDATE hub_buyers SET tags = ${now} WHERE id = ${ghlRowId(t.id)}`;
        await patchMirrorContactTags(t.id, now).catch(() => {});
      });
      break;
    }
    case "assign":
    case "unassign": {
      const user = action === "assign" ? p.value || null : null;
      if (action === "assign" && !user) return { done: 0, failed: [], error: "Pick a team member" };
      res = await each(targets, async (t) => {
        await setContactOwner(t.id, user);
        if (t.oppId) await setOppOwner(t.oppId, user);
      });
      break;
    }
    case "stage": {
      if (!p.value) return { done: 0, failed: [], error: "Pick a stage" };
      res = await each(
        targets.filter((t) => t.oppId),
        async (t) => {
          await moveOpp(t.oppId!, p.value!);
          await patchMirrorOpp(t.oppId!, { stageId: p.value!, status: "open" }, board);
        },
      );
      break;
    }
    default:
      return { done: 0, failed: [], error: "Unknown action" };
  }
  // Tags, owners and stages changed: refresh those contacts so List View and Pipeline both show it.
  // After the response: up to 500 contacts is too many GHL calls to make the user wait on.
  if (action !== "sms" && action !== "email") after(() => refreshGhlBuyers(targets.map((t) => t.id), board));
  revalidateBoards();
  return res;
}
