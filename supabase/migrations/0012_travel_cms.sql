-- Campus Travel CMS: site config with drafts/versions, embassy accounts, permission matrix, passport booklets (re-runnable)

-- ===== site configuration (database-driven content & design) =====
create table if not exists public.tr_cfg (
  key text primary key,
  published jsonb not null default '{}'::jsonb,
  version int not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create table if not exists public.tr_cfg_draft (
  key text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create table if not exists public.tr_cfg_versions (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  version int not null,
  data jsonb not null,
  note text,
  created_by uuid,
  created_at timestamptz not null default now(),
  unique (key, version)
);
alter table public.tr_cfg enable row level security; alter table public.tr_cfg_draft enable row level security; alter table public.tr_cfg_versions enable row level security;
drop policy if exists tr_cfg_r on public.tr_cfg; create policy tr_cfg_r on public.tr_cfg for select using (true);
drop policy if exists tr_cfgd_r on public.tr_cfg_draft; create policy tr_cfgd_r on public.tr_cfg_draft for select using (public.tr_is_main());
drop policy if exists tr_cfgv_r on public.tr_cfg_versions; create policy tr_cfgv_r on public.tr_cfg_versions for select using (public.tr_is_main());

create or replace function public.tr_cfg_save(p_key text, p_data jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.tr_is_main() then raise exception 'শুধু Super Admin পারবেন'; end if;
  insert into public.tr_cfg_draft(key, data, updated_by) values (p_key, p_data, auth.uid())
  on conflict (key) do update set data = excluded.data, updated_at = now(), updated_by = auth.uid();
end $$;
create or replace function public.tr_cfg_publish(p_key text, p_note text default null) returns int
language plpgsql security definer set search_path = public as $$
declare d jsonb; v int;
begin
  if not public.tr_is_main() then raise exception 'শুধু Super Admin পারবেন'; end if;
  select data into d from public.tr_cfg_draft where key = p_key;
  if d is null then raise exception 'কোনো ড্রাফট নেই'; end if;
  select coalesce(max(version), 0) + 1 into v from public.tr_cfg_versions where key = p_key;
  insert into public.tr_cfg_versions(key, version, data, note, created_by) values (p_key, v, d, p_note, auth.uid());
  insert into public.tr_cfg(key, published, version, updated_by) values (p_key, d, v, auth.uid())
  on conflict (key) do update set published = excluded.published, version = v, updated_at = now(), updated_by = auth.uid();
  perform public.tr_log('cfg_publish', p_key, jsonb_build_object('version', v, 'note', p_note));
  return v;
end $$;
create or replace function public.tr_cfg_restore(p_key text, p_version int) returns void
language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  if not public.tr_is_main() then raise exception 'শুধু Super Admin পারবেন'; end if;
  select data into d from public.tr_cfg_versions where key = p_key and version = p_version;
  if d is null then raise exception 'ভার্সন পাওয়া যায়নি'; end if;
  insert into public.tr_cfg_draft(key, data, updated_by) values (p_key, d, auth.uid())
  on conflict (key) do update set data = excluded.data, updated_at = now(), updated_by = auth.uid();
  perform public.tr_log('cfg_restore', p_key, jsonb_build_object('version', p_version));
end $$;
create or replace function public.tr_cfg_discard(p_key text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.tr_is_main() then raise exception 'শুধু Super Admin পারবেন'; end if;
  delete from public.tr_cfg_draft where key = p_key;
end $$;

-- ===== configurable permission matrix =====
create table if not exists public.tr_role_perms (
  role text not null, perm text not null, allowed boolean not null default true,
  primary key (role, perm)
);
alter table public.tr_role_perms enable row level security;
drop policy if exists tr_rp_r on public.tr_role_perms; create policy tr_rp_r on public.tr_role_perms for select using (true);
insert into public.tr_role_perms(role, perm, allowed) values
 ('finance','pay.verify',true),('finance','ledger.view',true),
 ('coordinator','seat.manage',true),('coordinator','ticket.confirm',true),('coordinator','scan.run',true),
 ('organizer','tour.manage',true)
on conflict do nothing;
create or replace function public.tr_role_allows(r text, p text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select allowed from public.tr_role_perms where role = r and perm = p), false);
$$;
create or replace function public.tr_set_perm(p_role text, p_perm text, p_allowed boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.tr_is_main() then raise exception 'শুধু Super Admin পারবেন'; end if;
  insert into public.tr_role_perms(role, perm, allowed) values (p_role, p_perm, p_allowed)
  on conflict (role, perm) do update set allowed = excluded.allowed;
  perform public.tr_log('perm_change', p_role || ':' || p_perm, jsonb_build_object('allowed', p_allowed));
end $$;
create or replace function public.tr_can_fin(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tr_can_tour(tid) or (public.tr_has_role(tid, 'finance') and public.tr_role_allows('finance', 'pay.verify'));
$$;
create or replace function public.tr_can_coord(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tr_can_tour(tid) or (public.tr_has_role(tid, 'coordinator') and public.tr_role_allows('coordinator', 'seat.manage'));
$$;

-- ===== embassy accounts: application -> approval; suspension =====
alter table public.tr_embassies add column if not exists status text not null default 'active' check (status in ('active','suspended')),
  add column if not exists theme jsonb not null default '{}'::jsonb;
create table if not exists public.tr_embassy_apps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  department_id uuid not null references public.tr_departments(id),
  embassy_name text, rep_name text not null, rep_title text, phone text, note text,
  officials jsonb not null default '[]'::jsonb,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  review_note text, reviewed_by uuid, created_at timestamptz not null default now(), reviewed_at timestamptz
);
alter table public.tr_embassy_apps enable row level security;
drop policy if exists tr_ea_r on public.tr_embassy_apps; drop policy if exists tr_ea_i on public.tr_embassy_apps;
create policy tr_ea_r on public.tr_embassy_apps for select using (user_id = auth.uid() or public.tr_is_main());
create policy tr_ea_i on public.tr_embassy_apps for insert with check (user_id = auth.uid() and status = 'pending');
create or replace function public.tr_is_eadmin(eid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tr_is_main() or exists (select 1 from public.tr_embassy_admins a join public.tr_embassies e on e.id = a.embassy_id
    where a.embassy_id = eid and a.user_id = auth.uid() and e.status = 'active');
$$;
create or replace function public.tr_review_embassy_app(p_id uuid, p_action text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare a public.tr_embassy_apps; e public.tr_embassies;
begin
  if not public.tr_is_main() then raise exception 'শুধু Super Admin পারবেন'; end if;
  select * into a from public.tr_embassy_apps where id = p_id for update;
  if not found then raise exception 'আবেদন পাওয়া যায়নি'; end if;
  select * into e from public.tr_embassies where department_id = a.department_id;
  if p_action = 'approve' then
    update public.tr_embassy_apps set status = 'approved', review_note = p_note, reviewed_by = auth.uid(), reviewed_at = now() where id = p_id;
    insert into public.tr_embassy_admins(embassy_id, user_id) values (e.id, a.user_id) on conflict do nothing;
    update public.tr_embassies set status = 'active', name = coalesce(nullif(a.embassy_name, ''), name),
      officials = case when jsonb_array_length(a.officials) > 0 then a.officials else officials end where id = e.id;
    perform public.tr_notify(a.user_id, 'embassy', 'Embassy account approved', e.name, '#/embassy-admin/' || e.id);
  elsif p_action = 'reject' then
    update public.tr_embassy_apps set status = 'rejected', review_note = p_note, reviewed_by = auth.uid(), reviewed_at = now() where id = p_id;
    perform public.tr_notify(a.user_id, 'embassy', 'Embassy application rejected', coalesce(p_note, ''), '#/embassy-apply');
  else raise exception 'ভুল action'; end if;
  perform public.tr_log('embassy_app_' || p_action, p_id::text, jsonb_build_object('dept', a.department_id));
end $$;
create or replace function public.tr_set_embassy_status(p_emb uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.tr_is_main() then raise exception 'শুধু Super Admin পারবেন'; end if;
  if p_status not in ('active','suspended') then raise exception 'ভুল status'; end if;
  update public.tr_embassies set status = p_status where id = p_emb;
  perform public.tr_log('embassy_' || p_status, p_emb::text, '{}'::jsonb);
end $$;
create or replace function public.tr_my_roles() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'main', public.tr_is_main(),
    'embassies', coalesce((select jsonb_agg(a.embassy_id) from public.tr_embassy_admins a join public.tr_embassies e on e.id = a.embassy_id where a.user_id = auth.uid() and e.status = 'active'), '[]'::jsonb),
    'scanner', coalesce((select jsonb_agg(tour_id) from public.tr_scanners where user_id = auth.uid() and active), '[]'::jsonb),
    'tours', coalesce((select jsonb_agg(jsonb_build_object('tour', tour_id, 'role', role)) from public.tr_tour_roles where user_id = auth.uid()), '[]'::jsonb));
$$;

-- ===== passport: contact fields, booklets (10 pages, 5 tours each), renewal =====
alter table public.tr_passports add column if not exists emergency_name text, add column if not exists emergency_phone text, add column if not exists address text, add column if not exists blood text, add column if not exists booklets int not null default 1;
create table if not exists public.tr_renewals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  booklet_no int not null, note text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  review_note text, reviewed_by uuid, created_at timestamptz not null default now(), reviewed_at timestamptz
);
alter table public.tr_renewals enable row level security;
drop policy if exists tr_rn_r on public.tr_renewals; create policy tr_rn_r on public.tr_renewals for select using (user_id = auth.uid() or public.tr_is_main());
create or replace function public.tr_passport_used(uid uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(distinct tour_id)::int from public.tr_applications where user_id = uid and status in ('submitted','under_review','approved','waitlisted');
$$;
create or replace function public.tr_request_renewal(p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare pp public.tr_passports;
begin
  select * into pp from public.tr_passports where user_id = auth.uid() and status = 'approved';
  if not found then raise exception 'অনুমোদিত পাসপোর্ট নেই'; end if;
  if public.tr_passport_used(auth.uid()) < pp.booklets * 5 then raise exception 'বর্তমান বুকলেটে এখনও পাতা খালি আছে'; end if;
  if exists (select 1 from public.tr_renewals where user_id = auth.uid() and status = 'pending') then raise exception 'আগের আবেদন রিভিউতে আছে'; end if;
  insert into public.tr_renewals(user_id, booklet_no, note) values (auth.uid(), pp.booklets + 1, p_note);
end $$;
create or replace function public.tr_review_renewal(p_id uuid, p_approve boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r public.tr_renewals;
begin
  if not public.tr_is_main() then raise exception 'শুধু Super Admin পারবেন'; end if;
  select * into r from public.tr_renewals where id = p_id and status = 'pending' for update;
  if not found then raise exception 'আবেদন পাওয়া যায়নি'; end if;
  update public.tr_renewals set status = case when p_approve then 'approved' else 'rejected' end, review_note = p_note, reviewed_by = auth.uid(), reviewed_at = now() where id = p_id;
  if p_approve then update public.tr_passports set booklets = greatest(booklets, r.booklet_no) where user_id = r.user_id; end if;
  perform public.tr_notify(r.user_id, 'passport', case when p_approve then 'New passport booklet issued' else 'Renewal rejected' end, coalesce(p_note, ''), '#/passport');
  perform public.tr_log('renewal_' || case when p_approve then 'approve' else 'reject' end, p_id::text, '{}'::jsonb);
end $$;
do $$ declare s text; begin
  select pg_get_functiondef('public.tr_apply(uuid)'::regprocedure) into s;
  if s not like '%tr_passport_used%' then
    s := replace(s, E'  select * into ap from public.tr_applications where tour_id = p_tour and user_id = auth.uid();',
      E'  select * into ap from public.tr_applications where tour_id = p_tour and user_id = auth.uid();\n  if not (found and ap.status in (''submitted'',''under_review'',''approved'',''waitlisted'')) and public.tr_passport_used(auth.uid()) >= pp.booklets * 5 then raise exception ''পাসপোর্টের পাতা পূর্ণ — নতুন বুকলেটের জন্য আবেদন (Renew) করুন''; end if;');
    execute s;
  end if;
end $$;

grant execute on function public.tr_cfg_save(text, jsonb), public.tr_cfg_publish(text, text), public.tr_cfg_restore(text, int), public.tr_cfg_discard(text), public.tr_set_perm(text, text, boolean), public.tr_review_embassy_app(uuid, text, text), public.tr_set_embassy_status(uuid, text), public.tr_request_renewal(text), public.tr_review_renewal(uuid, boolean, text), public.tr_passport_used(uuid) to authenticated;
grant select on public.tr_cfg, public.tr_role_perms to anon, authenticated;
grant select, insert on public.tr_embassy_apps to authenticated; grant select on public.tr_renewals, public.tr_cfg_draft, public.tr_cfg_versions to authenticated;
do $$ declare t text; begin
  foreach t in array array['tr_cfg','tr_embassy_apps','tr_renewals'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t); exception when others then null; end;
  end loop;
end $$;

-- ===== broadcast notifications (Super Admin) =====
create or replace function public.tr_broadcast(p_title text, p_body text default null, p_audience text default 'holders', p_link text default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; r record;
begin
  if not public.tr_is_main() then raise exception 'শুধু Super Admin পারবেন'; end if;
  if coalesce(trim(p_title), '') = '' then raise exception 'শিরোনাম দিন'; end if;
  for r in
    select distinct u from (
      select user_id as u from public.tr_passports where status = 'approved' and p_audience in ('holders', 'all')
      union all select user_id from public.tr_embassy_admins where p_audience in ('embassies', 'all')
    ) x loop
    perform public.tr_notify(r.u, 'broadcast', p_title, p_body, p_link); n := n + 1;
  end loop;
  perform public.tr_log('broadcast', p_audience, jsonb_build_object('title', p_title, 'sent', n));
  return n;
end $$;
grant execute on function public.tr_broadcast(text, text, text, text) to authenticated;
