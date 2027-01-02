-- Every Rep Moves You Forward - Supabase Postgres Schema
-- Run this in Supabase SQL Editor, then run supabase/seed.sql

create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  display_name text not null,
  avatar_emoji text default ''
);

create table if not exists duos (
  id uuid primary key default gen_random_uuid(),
  invite_code text unique not null,
  timezone text not null,
  exp int not null default 0 check (exp >= 0),
  coins int not null default 0 check (coins >= 0),
  streak int not null default 0,
  best_streak int not null default 0,
  last_active_date date,
  last_evaluated_date date,
  freeze_started_at timestamptz,
  freeze_expires_at timestamptz,
  freeze_missed_ids uuid[] not null default '{}',
  restores_used int not null default 0,
  created_at timestamptz default now()
);

create table if not exists duo_members (
  duo_id uuid not null references duos(id) on delete cascade,
  profile_id uuid not null unique references profiles(id) on delete cascade,
  joined_at timestamptz default now(),
  primary key (duo_id, profile_id)
);

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  duo_id uuid not null references duos(id) on delete cascade,
  status text not null check (status in ('waiting','active','completed','too_short','expired')),
  local_date date not null,
  rewarded boolean not null default false,
  started_at timestamptz default now(),
  ended_at timestamptz,
  duration_seconds int,
  nearby_ok boolean
);

create unique index if not exists one_open_session on sessions(duo_id)
  where status in ('waiting','active');

create table if not exists session_checkins (
  session_id uuid not null references sessions(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  tapped_at timestamptz default now(),
  primary key (session_id, profile_id)
);

-- Server-only, temporary. Deleted immediately after distance calculation.
create table if not exists session_locations (
  session_id uuid not null references sessions(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  primary key (session_id, profile_id)
);

create table if not exists coin_ledger (
  id uuid primary key default gen_random_uuid(),
  duo_id uuid not null references duos(id) on delete cascade,
  profile_id uuid references profiles(id),
  amount int not null,
  reason text not null check (reason in ('login','session','task','restore')),
  local_date date not null,
  created_at timestamptz default now()
);

create table if not exists daily_claims (
  duo_id uuid not null references duos(id) on delete cascade,
  profile_id uuid not null references profiles(id) on delete cascade,
  claim_type text not null,
  local_date date not null,
  primary key (duo_id, profile_id, claim_type, local_date)
);

create table if not exists restores (
  id uuid primary key default gen_random_uuid(),
  duo_id uuid not null references duos(id) on delete cascade,
  restore_number int not null,
  total_cost int not null,
  local_week text not null,
  covered_by_buddy boolean not null default false,
  split jsonb not null,
  created_at timestamptz default now(),
  unique (duo_id, local_week)
);

create table if not exists cheers (
  id uuid primary key default gen_random_uuid(),
  duo_id uuid not null references duos(id) on delete cascade,
  from_profile_id uuid not null references profiles(id) on delete cascade,
  to_profile_id uuid not null references profiles(id) on delete cascade,
  message text not null,
  local_date date not null,
  created_at timestamptz default now(),
  unique (duo_id, from_profile_id, local_date)
);

-- Atomic coin award with daily cap (110 coins/duo/day = 2*30 login + 2*10 session + 2*3*5 tasks)
create or replace function award_coins(
  p_duo_id uuid, p_profile_id uuid, p_amount int,
  p_reason text, p_local_date date
) returns int language plpgsql as $$
declare
  v_cap constant int := 110;
  v_earned_today int;
  v_grant int;
begin
  perform 1 from duos where id = p_duo_id for update;

  select coalesce(sum(amount), 0) into v_earned_today
  from coin_ledger
  where duo_id = p_duo_id and local_date = p_local_date and amount > 0;

  v_grant := least(p_amount, v_cap - v_earned_today);
  if v_grant <= 0 then
    return 0;
  end if;

  update duos set coins = coins + v_grant where id = p_duo_id;
  insert into coin_ledger (duo_id, profile_id, amount, reason, local_date)
  values (p_duo_id, p_profile_id, v_grant, p_reason, p_local_date);
  return v_grant;
end; $$;

-- Atomic streak restore with weekly lock, cost progression, and split ledger entries
create or replace function restore_streak(
  p_duo_id uuid,
  p_profile_id uuid,
  p_cover boolean,
  p_local_date date,
  p_yesterday date,
  p_local_week text
) returns jsonb language plpgsql as $$
declare
  v_duo duos%rowtype;
  v_members uuid[];
  v_missed uuid[];
  v_buddy uuid;
  v_cost int;
  v_costs int[] := array[0, 1000, 2000, 2000, 3000];
  v_idx int;
  v_missed_share int;
  v_buddy_share int;
  v_split jsonb := '{}'::jsonb;
  v_m uuid;
  v_existing_week int;
  v_covered boolean := false;
begin
  select * into v_duo from duos where id = p_duo_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Duo not found');
  end if;

  if v_duo.freeze_expires_at is null or now() >= v_duo.freeze_expires_at then
    return jsonb_build_object('ok', false, 'error', 'No active freeze to restore.');
  end if;

  select count(*) into v_existing_week
  from restores
  where duo_id = p_duo_id and local_week = p_local_week;
  if v_existing_week > 0 then
    return jsonb_build_object('ok', false, 'error', 'Next restore available next week.');
  end if;

  v_idx := least(v_duo.restores_used + 1, array_length(v_costs, 1));
  v_cost := v_costs[v_idx];

  if v_duo.coins < v_cost then
    return jsonb_build_object('ok', false, 'error', format('Not enough coins: %s needed.', v_cost));
  end if;

  select array_agg(profile_id order by joined_at) into v_members
  from duo_members where duo_id = p_duo_id;
  v_missed := v_duo.freeze_missed_ids;

  if array_length(v_missed, 1) = 1 then
    v_m := v_missed[1];
    select x into v_buddy from unnest(v_members) as x where x <> v_m limit 1;
    if p_cover and p_profile_id = v_buddy then
      v_covered := true;
      v_split := jsonb_build_object(v_m::text, 0, v_buddy::text, v_cost);
    else
      v_missed_share := round(v_cost * 0.7)::int;
      v_buddy_share := v_cost - v_missed_share;
      v_split := jsonb_build_object(v_m::text, v_missed_share, v_buddy::text, v_buddy_share);
    end if;
  else
    v_missed_share := floor(v_cost / 2.0)::int;
    v_buddy_share := v_cost - v_missed_share;
    if array_length(v_members, 1) >= 2 then
      v_split := jsonb_build_object(v_members[1]::text, v_missed_share, v_members[2]::text, v_buddy_share);
    elsif array_length(v_members, 1) = 1 then
      v_split := jsonb_build_object(v_members[1]::text, v_cost);
    end if;
  end if;

  if v_cost > 0 then
    update duos set coins = coins - v_cost where id = p_duo_id;
  end if;

  -- Record one negative ledger row per member
  for v_m in select (key)::uuid from jsonb_each_text(v_split) loop
    insert into coin_ledger (duo_id, profile_id, amount, reason, local_date)
    values (p_duo_id, v_m, -((v_split ->> v_m::text)::int), 'restore', p_local_date);
  end loop;

  insert into restores (duo_id, restore_number, total_cost, local_week, covered_by_buddy, split)
  values (p_duo_id, v_duo.restores_used + 1, v_cost, p_local_week, v_covered, v_split);

  update duos set
    restores_used = restores_used + 1,
    freeze_started_at = null,
    freeze_expires_at = null,
    freeze_missed_ids = '{}',
    last_active_date = p_yesterday
  where id = p_duo_id;

  return jsonb_build_object('ok', true, 'cost', v_cost, 'split', v_split, 'coveredByBuddy', v_covered);
end; $$;

-- Row Level Security
alter table profiles enable row level security;
alter table duos enable row level security;
alter table duo_members enable row level security;
alter table sessions enable row level security;
alter table session_checkins enable row level security;
alter table session_locations enable row level security;
alter table coin_ledger enable row level security;
alter table daily_claims enable row level security;
alter table restores enable row level security;
alter table cheers enable row level security;

-- Read-only anon policies for Realtime (known demo limitation: no login)
drop policy if exists "anon read duos" on duos;
create policy "anon read duos" on duos for select using (true);
drop policy if exists "anon read duo_members" on duo_members;
create policy "anon read duo_members" on duo_members for select using (true);
drop policy if exists "anon read sessions" on sessions;
create policy "anon read sessions" on sessions for select using (true);
drop policy if exists "anon read session_checkins" on session_checkins;
create policy "anon read session_checkins" on session_checkins for select using (true);
drop policy if exists "anon read coin_ledger" on coin_ledger;
create policy "anon read coin_ledger" on coin_ledger for select using (true);
drop policy if exists "anon read cheers" on cheers;
create policy "anon read cheers" on cheers for select using (true);
-- Intentionally NO anon policy on session_locations, daily_claims, restores, profiles

-- Enable Supabase Realtime broadcasts for duo state tables
do $$
declare
  t text;
begin
  foreach t in array array['duos', 'duo_members', 'sessions', 'session_checkins', 'coin_ledger', 'cheers']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;
