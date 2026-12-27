"use server";

// The Dialer's server actions. Every one checks the admin session first and validates what the browser sent;
// outcome tags come only from the configured map (the browser sends an outcome id, never a tag).

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireHubAdmin } from "@/lib/hub/auth";
import { ghlConfig } from "@/lib/hub/ghl";
import { isBoardKey } from "@/lib/hub/boards";
import {
  MAX_LIST_ROWS,
  MAX_SMART_LISTS,
  SOURCE_KEY_RE,
  cleanListRows,
  outcomePlan,
  parseOutcomeTags,
  validTagRule,
  type DialContact,
  type ListInfo,
  type SmartList,
} from "@/lib/hub/dialer";
import * as store from "@/lib/hub/dialer-store";

type Err = { error: string };
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
const ID_RE = /^[A-Za-z0-9_-]{6,64}$/;
const LIST_ID_RE = /^[0-9a-f-]{36}$/;
const KEY_RE = /^(ghl:[A-Za-z0-9_-]{6,64}|row:[0-9a-f-]{36}:\d{1,4})$/;

export async function loadPipelineSource(board: string): Promise<Err | { stages: { id: string; name: string }[]; contacts: DialContact[] }> {
  await requireHubAdmin();
  if (!isBoardKey(board)) return { error: "Unknown board" };
  try {
    return await store.pipelineSource(board);
  } catch (e) {
    return { error: message(e) };
  }
}

export async function saveUploadedList(name: string, rows: unknown, board?: unknown): Promise<Err | { list: ListInfo }> {
  await requireHubAdmin();
  const n = typeof name === "string" ? name.trim().replace(/\s+/g, " ").slice(0, 80) : "";
  if (!n) return { error: "Name the list" };
  const clean = cleanListRows(rows);
  if (!clean) return { error: `A list holds ${MAX_LIST_ROWS.toLocaleString()} rows at most` };
  if (!clean.length) return { error: "No rows with a valid US phone" };
  try {
    const list = await store.saveList(n, clean, isBoardKey(board) ? board : undefined);
    return { list };
  } catch (e) {
    return { error: message(e) };
  }
}

export async function setUploadedListBoard(id: string, board: unknown): Promise<Err | { list: ListInfo }> {
  await requireHubAdmin();
  if (typeof id !== "string" || !LIST_ID_RE.test(id) || !isBoardKey(board)) return { error: "Unknown list" };
  try {
    const list = await store.setListBoard(id, board);
    return list ? { list } : { error: "That list is gone" };
  } catch (e) {
    return { error: message(e) };
  }
}

export async function deleteUploadedList(id: string): Promise<Err | { ok: true }> {
  await requireHubAdmin();
  if (typeof id !== "string" || !LIST_ID_RE.test(id)) return { error: "Unknown list" };
  try {
    await store.deleteList(id);
    return { ok: true };
  } catch (e) {
    return { error: message(e) };
  }
}

export async function loadUploadedList(id: string): Promise<Err | { contacts: DialContact[] }> {
  await requireHubAdmin();
  if (typeof id !== "string" || !LIST_ID_RE.test(id)) return { error: "Unknown list" };
  try {
    const contacts = await store.listContacts(id);
    return contacts ? { contacts } : { error: "That list is gone" };
  } catch (e) {
    return { error: message(e) };
  }
}

export async function loadGhlTags(): Promise<Err | { tags: string[] }> {
  await requireHubAdmin();
  if (!ghlConfig()) return { error: "GHL isn't connected" };
  try {
    return { tags: await store.cachedTags() };
  } catch (e) {
    return { error: message(e) };
  }
}

export async function searchGhlByTags(rule: unknown): Promise<Err | { contacts: DialContact[]; total: number; capped: boolean }> {
  await requireHubAdmin();
  if (!ghlConfig()) return { error: "GHL isn't connected" };
  const r = validTagRule(rule);
  if (!r) return { error: "Pick at least one tag to include" };
  try {
    return await store.searchByTags(r);
  } catch (e) {
    return { error: message(e) };
  }
}

export async function saveSmartList(input: { id?: string | null; name: string; rule: unknown }): Promise<Err | { lists: SmartList[] }> {
  await requireHubAdmin();
  const name = typeof input?.name === "string" ? input.name.trim().replace(/\s+/g, " ").slice(0, 60) : "";
  if (!name) return { error: "Name the smart list" };
  const rule = validTagRule(input.rule);
  if (!rule) return { error: "Pick at least one tag to include" };
  if (input.id != null && (typeof input.id !== "string" || !ID_RE.test(input.id))) return { error: "Unknown smart list" };
  try {
    const lists = await store.smartLists();
    const id = input.id ?? crypto.randomUUID();
    const next = lists.some((l) => l.id === id) ? lists.map((l) => (l.id === id ? { id, name, rule } : l)) : [...lists, { id, name, rule }];
    if (next.length > MAX_SMART_LISTS) return { error: `${MAX_SMART_LISTS} smart lists at most` };
    await store.saveSmartLists(next);
    return { lists: next };
  } catch (e) {
    return { error: message(e) };
  }
}

export async function deleteSmartList(id: string): Promise<Err | { lists: SmartList[] }> {
  await requireHubAdmin();
  if (typeof id !== "string" || !ID_RE.test(id)) return { error: "Unknown smart list" };
  try {
    const next = (await store.smartLists()).filter((l) => l.id !== id);
    await store.saveSmartLists(next);
    return { lists: next };
  } catch (e) {
    return { error: message(e) };
  }
}

export async function loadPosition(sourceKey: string): Promise<Err | { done: string[] }> {
  await requireHubAdmin();
  if (typeof sourceKey !== "string" || !SOURCE_KEY_RE.test(sourceKey)) return { error: "Unknown source" };
  try {
    return { done: await store.loadPosition(sourceKey) };
  } catch (e) {
    return { error: message(e) };
  }
}

export async function savePosition(sourceKey: string, done: string[]): Promise<Err | { ok: true }> {
  await requireHubAdmin();
  if (typeof sourceKey !== "string" || !SOURCE_KEY_RE.test(sourceKey)) return { error: "Unknown source" };
  if (!Array.isArray(done) || done.length > MAX_LIST_ROWS || !done.every((k) => typeof k === "string" && KEY_RE.test(k))) return { error: "Bad position" };
  try {
    await store.savePosition(sourceKey, done);
    return { ok: true };
  } catch (e) {
    return { error: message(e) };
  }
}

/** One call's outcome → GHL (tags, note, DND, contact for uploaded rows) + the call log + Dashboard activity. */
export async function recordOutcome(input: { key: string; contactId: string | null; outcomeId: string; note: string }): Promise<Err | { contactId: string | null }> {
  const me = await requireHubAdmin();
  if (!ghlConfig()) return { error: "GHL isn't connected, so outcomes can't sync" };
  const key = typeof input?.key === "string" ? input.key : "";
  if (!KEY_RE.test(key)) return { error: "Unknown contact" };
  const fromKey = key.startsWith("ghl:") ? key.slice(4) : null;
  const contactId = fromKey ?? (typeof input.contactId === "string" && ID_RE.test(input.contactId) ? input.contactId : null);
  const [, listId, row] = key.startsWith("row:") ? key.split(":") : [];
  const note = typeof input.note === "string" ? input.note.slice(0, 4000) : "";
  try {
    const outcomes = await store.loadOutcomes();
    const plan = typeof input.outcomeId === "string" ? outcomePlan(outcomes, input.outcomeId) : null;
    if (!plan) return { error: "Unknown outcome" };
    return await store.recordOutcome({ key, contactId, listId: listId ?? null, row: row != null ? Number(row) : null, outcome: plan.outcome, plan, note, by: me.name });
  } catch (e) {
    return { error: message(e) };
  }
}

/** Settings → Dialer: outcome labels and their GHL tags. */
export async function saveOutcomeTags(formData: FormData) {
  await requireHubAdmin();
  const r = parseOutcomeTags((k) => {
    const v = formData.get(k);
    return typeof v === "string" ? v : null;
  });
  if (!r.ok) redirect("/admin/settings?tab=dialer&error=dialer");
  await store.saveOutcomes(r.value);
  revalidatePath("/admin/settings");
  revalidatePath("/admin/dialer");
  redirect("/admin/settings?tab=dialer&success=dialer");
}
