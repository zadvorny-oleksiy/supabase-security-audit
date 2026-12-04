-- Demo data for the local stack. Passwords are for local testing only.
--   alice@clientdesk.test / alice-demo-pass   (freelancer)
--   bob@clientdesk.test   / bob-demo-pass     (freelancer)
--   admin@clientdesk.test / admin-demo-pass   (admin)

do $$
declare
  u record;
begin
  for u in
    select * from (values
      ('11111111-1111-4111-8111-111111111111'::uuid, 'alice@clientdesk.test', 'alice-demo-pass', 'Alice Moreno'),
      ('22222222-2222-4222-8222-222222222222'::uuid, 'bob@clientdesk.test', 'bob-demo-pass', 'Bob Lindqvist'),
      ('33333333-3333-4333-8333-333333333333'::uuid, 'admin@clientdesk.test', 'admin-demo-pass', 'Clientdesk Admin')
    ) as t (id, email, password, full_name)
  loop
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
      extensions.crypt(u.password, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', u.full_name), now(), now(),
      '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), u.id, u.id::text,
      jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
      'email', now(), now(), now()
    );
  end loop;
end;
$$;

update public.profiles set role = 'admin' where id = '33333333-3333-4333-8333-333333333333';

-- Alice's business
insert into public.clients (id, owner_id, name, email, company) values
  ('a1000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'Nora Patel', 'nora@brightleaf.example', 'Brightleaf Coffee'),
  ('a1000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'Tom Becker', 'tom@northwind.example', 'Northwind Bikes');

insert into public.projects (id, owner_id, client_id, title, notes) values
  ('a2000000-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', 'a1000000-0000-4000-8000-000000000001',
   'Brightleaf website redesign', E'## Scope\n\n- New menu page\n- Online ordering link\n\n**Deadline:** end of month'),
  ('a2000000-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', 'a1000000-0000-4000-8000-000000000002',
   'Northwind booking widget', E'Embed a booking widget for bike repairs.');

insert into public.invoices (owner_id, client_id, project_id, description, amount, status, due_date, paid_at) values
  ('11111111-1111-4111-8111-111111111111', 'a1000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001',
   'Website redesign: design phase', 1200, 'paid', current_date - 20, now() - interval '18 days'),
  ('11111111-1111-4111-8111-111111111111', 'a1000000-0000-4000-8000-000000000001', 'a2000000-0000-4000-8000-000000000001',
   'Website redesign: development', 2400, 'sent', current_date + 10, null),
  ('11111111-1111-4111-8111-111111111111', 'a1000000-0000-4000-8000-000000000002', 'a2000000-0000-4000-8000-000000000002',
   'Booking widget setup', 650, 'sent', current_date + 5, null);

-- Bob's business
insert into public.clients (id, owner_id, name, email, company) values
  ('b1000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'Lena Vogel', 'lena@vogel-law.example', 'Vogel Law Office');

insert into public.projects (id, owner_id, client_id, title, notes) values
  ('b2000000-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', 'b1000000-0000-4000-8000-000000000001',
   'Client intake form', E'Confidential: contract value agreed at **$9,000**.');

insert into public.invoices (owner_id, client_id, project_id, description, amount, status, due_date) values
  ('22222222-2222-4222-8222-222222222222', 'b1000000-0000-4000-8000-000000000001', 'b2000000-0000-4000-8000-000000000001',
   'Intake form: first milestone', 3000, 'sent', current_date + 14);
