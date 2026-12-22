# Highlander admin from the THC admin — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** highlanderrei.com/admin gets a copy of the THC admin (Dashboard, Pipeline ×4, Tasks, Marketing, Revenue, Settings) in Highlander branding, wired only to the fastlead GHL account, alongside Highlander's Search, Dialer and E-Sign.

**Architecture:** THC source is copied (never moved) from `~/Developer/Github/true-home-capital/src` into this repo. Copied libraries live in `lib/hub/` and copied screens in `app/admin/(protected)/…`; THC's `@/lib/x` imports become `@/lib/hub/x`. Copied code keeps THC's raw `sql` (Neon) against Highlander's `DATABASE_URL`; every new table is also declared in `prisma/schema.prisma` (with `@@map`) so `prisma db push` never drops it. REsimpli, deals, KPIs and TC code are not copied, and their call sites are cut.

**Tech Stack:** Next.js 16.2.6, React 19, Tailwind v4, Prisma 7 + `@neondatabase/serverless`, `lucide-react`, GHL API (`services.leadconnectorhq.com`, Version `2021-07-28`).

**Spec:** `docs/superpowers/specs/2026-12-22-highlander-admin-from-thc-design.md`

## Global Constraints

- THC repo and truehomecapital.com: read only. No THC key, domain, logo, email sender, REsimpli id or link may appear in this repo (`grep -riE "truehomecapital|true home capital|truedealhub|resimpli|thc-admin"` over changed files returns nothing but comments citing the source).
- GHL env only: `GHL_API_TOKEN`, `GHL_LOCATION_ID` (fastlead), optional `GHL_APP_URL` (default `https://app.gohighlevel.com`).
- Work on branch `feat/hub-admin`; open a **draft** PR; **do not merge** and **do not run migrations against the production database** — both wait for Steven.
- Highlander look: Tailwind tokens `navy` = `#2478c5` (Highlander admin blue), `navy-deep` = `#1b5e9c`, `gold` = `#B8962E`, `gold-soft` = `#f6efdc`, `canvas` = `#f8f7f4`, `line` = `#e8e7e2`, `ink` = `#111110`, `muted` = `#8a8a84`; wordmark from `AdminBrand.tsx`. Marketing uses Steven Culebro / eXp Realty branding.
- Roles: `admin` sees everything; `caller` sees only Dialer (keep `lib/session.ts` behaviour).
- Read `node_modules/next/dist/docs/` before Next-specific code (AGENTS.md). Next 16.2, not 16.3: `next typegen` and `LayoutProps`/`PageProps` globals may differ — check.
- Every UI task ends with desktop (1440) and phone (390) screenshots from a throwaway `app/zz-preview` page with sample data (deleted before commit).

## Review Focus

- GHL not configured (no token): every page renders with an empty state and a "Connect GHL in Settings" note, never a crash.
- A board whose GHL pipeline isn't found by name: that subtab shows "Pipeline not found in GHL: <name>", other boards still work.
- Caller-role session opening `/admin/pipeline/…` or `/admin/revenue`: redirected to Dialer, not shown data.
- Phone (390px): Pipeline inbox locked screen (THC PR #193 behaviour) and filter icon top-left (PR #195) carried over.
- Revenue period boundaries: a deal dated Mar 31 counts in Q1 and March; Dec 31 in that year, by local date, not UTC.

---

### Task 1: Foundation — tokens, libs, schema, shell and nav

**Files:**
- Modify: `app/globals.css` (add THC `@theme inline` tokens with the Highlander values above, plus THC's `animate-menu-in`, `animate-rise`, `app-locked` rules)
- Modify: `package.json` (+ `lucide-react`)
- Create: `lib/hub/{db,format,sentiment,ghl,ghl-pipeline,ghl-inbox,ghl-buyers,boards,buyer-directory,buyer-records,buyers,dispo-inbox,market-tags,arizona-places,tennessee-places,map-point,geocode,mail,tasks,users,viewer}.ts` copied from THC `src/lib`, REsimpli/deal code removed
- Create: `lib/hub/auth.ts` — adapter over `lib/session.ts`: `requireHubAdmin(): Promise<{ userId: string; name: string }>` (redirects callers to `/admin/dialer`, anonymous to `/admin/login`)
- Modify: `prisma/schema.prisma` — models for every table the copied code reads/writes (`kv`, `buyers`, `buyer_replies`, `buyer_marks`, `ghl_buyers`, `hub_tasks`, `revenue_deals`, `signups`, `cold_emails`), each `@@map`ped to the THC table name
- Create: `prisma/migrations/<ts>_hub_admin/migration.sql`
- Create: `app/admin/(protected)/hub-nav.tsx` — THC `nav.tsx` (`AdminShell`, `AdminNav`, `usePopover`) rebranded; `PAGES` = Dashboard `/admin/dashboard`, Pipeline `/admin/pipeline`, E-Sign `/admin/agreements`, Search `/admin/search`, Dialer `/admin/dialer`, Tasks `/admin/tasks`, Marketing `/admin/marketing`, Revenue `/admin/revenue`, Settings `/admin/settings`
- Modify: `app/admin/(protected)/layout.tsx` + `nav-items.tsx` + `AdminSidebar.tsx`/`AdminMobileNav.tsx` — same nine items; Offers and Our Buyers removed from nav; `/admin/offers` and `/admin/buyers` redirect to `/admin/pipeline`
- Test: `lib/hub/boards.test.ts`, `lib/hub/sentiment.test.ts` (copied from THC)

**Interfaces — Produces:**
- `sql` tagged template from `lib/hub/db.ts` on `DATABASE_URL`
- `ghlConfig(): { token: string; locationId: string } | null`, `ghlContactUrl(id: string): string` (uses `GHL_APP_URL`)
- `type BoardKey = "sellers" | "buyers" | "agents" | "investors"`; `boardOf(k): Board` with `{ key, label, ghlPipeline: string, nav: string, buyerExtras: boolean }`; `BOARDS` in that order; GHL pipeline names default to `Sellers`, `Buyers`, `Agent Outreach`, `Investors` and are overridable in kv `board_pipelines`
- `requireHubAdmin()`

- [ ] **Step 1:** `git worktree add -b feat/hub-admin <dir> origin/main`; `pnpm install`; `pnpm add lucide-react`
- [ ] **Step 2:** Copy the libs listed; replace imports `@/lib/x` → `@/lib/hub/x`; delete code paths that import `resimpli`, `sync`, `leads`, `kpi*`, `tc*`, `deal*`, `listings`, `zapier`, `drive*`, `indexnow`, `public-seo`, `meta`; `boards.ts` gets the 4 boards above (`buyerExtras` true only for `buyers`)
- [ ] **Step 3:** Copy tests `boards`, `buyer-records`, `sentiment`; add `boards.test.ts` assertions: `BOARDS.map(b=>b.key)` equals `["sellers","buyers","agents","investors"]`; only `boardOf("buyers").buyerExtras` is true. Run `pnpm vitest run lib/hub` → PASS
- [ ] **Step 4:** Schema models + migration SQL; `pnpm prisma validate` → valid; `pnpm prisma migrate diff --from-schema-datamodel <main schema> --to-schema-datamodel prisma/schema.prisma --script` contains only `CREATE TABLE`/`CREATE INDEX` (no DROP/ALTER of existing tables)
- [ ] **Step 5:** Tokens, shell, nav, redirects; `npx tsc --noEmit` and `pnpm lint` clean; screenshots of nav open on phone and desktop
- [ ] **Step 6:** Commit `feat(hub): foundation — libs, schema, Highlander shell and nav`

### Task 2: Pipeline — four boards with List / Pipeline / Inbox

**Files:**
- Create: `app/admin/(protected)/pipeline/page.tsx` (redirect to `/admin/pipeline/sellers`), `pipeline/[board]/page.tsx` (THC `buyers/page.tsx` with `board` from the route, `?tab=list|pipeline|inbox`)
- Create: `app/admin/(protected)/pipeline/_ui/*` — THC `buyers/*` and `buyer-list/*` (buyers-view, pipeline-view, chat, contact-bits, tabs, tag-search, board-context, use-locked-screen, buyer-list-view, buyer-dialer, dialer-shared, dialer-actions) + `actions.ts`, `bulk-*`, `buyer-header-*`, `ghl-mark`
- Create: `pipeline/_ui/board-tabs.tsx` — subtab bar `Sellers · Buyers · Agent Outreach · Investors` above THC's `ViewToggle`, links keep the current `tab`

**Interfaces:** Consumes Task 1 (`boardOf`, `sql`, `ghl*`, `requireHubAdmin`). Produces `/admin/pipeline/[board]` routes and `positiveReplies(board?: BoardKey, limit?: number): Promise<PositiveReply[]>` in `lib/hub/positive-replies.ts` (THC version generalised over boards; `PositiveReply` gains `board: BoardKey`).

- [ ] **Step 1:** Copy views; buyer-only features (deal blasts, buyer dialer, sign-ups, buyer logins, buy-box filters) render only when `board.buyerExtras`
- [ ] **Step 2:** `positive-replies.test.ts`: rows from two boards → `positiveReplies("sellers")` returns only sellers rows; no-GHL config → `[]` (mock `sql`)
- [ ] **Step 3:** Pipeline-not-found and GHL-not-configured empty states (Review Focus 1–2)
- [ ] **Step 4:** tsc, lint, vitest; screenshots: each board's List, Pipeline and Inbox on desktop; Inbox list + thread + filter panel on phone
- [ ] **Step 5:** Commit `feat(hub): Pipeline with Sellers, Buyers, Agent Outreach, Investors`

### Task 3: Dashboard — all-pipeline communications monitor

**Files:** Replace `app/admin/(protected)/dashboard/page.tsx` with THC `page.tsx` + `control-center.tsx` + `header-tools.tsx` + `header-actions.ts`, rebuilt on GHL: per board a card with stage counts, unanswered count, positive replies (links to `/admin/pipeline/<board>?tab=inbox&c=<id>`); notifications bell totals all boards. No REsimpli KPI tiles.

- [ ] **Step 1:** `lib/hub/dashboard.ts` `dashboardData(): Promise<{ boards: { key: BoardKey; stages: { name: string; count: number }[]; unanswered: number; positive: PositiveReply[] }[] }>`; test: no GHL → four boards with empty arrays and zeros
- [ ] **Step 2:** View; screenshots desktop/phone
- [ ] **Step 3:** Commit `feat(hub): Dashboard monitors all four pipelines`

### Task 4: E-Sign restyle

**Files:** `app/admin/(protected)/agreements/page.tsx`, `agreements/new/*`, `agreements/[id]/*` — restyle to THC `sign/sign-admin.tsx` (cards, Lucide icons, status chips, Waiting/Signed/Cancelled + Sent-within filters with counts, search, numbered steps, custom `Dropdown`). Data, actions, templates, stamping and `/sign/[token]` untouched. Page title and nav say "E-Sign".

- [ ] **Step 1:** Map Highlander agreement statuses → Waiting / Signed / Cancelled; test the mapping function `esignStatus(a): "waiting" | "signed" | "cancelled"`
- [ ] **Step 2:** Restyle list, new, detail; existing agreement tests still pass
- [ ] **Step 3:** Screenshots desktop/phone; commit `feat(hub): E-Sign in the new view`

### Task 5: Tasks

**Files:** `app/admin/(protected)/tasks/*` from THC `tasks/page.tsx` + `tasks-view.tsx` + `task-dialog.tsx` + `due-date-picker.tsx` + `assignees.tsx`; data in `hub_tasks` via `lib/hub/tasks.ts`; assignees = Highlander `AdminUser`s. TC tab not copied.

- [ ] Tests for `lib/hub/tasks.ts` create/complete/list ordering (mock `sql`); screenshots; commit `feat(hub): Tasks`

### Task 6: Revenue (manual)

**Files:** `app/admin/(protected)/revenue/*` in THC's revenue look; `lib/hub/revenue.ts`: `type RevenueDeal = { id: string; date: string /* YYYY-MM-DD */; address: string; amount: number; note: string }`, `addDeal`, `updateDeal`, `deleteDeal`, `listDeals`, `totals(deals, period: "month" | "quarter" | "year"): { key: string; label: string; total: number; count: number }[]`.

- [ ] **Step 1:** Tests: `totals` on `2026-03-31` → month `2026-03`, quarter `2026-Q1`; `2026-12-31` → year `2026`; empty → `[]`
- [ ] **Step 2:** View with Month / Quarter / Year switch, year filter, add/edit/delete; screenshots; commit `feat(hub): Revenue tracked by hand`

### Task 7: Marketing (Steven Culebro / eXp)

**Files:** `app/admin/(protected)/marketing/*`: tabs **Cold emails** and **Signups**; `lib/hub/cold-email.ts` `sendColdEmail({ board: "sellers" | "buyers", contactIds: string[], subject: string, body: string }): Promise<{ sent: number; failed: { id: string; error: string }[] }>` via GHL conversations email; `app/api/signup/route.ts` public `POST { name, email, phone, source? }` → validates, stores in `signups`, upserts GHL contact tagged `website-signup`, returns `{ ok: true, dealUrl }` (deal URL from kv `signup_deal_url`, set in Settings); CORS allows origins from kv `signup_origins`.

- [ ] **Step 1:** Tests: signup validation (missing email and phone → 400; duplicate email updates, not duplicates); `sendColdEmail` with no GHL → all failed with "GHL not connected"
- [ ] **Step 2:** Views with Steven Culebro / eXp header; screenshots; commit `feat(hub): Marketing — cold emails and website signups`

### Task 8: Settings

**Files:** `app/admin/(protected)/settings/*`: keep Highlander sections (users/callers, `GhlPanel`), add THC-style sections: GHL connection status, board → GHL pipeline names (kv `board_pipelines`), signup deal URL and allowed origins.

- [ ] Screenshots; commit `feat(hub): Settings for boards and signups`

### Task 9: Verify and hand off

- [ ] `npx tsc --noEmit`, `pnpm lint`, `pnpm vitest run`, `pnpm build` all pass
- [ ] Separation grep (Global Constraints) returns nothing
- [ ] Push `feat/hub-admin`, open **draft** PR with screenshots list, migration SQL and the env vars Steven must set; confirm the Vercel preview builds. Do not merge.
