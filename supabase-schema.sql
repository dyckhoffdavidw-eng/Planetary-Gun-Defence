'use strict';

/*
 * Planetary Gun Defence, Supabase leaderboard schema.
 *
 * Paste this whole file into the Supabase SQL editor (Dashboard -> SQL) and
 * run it once. It creates:
 *   - leaderboard_entries: one personal-best row per signed-in account.
 *   - submit_score(p_wave, p_kills): the only way scores are written. The
 *     function keeps the higher of the existing and new score, so replays
 *     can never lower a player's best, and only the signed-in player's own
 *     row can ever be touched.
 *
 * Row level security lets anyone read the board, but nothing in it can be
 * inserted, changed or deleted directly by a client.
 *
 * Caveat worth knowing: the game runs client-side, so a modified client
 * could still submit inflated numbers. The schema guarantees only account
 * isolation and best-score semantics, not anti-cheat.
 */

create table if not exists public.leaderboard_entries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  display_name text not null default 'Commander',
  wave integer not null check (wave >= 1 and wave <= 1000000),
  kills integer not null check (kills >= 0 and kills <= 100000000)
);

-- Everyone (including signed-out visitors) can read the board.
alter table public.leaderboard_entries enable row level security;

drop policy if exists "leaderboard_entries are publicly readable"
  on public.leaderboard_entries;
create policy "leaderboard_entries are publicly readable"
  on public.leaderboard_entries
  for select
  to anon, authenticated
  using (true);

-- One entry per user, always newer-or-equal. Security definer so writes go
-- through this function rather than the table policies.
create or replace function public.submit_score(p_wave integer, p_kills integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_display_name text;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Sign in required'
      using errcode = '28000';
  end if;

  if p_wave is null or p_kills is null or p_wave < 1 or p_kills < 0 then
    raise exception 'Invalid score'
      using errcode = '22023';
  end if;

  select nullif(trim(coalesce(raw_user_meta_data ->> 'display_name', '')), '')
    into v_display_name
    from auth.users
    where id = v_user_id;
  if v_display_name is null or length(v_display_name) > 24 then
    v_display_name := 'Commander';
  end if;

  insert into public.leaderboard_entries
    (user_id, display_name, wave, kills)
  values
    (v_user_id, v_display_name, least(greatest(p_wave, 1), 1000000), greatest(p_kills, 0))
  on conflict (user_id) do update
    set display_name = excluded.display_name,
        -- Only keep the new score when it beats the stored best.
        wave = case
          when (excluded.wave, excluded.kills) > (public.leaderboard_entries.wave, public.leaderboard_entries.kills)
            then excluded.wave
          else public.leaderboard_entries.wave
        end,
        kills = case
          when (excluded.wave, excluded.kills) > (public.leaderboard_entries.wave, public.leaderboard_entries.kills)
            then excluded.kills
          else public.leaderboard_entries.kills
        end,
        updated_at = now();
end;
$$;

-- Public board reads and this function's own validation only.
grant select on public.leaderboard_entries to anon, authenticated;
grant execute on function public.submit_score(integer, integer) to authenticated;
revoke execute on function public.submit_score(integer, integer) from anon;
