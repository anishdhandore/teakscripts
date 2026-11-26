-- Review comments on a resume: text selected on the preview plus a note. Owner-only via RLS.
create table public.resume_comments (
  id          uuid primary key default gen_random_uuid(),
  resume_id   uuid not null references public.resumes (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  anchor_text text not null default '' check (char_length(anchor_text) <= 400),
  body        text not null check (char_length(body) between 1 and 600),
  page        integer not null default 1 check (page >= 1),
  created_at  timestamptz not null default now()
);

create index resume_comments_resume_idx on public.resume_comments (resume_id, created_at);
create index resume_comments_user_idx on public.resume_comments (user_id);

alter table public.resume_comments enable row level security;

create policy "Users read their own comments" on public.resume_comments
  for select to authenticated using ((select auth.uid()) = user_id);
-- A comment can only be attached to a resume the user owns.
create policy "Users comment on their own resumes" on public.resume_comments
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.resumes r where r.id = resume_id and r.user_id = (select auth.uid()))
  );
create policy "Users delete their own comments" on public.resume_comments
  for delete to authenticated using ((select auth.uid()) = user_id);
