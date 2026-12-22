"use server";

import { revalidatePath } from "next/cache";
import { requireHubAdmin } from "@/lib/hub/auth";
import { addDeal, deleteDeal, parseDealInput, updateDeal } from "@/lib/hub/revenue";

const read = (f: FormData) =>
  parseDealInput({
    date: String(f.get("date") ?? ""),
    address: String(f.get("address") ?? ""),
    amount: String(f.get("amount") ?? ""),
    note: String(f.get("note") ?? ""),
  });

/** Returns an error message, or null when saved. */
export async function saveRevenueDeal(f: FormData): Promise<string | null> {
  await requireHubAdmin();
  const d = read(f);
  if (!d) return "Enter a valid date and an amount of 0 or more (up to 2 decimals).";
  const id = String(f.get("dealId") ?? "");
  try {
    if (id) await updateDeal(id, d);
    else await addDeal(d);
  } catch {
    return "Could not save the deal.";
  }
  revalidatePath("/admin/revenue");
  return null;
}

export async function removeRevenueDeal(id: string) {
  await requireHubAdmin();
  await deleteDeal(id);
  revalidatePath("/admin/revenue");
}
