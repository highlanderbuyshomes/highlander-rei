"use server";

import { applyEvent, buyerByToken, getBuyer, saveBuyer, type BuyerEvent } from "@/lib/homes/store";

const KINDS: BuyerEvent["kind"][] = ["view", "save", "unsave", "pass", "unpass", "open"];

/** A buyer saving, passing or looking at a home. Only the link's token identifies them. */
export async function homeEvent(token: string, mls: string, kind: BuyerEvent["kind"]): Promise<{ saved: string[]; passed: string[] } | null> {
  if (!KINDS.includes(kind) || !/^[A-Za-z0-9-]{1,20}$/.test(mls)) return null;
  const found = await buyerByToken(token);
  if (!found) return null;
  // Re-read just before writing so two quick taps don't drop each other.
  const b = (await getBuyer(found.id)) ?? found;
  applyEvent(b, mls, kind);
  await saveBuyer(b);
  return { saved: b.saved, passed: b.passed };
}
