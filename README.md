# Daybook

Personal goals, one day at a time. Set goals for the year, break them into quarters and months, and each morning pick the (at most) three things that matter today. Works on a phone and on a desktop (installable as an app).

- **Goals**: year › quarter › month › week. Every goal is for a specific period (2026, Q4 2026, Dec 2026, a given week): you pick it in the form and it is kept as the period's last day in `due_date`, so there is no extra column. A goal can only sit under one whose period covers its own. Progress comes from a number you set ("12 books", and reaching it finishes the goal) or from the goals underneath. A goal whose period is over is flagged until you finish or set it aside; a goal with sub-goals cannot change level or period out from under them. A week goal ends on Sunday unless you pick another day and shows on Today until it is done.
- **Today**: this week's goals, three focus tasks (pin with the star), other tasks, habits due today. Unfinished tasks of the last week are offered back, never moved on their own. A task can also be planned for tomorrow or a day up to two weeks ahead (*Add a task* → *When?*); those wait under *Coming up* and each day has its own three focus slots.
- **Habits**: flexible schedules ("3× a week", "weekdays", "Tue/Thu/Sat"), not just "every day".
- **Look back**: a weekly view of tasks done, week goals reached, habit scores, and goals that did not move. Pick a day in its "Day by day" bars (or `/review?week=…&day=…`) to see which tasks that day were finished, which habits were ticked and what was left; read-only, grouped by the day a task was planned for (a task finished on another day says so).
- **Your data**: *Review* → download everything as JSON.

## Stack

Next.js 16 (App Router, `proxy.ts`), React 19, Tailwind 4, Supabase (Postgres + RLS + Auth), Vitest. Read `node_modules/next/dist/docs/` before changing Next-specific code: this Next version differs from older ones.

The look is deliberately different from devnotes and cloud-cert-prep: warm paper and ink, one burnt-orange accent, Fraunces + Inter, no dark sidebar. There is **no shared UI kit** with the other two apps (no `check:ui-sync`).

## One Supabase project, shared with cloud-cert-prep

Accounts are the same as CloudCert Prep's (`auth.users`). Consequences:

- **No sign-up screen.** CloudCert's admin creates accounts (or use the Supabase dashboard). Anyone who signs in to Daybook also appears in CloudCert's user list and gets an empty CloudCert profile (its `on_auth_user_created` trigger); they get no exam access.
- **Tables are prefixed `daybook_`** in `public`, so nothing collides with CloudCert's tables and no API setting (exposed schemas) has to change.
- **Apply the migration by hand, not with `supabase db push`.** `db push` compares the migration history with one repo's folder and would refuse the other's.
  - Cloud: paste each file of `supabase/migrations/` into the Supabase SQL Editor, in file-name order, once each (`…000100_daybook.sql`, `…000200_daybook_week_goals.sql`, `…000300_drop_checkins.sql`, `…000400_task_order.sql`, `…000500_task_order_ties.sql`). The first, second, fourth and fifth only add or widen things: apply them **before** deploying code that uses them (the Today screen sorts by the column the fourth adds). The third **deletes** a table the old code still reads: apply it **after** the new code is live.
  - Local (CloudCert's stack on port 54321): `docker exec -i supabase_db_cloud-cert-prep psql -U postgres -v ON_ERROR_STOP=1 < supabase/migrations/<file>.sql`, again in order. A `supabase db reset` in cloud-cert-prep wipes these tables: apply again.
- **Auth settings** (Site URL, redirect URLs, "allow new users to sign up") belong to the one project and are CloudCert's. Daybook only uses email + password, so it needs none of them; if you add password reset, add this app's URL to the redirect list.
- **Security check:** `docker exec -i supabase_db_cloud-cert-prep psql -U postgres -v ON_ERROR_STOP=1 < supabase/rls-check.sql` tries to read and write one person's data as another (23 expectations, rolled back; needs all five migrations). Run it after any change to policies or grants. GitHub Actions runs it too (`.github/workflows/security.yml`, on every change under `supabase/`) on a stack of its own, and runs lint, type check and tests on every push (`ci.yml`).

## Develop

```bash
cp .env.example .env.local   # point it at the shared Supabase project (local: http://127.0.0.1:54321)
npm install
npm run dev                  # http://localhost:3100
npm test                     # pure logic: dates, goal progress, week goals, habit schedules
npm run lint && npx tsc --noEmit && npm run build
```

Local test account: create it through the auth admin API of the local stack, with an `@example.test` address, and delete it afterwards.

## Not done yet

- Offline covers only part of the app. The service worker keeps the last copy of Today, Goals and Review (deleted at sign-out) so they open without a network, and a small outbox (`lib/offline-queue.ts`, `lib/offline-store.ts`, `components/offline.tsx`) keeps three kinds of change on the device and sends them when the connection is back: ticking a task, ticking a habit, adding a task. Everything else (moving, deleting, editing goals) needs a connection. Not tested on a real phone yet.
- No password reset, no notifications, no AI. Add them once the basics have been used for a while.
