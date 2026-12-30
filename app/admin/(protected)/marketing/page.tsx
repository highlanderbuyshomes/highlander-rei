import type { Metadata } from "next";
import { connection } from "next/server";
import { requireHubAdmin } from "@/lib/hub/auth";
import { boardContacts, recentColdEmails } from "@/lib/hub/cold-email";
import { ghlConfig } from "@/lib/hub/ghl";
import { listSignups } from "@/lib/hub/signups";
import { ColdEmailView } from "./cold-email-view";
import { MarketingShell } from "./marketing-shell";
import { SignupsView } from "./signups-view";
import { HomeAlertsView, type HomeAlertRow } from "./home-alerts-view";
import { agentBrand, buyerRecords, homeLink, searchOf } from "@/lib/homes/portal";
import { searchReady } from "@/lib/homes/search";
import { listBuyers, searchTitle } from "@/lib/homes/store";
import { buyerTypes } from "../pipeline/_ui/dialer-shared";

async function homeAlertRows(): Promise<HomeAlertRow[]> {
  const [records, portals] = await Promise.all([buyerRecords(), listBuyers()]);
  const byId = new Map(portals.map((p) => [p.id, p]));
  return records
    .map((r) => {
      const s = searchOf(r);
      const p = byId.get(r.id);
      return {
        id: r.id,
        name: r.name,
        email: r.email ?? "",
        retail: buyerTypes(r).some((t) => t.id === "retail"),
        search: searchTitle(s),
        ready: searchReady(s),
        portal: p
          ? { alerts: p.alerts, lastSeenAt: p.lastSeenAt, lastAlertAt: p.lastAlertAt, views: p.events.filter((e) => e.kind === "view").length, saved: p.saved.length, passed: p.passed.length, link: homeLink(p) }
          : null,
      };
    })
    .sort((a, b) => Number(!!b.portal) - Number(!!a.portal) || Number(b.retail) - Number(a.retail) || a.name.localeCompare(b.name));
}

export const metadata: Metadata = { title: "Marketing | Steven Culebro · eXp Realty" };
// A send goes out one email at a time (up to 200).
export const maxDuration = 300;

/** Steven Culebro / eXp Realty marketing: cold emails to Sellers or Buyers through GHL, and website opt-ins. */
export default async function MarketingPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
  await requireHubAdmin();
  await connection();
  const want = (await searchParams).tab;
  const tab = want === "signups" ? "signups" : want === "homes" ? "homes" : "email";
  if (tab === "homes") {
    const [rows, brand] = await Promise.all([homeAlertRows(), agentBrand()]);
    return (
      <MarketingShell tab="homes">
        <HomeAlertsView rows={rows} defaultTestTo={brand.email} />
      </MarketingShell>
    );
  }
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
