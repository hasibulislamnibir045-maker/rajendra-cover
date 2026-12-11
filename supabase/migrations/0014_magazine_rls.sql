-- =============================================================
-- 0014_magazine_rls.sql
-- Rajendra Magazine — Phase 3a: RLS policy, column grant, storage bucket
--
-- আগে 0013 (এবং Student Hub-এর 0004/0005 — public.is_admin() লাগবে) চালানো থাকতে হবে।
-- বারবার চালানো যাবে। কোনো ডাটা মোছে না।
--
-- নিয়ম:
--   * counter / স্ট্যাটাস / স্লাগ — কেউ সরাসরি লিখতে পারে না; শুধু 0015-এর SECURITY DEFINER ফাংশন
--   * লেখা, লেখক, ভিউ, কমেন্ট, কমপ্লিমেন্ট লেখার অধিকার ফাংশন/Edge Function-এর
--   * অ্যাডমিন = public.is_admin() (profiles.is_admin), জুরি = magazine_jury_members (সক্রিয়)
-- =============================================================

begin;

do $$
begin
  if to_regclass('public.magazine_writings') is null then
    raise exception 'আগে 0013_magazine_core.sql RUN করুন।';
  end if;
  if to_regprocedure('public.is_admin()') is null then
    raise exception 'থামানো হলো: public.is_admin() নেই। আগে Student Hub-এর 0004/0005 migration চালান।';
  end if;
end $$;

-- ---------- 1) ভূমিকা-যাচাই ফাংশন ------------------------------------
create or replace function public.mg_is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select coalesce(public.is_admin(), false) $$;

create or replace function public.mg_is_jury()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.magazine_jury_members j where j.user_id = auth.uid() and j.is_active) $$;

create or replace function public.mg_my_author_id()
returns uuid language sql stable security definer set search_path = public
as $$ select a.id from public.magazine_authors a where a.user_id = auth.uid() $$;

create or replace function public.mg_my_jury_id()
returns uuid language sql stable security definer set search_path = public
as $$ select j.id from public.magazine_jury_members j where j.user_id = auth.uid() and j.is_active $$;

-- ব্লক করা ব্যবহারকারী (profiles.is_blocked থাকলে) কিছু লিখতে পারবে না
create or replace function public.mg_not_blocked()
returns boolean language sql stable security definer set search_path = public
as $$ select not coalesce((select (to_jsonb(p) ->> 'is_blocked')::boolean from public.profiles p where p.id = auth.uid()), false) $$;

grant execute on function public.mg_is_admin(), public.mg_is_jury(), public.mg_my_author_id(),
  public.mg_my_jury_id(), public.mg_not_blocked() to anon, authenticated;

-- ---------- 2) পুরনো magazine policy সরানো (re-runnable) -----------------
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies
           where schemaname = 'public' and tablename like 'magazine\_%'
  loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- ---------- 3) Grant (টেবিল/কলাম লেভেল) --------------------------------
-- পাবলিক পাঠ: কলাম-লিস্ট ছাড়া সরাসরি select দিলে নতুন কলাম আপনা-আপনি খুলে যায়; তাই ফাঁকা রাখি না।
grant select on public.magazine_categories, public.magazine_badges, public.magazine_author_badges,
  public.magazine_awards, public.magazine_award_categories, public.magazine_award_winners,
  public.magazine_weekly_results, public.magazine_weekly_archive, public.magazine_settings,
  public.magazine_authors, public.magazine_writings, public.magazine_writing_images to anon, authenticated;
-- কমেন্ট/কমপ্লিমেন্টে ip_hash পাবলিক API-তে খুলে দেওয়া হয় না (কলাম-লেভেল grant)
grant select (id, writing_id, parent_id, user_id, guest_name, body, status, created_at, updated_at)
  on public.magazine_comments to anon, authenticated;
grant select (id, writing_id, user_id, guest_name, kind, message, status, created_at)
  on public.magazine_compliments to anon, authenticated;

-- লগইন করা ব্যবহারকারী
grant select on public.magazine_loves, public.magazine_notifications, public.magazine_certificates,
  public.magazine_reports, public.magazine_jury_members, public.magazine_jury_evaluations,
  public.magazine_nominations to authenticated;

grant insert (writing_id, user_id) on public.magazine_loves to authenticated;             -- is_valid নয়
grant delete on public.magazine_loves to authenticated;
grant insert (reporter_id, target_type, target_id, reason, details) on public.magazine_reports to authenticated;
grant update (is_read) on public.magazine_notifications to authenticated;
grant update (display_name, bio, photo_path, department, session) on public.magazine_authors to authenticated;
grant insert (writing_id, path, caption, sort_order, uploaded_by) on public.magazine_writing_images to authenticated;
grant delete on public.magazine_writing_images to authenticated;

-- জুরি (policy দিয়ে সীমিত)
grant insert (writing_id, jury_id, creativity, language_score, originality, literary_quality, presentation, private_comment, status)
  on public.magazine_jury_evaluations to authenticated;
grant update (creativity, language_score, originality, literary_quality, presentation, private_comment, status)
  on public.magazine_jury_evaluations to authenticated;
grant insert (award_category_id, author_id, writing_id, nominated_by, source, status, private_note)
  on public.magazine_nominations to authenticated;
grant update (status, private_note) on public.magazine_nominations to authenticated;

-- অ্যাডমিন-লিখনযোগ্য কনফিগ টেবিল (policy শুধু is_admin() কে দেয়)
grant insert, update, delete on public.magazine_categories, public.magazine_badges, public.magazine_author_badges,
  public.magazine_awards, public.magazine_award_categories, public.magazine_award_winners,
  public.magazine_certificates, public.magazine_jury_members, public.magazine_settings,
  public.magazine_weekly_results to authenticated;
grant delete on public.magazine_nominations to authenticated;
grant update on public.magazine_reports to authenticated;
grant insert on public.magazine_weekly_archive to authenticated;
grant select on public.magazine_views to authenticated;  -- policy: শুধু অ্যাডমিন

-- ---------- 4) Policy --------------------------------------------------
-- ক্যাটাগরি
create policy mg_cat_read  on public.magazine_categories for select using (is_active or public.mg_is_admin());
create policy mg_cat_admin on public.magazine_categories for all to authenticated using (public.mg_is_admin()) with check (public.mg_is_admin());

-- লেখক: সবাই পড়বে (ব্লক করা বাদে); নিজের প্রোফাইল (বায়ো/ছবি) নিজে বদলাবে
create policy mg_auth_read  on public.magazine_authors for select using (not is_blocked or user_id = auth.uid() or public.mg_is_admin());
create policy mg_auth_own   on public.magazine_authors for update to authenticated
  using (user_id = auth.uid() and public.mg_not_blocked()) with check (user_id = auth.uid());
create policy mg_auth_admin on public.magazine_authors for all to authenticated using (public.mg_is_admin()) with check (public.mg_is_admin());

-- লেখা: প্রকাশিত সবাই; নিজেরটা; জুরি জমা-পরবর্তী সব; অ্যাডমিন সব। লেখা/স্ট্যাটাস শুধু ফাংশনে।
create policy mg_wr_public on public.magazine_writings for select using (status = 'published');
create policy mg_wr_own    on public.magazine_writings for select to authenticated using (author_id = public.mg_my_author_id());
create policy mg_wr_jury   on public.magazine_writings for select to authenticated
  using (public.mg_is_jury() and status in ('submitted','under_review','approved','published'));
create policy mg_wr_admin  on public.magazine_writings for select to authenticated using (public.mg_is_admin());

-- লেখার ছবি
create policy mg_img_read on public.magazine_writing_images for select using (
  exists (select 1 from public.magazine_writings w where w.id = writing_id
          and (w.status = 'published' or w.author_id = public.mg_my_author_id() or public.mg_is_admin())));
create policy mg_img_own_ins on public.magazine_writing_images for insert to authenticated with check (
  uploaded_by = auth.uid() and exists (select 1 from public.magazine_writings w
    where w.id = writing_id and w.author_id = public.mg_my_author_id() and w.status in ('draft','rejected')));
create policy mg_img_own_del on public.magazine_writing_images for delete to authenticated using (
  public.mg_is_admin() or exists (select 1 from public.magazine_writings w
    where w.id = writing_id and w.author_id = public.mg_my_author_id() and w.status in ('draft','rejected')));

-- ভিউ: শুধু অ্যাডমিন পড়বে (লেখে শুধু Edge Function / service_role)
create policy mg_views_admin on public.magazine_views for select to authenticated using (public.mg_is_admin());

-- লাভ: নিজেরটা দেখবে/দেবে/সরাবে; শুধু প্রকাশিত লেখায়; ব্লক করা নয়
create policy mg_love_read  on public.magazine_loves for select to authenticated using (user_id = auth.uid() or public.mg_is_admin());
create policy mg_love_ins   on public.magazine_loves for insert to authenticated with check (
  user_id = auth.uid() and public.mg_not_blocked()
  and exists (select 1 from public.magazine_writings w where w.id = writing_id and w.status = 'published'));
create policy mg_love_del   on public.magazine_loves for delete to authenticated using (user_id = auth.uid() or public.mg_is_admin());

-- কমেন্ট / কমপ্লিমেন্ট: অনুমোদিত সবাই দেখবে; নিজেরটা (pending সহ); অ্যাডমিন সব। লেখা ফাংশনে।
create policy mg_cmt_read  on public.magazine_comments for select using (status = 'approved' or user_id = auth.uid() or public.mg_is_admin());
create policy mg_cmt_admin on public.magazine_comments for all to authenticated using (public.mg_is_admin()) with check (public.mg_is_admin());
create policy mg_cmp_read  on public.magazine_compliments for select using (status = 'approved' or user_id = auth.uid() or public.mg_is_admin());
create policy mg_cmp_admin on public.magazine_compliments for all to authenticated using (public.mg_is_admin()) with check (public.mg_is_admin());
grant insert, update, delete on public.magazine_comments, public.magazine_compliments to authenticated;  -- policy শুধু অ্যাডমিন

-- রিপোর্ট
create policy mg_rep_ins   on public.magazine_reports for insert to authenticated
  with check (reporter_id = auth.uid() and public.mg_not_blocked());
create policy mg_rep_admin on public.magazine_reports for all to authenticated using (public.mg_is_admin()) with check (public.mg_is_admin());

-- ব্যাজ
create policy mg_badge_read   on public.magazine_badges for select using (is_active or public.mg_is_admin());
create policy mg_badge_admin  on public.magazine_badges for all to authenticated using (public.mg_is_admin()) with check (public.mg_is_admin());
create policy mg_abadge_read  on public.magazine_author_badges for select using (true);
create policy mg_abadge_admin on public.magazine_author_badges for all to authenticated using (public.mg_is_admin()) with check (public.mg_is_admin());

-- সার্টিফিকেট: নিজের বা অ্যাডমিন; অন্যরা যাচাই করবে mg_verify_certificate(code) দিয়ে
create policy mg_cert_own   on public.magazine_certificates for select to authenticated
  using (author_id = public.mg_my_author_id() or public.mg_is_admin());
create policy mg_cert_admin on public.magazine_certificates for all to authenticated using (public.mg_is_admin()) with check (public.mg_is_admin());

-- সাপ্তাহিক ফল
create policy mg_wk_read  on public.magazine_weekly_results for select using (status = 'published' or public.mg_is_admin());
create policy mg_wk_admin on public.magazine_weekly_results for all to authenticated using (public.mg_is_admin()) with check (public.mg_is_admin());
create policy mg_wka_read on public.magazine_weekly_archive for select using (true);
create policy mg_wka_ins  on public.magazine_weekly_archive for insert to authenticated with check (public.mg_is_admin());

-- জুরি বোর্ড
create policy mg_jury_self  on public.magazine_jury_members for select to authenticated using (user_id = auth.uid() or public.mg_is_admin());
create policy mg_jury_admin on public.magazine_jury_members for all to authenticated using (public.mg_is_admin()) with check (public.mg_is_admin());

create policy mg_eval_read on public.magazine_jury_evaluations for select to authenticated
  using (jury_id = public.mg_my_jury_id() or public.mg_is_admin());
create policy mg_eval_ins  on public.magazine_jury_evaluations for insert to authenticated with check (
  jury_id = public.mg_my_jury_id()
  and exists (select 1 from public.magazine_writings w where w.id = writing_id and w.status in ('submitted','under_review','approved','published')));
-- জমা (submitted) দেওয়া মূল্যায়ন আর বদলানো যায় না
create policy mg_eval_upd  on public.magazine_jury_evaluations for update to authenticated
  using (jury_id = public.mg_my_jury_id() and status = 'draft') with check (jury_id = public.mg_my_jury_id());

-- মনোনয়ন (ব্যক্তিগত নোট আছে বলে শুধু জুরি/অ্যাডমিন); পাবলিক তালিকা ফাংশনে
create policy mg_nom_read  on public.magazine_nominations for select to authenticated using (public.mg_is_jury() or public.mg_is_admin());
create policy mg_nom_ins   on public.magazine_nominations for insert to authenticated
  with check ((public.mg_is_jury() and source = 'jury' and nominated_by = auth.uid()) or public.mg_is_admin());
create policy mg_nom_upd   on public.magazine_nominations for update to authenticated
  using (public.mg_is_admin() or (public.mg_is_jury() and nominated_by = auth.uid()))
  with check (public.mg_is_admin() or (public.mg_is_jury() and nominated_by = auth.uid()));
create policy mg_nom_del   on public.magazine_nominations for delete to authenticated using (public.mg_is_admin());

-- পুরস্কার
create policy mg_award_read  on public.magazine_awards for select using (status <> 'upcoming' or public.mg_is_admin());
create policy mg_award_admin on public.magazine_awards for all to authenticated using (public.mg_is_admin()) with check (public.mg_is_admin());
create policy mg_acat_read   on public.magazine_award_categories for select using (
  exists (select 1 from public.magazine_awards a where a.id = award_id and (a.status <> 'upcoming' or public.mg_is_admin())));
create policy mg_acat_admin  on public.magazine_award_categories for all to authenticated using (public.mg_is_admin()) with check (public.mg_is_admin());
create policy mg_win_read    on public.magazine_award_winners for select using (is_published or public.mg_is_admin());
create policy mg_win_admin   on public.magazine_award_winners for all to authenticated using (public.mg_is_admin()) with check (public.mg_is_admin());

-- নোটিফিকেশন: নিজেরটা
create policy mg_notif_read on public.magazine_notifications for select to authenticated using (user_id = auth.uid());
create policy mg_notif_mark on public.magazine_notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- সেটিংস: পাবলিক পড়া (গোপন কিছু রাখা হয় না); লেখা শুধু অ্যাডমিন
create policy mg_set_read  on public.magazine_settings for select using (true);
create policy mg_set_admin on public.magazine_settings for all to authenticated using (public.mg_is_admin()) with check (public.mg_is_admin());

-- ---------- 5) Storage ------------------------------------------------
-- লেখার কভার ও ছবি (পাবলিক পড়া; আপলোড শুধু নিজের ফোল্ডারে: <user_id>/...)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('magazine-covers', 'magazine-covers', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('magazine-avatars', 'magazine-avatars', true, 1048576, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- হোমপেজ ব্যানার (শুধু অ্যাডমিন আপলোড করবে)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('magazine-banners', 'magazine-banners', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

do $$
declare b text;
begin
  foreach b in array array['magazine-covers','magazine-avatars'] loop
    execute format('drop policy if exists %I on storage.objects', 'mg_' || b || '_ins');
    execute format('create policy %I on storage.objects for insert to authenticated with check (bucket_id = %L and ((storage.foldername(name))[1] = auth.uid()::text or public.mg_is_admin()))', 'mg_' || b || '_ins', b);
    execute format('drop policy if exists %I on storage.objects', 'mg_' || b || '_upd');
    execute format('create policy %I on storage.objects for update to authenticated using (bucket_id = %L and ((storage.foldername(name))[1] = auth.uid()::text or public.mg_is_admin()))', 'mg_' || b || '_upd', b);
    execute format('drop policy if exists %I on storage.objects', 'mg_' || b || '_del');
    execute format('create policy %I on storage.objects for delete to authenticated using (bucket_id = %L and ((storage.foldername(name))[1] = auth.uid()::text or public.mg_is_admin()))', 'mg_' || b || '_del', b);
  end loop;
end $$;

drop policy if exists mg_banners_ins on storage.objects;
create policy mg_banners_ins on storage.objects for insert to authenticated
  with check (bucket_id = 'magazine-banners' and public.mg_is_admin());
drop policy if exists mg_banners_upd on storage.objects;
create policy mg_banners_upd on storage.objects for update to authenticated
  using (bucket_id = 'magazine-banners' and public.mg_is_admin());
drop policy if exists mg_banners_del on storage.objects;
create policy mg_banners_del on storage.objects for delete to authenticated
  using (bucket_id = 'magazine-banners' and public.mg_is_admin());

commit;

notify pgrst, 'reload schema';

select 'Magazine RLS migration সফল ✅' as result;
