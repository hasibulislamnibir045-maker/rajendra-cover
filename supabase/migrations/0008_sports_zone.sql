-- =====================================================================
-- 0008  Rajendra College Sports Zone
-- Run AFTER 0001..0007 (needs public.is_admin() and public.profiles).
-- Football + Cricket tournaments, roles, live scoring RPCs, standings,
-- knockout advancement, reports, history and safe cleanup.
-- =====================================================================

-- ---------- helpers: roles ----------
create table if not exists public.sports_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'main' check (role in ('main')),
  added_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.sports_settings (
  key text primary key,
  value jsonb not null default 'null'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.sports_settings(key, value) values
  ('enabled','true'), ('home_section','true'), ('show_live','true'),
  ('show_upcoming','true'), ('floating_btn','true'), ('featured_match','null')
on conflict (key) do nothing;

create or replace function public.sz_is_site_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.is_admin(), false);
$$;
create or replace function public.sz_is_main() returns boolean
language sql stable security definer set search_path = public as $$
  select public.sz_is_site_admin()
      or exists (select 1 from public.sports_admins a where a.user_id = auth.uid());
$$;

create table if not exists public.sports_teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  short_name text check (char_length(short_name) <= 8),
  dept text,
  logo_url text,
  color text default '#063B3B',
  created_at timestamptz not null default now()
);
create unique index if not exists sports_teams_name_uq on public.sports_teams (lower(name));
create table if not exists public.sports_players (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.sports_teams(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  jersey int check (jersey between 0 and 999),
  position text check (position in ('GK','DF','MF','FW')),
  cricket_role text check (cricket_role in ('BAT','BOWL','AR','WK')),
  photo_url text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists sports_players_team_idx on public.sports_players(team_id);

create table if not exists public.tournaments (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,80}$'),
  name text not null check (char_length(name) between 3 and 120),
  sport text not null check (sport in ('football','cricket')),
  format text not null default 'group_knockout' check (format in ('group_knockout','knockout','league')),
  status text not null default 'draft' check (status in ('draft','registration','live','finished','archived')),
  logo_url text, banner_url text,
  start_date date, end_date date, venue text,
  description text, rules text,
  reg_open boolean not null default false,
  config jsonb not null default '{}'::jsonb,
  champion_team_id uuid references public.sports_teams(id),
  runner_up_team_id uuid references public.sports_teams(id),
  cleaned_group boolean not null default false,
  cleaned_final boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.tournament_admins (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  added_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (tournament_id, user_id)
);
create table if not exists public.tournament_groups (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  name text not null, ord int not null default 0
);
create table if not exists public.tournament_teams (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  team_id uuid not null references public.sports_teams(id) on delete cascade,
  group_id uuid references public.tournament_groups(id) on delete set null,
  seed int,
  status text not null default 'active' check (status in ('active','eliminated','champion','runner_up')),
  primary key (tournament_id, team_id)
);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  stage text not null default 'group' check (stage in ('group','league','r32','r16','qf','sf','third','final')),
  group_id uuid references public.tournament_groups(id) on delete set null,
  round_no int not null default 1, slot_no int not null default 1,
  home_team_id uuid references public.sports_teams(id),
  away_team_id uuid references public.sports_teams(id),
  scheduled_at timestamptz, venue text,
  status text not null default 'scheduled' check (status in ('scheduled','live','paused','ht','pens','innings_break','finished','abandoned','no_result')),
  period int not null default 0,
  home_score int not null default 0, away_score int not null default 0,
  clock_sec int not null default 0, clock_at timestamptz,
  state jsonb not null default '{}'::jsonb,
  result jsonb not null default '{}'::jsonb,
  winner_team_id uuid references public.sports_teams(id),
  next_match_id uuid references public.matches(id) on delete set null,
  next_slot text check (next_slot in ('home','away')),
  featured boolean not null default false,
  lineup_published boolean not null default false,
  motm_player_id uuid references public.sports_players(id),
  scorer_id uuid, scorer_ping timestamptz,
  version int not null default 0,
  finished_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists matches_t_idx on public.matches(tournament_id, stage, round_no);
create index if not exists matches_status_idx on public.matches(status, scheduled_at);

create table if not exists public.match_assignments (
  match_id uuid not null references public.matches(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('setup','scorer')),
  added_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (match_id, user_id, role)
);
create table if not exists public.match_team_setup (
  match_id uuid not null references public.matches(id) on delete cascade,
  team_id uuid not null references public.sports_teams(id),
  formation text,
  published boolean not null default false,
  primary key (match_id, team_id)
);
create table if not exists public.match_lineups (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  team_id uuid not null references public.sports_teams(id),
  player_id uuid not null references public.sports_players(id),
  is_starter boolean not null default true,
  slot int, shirt_no int, pos text, cricket_role text,
  is_captain boolean not null default false, is_vc boolean not null default false, is_wk boolean not null default false,
  batting_order int,
  unique (match_id, player_id)
);
create index if not exists match_lineups_m_idx on public.match_lineups(match_id);

create table if not exists public.match_events (
  id uuid primary key,
  seq bigint generated always as identity,
  match_id uuid not null references public.matches(id) on delete cascade,
  type text not null check (type in ('goal','pen_goal','own_goal','yellow','red','sub','shot','sot','corner','foul','pso_goal','pso_miss','period')),
  team_id uuid references public.sports_teams(id),
  player_id uuid references public.sports_players(id),
  player2_id uuid references public.sports_players(id),
  minute int, payload jsonb not null default '{}'::jsonb,
  voided boolean not null default false,
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);
create index if not exists match_events_m_idx on public.match_events(match_id, seq);

create table if not exists public.cricket_innings (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  innings_no int not null,
  batting_team_id uuid not null references public.sports_teams(id),
  bowling_team_id uuid not null references public.sports_teams(id),
  is_super_over boolean not null default false,
  runs int not null default 0, wickets int not null default 0, legal_balls int not null default 0,
  extras jsonb not null default '{"wd":0,"nb":0,"b":0,"lb":0}'::jsonb,
  target int, max_overs int, max_wickets int,
  status text not null default 'live' check (status in ('live','completed')),
  unique (match_id, innings_no)
);
create table if not exists public.cricket_ball_events (
  id uuid primary key,
  seq bigint generated always as identity,
  innings_id uuid not null references public.cricket_innings(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  over_no int not null, ball_no int not null,
  striker_id uuid references public.sports_players(id),
  non_striker_id uuid references public.sports_players(id),
  bowler_id uuid references public.sports_players(id),
  runs_bat int not null default 0 check (runs_bat between 0 and 7),
  extra_type text check (extra_type in ('wd','nb','b','lb')),
  extra_runs int not null default 0 check (extra_runs between 0 and 7),
  is_legal boolean not null default true,
  wicket_type text check (wicket_type in ('bowled','caught','lbw','run_out','stumped','hit_wicket','retired','other')),
  out_player_id uuid references public.sports_players(id),
  fielder_id uuid references public.sports_players(id),
  voided boolean not null default false,
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);
create index if not exists cricket_balls_i_idx on public.cricket_ball_events(innings_id, seq);

create table if not exists public.tournament_standings (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  group_id uuid,
  team_id uuid not null references public.sports_teams(id),
  played int not null default 0, won int not null default 0, drawn int not null default 0,
  lost int not null default 0, tied int not null default 0, no_result int not null default 0,
  gf int not null default 0, ga int not null default 0, gd int not null default 0,
  runs_for int not null default 0, balls_for int not null default 0,
  runs_against int not null default 0, balls_against int not null default 0,
  nrr numeric(8,3) not null default 0,
  points int not null default 0, rank int, qualified boolean not null default false,
  primary key (tournament_id, team_id)
);
create table if not exists public.knockout_brackets (
  tournament_id uuid primary key references public.tournaments(id) on delete cascade,
  size int not null, rounds int not null,
  generated_by uuid default auth.uid(), generated_at timestamptz not null default now()
);
create table if not exists public.match_reports (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null unique references public.matches(id) on delete cascade,
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  stage text, pdf_url text not null,
  verified boolean not null default false, verified_by uuid,
  created_by uuid default auth.uid(), created_at timestamptz not null default now()
);
create table if not exists public.tournament_history (
  tournament_id uuid primary key references public.tournaments(id) on delete cascade,
  name text not null, sport text not null, year int,
  champion_team_id uuid references public.sports_teams(id),
  runner_up_team_id uuid references public.sports_teams(id),
  final_score text,
  final_table jsonb not null default '[]'::jsonb,
  qualified jsonb not null default '[]'::jsonb,
  results jsonb not null default '[]'::jsonb,
  finalized_by uuid default auth.uid(), finalized_at timestamptz not null default now()
);
create table if not exists public.admin_activity_logs (
  id bigint generated always as identity primary key,
  user_id uuid default auth.uid(), action text not null,
  target text, details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.sports_notifications (
  id bigint generated always as identity primary key,
  kind text not null, title text not null, body text,
  tournament_id uuid references public.tournaments(id) on delete cascade,
  match_id uuid references public.matches(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists sports_notif_idx on public.sports_notifications(created_at desc);

-- ---------- role helper functions (need the tables above) ----------
create or replace function public.sz_is_tadmin(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.sz_is_main()
      or exists (select 1 from public.tournament_admins t where t.tournament_id = tid and t.user_id = auth.uid());
$$;
create or replace function public.sz_match_tid(mid uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select tournament_id from public.matches where id = mid;
$$;
create or replace function public.sz_is_setup(mid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.sz_is_tadmin(public.sz_match_tid(mid))
      or exists (select 1 from public.match_assignments a where a.match_id = mid and a.user_id = auth.uid() and a.role = 'setup');
$$;
create or replace function public.sz_is_scorer(mid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.sz_is_main()
      or exists (select 1 from public.match_assignments a where a.match_id = mid and a.user_id = auth.uid() and a.role = 'scorer');
$$;
create or replace function public.sz_any_role() returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (public.sz_is_main()
    or exists (select 1 from public.tournament_admins where user_id = auth.uid())
    or exists (select 1 from public.match_assignments where user_id = auth.uid()));
$$;
create or replace function public.sz_my_roles() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'site_admin', public.sz_is_site_admin(),
    'main', public.sz_is_main(),
    'tournaments', coalesce((select jsonb_agg(tournament_id) from public.tournament_admins where user_id = auth.uid()), '[]'::jsonb),
    'setup', coalesce((select jsonb_agg(match_id) from public.match_assignments where user_id = auth.uid() and role = 'setup'), '[]'::jsonb),
    'scorer', coalesce((select jsonb_agg(match_id) from public.match_assignments where user_id = auth.uid() and role = 'scorer'), '[]'::jsonb));
$$;
create or replace function public.sz_log(p_action text, p_target text default null, p_details jsonb default '{}'::jsonb) returns void
language sql security definer set search_path = public as $$
  insert into public.admin_activity_logs(user_id, action, target, details) values (auth.uid(), p_action, p_target, coalesce(p_details,'{}'::jsonb));
$$;
create or replace function public.sz_find_user(p_email text) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare r record;
begin
  if not (public.sz_is_main() or public.sz_any_role()) then raise exception 'অনুমতি নেই'; end if;
  select u.id, u.email, coalesce(p.full_name, split_part(u.email,'@',1)) as name into r
    from auth.users u left join public.profiles p on p.id = u.id
   where lower(u.email) = lower(trim(p_email)) limit 1;
  if r.id is null then return null; end if;
  return jsonb_build_object('id', r.id, 'email', r.email, 'name', r.name);
end $$;
create or replace function public.sz_user_names(p_ids uuid[]) returns jsonb
language sql stable security definer set search_path = public, auth as $$
  select coalesce(jsonb_object_agg(u.id::text, jsonb_build_object('email', u.email, 'name', coalesce(p.full_name, split_part(u.email,'@',1)))), '{}'::jsonb)
    from auth.users u left join public.profiles p on p.id = u.id
   where u.id = any(p_ids) and public.sz_any_role();
$$;

-- ---------- RLS ----------
do $$ declare t text; begin
  foreach t in array array['sports_admins','sports_settings','sports_teams','sports_players','tournaments','tournament_admins','tournament_groups','tournament_teams','matches','match_assignments','match_team_setup','match_lineups','match_events','cricket_innings','cricket_ball_events','tournament_standings','knockout_brackets','match_reports','tournament_history','admin_activity_logs','sports_notifications']
  loop execute format('alter table public.%I enable row level security', t); end loop;
end $$;

-- public read
do $$ declare t text; begin
  foreach t in array array['sports_settings','sports_teams','sports_players','tournaments','tournament_groups','tournament_teams','matches','match_events','cricket_innings','cricket_ball_events','tournament_standings','knockout_brackets','match_reports','tournament_history','sports_notifications']
  loop
    execute format('drop policy if exists %I on public.%I', t||'_read', t);
    execute format('create policy %I on public.%I for select using (true)', t||'_read', t);
  end loop;
end $$;

drop policy if exists sa_read on public.sports_admins;
create policy sa_read on public.sports_admins for select using (user_id = auth.uid() or public.sz_is_main());
drop policy if exists sa_write on public.sports_admins;
create policy sa_write on public.sports_admins for all using (public.sz_is_site_admin()) with check (public.sz_is_site_admin());

drop policy if exists ss_write on public.sports_settings;
create policy ss_write on public.sports_settings for all
  using (public.sz_is_main() and (key <> 'enabled' or public.sz_is_site_admin()))
  with check (public.sz_is_main() and (key <> 'enabled' or public.sz_is_site_admin()));

drop policy if exists st_write on public.sports_teams;
create policy st_write on public.sports_teams for all using (public.sz_is_main()) with check (public.sz_is_main());
drop policy if exists sp_write on public.sports_players;
create policy sp_write on public.sports_players for all using (public.sz_is_main()) with check (public.sz_is_main());

drop policy if exists t_ins on public.tournaments;
create policy t_ins on public.tournaments for insert with check (public.sz_is_main());
drop policy if exists t_upd on public.tournaments;
create policy t_upd on public.tournaments for update using (public.sz_is_tadmin(id)) with check (public.sz_is_tadmin(id));
drop policy if exists t_del on public.tournaments;
create policy t_del on public.tournaments for delete using (public.sz_is_main());

drop policy if exists ta_read on public.tournament_admins;
create policy ta_read on public.tournament_admins for select using (user_id = auth.uid() or public.sz_is_tadmin(tournament_id));
drop policy if exists ta_write on public.tournament_admins;
create policy ta_write on public.tournament_admins for all using (public.sz_is_main()) with check (public.sz_is_main());

drop policy if exists tg_write on public.tournament_groups;
create policy tg_write on public.tournament_groups for all using (public.sz_is_tadmin(tournament_id)) with check (public.sz_is_tadmin(tournament_id));
drop policy if exists tt_write on public.tournament_teams;
create policy tt_write on public.tournament_teams for all using (public.sz_is_tadmin(tournament_id)) with check (public.sz_is_tadmin(tournament_id));
drop policy if exists m_write on public.matches;
create policy m_write on public.matches for all using (public.sz_is_tadmin(tournament_id)) with check (public.sz_is_tadmin(tournament_id));

drop policy if exists ma_read on public.match_assignments;
create policy ma_read on public.match_assignments for select using (user_id = auth.uid() or public.sz_is_tadmin(public.sz_match_tid(match_id)));
drop policy if exists ma_write on public.match_assignments;
create policy ma_write on public.match_assignments for all using (public.sz_is_tadmin(public.sz_match_tid(match_id))) with check (public.sz_is_tadmin(public.sz_match_tid(match_id)));

drop policy if exists mts_read on public.match_team_setup;
create policy mts_read on public.match_team_setup for select using (published or public.sz_is_setup(match_id));
drop policy if exists mts_write on public.match_team_setup;
create policy mts_write on public.match_team_setup for all using (public.sz_is_setup(match_id)) with check (public.sz_is_setup(match_id));
drop policy if exists ml_read on public.match_lineups;
create policy ml_read on public.match_lineups for select using (
  public.sz_is_setup(match_id) or exists (select 1 from public.match_team_setup s where s.match_id = match_lineups.match_id and s.team_id = match_lineups.team_id and s.published));
drop policy if exists ml_write on public.match_lineups;
create policy ml_write on public.match_lineups for all using (public.sz_is_setup(match_id)) with check (public.sz_is_setup(match_id));

-- reports: tournament/main admins or the match scorer
drop policy if exists mr_write on public.match_reports;
create policy mr_write on public.match_reports for all
  using (public.sz_is_tadmin(tournament_id) or public.sz_is_scorer(match_id))
  with check (public.sz_is_tadmin(tournament_id) or public.sz_is_scorer(match_id));
drop policy if exists th_write on public.tournament_history;
create policy th_write on public.tournament_history for all using (public.sz_is_main()) with check (public.sz_is_main());
drop policy if exists al_read on public.admin_activity_logs;
create policy al_read on public.admin_activity_logs for select using (public.sz_is_main());
drop policy if exists al_ins on public.admin_activity_logs;
create policy al_ins on public.admin_activity_logs for insert with check (user_id = auth.uid() and public.sz_any_role());
drop policy if exists sn_write on public.sports_notifications;
create policy sn_write on public.sports_notifications for insert with check (public.sz_any_role());
-- events/innings/balls/standings/brackets have NO direct write policy: only SECURITY DEFINER RPCs write them.
-- (knockout_brackets: tournament admin)
drop policy if exists kb_write on public.knockout_brackets;
create policy kb_write on public.knockout_brackets for all using (public.sz_is_tadmin(tournament_id)) with check (public.sz_is_tadmin(tournament_id));

-- ---------- scoring helpers ----------
create or replace function public.sz__notify(kind text, title text, body text, tid uuid, mid uuid) returns void
language sql security definer set search_path = public as $$
  insert into public.sports_notifications(kind,title,body,tournament_id,match_id) values (kind,title,body,tid,mid);
$$;

create or replace function public.sz__can_score(mid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m public.matches;
begin
  if auth.uid() is null or not public.sz_is_scorer(mid) then raise exception 'এই ম্যাচের স্কোরার আপনি নন'; end if;
  select * into m from public.matches where id = mid for update;
  if m.scorer_id is not null and m.scorer_id <> auth.uid() and m.scorer_ping > now() - interval '90 seconds' then
    raise exception 'অন্য একজন স্কোরার এই মুহূর্তে স্কোর করছেন';
  end if;
  update public.matches set scorer_id = auth.uid(), scorer_ping = now() where id = mid;
end $$;

create or replace function public.sz_claim_scoring(p_match uuid) returns void
language plpgsql security definer set search_path = public as $$
begin perform public.sz__can_score(p_match); end $$;

create or replace function public.sz__clock(m public.matches) returns int
language sql stable as $$
  select m.clock_sec + case when m.clock_at is null then 0 else greatest(0, extract(epoch from (now() - m.clock_at))::int) end;
$$;

create or replace function public.sz__recount_football(mid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare m public.matches; h int; a int; ph int; pa int;
begin
  select * into m from public.matches where id = mid;
  select
    count(*) filter (where not voided and ((type in ('goal','pen_goal') and team_id = m.home_team_id) or (type = 'own_goal' and team_id = m.away_team_id))),
    count(*) filter (where not voided and ((type in ('goal','pen_goal') and team_id = m.away_team_id) or (type = 'own_goal' and team_id = m.home_team_id))),
    count(*) filter (where not voided and type = 'pso_goal' and team_id = m.home_team_id),
    count(*) filter (where not voided and type = 'pso_goal' and team_id = m.away_team_id)
  into h, a, ph, pa from public.match_events where match_id = mid;
  update public.matches set home_score = h, away_score = a,
    state = jsonb_set(jsonb_set(state, '{pen_home}', to_jsonb(ph)), '{pen_away}', to_jsonb(pa)), version = version + 1
   where id = mid;
end $$;

create or replace function public.sz_football_event(p_id uuid, p_match uuid, p_type text, p_team uuid default null,
  p_player uuid default null, p_player2 uuid default null, p_payload jsonb default '{}'::jsonb) returns public.matches
language plpgsql security definer set search_path = public as $$
declare m public.matches; min int; mn text;
begin
  perform public.sz__can_score(p_match);
  select * into m from public.matches where id = p_match;
  if m.status not in ('live','paused','ht','pens') then raise exception 'ম্যাচ চলমান নয়'; end if;
  if p_team is not null and p_team not in (m.home_team_id, m.away_team_id) then raise exception 'ভুল টিম'; end if;
  min := (public.sz__clock(m) / 60) + 1;
  insert into public.match_events(id, match_id, type, team_id, player_id, player2_id, minute, payload)
  values (p_id, p_match, p_type, p_team, p_player, p_player2, min, coalesce(p_payload,'{}'::jsonb))
  on conflict (id) do nothing;
  if found then
    perform public.sz__recount_football(p_match);
    if p_type in ('goal','pen_goal','own_goal') then
      perform public.sz__notify('goal','গোল! ' || min || E'′', null, m.tournament_id, p_match);
    end if;
  end if;
  select * into m from public.matches where id = p_match;
  return m;
end $$;

create or replace function public.sz_void_event(p_event uuid, p_void boolean default true) returns public.matches
language plpgsql security definer set search_path = public as $$
declare e public.match_events; m public.matches;
begin
  select * into e from public.match_events where id = p_event;
  if e.id is null then raise exception 'ইভেন্ট নেই'; end if;
  perform public.sz__can_score(e.match_id);
  update public.match_events set voided = p_void where id = p_event;
  perform public.sz__recount_football(e.match_id);
  select * into m from public.matches where id = e.match_id;
  return m;
end $$;

create or replace function public.sz_match_action(p_match uuid, p_action text, p_arg jsonb default '{}'::jsonb) returns public.matches
language plpgsql security definer set search_path = public as $$
declare m public.matches; t public.tournaments; half int; etm int; cur int; win uuid; ph int; pa int;
begin
  perform public.sz__can_score(p_match);
  select * into m from public.matches where id = p_match;
  select * into t from public.tournaments where id = m.tournament_id;
  half := coalesce((t.config->>'half_min')::int, 45);
  etm := coalesce((t.config->>'et_min')::int, 15);
  if m.status in ('finished') and p_action <> 'reopen' then raise exception 'ম্যাচ শেষ হয়ে গেছে'; end if;
  cur := public.sz__clock(m);
  if t.sport = 'football' then
    if p_action = 'start' then
      if m.home_team_id is null or m.away_team_id is null then raise exception 'দুই দল নির্ধারিত নয়'; end if;
      update public.matches set status='live', period=1, clock_sec=0, clock_at=now() where id=p_match;
      update public.tournaments set status='live' where id = m.tournament_id and status in ('draft','registration');
      perform public.sz__notify('live','ম্যাচ শুরু', null, m.tournament_id, p_match);
    elsif p_action = 'pause' then update public.matches set status='paused', clock_sec=cur, clock_at=null where id=p_match;
    elsif p_action = 'resume' then update public.matches set status='live', clock_at=now() where id=p_match;
    elsif p_action = 'halftime' then update public.matches set status='ht', clock_sec=half*60, clock_at=null where id=p_match;
    elsif p_action = 'second_half' then update public.matches set status='live', period=2, clock_sec=half*60, clock_at=now() where id=p_match;
    elsif p_action = 'extra_time' then update public.matches set status='live', period=3, clock_sec=2*half*60, clock_at=now() where id=p_match;
    elsif p_action = 'et_second' then update public.matches set status='live', period=4, clock_sec=2*half*60+etm*60, clock_at=now() where id=p_match;
    elsif p_action = 'penalties' then update public.matches set status='pens', period=5, clock_sec=cur, clock_at=null where id=p_match;
    elsif p_action = 'abandon' then update public.matches set status='abandoned', clock_at=null where id=p_match;
    elsif p_action = 'finish' then
      perform public.sz__recount_football(p_match);
      select * into m from public.matches where id = p_match;
      ph := coalesce((m.state->>'pen_home')::int,0); pa := coalesce((m.state->>'pen_away')::int,0);
      if m.home_score > m.away_score then win := m.home_team_id;
      elsif m.home_score < m.away_score then win := m.away_team_id;
      elsif m.stage in ('group','league') then win := null;
      elsif ph > pa then win := m.home_team_id;
      elsif pa > ph then win := m.away_team_id;
      else raise exception 'নক-আউটে ড্র চলবে না — অতিরিক্ত সময় বা পেনাল্টি শুটআউট করুন'; end if;
      update public.matches set status='finished', clock_sec=cur, clock_at=null, winner_team_id=win, finished_at=now(),
        motm_player_id = nullif(p_arg->>'motm','')::uuid, result = jsonb_build_object('type', case when win is null then 'draw' else 'win' end)
       where id = p_match;
    elsif p_action = 'reopen' then
      if not public.sz_is_tadmin(m.tournament_id) then raise exception 'শুধু টুর্নামেন্ট অ্যাডমিন ম্যাচ পুনরায় খুলতে পারেন'; end if;
      update public.matches set status='paused', winner_team_id=null, finished_at=null, result='{}'::jsonb where id = p_match;
    else raise exception 'অজানা অ্যাকশন'; end if;
  else raise exception 'এটি ফুটবল ম্যাচ নয়'; end if;
  if p_action in ('start','halftime','second_half','extra_time','et_second','penalties','finish','abandon') then
    insert into public.match_events(id, match_id, type, minute, payload)
    values (gen_random_uuid(), p_match, 'period', cur/60, jsonb_build_object('action', p_action));
  end if;
  update public.matches set version = version + 1 where id = p_match;
  select * into m from public.matches where id = p_match;
  return m;
end $$;

-- ---------- cricket ----------
create or replace function public.sz_cricket_toss(p_match uuid, p_winner uuid, p_decision text) returns public.matches
language plpgsql security definer set search_path = public as $$
declare m public.matches;
begin
  perform public.sz__can_score(p_match);
  select * into m from public.matches where id = p_match;
  if p_winner not in (m.home_team_id, m.away_team_id) then raise exception 'ভুল টিম'; end if;
  if p_decision not in ('bat','bowl') then raise exception 'ব্যাট/বল নির্বাচন করুন'; end if;
  update public.matches set state = state || jsonb_build_object('toss_winner', p_winner, 'toss_decision', p_decision), version = version+1 where id = p_match;
  select * into m from public.matches where id = p_match; return m;
end $$;

create or replace function public.sz_cricket_start_innings(p_match uuid, p_batting uuid, p_super boolean default false) returns public.cricket_innings
language plpgsql security definer set search_path = public as $$
declare m public.matches; t public.tournaments; n int; bowl uuid; tgt int; i public.cricket_innings; ov int; mw int; prev public.cricket_innings;
begin
  perform public.sz__can_score(p_match);
  select * into m from public.matches where id = p_match;
  select * into t from public.tournaments where id = m.tournament_id;
  if t.sport <> 'cricket' then raise exception 'এটি ক্রিকেট ম্যাচ নয়'; end if;
  if m.status in ('finished','abandoned') then raise exception 'ম্যাচ শেষ'; end if;
  if p_batting not in (m.home_team_id, m.away_team_id) then raise exception 'ভুল টিম'; end if;
  bowl := case when p_batting = m.home_team_id then m.away_team_id else m.home_team_id end;
  if exists (select 1 from public.cricket_innings where match_id = p_match and status = 'live') then raise exception 'আগের ইনিংস এখনো চলছে'; end if;
  select coalesce(max(innings_no),0)+1 into n from public.cricket_innings where match_id = p_match;
  ov := case when p_super then 1 else coalesce((t.config->>'overs')::int, 10) end;
  mw := case when p_super then 2 else coalesce((t.config->>'max_wickets')::int, 10) end;
  select * into prev from public.cricket_innings where match_id = p_match and is_super_over = p_super order by innings_no desc limit 1;
  tgt := null;
  if prev.id is not null and prev.status = 'completed' and prev.batting_team_id = bowl then tgt := prev.runs + 1; end if;
  insert into public.cricket_innings(match_id, innings_no, batting_team_id, bowling_team_id, is_super_over, target, max_overs, max_wickets)
  values (p_match, n, p_batting, bowl, p_super, tgt, ov, mw) returning * into i;
  update public.matches set status='live', period = n, version = version+1, state = state || jsonb_build_object('super_over', p_super) where id = p_match;
  update public.tournaments set status='live' where id = m.tournament_id and status in ('draft','registration');
  if n = 1 then perform public.sz__notify('live','ম্যাচ শুরু', null, m.tournament_id, p_match); end if;
  return i;
end $$;

create or replace function public.sz__recount_innings(iid uuid) returns public.cricket_innings
language plpgsql security definer set search_path = public as $$
declare i public.cricket_innings; r int; w int; lb int; x jsonb; m public.matches; done boolean;
begin
  select * into i from public.cricket_innings where id = iid;
  select coalesce(sum(runs_bat + extra_runs),0), coalesce(count(*) filter (where wicket_type is not null and wicket_type <> 'retired'),0),
         coalesce(count(*) filter (where is_legal),0),
         jsonb_build_object('wd', coalesce(sum(extra_runs) filter (where extra_type='wd'),0), 'nb', coalesce(sum(extra_runs) filter (where extra_type='nb'),0),
                            'b', coalesce(sum(extra_runs) filter (where extra_type='b'),0), 'lb', coalesce(sum(extra_runs) filter (where extra_type='lb'),0))
    into r, w, lb, x from public.cricket_ball_events where innings_id = iid and not voided;
  done := w >= i.max_wickets or lb >= i.max_overs * 6 or (i.target is not null and r >= i.target);
  update public.cricket_innings set runs = r, wickets = w, legal_balls = lb, extras = x,
         status = case when done then 'completed' else 'live' end where id = iid returning * into i;
  select * into m from public.matches where id = i.match_id;
  update public.matches set
     home_score = coalesce((select sum(runs) from public.cricket_innings where match_id = i.match_id and batting_team_id = m.home_team_id and not is_super_over),0),
     away_score = coalesce((select sum(runs) from public.cricket_innings where match_id = i.match_id and batting_team_id = m.away_team_id and not is_super_over),0),
     version = version + 1,
     status = case when done and m.status = 'live' then 'innings_break' when not done and m.status = 'innings_break' then 'live' else m.status end
   where id = i.match_id;
  return i;
end $$;

create or replace function public.sz_cricket_ball(p_id uuid, p_innings uuid, p_striker uuid, p_non_striker uuid, p_bowler uuid,
  p_runs_bat int default 0, p_extra_type text default null, p_extra_runs int default 0,
  p_wicket_type text default null, p_out_player uuid default null, p_fielder uuid default null) returns public.cricket_innings
language plpgsql security definer set search_path = public as $$
declare i public.cricket_innings; legal boolean; ov int; bn int; xr int;
begin
  select * into i from public.cricket_innings where id = p_innings;
  if i.id is null then raise exception 'ইনিংস নেই'; end if;
  perform public.sz__can_score(i.match_id);
  if exists (select 1 from public.cricket_ball_events where id = p_id) then
    return public.sz__recount_innings(p_innings);   -- duplicate request (double tap / network retry)
  end if;
  if i.status <> 'live' then raise exception 'এই ইনিংস শেষ হয়ে গেছে'; end if;
  legal := coalesce(p_extra_type,'') not in ('wd','nb');
  xr := coalesce(p_extra_runs,0);
  if p_extra_type in ('wd','nb') and xr < 1 then xr := 1; end if;
  if p_extra_type in ('wd','b','lb') and coalesce(p_runs_bat,0) <> 0 then raise exception 'এই এক্সট্রায় ব্যাটের রান হয় না'; end if;
  ov := i.legal_balls / 6;
  bn := case when legal then (i.legal_balls % 6) + 1 else (i.legal_balls % 6) end;
  insert into public.cricket_ball_events(id, innings_id, match_id, over_no, ball_no, striker_id, non_striker_id, bowler_id,
     runs_bat, extra_type, extra_runs, is_legal, wicket_type, out_player_id, fielder_id)
  values (p_id, p_innings, i.match_id, ov, bn, p_striker, p_non_striker, p_bowler, coalesce(p_runs_bat,0), p_extra_type, xr, legal,
     p_wicket_type, coalesce(p_out_player, case when p_wicket_type is not null then p_striker end), p_fielder);
  i := public.sz__recount_innings(p_innings);
  if p_wicket_type is not null and p_wicket_type <> 'retired' then
    perform public.sz__notify('wicket','উইকেট!', null, (select tournament_id from public.matches where id = i.match_id), i.match_id);
  end if;
  return i;
end $$;

create or replace function public.sz_cricket_undo(p_innings uuid) returns public.cricket_innings
language plpgsql security definer set search_path = public as $$
declare i public.cricket_innings; b uuid;
begin
  select * into i from public.cricket_innings where id = p_innings;
  perform public.sz__can_score(i.match_id);
  select id into b from public.cricket_ball_events where innings_id = p_innings and not voided order by seq desc limit 1;
  if b is null then raise exception 'আর কোনো বল নেই'; end if;
  update public.cricket_ball_events set voided = true where id = b;
  return public.sz__recount_innings(p_innings);
end $$;

create or replace function public.sz_cricket_end_innings(p_innings uuid) returns public.cricket_innings
language plpgsql security definer set search_path = public as $$
declare i public.cricket_innings;
begin
  select * into i from public.cricket_innings where id = p_innings;
  perform public.sz__can_score(i.match_id);
  update public.cricket_innings set status = 'completed' where id = p_innings returning * into i;
  update public.matches set status = 'innings_break', version = version+1 where id = i.match_id and status = 'live';
  return i;
end $$;

create or replace function public.sz_cricket_finish(p_match uuid, p_motm uuid default null, p_no_result boolean default false) returns public.matches
language plpgsql security definer set search_path = public as $$
declare m public.matches; a public.cricket_innings; b public.cricket_innings; so boolean; win uuid; res jsonb; margin int; maxw int;
begin
  perform public.sz__can_score(p_match);
  select * into m from public.matches where id = p_match;
  if m.status = 'finished' then raise exception 'ম্যাচ শেষ'; end if;
  if p_no_result then
    update public.matches set status='no_result', clock_at=null, finished_at=now(), result=jsonb_build_object('type','no_result'), winner_team_id=null, version=version+1 where id=p_match;
    select * into m from public.matches where id = p_match; return m;
  end if;
  update public.cricket_innings set status='completed' where match_id = p_match and status='live';
  so := exists (select 1 from public.cricket_innings where match_id = p_match and is_super_over);
  select * into a from public.cricket_innings where match_id = p_match and is_super_over = so order by innings_no asc limit 1;
  select * into b from public.cricket_innings where match_id = p_match and is_super_over = so and innings_no > a.innings_no order by innings_no asc limit 1;
  if a.id is null or b.id is null then raise exception 'দুই ইনিংস সম্পূর্ণ হয়নি'; end if;
  if b.runs > a.runs then
    win := b.batting_team_id; maxw := b.max_wickets;
    res := jsonb_build_object('type','wickets','margin', maxw - b.wickets, 'balls_left', b.max_overs*6 - b.legal_balls);
  elsif a.runs > b.runs then
    win := a.batting_team_id; res := jsonb_build_object('type','runs','margin', a.runs - b.runs);
  else
    if m.stage in ('group','league') then win := null; res := jsonb_build_object('type','tie');
    else raise exception 'টাই — নক-আউটে সুপার ওভার করুন'; end if;
  end if;
  if so then res := res || jsonb_build_object('super_over', true); end if;
  update public.matches set status='finished', clock_at=null, finished_at=now(), winner_team_id=win, result=res,
     motm_player_id = p_motm, version=version+1 where id = p_match;
  select * into m from public.matches where id = p_match; return m;
end $$;

-- ---------- standings ----------
create or replace function public.sz_recompute_standings(p_tid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t public.tournaments; wpts int; dpts int; tpts int; nrpts int; qn int; ord text; k text; keys text[]; parts text[] := '{}'::text[]; q text;
begin
  select * into t from public.tournaments where id = p_tid;
  if t.id is null then return; end if;
  wpts := coalesce((t.config->>'win_pts')::int, case when t.sport='football' then 3 else 2 end);
  dpts := coalesce((t.config->>'draw_pts')::int, 1);
  tpts := coalesce((t.config->>'tie_pts')::int, 1);
  nrpts := coalesce((t.config->>'nr_pts')::int, 1);
  qn := coalesce((t.config->>'qualify_per_group')::int, 2);
  delete from public.tournament_standings where tournament_id = p_tid;
  insert into public.tournament_standings(tournament_id, group_id, team_id)
    select p_tid, group_id, team_id from public.tournament_teams where tournament_id = p_tid and group_id is not null
    union
    select p_tid, null, team_id from public.tournament_teams where tournament_id = p_tid and group_id is null and t.format = 'league';
  -- football
  if t.sport = 'football' then
    with r as (
      select m.home_team_id as team, m.home_score gf, m.away_score ga from public.matches m where m.tournament_id = p_tid and m.status='finished' and m.stage in ('group','league') and m.home_team_id is not null and m.away_team_id is not null
      union all
      select m.away_team_id, m.away_score, m.home_score from public.matches m where m.tournament_id = p_tid and m.status='finished' and m.stage in ('group','league') and m.home_team_id is not null and m.away_team_id is not null
    ), a as (
      select team, count(*) p, count(*) filter (where gf>ga) w, count(*) filter (where gf=ga) d, count(*) filter (where gf<ga) l, sum(gf) gf, sum(ga) ga from r group by team)
    update public.tournament_standings s set played=a.p, won=a.w, drawn=a.d, lost=a.l, gf=a.gf, ga=a.ga, gd=a.gf-a.ga, points=a.w*wpts + a.d*dpts
      from a where s.tournament_id = p_tid and s.team_id = a.team;
  else
    with inn as (
      select i.match_id, i.batting_team_id bt, i.bowling_team_id wt, i.runs,
             case when i.wickets >= i.max_wickets then i.max_overs*6 else i.legal_balls end as balls
        from public.cricket_innings i join public.matches m on m.id = i.match_id
       where m.tournament_id = p_tid and m.status = 'finished' and m.stage in ('group','league') and not i.is_super_over),
    nf as (select bt team, sum(runs) rf, sum(balls) bf from inn group by bt),
    na as (select wt team, sum(runs) ra, sum(balls) ba from inn group by wt),
    res as (
      select m.home_team_id team, m.winner_team_id w, m.result->>'type' ty from public.matches m where m.tournament_id=p_tid and m.status in ('finished','no_result') and m.stage in ('group','league')
      union all
      select m.away_team_id, m.winner_team_id, m.result->>'type' from public.matches m where m.tournament_id=p_tid and m.status in ('finished','no_result') and m.stage in ('group','league')),
    agg as (select team, count(*) p, count(*) filter (where w = team) won, count(*) filter (where ty = 'tie') tied,
                  count(*) filter (where ty = 'no_result') nr, count(*) filter (where ty in ('runs','wickets') and w is distinct from team) lost from res where team is not null group by team)
    update public.tournament_standings s set played = agg.p, won = agg.won, lost = agg.lost, tied = agg.tied, no_result = agg.nr,
        points = agg.won*wpts + agg.tied*tpts + agg.nr*nrpts,
        runs_for = coalesce(nf.rf,0), balls_for = coalesce(nf.bf,0), runs_against = coalesce(na.ra,0), balls_against = coalesce(na.ba,0),
        nrr = round((case when coalesce(nf.bf,0) > 0 then nf.rf::numeric*6/nf.bf else 0 end) - (case when coalesce(na.ba,0) > 0 then na.ra::numeric*6/na.ba else 0 end), 3)
      from agg left join nf on nf.team = agg.team left join na on na.team = agg.team
     where s.tournament_id = p_tid and s.team_id = agg.team;
  end if;
  -- ranking with admin-configurable tie-breakers (whitelisted)
  keys := coalesce(array(select jsonb_array_elements_text(t.config->'tiebreak')), case when t.sport='football' then array['gd','gf','won'] else array['won','nrr'] end);
  foreach k in array keys loop
    if k in ('gd','gf','won','nrr','lost','drawn') then
      parts := parts || (case when k = 'lost' then 's.lost asc' else 's.'||k||' desc' end);
    end if;
  end loop;
  ord := array_to_string(array['s.points desc'] || parts || array['s.team_id'], ', ');
  q := 'update public.tournament_standings x set rank = z.rn from (select s.team_id, row_number() over (partition by s.group_id order by '||ord||') rn from public.tournament_standings s where s.tournament_id = $1) z where x.tournament_id = $1 and x.team_id = z.team_id';
  execute q using p_tid;
  update public.tournament_standings s set qualified = (s.rank <= qn)
   where s.tournament_id = p_tid and s.group_id is not null
     and not exists (select 1 from public.matches m where m.tournament_id = p_tid and m.group_id = s.group_id and m.stage = 'group' and m.status not in ('finished','abandoned','no_result'));
end $$;

-- ---------- after a match finishes: standings, knockout advancement, champion ----------
create or replace function public.sz__after_match() returns trigger
language plpgsql security definer set search_path = public as $$
declare loser uuid; t public.tournaments;
begin
  if new.status in ('finished','no_result','abandoned') and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    if new.stage in ('group','league') then perform public.sz_recompute_standings(new.tournament_id);
    elsif new.status = 'finished' and new.winner_team_id is not null then
      loser := case when new.winner_team_id = new.home_team_id then new.away_team_id else new.home_team_id end;
      if new.next_match_id is not null then
        if new.next_slot = 'home' then update public.matches set home_team_id = new.winner_team_id where id = new.next_match_id;
        else update public.matches set away_team_id = new.winner_team_id where id = new.next_match_id; end if;
      end if;
      if loser is not null and new.stage <> 'final' then
        update public.tournament_teams set status = 'eliminated' where tournament_id = new.tournament_id and team_id = loser;
      end if;
      if new.stage = 'final' then
        update public.tournaments set champion_team_id = new.winner_team_id, runner_up_team_id = loser where id = new.tournament_id;
        update public.tournament_teams set status = 'champion' where tournament_id = new.tournament_id and team_id = new.winner_team_id;
        update public.tournament_teams set status = 'runner_up' where tournament_id = new.tournament_id and team_id = loser;
        perform public.sz__notify('champion','চ্যাম্পিয়ন ঘোষণা', null, new.tournament_id, new.id);
      end if;
    end if;
    if new.status = 'finished' then perform public.sz__notify('finish','ম্যাচ শেষ', null, new.tournament_id, new.id); end if;
  end if;
  return new;
end $$;
drop trigger if exists sz_after_match on public.matches;
create trigger sz_after_match after insert or update of status on public.matches
  for each row execute function public.sz__after_match();

-- semi-final losers stay "active" until the third-place/final structure ends; simplified: SF losers eliminated when the final is played
create or replace function public.sz__sf_losers() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.stage = 'final' and new.status = 'finished' then
    update public.tournament_teams tt set status = 'eliminated'
     where tt.tournament_id = new.tournament_id and tt.status = 'active';
  end if;
  return new;
end $$;
drop trigger if exists sz_sf_losers on public.matches;
create trigger sz_sf_losers after update of status on public.matches for each row execute function public.sz__sf_losers();

-- ---------- finalize + cleanup ----------
create or replace function public.sz_finalize_tournament(p_tid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t public.tournaments; f public.matches; unver int;
begin
  if not public.sz_is_main() then raise exception 'শুধু প্রধান স্পোর্টস অ্যাডমিন ফাইনালাইজ করতে পারেন'; end if;
  select * into t from public.tournaments where id = p_tid;
  if t.status = 'finished' or t.status = 'archived' then raise exception 'আগেই ফাইনালাইজ করা হয়েছে'; end if;
  if t.format = 'league' then
    perform public.sz_recompute_standings(p_tid);
    select team_id into f.winner_team_id from public.tournament_standings where tournament_id = p_tid order by rank limit 1;
    update public.tournaments set champion_team_id = f.winner_team_id,
       runner_up_team_id = (select team_id from public.tournament_standings where tournament_id = p_tid and rank = 2 limit 1) where id = p_tid;
    select * into t from public.tournaments where id = p_tid;
  else
    select * into f from public.matches where tournament_id = p_tid and stage = 'final' limit 1;
    if f.id is null or f.status <> 'finished' then raise exception 'ফাইনাল ম্যাচ এখনো শেষ হয়নি'; end if;
  end if;
  insert into public.tournament_history(tournament_id, name, sport, year, champion_team_id, runner_up_team_id, final_score, final_table, qualified, results)
  values (p_tid, t.name, t.sport, extract(year from coalesce(t.end_date, t.start_date, now()))::int, t.champion_team_id, t.runner_up_team_id,
    case when f.id is not null then f.home_score || '-' || f.away_score end,
    coalesce((select jsonb_agg(to_jsonb(s) order by s.group_id, s.rank) from public.tournament_standings s where s.tournament_id = p_tid), '[]'::jsonb),
    coalesce((select jsonb_agg(team_id) from public.tournament_standings where tournament_id = p_tid and qualified), '[]'::jsonb),
    coalesce((select jsonb_agg(jsonb_build_object('stage', m.stage, 'home', m.home_team_id, 'away', m.away_team_id, 'hs', m.home_score, 'as', m.away_score, 'winner', m.winner_team_id, 'result', m.result) order by m.scheduled_at) from public.matches m where m.tournament_id = p_tid and m.status = 'finished'), '[]'::jsonb))
  on conflict (tournament_id) do update set champion_team_id = excluded.champion_team_id, runner_up_team_id = excluded.runner_up_team_id,
     final_score = excluded.final_score, final_table = excluded.final_table, qualified = excluded.qualified, results = excluded.results, finalized_at = now();
  update public.tournaments set status = 'finished' where id = p_tid;
  perform public.sz_log('finalize', p_tid::text, '{}'::jsonb);
end $$;

create or replace function public.sz_cleanup_preview(p_tid uuid, p_kind text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare scope uuid[]; unver int; ev int; bl int; ln int; total int;
begin
  if not public.sz_is_main() then raise exception 'অনুমতি নেই'; end if;
  select array_agg(id) into scope from public.matches where tournament_id = p_tid and (p_kind = 'final' or stage in ('group','league')) and status = 'finished';
  scope := coalesce(scope, '{}');
  select count(*) into total from unnest(scope);
  select count(*) into unver from unnest(scope) s where not exists (select 1 from public.match_reports r where r.match_id = s and r.verified);
  select count(*) into ev from public.match_events where match_id = any(scope);
  select count(*) into bl from public.cricket_ball_events where match_id = any(scope);
  select count(*) into ln from public.match_lineups where match_id = any(scope);
  return jsonb_build_object('matches', total, 'unverified_reports', unver, 'events', ev, 'balls', bl, 'lineups', ln);
end $$;

create or replace function public.sz_cleanup(p_tid uuid, p_kind text, p_confirm text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pv jsonb; scope uuid[]; t public.tournaments; gs_open int;
begin
  if not public.sz_is_main() then raise exception 'অনুমতি নেই'; end if;
  if p_confirm <> 'DELETE' then raise exception 'নিশ্চিত করতে DELETE লিখুন'; end if;
  select * into t from public.tournaments where id = p_tid;
  if p_kind = 'final' and t.status not in ('finished','archived') then raise exception 'আগে টুর্নামেন্ট ফাইনালাইজ করুন'; end if;
  if p_kind = 'group' then
    select count(*) into gs_open from public.matches where tournament_id = p_tid and stage = 'group' and status not in ('finished','abandoned','no_result');
    if gs_open > 0 then raise exception 'গ্রুপ পর্ব এখনো শেষ হয়নি'; end if;
  end if;
  pv := public.sz_cleanup_preview(p_tid, p_kind);
  if (pv->>'unverified_reports')::int > 0 then raise exception '% টি ম্যাচের PDF রিপোর্ট যাচাই হয়নি — আগে রিপোর্ট তৈরি ও যাচাই করুন', pv->>'unverified_reports'; end if;
  select array_agg(id) into scope from public.matches where tournament_id = p_tid and (p_kind = 'final' or stage in ('group','league')) and status = 'finished';
  scope := coalesce(scope,'{}');
  delete from public.cricket_ball_events where match_id = any(scope);
  delete from public.match_events where match_id = any(scope);
  delete from public.match_lineups where match_id = any(scope);
  delete from public.match_team_setup where match_id = any(scope);
  update public.tournaments set cleaned_group = cleaned_group or p_kind = 'group', cleaned_final = cleaned_final or p_kind = 'final' where id = p_tid;
  perform public.sz_log('cleanup', p_tid::text, pv || jsonb_build_object('kind', p_kind));
  return pv;
end $$;

grant execute on function public.sz_my_roles(), public.sz_find_user(text), public.sz_user_names(uuid[]), public.sz_log(text,text,jsonb),
  public.sz_claim_scoring(uuid), public.sz_football_event(uuid,uuid,text,uuid,uuid,uuid,jsonb), public.sz_void_event(uuid,boolean),
  public.sz_match_action(uuid,text,jsonb), public.sz_cricket_toss(uuid,uuid,text), public.sz_cricket_start_innings(uuid,uuid,boolean),
  public.sz_cricket_ball(uuid,uuid,uuid,uuid,uuid,int,text,int,text,uuid,uuid), public.sz_cricket_undo(uuid), public.sz_cricket_end_innings(uuid),
  public.sz_cricket_finish(uuid,uuid,boolean), public.sz_recompute_standings(uuid), public.sz_finalize_tournament(uuid),
  public.sz_cleanup_preview(uuid,text), public.sz_cleanup(uuid,text,text) to authenticated;
grant execute on function public.sz_is_site_admin(), public.sz_is_main(), public.sz_is_tadmin(uuid), public.sz_is_setup(uuid), public.sz_is_scorer(uuid), public.sz_any_role() to anon, authenticated;

-- ---------- storage (logos, photos, report PDFs) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sports', 'sports', true, 3145728, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set public = true, file_size_limit = 3145728, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists sports_file_ins on storage.objects;
create policy sports_file_ins on storage.objects for insert to authenticated with check (bucket_id = 'sports' and public.sz_any_role());
drop policy if exists sports_file_upd on storage.objects;
create policy sports_file_upd on storage.objects for update to authenticated using (bucket_id = 'sports' and public.sz_any_role());
drop policy if exists sports_file_del on storage.objects;
create policy sports_file_del on storage.objects for delete to authenticated using (bucket_id = 'sports' and public.sz_is_main());

-- ---------- realtime ----------
do $$ declare t text; begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['matches','match_events','cricket_innings','cricket_ball_events','tournament_standings','sports_notifications','sports_settings']
    loop
      begin execute format('alter publication supabase_realtime add table public.%I', t);
      exception when duplicate_object then null; when others then null; end;
    end loop;
  end if;
end $$;

notify pgrst, 'reload schema';
