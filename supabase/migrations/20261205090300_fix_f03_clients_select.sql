-- F3: "Enable read access for all users" (using true) let every signed-in user read every client.
drop policy "Enable read access for all users" on public.clients;

create policy "Users can view own clients" on public.clients
  for select to authenticated using ((select auth.uid()) = owner_id);
