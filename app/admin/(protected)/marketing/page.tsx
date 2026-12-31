import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireHubAdmin } from "@/lib/hub/auth";
import { boardContacts, recentColdEmails } from "@/lib/hub/cold-email";
import { ghlConfig } from "@/lib/hub/ghl";
import { ColdEmailView } from "./cold-email-view";
import { MarketingShell } from "./marketing-shell";

export const metadata: Metadata = { title: "Email Marketing | Steven Culebro · eXp Realty" };
// A send goes out one email at a time (up to 200).
export const maxDuration = 300;

/** Steven Culebro / eXp Realty cold emails to Sellers or Buyers through GHL. Signups and Home alerts are their own pages. */
export default async function MarketingPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  await requireHubAdmin();
  const tab = (await searchParams).tab;
  // Old links (before each section had its own page).
  if (tab === "signups") redirect("/admin/marketing/signups");
  if (tab === "homes") redirect("/admin/marketing/homes");
  await connection();
  const [sellers, buyers, recent] = await Promise.all([boardContacts("sellers"), boardContacts("buyers"), recentColdEmails()]);
  return (
    <MarketingShell tab="email">
      <ColdEmailView contacts={{ sellers, buyers }} recent={recent} connected={!!ghlConfig()} />
    </MarketingShell>
  );
}
