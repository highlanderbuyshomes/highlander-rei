import type { NextRequest } from "next/server";
import { CONSENT_VERSION } from "./contact";

export type Consent = { texts: boolean; marketing: boolean };

/** Reads the two opt-in boxes from a form post (both unchecked by default). */
export function readConsent(data: Record<string, unknown>): Consent {
  return { texts: data.smsConsent === "yes", marketing: data.smsMarketing === "yes" };
}

/** One line of proof for the lead record: what they agreed to, when, from where. */
export function consentRecord(c: Consent, req: NextRequest, page: string): string {
  const what = [c.texts && "texts about their inquiry", c.marketing && "marketing texts"].filter(Boolean).join(" + ") || "no texts";
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  return `SMS consent: ${what} (${new Date().toISOString()}, ${page}, wording ${CONSENT_VERSION}, IP ${ip})`;
}
