-- F4: users could change any column of their own profile, including `role`.
-- Only `full_name` stays editable from the API; roles change only through the service role.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (full_name) on public.profiles to authenticated;
