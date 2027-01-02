import { kvGet } from "@/lib/hub/db";
import { parsePrefs, prefsKey } from "@/lib/hub/notify-prefs";
import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";
import { isResoConfigured } from "@/lib/integrations/reso";
import { SettingsView, type SettingsTab } from "./settings-view";
import TemplatesView from "../agreements/TemplatesView";
import type { ArvAccuracySummary } from "@/lib/search/backtest";
import { loadHubSettings } from "@/lib/hub/settings";
import { loadOutcomes } from "@/lib/hub/dialer-store";
import { ghlNumbersProblem, textLines } from "@/lib/hub/text-lines";
import { setupTelnyxNumbers } from "@/lib/hub/telnyx-setup";
import { xaiReady } from "@/lib/fb-deals/xai";
import { ghlConfig, locationUsers } from "@/lib/hub/ghl";
import { hiddenTeamIds, shownInTeam } from "@/lib/hub/team";
import { loadAgent, loadForms, loadTitlePresets } from "@/lib/offers/aar-store";

export const metadata: Metadata = { title: "Settings | Highlander REI" };
// "Run now" on the ARV accuracy tab runs the backtest in a Server Action (~40 s).
export const maxDuration = 300;

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; error?: string; success?: string; type?: string; q?: string }>;
}) {
  const me = await requireAdmin();
  const params = await searchParams;
  const activeTab = (["password", "team", "connections", "boards", "dialer", "numbers", "notifications", "arv", "offers", "templates"].includes(params.tab ?? "") ? params.tab : "password") as SettingsTab;
  const [team, ghlUsers, hiddenIds] =
    activeTab === "team"
      ? await Promise.all([
          prisma.adminUser.findMany({ orderBy: { createdAt: "asc" } }),
          ghlConfig() ? locationUsers().catch(() => []) : Promise.resolve([]),
          hiddenTeamIds(),
        ])
      : [[], [], null];
  const crmTeam = ghlUsers.map((u) => ({ id: u.id, name: u.name, shown: shownInTeam(u, hiddenIds) }));
  const pendingAssignments = activeTab === "connections" ? await prisma.callAssignment.count({ where: { status: "pending" } }) : 0;
  const lastLiveSync = activeTab === "connections"
    ? await prisma.importRun.findFirst({ where: { source: "reso-incremental", status: { in: ["completed", "completed_with_errors", "partial"] } }, orderBy: { startedAt: "desc" }, select: { completedAt: true } })
    : null;
  const arvRun = activeTab === "arv" ? await prisma.arvAccuracyRun.findFirst({ orderBy: { createdAt: "desc" } }) : null;
  const arvSamples = activeTab === "arv" ? await prisma.arvSample.findMany({ orderBy: { createdAt: "asc" } }) : [];
  const hubSettings = activeTab === "boards" ? await loadHubSettings() : null;
  const dialerOutcomes = activeTab === "dialer" ? await loadOutcomes() : null;
  // Opening Phone Numbers also puts any new Telnyx number on Highlander's voice app (lib/hub/telnyx-setup.ts).
  const [lines, numberSetup] =
    activeTab === "numbers" ? await Promise.all([textLines().catch(() => []), setupTelnyxNumbers().catch(() => null)]) : [null, null];
  const ghlProblem = activeTab === "numbers" ? await ghlNumbersProblem() : null;
  const notifyPrefs = activeTab === "notifications" ? parsePrefs(await kvGet(prefsKey(me.userId)).catch(() => null)) : null;
  const myCell = activeTab === "numbers" || activeTab === "notifications" ? ((await prisma.adminUser.findUnique({ where: { id: me.userId }, select: { forwardingPhone: true } }))?.forwardingPhone ?? null) : null;
  // The Grok connector link carries the secret: it's only drawn on this admin-only tab.
  const grokSecret = process.env.GROK_API_SECRET;
  const offerSetup = activeTab === "offers" ? { agent: await loadAgent(), forms: await loadForms(), titles: await loadTitlePresets() } : null;
  const grok = activeTab === "connections" ? { url: grokSecret ? `https://highlanderrei.com/api/mcp/${encodeURIComponent(grokSecret)}` : null, xaiReady: xaiReady() } : null;
  const dialerConfigured = Boolean(process.env.COLD_CALL_DOGS_URL && process.env.INTEGRATION_SHARED_SECRET);

  return (
    <SettingsView
      tab={activeTab}
      success={params.success}
      error={params.error}
      team={team.map((m) => ({ id: m.id, name: m.name, email: m.email, role: m.role }))}
      meId={me.userId}
      crmTeam={crmTeam}
      hubSettings={hubSettings}
      dialerOutcomes={dialerOutcomes}
      textLines={lines}
      numberSetup={numberSetup}
      notifyPrefs={notifyPrefs}
      grok={grok}
      offerSetup={offerSetup}
      templates={activeTab === "templates" ? <TemplatesView searchParams={{ type: params.type, q: params.q }} /> : null}
      myCell={myCell}
      ghlProblem={ghlProblem}
      arvRun={arvRun && { createdAt: arvRun.createdAt, summary: arvRun.summary as unknown as ArvAccuracySummary }}
      arvSamples={arvSamples}
      dialerConfigured={dialerConfigured}
      pendingAssignments={pendingAssignments}
      resoConfigured={isResoConfigured()}
      lastLiveSync={lastLiveSync?.completedAt?.toISOString() ?? null}
    />
  );
}
