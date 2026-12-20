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

-- 3. The Ladder. Points per rep per Melbourne day, written only by the coach
--    after it has scored the work, and the handle each rep chose to show.
--    Nobody reads these tables directly: the app goes through the functions below.
create table if not exists public.ladder_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  points int not null default 0,
  rounds int not null default 0,
  redos int not null default 0,
  best int not null default 0,
  primary key (user_id, day)
);
create index if not exists ladder_days_day on public.ladder_days (day);
alter table public.ladder_days enable row level security;
revoke all on public.ladder_days from anon, authenticated;

create table if not exists public.ladder_names (
  user_id uuid primary key references auth.users (id) on delete cascade,
  handle text not null,
  belt int not null default 0,
  joined_at timestamptz not null default now()
);
create unique index if not exists ladder_names_handle on public.ladder_names (lower(handle));
alter table public.ladder_names enable row level security;
revoke all on public.ladder_names from anon, authenticated;

-- The coach adds points for a scored round or re-do. Returns the points given
-- (0 once the rep has used up the day's scored rounds or re-dos).
create or replace function public.ladder_add(uid uuid, pts int, is_round boolean, score int, max_rounds int, max_redos int)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  d date := (now() at time zone 'Australia/Melbourne')::date;
  p int := greatest(0, least(coalesce(pts, 0), 200));
  r int;
  x int;
begin
  insert into public.ladder_days (user_id, day) values (uid, d) on conflict do nothing;
  select rounds, redos into r, x from public.ladder_days where user_id = uid and day = d for update;
  if is_round and r >= max_rounds then return 0; end if;
  if not is_round and x >= max_redos then return 0; end if;
  update public.ladder_days
    set points = points + p,
        rounds = rounds + (case when is_round then 1 else 0 end),
        redos = redos + (case when is_round then 0 else 1 end),
        best = greatest(best, case when is_round then greatest(0, least(coalesce(score, 0), 100)) else 0 end)
    where user_id = uid and day = d;
  return p;
end;
$$;
revoke execute on function public.ladder_add(uuid, int, boolean, int, int, int) from public, anon, authenticated;
grant execute on function public.ladder_add(uuid, int, boolean, int, int, int) to service_role;

-- Is this handle fit to show on a public board? Reads through the usual tricks
-- (numbers for letters, dots and spaces between letters, stretched letters).
-- "hard" words are blocked anywhere in the handle; "soft" words only when they
-- stand alone, so names like Cassidy, Hancock, Harshit or Essex still pass. Names that
-- pretend to be us (Metis, admin, support) are kept back too.
create or replace function public.ladder_handle_ok(h text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  low text := translate(lower(coalesce(h, '')), '013457@$!', 'oieastasi');
  squashed text := regexp_replace(low, '[^a-z]', '', 'g');
  flat text := regexp_replace(squashed, '(.)\1+', '\1', 'g');
  capped text := regexp_replace(squashed, '(.)\1{2,}', '\1\1', 'g');
  hard text[] := array[
    'fuck', 'fuk', 'cunt', 'bitch', 'whore', 'slut', 'wanker', 'pussy', 'penis', 'vagina', 'dildo',
    'bullshit', 'shithead', 'shitface', 'shitty', 'dipshit', 'eatshit',
    'asshole', 'arsehole', 'dickhead', 'bollock', 'jizz', 'porn', 'rapist', 'pedoph', 'paedo', 'molest',
    'nigger', 'nigga', 'faggot', 'retard', 'tranny', 'nazi', 'hitler',
    'metis', 'admin', 'moderator', 'official', 'support'];
  soft text[] := array[
    'ass', 'arse', 'shit', 'shits', 'cock', 'cum', 'tit', 'tits', 'fag', 'homo', 'rape', 'sex', 'anal',
    'twat', 'prick', 'piss', 'wank', 'pedo', 'spic', 'chink', 'coon', 'dyke', 'kike', 'gook', 'abo',
    'staff', 'mod'];
  w text;
begin
  foreach w in array hard loop
    if position(w in squashed) > 0 or position(w in capped) > 0 then return false; end if;
    if w !~ '(.)\1' and position(w in flat) > 0 then return false; end if;
  end loop;
  foreach w in array regexp_split_to_array(low, '[^a-z]+') loop
    if w = any(soft) then return false; end if;
  end loop;
  return true;
end;
$$;

-- A rep joins the ladder (or changes their handle). Returns 'ok', 'taken', 'bad'
-- (wrong shape) or 'blocked' (not fit for a public board).
-- Handles are 3 to 16 characters: letters, numbers, spaces, dots, dashes, underscores.
create or replace function public.ladder_join(new_handle text, my_belt int)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  h text := btrim(regexp_replace(coalesce(new_handle, ''), '\s+', ' ', 'g'));
begin
  if uid is null then return 'signed-out'; end if;
  if h !~ '^[A-Za-z0-9][A-Za-z0-9 ._-]{1,14}[A-Za-z0-9]$' then return 'bad'; end if;
  if not public.ladder_handle_ok(h) then return 'blocked'; end if;
  begin
    insert into public.ladder_names (user_id, handle, belt)
      values (uid, h, greatest(0, least(coalesce(my_belt, 0), 4)))
      on conflict (user_id) do update set handle = excluded.handle, belt = excluded.belt;
  exception when unique_violation then
    return 'taken';
  end;
  return 'ok';
end;
$$;
revoke execute on function public.ladder_join(text, int) from public, anon;
grant execute on function public.ladder_join(text, int) to authenticated;

-- A rep takes their name off the ladder. Their points stay, unseen, in case they come back.
create or replace function public.ladder_leave()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.ladder_names where user_id = (select auth.uid());
$$;
revoke execute on function public.ladder_leave() from public, anon;
grant execute on function public.ladder_leave() to authenticated;

-- The board for this week (Monday to Sunday) or this month, Melbourne time:
-- the top 50 reps who joined, plus the caller's own numbers.
create or replace function public.ladder_board(period text, my_belt int default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  today date := (now() at time zone 'Australia/Melbourne')::date;
  d0 date;
  d1 date;
  res jsonb;
begin
  if uid is null then return null; end if;
  if period = 'month' then
    d0 := date_trunc('month', today)::date;
    d1 := (d0 + interval '1 month')::date;
  else
    d0 := date_trunc('week', today)::date;
    d1 := d0 + 7;
  end if;
  if my_belt is not null then
    update public.ladder_names set belt = greatest(0, least(my_belt, 4))
      where user_id = uid and belt <> greatest(0, least(my_belt, 4));
  end if;
  with totals as (
    select n.user_id, n.handle, n.belt,
           sum(d.points)::int as points, sum(d.rounds)::int as rounds, max(d.best)::int as best
    from public.ladder_names n
    join public.ladder_days d on d.user_id = n.user_id
    where d.day >= d0 and d.day < d1
    group by n.user_id, n.handle, n.belt
    having sum(d.points) > 0
  ), placed as (
    select t.*, (rank() over (order by t.points desc))::int as pos from totals t
  )
  select jsonb_build_object(
    'from', d0,
    'to', d1 - 1,
    'total', (select count(*) from placed),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'pos', t.pos, 'handle', t.handle, 'belt', t.belt, 'points', t.points,
        'rounds', t.rounds, 'best', t.best, 'me', t.user_id = uid) order by t.pos, t.handle)
      from (select * from placed order by pos, handle limit 50) t), '[]'::jsonb),
    'me', jsonb_build_object(
      'handle', (select n.handle from public.ladder_names n where n.user_id = uid),
      'pos', (select p.pos from placed p where p.user_id = uid),
      'points', coalesce((select sum(d.points) from public.ladder_days d where d.user_id = uid and d.day >= d0 and d.day < d1), 0),
      'rounds', coalesce((select sum(d.rounds) from public.ladder_days d where d.user_id = uid and d.day >= d0 and d.day < d1), 0))
  ) into res;
  return res;
end;
$$;
revoke execute on function public.ladder_board(text, int) from public, anon;
grant execute on function public.ladder_board(text, int) to authenticated;
