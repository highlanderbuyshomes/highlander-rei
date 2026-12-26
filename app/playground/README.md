# Admin playground (local only)

Every admin screen with sample data, no login, nothing reaching the database, GHL or Resend.
Edit a view under `app/admin/(protected)/…` and the playground updates on save.

## Run

```sh
pnpm dev:playground
```

Open http://localhost:3000 (or any `/admin/...` link): with `PLAYGROUND=1` there's no sign-in, and admin
pages go straight to their playground screen. It runs on webpack because Turbopack picks the wrong workspace
root on a machine with a `package-lock.json` in the home folder.

Open http://localhost:3000/playground. Pick a screen on the left; **Desktop / Phone** switches the
preview between full width and a 390px frame. The ↗ links open a screen on its own.

`dev:playground` runs `next dev -p 3000` with `DATABASE_URL` pointed at a dead address
(`127.0.0.1:1`) and the GHL / Resend / Blob / dialer / RESO keys blanked. Values set in the shell win
over `.env.local` in Next's env loading, so the production values in `.env.local` are never used.
Use plain `pnpm dev` for the real admin.

## How it stays safe

- Every `/playground` route calls `notFound()` unless `NODE_ENV === "development"` (layout and pages),
  so a production build serves 404 there. Nothing links to it.
- `_ui/guard.tsx` patches `fetch` in the browser: server action calls are logged and never sent (they
  stay pending, so buttons show their busy state), and `/api/*` calls get a 503. Links and GET forms to
  `/admin/*` are rewritten to the matching playground screen, so the rail, tabs and filters work.
- Actions passed as props come from `_fixtures/actions.ts`: no-ops that only log.

## Where things live

- `_screens.ts`: the index list and the `/admin` → `/playground` link mapping.
- `[...screen]/page.tsx`: renders each screen (the real view component inside `_ui/shell.tsx`, the
  admin rail + header).
- `_fixtures/*.ts`: sample data. Made-up Arizona people (555-01xx phones, example.com emails) in
  `people.ts`; boards, dashboard, tasks/revenue, marketing, E-Sign, settings and search build on it.

## Add a screen

1. If the view only exists inside a page that loads data, move the presentational part into its own
   export (as `login-view.tsx` and `templates-body.tsx` did) and have the page render it.
2. Add fixtures in `_fixtures/`, typed with the view's prop types.
3. Add a `case` to `[...screen]/page.tsx` that wraps the view in `<Shell active="…">` (`ownHeader` when
   the view draws its own `<PageHeader>`).
4. Add it to `SCREENS` in `_screens.ts` (and to `toPlayground` if admin links should land on it).
