-- F2: invoices had no RLS, so the public anon key could read every invoice.
alter table public.invoices enable row level security;

create policy "Users can manage own invoices" on public.invoices
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

revoke all on public.invoices from anon;

-- The public invoice page reads only what a payer needs, through this function.
create function public.get_public_invoice(p_id bigint)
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
  where i.id = p_id and i.status <> 'draft';
$$;

revoke execute on function public.get_public_invoice(bigint) from public;
grant execute on function public.get_public_invoice(bigint) to anon, authenticated;
