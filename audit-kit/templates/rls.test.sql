-- Template: RLS tests with pgTAP. Put in supabase/tests/database/, run `supabase test db`.
-- Replace <table>, <owner_column>, the user ids and the plan count.
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

-- act as user B
set local role authenticated;
set local request.jwt.claims = '{"sub": "<user-b-uuid>", "role": "authenticated"}';

select is((select count(*)::int from public.<table> where <owner_column> <> auth.uid()), 0,
  '<table>: user B sees no other user''s rows');
select throws_ok(
  $$insert into public.<table> (<owner_column>) values ('<user-a-uuid>')$$,
  '42501', null, '<table>: user B cannot create rows for user A');

-- act as an anonymous visitor
reset role;
set local role anon;
set local request.jwt.claims = '{"role": "anon"}';

select is((select count(*)::int from public.<table>), 0, '<table>: anon sees nothing');
-- or, if anon has no grant at all:
select throws_ok($$select * from public.<table>$$, '42501', null, '<table>: anon has no access');

select * from finish();
rollback;
