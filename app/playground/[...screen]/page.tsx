// One playground screen: the real admin view with sample data, inside the real admin frame.
// Dev-only (404 elsewhere). To add a screen: add a branch below and an entry in ../_screens.ts.
import { notFound } from "next/navigation";
import { DEFAULT_GREETING } from "@/lib/hub/call-routing";
import { connection } from "next/server";
import { BOARDS, isBoardKey, isBoardView } from "@/lib/hub/boards";
import { clock } from "@/lib/hub/format";
import { parseRange, parseTab } from "@/lib/esign-status";

import { DashboardView } from "@/app/admin/(protected)/dashboard/dashboard-view";
import { BoardProvider } from "@/app/admin/(protected)/pipeline/_ui/board-context";
import { BuyerListView } from "@/app/admin/(protected)/pipeline/_ui/buyer-list-view";
import { BuyersView } from "@/app/admin/(protected)/pipeline/_ui/buyers-view";
import { PipelineView } from "@/app/admin/(protected)/pipeline/_ui/pipeline-view";
import { ESignHeader } from "@/app/admin/(protected)/agreements/_ui/esign-header";
import { ESignList } from "@/app/admin/(protected)/agreements/_ui/esign-list";
import { TEMPLATE_TYPES, TemplatesBody } from "@/app/admin/(protected)/agreements/templates-body";
import NewAgreementForm from "@/app/admin/(protected)/agreements/new/NewAgreementForm";
import { AgreementDetailView } from "@/app/admin/(protected)/agreements/[id]/AgreementDetailView";
import PdfFieldEditor from "@/app/admin/(protected)/agreements/templates/[type]/PdfFieldEditor";
import MlsSearchWorkspace from "@/app/admin/(protected)/search/MlsSearchWorkspace";
import { TasksView } from "@/app/admin/(protected)/tasks/tasks-view";
import { MarketingShell } from "@/app/admin/(protected)/marketing/marketing-shell";
import { ColdEmailView } from "@/app/admin/(protected)/marketing/cold-email-view";
import { SignupsView } from "@/app/admin/(protected)/marketing/signups-view";
import { HomeAlertsView } from "@/app/admin/(protected)/marketing/home-alerts-view";
import { RevenueView } from "@/app/admin/(protected)/revenue/revenue-view";
import { SettingsView, type SettingsTab } from "@/app/admin/(protected)/settings/settings-view";
import { LoginView } from "@/app/admin/login/login-view";
import { pageWide } from "@/app/admin/(protected)/_ui/look";

import { noop, noopOk } from "../_fixtures/actions";
import { dashboard } from "../_fixtures/dashboard";
import { directory, inbox, pipeline, STAGES, stageByContact } from "../_fixtures/pipeline";
import { agreementDetail, agreements, byTab, esignCounts, signerContacts, templateInfo } from "../_fixtures/esign";
import { searchResults } from "../_fixtures/search";
import { revenue, tasks, TEAM } from "../_fixtures/team";
import { coldContacts, coldEmailLog, homeAlerts, signups } from "../_fixtures/marketing";
import { arvRun, arvSamples, hubSettings, offerAgent, settingsLines, settingsTeam } from "../_fixtures/settings";
import { DEFAULT_PREFS } from "@/lib/hub/notify-prefs";
import { DialerDemo } from "../_ui/dialer-demo";
import { DialerView, type DialerSeed } from "@/app/admin/(protected)/dialer/_ui/dialer-view";
import { dialerLists, dialerOutcomes, ghlSeed, pipelineSeed, smartLists as dialerSmartLists, uploadSeed } from "../_fixtures/dialer";
import { Shell } from "../_ui/shell";

type Query = Record<string, string | string[] | undefined>;
type Props = { params: Promise<{ screen: string[] }>; searchParams: Promise<Query> };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const SETTINGS_TABS: SettingsTab[] = ["password", "team", "connections", "boards", "dialer", "numbers", "notifications", "arv", "offers", "templates"];

export default async function PlaygroundScreen({ params, searchParams }: Props) {
  if (process.env.NODE_ENV !== "development") notFound();
  await connection();
  const [{ screen }, query] = await Promise.all([params, searchParams]);
  const q = (k: string) => one(query[k]);
  const { now, today } = clock();
  const path = screen.join("/");

  switch (path) {
    case "dashboard": {
      const board = q("board");
      return (
        <Shell active="dashboard" ownHeader>
          <DashboardView data={dashboard(now)} now={now} initialBoard={isBoardKey(board) ? board : "all"} />
        </Shell>
      );
    }

    case "esign": {
      const templates = q("tab") === "templates";
      const typeFilter = q("type") ?? "";
      const search = (q("q") ?? "").trim();
      let body: React.ReactNode;
      if (templates) {
        const filtered = TEMPLATE_TYPES.filter((t) => (!typeFilter || t.type === typeFilter) && (!search || `${t.name} ${t.description}`.toLowerCase().includes(search.toLowerCase())));
        body = <main className={`${pageWide} space-y-4`}><TemplatesBody filtered={filtered} byType={templateInfo(now)} typeFilter={typeFilter || undefined} q={search || undefined} /></main>;
      } else {
        const filters = { tab: parseTab(q("status")), range: parseRange(q("sent")), q: search, type: typeFilter };
        const all = agreements(now).filter((r) => (!filters.type || r.type === filters.type) && (!search || `${r.address} ${r.sellers}`.toLowerCase().includes(search.toLowerCase())));
        const rows = byTab(all, filters.tab);
        body = (
          <main className={`${pageWide} min-w-0`}>
            <ESignList rows={rows} counts={esignCounts(all)} filters={filters} total={rows.length} page={1} pageSize={50} now={now} />
          </main>
        );
      }
      return (
        <Shell active="sign" title="E-Sign">
          <div className="flex min-h-[calc(100vh-56px)] flex-col bg-canvas">
            <ESignHeader title={templates ? "Templates" : "Documents"} />
            {body}
          </div>
        </Shell>
      );
    }

    case "esign/new":
      return (
        <Shell active="sign" title="E-Sign">
          <NewAgreementForm defaultType={q("template") ?? ""} />
        </Shell>
      );

    case "esign/detail":
      return (
        <Shell active="sign" title="E-Sign">
          <AgreementDetailView
            a={{ ...agreementDetail(now), ...(q("type") ? { type: q("type")! } : {}) }}
            contacts={signerContacts()}
            actions={{
              updateStatus: noop,
              remove: noop,
              update: noop,
              addSigner: noop,
              removeSigner: noop,
              updateSignerEmail: noopOk,
              createSignerContact: noopOk,
              sendSigner: noopOk,
              sendLinks: noopOk,
            }}
            baseUrl="http://localhost:3000"
            signingUrl="http://localhost:3000/sign/playground-token"
            emailEnabled
            sendBlockedReasons={[]}
            dataFields={["data:agreementDate", "data:seller1Name", "data:seller2Name", "data:purchasePrice", "data:earnestMoney", "data:closingDate"]}
          />
        </Shell>
      );

    case "esign/template-fields":
      return (
        <Shell active="sign" title="E-Sign">
          <PdfFieldEditor pdfUrl={null} initialFields={[]} initialSignerCount={3} signerLabels={["Seller 1", "Seller 2", "Buyer"]} onSave={noop} />
        </Shell>
      );

    case "search":
      return (
        <Shell active="search" title="Search">
          <MlsSearchWorkspace initial={searchResults()} />
        </Shell>
      );

    case "dialer": {
      // ?view=buyers: the Buyers board's own call session. Otherwise the Dialer page, on the source picked.
      if (q("view") === "buyers")
        return (
          <Shell active="dialer" ownHeader>
            <DialerDemo buyers={directory("buyers", now).slice(0, 6)} sampleTexts={inbox("buyers", now)[0].messages} />
          </Shell>
        );
      const src = q("source");
      const seed: DialerSeed =
        src === "upload"
            ? { source: "upload", upload: q("preview") === "0" ? undefined : uploadSeed() }
            : src === "ghl"
              ? { source: "ghl", ghl: ghlSeed(now) }
              : { source: "pipeline", pipeline: pipelineSeed(now) };
      return (
        <Shell active="dialer" ownHeader>
          <DialerView
            outcomes={dialerOutcomes}
            lists={dialerLists(now)}
            smartLists={dialerSmartLists}
            ghlConnected={q("ghl") !== "0"}
            now={now}
            seed={{ ...seed, pipeline: seed.pipeline ?? pipelineSeed(now), ghl: seed.ghl ?? ghlSeed(now) }}
          />
        </Shell>
      );
    }

    case "tasks":
      return (
        <Shell active="tasks" ownHeader>
          <TasksView now={now} today={today} users={TEAM} tasks={tasks(now, today)} viewerId={TEAM[0].id} />
        </Shell>
      );

    case "marketing": {
      const tab = q("tab") === "signups" ? "signups" : q("tab") === "homes" ? "homes" : "email";
      const homes = homeAlerts(now);
      return (
        <Shell active="marketing" ownHeader>
          <MarketingShell tab={tab}>
            {tab === "signups" ? (
              <SignupsView signups={signups(now)} />
            ) : tab === "homes" ? (
              <HomeAlertsView
                rows={homes.rows}
                activity={homes.activity}
                defaultTestTo={{ email: "you@example.com", phone: "(602) 555-0100" }}
                numbers={[{ number: "+16025550100", label: "Homes" }]}
                sampleCards={Object.fromEntries(homes.rows.map((r, i) => {
                  const p = pipeline("buyers", now);
                  const o = p.opps[i % p.opps.length];
                  return [r.id, { opp: { ...o, contactName: r.name, name: r.name, email: r.email || null, phone: r.phone || null }, stages: p.stages.map((st) => ({ id: st.id, name: st.name })), contactBase: null }];
                }))}
                textFrom="+16025550100"
                schedule="Mon & Thu, 9am"
              />
            ) : (
              <ColdEmailView contacts={coldContacts()} recent={coldEmailLog(now)} connected />
            )}
          </MarketingShell>
        </Shell>
      );
    }

    case "revenue":
      return (
        <Shell active="revenue" ownHeader>
          <RevenueView now={now} today={today} deals={revenue(today)} />
        </Shell>
      );

    case "settings": {
      const t = q("tab") as SettingsTab;
      const tab = SETTINGS_TABS.includes(t) ? t : "password";
      return (
        <Shell active="settings" title="Settings">
          <SettingsView
            tab={tab}
            success={q("success")}
            error={q("error")}
            team={settingsTeam}
            hubSettings={hubSettings}
            dialerOutcomes={dialerOutcomes}
            arvRun={arvRun(now)}
            arvSamples={arvSamples}
            resoConfigured
            lastLiveSync={new Date(now - 2 * 3600_000).toISOString()}
            meId={settingsTeam[0]?.id ?? null}
            crmTeam={[
              { id: "u1", name: "Abraham", shown: true },
              { id: "u2", name: "Eddie", shown: false },
            ]}
            textLines={settingsLines}
            callRouting={{
              forward: ["+16025550150", "+16025550151"],
              ringSecs: 20,
              voicemail: { on: true, greeting: DEFAULT_GREETING, audioUrl: null },
              drops: [
                { id: "d1", name: "Buyer follow-up", text: "Hey, it's Steven with Highlander. I've got a new deal in your area, call me back.", audioUrl: null },
                { id: "d2", name: "Seller check-in", text: "Hi, it's Steven. Just following up on your property. Give me a call back when you can.", audioUrl: null },
              ],
            }}
            numberSetup={{ numbers: settingsLines.map((l) => ({ id: l.id, number: l.number, voice: true, texting: true })), added: [] }}
            myCell="+16025550100"
            notifyPrefs={DEFAULT_PREFS}
            offerSetup={{ agent: offerAgent, forms: {}, titles: [] }}
            templates={<TemplatesBody filtered={TEMPLATE_TYPES} byType={templateInfo(now)} />}
          />
        </Shell>
      );
    }

    case "login":
      return <LoginView error={q("error")} action={noop} />;
  }

  // inbox|list|pipeline/<board>, each its own page like the admin; ?c=<thread> on Inbox.
  const [first, key, ...rest] = screen;
  // inbox/all: every board's conversations in one list, as phones open it.
  if (first === "inbox" && key === "all" && !rest.length) {
    const rows = BOARDS.flatMap((b) => inbox(b.key, now).slice(0, 3));
    const rowBoard = Object.fromEntries(BOARDS.flatMap((b) => inbox(b.key, now).slice(0, 3).map((r) => [r.id, b.key] as const)));
    return (
      <Shell active="inbox" ownHeader>
        <BoardProvider board="sellers" contactBase={null}>
          <BuyersView
            now={now}
            today={today}
            rows={rows}
            syncedAt={now - 4 * 60_000}
            syncOk
            initialOpen={q("c") ?? null}
            status={{ connected: true, error: null }}
            stages={STAGES.sellers}
            stageByPhone={Object.assign({}, ...BOARDS.map((b) => stageByContact(b.key, now)))}
            boxes={[]}
            rowBoard={rowBoard}
            stagesByBoard={Object.fromEntries(BOARDS.map((b) => [b.key, STAGES[b.key]]))}
          />
        </BoardProvider>
      </Shell>
    );
  }
  if (!isBoardView(first) || !isBoardKey(key) || rest.length) notFound();
  const c = q("c");
  const status = { connected: true, error: null };
  let view: React.ReactNode;
  if (first === "pipeline") {
    view = <PipelineView now={now} today={today} pipeline={pipeline(key, now)} error={null} connected ghlUrl={null} />;
  } else if (first === "inbox") {
    const dir = directory(key, now);
    view = (
      <BuyersView
        now={now}
        today={today}
        rows={inbox(key, now)}
        syncedAt={now - 4 * 60_000}
        syncOk
        initialOpen={c ?? null}
        status={status}
        stages={STAGES[key]}
        stageByPhone={stageByContact(key, now)}
        boxes={dir.map((d) => ({ phone: d.phone, email: d.email, states: d.states, counties: d.counties, cities: d.cities, vip: d.vip, funding: d.funding, closeTime: d.closeTime, minBeds: d.minBeds, minBaths: d.minBaths, minSqft: d.minSqft, maxSqft: d.maxSqft, minYear: d.minYear }))}
      />
    );
  } else {
    view = <BuyerListView now={now} buyers={directory(key, now)} syncedAt={now - 6 * 60_000} status={status} />;
  }
  return (
    <Shell active={first} ownHeader>
      <BoardProvider board={key} contactBase={null}>
        {view}
      </BoardProvider>
    </Shell>
  );
}
