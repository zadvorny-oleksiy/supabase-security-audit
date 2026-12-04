# Supabase app security checklist

Used for the Clientdesk audit; written to be reused on any Supabase app with a browser or mobile client.
Roles to test with: **anon** (only the public key), **user A**, **user B**, **admin**.

## 1. Keys and secrets

- [ ] Only the anon / publishable key is in the frontend. Search the **built** JS for `eyJ…` JWTs whose payload has
      `"role":"service_role"` and for `sb_secret_`.
- [ ] No secret in a `VITE_` / `NEXT_PUBLIC_` / `EXPO_PUBLIC_` variable.
- [ ] Git history is clean: `gitleaks git .`. A secret that was ever committed is treated as leaked and **rotated**.
- [ ] Edge Function secrets come from `supabase secrets`, not from code.

## 2. Row-level security (every table in an exposed schema)

- [ ] RLS is enabled on every table.
- [ ] No `using (true)` / `with check (true)` except on data that is meant to be public.
- [ ] For each table × role × action (select / insert / update / delete): try it with user B against user A's rows.
- [ ] UPDATE policies cannot change ownership or privilege columns (`owner_id`, `role`, `is_admin`, `plan`).
      Use column-level grants or a trigger.
- [ ] Filtering in the frontend (`.eq('owner_id', me)`) is not counted as access control.

## 3. Views and functions

- [ ] Views use `with (security_invoker = true)` (Postgres 15+), or are not exposed.
- [ ] Every `security definer` function: checks `auth.uid()` / role itself, ignores caller-supplied owner ids,
      sets `search_path = ''`, and is revoked from roles that do not need it.
- [ ] Admin-only functions check the role in the database, not in the UI.

## 4. Storage

- [ ] Buckets with private data are not public.
- [ ] `storage.objects` policies scope access to the owner's folder: `(storage.foldername(name))[1] = auth.uid()::text`.
- [ ] Anon cannot list buckets or folders.

## 5. Public links and IDs

- [ ] Shareable links use long random tokens, not sequential IDs.
- [ ] Public read/write paths go through narrow functions that return or change only what the visitor needs.

## 6. Edge Functions

- [ ] JWT verification is on, **and** the function checks the user (`auth.getUser()`) and ownership itself
      (the anon key is also a valid JWT).
- [ ] Recipients, amounts and other sensitive values come from the database, not from the request body.
- [ ] CORS is limited to the app's origins where possible.

## 7. Input validation and output encoding

- [ ] CHECK constraints for amounts, enums, lengths; validation in forms is a convenience only.
- [ ] User-supplied HTML/Markdown is sanitised (DOMPurify) before `dangerouslySetInnerHTML`, or rendered as text.
- [ ] Payload size limits on text columns.

## 8. Authentication settings

- [ ] Email confirmation on; minimum password length ≥ 10 with character requirements; leaked-password check (Pro).
- [ ] Rate limits for sign-in, sign-up and OTP; CAPTCHA on public forms if abused.
- [ ] Redirect URLs limited to the app's domains.

## 9. Dependencies and tooling

- [ ] `npm audit` clean for production dependencies.
- [ ] Supabase Security Advisor run on the **cloud** project (the local run covers fewer checks).
- [ ] Security regression tests in CI.
