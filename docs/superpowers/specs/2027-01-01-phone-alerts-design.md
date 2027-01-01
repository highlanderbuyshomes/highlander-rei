# Phone alerts: calls, text forwarding, app push

## Intent

Steven wants every Highlander phone number tied to his real cell (saved in Settings → Phone Numbers), and he wants Highlander to alert his phone the way any app does. Today calls already ring one cell, but texts and new leads only show up in the Inbox and the header bell, which he sees only when Highlander is open. Success means nothing that comes in on a Highlander number, and no new lead, goes unseen.

## Goals

1. **Calls:** every inbound call to any Highlander Telnyx number rings the owner's cell. If that fails, the existing missed-call flow runs as it does today.
2. **Text forwarding:** every inbound text (and MMS) to any Highlander number is forwarded by SMS to the owner's cell, **from the Highlander number it came in on**. It includes who it's from, the text, picture links, and a short link to the Inbox thread.
3. **App alerts:** highlanderrei.com/admin can be installed to the Home Screen (iPhone and Android) and sends web push alerts for:
   - missed calls
   - inbound texts
   - new leads (the website signup / get-started forms and the GHL acquisitions webhook)

   Tapping an alert opens the matching screen (the Inbox thread, or the lead).

## Non-goals

- A native App Store / Play Store app.
- Alerts for callers (role "caller"). This is admin only for now.
- Alert preferences UI beyond on/off per device (see below).
- Changing the 20-second ring, the voicemail-less "we'll call you back" message, or the GHL logging.

## Anti-goals

- **Forward loops:** never forward a text that came *from* the forwarding cell, and never forward to a Highlander line.
- **Forwarding STOP/START:** don't forward those opt-out and opt-in texts, which are handled as today (no forward, no push).
- Logging phone numbers or message bodies (the repo is public; follow the existing rule).
- Depending on My Dialer / coldcalldogs. Everything uses Highlander's own routes and env.
- A failure in forwarding or push must never break the webhook's existing work (GHL notes, Inbox) or its 200 response.

## Constraints

- Next.js 16.2.6 App Router. Read `node_modules/next/dist/docs/` (the PWA/manifest and service worker guides) before writing code.
- iOS web push only works for a site added to the Home Screen (iOS 16.4+), and only after a user gesture grants permission.
- Outbound texts go through `telnyxSms(from, to, text)` in `lib/hub/text-lines.ts`. The sending number must be on the "Highlander REI" messaging profile. Numbers without texting turned on can't forward; see fallback below.
- Sending many texts to one cell from unregistered numbers can be carrier-filtered. 10DLC status is in `docs/10dlc-campaign.md`.
- Proxy (`proxy.ts`) guards `/admin`. The service worker and manifest must be reachable without a redirect.

## Approaches considered

| | What | Trade-off |
|---|---|---|
| **A (picked)** | Calls ring the cell + every text SMS-forwarded to the cell + installable app with web push | Costs about $0.004 per forwarded text, with some carrier-filter risk, but nothing is missed even with the app closed |
| B | Calls + push only | Cheaper and no filter risk, but texts are missed if the app isn't installed or the user is signed out |
| C | Calls + SMS forwarding only | Fastest, but no new-lead alerts and no one-tap open |

Steven picked A because he wants everything to reach his cell.

## Design

### All numbers on Highlander (decided by Steven, 2027-01-01)

Every active Telnyx number moves to Highlander's voice app (`TELNYX_CONNECTION_ID`) and messaging profile (`TELNYX_MESSAGING_PROFILE_ID`). This includes numbers currently on My Dialer's connection or profile, so all calls and texts reach `call-webhook` / `sms-webhook`.
- Change `setupTelnyxNumbers()` in `lib/hub/telnyx-setup.ts` to move any number whose connection or profile isn't Highlander's. Today it only fills in empty ones.
- Texting costs $0.10/month per number. Steven approved moving all of them.
- Run it once and record in the PR which numbers moved.
- Accepted consequence: My Dialer stops receiving those lines' events.
- The list of Highlander lines (for the loop rule) = the Telnyx numbers list from that setup, cached the same way `lineBoards()` is.

### Forwarding cell

- The forwarding cell stays `AdminUser.forwardingPhone` on the first admin (the existing `ownerCell()` in `app/api/telnyx/call-webhook/route.ts`). Move `ownerCell()` to a shared helper (e.g. `lib/hub/owner-cell.ts`) so the call and SMS webhooks both use it.
- Set it to the owner's cell for the admin account (through Settings → Phone Numbers, or a one-off update). No hard-coded number in the code.
- Settings → Phone Numbers shows it as "Calls and texts forward to <cell>."

### Calls

There's no behavior change beyond the cell being set. Add a push alert ("Missed call from …, line …") inside the existing `missed()` function.

### Text forwarding (in `app/api/telnyx/sms-webhook/route.ts`)

- This runs after the existing logging, for every `inboundText` that isn't STOP/START, isn't from the owner cell, and isn't from any Highlander line.
- The message looks like this:
  ```
  Highlander (480) 919-2344
  From (602) 555-1234 · Jane Doe
  Is the house still available?
  📷 https://…
  highlanderrei.com/admin/inbox/<board>?c=<contactId>
  ```
  - The name appears only when GHL/DB has one.
  - Cap it at 1,200 characters. If it's cut, end with "…".
  - The link goes to the Inbox board for that line (use the existing `lineInfo`/`boardForRole`).
- It sends with `telnyxSms(line, ownerCell, body)`. 10DLC is approved (Steven, 2027-01-01) and every number is on the Highlander profile, so sending from the line the text came in on is safe.
- If `telnyxSms` throws, retry once from `DEFAULT_LINE`, with the original line named in the first row. Log only "forward failed" plus the error message.
- There's no delivery-receipt tracking (my call; the push alert is the backstop).
- **Every kind of text is forwarded and pushed:** Inbox replies, Facebook buyer texts (`recordBuyerText`) and agent permission replies (`recordAgentReply`). When a text has no Inbox thread, the link opens the contact (pipeline contact view, else the GHL contact). This was my call, following "everything should reach my cell".
- It doesn't write the forwarded copy to GHL or the Inbox (it's a copy, not a conversation).
- **Replies from the cell aren't routed back to the sender.** Steven replies from the Inbox. This is noted as a possible later feature.

### App install (PWA)

- `app/manifest.ts`:
  - name "Highlander", `start_url` `/admin`, `display` standalone
  - Highlander brand colors and icons from `public/brand` (192, 512 and maskable, plus an apple-touch-icon)
- Service worker at `public/sw.js`:
  - handles `push` (shows the notification with title, body, icon and tag, and a `url` in data)
  - handles `notificationclick` (focuses an open Highlander window or opens the `url`)
  - does no offline caching
- Register the worker from the admin layout (client component), only for signed-in admins.

### Push

- **Library:** `web-push` (VAPID). Env: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (mailto), plus `NEXT_PUBLIC_VAPID_PUBLIC_KEY`. Generate these once and add them to highlander-rei's Vercel (Production + Preview).
- **New Prisma model** `PushSubscription`:

  | Field | Notes |
  |---|---|
  | `id` | |
  | `adminUserId` | FK |
  | `endpoint` | unique |
  | `p256dh` | |
  | `auth` | |
  | `userAgent` | |
  | `createdAt` | |
  | `lastOkAt` | nullable |

  Add a migration in `prisma/migrations/`.
- **Routes:** `POST /api/push/subscribe` and `POST /api/push/unsubscribe`, admin session required. Upsert by endpoint.
- **`lib/hub/push.ts`:** `notifyAdmins({ title, body, url, tag })` sends to every subscription of role-admin users in parallel (`Promise.allSettled`). It deletes subscriptions that return 404/410 and no-ops when the VAPID env is missing.
- **Settings → Phone Numbers (or a new "Alerts" card):**
  - an "Turn on phone alerts" button, which requests permission and subscribes
  - a "Send test alert" button
  - On iPhone Safari outside the installed app, it shows "Add Highlander to your Home Screen first" with the Share → Add to Home Screen steps.
- **Alert triggers:**

  | Event | Title | Body | Opens |
  |---|---|---|---|
  | Missed call | "Missed call · (602) 555-1234" | line name | Inbox thread |
  | Inbound text | "Text · Jane Doe" or the number | first 120 chars | Inbox thread |
  | New lead | "New lead · <name>" | source + address/city if present | the lead in the pipeline/inbox |

  - Each new lead opens wherever that source saves it in the admin. If a lead exists only in GHL, it opens the GHL contact (my call).
  - New-lead triggers go in `app/api/signup/route.ts`, `app/(public)/get-started` submission handler, and `app/api/acquisitions/ghl/route.ts`, after the record is saved.
  - `tag` = contactId, so repeat texts from one person stack into one alert.

### Testing

- Unit tests (vitest, as in the existing `*.test.ts`):
  - forward-body formatting and truncation
  - loop/STOP skip rules
  - `notifyAdmins` pruning on 410
- Manual checks:
  - Call a Highlander number and confirm the cell rings.
  - Text a Highlander number and confirm the forward arrives from that line.
  - Install to the iPhone Home Screen, turn on alerts, and confirm the test alert arrives.
  - Send a real text and a form lead, and confirm both alerts arrive and open the right screen.
- Screenshots of the Settings card, desktop and phone, before the PR.

## Left to the builder

- Exact file placement of helpers, component names, and icon sizing.
- Whether the Alerts card lives in Settings → Phone Numbers or its own Settings section (prefer Phone Numbers for now).
- How the get-started form submits (server action vs route). Hook wherever the lead is saved.
