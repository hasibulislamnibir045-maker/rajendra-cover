-- =============================================================
-- 0004_tuition_profiles_security.sql
-- Tuition Hub: টিউটর প্রোফাইল ছবি + নিরাপত্তা ঠিক করা
--
-- এই একটা ফাইল Supabase SQL Editor-এ পেস্ট করে RUN করলেই হবে।
--   * 0001/0002 আগে চালানো থাকুক বা না থাকুক — চলবে
--   * বারবার চালানো যাবে (re-runnable)
--   * কোনো টেবিল বা ডাটা মোছে না
--   * tutor_profiles, tuition_posts, tuition_applications-এর পুরনো
--     policy গুলো বদলে নতুন নিরাপদ policy বসায়
-- =============================================================

begin;

-- ---------- 0) সঠিক প্রজেক্ট কিনা ---------------------------------
do $$
begin
  if to_regclass('public.profiles') is null
     or not exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = 'profiles' and column_name = 'id') then
    raise exception 'Tuition Hub migration থামানো হলো: public.profiles টেবিল নেই। ভুল Supabase প্রজেক্টে চালাচ্ছেন কিনা দেখুন (সঠিক প্রজেক্ট: dcwzxozhgysxhcptataq)।';
  end if;
end $$;

alter table public.profiles add column if not exists is_admin boolean not null default false;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin is true) $$;

-- কেউ যেন নিজেকে অ্যাডমিন বানাতে না পারে
create or replace function public.tn_protect_admin()
returns trigger language plpgsql set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') and not public.is_admin() then
    if tg_op = 'INSERT' then new.is_admin := false;
    else new.is_admin := old.is_admin;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_tn_protect_admin on public.profiles;
create trigger trg_tn_protect_admin before insert or update on public.profiles
  for each row execute function public.tn_protect_admin();

-- ---------- 1) টেবিল (না থাকলে তৈরি) -------------------------------
create table if not exists public.tutor_profiles (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null unique references auth.users(id) on delete cascade,
  full_name           text not null,
  phone               text,
  institution         text,
  experience          numeric(4,1) default 0,
  subjects            text,
  areas               text,
  bio                 text,
  document_path       text,
  verification_status text not null default 'pending'
                      check (verification_status in ('pending','verified','rejected')),
  featured            boolean not null default false,
  suspended           boolean not null default false,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
alter table public.tutor_profiles
  add column if not exists phone           text,
  add column if not exists institution     text,
  add column if not exists experience      numeric(4,1) default 0,
  add column if not exists subjects        text,
  add column if not exists areas           text,
  add column if not exists bio             text,
  add column if not exists document_path   text,
  add column if not exists featured        boolean not null default false,
  add column if not exists suspended       boolean not null default false,
  add column if not exists updated_at      timestamptz not null default now(),
  add column if not exists photo_path      text,
  add column if not exists department      text,
  add column if not exists class_levels    text,
  add column if not exists teaching_mode   text,
  add column if not exists expected_salary text,
  add column if not exists verified_at     timestamptz;

create table if not exists public.tuition_posts (
  id            uuid primary key default gen_random_uuid(),
  created_by    uuid not null references auth.users(id) on delete cascade,
  title         text not null,
  category      text not null,
  class_level   text,
  subjects      text not null,
  medium        text,
  area          text,
  days          text,
  salary        numeric(10,2),
  verified_only boolean not null default false,
  description   text,
  address       text,
  contact_phone text,
  status        text not null default 'pending'
                check (status in ('pending','approved','rejected','filled','closed','expired')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
alter table public.tuition_posts
  add column if not exists class_level   text,
  add column if not exists medium        text,
  add column if not exists area          text,
  add column if not exists days          text,
  add column if not exists verified_only boolean not null default false,
  add column if not exists description   text,
  add column if not exists address       text,
  add column if not exists contact_phone text,
  add column if not exists updated_at    timestamptz not null default now();

-- কিছু পুরনো ডাটাবেসে ফোন কলামের নাম "contact" — সেটা বাধ্যতামূলক থাকলে নতুন পোস্ট আটকাবে
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public'
             and table_name = 'tuition_posts' and column_name = 'contact' and is_nullable = 'NO') then
    alter table public.tuition_posts alter column contact drop not null;
  end if;
end $$;

create table if not exists public.tuition_applications (
  id               uuid primary key default gen_random_uuid(),
  tuition_post_id  uuid not null references public.tuition_posts(id) on delete cascade,
  tutor_profile_id uuid not null references public.tutor_profiles(id) on delete cascade,
  message          text,
  proposed_rate    numeric(10,2),
  status           text not null default 'pending'
                   check (status in ('pending','shortlisted','accepted','rejected','withdrawn')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
alter table public.tuition_applications
  add column if not exists message       text,
  add column if not exists proposed_rate numeric(10,2),
  add column if not exists updated_at    timestamptz not null default now();
create unique index if not exists uq_tuition_application_once
  on public.tuition_applications (tuition_post_id, tutor_profile_id);

create table if not exists public.saved_tuition_posts (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  tuition_post_id uuid not null references public.tuition_posts(id) on delete cascade,
  created_at      timestamptz not null default now(),
  unique (user_id, tuition_post_id)
);

create table if not exists public.tuition_notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  title      text not null,
  body       text,
  type       text not null default 'general'
             check (type in ('application','application_status','verification','post_moderation','report','general')),
  link       text,
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.tuition_reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('post','tutor','application')),
  target_id   uuid not null,
  reason      text not null,
  details     text,
  status      text not null default 'open' check (status in ('open','resolved','dismissed')),
  created_at  timestamptz not null default now()
);

create index if not exists idx_tutor_profiles_status on public.tutor_profiles (verification_status, suspended);
create index if not exists idx_tuition_posts_status on public.tuition_posts (status, created_at desc);
create index if not exists idx_applications_post on public.tuition_applications (tuition_post_id, status);

grant select, insert, update, delete on
  public.tutor_profiles, public.tuition_applications, public.saved_tuition_posts,
  public.tuition_notifications, public.tuition_reports to authenticated;
grant insert, update, delete on public.tuition_posts to authenticated;

-- ---------- 2) পুরনো policy সরিয়ে নতুন policy -------------------------
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies
           where schemaname = 'public'
             and tablename in ('tutor_profiles','tuition_posts','tuition_applications',
                               'saved_tuition_posts','tuition_notifications','tuition_reports')
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

alter table public.tutor_profiles        enable row level security;
alter table public.tuition_posts         enable row level security;
alter table public.tuition_applications  enable row level security;
alter table public.saved_tuition_posts   enable row level security;
alter table public.tuition_notifications enable row level security;
alter table public.tuition_reports       enable row level security;

-- টিউটর প্রোফাইল: নিজেরটা + অ্যাডমিন। পাবলিক দেখবে শুধু tn_tutors() দিয়ে (ফোন ছাড়া)।
create policy tn_tutor_own_read   on public.tutor_profiles for select to authenticated using (user_id = auth.uid());
create policy tn_tutor_own_insert on public.tutor_profiles for insert to authenticated with check (user_id = auth.uid());
create policy tn_tutor_own_update on public.tutor_profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy tn_tutor_admin on public.tutor_profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- পোস্ট
create policy tn_post_public_read on public.tuition_posts for select using (status = 'approved');
create policy tn_post_own_read    on public.tuition_posts for select to authenticated using (created_by = auth.uid());
create policy tn_post_own_insert  on public.tuition_posts for insert to authenticated with check (created_by = auth.uid());
create policy tn_post_own_update  on public.tuition_posts for update to authenticated
  using (created_by = auth.uid()) with check (created_by = auth.uid());
create policy tn_post_own_delete  on public.tuition_posts for delete to authenticated using (created_by = auth.uid());
create policy tn_post_admin on public.tuition_posts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- আবেদন
create policy tn_app_tutor_insert on public.tuition_applications for insert to authenticated
  with check (tutor_profile_id in (select id from public.tutor_profiles where user_id = auth.uid()));
create policy tn_app_tutor_read on public.tuition_applications for select to authenticated
  using (tutor_profile_id in (select id from public.tutor_profiles where user_id = auth.uid()));
create policy tn_app_owner_read on public.tuition_applications for select to authenticated
  using (exists (select 1 from public.tuition_posts p where p.id = tuition_post_id and p.created_by = auth.uid()));
create policy tn_app_tutor_update on public.tuition_applications for update to authenticated
  using (tutor_profile_id in (select id from public.tutor_profiles where user_id = auth.uid()));
create policy tn_app_owner_update on public.tuition_applications for update to authenticated
  using (exists (select 1 from public.tuition_posts p where p.id = tuition_post_id and p.created_by = auth.uid()));
create policy tn_app_admin on public.tuition_applications for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy tn_saved_own on public.saved_tuition_posts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy tn_notif_read on public.tuition_notifications for select to authenticated using (user_id = auth.uid());
create policy tn_notif_mark on public.tuition_notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy tn_report_insert on public.tuition_reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'open');
create policy tn_report_own_read on public.tuition_reports for select to authenticated using (reporter_id = auth.uid());
create policy tn_report_admin on public.tuition_reports for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- পোস্টের মোবাইল নম্বর API দিয়ে কেউ পড়তে পারবে না (অ্যাডমিন/মালিক পাবে tn_post_contact() দিয়ে)
-- নোট: পরে tuition_posts-এ নতুন কলাম যোগ করলে এই ফাইল আবার চালাবেন।
do $$
declare cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'tuition_posts'
    and column_name not in ('contact_phone', 'contact');
  execute 'revoke select on public.tuition_posts from public, anon, authenticated';
  execute format('grant select (%s) on public.tuition_posts to anon, authenticated', cols);
end $$;

-- ---------- 3) Guard trigger ----------------------------------------
-- (SQL Editor / service role-এর কাজ আটকায় না, শুধু ওয়েবসাইট থেকে আসা অনুরোধ যাচাই করে)

create or replace function public.tn_guard_tutor()
returns trigger language plpgsql set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.verification_status := 'pending';
      new.featured := false;
      new.suspended := false;
      new.verified_at := null;
      new.created_at := now();
    else
      new.id := old.id;
      new.user_id := old.user_id;
      new.featured := old.featured;
      new.suspended := old.suspended;
      new.created_at := old.created_at;
      new.verified_at := old.verified_at;
      if old.verification_status = 'verified'
         and (new.full_name is distinct from old.full_name or new.institution is distinct from old.institution) then
        -- নাম বা প্রতিষ্ঠান বদলালে আবার যাচাই
        new.verification_status := 'pending';
        new.featured := false;
        new.verified_at := null;
      elsif old.verification_status = 'rejected' and new.verification_status = 'pending' then
        null;  -- আবার আবেদন
      else
        new.verification_status := old.verification_status;
      end if;
    end if;
    -- অন্যের ছবি/ডকুমেন্ট নিজের নামে লাগানো যাবে না
    if new.photo_path is not null
       and (tg_op = 'INSERT' or new.photo_path is distinct from old.photo_path)
       and split_part(new.photo_path, '/', 1) <> new.user_id::text then
      raise exception 'ছবির ঠিকানা সঠিক নয়';
    end if;
    if new.document_path is not null
       and (tg_op = 'INSERT' or new.document_path is distinct from old.document_path)
       and split_part(new.document_path, '/', 1) <> new.user_id::text then
      raise exception 'ডকুমেন্টের ঠিকানা সঠিক নয়';
    end if;
  end if;

  if new.verification_status <> 'verified' then
    new.verified_at := null;
  elsif tg_op = 'INSERT' or old.verification_status is distinct from 'verified' then
    new.verified_at := now();
  end if;
  return new;
end $$;
drop trigger if exists trg_tn_guard_tutor on public.tutor_profiles;
create trigger trg_tn_guard_tutor before insert or update on public.tutor_profiles
  for each row execute function public.tn_guard_tutor();

update public.tutor_profiles set verified_at = coalesce(updated_at, created_at)
 where verification_status = 'verified' and verified_at is null;

create or replace function public.tn_guard_post()
returns trigger language plpgsql set search_path = public
as $$
declare skip text[] := array['status', 'updated_at', 'created_at', 'created_by', 'id'];
begin
  if current_user not in ('anon', 'authenticated') or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.created_at := now();
    return new;
  end if;
  new.id := old.id;
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  if (to_jsonb(new) - skip) is distinct from (to_jsonb(old) - skip) then
    new.status := 'pending';           -- তথ্য বদলালে আবার রিভিউ
  elsif new.status is distinct from old.status and new.status not in ('pending', 'closed', 'filled') then
    raise exception 'শুধু অ্যাডমিন পোস্ট অনুমোদন করতে পারেন';
  end if;
  return new;
end $$;
drop trigger if exists trg_tn_guard_post on public.tuition_posts;
create trigger trg_tn_guard_post before insert or update on public.tuition_posts
  for each row execute function public.tn_guard_post();

create or replace function public.tn_guard_application()
returns trigger language plpgsql set search_path = public
as $$
declare
  p_status text; p_owner uuid; p_verified boolean;
  t_status text; t_suspended boolean;
  mine boolean; owner boolean; applying boolean;
begin
  if current_user not in ('anon', 'authenticated') or public.is_admin() then
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if new.tuition_post_id <> old.tuition_post_id or new.tutor_profile_id <> old.tutor_profile_id then
      raise exception 'আবেদন বদলানো যাবে না';
    end if;
    new.id := old.id;
    new.created_at := old.created_at;
  end if;

  mine := exists (select 1 from public.tutor_profiles t where t.id = new.tutor_profile_id and t.user_id = auth.uid());
  owner := exists (select 1 from public.tuition_posts p where p.id = new.tuition_post_id and p.created_by = auth.uid());
  applying := tg_op = 'INSERT';

  if tg_op = 'UPDATE' then
    if mine then
      if new.status is distinct from old.status then
        if new.status = 'withdrawn' and old.status in ('pending', 'shortlisted') then
          null;
        elsif new.status = 'pending' and old.status = 'withdrawn' then
          applying := true;
        else
          raise exception 'এই পরিবর্তন করা যাবে না';
        end if;
      end if;
    elsif owner then
      new.message := old.message;
      new.proposed_rate := old.proposed_rate;
      if new.status is distinct from old.status
         and (old.status = 'withdrawn' or new.status not in ('shortlisted', 'accepted', 'rejected')) then
        raise exception 'এই পরিবর্তন করা যাবে না';
      end if;
    else
      raise exception 'অনুমতি নেই';
    end if;
  end if;

  if applying then
    new.status := 'pending';
    select p.status, p.created_by, p.verified_only into p_status, p_owner, p_verified
      from public.tuition_posts p where p.id = new.tuition_post_id;
    if p_status is distinct from 'approved' then
      raise exception 'এই পোস্টে এখন আবেদন করা যাচ্ছে না';
    end if;
    if p_owner = auth.uid() then
      raise exception 'নিজের পোস্টে আবেদন করা যায় না';
    end if;
    select t.verification_status, t.suspended into t_status, t_suspended
      from public.tutor_profiles t where t.id = new.tutor_profile_id;
    if t_suspended then
      raise exception 'আপনার টিউটর প্রোফাইল স্থগিত আছে';
    end if;
    if p_verified and t_status is distinct from 'verified' then
      raise exception 'এই পোস্টে শুধু ভেরিফায়েড টিউটর আবেদন করতে পারেন';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_tn_guard_application on public.tuition_applications;
create trigger trg_tn_guard_application before insert or update on public.tuition_applications
  for each row execute function public.tn_guard_application();

-- ---------- 4) বাংলা নোটিফিকেশন -----------------------------------
create or replace function public.tn_notify(p_user uuid, p_title text, p_body text, p_type text, p_link text)
returns void language sql security definer set search_path = public
as $$
  insert into public.tuition_notifications (user_id, title, body, type, link)
  select p_user, p_title, p_body, p_type, p_link where p_user is not null
$$;
revoke execute on function public.tn_notify(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public.notify_post_owner()
returns trigger language plpgsql security definer set search_path = public
as $$
declare owner uuid; ttl text;
begin
  if tg_op = 'UPDATE' and not (old.status = 'withdrawn' and new.status = 'pending') then return new; end if;
  select created_by, title into owner, ttl from public.tuition_posts where id = new.tuition_post_id;
  perform public.tn_notify(owner, 'নতুন আবেদন এসেছে', '“' || ttl || '” পোস্টে একজন টিউটর আবেদন করেছেন।',
                           'application', '#dashboard/applications');
  return new;
end $$;
drop trigger if exists trg_notify_post_owner on public.tuition_applications;
create trigger trg_notify_post_owner after insert or update on public.tuition_applications
  for each row execute function public.notify_post_owner();

create or replace function public.notify_tutor_status()
returns trigger language plpgsql security definer set search_path = public
as $$
declare tutor_user uuid; owner uuid; ttl text;
begin
  if new.status is not distinct from old.status or new.status = 'pending' then return new; end if;
  select user_id into tutor_user from public.tutor_profiles where id = new.tutor_profile_id;
  select created_by, title into owner, ttl from public.tuition_posts where id = new.tuition_post_id;
  if new.status = 'withdrawn' then
    perform public.tn_notify(owner, 'আবেদন প্রত্যাহার', '“' || ttl || '” পোস্টের একটি আবেদন তুলে নেওয়া হয়েছে।',
                             'application_status', '#dashboard/applications');
  else
    perform public.tn_notify(tutor_user,
      case new.status when 'shortlisted' then 'আপনি শর্টলিস্টে আছেন'
                      when 'accepted' then 'আপনার আবেদন গৃহীত হয়েছে'
                      else 'আবেদন গৃহীত হয়নি' end,
      'পোস্ট: “' || ttl || '”', 'application_status', '#dashboard/applications');
  end if;
  return new;
end $$;
drop trigger if exists trg_notify_tutor_status on public.tuition_applications;
create trigger trg_notify_tutor_status after update on public.tuition_applications
  for each row execute function public.notify_tutor_status();

create or replace function public.tn_notify_verification()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.verification_status is distinct from old.verification_status
     and new.verification_status in ('verified', 'rejected') then
    perform public.tn_notify(new.user_id,
      case new.verification_status when 'verified' then 'অভিনন্দন! আপনি ভেরিফায়েড টিউটর' else 'ভেরিফিকেশন হয়নি' end,
      case new.verification_status when 'verified' then 'আপনার প্রোফাইলে এখন নীল ব্যাজ দেখাবে।'
           else 'তথ্য ও ডকুমেন্ট ঠিক করে আবার আবেদন করুন।' end,
      'verification', '#dashboard/profile');
  end if;
  return new;
end $$;
drop trigger if exists trg_tn_notify_verification on public.tutor_profiles;
create trigger trg_tn_notify_verification after update on public.tutor_profiles
  for each row execute function public.tn_notify_verification();

create or replace function public.tn_notify_moderation()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.status is distinct from old.status and new.status in ('approved', 'rejected')
     and auth.uid() is distinct from new.created_by then
    perform public.tn_notify(new.created_by,
      case new.status when 'approved' then 'পোস্ট প্রকাশিত হয়েছে' else 'পোস্ট অনুমোদন পায়নি' end,
      '“' || new.title || '”', 'post_moderation', '#dashboard/posts');
  end if;
  return new;
end $$;
drop trigger if exists trg_tn_notify_moderation on public.tuition_posts;
create trigger trg_tn_notify_moderation after update on public.tuition_posts
  for each row execute function public.tn_notify_moderation();

-- ---------- 5) ওয়েবসাইটের জন্য ফাংশন --------------------------------
create or replace function public.tn_ready() returns int language sql stable as $$ select 1 $$;

-- ভেরিফায়েড টিউটরদের পাবলিক তথ্য (ফোন ও ডকুমেন্ট কখনোই যায় না)
create or replace function public.tn_tutors(
  p_search text default null, p_limit int default 24, p_offset int default 0, p_id uuid default null)
returns table (
  id uuid, full_name text, institution text, department text, experience numeric, subjects text,
  areas text, class_levels text, teaching_mode text, expected_salary text, bio text,
  photo_path text, featured boolean, verified_at timestamptz, created_at timestamptz, matches bigint)
language sql stable security definer set search_path = public
as $$
  select t.id, t.full_name::text, t.institution::text, t.department::text, t.experience::numeric, t.subjects::text,
         t.areas::text, t.class_levels::text, t.teaching_mode::text, t.expected_salary::text, t.bio::text,
         t.photo_path::text, t.featured, t.verified_at, t.created_at,
         (select count(*) from public.tuition_applications a
           where a.tutor_profile_id = t.id and a.status = 'accepted')
    from public.tutor_profiles t
   where t.verification_status = 'verified' and not t.suspended
     and (p_id is null or t.id = p_id)
     and (coalesce(trim(p_search), '') = ''
          or position(lower(trim(p_search)) in lower(concat_ws(' ',
               t.full_name, t.subjects, t.institution, t.department, t.areas, t.class_levels))) > 0)
   order by t.featured desc, t.verified_at desc nulls last, t.created_at desc
   limit least(greatest(coalesce(p_limit, 24), 1), 60) offset greatest(coalesce(p_offset, 0), 0)
$$;

create or replace function public.tn_stats() returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'posts',        (select count(*) from public.tuition_posts where status = 'approved'),
    'tutors',       (select count(*) from public.tutor_profiles where verification_status = 'verified' and not suspended),
    'applications', (select count(*) from public.tuition_applications),
    'matches',      (select count(*) from public.tuition_applications where status = 'accepted'))
$$;

create or replace function public.tn_applicant_counts(p_ids uuid[])
returns table (post_id uuid, total bigint)
language sql stable security definer set search_path = public
as $$
  select a.tuition_post_id, count(*)
    from public.tuition_applications a
    join public.tuition_posts p on p.id = a.tuition_post_id
   where a.tuition_post_id = any (p_ids) and a.status <> 'withdrawn'
     and (p.status = 'approved' or p.created_by = auth.uid() or public.is_admin())
   group by a.tuition_post_id
$$;

create or replace function public.tn_post_contact(p_id uuid)
returns table (title text, contact text, address text)
language sql stable security definer set search_path = public
as $$
  select p.title::text,
         coalesce(to_jsonb(p) ->> 'contact_phone', to_jsonb(p) ->> 'contact'),
         p.address::text
    from public.tuition_posts p
   where p.id = p_id and (p.created_by = auth.uid() or public.is_admin())
$$;

-- আমার পোস্টে আসা আবেদন (টিউটরের ফোন দেওয়া হয় না)
create or replace function public.tn_received_applications() returns jsonb
language sql stable security definer set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', a.id, 'status', a.status, 'message', a.message, 'created_at', a.created_at,
           'post', jsonb_build_object('id', p.id, 'title', p.title, 'salary', p.salary, 'status', p.status),
           'tutor', jsonb_build_object('id', t.id, 'full_name', t.full_name, 'institution', t.institution,
                     'experience', t.experience, 'subjects', t.subjects, 'areas', t.areas,
                     'photo_path', t.photo_path,
                     'verified', t.verification_status = 'verified' and not t.suspended)
         ) order by a.created_at desc), '[]'::jsonb)
    from public.tuition_applications a
    join public.tuition_posts p on p.id = a.tuition_post_id
    join public.tutor_profiles t on t.id = a.tutor_profile_id
   where p.created_by = auth.uid()
$$;

create or replace function public.tn_my_applications() returns jsonb
language sql stable security definer set search_path = public
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', a.id, 'status', a.status, 'message', a.message, 'created_at', a.created_at,
           'post', jsonb_build_object('id', p.id, 'title', p.title, 'salary', p.salary, 'status', p.status,
                     'category', p.category, 'area', p.area)
         ) order by a.created_at desc), '[]'::jsonb)
    from public.tuition_applications a
    join public.tuition_posts p on p.id = a.tuition_post_id
    join public.tutor_profiles t on t.id = a.tutor_profile_id
   where t.user_id = auth.uid()
$$;

revoke execute on function public.tn_post_contact(uuid), public.tn_received_applications(),
  public.tn_my_applications() from public, anon;
grant execute on function public.tn_post_contact(uuid), public.tn_received_applications(),
  public.tn_my_applications() to authenticated;
grant execute on function public.tn_ready(), public.tn_tutors(text, int, int, uuid), public.tn_stats(),
  public.tn_applicant_counts(uuid[]), public.is_admin() to anon, authenticated;

-- ---------- 6) Storage: প্রোফাইল ছবি (পাবলিক) + ডকুমেন্ট (প্রাইভেট) ------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tutor-photos', 'tutor-photos', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tuition-docs', 'tuition-docs', false, 5242880, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists tn_photo_insert on storage.objects;
create policy tn_photo_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'tutor-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists tn_photo_read on storage.objects;
create policy tn_photo_read on storage.objects for select to authenticated
  using (bucket_id = 'tutor-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));
drop policy if exists tn_photo_delete on storage.objects;
create policy tn_photo_delete on storage.objects for delete to authenticated
  using (bucket_id = 'tutor-photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

drop policy if exists "tutor uploads own docs" on storage.objects;
create policy "tutor uploads own docs" on storage.objects for insert to authenticated
  with check (bucket_id = 'tuition-docs' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "tutor reads own docs" on storage.objects;
create policy "tutor reads own docs" on storage.objects for select to authenticated
  using (bucket_id = 'tuition-docs' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "admin reads all docs" on storage.objects;
create policy "admin reads all docs" on storage.objects for select to authenticated
  using (bucket_id = 'tuition-docs' and public.is_admin());

commit;

notify pgrst, 'reload schema';

select 'Tuition Hub migration সফল ✅' as result;
