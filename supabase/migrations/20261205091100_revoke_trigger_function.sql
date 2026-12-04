-- Found by the cloud Security Advisor after deploy: handle_new_user() is a SECURITY DEFINER trigger
-- function, but Postgres grants EXECUTE to PUBLIC by default, so anon and authenticated could call it
-- through /rest/v1/rpc. A trigger function never needs to be called directly.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
