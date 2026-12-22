# Highlander admin, copied from the True Home Capital admin — design

Date: 2026-12-22 · Repo: `highlanderbuyshomes/highlander-rei` · Live at highlanderrei.com/admin

## Why

Steven built a strong admin for True Home Capital (THC) at truehomecapital.com/admin: a Control Center, the
Buyers page with List / Pipeline / Inbox views, E-Sign, Tasks, Marketing, Revenue. He wants the same tools for
Highlander REI, run off Highlander's own GoHighLevel account on fastlead.io, and kept completely separate from THC.

## Goals

- highlanderrei.com/admin gets THC's admin, **copied** (code copied into this repo; THC's repo is not changed).
- Every lead, contact, conversation and pipeline comes from the **fastlead.io GHL account** only.
- Highlander branding everywhere except Marketing, which carries **Steven Culebro / eXp Realty** branding.
- Phones work as well as THC's after PR #193–#195 (locked screen, steady threads, filter icon).

## Anti-goals (a failure even if it works)

- Any True Home Capital data, key, lead, contact, domain or link appearing in Highlander, or the reverse.
  No shared database, GHL token, REsimpli connection, env var, email sender or Vercel project.
- Any change to the THC repo or truehomecapital.com.
- Losing Highlander's existing Search, Dialer or Agreements work. (The previously uncommitted signer-delivery and
  email-sequence work was merged to main in PR #47 on 2026-12-22; build from current `main`.)

## Menu (decided by Steven)

| Item | Source | Notes |
|---|---|---|
| **Dashboard** | THC `admin/page.tsx` + `control-center.tsx` | THC's Control Center view, named **Dashboard** in Highlander (replaces the current Dashboard). Monitors all communications across Sellers, Buyers, Agent Outreach and Investors: unanswered and positive replies per pipeline, notifications bell, plus stage counts per pipeline (builder's call; THC's REsimpli seller KPIs are not ported). All from fastlead GHL. |
| **Pipeline** | THC `admin/buyers/*`, `admin/buyer-list/*` | Replaces "Acquisitions". Subtabs **Sellers · Buyers · Agent Outreach · Investors**, each with List View, Pipeline board and Inbox exactly like THC's Buyers page. |
| **E-Sign** | Highlander Agreements (kept) | Renamed from Agreements. Screens restyled to THC's E-Sign view (clean list, Waiting/Signed/Cancelled + date filters, numbered send steps, Lucide icons). Highlander's templates, PDF stamping and guided signing flow stay underneath. |
| **Search** | Highlander (kept as is) | Property search, comps, InvestorBase buyers. |
| **Dialer** | Highlander (kept as is) | Steven will revamp it later; carry it over unchanged. |
| **Tasks** | THC `admin/tasks` | Task list stored in Highlander's database (builder's call; not GHL tasks). THC's transaction-coordinator tab is REsimpli-based and is left out. |
| **Marketing** | THC `admin/marketing` (+ `signups`) | Steven Culebro / eXp Realty branding, not Highlander. Two parts: **Cold emails** — write and send cold emails to sellers and to buyers, picking recipients from the GHL pipelines; sent through GHL so replies land in GHL conversations and show in the Inbox (builder's call). **Website signups** — people who opt in on Steven's website get access to the MLS deal in exchange for their info; each opt-in is listed here and created as a GHL contact. THC's Social page is left out: Steven will build Grok-driven Facebook posting himself later. |
| **Revenue** | THC `admin/revenue` (look only) | Steven's personal dealflow, **entered by hand** (add / edit / delete a deal with date and amount). Totals by **month, quarter and year**, with filters to switch between them. No GHL or REsimpli source. |
| **Settings** | THC `admin/settings` merged with Highlander settings | Keeps Highlander's user/caller management and GHL panel. |

**Left out:** Deals, AI Agents, Tracker, Offers (Highlander's Transaction Desk offer form is removed from the menu
for now; its code can stay in the repo), and **Our Buyers** (`/admin/buyers` acquisition areas / buy boxes) is removed —
the Pipeline › Buyers subtab takes over that route. Also out: the public buyer site (truedealhub / `/buy`) and THC's `/sign`
public page — Highlander already has its own `/sign/[token]`.

## Approaches considered

- **A. Copy THC's admin code into `highlander-rei` (chosen).** One app, one login, one Highlander database. Search,
  Dialer and E-Sign stay where they work. Cost: the two codebases diverge; later THC fixes are copied by hand.
- **B. Copy the whole THC repo as a second app** mounted at highlanderrei.com/admin. Easier to pull THC fixes later,
  but Search/Dialer/E-Sign would sit in a different app and database (two logins or a migration), plus a second
  database and Vercel project. Rejected.

## Constraints

- `highlander-rei` is Next.js 16.2.6 + Prisma 7 on Neon, Tailwind v4, JWT session (`lib/session.ts`) with roles
  `admin` and `caller` (callers only see Dialer). THC is Next 16.3.8 with raw `sql` tagged templates on Neon,
  `lucide-react`, its own auth. Copied code must run on Highlander's stack: Highlander's session/roles, Highlander's
  database. Read `node_modules/next/dist/docs/` before writing Next code (AGENTS.md).
- New tables go into Highlander's database via the repo's existing migration path (Prisma). Raw SQL helpers may be
  kept where porting to Prisma isn't worth it, but they use Highlander's `DATABASE_URL`.
- GHL: one location on fastlead.io. Needs `GHL_API_TOKEN` and `GHL_LOCATION_ID` for that account in Vercel (Steven
  provides). The existing `GHL_WEBHOOK_URL` acquisitions route keeps working.
- REsimpli is not used. Anything in the copied code that reads REsimpli is removed or rewired to GHL.
- Every UI change: desktop + phone screenshots before the PR.

## Data sources (GHL)

- Each Pipeline subtab maps to one GHL pipeline in the fastlead account. First build step: list the account's
  pipelines and match them to Sellers / Buyers / Agent Outreach / Investors; ask Steven about any that don't match.
- THC's mirror (`ghl-inbox.ts`, `ghl_buyers`, `buyers` / `buyer_replies`, watermarks in kv) is copied and pointed at
  fastlead. Sellers, Agent Outreach and Investors use the same mirror and views as Buyers, keyed by pipeline
  (THC already does this for Agent Outreach through `BoardProvider`/`boards.ts`).
- Dashboard tiles, the all-pipelines conversation monitor and positive replies come from these pipelines and conversations.
- Sellers, Investors and Agent Outreach get the plain List / Pipeline / Inbox views; buyer-only extras (deal blasts, buyer dialer, sign-ups, buyer logins) stay on Buyers (builder's call).
- "Open in GHL" links use the fastlead white-label domain if it has one, via an env var defaulting to app.gohighlevel.com (builder's call).

## Open to confirm while building

- Which site is "Steven's website" for signups, and how an opted-in person receives the MLS deal (shown on the
  thank-you screen vs emailed a link). Builder's default: the signup form posts to a Highlander endpoint, the
  person is shown the deal link right away and also emailed it.

## What's left to the builder

- The order of work (suggested: shell + nav + branding → Pipeline (the biggest piece) → Dashboard → E-Sign
  restyle → Tasks / Marketing / Revenue / Settings).
- File layout inside `app/admin/(protected)/`, and whether a given THC helper is ported to Prisma or kept as SQL.
- Exact colors and type, taken from Highlander's current admin (`AdminBrand`, `globals.css`) for the Highlander
  look, and a simple Steven Culebro / eXp header for Marketing.
