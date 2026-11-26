-- Each user's resumes. Row Level Security guarantees a user can only ever see or change their own rows.
create table public.resumes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(title) between 1 and 80),
  favorite    boolean not null default false,
  content     jsonb not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint content_size check (pg_column_size(content) < 512 * 1024)
);

create index resumes_user_updated_idx on public.resumes (user_id, updated_at desc);

alter table public.resumes enable row level security;

create policy "Users read their own resumes" on public.resumes
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create their own resumes" on public.resumes
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update their own resumes" on public.resumes
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Users delete their own resumes" on public.resumes
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Keep updated_at honest on every change.
create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger resumes_touch_updated_at before update on public.resumes
  for each row execute function public.touch_updated_at();

-- Lets a signed-in user permanently delete their account; their resumes go with it (on delete cascade).
-- Intentionally callable by signed-in users; it can only ever delete the caller.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
