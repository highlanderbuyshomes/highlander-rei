# Phone Alerts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every Highlander number rings the owner's cell (saved in Settings). Every inbound text is SMS-forwarded there. Missed calls, texts and new leads also arrive as push alerts from an installable Highlander app.

**Architecture:**
- The owner cell is `AdminUser.forwardingPhone`, read through one shared helper.
- The SMS webhook forwards with `telnyxSms`.
- `lib/hub/push.ts` sends web push (VAPID, `web-push`) to admin subscriptions stored in a new `PushSubscription` table.
- `app/manifest.ts` plus `public/sw.js` make /admin installable and show the pushes.
- `setupTelnyxNumbers()` moves every number onto Highlander's voice app and messaging profile.

**Tech Stack:** Next.js 16.2.6 App Router, Prisma (Neon), vitest, Telnyx v2 API, `web-push`.

**Spec:** `docs/superpowers/specs/2027-01-01-phone-alerts-design.md`

## Global Constraints

- Read `node_modules/next/dist/docs/01-app/02-guides/progressive-web-apps.md` before Task 3.
- The repo is public: never log phone numbers or message bodies. Log only `"<route>: <what failed>"` plus the error message.
- Forwarding and push failures must never change a webhook's existing work or its 200 response. Wrap each in its own try/catch.
- No My Dialer / coldcalldogs dependency.
- There is no hard-coded cell. The owner cell is the first `role: "admin"` user's `forwardingPhone`, ordered by `createdAt`.
- Forward cap: 1,200 characters, ending with `…` when cut. Push body cap: 120 characters.
- Env: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`. Push no-ops when any server key is missing.
- Inbox link format: `https://highlanderrei.com/admin/inbox/<board>?c=<contactId>`. Without a contactId, drop `?c=`.

## Review Focus

1. **A text from Steven's own cell to a Highlander line** must not be forwarded back to him. Test it in Task 1 (`shouldForward`).
2. **Texts between two Highlander lines** (e.g. a test text) must not forward. Test it in Task 1.
3. **An MMS with no text body** still forwards, with picture links only. Test it in Task 1 (`forwardBody`).
4. **A dead push subscription** (410/404, such as an uninstalled app) is deleted and doesn't block other devices. Test it in Task 2.
5. **If the forwarding phone isn't set**, the SMS webhook still logs the text and returns 200, and push still fires. Test it in Task 4.

---

### Task 1: Owner cell, Highlander lines, forward text

**Files:**
- Create: `lib/hub/owner-cell.ts`, `lib/hub/text-forward.ts`, `lib/hub/text-forward.test.ts`
- Modify: `app/api/telnyx/call-webhook/route.ts` (delete the local `ownerCell`, import the shared one)

**Interfaces:**
- Produces:
  - `ownerCell(): Promise<string | null>`, returning E.164 (use `e164` from `lib/hub/telnyx-line.ts`)
  - `highlanderLines(): Promise<string[]>`, returning E.164 numbers from kv `telnyx_numbers` (written in Task 5) plus `DEFAULT_LINE`
  - `shouldForward(input: { from: string; text: string; owner: string | null; lines: string[] }): boolean`
  - `forwardBody(input: { line: string; lineName: string; from: string; name: string | null; text: string; media: string[]; url: string }): string`
  - `forwardText(input: { line: string | null; from: string; name: string | null; text: string; media: string[]; contactId: string | null }): Promise<void>`, which never throws

- [ ] **Step 1: Write failing tests** in `lib/hub/text-forward.test.ts`:
  - `shouldForward` returns false when: `owner` is null; `from` is the owner (in any format, e.g. `(602) 555-0199` vs `+16025550199`); `from` is in `lines`; or the text is STOP/START (use `isStopText`/`isStartText`).
  - `shouldForward` returns true for a normal text.
  - `forwardBody({ line: "+14809192344", lineName: "Facebook Deals Number", from: "+16025551234", name: "Jane Doe", text: "Is it available?", media: ["https://x/1.jpg"], url: "https://highlanderrei.com/admin/inbox/buyers?c=abc" })` equals:
    ```
    Highlander Facebook Deals Number (480) 919-2344
    From (602) 555-1234 · Jane Doe
    Is it available?
    📷 https://x/1.jpg
    https://highlanderrei.com/admin/inbox/buyers?c=abc
    ```
  - When `name` is null, the second row is `From (602) 555-1234`. When `lineName` is just the pretty number, the first row is `Highlander (480) 919-2344`.
  - When `text` is empty, no blank text row appears.
  - When `text` is 5,000 chars, the result is ≤ 1,200 chars, the text portion ends with `…`, and the URL row is still last.
- [ ] **Step 2:** Run `pnpm vitest run lib/hub/text-forward.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 3: Implement** `owner-cell.ts` and `text-forward.ts`.
  - `forwardText`: resolve `ownerCell()`, `highlanderLines()` and `lineInfo(line)`. Bail if `!shouldForward`. Build the URL from `lineInfo(...).board` + contactId.
  - Send `telnyxSms(line ?? DEFAULT_LINE, owner, body)`. On throw, retry once `telnyxSms(DEFAULT_LINE, owner, body)`. On a second throw, `console.error("text-forward: forward failed", msg)`.
  - Cache `highlanderLines` per request only (no module cache).
- [ ] **Step 4:** Run the tests. Expected: PASS. Also run `pnpm vitest run lib/hub` (no regressions).
- [ ] **Step 5: Commit:** `git add lib/hub/owner-cell.ts lib/hub/text-forward.ts lib/hub/text-forward.test.ts app/api/telnyx/call-webhook/route.ts && git commit -m "Text forwarding helpers and shared owner cell"`

### Task 2: Push storage and sender

**Files:**
- Modify: `prisma/schema.prisma` (add the model, plus `pushSubscriptions PushSubscription[]` on `AdminUser`), `package.json` (add `web-push`, `@types/web-push`)
- Create: `prisma/migrations/20270101_push_subscriptions/migration.sql`, `lib/hub/push.ts`, `lib/hub/push.test.ts`

**Interfaces:**
- Produces:
  - Prisma `PushSubscription { id String @id @default(cuid()); adminUserId String; adminUser AdminUser @relation(fields:[adminUserId], references:[id], onDelete: Cascade); endpoint String @unique; p256dh String; auth String; userAgent String?; createdAt DateTime @default(now()); lastOkAt DateTime? }`
  - `type PushAlert = { title: string; body: string; url: string; tag?: string }`
  - `notifyAdmins(alert: PushAlert): Promise<{ sent: number; removed: number }>`, which never throws
  - `notifyUser(adminUserId: string, alert: PushAlert)`, with the same return type
  - `pushReady(): boolean`

- [ ] **Step 1: Write failing tests** (mock `web-push` and `@/lib/prisma` with `vi.mock`):
  - When VAPID env is missing, `notifyAdmins` returns `{ sent: 0, removed: 0 }` and never calls `sendNotification`.
  - With 3 subscriptions, where one rejects `{ statusCode: 410 }` and one rejects `{ statusCode: 500 }`, the result is `{ sent: 1, removed: 1 }` and `pushSubscription.delete` is called once with the 410 endpoint.
  - The payload sent is the JSON of `{ title, body, url, tag }`, with `body` cut to 120 chars.
  - It only queries subscriptions whose `adminUser.role === "admin"`.
- [ ] **Step 2:** Run `pnpm vitest run lib/hub/push.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Write the migration SQL to match the model (unique index on `endpoint`, FK cascade). Implement `push.ts` with `webpush.setVapidDetails` and `Promise.allSettled`. Set `lastOkAt` on success. Use TTL 86400 and urgency `high`.
- [ ] **Step 4:** Run `pnpm prisma generate && pnpm vitest run lib/hub/push.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit** the schema, migration, package files and push files.

### Task 3: Installable app, subscribe, Settings card

**Files:**
- Create:
  - `app/manifest.ts`
  - `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` (from `public/brand/highlander-mark.svg`, gold mark on `#111110`)
  - `public/sw.js`
  - `app/admin/(protected)/_ui/RegisterSW.tsx`
  - `app/api/push/subscribe/route.ts`, `app/api/push/unsubscribe/route.ts`
  - `app/admin/(protected)/settings/AlertsCard.tsx`, `app/admin/(protected)/settings/alert-actions.ts`
- Modify:
  - `app/admin/(protected)/layout.tsx` (render `<RegisterSW />`, add the `apple-touch-icon` link / `appleWebApp` metadata)
  - `app/admin/(protected)/settings/PhoneNumbersPanel.tsx` (render `<AlertsCard />` and the line "Calls and texts forward to (602) 555-0199", formatted from `forwardingPhone`)
  - `proxy.ts` (only if `/sw.js` or `/manifest.webmanifest` get redirected; check it)

**Interfaces:**
- Consumes: `notifyUser`, `pushReady` (Task 2); `requireHubAdmin` / `getSessionUser`
- Produces:
  - `POST /api/push/subscribe` (body: `PushSubscriptionJSON`), which needs `getSessionUser()` with role admin, otherwise 401. It upserts by endpoint.
  - `POST /api/push/unsubscribe` (body: `{ endpoint }`)
  - Server action `sendTestAlert(): Promise<{ ok: true; sent: number } | { error: string }>`

- [ ] **Step 1:** Build the manifest:
  - `name: "Highlander"`, `short_name: "Highlander"`
  - `start_url: "/admin"`, `scope: "/"`, `display: "standalone"`
  - `background_color: "#111110"`, `theme_color: "#111110"`
  - the icons above
- [ ] **Step 2:** `public/sw.js`:
  - `push` shows `self.registration.showNotification(title, { body, tag, icon: "/icons/icon-192.png", badge: "/icons/icon-192.png", data: { url } })`.
  - `notificationclick` focuses an existing client and navigates it to `url`, else calls `clients.openWindow(url)`.
  - No fetch handler.
- [ ] **Step 3:** `RegisterSW` registers `/sw.js` on mount (client, `"serviceWorker" in navigator`).
- [ ] **Step 4:** `AlertsCard` has these states:
  - **Unsupported**, or iOS not in standalone mode (`navigator.standalone !== true` and not `matchMedia("(display-mode: standalone)")`): show "On iPhone, tap Share → Add to Home Screen, then open Highlander from your Home Screen and come back here."
  - **Off:** a "Turn on phone alerts" button that calls `Notification.requestPermission()` → `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: NEXT_PUBLIC_VAPID_PUBLIC_KEY })` → POST subscribe.
  - **On:** "Phone alerts are on for this device," with "Send test alert" (calls `sendTestAlert`) and "Turn off" buttons.
  - Use tap buttons, not toggles.
- [ ] **Step 5:** `sendTestAlert` calls `notifyUser(me, { title: "Highlander test alert", body: "Phone alerts are working.", url: "/admin/settings" })`. It errors with "Add the VAPID keys to Highlander's Vercel settings." when `!pushReady()`.
- [ ] **Step 6: Verify:**
  - `pnpm lint` and `pnpm build`. Expected: both pass.
  - Check the manifest output at `/manifest.webmanifest`.
- [ ] **Step 7: Commit.**

### Task 4: Wire alerts into webhooks and lead routes

**Files:**
- Modify:
  - `app/api/telnyx/sms-webhook/route.ts`
  - `app/api/telnyx/call-webhook/route.ts`
  - `app/api/contact/route.ts`, `app/api/buyer-inquiry/route.ts`, `app/api/investor-inquiry/route.ts`, `app/api/leads/route.ts`, `app/api/signup/route.ts`
- Create: `lib/hub/alerts.ts`, `lib/hub/alerts.test.ts`

**Interfaces:**
- Consumes: `forwardText` (Task 1), `notifyAdmins` (Task 2), `lineInfo` from `lib/hub/telnyx-activity.ts`
- Produces:
  - `alertText(m: { from: string; to: string | null; text: string; media: string[]; contactId: string | null; name: string | null }): Promise<void>`, which forwards and pushes and never throws
  - `alertMissedCall(m: { from: string; line: string | null; contactId: string | null }): Promise<void>`
  - `alertNewLead(m: { name: string; source: string; detail?: string | null }): Promise<void>`

- [ ] **Step 1: Write failing tests** (mock `forwardText`, `notifyAdmins`, `lineInfo`):
  - `alertText` pushes title `Text · Jane Doe` (or `Text · (602) 555-1234` without a name), body = the first 120 chars of text (or `📷 Picture` when empty), `url` = the Inbox link, `tag` = contactId ?? from.
  - It calls `forwardText` once.
  - When `forwardText` rejects, `notifyAdmins` is still called and `alertText` resolves.
  - `alertMissedCall` pushes the title `Missed call · (602) 555-1234`, body = the line name.
  - `alertNewLead` pushes `New lead · <name>`, body `<source> · <detail>`, url `/admin/leads`.
  - All URLs are absolute, starting with `https://highlanderrei.com` (use `process.env.NEXT_PUBLIC_SITE_URL ?? "https://highlanderrei.com"`).
- [ ] **Step 2:** Run `pnpm vitest run lib/hub/alerts.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement `alerts.ts`.
- [ ] **Step 4: Wire the SMS webhook.** After the three existing branches, for any `reply` that isn't STOP/START, call `after(() => alertText({...}))` (`after` from `next/server`).
  - Pass the contactId when the Inbox branch found one. For buyer/agent branches pass `null` (the link falls back to the board Inbox).
  - Keep the whole thing inside `after` so the 200 isn't delayed.
- [ ] **Step 5: Wire the call webhook.** In `missed()`, after `logMissedCall`, call `await alertMissedCall({ from: caller, line, contactId }).catch(() => null)`.
- [ ] **Step 6: Wire the lead routes.** In each lead route, right after the `prisma.lead.create` / `saveSignup` succeeds (not on the honeypot path), call `after(() => alertNewLead({ name, source }))`. The sources are:

  | Route | Source |
  |---|---|
  | contact | `"Website · Contact Us"` (detail = role tag) |
  | buyer-inquiry | `"Website · Buyer"` |
  | investor-inquiry | `"Website · Investor"` |
  | leads | `source ?? "Lead API"` |
  | signup | `"Website signup"` |

- [ ] **Step 7:** Run `pnpm vitest run` and `pnpm lint`. Expected: all pass (this includes the existing `app/api/signup/route.test.ts`; mock `@/lib/hub/alerts` there if it now imports it).
- [ ] **Step 8: Commit.**

### Task 5: Move every number onto Highlander

**Files:**
- Modify: `lib/hub/telnyx-setup.ts`
- Create: `lib/hub/telnyx-setup.test.ts`

**Interfaces:**
- Produces:
  - `setupTelnyxNumbers()` returns `{ numbers, added, moved: string[] }`. `moved` = numbers whose connection or messaging profile was changed.
  - It also writes kv `telnyx_numbers` = E.164 list of all active numbers (read by `highlanderLines`).

- [ ] **Step 1: Write failing tests** (mock `fetch` and `kvSet`):
  - A number on another `connection_id` gets PATCHed to `TELNYX_CONNECTION_ID` and appears in `moved`.
  - A number on another messaging profile, or none, gets PATCHed via `/phone_numbers/{id}/messaging` to `TELNYX_MESSAGING_PROFILE_ID` and ends `texting: true`.
  - An already-correct number gets no PATCH.
  - `kvSet("telnyx_numbers", [...])` is called with every active number.
- [ ] **Step 2:** Run the tests. Expected: FAIL.
- [ ] **Step 3: Implement** by reusing `turnOnTexting(id)` for the profile move. Update the header comment: Steven approved $0.10/month per number on 2027-01-01, so texting is turned on automatically now. Keep the "Turn on texting" button working for anything that failed.
- [ ] **Step 4:** Run the tests. Expected: PASS.
- [ ] **Step 5: Commit.**

### Task 6: Go-live

- [ ] **Step 1:** Generate VAPID keys (`pnpm dlx web-push generate-vapid-keys`). Add the 4 env vars to highlander-rei Vercel (Production + Preview) with `vercel env add`. `VAPID_SUBJECT=mailto:invest@highlanderrei.com`.
- [ ] **Step 2:** Desktop and phone screenshots of Settings → Phone Numbers with the Alerts card, using the playground screens (`next dev --webpack`). Ask Steven before starting a dev server.
- [ ] **Step 3:** Push the branch as highlanderbuyshomes and open the PR. After it merges and deploys:
  - Set the admin `forwardingPhone` to the owner's cell in Settings.
  - Open Settings → Phone Numbers once, so the numbers move. Record `moved` in the PR.
- [ ] **Step 4: Manual checks by Steven:**
  - Call a Highlander number → his cell rings.
  - Text one → the forward arrives from that line.
  - Install to the Home Screen → turn on alerts → the test alert arrives.
  - A real text and a form lead → both alerts arrive and open the right screen.
