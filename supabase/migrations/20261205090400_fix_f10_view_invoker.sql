-- F10: views run with their owner's rights by default, so client_overview ignored RLS.
-- security_invoker makes the view apply the caller's RLS policies on clients and invoices.
alter view public.client_overview set (security_invoker = true);
revoke all on public.client_overview from anon;
