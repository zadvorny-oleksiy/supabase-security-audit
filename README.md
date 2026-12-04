# Clientdesk: a Supabase security audit, start to finish

> **Training app.** Clientdesk is a small client portal for freelancers, built **deliberately vulnerable**
> (like OWASP Juice Shop) in the style of apps generated with AI builders such as Lovable, Bolt, v0 or Cursor.
> It is not a real client's product. The findings, attacks, fixes and tests are real and reproducible.
> Never deploy the `v0-vulnerable` tag.

**What this shows:** how I audit a Supabase app. I map it, prove every issue with a working attack, fix it in
its own commit, and leave tests in CI so the hole stays closed. The result is a report a non-technical owner
can read.

|                    |                                                                                    |
| ------------------ | ---------------------------------------------------------------------------------- |
| **Live demo**      | <https://supabase-security-audit-nu.vercel.app> (fixed version, `main`)            |
| **Report**         | [report/REPORT.pdf](report/REPORT.pdf) (8 pages) · [Markdown](report/REPORT.md)    |
| **Video** (50 s)   | [docs/demo.mp4](docs/demo.mp4): two attacks before and after, then all 15 findings |
| **Findings**       | [audit/findings.md](audit/findings.md): 3 critical, 8 high, 3 medium, 1 low        |
| **Attack scripts** | [audit/exploits/](audit/exploits/): one per finding, `npm run audit:exploits`      |
| **Reusable kit**   | [audit-kit/](audit-kit/): checklist, test templates, CI job, report template       |

## Before and after

| Before (`v0-vulnerable`)                                                     | After (`main`)                                                                  |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| ![Anonymous request returns every invoice](docs/screenshots/before-leak.png) | ![15 attacks: vulnerable before, safe after](docs/screenshots/before-after.png) |

![A client's payment note runs code in the freelancer's browser and reads the login token](docs/screenshots/before-xss.png)

| Check                                     | `v0-vulnerable`             | `main`                                                            |
| ----------------------------------------- | --------------------------- | ----------------------------------------------------------------- |
| Attack scripts (`npm run audit:exploits`) | 15 of 15 succeed            | 0 of 15 succeed                                                   |
| Security regression tests (Vitest)        | 15 failed                   | 15 passed                                                         |
| RLS tests in the database (pgTAP)         | —                           | 17 passed                                                         |
| Main user flow (Playwright)               | —                           | 2 passed                                                          |
| Secrets in Git (gitleaks)                 | 2 keys                      | only the 2 rotated keys, ignored on purpose                       |
| Supabase Security Advisor (local)         | 1 info note, none of the 15 | —                                                                 |
| Supabase Security Advisor (cloud)         | —                           | 1 extra issue found and fixed; rest explained in report section 4 |

The Advisor rows are the point for clients: the scanner missed all 15 logic flaws, and the cloud run caught one
the local run did not. An automated scanner is a start, not an audit.

## What was wrong (and fixed)

| #   | Finding                                                                     | Severity | Fix                  |
| --- | --------------------------------------------------------------------------- | -------- | -------------------- |
| F1  | `service_role` key in the browser bundle (`VITE_` variable)                 | Critical | `3c1116b`            |
| F2  | RLS disabled on `invoices`: anyone reads all invoices                       | Critical | `b692dcd`            |
| F4  | Users promote themselves to admin (UPDATE policy without column limits)     | Critical | `5bc7d7a`            |
| F3  | `using (true)` read policy on clients                                       | High     | `4c8bcab`            |
| F5  | Admin function without a role check, admin page hidden only in the UI       | High     | `36ae6a4`            |
| F6  | Public storage bucket with an "allow all" policy                            | High     | `a9914a0`            |
| F7  | Guessable public invoice links (`/i/1`, `/i/2` …)                           | High     | `7a928d9`            |
| F8  | Public "mark as paid" is a raw UPDATE, so amounts can be changed            | High     | `6fe6bc0`            |
| F9  | `SECURITY DEFINER` function trusts the user id from the browser             | High     | `3ab348a`            |
| F11 | Edge Function without auth or ownership checks (phishing in the app's name) | High     | `211e601`            |
| F12 | Stored XSS through Markdown notes, leading to session theft                 | High     | `a63dc1f`            |
| F10 | View without `security_invoker` bypasses RLS                                | Medium   | `e3ad72e`            |
| F13 | No validation in the database or the forms                                  | Medium   | `557676c`, `d684d20` |
| F15 | `.env` with the service key in Git history                                  | Medium   | `01d7d6f` (rotation) |
| F14 | 6-character passwords, no email confirmation                                | Low      | `cda1d78`            |

## How the audit is organised

```
audit/
  findings.md          what is wrong, impact, where, severity
  exploits/f01…f15     one attack per finding; returns VULNERABLE / SAFE with evidence
  run.ts               npm run audit:exploits [-- F4 F7]
  results/             the table on v0-vulnerable and on main
  automated/           Security Advisor, gitleaks, npm audit output on v0
tests/security.test.ts every attack must be blocked (Vitest, in CI)
supabase/tests/        pgTAP: user B vs user A, anon, constraints
tests/e2e/             Playwright: the main flow still works after the fixes
report/                the client report (Markdown + PDF)
audit-kit/             checklist and templates for the next audit
```

Git history tells the story: the app (`3dcf031`), the leaked `.env` "removed" (`4ba9040`, tag
`v0-vulnerable`), the audit (`c9d7279`), then one `fix(F<n>)` commit per finding.

## Run it

```bash
npm ci
echo "LOCAL_JWT_SECRET=$(openssl rand -hex 32)" > supabase/.env   # own JWT secret (F15)
npx supabase start                                                # local stack on ports 563xx
npx supabase db reset                                             # schema + demo data
cp .env.example .env    # then paste ANON_KEY from `npx supabase status`
npm run dev                                                       # http://localhost:5173

npm run audit:exploits  # the 15 attacks: 0 of 15 succeed on main
npm run test:security && npm run test:db && npm run test:e2e
npm run report:pdf      # rebuild report/REPORT.pdf
```

Demo users: `alice@clientdesk.test` / `alice-demo-pass`, `bob@clientdesk.test` / `bob-demo-pass` (these two
also work on the live demo), `admin@clientdesk.test` / `admin-demo-pass` (local only; the cloud admin has a private
password). They are seeded directly, so the new password rules (F14) apply only
to new sign-ups.

To see the vulnerable version with today's attack scripts, follow "Reproduce" in section 6 of the
[report](report/REPORT.md#6-method-and-limits).

## Stack

Vite + React + TypeScript, Tailwind, React Router, `supabase-js` from the browser (no own backend, like most
AI-built apps) · Supabase: Postgres + RLS, Auth, Storage, one Edge Function (Deno) · Vitest, pgTAP, Playwright,
gitleaks · GitHub Actions.
