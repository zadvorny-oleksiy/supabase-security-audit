-- F13: no limits on amounts or text. The database is the last line of defence, so the rules live here;
-- the forms repeat them only for convenience.
alter table public.profiles
  add constraint profiles_full_name_length check (char_length(full_name) <= 200);

alter table public.clients
  add constraint clients_name_length check (char_length(btrim(name)) between 1 and 200),
  add constraint clients_email_format check (
    email = '' or (char_length(email) <= 320 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')
  ),
  add constraint clients_company_length check (char_length(company) <= 200);

alter table public.projects
  add constraint projects_title_length check (char_length(btrim(title)) between 1 and 200),
  add constraint projects_notes_length check (char_length(notes) <= 20000),
  add constraint projects_status_valid check (status in ('active', 'done', 'archived'));

alter table public.invoices
  add constraint invoices_amount_range check (amount > 0 and amount <= 1000000),
  add constraint invoices_description_length check (char_length(btrim(description)) between 1 and 500),
  add constraint invoices_currency_format check (currency ~ '^[A-Z]{3}$'),
  add constraint invoices_status_valid check (status in ('draft', 'sent', 'paid')),
  add constraint invoices_payer_note_length check (char_length(payer_note) <= 2000);
