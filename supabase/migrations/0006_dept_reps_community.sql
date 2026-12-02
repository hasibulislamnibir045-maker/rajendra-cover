-- ============================================================
-- 0006_dept_reps_community.sql
-- বিভাগ প্রতিনিধি (Dept Rep) + বিভাগভিত্তিক বুকশেলফ + কমিউনিটি/গ্রুপ লিংক
--   * অ্যাডমিন ইমেইল দিয়ে বিভাগের রিপ ঠিক করবে
--   * রিপ শুধু নিজের বিভাগের বই/নোট/সিলেবাস/প্রশ্ন আপলোড ও মুছতে পারবে
--   * কমিউনিটি লিংক (Facebook Page/Group, Messenger, WhatsApp…) অ্যাডমিন বা বিভাগের রিপ দেবে
-- নিরাপদে বারবার RUN করা যায়। আগে 0005 চালানো থাকতে হবে (is_admin() লাগবে)।
-- ============================================================
begin;

do $$
begin
  if to_regprocedure('public.is_admin()') is null then
    raise exception 'থামানো হলো: আগে 0005_hub_campaigns.sql RUN করুন (is_admin() ফাংশন নেই)।';
  end if;
  if to_regclass('public.resources') is null then
    raise exception 'থামানো হলো: public.resources টেবিল নেই। সঠিক Supabase প্রজেক্টে চালাচ্ছেন কিনা দেখুন।';
  end if;
end $$;

-- ---------- বিভাগ প্রতিনিধি ----------
create table if not exists public.dept_reps (
  id uuid primary key default gen_random_uuid(),
  dept text not null check (char_length(dept) between 2 and 80),
  email text not null check (email = lower(email) and char_length(email) between 5 and 120),
  name text check (name is null or char_length(name) <= 80),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  unique (dept, email)
);

create or replace function public.is_rep(d text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.dept_reps r
    where r.dept = d and r.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
$$;
grant execute on function public.is_rep(text) to anon, authenticated;

create or replace function public.is_any_rep()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.dept_reps r
    where r.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
$$;
grant execute on function public.is_any_rep() to anon, authenticated;

alter table public.dept_reps enable row level security;
revoke all on public.dept_reps from anon, authenticated;
grant select, insert, update, delete on public.dept_reps to authenticated;

drop policy if exists dept_reps_read on public.dept_reps;
create policy dept_reps_read on public.dept_reps for select to authenticated
  using (public.is_admin() or email = lower(coalesce(auth.jwt() ->> 'email', '')));
drop policy if exists dept_reps_ins on public.dept_reps;
create policy dept_reps_ins on public.dept_reps for insert to authenticated with check (public.is_admin());
drop policy if exists dept_reps_upd on public.dept_reps;
create policy dept_reps_upd on public.dept_reps for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists dept_reps_del on public.dept_reps;
create policy dept_reps_del on public.dept_reps for delete to authenticated using (public.is_admin());

-- সবাই শুধু বিভাগ + নাম দেখবে (ইমেইল নয়)
create or replace view public.hub_rep_names as select dept, name from public.dept_reps;
grant select on public.hub_rep_names to anon, authenticated;

-- ---------- রিসোর্স: রিপ নিজের বিভাগেরটা যোগ/মুছতে পারবে ----------
alter table public.resources add column if not exists author text;

drop policy if exists res_rep_ins on public.resources;
create policy res_rep_ins on public.resources for insert to authenticated with check (public.is_rep(dept));
drop policy if exists res_rep_upd on public.resources;
create policy res_rep_upd on public.resources for update to authenticated using (public.is_rep(dept)) with check (public.is_rep(dept));
drop policy if exists res_rep_del on public.resources;
create policy res_rep_del on public.resources for delete to authenticated using (public.is_rep(dept));
grant select on public.resources to anon, authenticated;
grant insert, update, delete on public.resources to authenticated;

-- ---------- কমিউনিটি লিংক ----------
create table if not exists public.hub_groups (
  id uuid primary key default gen_random_uuid(),
  scope text not null default 'college' check (scope in ('college', 'dept')),
  dept text check (dept is null or char_length(dept) <= 80),
  platform text not null default 'other'
    check (platform in ('facebook_page', 'facebook_group', 'messenger', 'whatsapp', 'telegram', 'youtube', 'other')),
  title text not null check (char_length(title) between 2 and 90),
  description text check (description is null or char_length(description) <= 160),
  url text not null check (url ~* '^https://[^[:space:]"''<>]+$' and char_length(url) <= 500),
  sort int not null default 0,
  active boolean not null default true,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check ((scope = 'college' and dept is null) or (scope = 'dept' and dept is not null))
);
alter table public.hub_groups enable row level security;
revoke all on public.hub_groups from anon, authenticated;
grant select on public.hub_groups to anon;
grant select, insert, update, delete on public.hub_groups to authenticated;

drop policy if exists hub_groups_read on public.hub_groups;
create policy hub_groups_read on public.hub_groups for select
  using (active or public.is_admin() or (scope = 'dept' and public.is_rep(dept)));
drop policy if exists hub_groups_ins on public.hub_groups;
create policy hub_groups_ins on public.hub_groups for insert to authenticated
  with check (public.is_admin() or (scope = 'dept' and public.is_rep(dept)));
drop policy if exists hub_groups_upd on public.hub_groups;
create policy hub_groups_upd on public.hub_groups for update to authenticated
  using (public.is_admin() or (scope = 'dept' and public.is_rep(dept)))
  with check (public.is_admin() or (scope = 'dept' and public.is_rep(dept)));
drop policy if exists hub_groups_del on public.hub_groups;
create policy hub_groups_del on public.hub_groups for delete to authenticated
  using (public.is_admin() or (scope = 'dept' and public.is_rep(dept)));

-- ---------- ফাইল আপলোড (PDF, ছবি, Word/PPT): সবাই দেখবে, অ্যাডমিন ও রিপ আপলোড করবে ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resources', 'resources', true, 26214400, array[
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/epub+zip'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists hub_res_file_ins on storage.objects;
create policy hub_res_file_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'resources' and (public.is_admin() or public.is_any_rep()));
drop policy if exists hub_res_file_del on storage.objects;
create policy hub_res_file_del on storage.objects for delete to authenticated
  using (bucket_id = 'resources' and (public.is_admin() or public.is_any_rep()));

commit;

notify pgrst, 'reload schema';

select 'বিভাগ রিপ, বুকশেলফ ও কমিউনিটি চালু হয়েছে ✅  অ্যাডমিন প্যানেল → রিপ / কমিউনিটি' as result;
