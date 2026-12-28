"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireHubAdmin } from "@/lib/hub/auth";
import { requireUser } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { kvSet } from "@/lib/hub/db";
import { parseNumberSettings } from "@/lib/hub/number-roles";
import { NUMBER_SETTINGS_KEY } from "@/lib/hub/text-lines";

const BACK = "/admin/settings?tab=numbers";

export async function saveNumberSettings(formData: FormData) {
  await requireHubAdmin();
  const keys = formData.getAll("key").filter((k): k is string => typeof k === "string");
  const settings = parseNumberSettings(keys, (name) => {
    const v = formData.get(name);
    return typeof v === "string" ? v : null;
  });
  let ok = true;
  try {
    await kvSet(NUMBER_SETTINGS_KEY, settings);
  } catch {
    ok = false;
  }
  revalidatePath("/admin/settings");
  redirect(ok ? `${BACK}&success=numbers` : `${BACK}&error=numbers`);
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
