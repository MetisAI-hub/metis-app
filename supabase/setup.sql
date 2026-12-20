-- Metis database setup. Paste all of this into Supabase > SQL Editor > New query
-- and press Run. Safe to run again.

-- 1. Each rep's saved corner (profile, scores, rounds), one row per account.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
grant select, insert, update on public.profiles to authenticated;

drop policy if exists "read own corner" on public.profiles;
create policy "read own corner" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "add own corner" on public.profiles;
create policy "add own corner" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
drop policy if exists "save own corner" on public.profiles;
create policy "save own corner" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- 2. Daily usage per rep (Melbourne days). Only the coach touches it.
create table if not exists public.usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  rounds int not null default 0,
  calls int not null default 0,
  primary key (user_id, day)
);
alter table public.usage enable row level security;
revoke all on public.usage from anon, authenticated;

-- Counts one coach call. Returns 'ok', or 'rounds' / 'calls' when the rep is over the limit.
create or replace function public.bump_usage(uid uuid, is_round boolean, max_rounds int, max_calls int)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  d date := (now() at time zone 'Australia/Melbourne')::date;
  r int;
  c int;
begin
  insert into public.usage (user_id, day) values (uid, d) on conflict do nothing;
  select rounds, calls into r, c from public.usage where user_id = uid and day = d for update;
  if is_round and r >= max_rounds then return 'rounds'; end if;
  if c >= max_calls then return 'calls'; end if;
  update public.usage
    set rounds = rounds + (case when is_round then 1 else 0 end), calls = calls + 1
    where user_id = uid and day = d;
  return 'ok';
end;
$$;
revoke execute on function public.bump_usage(uuid, boolean, int, int) from public, anon, authenticated;
grant execute on function public.bump_usage(uuid, boolean, int, int) to service_role;
