"use server";

import { requireHubAdmin } from "@/lib/hub/auth";
import { kvGet, kvSet } from "@/lib/hub/db";
import { DISMISSED_KEY } from "@/lib/hub/dashboard";

const ID = /^[A-Za-z0-9_-]{1,64}$/;
/** Marks older than this are dropped on the next write (they'd be outdated by any reply anyway). */
const KEEP_MS = 60 * 86_400_000;

async function edit(contactId: unknown, fn: (m: Record<string, string>, id: string) => void) {
  await requireHubAdmin();
  if (typeof contactId !== "string" || !ID.test(contactId)) throw new Error("Bad contact id");
  const cur = (await kvGet<Record<string, string>>(DISMISSED_KEY)) ?? {};
  const now = Date.now();
  const next: Record<string, string> = {};
  for (const [k, v] of Object.entries(cur)) if (now - new Date(v).getTime() < KEEP_MS) next[k] = v;
  fn(next, contactId);
  await kvSet(DISMISSED_KEY, next);
}

/** ✓ on an Awaiting reply row: no answer needed. The row comes back when they message again. */
export async function dismissLead(contactId: string) {
  await edit(contactId, (m, id) => {
    m[id] = new Date().toISOString();
  });
}

/** Undo for the ✓. */
export async function undismissLead(contactId: string) {
  await edit(contactId, (m, id) => {
    delete m[id];
  });
}
