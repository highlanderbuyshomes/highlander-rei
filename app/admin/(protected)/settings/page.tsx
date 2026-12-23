import { requireAdmin } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";
import { isResoConfigured } from "@/lib/integrations/reso";
import { SettingsView, type SettingsTab } from "./settings-view";
import type { ArvAccuracySummary } from "@/lib/search/backtest";
import { loadHubSettings } from "@/lib/hub/settings";
import { loadOutcomes } from "@/lib/hub/dialer-store";

export const metadata: Metadata = { title: "Settings | Highlander REI" };
// "Run now" on the ARV accuracy tab runs the backtest in a Server Action (~40 s).
export const maxDuration = 300;

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; error?: string; success?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const activeTab = (["password", "team", "connections", "boards", "dialer", "arv", "billing"].includes(params.tab ?? "") ? params.tab : "password") as SettingsTab;
  const team = activeTab === "team" ? await prisma.adminUser.findMany({ orderBy: { createdAt: "asc" } }) : [];
  const pendingAssignments = activeTab === "connections" ? await prisma.callAssignment.count({ where: { status: "pending" } }) : 0;
  const lastLiveSync = activeTab === "connections"
    ? await prisma.importRun.findFirst({ where: { source: "reso-incremental", status: { in: ["completed", "completed_with_errors", "partial"] } }, orderBy: { startedAt: "desc" }, select: { completedAt: true } })
    : null;
  const arvRun = activeTab === "arv" ? await prisma.arvAccuracyRun.findFirst({ orderBy: { createdAt: "desc" } }) : null;
  const arvSamples = activeTab === "arv" ? await prisma.arvSample.findMany({ orderBy: { createdAt: "asc" } }) : [];
  const hubSettings = activeTab === "boards" ? await loadHubSettings() : null;
  const dialerOutcomes = activeTab === "dialer" ? await loadOutcomes() : null;
  const dialerConfigured = Boolean(process.env.COLD_CALL_DOGS_URL && process.env.INTEGRATION_SHARED_SECRET);

  return (
    <SettingsView
      tab={activeTab}
      success={params.success}
      error={params.error}
      team={team.map((m) => ({ id: m.id, name: m.name, email: m.email, role: m.role }))}
      hubSettings={hubSettings}
      dialerOutcomes={dialerOutcomes}
      arvRun={arvRun && { createdAt: arvRun.createdAt, summary: arvRun.summary as unknown as ArvAccuracySummary }}
      arvSamples={arvSamples}
      dialerConfigured={dialerConfigured}
      pendingAssignments={pendingAssignments}
      resoConfigured={isResoConfigured()}
      lastLiveSync={lastLiveSync?.completedAt?.toISOString() ?? null}
      ghlWebhookConfigured={Boolean(process.env.GHL_WEBHOOK_URL)}
    />
  );
}
