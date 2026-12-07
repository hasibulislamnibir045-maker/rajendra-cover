-- =====================================================================
-- 0010  Rajendra Campus Travel  (passport, embassies, tours, visas,
--        payments, cohort freeze, bus/seat/ticket, QR scan, finance, stamps)
-- Run AFTER 0001..0009 (needs public.is_admin() and public.profiles).
-- Safe to re-run. All tables are prefixed tr_ and do not touch old data.
-- Fictional, entertainment-themed documents: NOT official government papers.
-- =====================================================================

-- ---------- roles ----------
create table if not exists public.tr_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  added_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create or replace function public.tr_is_main() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.is_admin(), false) or exists (select 1 from public.tr_admins a where a.user_id = auth.uid());
$$;

create table if not exists public.tr_departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(name) between 2 and 80),
  slug text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.tr_embassies (
  id uuid primary key default gen_random_uuid(),
  department_id uuid not null unique references public.tr_departments(id) on delete cascade,
  name text not null,
  description text,
  logo_url text,
  officials jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
create table if not exists public.tr_embassy_admins (
  embassy_id uuid not null references public.tr_embassies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text,
  created_at timestamptz not null default now(),
  primary key (embassy_id, user_id)
);

create or replace function public.tr_is_eadmin(eid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tr_is_main() or exists (select 1 from public.tr_embassy_admins a where a.embassy_id = eid and a.user_id = auth.uid());
$$;
create or replace function public.tr_any_eadmin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.tr_is_main() or exists (select 1 from public.tr_embassy_admins a where a.user_id = auth.uid());
$$;

-- ---------- passports ----------
create sequence if not exists public.tr_passport_seq;
create sequence if not exists public.tr_visa_seq;
create sequence if not exists public.tr_ticket_seq;
create sequence if not exists public.tr_cert_seq;
create table if not exists public.tr_passports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 100),
  photo_url text,
  department_id uuid references public.tr_departments(id),
  session text,
  roll text,
  mobile text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
  passport_no text unique,
  qr_token text unique,
  issued_at timestamptz,
  reviewed_by uuid,
  reject_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create or replace function public.tr_pp_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and not public.tr_is_main() and coalesce(current_setting('tr.rpc', true), '') <> 'on' then
    if old.status in ('approved','suspended') then raise exception 'অনুমোদিত পাসপোর্ট এডিট করা যায় না'; end if;
    new.passport_no := old.passport_no; new.qr_token := old.qr_token; new.issued_at := old.issued_at;
    new.reviewed_by := old.reviewed_by; new.status := 'pending'; new.reject_reason := null;
  end if;
  if tg_op = 'INSERT' and not public.tr_is_main() then
    new.status := 'pending'; new.passport_no := null; new.qr_token := null; new.issued_at := null; new.user_id := auth.uid();
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists tr_pp_guard on public.tr_passports;
create trigger tr_pp_guard before insert or update on public.tr_passports for each row execute function public.tr_pp_guard();

-- ---------- destinations ----------
create table if not exists public.tr_destinations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  district text,
  division text,
  description text,
  cover_url text,
  category text default 'Nature',
  icon text default '📍',
  stamp jsonb not null default '{"mode":"preset","color":"#1F5D50","shape":"round"}'::jsonb,
  approved boolean not null default false,
  submitted boolean not null default false,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create unique index if not exists tr_dest_name_ux on public.tr_destinations (lower(name)) where approved;

-- ---------- tours ----------
create table if not exists public.tr_tours (
  id uuid primary key default gen_random_uuid(),
  embassy_id uuid not null references public.tr_embassies(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 120),
  description text,
  category text default 'Educational',
  cover_url text,
  destination_id uuid references public.tr_destinations(id),
  stamp jsonb,
  dep_date date, ret_date date,
  report_time time, dep_location text, return_time time,
  reg_open timestamptz, reg_close timestamptz,
  fee numeric(10,2) not null default 0 check (fee >= 0),
  max_apps int check (max_apps is null or max_apps > 0),
  eligible_depts uuid[] not null default '{}',
  eligible_sessions text[] not null default '{}',
  rules text,
  payment jsonb not null default '{"methods":[],"instructions":"","deadline":null,"mode":"manual"}'::jsonb,
  transport jsonb not null default '{"buses":1,"seat_mode":"organizer","reporting":""}'::jsonb,
  status text not null default 'draft' check (status in ('draft','published','completed','cancelled')),
  reg_closed_at timestamptz,
  baseline_mode text check (baseline_mode in ('visa','payment')),
  cohort_original int,
  completed_at timestamptz,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tr_tours_emb_ix on public.tr_tours(embassy_id);

create or replace function public.tr_can_tour(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tr_tours t where t.id = tid and public.tr_is_eadmin(t.embassy_id));
$$;
create or replace function public.tr_tour_pub(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tr_tours t where t.id = tid and t.status <> 'draft');
$$;

create or replace function public.tr_tour_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' and coalesce(current_setting('tr.rpc', true), '') <> 'on' and not public.tr_is_main() then
    new.reg_closed_at := old.reg_closed_at; new.baseline_mode := old.baseline_mode; new.cohort_original := old.cohort_original;
    new.completed_at := old.completed_at;
    if new.status is distinct from old.status and (new.status = 'completed' or old.status = 'completed') then new.status := old.status; end if;
  end if;
  if tg_op = 'INSERT' and coalesce(current_setting('tr.rpc', true), '') <> 'on' then
    new.reg_closed_at := null; new.baseline_mode := null; new.cohort_original := null; new.completed_at := null;
    if new.status in ('completed') then new.status := 'draft'; end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists tr_tour_guard on public.tr_tours;
create trigger tr_tour_guard before insert or update on public.tr_tours for each row execute function public.tr_tour_guard();

-- ---------- journey stages ----------
create table if not exists public.tr_stages (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  skey text not null,
  name text not null,
  description text,
  icon text default '📍',
  image_url text,
  position int not null default 0,
  kind text not null check (kind in ('core_app','core_visa','core_pay','core_ticket','checkpoint','manual','final')),
  enabled boolean not null default true,
  visible boolean not null default true,
  qr boolean not null default false,
  created_at timestamptz not null default now(),
  unique (tour_id, skey)
);
create or replace function public.tr_seed_stages() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.tr_stages (tour_id, skey, name, description, icon, position, kind, qr) values
   (new.id,'application','EMBASSY APPLICATION','Apply to the department embassy for this tour.','📝',1,'core_app',false),
   (new.id,'visa','VISA APPROVAL','The embassy reviews your application and issues a tour visa.','🛂',2,'core_visa',false),
   (new.id,'payment','PAYMENT VERIFICATION','Submit your payment; the organizer verifies it.','💳',3,'core_pay',false),
   (new.id,'ticket','BUS TICKET CONFIRMATION','Bus and seat assigned, ticket confirmed.','🎫',4,'core_ticket',false),
   (new.id,'immigration','IMMIGRATION / PASSPORT CHECK','QR identity check before departure.','🛃',5,'checkpoint',true),
   (new.id,'departure','DEPARTURE CHECK-IN','Boarding the bus.','🚌',6,'checkpoint',true),
   (new.id,'arrival','DESTINATION ARRIVAL','Reached the destination.','📍',7,'checkpoint',true),
   (new.id,'hotel_in','HOTEL CHECK-IN','Check in to the hotel.','🏨',8,'checkpoint',true),
   (new.id,'hotel_out','HOTEL CHECK-OUT','Check out of the hotel.','🧳',9,'checkpoint',true),
   (new.id,'return','RETURN JOURNEY','Boarding the return bus.','🔁',10,'checkpoint',true),
   (new.id,'final','FINAL ARRIVAL','Back at campus.','🏫',11,'checkpoint',true),
   (new.id,'completed','JOURNEY COMPLETED','Tour completed, stamp and certificate issued.','🏁',12,'final',false)
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists tr_seed_stages on public.tr_tours;
create trigger tr_seed_stages after insert on public.tr_tours for each row execute function public.tr_seed_stages();

create or replace function public.tr_stage_guard() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if old.kind like 'core_%' or old.kind = 'final' then raise exception 'কোর স্টেজ মোছা যায় না'; end if;
    return old;
  end if;
  if old.kind like 'core_%' then new.enabled := true; new.kind := old.kind; new.skey := old.skey; end if;
  return new;
end $$;
drop trigger if exists tr_stage_guard on public.tr_stages;
create trigger tr_stage_guard before update or delete on public.tr_stages for each row execute function public.tr_stage_guard();

-- ---------- applications / visas / participants ----------
create table if not exists public.tr_applications (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  passport_id uuid references public.tr_passports(id),
  status text not null default 'submitted' check (status in ('submitted','under_review','approved','rejected','waitlisted','withdrawn')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tour_id, user_id)
);
create index if not exists tr_app_tour_ix on public.tr_applications(tour_id, status);
create table if not exists public.tr_visas (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null unique references public.tr_applications(id) on delete cascade,
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  visa_no text not null unique,
  qr_token text not null unique,
  valid_from date, valid_to date,
  issued_at timestamptz not null default now(),
  unique (tour_id, user_id)
);
create table if not exists public.tr_participants (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  application_id uuid references public.tr_applications(id),
  status text not null default 'active' check (status in ('active','withdrawn','cancelled')),
  source text not null default 'cohort' check (source in ('cohort','manual')),
  added_by uuid, added_at timestamptz not null default now(),
  reason text, ended_by uuid, ended_at timestamptz,
  unique (tour_id, user_id)
);
create index if not exists tr_part_tour_ix on public.tr_participants(tour_id, status);
create table if not exists public.tr_cohort_snapshots (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  kind text not null check (kind in ('freeze','addition','withdrawal')),
  baseline_mode text,
  size int not null,
  user_ids jsonb not null default '[]'::jsonb,
  note text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);

-- ---------- payments ----------
create table if not exists public.tr_payments (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.tr_applications(id) on delete cascade,
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  method text not null,
  trx_id text not null check (char_length(trx_id) >= 4),
  amount numeric(10,2) not null check (amount > 0),
  paid_on date,
  screenshot_url text,
  status text not null default 'verifying' check (status in ('pending','verifying','verified','rejected','refund_requested','refunded')),
  note text,
  verified_by uuid, verified_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists tr_pay_trx_ux on public.tr_payments (tour_id, lower(trx_id)) where status not in ('rejected','refunded');
create index if not exists tr_pay_tour_ix on public.tr_payments(tour_id, status);

-- ---------- buses / seats / tickets ----------
create table if not exists public.tr_buses (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  name text not null,
  bus_no text,
  capacity int not null check (capacity between 4 and 80),
  position int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists public.tr_bus_seats (
  id uuid primary key default gen_random_uuid(),
  bus_id uuid not null references public.tr_buses(id) on delete cascade,
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  seat_no text not null,
  status text not null default 'available' check (status in ('available','reserved','confirmed','unavailable')),
  user_id uuid references auth.users(id) on delete set null,
  unique (bus_id, seat_no)
);
create unique index if not exists tr_seat_user_ux on public.tr_bus_seats(tour_id, user_id) where user_id is not null;
create table if not exists public.tr_tickets (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  bus_id uuid references public.tr_buses(id),
  seat_id uuid references public.tr_bus_seats(id),
  ticket_no text not null unique,
  qr_token text not null unique,
  status text not null default 'confirmed' check (status in ('confirmed','cancelled')),
  exception_note text,
  confirmed_by uuid, confirmed_at timestamptz not null default now(),
  unique (tour_id, user_id)
);

-- ---------- scanners / attendance / manual progress ----------
create table if not exists public.tr_scanners (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null default 'Scanner',
  stage_id uuid references public.tr_stages(id) on delete set null,
  active boolean not null default true,
  device text, last_seen timestamptz,
  created_at timestamptz not null default now(),
  unique (tour_id, user_id)
);
create table if not exists public.tr_attendance (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  stage_id uuid not null references public.tr_stages(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  scanner_id uuid references public.tr_scanners(id) on delete set null,
  scanner_user uuid,
  status text not null check (status in ('ok','duplicate','failed','pending_offline')),
  reason text,
  offline boolean not null default false,
  client_at timestamptz,
  scanned_at timestamptz not null default now()
);
create unique index if not exists tr_att_once_ux on public.tr_attendance (stage_id, user_id) where status = 'ok';
create index if not exists tr_att_tour_ix on public.tr_attendance(tour_id, stage_id, status);
create table if not exists public.tr_stage_progress (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  stage_id uuid not null references public.tr_stages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  marked_by uuid default auth.uid(),
  at timestamptz not null default now(),
  unique (stage_id, user_id)
);

-- ---------- hotels / finance / content ----------
create table if not exists public.tr_hotels (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  name text not null, address text, checkin_at timestamptz, checkout_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.tr_rooms (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.tr_hotels(id) on delete cascade,
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  room_no text not null, room_type text, group_name text,
  created_at timestamptz not null default now()
);
create table if not exists public.tr_room_members (
  room_id uuid not null references public.tr_rooms(id) on delete cascade,
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (room_id, user_id),
  unique (tour_id, user_id)
);
create table if not exists public.tr_finances (
  id uuid primary key default gen_random_uuid(),
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  kind text not null check (kind in ('income','expense')),
  category text not null,
  amount numeric(12,2) not null check (amount >= 0),
  note text, receipt_url text, txn_date date default current_date,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.tr_announcements (
  id uuid primary key default gen_random_uuid(),
  embassy_id uuid references public.tr_embassies(id) on delete cascade,
  tour_id uuid references public.tr_tours(id) on delete cascade,
  title text not null, body text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.tr_gallery (
  id uuid primary key default gen_random_uuid(),
  embassy_id uuid references public.tr_embassies(id) on delete cascade,
  tour_id uuid references public.tr_tours(id) on delete cascade,
  url text not null, caption text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table if not exists public.tr_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tour_id uuid not null references public.tr_tours(id) on delete cascade,
  destination_id uuid references public.tr_destinations(id),
  visited_on date,
  stamp jsonb,
  cert_no text unique,
  qr_token text unique,
  created_at timestamptz not null default now(),
  unique (user_id, tour_id)
);
create table if not exists public.tr_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null, title text not null,
  earned_at timestamptz not null default now(),
  unique (user_id, code)
);
create table if not exists public.tr_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null, title text not null, body text, link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists tr_notif_ix on public.tr_notifications(user_id, is_read, created_at desc);
create table if not exists public.tr_activity (
  id uuid primary key default gen_random_uuid(),
  user_id uuid default auth.uid(),
  action text not null, target text, details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------- small helpers ----------
create or replace function public.tr_log(p_action text, p_target text default null, p_details jsonb default '{}'::jsonb) returns void
language sql security definer set search_path = public as $$
  insert into public.tr_activity(user_id, action, target, details) values (auth.uid(), p_action, p_target, coalesce(p_details,'{}'::jsonb));
$$;
create or replace function public.tr_notify(p_user uuid, p_type text, p_title text, p_body text default null, p_link text default null) returns void
language sql security definer set search_path = public as $$
  insert into public.tr_notifications(user_id, type, title, body, link) values (p_user, p_type, p_title, p_body, p_link);
$$;
create or replace function public.tr_token() returns text language sql volatile as $$
  select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
$$;
create or replace function public.tr_admin_sees_user(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tr_is_main() or exists (
    select 1 from public.tr_applications a join public.tr_tours t on t.id = a.tour_id
     where a.user_id = uid and public.tr_is_eadmin(t.embassy_id))
  or exists (select 1 from public.tr_scanners s where s.user_id = auth.uid() and s.active and exists (
     select 1 from public.tr_participants p where p.tour_id = s.tour_id and p.user_id = uid));
$$;
create or replace function public.tr_is_scanner(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tr_scanners s where s.tour_id = tid and s.user_id = auth.uid() and s.active);
$$;
create or replace function public.tr_my_roles() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'main', public.tr_is_main(),
    'embassies', coalesce((select jsonb_agg(embassy_id) from public.tr_embassy_admins where user_id = auth.uid()), '[]'::jsonb),
    'scanner', coalesce((select jsonb_agg(tour_id) from public.tr_scanners where user_id = auth.uid() and active), '[]'::jsonb));
$$;
create or replace function public.tr_find_user(p_email text) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare r record;
begin
  if not public.tr_any_eadmin() then raise exception 'অনুমতি নেই'; end if;
  select u.id, u.email, coalesce(p.full_name, split_part(u.email,'@',1)) as name into r
    from auth.users u left join public.profiles p on p.id = u.id where lower(u.email) = lower(trim(p_email)) limit 1;
  if r.id is null then return null; end if;
  return jsonb_build_object('id', r.id, 'email', r.email, 'name', r.name);
end $$;

-- ---------- passport review ----------
create or replace function public.tr_review_passport(p_id uuid, p_approve boolean, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pp public.tr_passports; no text;
begin
  if not public.tr_is_main() then raise exception 'শুধু মেইন এডমিন'; end if;
  select * into pp from public.tr_passports where id = p_id for update;
  if not found then raise exception 'পাসপোর্ট পাওয়া যায়নি'; end if;
  perform set_config('tr.rpc', 'on', true);
  if p_approve then
    if pp.passport_no is null then no := 'RC-' || extract(year from now())::int || '-' || lpad(nextval('public.tr_passport_seq')::text, 6, '0'); else no := pp.passport_no; end if;
    update public.tr_passports set status = 'approved', passport_no = no, qr_token = coalesce(qr_token, public.tr_token()),
           issued_at = coalesce(issued_at, now()), reviewed_by = auth.uid(), reject_reason = null where id = p_id;
    perform public.tr_notify(pp.user_id, 'passport_approved', 'Passport Approved', 'Your Campus Passport ' || no || ' is ready.', '#/passport');
  else
    update public.tr_passports set status = 'rejected', reviewed_by = auth.uid(), reject_reason = nullif(trim(p_reason), '') where id = p_id;
    perform public.tr_notify(pp.user_id, 'passport_rejected', 'Passport Application Rejected', coalesce(nullif(trim(p_reason), ''), 'Please correct your details and apply again.'), '#/passport');
  end if;
  perform public.tr_log(case when p_approve then 'passport_approve' else 'passport_reject' end, p_id::text, jsonb_build_object('reason', p_reason));
  return jsonb_build_object('ok', true);
end $$;

-- ---------- apply / review application ----------
create or replace function public.tr_apply(p_tour uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.tr_tours; pp public.tr_passports; ap public.tr_applications; n int; had boolean;
begin
  if auth.uid() is null then raise exception 'লগইন করুন'; end if;
  select * into t from public.tr_tours where id = p_tour for update;
  if not found or t.status <> 'published' then raise exception 'ট্যুরটি এখন খোলা নেই'; end if;
  if t.reg_closed_at is not null then raise exception 'রেজিস্ট্রেশন বন্ধ হয়ে গেছে'; end if;
  if t.reg_open is not null and now() < t.reg_open then raise exception 'রেজিস্ট্রেশন এখনও শুরু হয়নি'; end if;
  if t.reg_close is not null and now() > t.reg_close then raise exception 'রেজিস্ট্রেশনের সময় শেষ'; end if;
  select * into pp from public.tr_passports where user_id = auth.uid();
  if not found or pp.status <> 'approved' then raise exception 'আগে ক্যাম্পাস পাসপোর্ট অনুমোদন করিয়ে নিন'; end if;
  if cardinality(t.eligible_depts) > 0 and not (pp.department_id = any (t.eligible_depts)) then raise exception 'আপনার ডিপার্টমেন্ট এই ট্যুরের জন্য যোগ্য নয়'; end if;
  if cardinality(t.eligible_sessions) > 0 and not (pp.session = any (t.eligible_sessions)) then raise exception 'আপনার সেশন এই ট্যুরের জন্য যোগ্য নয়'; end if;
  select * into ap from public.tr_applications where tour_id = p_tour and user_id = auth.uid();
  had := found;
  if had and ap.status <> 'withdrawn' then raise exception 'আপনি আগেই আবেদন করেছেন'; end if;
  select count(*) into n from public.tr_applications where tour_id = p_tour and status <> 'withdrawn';
  if t.max_apps is not null and n >= t.max_apps then raise exception 'আবেদনের সর্বোচ্চ সংখ্যা পূর্ণ'; end if;
  if had then update public.tr_applications set status = 'submitted', updated_at = now(), passport_id = pp.id where id = ap.id returning * into ap;
  else insert into public.tr_applications(tour_id, user_id, passport_id) values (p_tour, auth.uid(), pp.id) returning * into ap; end if;
  return jsonb_build_object('id', ap.id, 'status', ap.status);
end $$;

create or replace function public.tr_withdraw_application(p_app uuid) returns void
language plpgsql security definer set search_path = public as $$
declare ap public.tr_applications;
begin
  select * into ap from public.tr_applications where id = p_app and user_id = auth.uid() for update;
  if not found then raise exception 'আবেদন পাওয়া যায়নি'; end if;
  if exists (select 1 from public.tr_participants where tour_id = ap.tour_id and user_id = ap.user_id and status = 'active') then
    raise exception 'আপনি অফিসিয়াল অংশগ্রহণকারী — বাতিলের জন্য অর্গানাইজারের সাথে যোগাযোগ করুন'; end if;
  update public.tr_applications set status = 'withdrawn', updated_at = now() where id = p_app;
end $$;

create or replace function public.tr_review_application(p_app uuid, p_status text, p_note text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ap public.tr_applications; t public.tr_tours; v public.tr_visas;
begin
  select * into ap from public.tr_applications where id = p_app for update;
  if not found then raise exception 'আবেদন পাওয়া যায়নি'; end if;
  if not public.tr_can_tour(ap.tour_id) then raise exception 'অনুমতি নেই'; end if;
  if p_status not in ('under_review','approved','rejected','waitlisted') then raise exception 'ভুল স্ট্যাটাস'; end if;
  select * into t from public.tr_tours where id = ap.tour_id;
  update public.tr_applications set status = p_status, note = nullif(trim(p_note), ''), updated_at = now() where id = p_app;
  if p_status = 'approved' then
    select * into v from public.tr_visas where application_id = p_app;
    if not found then
      insert into public.tr_visas(application_id, tour_id, user_id, visa_no, qr_token, valid_from, valid_to)
      values (p_app, ap.tour_id, ap.user_id, 'RCV-' || extract(year from now())::int || '-' || lpad(nextval('public.tr_visa_seq')::text, 6, '0'), public.tr_token(), t.dep_date, coalesce(t.ret_date, t.dep_date));
    end if;
    perform public.tr_notify(ap.user_id, 'visa_approved', 'Visa Approved', 'Your visa for "' || t.title || '" is approved. You can submit payment now.', '#/tour/' || t.id);
  else
    perform public.tr_notify(ap.user_id, 'application_' || p_status, 'Application ' || initcap(replace(p_status, '_', ' ')), t.title, '#/tour/' || t.id);
  end if;
  perform public.tr_log('application_' || p_status, p_app::text, jsonb_build_object('tour', ap.tour_id));
  return jsonb_build_object('ok', true);
end $$;

-- ---------- payments ----------
create or replace function public.tr_submit_payment(p_app uuid, p_method text, p_trx text, p_amount numeric, p_paid_on date default null, p_shot text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ap public.tr_applications; t public.tr_tours; pay public.tr_payments;
begin
  select * into ap from public.tr_applications where id = p_app and user_id = auth.uid();
  if not found then raise exception 'আবেদন পাওয়া যায়নি'; end if;
  if ap.status <> 'approved' then raise exception 'ভিসা অনুমোদনের পর পেমেন্ট করা যাবে'; end if;
  select * into t from public.tr_tours where id = ap.tour_id;
  if exists (select 1 from public.tr_payments where application_id = p_app and status in ('verifying','verified','pending')) then raise exception 'আপনার পেমেন্ট আগেই জমা আছে'; end if;
  begin
    insert into public.tr_payments(application_id, tour_id, user_id, method, trx_id, amount, paid_on, screenshot_url)
    values (p_app, ap.tour_id, auth.uid(), p_method, trim(p_trx), p_amount, p_paid_on, p_shot) returning * into pay;
  exception when unique_violation then raise exception 'এই ট্রানজেকশন আইডি আগেই ব্যবহার হয়েছে';
  end;
  perform public.tr_log('payment_submit', pay.id::text, jsonb_build_object('tour', ap.tour_id, 'amount', p_amount));
  return jsonb_build_object('id', pay.id);
end $$;

create or replace function public.tr_review_payment(p_pay uuid, p_status text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare pay public.tr_payments; t public.tr_tours;
begin
  select * into pay from public.tr_payments where id = p_pay for update;
  if not found then raise exception 'পেমেন্ট পাওয়া যায়নি'; end if;
  if not public.tr_can_tour(pay.tour_id) then raise exception 'অনুমতি নেই'; end if;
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

-- ---------- registration closure & cohort ----------
create or replace function public.tr_close_registration(p_tour uuid, p_mode text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.tr_tours; ids jsonb; n int;
begin
  select * into t from public.tr_tours where id = p_tour for update;
  if not found then raise exception 'ট্যুর পাওয়া যায়নি'; end if;
  if not public.tr_can_tour(p_tour) then raise exception 'অনুমতি নেই'; end if;
  if p_mode not in ('visa','payment') then raise exception 'বেসলাইন মোড নির্বাচন করুন'; end if;
  if t.reg_closed_at is not null then raise exception 'রেজিস্ট্রেশন আগেই বন্ধ ও কোহর্ট ফ্রিজ করা হয়েছে'; end if;
  perform set_config('tr.rpc', 'on', true);
  insert into public.tr_participants(tour_id, user_id, application_id, source, added_by)
  select a.tour_id, a.user_id, a.id, 'cohort', auth.uid() from public.tr_applications a
   where a.tour_id = p_tour and a.status = 'approved'
     and (p_mode = 'visa' or exists (select 1 from public.tr_payments p where p.application_id = a.id and p.status = 'verified'))
  on conflict (tour_id, user_id) do nothing;
  select count(*), coalesce(jsonb_agg(user_id), '[]'::jsonb) into n, ids from public.tr_participants where tour_id = p_tour;
  update public.tr_tours set reg_closed_at = now(), baseline_mode = p_mode, cohort_original = n where id = p_tour;
  insert into public.tr_cohort_snapshots(tour_id, kind, baseline_mode, size, user_ids, note) values (p_tour, 'freeze', p_mode, n, ids, 'Registration closed');
  insert into public.tr_notifications(user_id, type, title, body, link)
    select user_id, 'cohort', 'You are an official participant', t.title, '#/tour/' || p_tour from public.tr_participants where tour_id = p_tour;
  perform public.tr_log('cohort_freeze', p_tour::text, jsonb_build_object('mode', p_mode, 'size', n));
  return jsonb_build_object('size', n, 'mode', p_mode);
end $$;

create or replace function public.tr_add_participant(p_tour uuid, p_user uuid, p_reason text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.tr_tours; pp public.tr_passports; ap public.tr_applications; part public.tr_participants; n int; ids jsonb;
begin
  select * into t from public.tr_tours where id = p_tour for update;
  if not found then raise exception 'ট্যুর পাওয়া যায়নি'; end if;
  if not public.tr_can_tour(p_tour) then raise exception 'অনুমতি নেই'; end if;
  if t.reg_closed_at is null then raise exception 'রেজিস্ট্রেশন বন্ধ করার পরই অতিরিক্ত অংশগ্রহণকারী যোগ করা যায়'; end if;
  select * into pp from public.tr_passports where user_id = p_user and status = 'approved';
  if not found then raise exception 'এই শিক্ষার্থীর অনুমোদিত পাসপোর্ট নেই'; end if;
  if cardinality(t.eligible_depts) > 0 and not (pp.department_id = any (t.eligible_depts)) then raise exception 'ডিপার্টমেন্ট যোগ্য নয়'; end if;
  select * into part from public.tr_participants where tour_id = p_tour and user_id = p_user;
  if found and part.status = 'active' then raise exception 'ইনি আগেই অফিসিয়াল অংশগ্রহণকারী'; end if;
  select * into ap from public.tr_applications where tour_id = p_tour and user_id = p_user for update;
  if not found then
    insert into public.tr_applications(tour_id, user_id, passport_id, status, note) values (p_tour, p_user, pp.id, 'approved', 'Added by organizer') returning * into ap;
  elsif ap.status <> 'approved' then
    update public.tr_applications set status = 'approved', note = coalesce(note, '') || ' [Added by organizer]', updated_at = now() where id = ap.id;
  end if;
  if not exists (select 1 from public.tr_visas where application_id = ap.id) then
    insert into public.tr_visas(application_id, tour_id, user_id, visa_no, qr_token, valid_from, valid_to)
    values (ap.id, p_tour, p_user, 'RCV-' || extract(year from now())::int || '-' || lpad(nextval('public.tr_visa_seq')::text, 6, '0'), public.tr_token(), t.dep_date, coalesce(t.ret_date, t.dep_date));
  end if;
  insert into public.tr_participants(tour_id, user_id, application_id, source, added_by, reason)
  values (p_tour, p_user, ap.id, 'manual', auth.uid(), nullif(trim(p_reason), ''))
  on conflict (tour_id, user_id) do update set status = 'active', source = 'manual', added_by = auth.uid(), added_at = now(), reason = nullif(trim(p_reason), ''), ended_at = null, ended_by = null;
  select count(*) into n from public.tr_participants where tour_id = p_tour;
  insert into public.tr_cohort_snapshots(tour_id, kind, baseline_mode, size, user_ids, note) values (p_tour, 'addition', t.baseline_mode, n, jsonb_build_array(p_user), nullif(trim(p_reason), ''));
  perform public.tr_notify(p_user, 'cohort', 'You were added to the tour', t.title, '#/tour/' || p_tour);
  perform public.tr_log('participant_add', p_tour::text, jsonb_build_object('user', p_user, 'reason', p_reason));
  return jsonb_build_object('official', n);
end $$;

create or replace function public.tr_withdraw_participant(p_tour uuid, p_user uuid, p_reason text, p_status text default 'withdrawn') returns void
language plpgsql security definer set search_path = public as $$
declare t public.tr_tours; n int;
begin
  if not public.tr_can_tour(p_tour) then raise exception 'অনুমতি নেই'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'কারণ লিখুন'; end if;
  if p_status not in ('withdrawn','cancelled') then raise exception 'ভুল স্ট্যাটাস'; end if;
  select * into t from public.tr_tours where id = p_tour;
  update public.tr_participants set status = p_status, reason = trim(p_reason), ended_by = auth.uid(), ended_at = now() where tour_id = p_tour and user_id = p_user and status = 'active';
  if not found then raise exception 'সক্রিয় অংশগ্রহণকারী পাওয়া যায়নি'; end if;
  update public.tr_bus_seats set status = 'available', user_id = null where tour_id = p_tour and user_id = p_user;
  update public.tr_tickets set status = 'cancelled' where tour_id = p_tour and user_id = p_user;
  select count(*) into n from public.tr_participants where tour_id = p_tour;
  insert into public.tr_cohort_snapshots(tour_id, kind, baseline_mode, size, user_ids, note) values (p_tour, 'withdrawal', t.baseline_mode, n, jsonb_build_array(p_user), trim(p_reason));
  perform public.tr_notify(p_user, 'cohort', 'Your tour participation was ' || p_status, t.title || ' — ' || trim(p_reason), '#/tour/' || p_tour);
  perform public.tr_log('participant_' || p_status, p_tour::text, jsonb_build_object('user', p_user, 'reason', p_reason));
end $$;

-- ---------- buses, seats, tickets ----------
create or replace function public.tr_add_bus(p_tour uuid, p_name text, p_bus_no text, p_capacity int) returns uuid
language plpgsql security definer set search_path = public as $$
declare b uuid; i int;
begin
  if not public.tr_can_tour(p_tour) then raise exception 'অনুমতি নেই'; end if;
  insert into public.tr_buses(tour_id, name, bus_no, capacity, position) values (p_tour, p_name, p_bus_no, p_capacity, (select count(*) from public.tr_buses where tour_id = p_tour)) returning id into b;
  for i in 1 .. p_capacity loop insert into public.tr_bus_seats(bus_id, tour_id, seat_no) values (b, p_tour, i::text); end loop;
  perform public.tr_log('bus_add', p_tour::text, jsonb_build_object('bus', p_name, 'seats', p_capacity));
  return b;
end $$;

create or replace function public.tr_set_seat(p_bus uuid, p_seat text, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare s public.tr_bus_seats;
begin
  select * into s from public.tr_bus_seats where bus_id = p_bus and seat_no = p_seat for update;
  if not found then raise exception 'সিট পাওয়া যায়নি'; end if;
  if not public.tr_can_tour(s.tour_id) then raise exception 'অনুমতি নেই'; end if;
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

create or replace function public.tr_assign_seat(p_tour uuid, p_user uuid, p_bus uuid, p_seat text, p_exception boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s public.tr_bus_seats; tk public.tr_tickets;
begin
  if not public.tr_can_tour(p_tour) then raise exception 'অনুমতি নেই'; end if;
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
  if not public.tr_can_tour(p_tour) then raise exception 'অনুমতি নেই'; end if;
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

-- ---------- QR scanning ----------
create or replace function public.tr_scan(p_token text, p_stage uuid, p_client_at timestamptz default null, p_offline boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare st public.tr_stages; sc public.tr_scanners; uid uuid; pp public.tr_passports; t public.tr_tours; outcome text; why text;
begin
  select * into st from public.tr_stages where id = p_stage;
  if not found or st.kind <> 'checkpoint' or not st.enabled then raise exception 'চেকপয়েন্ট পাওয়া যায়নি'; end if;
  select * into sc from public.tr_scanners where tour_id = st.tour_id and user_id = auth.uid() and active;
  if not found and not public.tr_can_tour(st.tour_id) then raise exception 'আপনি এই ট্যুরের স্ক্যানার নন'; end if;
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

create or replace function public.tr_heartbeat(p_tour uuid, p_device text default null) returns void
language sql security definer set search_path = public as $$
  update public.tr_scanners set last_seen = now(), device = coalesce(p_device, device) where tour_id = p_tour and user_id = auth.uid();
$$;

create or replace function public.tr_add_scanner(p_tour uuid, p_email text, p_label text, p_stage uuid default null) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare u uuid;
begin
  if not public.tr_can_tour(p_tour) then raise exception 'অনুমতি নেই'; end if;
  select id into u from auth.users where lower(email) = lower(trim(p_email));
  if u is null then raise exception 'এই ইমেইলে কোনো একাউন্ট নেই — আগে ইউজারকে Student Hub-এ সাইন-আপ করতে বলুন'; end if;
  insert into public.tr_scanners(tour_id, user_id, label, stage_id) values (p_tour, u, coalesce(nullif(trim(p_label), ''), 'Scanner'), p_stage)
  on conflict (tour_id, user_id) do update set label = excluded.label, stage_id = excluded.stage_id, active = true;
  perform public.tr_notify(u, 'scanner', 'You are a scanner manager', 'Open the Scanner page to start.', '#/scanner');
  perform public.tr_log('scanner_add', p_tour::text, jsonb_build_object('user', u));
  return jsonb_build_object('id', u);
end $$;

create or replace function public.tr_scanner_monitor(p_tour uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.tr_can_tour(p_tour) then raise exception 'অনুমতি নেই'; end if;
  return coalesce((select jsonb_agg(x order by x->>'label') from (
    select jsonb_build_object('id', s.id, 'label', s.label, 'user_id', s.user_id, 'active', s.active, 'device', s.device, 'last_seen', s.last_seen,
      'stage', (select name from public.tr_stages g where g.id = s.stage_id),
      'status', case when not s.active then 'disabled' when s.last_seen > now() - interval '45 seconds' then 'online' when s.last_seen > now() - interval '5 minutes' then 'idle' else 'offline' end,
      'ok', (select count(*) from public.tr_attendance a where a.scanner_user = s.user_id and a.tour_id = p_tour and a.status = 'ok'),
      'dup', (select count(*) from public.tr_attendance a where a.scanner_user = s.user_id and a.tour_id = p_tour and a.status = 'duplicate'),
      'failed', (select count(*) from public.tr_attendance a where a.scanner_user = s.user_id and a.tour_id = p_tour and a.status = 'failed')) as x
    from public.tr_scanners s where s.tour_id = p_tour) q), '[]'::jsonb);
end $$;

create or replace function public.tr_mark_stage(p_stage uuid, p_user uuid, p_done boolean) returns void
language plpgsql security definer set search_path = public as $$
declare st public.tr_stages;
begin
  select * into st from public.tr_stages where id = p_stage;
  if not found or not public.tr_can_tour(st.tour_id) then raise exception 'অনুমতি নেই'; end if;
  if st.kind <> 'manual' then raise exception 'শুধু কাস্টম স্টেজ হাতে মার্ক করা যায়'; end if;
  if p_done then insert into public.tr_stage_progress(tour_id, stage_id, user_id) values (st.tour_id, p_stage, p_user) on conflict do nothing;
  else delete from public.tr_stage_progress where stage_id = p_stage and user_id = p_user; end if;
end $$;

-- ---------- live statistics (aggregate only, no personal data) ----------
create or replace function public.tr_tour_stats(p_tour uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t public.tr_tours; official int; active int; visa int; pay int; tick int; denom int; prev int; first boolean := true; r record; comp int; elig int; arr jsonb := '[]'::jsonb;
begin
  select * into t from public.tr_tours where id = p_tour;
  if not found or (t.status = 'draft' and not public.tr_can_tour(p_tour)) then raise exception 'ট্যুর পাওয়া যায়নি'; end if;
  select count(*), count(*) filter (where status = 'active') into official, active from public.tr_participants where tour_id = p_tour;
  if t.reg_closed_at is null then
    select count(*) into denom from public.tr_applications where tour_id = p_tour and status = 'approved';
    visa := denom;
    select count(distinct p.user_id) into pay from public.tr_payments p join public.tr_applications a on a.id = p.application_id where p.tour_id = p_tour and p.status = 'verified' and a.status = 'approved';
    select count(*) into tick from public.tr_tickets where tour_id = p_tour and status = 'confirmed';
    official := denom; active := denom;
  else
    denom := active;
    select count(*) into visa from public.tr_participants pa join public.tr_visas v on v.tour_id = pa.tour_id and v.user_id = pa.user_id where pa.tour_id = p_tour and pa.status = 'active';
    select count(distinct p.user_id) into pay from public.tr_payments p join public.tr_participants pa on pa.tour_id = p.tour_id and pa.user_id = p.user_id and pa.status = 'active' where p.tour_id = p_tour and p.status = 'verified';
    select count(*) into tick from public.tr_tickets k join public.tr_participants pa on pa.tour_id = k.tour_id and pa.user_id = k.user_id and pa.status = 'active' where k.tour_id = p_tour and k.status = 'confirmed';
  end if;
  prev := tick;
  for r in select * from public.tr_stages where tour_id = p_tour and enabled order by position loop
    if r.kind = 'core_app' then comp := denom; elig := denom;
    elsif r.kind = 'core_visa' then comp := visa; elig := denom;
    elsif r.kind = 'core_pay' then comp := pay; elig := denom;
    elsif r.kind = 'core_ticket' then comp := tick; elig := denom;
    elsif r.kind = 'checkpoint' then
      elig := prev;
      select count(distinct a.user_id) into comp from public.tr_attendance a join public.tr_participants pa on pa.tour_id = a.tour_id and pa.user_id = a.user_id and pa.status = 'active' where a.stage_id = r.id and a.status = 'ok';
      prev := comp;
    elsif r.kind = 'manual' then
      elig := prev;
      select count(distinct s.user_id) into comp from public.tr_stage_progress s join public.tr_participants pa on pa.tour_id = s.tour_id and pa.user_id = s.user_id and pa.status = 'active' where s.stage_id = r.id;
      prev := comp;
    else
      elig := tick;
      select count(*) into comp from public.tr_history h join public.tr_participants pa on pa.tour_id = h.tour_id and pa.user_id = h.user_id and pa.status = 'active' where h.tour_id = p_tour;
    end if;
    arr := arr || jsonb_build_array(jsonb_build_object('id', r.id, 'skey', r.skey, 'name', r.name, 'kind', r.kind, 'icon', r.icon, 'position', r.position,
      'completed', comp, 'eligible', elig, 'remaining', greatest(elig - comp, 0), 'pct', case when elig > 0 then round(comp * 100.0 / elig) else 0 end));
  end loop;
  return jsonb_build_object('frozen', t.reg_closed_at is not null, 'baseline', t.baseline_mode, 'original', t.cohort_original,
    'official', official, 'active', active, 'applications', (select count(*) from public.tr_applications where tour_id = p_tour and status <> 'withdrawn'),
    'visa', visa, 'payment', pay, 'tickets', tick, 'denominator', denom,
    'seats_total', (select count(*) from public.tr_bus_seats where tour_id = p_tour), 'seats_free', (select count(*) from public.tr_bus_seats where tour_id = p_tour and status = 'available'),
    'stages', arr);
end $$;

-- ---------- completion, stamps, certificates ----------
create or replace function public.tr_complete_tour(p_tour uuid, p_exclude uuid[] default '{}', p_no_scan boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t public.tr_tours; d public.tr_destinations; u record; n int := 0; cnt int; st jsonb; has_scan boolean;
begin
  select * into t from public.tr_tours where id = p_tour for update;
  if not found then raise exception 'ট্যুর পাওয়া যায়নি'; end if;
  if not public.tr_can_tour(p_tour) then raise exception 'অনুমতি নেই'; end if;
  if t.status = 'completed' then raise exception 'ট্যুর আগেই সম্পন্ন'; end if;
  if t.reg_closed_at is null then raise exception 'আগে রেজিস্ট্রেশন বন্ধ করে কোহর্ট ফ্রিজ করুন'; end if;
  select * into d from public.tr_destinations where id = t.destination_id;
  st := coalesce(t.stamp, d.stamp, '{"mode":"auto","color":"#1F5D50","shape":"round"}'::jsonb);
  select exists (select 1 from public.tr_attendance where tour_id = p_tour and status = 'ok') into has_scan;
  if not has_scan and not p_no_scan then raise exception 'কোনো যাচাইকৃত উপস্থিতি নেই। QR ছাড়া ম্যানুয়ালি শেষ করতে "ম্যানুয়াল ভেরিফিকেশন" চালু করুন'; end if;
  perform set_config('tr.rpc', 'on', true);
  for u in select pa.user_id from public.tr_participants pa
            where pa.tour_id = p_tour and pa.status = 'active' and not (pa.user_id = any (p_exclude))
              and (case when has_scan then exists (select 1 from public.tr_attendance a where a.tour_id = p_tour and a.user_id = pa.user_id and a.status = 'ok')
                        else exists (select 1 from public.tr_tickets k where k.tour_id = p_tour and k.user_id = pa.user_id and k.status = 'confirmed') end) loop
    insert into public.tr_history(user_id, tour_id, destination_id, visited_on, stamp, cert_no, qr_token)
    values (u.user_id, p_tour, t.destination_id, coalesce(t.ret_date, t.dep_date, current_date), st, 'RCC-' || extract(year from now())::int || '-' || lpad(nextval('public.tr_cert_seq')::text, 6, '0'), public.tr_token())
    on conflict (user_id, tour_id) do nothing;
    n := n + 1;
    select count(*) into cnt from public.tr_history where user_id = u.user_id;
    insert into public.tr_achievements(user_id, code, title) values (u.user_id, 'first_stamp', 'First Stamp') on conflict do nothing;
    if cnt >= 3 then insert into public.tr_achievements(user_id, code, title) values (u.user_id, 'tri_traveller', 'Tri-Traveller (3 tours)') on conflict do nothing; end if;
    if cnt >= 5 then insert into public.tr_achievements(user_id, code, title) values (u.user_id, 'explorer', 'Explorer (5 tours)') on conflict do nothing; end if;
    if (select count(distinct destination_id) from public.tr_history where user_id = u.user_id and destination_id is not null) >= 3 then
      insert into public.tr_achievements(user_id, code, title) values (u.user_id, 'wanderer', 'Wanderer (3 destinations)') on conflict do nothing; end if;
    perform public.tr_notify(u.user_id, 'stamp', 'Destination Stamp Issued', coalesce(d.name, t.title) || ' — your stamp and certificate are ready.', '#/passport');
  end loop;
  update public.tr_tours set status = 'completed', completed_at = now() where id = p_tour;
  perform public.tr_log('tour_complete', p_tour::text, jsonb_build_object('stamped', n, 'excluded', coalesce(array_length(p_exclude, 1), 0)));
  return jsonb_build_object('stamped', n);
end $$;

-- ---------- public helpers ----------
create or replace function public.tr_public_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'passports', (select count(*) from public.tr_passports where status = 'approved'),
    'tours', (select count(*) from public.tr_tours where status <> 'draft'),
    'completed', (select count(*) from public.tr_tours where status = 'completed'),
    'stamps', (select count(*) from public.tr_history),
    'embassies', (select count(*) from public.tr_embassies),
    'destinations', (select count(*) from public.tr_destinations where approved));
$$;
create or replace function public.tr_verify(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r record;
begin
  select pp.full_name, pp.passport_no, pp.status, d.name as dept into r from public.tr_passports pp left join public.tr_departments d on d.id = pp.department_id where pp.qr_token = p_token;
  if found then return jsonb_build_object('type', 'passport', 'valid', r.status = 'approved', 'name', r.full_name, 'no', r.passport_no, 'dept', r.dept); end if;
  select pp.full_name, v.visa_no, t.title into r from public.tr_visas v join public.tr_passports pp on pp.user_id = v.user_id join public.tr_tours t on t.id = v.tour_id where v.qr_token = p_token;
  if found then return jsonb_build_object('type', 'visa', 'valid', true, 'name', r.full_name, 'no', r.visa_no, 'tour', r.title); end if;
  select pp.full_name, k.ticket_no, k.status, t.title into r from public.tr_tickets k join public.tr_passports pp on pp.user_id = k.user_id join public.tr_tours t on t.id = k.tour_id where k.qr_token = p_token;
  if found then return jsonb_build_object('type', 'ticket', 'valid', r.status = 'confirmed', 'name', r.full_name, 'no', r.ticket_no, 'tour', r.title); end if;
  select pp.full_name, h.cert_no, t.title into r from public.tr_history h join public.tr_passports pp on pp.user_id = h.user_id join public.tr_tours t on t.id = h.tour_id where h.qr_token = p_token;
  if found then return jsonb_build_object('type', 'certificate', 'valid', true, 'name', r.full_name, 'no', r.cert_no, 'tour', r.title); end if;
  return jsonb_build_object('valid', false);
end $$;
grant execute on function public.tr_verify(text), public.tr_public_stats() to anon, authenticated;

create or replace function public.tr_announce(p_tour uuid, p_title text, p_body text default null) returns void
language plpgsql security definer set search_path = public as $$
declare t public.tr_tours;
begin
  select * into t from public.tr_tours where id = p_tour;
  if not found or not public.tr_can_tour(p_tour) then raise exception 'অনুমতি নেই'; end if;
  insert into public.tr_announcements(tour_id, embassy_id, title, body) values (p_tour, t.embassy_id, p_title, p_body);
  insert into public.tr_notifications(user_id, type, title, body, link)
    select user_id, 'announcement', p_title, p_body, '#/tour/' || p_tour from public.tr_participants where tour_id = p_tour and status = 'active';
end $$;

create or replace function public.tr_search_students(p_q text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.tr_any_eadmin() then raise exception 'অনুমতি নেই'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', pp.user_id, 'name', pp.full_name, 'passport', pp.passport_no, 'dept', d.name, 'roll', pp.roll))
    from (select * from public.tr_passports where status = 'approved' and (full_name ilike '%' || trim(p_q) || '%' or passport_no ilike '%' || trim(p_q) || '%' or roll ilike '%' || trim(p_q) || '%') order by full_name limit 15) pp
    left join public.tr_departments d on d.id = pp.department_id), '[]'::jsonb);
end $$;

create table if not exists public.tr_settings (
  key text primary key,
  value jsonb not null default 'null'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.tr_settings(key, value) values ('banner','""'), ('hero_title','"One College. Many Departments. Endless Destinations."'), ('hero_sub','"Get your Campus Passport, apply to your Department Embassy, collect your visa, board the bus and fill your passport with destination stamps."')
on conflict (key) do nothing;

-- ---------- RLS ----------
do $$ declare t text; begin
  foreach t in array array['tr_admins','tr_departments','tr_embassies','tr_embassy_admins','tr_passports','tr_destinations','tr_tours','tr_stages','tr_applications','tr_visas','tr_participants','tr_cohort_snapshots','tr_payments','tr_buses','tr_bus_seats','tr_tickets','tr_scanners','tr_attendance','tr_stage_progress','tr_hotels','tr_rooms','tr_room_members','tr_finances','tr_announcements','tr_gallery','tr_history','tr_achievements','tr_notifications','tr_activity','tr_settings'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- helper to (re)create policies idempotently
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' and tablename like 'tr\_%' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

create policy tr_admins_r on public.tr_admins for select using (public.tr_is_main());
create policy tr_admins_w on public.tr_admins for all using (public.tr_is_main()) with check (public.tr_is_main());
create policy tr_dept_r on public.tr_departments for select using (true);
create policy tr_dept_w on public.tr_departments for all using (public.tr_is_main()) with check (public.tr_is_main());
create policy tr_emb_r on public.tr_embassies for select using (true);
create policy tr_emb_w on public.tr_embassies for all using (public.tr_is_eadmin(id)) with check (public.tr_is_eadmin(id));
create policy tr_emba_r on public.tr_embassy_admins for select using (public.tr_is_main() or user_id = auth.uid());
create policy tr_emba_w on public.tr_embassy_admins for all using (public.tr_is_main()) with check (public.tr_is_main());

create policy tr_pp_r on public.tr_passports for select using (user_id = auth.uid() or public.tr_is_main() or public.tr_admin_sees_user(user_id));
create policy tr_pp_i on public.tr_passports for insert with check (user_id = auth.uid() or public.tr_is_main());
create policy tr_pp_u on public.tr_passports for update using (user_id = auth.uid() or public.tr_is_main()) with check (user_id = auth.uid() or public.tr_is_main());

create policy tr_dest_r on public.tr_destinations for select using (approved or created_by = auth.uid() or public.tr_any_eadmin());
create policy tr_dest_i on public.tr_destinations for insert with check (public.tr_any_eadmin() and (approved = false or public.tr_is_main()));
create policy tr_dest_u on public.tr_destinations for update using (public.tr_is_main() or (created_by = auth.uid() and not approved)) with check (public.tr_is_main() or (created_by = auth.uid() and not approved));
create policy tr_dest_d on public.tr_destinations for delete using (public.tr_is_main());

create policy tr_tour_r on public.tr_tours for select using (status <> 'draft' or public.tr_is_eadmin(embassy_id));
create policy tr_tour_i on public.tr_tours for insert with check (public.tr_is_eadmin(embassy_id));
create policy tr_tour_u on public.tr_tours for update using (public.tr_is_eadmin(embassy_id)) with check (public.tr_is_eadmin(embassy_id));
create policy tr_tour_d on public.tr_tours for delete using (public.tr_is_main());

create policy tr_stage_r on public.tr_stages for select using (public.tr_tour_pub(tour_id) or public.tr_can_tour(tour_id));
create policy tr_stage_w on public.tr_stages for all using (public.tr_can_tour(tour_id)) with check (public.tr_can_tour(tour_id));

create policy tr_app_r on public.tr_applications for select using (user_id = auth.uid() or public.tr_can_tour(tour_id));
create policy tr_visa_r on public.tr_visas for select using (user_id = auth.uid() or public.tr_can_tour(tour_id));
create policy tr_part_r on public.tr_participants for select using (user_id = auth.uid() or public.tr_can_tour(tour_id) or public.tr_is_scanner(tour_id));
create policy tr_snap_r on public.tr_cohort_snapshots for select using (public.tr_can_tour(tour_id));
create policy tr_pay_r on public.tr_payments for select using (user_id = auth.uid() or public.tr_can_tour(tour_id));
create policy tr_bus_r on public.tr_buses for select using (public.tr_can_tour(tour_id) or exists (select 1 from public.tr_participants p where p.tour_id = tr_buses.tour_id and p.user_id = auth.uid()));
create policy tr_bus_w on public.tr_buses for update using (public.tr_can_tour(tour_id)) with check (public.tr_can_tour(tour_id));
create policy tr_bus_d on public.tr_buses for delete using (public.tr_can_tour(tour_id));
create policy tr_seat_r on public.tr_bus_seats for select using (public.tr_can_tour(tour_id) or user_id = auth.uid());
create policy tr_tick_r on public.tr_tickets for select using (user_id = auth.uid() or public.tr_can_tour(tour_id));
create policy tr_sc_r on public.tr_scanners for select using (user_id = auth.uid() or public.tr_can_tour(tour_id));
create policy tr_sc_w on public.tr_scanners for update using (public.tr_can_tour(tour_id)) with check (public.tr_can_tour(tour_id));
create policy tr_sc_d on public.tr_scanners for delete using (public.tr_can_tour(tour_id));
create policy tr_att_r on public.tr_attendance for select using (user_id = auth.uid() or public.tr_can_tour(tour_id) or scanner_user = auth.uid());
create policy tr_sp_r on public.tr_stage_progress for select using (user_id = auth.uid() or public.tr_can_tour(tour_id));

create policy tr_hot_r on public.tr_hotels for select using (public.tr_can_tour(tour_id) or exists (select 1 from public.tr_participants p where p.tour_id = tr_hotels.tour_id and p.user_id = auth.uid() and p.status = 'active'));
create policy tr_hot_w on public.tr_hotels for all using (public.tr_can_tour(tour_id)) with check (public.tr_can_tour(tour_id));
create or replace function public.tr_in_room(p_room uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tr_room_members where room_id = p_room and user_id = auth.uid());
$$;
create policy tr_room_r on public.tr_rooms for select using (public.tr_can_tour(tour_id) or public.tr_in_room(id));
create policy tr_room_w on public.tr_rooms for all using (public.tr_can_tour(tour_id)) with check (public.tr_can_tour(tour_id));
create policy tr_rm_r on public.tr_room_members for select using (public.tr_can_tour(tour_id) or user_id = auth.uid()
  or public.tr_in_room(room_id));
create policy tr_rm_w on public.tr_room_members for all using (public.tr_can_tour(tour_id)) with check (public.tr_can_tour(tour_id));
create policy tr_fin_r on public.tr_finances for select using (public.tr_can_tour(tour_id));
create policy tr_fin_w on public.tr_finances for all using (public.tr_can_tour(tour_id)) with check (public.tr_can_tour(tour_id));
create policy tr_ann_r on public.tr_announcements for select using (true);
create policy tr_ann_w on public.tr_announcements for all using ((embassy_id is not null and public.tr_is_eadmin(embassy_id)) or (tour_id is not null and public.tr_can_tour(tour_id)) or public.tr_is_main())
  with check ((embassy_id is not null and public.tr_is_eadmin(embassy_id)) or (tour_id is not null and public.tr_can_tour(tour_id)) or public.tr_is_main());
create policy tr_gal_r on public.tr_gallery for select using (true);
create policy tr_gal_w on public.tr_gallery for all using ((embassy_id is not null and public.tr_is_eadmin(embassy_id)) or (tour_id is not null and public.tr_can_tour(tour_id)) or public.tr_is_main())
  with check ((embassy_id is not null and public.tr_is_eadmin(embassy_id)) or (tour_id is not null and public.tr_can_tour(tour_id)) or public.tr_is_main());
create policy tr_hist_r on public.tr_history for select using (user_id = auth.uid() or public.tr_is_main() or public.tr_can_tour(tour_id));
create policy tr_ach_r on public.tr_achievements for select using (user_id = auth.uid() or public.tr_is_main());
create policy tr_not_r on public.tr_notifications for select using (user_id = auth.uid());
create policy tr_not_u on public.tr_notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy tr_act_r on public.tr_activity for select using (public.tr_is_main());
create policy tr_set_r on public.tr_settings for select using (true);
create policy tr_set_w on public.tr_settings for all using (public.tr_is_main()) with check (public.tr_is_main());

-- ---------- seed: departments, embassies, Bangladesh destinations ----------
insert into public.tr_departments(name, slug) values
 ('Geography','geography'),('History','history'),('Management','management'),('Accounting','accounting'),
 ('Political Science','political-science'),('Economics','economics'),('English','english'),('Bangla','bangla'),
 ('Sociology','sociology'),('Philosophy','philosophy'),('Islamic Studies','islamic-studies'),('Physics','physics'),
 ('Chemistry','chemistry'),('Botany','botany'),('Zoology','zoology'),('Mathematics','mathematics')
on conflict (name) do nothing;
insert into public.tr_embassies(department_id, name, description)
select d.id, upper(d.name) || ' EMBASSY', 'Official travel embassy of the Department of ' || d.name || ', Rajendra College.'
  from public.tr_departments d on conflict (department_id) do nothing;

insert into public.tr_destinations(name, district, division, description, category, icon, stamp, approved) values
 ('Cox''s Bazar','Cox''s Bazar','Chattogram','The world''s longest natural sea beach with golden sand and sunsets.','Beach','🏖️','{"mode":"preset","color":"#0e7490","shape":"round"}',true),
 ('Sajek Valley','Rangamati','Chattogram','A cloud-kissed hill valley known as the Queen of Hills.','Hills','⛰️','{"mode":"preset","color":"#15803d","shape":"hex"}',true),
 ('Sylhet','Sylhet','Sylhet','Tea gardens, rolling hills and waterfalls in the north-east.','Nature','🍃','{"mode":"preset","color":"#166534","shape":"round"}',true),
 ('Sundarbans','Khulna','Khulna','The largest mangrove forest on Earth and home of the Royal Bengal Tiger.','Forest','🐅','{"mode":"preset","color":"#14532d","shape":"square"}',true),
 ('Rangamati','Rangamati','Chattogram','Kaptai Lake, hanging bridge and tribal culture.','Lake','🚤','{"mode":"preset","color":"#0369a1","shape":"round"}',true),
 ('Bandarban','Bandarban','Chattogram','Nilgiri, Nafakhum and the tallest peaks of Bangladesh.','Hills','🏔️','{"mode":"preset","color":"#7c2d12","shape":"hex"}',true),
 ('Kuakata','Patuakhali','Barishal','Panoramic beach where you can see both sunrise and sunset over the sea.','Beach','🌅','{"mode":"preset","color":"#c2410c","shape":"round"}',true),
 ('Saint Martin','Cox''s Bazar','Chattogram','The only coral island of Bangladesh in the Bay of Bengal.','Island','🏝️','{"mode":"preset","color":"#0891b2","shape":"square"}',true),
 ('Jaflong','Sylhet','Sylhet','Stone-collecting river, Khasi hills and the Dawki border view.','Nature','🪨','{"mode":"preset","color":"#475569","shape":"hex"}',true),
 ('Tanguar Haor','Sunamganj','Sylhet','A vast wetland and Ramsar site, magical in the monsoon.','Wetland','🦆','{"mode":"preset","color":"#0f766e","shape":"round"}',true),
 ('Paharpur','Naogaon','Rajshahi','Somapura Mahavihara, a UNESCO World Heritage Buddhist monastery.','Heritage','🏛️','{"mode":"preset","color":"#92400e","shape":"square"}',true),
 ('Sonargaon','Narayanganj','Dhaka','The medieval capital of Bengal with old mansions and a folk museum.','Heritage','🏰','{"mode":"preset","color":"#a16207","shape":"hex"}',true),
 ('Mahasthangarh','Bogura','Rajshahi','The oldest archaeological site in Bangladesh.','Heritage','🗿','{"mode":"preset","color":"#78350f","shape":"square"}',true),
 ('Bichanakandi','Sylhet','Sylhet','Crystal clear water flowing from the Meghalaya hills.','Nature','💧','{"mode":"preset","color":"#0e7490","shape":"round"}',true)
on conflict do nothing;

-- ---------- realtime ----------
do $$ declare t text; begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['tr_applications','tr_payments','tr_participants','tr_tickets','tr_bus_seats','tr_attendance','tr_scanners','tr_stage_progress','tr_notifications','tr_tours','tr_stages'] loop
      begin execute format('alter publication supabase_realtime add table public.%I', t); exception when others then null; end;
    end loop;
  end if;
end $$;

-- ---------- storage bucket ----------
do $$ begin
  insert into storage.buckets (id, name, public) values ('travel', 'travel', true) on conflict (id) do nothing;
  begin create policy "travel_read" on storage.objects for select using (bucket_id = 'travel'); exception when others then null; end;
  begin create policy "travel_ins" on storage.objects for insert to authenticated with check (bucket_id = 'travel' and (storage.foldername(name))[1] = auth.uid()::text); exception when others then null; end;
  begin create policy "travel_upd" on storage.objects for update to authenticated using (bucket_id = 'travel' and (storage.foldername(name))[1] = auth.uid()::text); exception when others then null; end;
exception when others then null;
end $$;

-- ---------- grants ----------
grant select on all tables in schema public to anon, authenticated;
do $$ declare t text; begin
  foreach t in array array['tr_admins','tr_departments','tr_embassies','tr_embassy_admins','tr_passports','tr_destinations','tr_tours','tr_stages','tr_buses','tr_scanners','tr_hotels','tr_rooms','tr_room_members','tr_finances','tr_announcements','tr_gallery','tr_notifications','tr_settings'] loop
    execute format('grant insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
grant usage on all sequences in schema public to authenticated;
