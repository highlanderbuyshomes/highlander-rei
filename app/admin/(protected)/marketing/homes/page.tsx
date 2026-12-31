import type { Metadata } from "next";
import { connection } from "next/server";
import { requireHubAdmin } from "@/lib/hub/auth";
import { textLines } from "@/lib/hub/text-lines";
import { homesByMls, photosFor } from "@/lib/homes/listings";
import { photoUrl } from "@/lib/homes/photo";
import { agentBrand, alertBuyerRecords, homeLink, searchOf } from "@/lib/homes/portal";
import { searchReady } from "@/lib/homes/search";
import { TWICE_WEEKLY } from "@/lib/homes/send";
import { channelsOf, sendToOf, extrasOf, homeAlertSettings, listBuyers, searchTitle } from "@/lib/homes/store";
import { buyBoxOf } from "../../pipeline/_ui/dialer-shared";
import { MarketingShell } from "../marketing-shell";
import { HomeAlertsView, type ActivityRow, type HomeAlertRow } from "../home-alerts-view";

export const metadata: Metadata = { title: "Home alerts | Steven Culebro · eXp Realty" };
export const maxDuration = 300;

const FEED = 150;

async function load() {
  const [records, portals, brand, settings, lines] = await Promise.all([
    alertBuyerRecords(),
    listBuyers(),
    agentBrand(),
    homeAlertSettings(),
    textLines().catch(() => []),
  ]);
  const byId = new Map(portals.map((p) => [p.id, p]));
  const names = new Map(records.map((r) => [r.id, r.name]));

  // Every buyer's taps, newest first.
  const events = portals
    .flatMap((p) => [
      ...p.events.map((e) => ({ ...e, p, who: null as string | null })),
      // People the buyer shared their link with: their taps show with their own name.
      ...(p.members ?? []).flatMap((m) => m.events.map((e) => ({ ...e, p, who: m.name }))),
    ].filter((e) => e.kind !== "unsave" && e.kind !== "unpass"))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, FEED);
  const savedMls = portals.flatMap((p) => [...p.saved.slice(-30), ...(p.members ?? []).flatMap((m) => m.saved.slice(-30))]);
  // Each buyer's homes viewed: newest first, one row per home with how many times.
  const viewedOf = (p: (typeof portals)[number]) => {
    const seen = new Map<string, { at: string; count: number }>();
    for (const e of p.events) if (e.kind === "view" && e.mls !== "page") seen.set(e.mls, { at: e.at, count: (seen.get(e.mls)?.count ?? 0) + 1 });
    return [...seen].sort((a, b) => b[1].at.localeCompare(a[1].at)).slice(0, 30);
  };
  const viewedMls = portals.flatMap((p) => [...viewedOf(p).map(([m]) => m), ...p.events.filter((e) => e.kind === "share").map((e) => e.mls), ...(p.members ?? []).flatMap((m) => m.events.filter((e) => e.kind === "share").map((e) => e.mls))]);
  // Each buyer's (and their link's people's) hearts, shares and views, newest first, for the week filter.
  const timelineOf = (p: (typeof portals)[number]) =>
    [
      ...p.events.map((e) => ({ e, who: null as string | null, saved: p.saved })),
      ...(p.members ?? []).flatMap((m) => m.events.map((e) => ({ e, who: m.name, saved: m.saved }))),
    ]
      .filter(({ e }) => e.mls !== "page" && (e.kind === "view" || e.kind === "share" || e.kind === "save"))
      .sort((a, b) => b.e.at.localeCompare(a.e.at))
      .slice(0, 400)
      .map(({ e, who, saved }) => ({ mls: e.mls, kind: e.kind as "view" | "save" | "share", at: e.at, who, kept: e.kind !== "save" || saved.includes(e.mls) }));
  const timelineMls = portals.flatMap((p) => timelineOf(p).map((t) => t.mls));
  const facts = await homesByMls([...events.map((e) => e.mls), ...savedMls, ...viewedMls, ...timelineMls]).catch(() => ({}) as Awaited<ReturnType<typeof homesByMls>>);
  // A photo for each home in the activity cards (cached per listing, so this is quick after the first time).
  const photos = await photosFor([...savedMls, ...viewedMls, ...timelineMls]).catch(() => ({}) as Record<string, string[]>);
  const label = (mls: string) => {
    const f = facts[mls];
    const src = photos[mls]?.[0];
    const photo = src ? photoUrl(src, 480) : null;
    return f ? { address: `${f.address}, ${f.city}`, price: f.price, status: f.status, photo, facts: [f.beds != null ? `${f.beds} bd` : null, f.baths != null ? `${f.baths} ba` : null, f.sqft ? `${f.sqft.toLocaleString("en-US")} sq ft` : null].filter(Boolean).join(" · ") } : { address: `MLS #${mls}`, price: null, status: "", photo, facts: "" };
  };

  const activity: ActivityRow[] = events.map((e) => ({
    buyerId: e.p.id,
    name: e.who ? `${e.who} (on ${names.get(e.p.id) ?? e.p.name}'s link)` : (names.get(e.p.id) ?? e.p.name),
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
        email: sendToOf(p, r).email,
        phone: sendToOf(p, r).phone,
        custom: { email: !!p?.sendTo?.email, phone: !!p?.sendTo?.phone },
        stage: r.stageName,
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
              visits: p.events.filter((e) => e.kind === "open").length,
              saved: p.saved.length,
              passed: p.passed.length,
              link: homeLink(p),
              hearts: p.saved
                .slice(-30)
                .reverse()
                .map((m) => ({ mls: m, ...label(m), link: homeLink(p, m, true), at: p.events.findLast((e) => e.kind === "save" && e.mls === m)?.at ?? null })),
              shares: [
                ...p.events.filter((e) => e.kind === "share").map((e) => ({ e, who: null as string | null })),
                ...(p.members ?? []).flatMap((m) => m.events.filter((e) => e.kind === "share").map((e) => ({ e, who: m.name }))),
              ]
                .sort((a, b) => b.e.at.localeCompare(a.e.at))
                .slice(0, 30)
                .map(({ e, who }) => ({ mls: e.mls, ...label(e.mls), link: homeLink(p, e.mls, true), at: e.at, who })),
              viewed: viewedOf(p).map(([m, v]) => ({ mls: m, ...label(m), link: homeLink(p, m, true), at: v.at, count: v.count })),
              optedInAt: p.ownerOptedInAt ?? null,
              heartsSeenAt: p.heartsSeenAt ?? null,
              timeline: timelineOf(p),
              homes: Object.fromEntries([...new Set(timelineOf(p).map((t) => t.mls))].map((m) => [m, { mls: m, ...label(m), link: homeLink(p, m, true) }])),
              members: (p.members ?? []).map((m) => ({
                id: m.id,
                name: m.name,
                phone: m.phone,
                email: m.email,
                inGhl: !!m.contactId,
                createdAt: m.createdAt,
                lastSeenAt: m.lastSeenAt,
                passed: m.passed.length,
                hearts: m.saved
                  .slice(-30)
                  .reverse()
                  .map((x) => ({ mls: x, ...label(x), link: homeLink(p, x, true), at: m.events.findLast((e) => e.kind === "save" && e.mls === x)?.at ?? null })),
              })),
            }
          : null,
      };
    })
    .sort((a, b) => (b.portal?.lastSeenAt ?? "").localeCompare(a.portal?.lastSeenAt ?? "") || Number(!!b.portal) - Number(!!a.portal) || a.name.localeCompare(b.name));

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
