"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireHubAdmin } from "@/lib/hub/auth";
import { AAR_FORMS, isAarFormKey } from "@/lib/offers/aar-forms";
import { canFill } from "@/lib/offers/aar-render";
import { loadAgent, saveAgent, storeForm } from "@/lib/offers/aar-store";
import type { OfferAgent } from "@/lib/offers/aar-values";

const BACK = "/admin/settings?tab=offers";
const MAX_PDF = 15 * 1024 * 1024;
const back = (q: string) => redirect(`${BACK}&${q}`);

const TEXT_KEYS = [
  "agentName", "agentMls", "agentLicense", "agentPhone", "agentEmail",
  "firmName", "firmMls", "firmLicense", "firmStreet", "firmCity", "firmState", "firmZip",
  "companyName", "companyStreet", "companyCity", "companyState", "companyZip",
  "geoArea", "buyerBrokerComp",
] as const satisfies readonly (keyof OfferAgent)[];

export async function saveOfferAgent(formData: FormData) {
  await requireHubAdmin();
  const prev = await loadAgent();
  const next: OfferAgent = { ...prev };
  for (const k of TEXT_KEYS) next[k] = String(formData.get(k) ?? "").trim().slice(0, 200);
  const days = Math.round(Number(formData.get("buyerBrokerDays")));
  next.buyerBrokerDays = Number.isFinite(days) && days > 0 && days <= 730 ? days : 180;
  try {
    await saveAgent(next);
  } catch {
    back("error=offer-save");
  }
  revalidatePath(BACK);
  back("success=offer-agent");
}

export async function uploadOfferForm(formData: FormData) {
  await requireHubAdmin();
  const key = formData.get("form");
  const file = formData.get("file");
  if (!isAarFormKey(key)) back("error=offer-form");
  if (!(file instanceof File) || file.size === 0) back("error=offer-nofile");
  const f = file as File;
  if (f.type && f.type !== "application/pdf") back("error=offer-notpdf");
  if (f.size > MAX_PDF) back("error=offer-big");
  if (!process.env.BLOB_READ_WRITE_TOKEN) back("error=offer-storage");

  const check = await canFill(await f.arrayBuffer());
  if (!check.ok) back(`error=${check.reason.includes("locked") ? "offer-locked" : "offer-notpdf"}`);
  const pages = check.ok ? check.pages : 0;
  const form = AAR_FORMS[key as keyof typeof AAR_FORMS];

  try {
    await storeForm(form.key, f, pages);
  } catch {
    back("error=offer-storage");
  }
  revalidatePath(BACK);
  back(`success=${pages === form.pageCount ? "offer-form" : "offer-form-pages"}`);
}
