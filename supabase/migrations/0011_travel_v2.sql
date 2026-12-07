-- Campus Travel v2: destination details, favourites, reviews, memories, leaderboard, tour roles (re-runnable)


create table if not exists public.tr_tour_roles (
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('organizer','finance','coordinator')),
  created_at timestamptz not null default now(),
  primary key (tour_id, user_id, role)
);
alter table public.tr_tour_roles enable row level security;
create or replace function public.tr_has_role(tid uuid, r text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tr_tour_roles where tour_id = tid and user_id = auth.uid() and role = r);
$$;
create or replace function public.tr_can_tour(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tr_tours t where t.id = tid and public.tr_is_eadmin(t.embassy_id)) or public.tr_has_role(tid, 'organizer');
$$;
create or replace function public.tr_can_fin(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tr_can_tour(tid) or public.tr_has_role(tid, 'finance');
$$;
create or replace function public.tr_can_coord(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tr_can_tour(tid) or public.tr_has_role(tid, 'coordinator');
$$;
create or replace function public.tr_set_tour_role(p_tour uuid, p_email text, p_role text, p_on boolean default true) returns void
language plpgsql security definer set search_path = public, auth as $$
declare u uuid; t public.tr_tours;
begin
  select * into t from public.tr_tours where id = p_tour;
  if not found or not public.tr_is_eadmin(t.embassy_id) then raise exception 'শুধু বিভাগীয় অ্যাডমিন রোল দিতে পারেন'; end if;
  if p_role not in ('organizer','finance','coordinator') then raise exception 'ভুল রোল'; end if;
  select id into u from auth.users where lower(email) = lower(trim(p_email));
  if u is null then raise exception 'এই ইমেইলে কোনো একাউন্ট নেই'; end if;
  if p_on then insert into public.tr_tour_roles(tour_id, user_id, role) values (p_tour, u, p_role) on conflict do nothing;
    perform public.tr_notify(u, 'role', 'New role: ' || p_role, t.title, '#/manage/' || p_tour);
  else delete from public.tr_tour_roles where tour_id = p_tour and user_id = u and role = p_role; end if;
  perform public.tr_log('tour_role', p_tour::text, jsonb_build_object('user', u, 'role', p_role, 'on', p_on));
end $$;
create or replace function public.tr_tour_team(p_tour uuid) returns jsonb
language sql stable security definer set search_path = public, auth as $$
  select case when public.tr_can_tour(p_tour) then coalesce((select jsonb_agg(jsonb_build_object('user_id', r.user_id, 'role', r.role, 'email', u.email, 'name', (select full_name from public.tr_passports p where p.user_id = r.user_id))) from public.tr_tour_roles r join auth.users u on u.id = r.user_id where r.tour_id = p_tour), '[]'::jsonb) else '[]'::jsonb end;
$$;
drop policy if exists tr_role_r on public.tr_tour_roles;
create policy tr_role_r on public.tr_tour_roles for select using (user_id = auth.uid() or public.tr_can_tour(tour_id));
create or replace function public.tr_my_roles() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'main', public.tr_is_main(),
    'embassies', coalesce((select jsonb_agg(embassy_id) from public.tr_embassy_admins where user_id = auth.uid()), '[]'::jsonb),
    'scanner', coalesce((select jsonb_agg(tour_id) from public.tr_scanners where user_id = auth.uid() and active), '[]'::jsonb),
    'tours', coalesce((select jsonb_agg(jsonb_build_object('tour', tour_id, 'role', role)) from public.tr_tour_roles where user_id = auth.uid()), '[]'::jsonb));
$$;
create or replace function public.tr_admin_sees_user(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tr_is_main() or exists (
    select 1 from public.tr_applications a join public.tr_tours t on t.id = a.tour_id
     where a.user_id = uid and (public.tr_is_eadmin(t.embassy_id) or exists (select 1 from public.tr_tour_roles r where r.tour_id = a.tour_id and r.user_id = auth.uid())))
  or exists (select 1 from public.tr_scanners s where s.user_id = auth.uid() and s.active and exists (
     select 1 from public.tr_participants p where p.tour_id = s.tour_id and p.user_id = uid));
$$;

create or replace function public.tr_review_payment(p_pay uuid, p_status text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare pay public.tr_payments; t public.tr_tours;
begin
  select * into pay from public.tr_payments where id = p_pay for update;
  if not found then raise exception 'পেমেন্ট পাওয়া যায়নি'; end if;
  if not public.tr_can_fin(pay.tour_id) then raise exception 'অনুমতি নেই'; end if;
  if p_status not in ('verifying','verified','rejected','refund_requested','refunded') then raise exception 'ভুল স্ট্যাটাস'; end if;
  select * into t from public.tr_tours where id = pay.tour_id;
  update public.tr_payments set status = p_status, note = nullif(trim(p_note), ''), verified_by = auth.uid(), verified_at = now() where id = p_pay;
  if p_status = 'verified' and pay.status <> 'verified' then
    insert into public.tr_finances(tour_id, kind, category, amount, note, created_by) values (pay.tour_id, 'income', 'Tour Payments', pay.amount, 'Payment ' || pay.trx_id, auth.uid());
  elsif p_status = 'refunded' and pay.status <> 'refunded' then
    insert into public.tr_finances(tour_id, kind, category, amount, note, created_by) values (pay.tour_id, 'expense', 'Refund', pay.amount, 'Refund ' || pay.trx_id, auth.uid());
  end if;
  perform public.tr_notify(pay.user_id, 'payment_' || p_status, case p_status when 'verified' then 'Payment Verified' when 'rejected' then 'Payment Rejected' else 'Payment ' || initcap(replace(p_status, '_', ' ')) end, t.title || coalesce(' — ' || nullif(trim(p_note), ''), ''), '#/tour/' || t.id);
  perform public.tr_log('payment_' || p_status, p_pay::text, jsonb_build_object('tour', pay.tour_id));
end $$;


create or replace function public.tr_assign_seat(p_tour uuid, p_user uuid, p_bus uuid, p_seat text, p_exception boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.tr_bus_seats; tk public.tr_tickets;
begin
  if not public.tr_can_coord(p_tour) then raise exception 'অনুমতি নেই'; end if;
  if not exists (select 1 from public.tr_participants where tour_id = p_tour and user_id = p_user and status = 'active') then raise exception 'অফিসিয়াল সক্রিয় অংশগ্রহণকারী নন'; end if;
  if not p_exception and not exists (select 1 from public.tr_payments where tour_id = p_tour and user_id = p_user and status = 'verified') then
    raise exception 'ভেরিফায়েড পেমেন্ট ছাড়া সিট দেওয়া যায় না'; end if;
  select * into s from public.tr_bus_seats where bus_id = p_bus and seat_no = p_seat and tour_id = p_tour for update;
  if not found then raise exception 'সিট পাওয়া যায়নি'; end if;
  if s.status = 'unavailable' then raise exception 'এই সিট ব্যবহারযোগ্য নয়'; end if;
  if s.user_id is not null and s.user_id <> p_user then raise exception 'সিটটি আগেই অন্য কাউকে দেওয়া হয়েছে'; end if;
  update public.tr_bus_seats set status = 'available', user_id = null where tour_id = p_tour and user_id = p_user and id <> s.id;
  select * into tk from public.tr_tickets where tour_id = p_tour and user_id = p_user and status = 'confirmed';
  update public.tr_bus_seats set user_id = p_user, status = case when tk.id is not null then 'confirmed' else 'reserved' end where id = s.id;
  if tk.id is not null then update public.tr_tickets set bus_id = p_bus, seat_id = s.id where id = tk.id; end if;
  perform public.tr_notify(p_user, 'seat', 'Bus Seat Assigned', 'Seat ' || p_seat, '#/tour/' || p_tour);
  perform public.tr_log('seat_assign', p_tour::text, jsonb_build_object('user', p_user, 'bus', p_bus, 'seat', p_seat, 'exception', p_exception));
  return jsonb_build_object('seat', p_seat);
end $$;


create or replace function public.tr_confirm_ticket(p_tour uuid, p_user uuid, p_exception_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.tr_bus_seats; tk public.tr_tickets; t public.tr_tours;
begin
  if not public.tr_can_coord(p_tour) then raise exception 'অনুমতি নেই'; end if;
  select * into t from public.tr_tours where id = p_tour;
  if not exists (select 1 from public.tr_participants where tour_id = p_tour and user_id = p_user and status = 'active') then raise exception 'অফিসিয়াল সক্রিয় অংশগ্রহণকারী নন'; end if;
  if nullif(trim(p_exception_note), '') is null and not exists (select 1 from public.tr_payments where tour_id = p_tour and user_id = p_user and status = 'verified') then
    raise exception 'ভেরিফায়েড পেমেন্ট ছাড়া টিকেট কনফার্ম করা যায় না'; end if;
  select * into s from public.tr_bus_seats where tour_id = p_tour and user_id = p_user for update;
  if not found then raise exception 'আগে বাস ও সিট বরাদ্দ করুন'; end if;
  select * into tk from public.tr_tickets where tour_id = p_tour and user_id = p_user;
  if found then
    update public.tr_tickets set status = 'confirmed', bus_id = s.bus_id, seat_id = s.id, confirmed_by = auth.uid(), confirmed_at = now() where id = tk.id;
  else
    insert into public.tr_tickets(tour_id, user_id, bus_id, seat_id, ticket_no, qr_token, exception_note, confirmed_by)
    values (p_tour, p_user, s.bus_id, s.id, 'RCT-' || extract(year from now())::int || '-' || lpad(nextval('public.tr_ticket_seq')::text, 6, '0'), public.tr_token(), nullif(trim(p_exception_note), ''), auth.uid());
  end if;
  update public.tr_bus_seats set status = 'confirmed' where id = s.id;
  perform public.tr_notify(p_user, 'ticket', 'Ticket Confirmed', t.title || ' — seat ' || s.seat_no, '#/tour/' || p_tour);
  perform public.tr_log('ticket_confirm', p_tour::text, jsonb_build_object('user', p_user, 'seat', s.seat_no));
  return jsonb_build_object('seat', s.seat_no);
end $$;


create or replace function public.tr_set_seat(p_bus uuid, p_seat text, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare s public.tr_bus_seats;
begin
  select * into s from public.tr_bus_seats where bus_id = p_bus and seat_no = p_seat for update;
  if not found then raise exception 'সিট পাওয়া যায়নি'; end if;
  if not public.tr_can_coord(s.tour_id) then raise exception 'অনুমতি নেই'; end if;
  if p_action = 'reserve' then
    if s.status <> 'available' then raise exception 'সিটটি ফাঁকা নয়'; end if;
    update public.tr_bus_seats set status = 'reserved' where id = s.id;
  elsif p_action = 'block' then
    if s.status in ('confirmed') or s.user_id is not null then raise exception 'এই সিটে যাত্রী আছে'; end if;
    update public.tr_bus_seats set status = 'unavailable' where id = s.id;
  elsif p_action = 'release' then
    if s.status = 'confirmed' then raise exception 'কনফার্ম সিট ছাড়া যাবে না — অংশগ্রহণকারীর সিট বদলান'; end if;
    update public.tr_bus_seats set status = 'available', user_id = null where id = s.id;
  else raise exception 'ভুল অ্যাকশন'; end if;
end $$;


create or replace function public.tr_scan(p_token text, p_stage uuid, p_client_at timestamptz default null, p_offline boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st public.tr_stages; sc public.tr_scanners; uid uuid; pp public.tr_passports; t public.tr_tours; outcome text; why text;
begin
  select * into st from public.tr_stages where id = p_stage;
  if not found or st.kind <> 'checkpoint' or not st.enabled then raise exception 'চেকপয়েন্ট পাওয়া যায়নি'; end if;
  select * into sc from public.tr_scanners where tour_id = st.tour_id and user_id = auth.uid() and active;
  if not found and not public.tr_can_coord(st.tour_id) then raise exception 'আপনি এই ট্যুরের স্ক্যানার নন'; end if;
  if found and sc.stage_id is not null and sc.stage_id <> p_stage then raise exception 'এই চেকপয়েন্ট আপনাকে দেওয়া হয়নি'; end if;
  if found then update public.tr_scanners set last_seen = now() where id = sc.id; end if;
  select * into t from public.tr_tours where id = st.tour_id;
  select user_id into uid from public.tr_visas where qr_token = p_token and tour_id = st.tour_id;
  if uid is null then select user_id into uid from public.tr_tickets where qr_token = p_token and tour_id = st.tour_id; end if;
  if uid is null then
    insert into public.tr_attendance(tour_id, stage_id, scanner_id, scanner_user, status, reason, offline, client_at) values (st.tour_id, p_stage, sc.id, auth.uid(), 'failed', 'Invalid QR for this tour', p_offline, p_client_at);
    return jsonb_build_object('result', 'failed', 'reason', 'Invalid QR for this tour');
  end if;
  select * into pp from public.tr_passports where user_id = uid;
  if not exists (select 1 from public.tr_participants where tour_id = st.tour_id and user_id = uid and status = 'active') then why := 'Not an active official participant';
  elsif not exists (select 1 from public.tr_tickets where tour_id = st.tour_id and user_id = uid and status = 'confirmed') then why := 'Ticket not confirmed';
  end if;
  if why is not null then
    insert into public.tr_attendance(tour_id, stage_id, user_id, scanner_id, scanner_user, status, reason, offline, client_at) values (st.tour_id, p_stage, uid, sc.id, auth.uid(), 'failed', why, p_offline, p_client_at);
    return jsonb_build_object('result', 'failed', 'reason', why, 'name', pp.full_name, 'passport', pp.passport_no);
  end if;
  begin
    insert into public.tr_attendance(tour_id, stage_id, user_id, scanner_id, scanner_user, status, offline, client_at) values (st.tour_id, p_stage, uid, sc.id, auth.uid(), 'ok', p_offline, p_client_at);
    outcome := 'ok';
  exception when unique_violation then
    insert into public.tr_attendance(tour_id, stage_id, user_id, scanner_id, scanner_user, status, reason, offline, client_at) values (st.tour_id, p_stage, uid, sc.id, auth.uid(), 'duplicate', 'Already checked in', p_offline, p_client_at);
    outcome := 'duplicate';
  end;
  if outcome = 'ok' then
    perform public.tr_notify(uid, 'checkpoint', st.name || ' completed', t.title, '#/tour/' || t.id);
  end if;
  return jsonb_build_object('result', outcome, 'name', pp.full_name, 'passport', pp.passport_no, 'tour', t.title, 'checkpoint', st.name,
    'scanner', coalesce(sc.label, 'Organizer'), 'time', now());
end $$;


create or replace function public.tr_mark_stage(p_stage uuid, p_user uuid, p_done boolean) returns void
language plpgsql security definer set search_path = public as $$
declare st public.tr_stages;
begin
  select * into st from public.tr_stages where id = p_stage;
  if not found or not public.tr_can_coord(st.tour_id) then raise exception 'অনুমতি নেই'; end if;
  if st.kind <> 'manual' then raise exception 'শুধু কাস্টম স্টেজ হাতে মার্ক করা যায়'; end if;
  if p_done then insert into public.tr_stage_progress(tour_id, stage_id, user_id) values (st.tour_id, p_stage, p_user) on conflict do nothing;
  else delete from public.tr_stage_progress where stage_id = p_stage and user_id = p_user; end if;
end $$;


drop policy if exists tr_pay_r on public.tr_payments;
create policy tr_pay_r on public.tr_payments for select using (user_id = auth.uid() or public.tr_can_fin(tour_id));

drop policy if exists tr_fin_r on public.tr_finances;
create policy tr_fin_r on public.tr_finances for select using (public.tr_can_fin(tour_id));

drop policy if exists tr_fin_w on public.tr_finances;
create policy tr_fin_w on public.tr_finances for all using (public.tr_can_fin(tour_id)) with check (public.tr_can_fin(tour_id));

drop policy if exists tr_seat_r on public.tr_bus_seats;
create policy tr_seat_r on public.tr_bus_seats for select using (public.tr_can_coord(tour_id) or user_id = auth.uid());

drop policy if exists tr_tick_r on public.tr_tickets;
create policy tr_tick_r on public.tr_tickets for select using (user_id = auth.uid() or public.tr_can_coord(tour_id));

drop policy if exists tr_att_r on public.tr_attendance;
create policy tr_att_r on public.tr_attendance for select using (user_id = auth.uid() or public.tr_can_coord(tour_id) or scanner_user = auth.uid());

drop policy if exists tr_sp_r on public.tr_stage_progress;
create policy tr_sp_r on public.tr_stage_progress for select using (user_id = auth.uid() or public.tr_can_coord(tour_id));

drop policy if exists tr_part_r on public.tr_participants;
create policy tr_part_r on public.tr_participants for select using (user_id = auth.uid() or public.tr_can_coord(tour_id) or public.tr_is_scanner(tour_id));

drop policy if exists tr_bus_r on public.tr_buses;
create policy tr_bus_r on public.tr_buses for select using (public.tr_can_coord(tour_id) or exists (select 1 from public.tr_participants p where p.tour_id = tr_buses.tour_id and p.user_id = auth.uid()));


-- destination details
alter table public.tr_destinations add column if not exists budget_min int, add column if not exists budget_max int, add column if not exists season text,
  add column if not exists activities text[] not null default '{}', add column if not exists gallery jsonb not null default '[]'::jsonb,
  add column if not exists lat numeric, add column if not exists lng numeric, add column if not exists groups text[] not null default '{}', add column if not exists how_to text;
update public.tr_destinations d set budget_min = v.a, budget_max = v.b, season = v.s, activities = string_to_array(v.act, '|'), lat = v.la, lng = v.ln, groups = string_to_array(v.g, '|') from (values
 ('Cox''s Bazar',3500,7000,'Nov – Mar','Beach walk|Sunset watching|Parasailing|Seafood dinner',21.45,91.98,'Beaches|Nature'),
 ('Sajek Valley',4000,7500,'Oct – Feb','Cloud chasing|Camping|Tribal village visit|Sunrise hike',23.38,92.29,'Hills|Adventure|Nature'),
 ('Sylhet',3500,6500,'Oct – Mar','Tea garden walk|Ratargul boat ride|Waterfall visit|Shrine visit',24.90,91.87,'Nature'),
 ('Sundarbans',5000,9000,'Nov – Feb','Boat safari|Wildlife spotting|Mangrove trail|Kotka beach',22.00,89.50,'Nature|Adventure'),
 ('Rangamati',3500,6500,'Oct – Mar','Kaptai Lake cruise|Hanging bridge|Tribal museum|Shuvolong falls',22.65,92.17,'Nature|Hills'),
 ('Bandarban',4000,8000,'Oct – Mar','Nilgiri sunrise|Trekking|Nafakhum falls|Sangu river boat',22.20,92.22,'Hills|Adventure'),
 ('Kuakata',3000,6000,'Nov – Mar','Sunrise and sunset|Beach walk|Rakhine village|Fatrar Char',21.82,90.12,'Beaches'),
 ('Saint Martin',5500,9500,'Nov – Feb','Coral beach|Snorkeling|Night bonfire|Chera Dwip',20.63,92.32,'Beaches|Adventure'),
 ('Jaflong',2500,5000,'Oct – Mar','Stone collecting|Khasi village|Dawki view|Boat ride',25.17,92.02,'Nature'),
 ('Tanguar Haor',3500,6500,'Jul – Oct','Boat cruise|Bird watching|Haor village stay|Sunset on water',25.15,91.05,'Nature|Adventure'),
 ('Paharpur',2000,4000,'Oct – Mar','Monastery tour|Site museum|Photography',25.03,88.97,'Heritage'),
 ('Sonargaon',1500,3000,'Oct – Mar','Folk museum|Panam City walk|Photography',23.65,90.60,'Heritage'),
 ('Mahasthangarh',2000,4000,'Oct – Mar','Ruins tour|Museum|Govinda Bhita visit',24.96,89.35,'Heritage'),
 ('Bichanakandi',2500,5000,'Oct – Mar','Clear water bathing|Stone beach|Boat ride|Photography',25.14,92.04,'Nature')
) as v(n,a,b,s,act,la,ln,g) where d.name = v.n and d.budget_min is null;
update public.tr_destinations set groups = array[category] where cardinality(groups) = 0;


-- tour details
alter table public.tr_tours add column if not exists itinerary jsonb not null default '[]'::jsonb, add column if not exists package jsonb not null default '{}'::jsonb,
  add column if not exists guidelines text, add column if not exists organizer_note text;

create table if not exists public.tr_favorites (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  destination_id uuid not null references public.tr_destinations(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, destination_id)
);
alter table public.tr_favorites enable row level security;
drop policy if exists tr_fav_all on public.tr_favorites;
create policy tr_fav_all on public.tr_favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create table if not exists public.tr_reviews (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  embassy_id uuid references public.tr_embassies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  rating int not null check (rating between 1 and 5),
  body text check (char_length(body) <= 600),
  created_at timestamptz not null default now(),
  unique (tour_id, user_id)
);
alter table public.tr_reviews enable row level security;
drop policy if exists tr_rev_r on public.tr_reviews; drop policy if exists tr_rev_i on public.tr_reviews; drop policy if exists tr_rev_d on public.tr_reviews;
create policy tr_rev_r on public.tr_reviews for select using (true);
create policy tr_rev_i on public.tr_reviews for insert with check (user_id = auth.uid() and exists (select 1 from public.tr_history h where h.tour_id = tr_reviews.tour_id and h.user_id = auth.uid()));
create policy tr_rev_d on public.tr_reviews for delete using (user_id = auth.uid() or public.tr_is_main());
create or replace function public.tr_rev_fill() returns trigger language plpgsql security definer set search_path = public as $$
begin select embassy_id into new.embassy_id from public.tr_tours where id = new.tour_id; return new; end $$;
drop trigger if exists tr_rev_fill on public.tr_reviews;
create trigger tr_rev_fill before insert on public.tr_reviews for each row execute function public.tr_rev_fill();

create table if not exists public.tr_memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  tour_id uuid references public.tr_tours(id) on delete set null,
  embassy_id uuid references public.tr_embassies(id) on delete set null,
  destination_id uuid references public.tr_destinations(id) on delete set null,
  kind text not null default 'photo' check (kind in ('photo','video','story')),
  url text, title text check (char_length(title) <= 120), body text check (char_length(body) <= 2000),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
alter table public.tr_memories enable row level security;
create or replace function public.tr_can_moderate(tid uuid) returns boolean language sql stable security definer set search_path = public as $$
  select public.tr_is_main() or (tid is not null and public.tr_can_tour(tid));
$$;
create or replace function public.tr_mem_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare t public.tr_tours;
begin
  if tg_op = 'INSERT' then
    if new.tour_id is not null then select * into t from public.tr_tours where id = new.tour_id; new.embassy_id := t.embassy_id; new.destination_id := coalesce(new.destination_id, t.destination_id); end if;
    if not public.tr_can_moderate(new.tour_id) then new.status := 'pending'; end if;
  elsif tg_op = 'UPDATE' and not public.tr_can_moderate(old.tour_id) then
    new.status := old.status; new.user_id := old.user_id; new.tour_id := old.tour_id;
    if old.status = 'approved' then new.status := 'pending'; end if;
  end if;
  return new;
end $$;
drop trigger if exists tr_mem_guard on public.tr_memories;
create trigger tr_mem_guard before insert or update on public.tr_memories for each row execute function public.tr_mem_guard();
drop policy if exists tr_mem_r on public.tr_memories; drop policy if exists tr_mem_i on public.tr_memories; drop policy if exists tr_mem_u on public.tr_memories; drop policy if exists tr_mem_d on public.tr_memories;
create policy tr_mem_r on public.tr_memories for select using (status = 'approved' or user_id = auth.uid() or public.tr_can_moderate(tour_id));
create policy tr_mem_i on public.tr_memories for insert with check (user_id = auth.uid() and exists (select 1 from public.tr_passports p where p.user_id = auth.uid() and p.status = 'approved'));
create policy tr_mem_u on public.tr_memories for update using (user_id = auth.uid() or public.tr_can_moderate(tour_id)) with check (user_id = auth.uid() or public.tr_can_moderate(tour_id));
create policy tr_mem_d on public.tr_memories for delete using (user_id = auth.uid() or public.tr_can_moderate(tour_id));

-- gamification
create or replace function public.tr_leaderboard() returns jsonb
language sql stable security definer set search_path = public as $$
  with pts as (
    select p.user_id, p.full_name, p.department_id, d.name as dept, p.photo_url,
      (select count(*) from public.tr_history h where h.user_id = p.user_id) as tours,
      (select count(distinct h.destination_id) from public.tr_history h where h.user_id = p.user_id) as places,
      (select count(*) from public.tr_achievements a where a.user_id = p.user_id) as badges
    from public.tr_passports p left join public.tr_departments d on d.id = p.department_id where p.status = 'approved'),
  sc as (select *, tours * 100 + places * 25 + badges * 50 as points from pts)
  select jsonb_build_object(
    'travelers', coalesce((select jsonb_agg(to_jsonb(x)) from (select user_id, full_name, dept, photo_url, tours, places, badges, points from sc where points > 0 order by points desc, full_name limit 20) x), '[]'::jsonb),
    'depts', coalesce((select jsonb_agg(to_jsonb(y)) from (select coalesce(dept, '—') as dept, sum(points) as points, sum(tours) as tours, count(*) filter (where points > 0) as travelers from sc group by dept having sum(points) > 0 order by sum(points) desc limit 20) y), '[]'::jsonb));
$$;
grant execute on function public.tr_leaderboard(), public.tr_tour_team(uuid) to anon, authenticated;
do $$ declare t text; begin
  foreach t in array array['tr_memories','tr_reviews','tr_tour_roles','tr_favorites'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t); exception when others then null; end;
  end loop;
end $$;
grant select, insert, update, delete on public.tr_tour_roles, public.tr_favorites, public.tr_reviews, public.tr_memories to authenticated;
grant select on public.tr_reviews, public.tr_memories to anon;

-- public traveler lists (names only; published tours)
create or replace function public.tr_tour_travelers(p_tour uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.tr_tour_pub(p_tour) then coalesce((select jsonb_agg(jsonb_build_object('name', pp.full_name, 'dept', d.name, 'photo', pp.photo_url) order by pp.full_name)
    from public.tr_participants pa join public.tr_passports pp on pp.user_id = pa.user_id left join public.tr_departments d on d.id = pp.department_id
    where pa.tour_id = p_tour and pa.status = 'active'), '[]'::jsonb) else '[]'::jsonb end;
$$;
create or replace function public.tr_embassy_travelers(p_emb uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_agg(x) from (select pp.full_name as name, pp.photo_url as photo, count(*) as tours
    from public.tr_history h join public.tr_tours t on t.id = h.tour_id join public.tr_passports pp on pp.user_id = h.user_id
    where t.embassy_id = p_emb group by pp.user_id, pp.full_name, pp.photo_url order by count(*) desc, pp.full_name limit 24) x), '[]'::jsonb);
$$;
grant execute on function public.tr_tour_travelers(uuid), public.tr_embassy_travelers(uuid) to anon, authenticated;
