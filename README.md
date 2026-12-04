# Clientdesk — Supabase security audit demo

> **Training app.** Clientdesk is a small client portal for freelancers, built **deliberately vulnerable**
> (like OWASP Juice Shop) to demonstrate a security audit of an AI-style Supabase app. It is not a real
> client project. Never deploy the `v0-vulnerable` tag.

Work in progress: audit, fixes and the client report are coming next.

## Run locally

```bash
npm install
echo "LOCAL_JWT_SECRET=$(openssl rand -hex 32)" > supabase/.env   # own JWT secret (F15)
npx supabase start      # local stack on ports 563xx
# put ANON_KEY from `npx supabase status` into .env (see .env.example)
npm run db:reset        # schema + demo data
npm run dev             # http://localhost:5173
```

Demo users (local only): `alice@clientdesk.test` / `alice-demo-pass`, `bob@clientdesk.test` / `bob-demo-pass`,
`admin@clientdesk.test` / `admin-demo-pass`.
