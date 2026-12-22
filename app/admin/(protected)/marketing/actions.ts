"use server";

import { revalidatePath } from "next/cache";
import { requireHubAdmin } from "@/lib/hub/auth";
import { COLD_BOARDS, MAX_RECIPIENTS, sendColdEmail, type ColdBoard } from "@/lib/hub/cold-email";

export type SendResult = { ok: true; sent: number; failed: { id: string; error: string }[] } | { ok: false; error: string };

/** Sends the cold email to the picked contacts of one board (at most 200), through GHL. */
export async function sendColdEmailAction(input: { board: ColdBoard; contactIds: string[]; subject: string; body: string }): Promise<SendResult> {
  const me = await requireHubAdmin();
  const board = input?.board;
  if (!COLD_BOARDS.includes(board)) return { ok: false, error: "Pick Sellers or Buyers." };
  const contactIds = Array.isArray(input.contactIds) ? input.contactIds.filter((x) => typeof x === "string" && x).slice(0, MAX_RECIPIENTS + 1) : [];
  const subject = String(input.subject ?? "").trim().slice(0, 200);
  const body = String(input.body ?? "").slice(0, 20_000);
  if (!contactIds.length) return { ok: false, error: "Pick at least one recipient." };
  if (contactIds.length > MAX_RECIPIENTS) return { ok: false, error: `Send to ${MAX_RECIPIENTS} people or fewer at a time.` };
  if (!subject || !body.trim()) return { ok: false, error: "Write a subject and a message." };
  try {
    const r = await sendColdEmail({ board, contactIds, subject, body }, me.name);
    revalidatePath("/admin/marketing");
    return { ok: true, ...r };
  } catch (e) {
    return { ok: false, error: String((e as Error)?.message ?? e).slice(0, 200) };
  }
}
