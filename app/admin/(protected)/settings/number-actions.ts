"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireHubAdmin } from "@/lib/hub/auth";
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
