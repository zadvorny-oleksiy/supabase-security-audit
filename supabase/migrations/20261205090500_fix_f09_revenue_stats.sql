-- F9: get_revenue_stats(p_owner) was SECURITY DEFINER and trusted the owner id from the browser.
-- The new version takes no parameter and always reports the caller's own figures.
drop function public.get_revenue_stats(uuid);

create function public.get_revenue_stats()
returns table (paid_total numeric, open_total numeric, invoice_count bigint, client_count bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    coalesce(sum(i.amount) filter (where i.status = 'paid'), 0),
    coalesce(sum(i.amount) filter (where i.status <> 'paid'), 0),
    count(i.id),
    (select count(*) from public.clients c where c.owner_id = (select auth.uid()))
  from public.invoices i
  where i.owner_id = (select auth.uid());
$$;

revoke execute on function public.get_revenue_stats() from public, anon;
grant execute on function public.get_revenue_stats() to authenticated;
