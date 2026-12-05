-- Sports Zone v2: tournament-less friendly matches + admin announcements.
-- Friendlies reuse the existing matches/lineups/scoring tables: each sport gets ONE hidden
-- "friendlies" container tournament (config.friendly = true) so every scorer/RLS/RPC keeps working unchanged.
-- Safe to re-run. Nothing is deleted.

create or replace function public.sz_friendly_container(p_sport text) returns uuid
language plpgsql security definer set search_path = public as $$
declare tid uuid; v_slug text := 'friendlies-' || p_sport;
begin
  if p_sport not in ('football','cricket') then raise exception 'sport must be football or cricket'; end if;
  if not public.sz_is_main() then raise exception 'only main admin can create friendly matches'; end if;
  select id into tid from public.tournaments where tournaments.slug = v_slug limit 1;
  if tid is null then
    insert into public.tournaments(name, slug, sport, format, status, config)
    values ('Friendly Matches (' || initcap(p_sport) || ')', v_slug, p_sport, 'league', 'live',
            case when p_sport = 'cricket' then '{"friendly":true,"overs":10,"win_pts":2}'::jsonb
                 else '{"friendly":true,"half_min":45,"et_min":15,"win_pts":3,"draw_pts":1}'::jsonb end)
    returning id into tid;
  end if;
  return tid;
end $$;
grant execute on function public.sz_friendly_container(text) to authenticated;

-- announcements: any staff can post (existing policy), main admin can remove
drop policy if exists sn_delete on public.sports_notifications;
create policy sn_delete on public.sports_notifications for delete using (public.sz_is_main());

-- per-match duration (used by friendlies): matches.state.half_min / matches.state.overs override the tournament config.
do $$
declare d text;
begin
  d := pg_get_functiondef('public.sz_match_action(uuid,text,jsonb)'::regprocedure);
  d := replace(d, $q$half := coalesce((t.config->>'half_min')::int, 45);$q$, $q$half := coalesce((m.state->>'half_min')::int, (t.config->>'half_min')::int, 45);$q$);
  execute d;
  d := pg_get_functiondef('public.sz_cricket_start_innings(uuid,uuid,boolean)'::regprocedure);
  d := replace(d, $q$coalesce((t.config->>'overs')::int, 10) end;$q$, $q$coalesce((m.state->>'overs')::int, (t.config->>'overs')::int, 10) end;$q$);
  execute d;
end $$;
