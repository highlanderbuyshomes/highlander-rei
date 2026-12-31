import type { Metadata } from "next";
import { connection } from "next/server";
import { requireHubAdmin } from "@/lib/hub/auth";
import { textLines } from "@/lib/hub/text-lines";
import { homesByMls } from "@/lib/homes/listings";
import { agentBrand, buyerRecords, homeLink, searchOf } from "@/lib/homes/portal";
import { searchReady } from "@/lib/homes/search";
import { TWICE_WEEKLY } from "@/lib/homes/send";
import { channelsOf, extrasOf, homeAlertSettings, listBuyers, searchTitle } from "@/lib/homes/store";
import { buyBoxOf, buyerTypes } from "../../pipeline/_ui/dialer-shared";
import { MarketingShell } from "../marketing-shell";
import { HomeAlertsView, type ActivityRow, type HomeAlertRow } from "../home-alerts-view";

export const metadata: Metadata = { title: "Home alerts | Steven Culebro · eXp Realty" };
export const maxDuration = 300;

const FEED = 150;

async function load() {
  const [records, portals, brand, settings, lines] = await Promise.all([
    buyerRecords(),
    listBuyers(),
    agentBrand(),
    homeAlertSettings(),
    textLines().catch(() => []),
  ]);
  const byId = new Map(portals.map((p) => [p.id, p]));
  const names = new Map(records.map((r) => [r.id, r.name]));

  // Every buyer's taps, newest first.
  const events = portals
    .flatMap((p) => p.events.filter((e) => e.kind !== "unsave" && e.kind !== "unpass").map((e) => ({ ...e, p })))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, FEED);
  const savedMls = portals.flatMap((p) => p.saved.slice(-6));
  const facts = await homesByMls([...events.map((e) => e.mls), ...savedMls]).catch(() => ({}) as Awaited<ReturnType<typeof homesByMls>>);
  const label = (mls: string) => {
    const f = facts[mls];
    return f ? { address: `${f.address}, ${f.city}`, price: f.price, status: f.status } : { address: `MLS #${mls}`, price: null, status: "" };
  };

  const activity: ActivityRow[] = events.map((e) => ({
    buyerId: e.p.id,
    name: names.get(e.p.id) ?? e.p.name,
    kind: e.kind as ActivityRow["kind"],
    at: e.at,
    mls: e.mls === "page" ? null : e.mls,
    ...(e.mls === "page" ? { address: null, price: null, status: "" } : label(e.mls)),
    link: e.mls === "page" ? homeLink(e.p, undefined, true) : homeLink(e.p, e.mls, true),
  }));

  const rows: HomeAlertRow[] = records
    .map((r) => {
      const p = byId.get(r.id);
      const s = searchOf(r, p);
      return {
        id: r.id,
        name: r.name,
        email: r.email ?? "",
        phone: r.phone ?? "",
        retail: buyerTypes(r).some((t) => t.id === "retail"),
        search: searchTitle(s),
        ready: searchReady(s),
        box: buyBoxOf(r),
        contactId: r.contactId ?? null,
        extras: extrasOf(p),
        portal: p
          ? {
              alerts: p.alerts,
              channels: channelsOf(p),
              lastSeenAt: p.lastSeenAt,
              lastAlertAt: p.lastAlertAt,
              views: p.events.filter((e) => e.kind === "view").length,
              saved: p.saved.length,
              passed: p.passed.length,
              link: homeLink(p),
              hearts: p.saved
                .slice(-6)
                .reverse()
                .map((m) => ({ mls: m, ...label(m), link: homeLink(p, m, true) })),
            }
          : null,
      };
    })
    .sort((a, b) => (b.portal?.lastSeenAt ?? "").localeCompare(a.portal?.lastSeenAt ?? "") || Number(!!b.portal) - Number(!!a.portal) || Number(b.retail) - Number(a.retail) || a.name.localeCompare(b.name));

  const numbers = lines.filter((l) => l.via === "telnyx" && !l.disabled).map((l) => ({ number: l.number, label: l.label }));
  return { rows, activity, brand, numbers, textFrom: settings.textFrom };
}

/** Retail buyers' private home pages on stevenculebro.com: who's looking, what they hearted, and alerts by email and text. */
export default async function HomeAlertsPage() {
  await requireHubAdmin();
  await connection();
  const d = await load();
  return (
    <MarketingShell tab="homes">
      <HomeAlertsView rows={d.rows} activity={d.activity} defaultTestTo={{ email: d.brand.email, phone: d.brand.phone }} numbers={d.numbers} textFrom={d.textFrom} schedule={TWICE_WEEKLY.label} />
    </MarketingShell>
  );
}
