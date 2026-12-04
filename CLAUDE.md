# Clientdesk Audit — project rules

Portfolio project: a **Supabase security audit demo**. Clientdesk is a small client portal for freelancers
(clients, projects, invoices, files, public invoice links), built **deliberately vulnerable** like OWASP Juice Shop,
then audited and fixed. The README and report must say clearly that it is a training app, not a real client.

The full spec lives in `project-3-audit-spec.md` (local only, gitignored).

## Stack

Vite + React + TypeScript · Tailwind v4 · React Router · `supabase-js` straight from the browser (no own backend) ·
Supabase (Postgres, Auth, Storage, one Edge Function) · Vitest (exploit tests) · pgTAP (RLS tests) · Playwright.

## Git history matters

- Tag `v0-vulnerable` = the app with all 15 planted flaws (spec section 4). Never deploy it anywhere.
- After the tag: **one commit per fixed finding**, message `fix(F<n>): …`, so the report can link each fix.
- Never rewrite history before `v0-vulnerable` (finding F15 lives there).

## Rules

1. Exploit tests run **only** against the local stack (`http://127.0.0.1:56321`) or our own cloud project.
2. Migrations: add new files only; never edit an applied migration.
3. UI text, README, report, code comments, commit messages: **English**.
4. Plain-Ukrainian explanations of each stage go to `NOTES-UA.md` (gitignored).

## Commands

```bash
npx supabase start     # local stack on ports 563xx (Aurora Booking uses 543xx); needs supabase/.env
npm run audit:exploits # run the 15 attacks (table of VULNERABLE / SAFE)
npm run dev            # app on http://localhost:5173
npm run db:reset       # re-apply migrations + seed
npm run check          # lint + typecheck + build
npm test               # Vitest
```
