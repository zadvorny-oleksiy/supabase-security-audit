# Supabase audit kit

Reusable material from the Clientdesk audit, for auditing a real Supabase app.

| File                                                                 | Use                                                                                            |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [`quick-check.ts`](quick-check.ts)                                   | 30-second outside look at a live app: keys in the code, open tables and buckets, auth settings |
| [`CHECKLIST.md`](CHECKLIST.md)                                       | What to test: keys, RLS, views and functions, storage, links, Edge Functions, validation, auth |
| [`templates/cross-user.exploit.ts`](templates/cross-user.exploit.ts) | Attack script: can user B read or change user A's rows? Copy one per table                     |
| [`templates/rls.test.sql`](templates/rls.test.sql)                   | pgTAP skeleton: assert the same thing inside the database                                      |
| [`templates/security.yml`](templates/security.yml)                   | GitHub Actions job: gitleaks + pgTAP + attack scripts on every push                            |
| [`templates/REPORT-TEMPLATE.md`](templates/REPORT-TEMPLATE.md)       | Report structure: owner summary, findings table, details, actions, method                      |

## Working with a client

1. **Ask for:** read access to the repository, a **staging** Supabase project (or permission to run the schema
   locally), and two test accounts plus an admin. Never production keys or real customer data.
2. **Agree on scope in writing:** which app, which environment, which dates; testing only on the client's own systems.
3. **Map:** tables, policies, functions, buckets, Edge Functions, where keys are used (`grep -r "createClient"`).
4. **Automated pass:** Security Advisor (cloud), `gitleaks git .`, `npm audit --omit=dev`, built-bundle key search.
5. **Manual pass:** the checklist, every table × role (anon, user A, user B, admin) × action.
6. **Prove** each finding with a script, **fix** (one commit per finding), **re-run** the same script.
7. **Report** with the template; hand over the scripts and the CI job so the fixes stay fixed.

Typical effort for a small app (5–15 tables, 1–3 Edge Functions): 1–2 days for the audit and report, plus fixes.

## Quick check (30 seconds, from the outside)

A first look at a deployed app, as an anonymous visitor. Useful as a free first check before a paid audit, or
after every deploy. It only reads: no writes, no calls to database or Edge Functions, and it never uses a secret key
it finds. Run it only on apps you own or have the owner's written permission to test.

```bash
node audit-kit/quick-check.ts --site https://app.example.com --buckets avatars,files --i-have-permission
```

It downloads the site's JavaScript, finds the Supabase keys and the tables, buckets and functions the app uses,
then checks what a visitor can read. Exit code 1 means a critical or high problem, so it can run in CI.

On Clientdesk `v0-vulnerable` (local), it found 5 of the 15 findings (F1, F2, F6, F10, F14):

```
CRITICAL  keys                    service_role key in the website code: anyone can read and change all data. Rotate it now.
CRITICAL  table client_overview   3 rows readable without signing in. Columns: id, owner_id, name, email, company, invoice_count, paid_total, open_total.
CRITICAL  table invoices          4 rows readable without signing in. Columns: id, owner_id, client_id, project_id, description, amount, currency, status, due_date, payer_note, paid_at, created_at.
MEDIUM    bucket project-files    public: anyone with a file name can download the file.
MEDIUM    auth                    Anyone can sign up without confirming the email: easy throwaway accounts.
INFO      schema                  The API schema (all exposed tables and functions) is readable with the public key.
INFO      functions               Database functions the app calls (check by hand): admin_platform_stats, get_revenue_stats.
INFO      edge functions          Edge Functions the app calls (check by hand): send-invoice.
OK        table profiles          visitors see 0 rows (RLS filters them, or the table is empty).
OK        table clients           visitors see 0 rows (RLS filters them, or the table is empty).
OK        table projects          visitors see 0 rows (RLS filters them, or the table is empty).
OK        table outbox            visitors see 0 rows (RLS filters them, or the table is empty).
```

On the fixed live demo (`https://supabase-security-audit-nu.vercel.app`): 0 problems. The other 10 findings
(self-promotion to admin, guessable links, functions that trust the caller, XSS…) are invisible from the outside.
That is the difference between a scan and an audit.
