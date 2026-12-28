"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireHubAdmin } from "@/lib/hub/auth";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { kvGet, kvSet } from "@/lib/hub/db";
import { isRole, manualNumber, MAX_LABEL, numberKey, parseNumberSettings, type NumberSettings } from "@/lib/hub/number-roles";
import { NUMBER_SETTINGS_KEY, textLines } from "@/lib/hub/text-lines";
import { startTestCall } from "@/lib/hub/telnyx-calls";
import { turnOnTexting } from "@/lib/hub/telnyx-setup";

const BACK = "/admin/settings?tab=numbers";
const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : null;
};

export async function saveNumberSettings(formData: FormData) {
  await requireHubAdmin();
  const prev = await kvGet<NumberSettings>(NUMBER_SETTINGS_KEY).catch(() => null);
  const keys = formData.getAll("key").filter((k): k is string => typeof k === "string");
  const settings = parseNumberSettings(keys, (name) => str(formData, name), prev);
  // Hand-added numbers not on the form (shouldn't happen) are kept.
  for (const [k, s] of Object.entries(prev ?? {})) if (s.manual && !settings[k]) settings[k] = s;
  let ok = true;
  try {
    await kvSet(NUMBER_SETTINGS_KEY, settings);
  } catch {
    ok = false;
  }
  revalidatePath("/admin/settings");
  redirect(ok ? `${BACK}&success=numbers` : `${BACK}&error=numbers`);
}

/** A GHL number GHL's API didn't list, typed in with its name and audience. */
export async function addManualNumber(formData: FormData) {
  await requireHubAdmin();
  const key = manualNumber(str(formData, "number") ?? "");
  if (!key) redirect(`${BACK}&error=add`);
  const label = (str(formData, "label") ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_LABEL);
  const r = str(formData, "role");
  const prev = (await kvGet<NumberSettings>(NUMBER_SETTINGS_KEY).catch(() => null)) ?? {};
  await kvSet(NUMBER_SETTINGS_KEY, { ...prev, [key]: { label, role: isRole(r) ? r : null, manual: true } });
  revalidatePath("/admin/settings");
  redirect(`${BACK}&success=added`);
}

export async function removeManualNumber(formData: FormData) {
  await requireHubAdmin();
  const key = manualNumber(str(formData, "remove") ?? "");
  const prev = (await kvGet<NumberSettings>(NUMBER_SETTINGS_KEY).catch(() => null)) ?? {};
  if (key && prev[key]?.manual) {
    delete prev[key];
    await kvSet(NUMBER_SETTINGS_KEY, prev);
  }
  revalidatePath("/admin/settings");
  redirect(`${BACK}&success=removed`);
}

/** This user's cell: Telnyx calls ring it once the contact answers, then bridge. Blank clears it. */
export async function saveMyCell(formData: FormData) {
  const { userId } = await requireUser();
  const d = String(formData.get("cell") ?? "").replace(/\D/g, "");
  const cell = d.length === 10 ? `+1${d}` : d.length === 11 && d.startsWith("1") ? `+${d}` : d.length === 0 ? null : undefined;
  if (cell === undefined) redirect(`${BACK}&error=cell`);
  await prisma.adminUser.update({ where: { id: userId }, data: { forwardingPhone: cell } });
  revalidatePath("/admin/settings");
  redirect(`${BACK}&success=cell`);
}

/** Settings → Test calls: Telnyx calls `to` from one of our numbers and says which line it is when answered. */
export async function testCall(from: string, to: string): Promise<{ ok: true } | { error: string }> {
  await requireHubAdmin();
  const d = manualNumber(to);
  if (!d) return { error: "Enter a 10-digit US number to call." };
  const lines = await textLines().catch(() => []);
  const line = lines.find((l) => l.via === "telnyx" && numberKey(l.number) === numberKey(from));
  if (!line) return { error: "That number isn't on Highlander's Telnyx account." };
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return { error: "Couldn't work out Highlander's address." };
  const r = await startTestCall({ to: `+1${d}`, from: line.number, webhookUrl: `https://${host}/api/telnyx/call-webhook` });
  return r.ok ? { ok: true } : { error: r.error };
}

/** Settings → Phone Numbers → Turn on texting: one Telnyx number onto Highlander's messaging profile. */
export async function turnOnTextingAction(formData: FormData) {
  await requireHubAdmin();
  const id = str(formData, "tid");
  const r = id ? await turnOnTexting(id) : { error: "missing" };
  redirect(`${BACK}&${"ok" in r ? "success" : "error"}=texting`);
}
