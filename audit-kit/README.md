# Supabase audit kit

Reusable material from the Clientdesk audit, for auditing a real Supabase app.

| File                                                                 | Use                                                                                            |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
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
