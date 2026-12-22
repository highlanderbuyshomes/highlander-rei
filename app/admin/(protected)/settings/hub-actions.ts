"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireHubAdmin } from "@/lib/hub/auth";
import { kvSet } from "@/lib/hub/db";
import { revalidateBoards } from "@/lib/hub/revalidate-boards";
import { parseBoardPipelines, parseDealUrl, parseOrigins } from "@/lib/hub/settings-validate";

const BACK = "/admin/settings?tab=boards";

export async function saveBoardPipelines(formData: FormData) {
  await requireHubAdmin();
  const names = parseBoardPipelines((k) => {
    const v = formData.get(k);
    return typeof v === "string" ? v : null;
  });
  await kvSet("board_pipelines", names);
  revalidateBoards();
  revalidatePath("/admin/settings");
  redirect(`${BACK}&success=pipelines`);
}

export async function saveSignupDealUrl(formData: FormData) {
  await requireHubAdmin();
  const r = parseDealUrl(String(formData.get("dealUrl") ?? ""));
  if (!r.ok) redirect(`${BACK}&error=dealurl`);
  await kvSet("signup_deal_url", r.value);
  revalidatePath("/admin/settings");
  redirect(`${BACK}&success=dealurl`);
}

export async function saveSignupOrigins(formData: FormData) {
  await requireHubAdmin();
  const r = parseOrigins(String(formData.get("origins") ?? ""));
  if (!r.ok) redirect(`${BACK}&error=origins`);
  await kvSet("signup_origins", r.value);
  revalidatePath("/admin/settings");
  redirect(`${BACK}&success=origins`);
}
