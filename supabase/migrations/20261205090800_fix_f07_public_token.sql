-- F7: public invoice links used sequential ids (/i/1, /i/2 …). Links now carry a random token.
alter table public.invoices add column public_token uuid not null default gen_random_uuid();
create unique index invoices_public_token_key on public.invoices (public_token);

drop function public.get_public_invoice(bigint);
drop function public.mark_invoice_paid(bigint, text);

create function public.get_public_invoice(p_token uuid)
returns table (
  id bigint,
  description text,
  amount numeric,
  currency text,
  status text,
  due_date date,
  freelancer_name text
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.description, i.amount, i.currency, i.status, i.due_date, p.full_name
  from public.invoices i
  join public.profiles p on p.id = i.owner_id
  where i.public_token = p_token and i.status <> 'draft';
$$;

create function public.mark_invoice_paid(p_token uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.invoices
  set status = 'paid', paid_at = now(), payer_note = nullif(left(p_note, 2000), '')
  where public_token = p_token and status = 'sent';
end;
$$;

revoke execute on function public.get_public_invoice(uuid) from public;
revoke execute on function public.mark_invoice_paid(uuid, text) from public;
grant execute on function public.get_public_invoice(uuid) to anon, authenticated;
grant execute on function public.mark_invoice_paid(uuid, text) to anon, authenticated;
