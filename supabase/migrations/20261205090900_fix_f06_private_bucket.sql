-- F6: project files were in a public bucket with an "allow all" policy for every role.
-- The bucket is now private; each user can reach only the folder named after their user id.
update storage.buckets
set public = false, file_size_limit = 10485760 -- 10 MB
where id = 'project-files';

drop policy "Allow all operations on project files" on storage.objects;

create policy "Users read own project files" on storage.objects
  for select to authenticated
  using (bucket_id = 'project-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users upload own project files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'project-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users update own project files" on storage.objects
  for update to authenticated
  using (bucket_id = 'project-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "Users delete own project files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'project-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
