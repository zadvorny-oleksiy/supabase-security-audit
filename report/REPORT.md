# Security audit report: Clientdesk

**Application:** Clientdesk, a client portal for freelancers (React + Supabase)<br>
**Version audited:** tag `v0-vulnerable` (commit `4ba9040`) · **after fixes:** `main`<br>
**Date:** 4 December 2026 · **Auditor:** Oleksiy Zadvornyi

> **About this report.** Clientdesk is a training app built deliberately vulnerable for this portfolio
> demonstration, in the style of apps generated with AI builders (Lovable, Bolt, v0, Cursor). It is not a real
> client's product. The method, findings and fixes are real, and every result can be reproduced from the repository.

---

## 1. Summary for the owner

**Before the fixes, anyone on the internet could read every invoice in the system without an account, and
any user could make themselves an administrator with a single request.** The key that unlocks the whole
database was published inside the website's code.

The audit found **15 security issues**: 3 critical, 8 high, 3 medium and 1 low. **All 15 are fixed.** Each
fix has an automatic test that tries the original attack again, so a later change cannot quietly reopen the hole.

| Severity | Count | What it means here                                                |
| -------- | ----- | ----------------------------------------------------------------- |
| Critical | 3     | Full access to all data or admin rights, no special skills needed |
| High     | 8     | Other users' data leaks or changes, or abuse in the app's name    |
| Medium   | 3     | Real harm, but limited or needing a second step                   |
| Low      | 1     | Weak settings that make other attacks easier                      |

**Three things the owner must do outside the code** (Section 5): create new API keys in the live Supabase
project and switch off the old ones; apply the same sign-in settings in the Supabase dashboard; turn on
backups and leaked-password protection on a paid plan.

**Why a scanner was not enough:** Supabase's built-in Security Advisor, run on the local copy, reported 1 minor
note and none of the 15 issues. `npm audit` reported 0. Each finding needed manual testing as a visitor, as
two different users and as an admin.

---

## 2. Findings

| #   | Finding                                                 | Severity | Status              | Fix                  |
| --- | ------------------------------------------------------- | -------- | ------------------- | -------------------- |
| F1  | Database master key published in the website code       | Critical | Fixed               | `3c1116b`            |
| F2  | All invoices readable without signing in                | Critical | Fixed               | `b692dcd`            |
| F4  | Any user can make themselves admin                      | Critical | Fixed               | `5bc7d7a`            |
| F3  | Every user can read every other user's clients          | High     | Fixed               | `4c8bcab`            |
| F5  | Admin data available to any user                        | High     | Fixed               | `36ae6a4`            |
| F6  | Uploaded files readable and listable by anyone          | High     | Fixed               | `a9914a0`            |
| F7  | Public invoice links can be guessed (/i/1, /i/2 …)      | High     | Fixed               | `7a928d9`            |
| F8  | Visitors can change invoice amounts                     | High     | Fixed               | `6fe6bc0`            |
| F9  | Anyone's revenue figures available on request           | High     | Fixed               | `3ab348a`            |
| F11 | Invoice email function usable by anyone, to any address | High     | Fixed               | `211e601`            |
| F12 | Payment note can run code in the freelancer's browser   | High     | Fixed               | `a63dc1f`            |
| F10 | Summary view ignores access rules                       | Medium   | Fixed               | `e3ad72e`            |
| F13 | No limits on amounts or text size                       | Medium   | Fixed               | `557676c`, `d684d20` |
| F15 | Master key left in the code history                     | Medium   | Fixed (key rotated) | `01d7d6f`            |
| F14 | 6-character passwords, no email confirmation            | Low      | Fixed               | `cda1d78`            |

Severity combines impact and ease of attack. Each finding below has: what is wrong, why it matters, how to
reproduce it, what was changed, and how to check the fix yourself.

---

## 3. Finding details

### F1. Database master key published in the website code (Critical)

- **What:** the admin page used the `service_role` key through a `VITE_` variable. Vite copies such variables into
  the JavaScript that every visitor downloads.
- **Impact:** this key ignores every access rule: read, change or delete any data, list and delete user accounts.
- **Reproduce:** build the app and search the JS for a token whose payload says `"role":"service_role"`
  (`audit/exploits/f01-service-key-in-bundle.ts` does this and lists all users with the key).
- **Fix:** the frontend uses only the public key; admin data comes from a database function with a role check (F5).
  The exposed key was rotated (F15).
- **Check:** `npm run audit:exploits -- F1` → SAFE.

### F2. All invoices readable without signing in (Critical)

- **What:** row-level security (RLS) was off on `invoices`, "so the public invoice page could read it". Supabase
  serves every table in `public` through its API, and the key the browser uses is public by design.
- **Impact:** one request returned all invoices of all users: amounts, clients, notes.
- **Reproduce:** `select` on `invoices` with only the public key (`f02-invoices-without-rls.ts`).
- **Fix:** RLS on, owners see and change only their own invoices; visitors have no table access and use the narrow
  functions from F7/F8.
- **Check:** `npm run audit:exploits -- F2`; pgTAP test "anon cannot read invoices".

### F4. Any user can make themselves admin (Critical)

- **What:** the profile update rule checked only "this is your row", not which fields change. The `role` field is in
  that row.
- **Impact:** one request turns any free account into an administrator.
- **Reproduce:** as a regular user, `update profiles set role = 'admin'` (`f04-role-escalation.ts`).
- **Fix:** the API may change only `full_name` (column-level permission). Roles change only on the server side.
- **Check:** `npm run audit:exploits -- F4`; pgTAP "Bob cannot change his role" and "can still change his name".

### F3. Every user can read every other user's clients (High)

- **What:** a generated rule "Enable read access for all users" (`using (true)`). The app hid the problem by
  filtering in the browser, which an attacker simply skips.
- **Impact:** any free account reads all freelancers' client lists: names, emails, companies.
- **Reproduce:** as Bob, select clients where the owner is Alice (`f03-clients-using-true.ts`).
- **Fix:** the rule now allows only the owner's rows.
- **Check:** `npm run audit:exploits -- F3`; pgTAP "Bob sees no other user's clients".

### F5. Admin data available to any user (High)

- **What:** the admin page was hidden in the menu, but the database function behind it ran with full rights and
  did not check who called it.
- **Impact:** every user's email and revenue, for any account (and even without one).
- **Reproduce:** call `admin_platform_stats()` as a regular user (`f05-admin-rpc-no-check.ts`).
- **Fix:** the function checks the admin role itself and rejects others; visitors cannot call it at all.
- **Check:** `npm run audit:exploits -- F5`; e2e "admin page is closed to regular users".

### F6. Uploaded files readable and listable by anyone (High)

- **What:** project files were in a public storage bucket with an "allow all operations" rule.
- **Impact:** anyone could list all users' folders and download, overwrite or delete contracts and other files.
- **Reproduce:** list the bucket and download a file without signing in, or as another user (`f06-public-bucket.ts`).
- **Fix:** private bucket with a 10 MB limit; each user can reach only their own folder; downloads use links that
  expire after 60 seconds.
- **Check:** `npm run audit:exploits -- F6`; pgTAP "anon cannot list files", "Bob cannot see Alice's files".

### F7. Public invoice links can be guessed (High)

- **What:** the link sent to clients was `/i/<number>`, and numbers go 1, 2, 3…
- **Impact:** counting from 1 opened every invoice in the system.
- **Reproduce:** try numbers 1–10 on every public path (`f07-guessable-invoice-ids.ts`).
- **Fix:** each invoice has a random token (`/i/4cad7b87-…`); public functions accept only the token.
- **Check:** `npm run audit:exploits -- F7`; pgTAP "a made-up token opens nothing".

### F8. Visitors can change invoice amounts (High)

- **What:** the "I have paid this invoice" button wrote straight to the table, so a visitor could send any field.
- **Impact:** a client could lower an amount to $1, or change other freelancers' invoices.
- **Reproduce:** without signing in, update the amount of invoice #3 (`f08-anon-edits-invoice.ts`).
- **Fix:** visitors call `mark_invoice_paid(token, note)`, which only marks a sent invoice as paid and stores a
  note of up to 2,000 characters.
- **Check:** `npm run audit:exploits -- F8`.

### F9. Anyone's revenue figures available on request (High)

- **What:** the dashboard statistics function ran with full rights and used whatever user id the browser sent.
- **Impact:** any visitor could read any freelancer's revenue, or the whole platform's.
- **Reproduce:** as Bob, pass Alice's id (`f09-definer-trusts-param.ts`).
- **Fix:** the function takes no id, uses the signed-in user, and runs with that user's rights.
- **Check:** `npm run audit:exploits -- F9`; pgTAP "revenue stats describe the caller only".

### F11. Invoice email function usable by anyone, to any address (High)

- **What:** the server function that emails invoices skipped sign-in checks and took both the invoice and the
  recipient from the request.
- **Impact:** anyone could send any user's invoice, with their name and the app's domain, to any address. This is
  ready-made phishing in the app's name. Switching on token checks alone would not help, because the public key is
  also a valid token.
- **Reproduce:** send Alice's invoice to `attacker@evil.test` with no key, with the public key and as Bob
  (`f11-edge-function-no-auth.ts`).
- **Fix:** the function verifies the user, reads the invoice with that user's rights (so only the owner gets it),
  sends only to the client's email on file, validates input and limits CORS to the app's domain.
- **Check:** `npm run audit:exploits -- F11`; e2e "Email to client" still works for the owner.

### F12. Payment note can run code in the freelancer's browser (High)

- **What:** notes are written in Markdown and shown as HTML without cleaning. The payment note is written by the
  person who pays, an outsider.
- **Impact:** a crafted note runs JavaScript when the freelancer opens the invoice. That code can read the login
  token stored in the browser and take over the account.
- **Reproduce:** a note containing `<img src=x onerror=…>`; a real browser shows the code running
  (`f12-stored-xss.ts`, Playwright).
- **Fix:** the HTML is cleaned with DOMPurify before display; formatting such as **bold** still works.
- **Check:** `npm run audit:exploits -- F12` (with `npm run dev` running).

### F10. Summary view ignores access rules (Medium)

- **What:** the clients overview is a database view. By default views run with the owner's rights and skip the
  access rules of the tables underneath.
- **Impact:** clients and totals of all users, even after F3 was fixed.
- **Reproduce:** as Bob, read `client_overview` for Alice (`f10-view-bypasses-rls.ts`).
- **Fix:** `security_invoker = true`: the view applies the caller's rules.
- **Check:** `npm run audit:exploits -- F10`; pgTAP "the view applies RLS".

### F13. No limits on amounts or text size (Medium)

- **What:** no rules in the database or in the forms.
- **Impact:** negative invoices, empty records, multi-megabyte notes that slow the app and raise storage costs.
- **Reproduce:** insert an invoice of −$500 and a 2 MB note (`f13-no-validation.ts`).
- **Fix:** database rules (amount above 0 and up to 1,000,000; text lengths; valid statuses and currency); the
  forms show the same limits.
- **Check:** `npm run audit:exploits -- F13`; pgTAP "negative amounts are rejected".

### F15. Master key left in the code history (Medium)

- **What:** a `.env` file with the master key was committed (`3dcf031`). A later commit stopped tracking it, but
  Git keeps every old version.
- **Impact:** anyone with access to the repository, or to a copy of it, has the master key.
- **Reproduce:** search the history (`f15-secret-in-git-history.ts`, or `gitleaks git .`) and test the key.
- **Fix:** the key was made worthless by **rotation**: a new signing secret, so the old key gets "401 Unauthorized".
  `.env` stays ignored; `gitleaks` runs in CI. Rewriting history is optional once the key is dead.
- **Check:** `npm run audit:exploits -- F15` → "rotated and no longer work".

### F14. 6-character passwords, no email confirmation (Low)

- **What:** minimum password length 6, no character rules, email not confirmed.
- **Impact:** easy password guessing; accounts registered with someone else's email; unlimited throwaway accounts
  for the attacks above.
- **Reproduce:** sign up with `123456` and be signed in at once (`f14-weak-auth.ts`).
- **Fix:** at least 10 characters with lowercase, uppercase and digits; email confirmation on; recent sign-in needed
  to change the password.
- **Check:** `npm run audit:exploits -- F14`.

---

## 4. Results before and after

| Check                                     | `v0-vulnerable`  | `main`                        |
| ----------------------------------------- | ---------------- | ----------------------------- |
| Attack scripts (`npm run audit:exploits`) | 15 of 15 succeed | 0 of 15 succeed               |
| Security regression tests (Vitest)        | 15 failed        | 15 passed                     |
| Database access tests (pgTAP)             | not present      | 17 passed                     |
| Main user flow (Playwright e2e)           | not present      | 2 passed                      |
| gitleaks                                  | 2 keys found     | none outside the rotated keys |

Full outputs: [`audit/results/v0-vulnerable.md`](../audit/results/v0-vulnerable.md),
[`audit/results/fixed.md`](../audit/results/fixed.md).

**In the cloud.** The fixed version also runs on a real Supabase project (free plan, London region) with Vercel
hosting: <https://supabase-security-audit-nu.vercel.app>. There, the 15 attack scripts succeed 0 times and the
Playwright flow passes. The cloud Security Advisor found one more issue that the local run did not show: the sign-up
trigger function `handle_new_user()` could be called directly through the API, because Postgres lets everyone run
a new function by default. Fixed in migration `20261205091100_revoke_trigger_function.sql`. What the Advisor still
lists, and why it stays:

| Advisor note                                                        | Why it stays                                                                                                    |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `get_public_invoice`, `mark_invoice_paid` run as owner for visitors | The public payment page needs them. Each takes a random token and returns or changes one invoice only (F7, F8). |
| `admin_platform_stats`, `is_admin` run as owner for signed-in users | Both check the caller's role inside and refuse anyone who is not an admin (F5).                                 |
| `outbox` has RLS on but no policies                                 | On purpose: only the Edge Function, with the server key, writes there. Users get nothing.                       |
| Leaked-password protection off                                      | Available on paid plans only. See section 5.                                                                    |

Output: [`audit/automated/advisors-cloud-fixed.json`](../audit/automated/advisors-cloud-fixed.json).

---

## 5. Remaining actions and recommendations

**For the owner (outside the code):**

1. In the live Supabase project, create new API keys and disable the legacy JWT keys. Any key that was ever in
   the code or the repository must be treated as public.
2. Apply the sign-in settings from `supabase/config.toml` in the dashboard's Authentication settings:
   password length 10 with character rules, email confirmation on, secure password change.
3. On a paid plan: turn on leaked-password protection, daily backups (point-in-time recovery for important data)
   and multi-factor sign-in for admin accounts.
4. Run the Security Advisor in the cloud dashboard after each schema change. It checks more than the local run:
   here it found the open trigger function that the local run missed.

**For the developer:**

1. Keep the attack scripts, pgTAP and gitleaks in CI. A new table without RLS, or a new key in a commit, must fail
   the build.
2. New tables: RLS and owner policies in the same migration. New `security definer` functions: check
   `auth.uid()` inside and revoke them from `anon` unless needed.
3. Never pass a server key to the browser. If a feature needs one, it belongs in an Edge Function.
4. Keep the Content Security Policy in `vercel.json` (added after the audit): a second layer against XSS, so even
   a script that slips past DOMPurify cannot load code or send data to other sites. The e2e suite fails on any
   violation when run against the deployed site.

---

## 6. Method and limits

**Method.** Map of the app (tables, rules, functions, storage, keys, server functions) → automated tools
(Supabase Security Advisor, gitleaks, `npm audit`) → manual testing with the checklist
([`audit-kit/CHECKLIST.md`](../audit-kit/CHECKLIST.md)): every table × role (visitor, user A, user B, admin) × action →
a working attack for each finding → fix → the same attack again plus regression tests.

**Environment.** Local Supabase stack (CLI 2.109, Postgres 17) with demo data only; the fixed version was then
checked again on the auditor's own Supabase cloud project. Attacks were never run against
systems the auditor does not own.

**Not covered:** load and denial-of-service testing, Supabase's own infrastructure, the hosting provider, social
engineering, third-party libraries beyond `npm audit`, and mobile clients.

**Reproduce:**

```bash
npm ci && npx supabase start && npx supabase db reset && npm run dev   # on main
npm run audit:exploits        # 0 of 15
npm run test:security && npm run test:db && npm run test:e2e

# the vulnerable version, with today's attack scripts:
git switch --detach v0-vulnerable
git restore --source=main -- audit tests package.json package-lock.json tsconfig.node.json vitest.config.ts playwright.config.ts
git show 3dcf031:.env > .env  # the leaked .env from F15
npm ci && npx supabase stop && npx supabase start && npx supabase db reset && npm run dev
npm run audit:exploits        # 15 of 15
```
