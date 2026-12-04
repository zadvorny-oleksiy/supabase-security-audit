-- Row-level security and privilege tests for Clientdesk (run: npx supabase test db).
-- Alice = 1111…, Bob = 2222…, both seeded freelancers.
begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

-- A file in Alice's folder, inserted as the superuser before switching roles.
insert into storage.objects (bucket_id, name, owner_id)
values ('project-files', '11111111-1111-4111-8111-111111111111/p/contract.txt', '11111111-1111-4111-8111-111111111111');

-- ---------------------------------------------------------------- Bob (authenticated)
set local role authenticated;
set local request.jwt.claims = '{"sub": "22222222-2222-4222-8222-222222222222", "role": "authenticated"}';

select is((select count(*)::int from public.clients where owner_id <> auth.uid()), 0,
  'F3: Bob sees no other user''s clients');
select is((select count(*)::int from public.invoices), 1,
  'F2: Bob sees only his own invoice');
select is((select count(*)::int from public.client_overview where owner_id <> auth.uid()), 0,
  'F10: the view applies RLS');
select is((select count(*)::int from public.projects where owner_id <> auth.uid()), 0,
  'Bob sees no other user''s projects');
select is((select count(*)::int from storage.objects where bucket_id = 'project-files'), 0,
  'F6: Bob cannot see Alice''s files');

select throws_ok(
  $$update public.profiles set role = 'admin' where id = auth.uid()$$,
  '42501', null, 'F4: Bob cannot change his role');
select lives_ok(
  $$update public.profiles set full_name = 'Bob L.' where id = auth.uid()$$,
  'F4: Bob can still change his name');
select throws_ok(
  $$select * from public.admin_platform_stats()$$,
  '42501', 'Admins only', 'F5: admin function rejects non-admins');
select is((select invoice_count::int from public.get_revenue_stats()), 1,
  'F9: revenue stats describe the caller only');
select is(
  (select count(*)::int from public.invoices where owner_id = '11111111-1111-4111-8111-111111111111'),
  0, 'Bob cannot read Alice''s invoices by owner id');
select throws_ok(
  $$insert into public.invoices (owner_id, description, amount) values (auth.uid(), 'Refund', -5)$$,
  '23514', null, 'F13: negative amounts are rejected');
select throws_ok(
  $$insert into public.invoices (owner_id, description, amount) values ('11111111-1111-4111-8111-111111111111', 'Fake', 10)$$,
  '42501', null, 'Bob cannot create invoices for Alice');

-- ---------------------------------------------------------------- anonymous visitor
reset role;
set local role anon;
set local request.jwt.claims = '{"role": "anon"}';

select throws_ok($$select * from public.invoices$$, '42501', null, 'F2: anon cannot read invoices');
select throws_ok($$select * from public.client_overview$$, '42501', null, 'F10: anon cannot read the view');
select throws_ok($$select * from public.get_revenue_stats()$$, '42501', null, 'F9: anon cannot call revenue stats');
select is(
  (select count(*)::int from public.get_public_invoice('00000000-0000-4000-8000-000000000000')),
  0, 'F7: a made-up token opens nothing');
select is((select count(*)::int from storage.objects), 0, 'F6: anon cannot list files');

select * from finish();
rollback;
