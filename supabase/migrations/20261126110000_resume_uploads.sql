-- Uploaded editions (a PDF, or a LaTeX project) store a file manifest instead of structured content.
alter table public.resumes alter column content drop not null;
alter table public.resumes add column upload jsonb;
alter table public.resumes add constraint resumes_content_or_upload
  check ((content is null) <> (upload is null));
alter table public.resumes add constraint upload_size check (upload is null or pg_column_size(upload) < 256 * 1024);

-- Private bucket; each user's files live under a folder named after their user id.
insert into storage.buckets (id, name, public, file_size_limit)
values ('resume-files', 'resume-files', false, 31457280)
on conflict (id) do nothing;

create policy "Users read their own resume files" on storage.objects
  for select to authenticated
  using (bucket_id = 'resume-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Users upload their own resume files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'resume-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Users delete their own resume files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'resume-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
