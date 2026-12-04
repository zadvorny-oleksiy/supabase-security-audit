-- F5: admin_platform_stats() was SECURITY DEFINER with no role check, callable by anyone.

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

drop function public.admin_platform_stats();

create function public.admin_platform_stats()
returns table (
  user_id uuid,
  full_name text,
  email text,
  role text,
  invoice_count bigint,
  paid_total numeric,
  last_sign_in_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admins only' using errcode = '42501';
  end if;

  return query
  select
    p.id,
    p.full_name,
    p.email,
    p.role,
    count(i.id),
    coalesce(sum(i.amount) filter (where i.status = 'paid'), 0),
    u.last_sign_in_at
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.invoices i on i.owner_id = p.id
  group by p.id, u.last_sign_in_at
  order by 6 desc;
end;
$$;

revoke execute on function public.admin_platform_stats() from public, anon;
grant execute on function public.admin_platform_stats() to authenticated;
