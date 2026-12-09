<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Daybook

Only the rules that no lint rule or test enforces. Details: `README.md`.

## Before you say it is done

```bash
npm run lint && npx tsc --noEmit && npm test
```

- Touched policies or grants: `docker exec -i supabase_db_cloud-cert-prep psql -U postgres -v ON_ERROR_STOP=1 < supabase/rls-check.sql`.
- If a mistake could happen again, add a lint rule (`scripts/lib/eslint-rules.mjs`, tested in `tests/eslint-rules.test.ts`), a test or a check that catches it, not a comment.

## Database (shared with ../cloud-cert-prep)

- One Supabase project with CloudCert Prep: same `auth.users`, sign-up is off. Every table and function of this app is `daybook_*`. Never touch CloudCert's tables.
- Migrations in `supabase/migrations/` are applied **by hand**, never with `supabase db push` (it would clash with cloud-cert's history).
  - Local: `docker exec -i supabase_db_cloud-cert-prep psql -U postgres -v ON_ERROR_STOP=1 < supabase/migrations/<file>.sql`. A `supabase db reset` in cloud-cert-prep wipes these tables.
  - Cloud: the owner pastes the file into the SQL Editor. Never run anything against the cloud project.
- Pushing `main` deploys to production (Vercel). A migration that only adds things goes to the cloud **before** the code that uses it. A migration that drops goes **after** the new code is live. Say which one it is when you hand it over.
- A policy must not select from its own table (infinite recursion): use a `security definer` helper like `daybook_owns_goal`.

## UI

- Deliberately unlike devnotes and cloud-cert-prep (paper and ink, Fraunces + Inter). There is no shared UI kit: do not copy theirs in.
- Forms submit through `useSubmit` (onSubmit + startTransition), not `<form action>`: React 19 clears the form after an action, which loses typed text on an error.

## Working here

- Dev server on port 3100. Stop it by port (`kill $(lsof -ti :3100)`), never `pkill -f "next dev"`.
- Commit and push straight to `main`, only when the owner asks.
- Test in a browser only against the local stack, with `@example.test` accounts made through the Admin API. Delete them afterwards.
