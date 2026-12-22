import type { Metadata } from "next";
import { connection } from "next/server";
import { requireHubAdmin } from "@/lib/hub/auth";
import { boardContacts, recentColdEmails } from "@/lib/hub/cold-email";
import { ghlConfig } from "@/lib/hub/ghl";
import { listSignups } from "@/lib/hub/signups";
import { ColdEmailView } from "./cold-email-view";
import { MarketingShell } from "./marketing-shell";
import { SignupsView } from "./signups-view";

export const metadata: Metadata = { title: "Marketing | Steven Culebro · eXp Realty" };
// A send goes out one email at a time (up to 200).
export const maxDuration = 300;

/** Steven Culebro / eXp Realty marketing: cold emails to Sellers or Buyers through GHL, and website opt-ins. */
export default async function MarketingPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  await requireHubAdmin();
  await connection();
  const tab = (await searchParams).tab === "signups" ? "signups" : "email";
  if (tab === "signups") {
    return (
      <MarketingShell tab="signups">
        <SignupsView signups={await listSignups()} />
      </MarketingShell>
    );
  }
  const [sellers, buyers, recent] = await Promise.all([boardContacts("sellers"), boardContacts("buyers"), recentColdEmails()]);
  return (
    <MarketingShell tab="email">
      <ColdEmailView contacts={{ sellers, buyers }} recent={recent} connected={!!ghlConfig()} />
    </MarketingShell>
  );
}
