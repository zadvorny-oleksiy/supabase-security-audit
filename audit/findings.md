# Findings — Clientdesk `v0-vulnerable`

Audit target: tag `v0-vulnerable` (commit `4ba9040`), local Supabase stack.
Proof: every finding has an exploit in [`audit/exploits/`](exploits/); `npm run audit:exploits` runs them all
([result on v0](results/v0-vulnerable.md): **15 of 15 attacks succeeded**).

Severity = impact × ease of attack:
**Critical** — anyone can take over accounts or read/change all data with no special access;
**High** — leak or change of other users' data, or abuse in the app's name, needing at most a free account;
**Medium** — real harm, but limited in scope or needing a second step;
**Low** — weak defaults that make other attacks easier.

| #   | Finding                                                                | Severity | Who can exploit                 | Where                                                                     |
| --- | ---------------------------------------------------------------------- | -------- | ------------------------------- | ------------------------------------------------------------------------- |
| F1  | Service role key in the browser bundle                                 | Critical | Anyone who opens the site       | `src/lib/supabaseAdmin.ts:6`                                              |
| F2  | RLS disabled on `invoices`                                             | Critical | Anyone with the public anon key | `…initial_schema.sql:102`                                                 |
| F4  | Users can promote themselves to admin                                  | Critical | Any signed-up user              | `…initial_schema.sql:20`                                                  |
| F3  | Any user reads other users' clients (`using (true)`)                   | High     | Any signed-up user              | `…initial_schema.sql:54`                                                  |
| F5  | Admin data function has no role check                                  | High     | Any signed-up user              | `…initial_schema.sql:155`                                                 |
| F6  | Project files in a public bucket with an "allow all" policy            | High     | Anyone                          | `…initial_schema.sql:178-181`                                             |
| F7  | Public invoice links use sequential IDs                                | High     | Anyone                          | `…initial_schema.sql:88`, `src/pages/PublicInvoice.tsx`                   |
| F8  | Public "mark as paid" is a raw UPDATE: amounts can be changed          | High     | Anyone                          | `src/pages/PublicInvoice.tsx:27`                                          |
| F9  | `get_revenue_stats` (SECURITY DEFINER) trusts the owner id it is given | High     | Anyone                          | `…initial_schema.sql:137`                                                 |
| F11 | `send-invoice` Edge Function has no auth or ownership check            | High     | Anyone                          | `supabase/functions/send-invoice/index.ts:12`, `supabase/config.toml:417` |
| F12 | Stored XSS: client's payment note rendered as raw HTML                 | High     | Anyone with an invoice link     | `src/components/Markdown.tsx:7`                                           |
| F10 | `client_overview` view bypasses RLS                                    | Medium   | Any signed-up user              | `…initial_schema.sql:120`                                                 |
| F13 | No validation: negative amounts, empty fields, unlimited text          | Medium   | Any signed-up user              | `…initial_schema.sql:74, 93`                                              |
| F15 | Service role key committed in `.env` (still in Git history)            | Medium   | Anyone with repo access         | commit `3dcf031`                                                          |
| F14 | 6-character passwords, no email confirmation                           | Low      | Anyone                          | `supabase/config.toml:182, 226`                                           |

F12 is rated **High** rather than Medium as first estimated: the note is written by an outside visitor and runs in
the freelancer's session, where the login token sits in `localStorage` (account takeover).

---

## Details

### F1 — Service role key in the browser bundle (Critical)

**What:** the admin page creates a second Supabase client with `VITE_SUPABASE_SERVICE_ROLE_KEY`. Vite inlines every
`VITE_` variable into the public JS, so the key is downloaded by every visitor.
**Impact:** the service role bypasses all RLS: read, change or delete any row, list and delete users.
**Proof:** `f01-service-key-in-bundle.ts` builds the app, extracts the JWT with `"role":"service_role"` from the JS
and lists all user accounts with it.
**Fix:** remove the admin client from the frontend; admin data through a database function that checks the role.
Rotate the key (it must be treated as public).

### F2 — RLS disabled on `invoices` (Critical)

**What:** the table was left without RLS "so the public invoice page can read it". Supabase exposes every table in
`public` through the REST API, and the anon key is public.
**Impact:** anyone reads every invoice of every user (amounts, clients, notes) and can insert, change or delete them.
**Proof:** `f02-invoices-without-rls.ts`: one anonymous `select` returns all invoices.
**Fix:** enable RLS with owner-only policies; the public page reads through a narrow function.

### F3 — `using (true)` on `clients` (High)

**What:** a generated "Enable read access for all users" policy. The UI hides the problem by filtering
`.eq('owner_id', me)` in the browser.
**Impact:** any free account reads the whole client list of every freelancer: names, emails, companies.
**Proof:** `f03-clients-using-true.ts`: Bob reads Alice's clients.
**Fix:** `using (auth.uid() = owner_id)`.

### F4 — Self-promotion to admin (Critical)

**What:** `profiles` UPDATE policy checks only that the row is yours, not which columns change. `role` lives in the
same row.
**Impact:** any user becomes admin with one request; with F5 that opens the admin area and all users' data.
**Proof:** `f04-role-escalation.ts`.
**Fix:** revoke UPDATE on the table and grant it only on `full_name`; roles change only through the service role.

### F5 — Admin function without a role check (High)

**What:** `/admin` is hidden in the menu for non-admins, but `admin_platform_stats()` is SECURITY DEFINER, executable
by everyone, and checks nothing.
**Impact:** any user (and even anon) gets every user's email and revenue.
**Proof:** `f05-admin-rpc-no-check.ts`.
**Fix:** `is_admin()` check inside the function; revoke execute from `anon`.

### F6 — Public bucket with "allow all" policy (High)

**What:** `project-files` is a public bucket, and the storage policy allows every operation on it to every role.
**Impact:** anyone lists all users' folders and downloads contracts and other files; anyone can overwrite or delete them.
**Proof:** `f06-public-bucket.ts`: anonymous listing, public URL download, and Bob downloading Alice's file.
**Fix:** private bucket; policies limited to the user's own folder; signed URLs for downloads.

### F7 — Guessable public invoice links (High)

**What:** the shareable link is `/i/<id>` with a sequential integer.
**Impact:** counting from 1 reveals every invoice, even after access is moved to a function.
**Proof:** `f07-guessable-invoice-ids.ts` tries ids 1–10 through every public path.
**Fix:** a random `public_token uuid` per invoice; public functions take the token only.

### F8 — Visitors can change invoice amounts (High)

**What:** "I have paid this invoice" is a direct `update()` from the browser; with no RLS and no column limits a
visitor can send any columns.
**Impact:** a client lowers the amount or changes another freelancer's invoices.
**Proof:** `f08-anon-edits-invoice.ts` changes invoice #3 from $650 to $1 without signing in.
**Fix:** a `mark_invoice_paid(token, note)` function that only sets status, date and note; no direct UPDATE for anon.

### F9 — SECURITY DEFINER function trusts the caller (High)

**What:** `get_revenue_stats(p_owner)` runs with full rights and filters by the id the browser sends; with `null` it
returns platform-wide totals.
**Impact:** anyone reads any freelancer's revenue.
**Proof:** `f09-definer-trusts-param.ts`.
**Fix:** use `auth.uid()` inside; drop the parameter; `security invoker`.

### F10 — View bypasses RLS (Medium)

**What:** `client_overview` is a plain view. Views run with their owner's rights (`postgres`), so RLS on `clients`
and `invoices` does not apply.
**Impact:** clients and totals of all users, even after F3 is fixed.
**Proof:** `f10-view-bypasses-rls.ts`.
**Fix:** `with (security_invoker = true)`.

### F11 — Edge Function without auth (High)

**What:** `verify_jwt = false`, service role inside, and both `invoiceId` and the recipient `to` come from the request.
**Impact:** anyone sends any invoice, with the freelancer's name and the app's domain, to any address: phishing and
spam in the app's name. Turning `verify_jwt` on alone does not help: the public anon key is a valid JWT.
**Proof:** `f11-edge-function-no-auth.ts` succeeds with no key, with the anon key, and as another user.
**Fix:** verify the user with `auth.getUser()`, read the invoice with the user's own rights, send only to the client's
email on file.

### F12 — Stored XSS through the payment note (High)

**What:** notes are Markdown, rendered with `marked` into `dangerouslySetInnerHTML`. `marked` keeps raw HTML.
**Impact:** whoever pays an invoice can run JavaScript in the freelancer's session and read the Supabase login token
from `localStorage`: account takeover.
**Proof:** `f12-stored-xss.ts` (Playwright) signs in as Alice, opens the invoice, and the payload runs.
**Fix:** sanitise the HTML with DOMPurify before rendering.

### F13 — No input validation (Medium)

**What:** no CHECK constraints; the forms do not validate either.
**Impact:** negative invoices, empty records, multi-megabyte rows that slow the app and grow storage costs.
**Proof:** `f13-no-validation.ts`.
**Fix:** CHECK constraints (amount > 0, lengths, status enum) plus form limits.

### F14 — Weak authentication settings (Low)

**What:** minimum password length 6, no character rules, email confirmation off.
**Impact:** easy password guessing; accounts with someone else's email address; throwaway accounts for F3–F5.
**Proof:** `f14-weak-auth.ts` signs up with `123456` and is logged in at once.
**Fix:** length ≥ 10 with character rules, email confirmation on (same settings in the cloud dashboard).

### F15 — Secret key in Git history (Medium)

**What:** `.env` with the service role key was committed in `3dcf031`; commit `4ba9040` only stopped tracking it.
**Impact:** anyone with access to the repository (or a public fork) gets the service role key.
**Proof:** `f15-secret-in-git-history.ts` finds the key in history and checks that it still works; gitleaks reports
it too ([report](automated/gitleaks-v0.json)).
**Fix:** rotate the key (the only real fix), keep `.env` ignored, run gitleaks in CI.

---

## Automated tools

| Tool                                                       | Result on v0                                                       |
| ---------------------------------------------------------- | ------------------------------------------------------------------ |
| Supabase Security Advisor (`supabase db advisors --local`) | 1 info item (outbox has no policies); none of the 15 findings      |
| gitleaks                                                   | 2 JWTs in `.env`, commit `3dcf031` (anon key and service role key) |
| `npm audit --omit=dev`                                     | 0 vulnerabilities                                                  |

Lesson for clients: automated scanners are a starting point. All 15 issues here needed manual testing with
several roles.

## Fix order

Some fixes depend on each other, so they are applied in this order (one commit each, `fix(F<n>)`):
F1 → F4 → F5 → F3 → F10 → F9 → F8 → F2 → F7 → F11 → F12 → F6 → F13 → F14 → F15.
