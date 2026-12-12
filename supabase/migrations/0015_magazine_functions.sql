-- =============================================================
-- 0015_magazine_functions.sql
-- Rajendra Magazine — Phase 3b: backend ফাংশন ও trigger
--
-- আগে 0013 ও 0014 চালানো থাকতে হবে। বারবার চালানো যাবে।
--
-- এখানে যা আছে:
--   * counter trigger  — views/loves/comments/compliments শুধু এগুলোই বদলায়
--   * লেখার workflow RPC — Draft → Submitted → Under Review → Approved → Published
--   * কমেন্ট/কমপ্লিমেন্ট/লাভ — spam ও rate-limit সহ
--   * mg_track_view()   — শুধু service_role (Edge Function) চালাতে পারে
--   * mg_trending(), mg_verify_certificate() — পাবলিক পাঠ
-- =============================================================

begin;

do $$
begin
  if to_regprocedure('public.mg_is_admin()') is null then
    raise exception 'আগে 0014_magazine_rls.sql RUN করুন।';
  end if;
end $$;

-- ---------- 1) অভ্যন্তরীণ সহায়ক (ক্লায়েন্ট চালাতে পারে না) -------------
create or replace function public.mg__strip_html(h text)
returns text language sql immutable as $$
  select btrim(regexp_replace(
           replace(replace(replace(regexp_replace(coalesce(h, ''), '<[^>]*>', ' ', 'g'), '&nbsp;', ' '), '&amp;', '&'), '&#39;', ''''),
           '\s+', ' ', 'g'))
$$;

-- সার্ভার-সাইড best-effort পরিষ্কার। (রেন্ডারের সময় ক্লায়েন্টে DOMPurify-ও চলবে — দুই স্তর।)
create or replace function public.mg__clean_html(h text)
returns text language plpgsql immutable as $$
declare x text := coalesce(h, '');
begin
  x := regexp_replace(x, '<(script|style|iframe|object|embed|form|template)\y[^>]*?>.*?</\1\s*>', '', 'gi');
  x := regexp_replace(x, '<(script|style|iframe|object|embed|link|meta|base|form|template)\y[^>]*>', '', 'gi');
  x := regexp_replace(x, '\son[a-z]+\s*=\s*("[^"]*"|''[^'']*''|[^\s>]+)', '', 'gi');
  x := regexp_replace(x, '(href|src)\s*=\s*("|'')?\s*(javascript|data|vbscript):[^"''\s>]*', '\1="#"', 'gi');
  return x;
end $$;

create or replace function public.mg__notify(p_user uuid, p_type text, p_title text, p_body text default null, p_link text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null then return; end if;
  insert into public.magazine_notifications (user_id, type, title, body, link) values (p_user, p_type, p_title, p_body, p_link);
end $$;

create or replace function public.mg__sync_author_stats(p_author uuid)
returns void language sql security definer set search_path = public as $$
  update public.magazine_authors a set
    writings_count    = (select count(*) from public.magazine_writings w where w.author_id = a.id and w.status = 'published'),
    total_views       = coalesce((select sum(views_count)       from public.magazine_writings w where w.author_id = a.id and w.status = 'published'), 0),
    total_loves       = coalesce((select sum(loves_count)       from public.magazine_writings w where w.author_id = a.id and w.status = 'published'), 0),
    total_comments    = coalesce((select sum(comments_count)    from public.magazine_writings w where w.author_id = a.id and w.status = 'published'), 0),
    total_compliments = coalesce((select sum(compliments_count) from public.magazine_writings w where w.author_id = a.id and w.status = 'published'), 0)
  where a.id = p_author
$$;

create or replace function public.mg__recount_writing(p_writing uuid)
returns void language plpgsql security definer set search_path = public as $$
declare aid uuid;
begin
  update public.magazine_writings w set
    loves_count       = (select count(*) from public.magazine_loves l where l.writing_id = w.id and l.is_valid),
    comments_count    = (select count(*) from public.magazine_comments c where c.writing_id = w.id and c.status = 'approved'),
    compliments_count = (select count(*) from public.magazine_compliments c where c.writing_id = w.id and c.status = 'approved')
  where w.id = p_writing returning author_id into aid;
  if aid is not null then perform public.mg__sync_author_stats(aid); end if;
end $$;

-- ---------- 2) Trigger -------------------------------------------------
-- updated_at শুধু আসল সম্পাদনায় বদলাবে, counter বদলালে নয়
drop trigger if exists trg_magazine_writings_touch on public.magazine_writings;
create trigger trg_magazine_writings_touch
  before update of title, slug, excerpt, content_html, content_text, language, cover_path, category_id, department, session, status
  on public.magazine_writings for each row execute function public.mg_touch();
drop trigger if exists trg_magazine_authors_touch on public.magazine_authors;
create trigger trg_magazine_authors_touch
  before update of display_name, bio, photo_path, department, session, kind, is_blocked
  on public.magazine_authors for each row execute function public.mg_touch();

create or replace function public.mg__t_writing_author()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then perform public.mg__sync_author_stats(old.author_id); return old; end if;
  perform public.mg__sync_author_stats(new.author_id);
  return new;
end $$;
drop trigger if exists trg_mg_writing_author on public.magazine_writings;
create trigger trg_mg_writing_author after insert or delete or update of status on public.magazine_writings
  for each row execute function public.mg__t_writing_author();

-- লাভ: একজন ১০ মিনিটে ৩০টির বেশি দিতে পারবে না; নিজের লেখায় লাভ র‍্যাংকিংয়ে ধরা হয় না
create or replace function public.mg__t_love_before()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.magazine_loves l where l.user_id = new.user_id and l.created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'অনেক দ্রুত লাভ দেওয়া হচ্ছে — একটু পরে চেষ্টা করুন';
  end if;
  if exists (select 1 from public.magazine_writings w join public.magazine_authors a on a.id = w.author_id
             where w.id = new.writing_id and a.user_id = new.user_id) then
    new.is_valid := false;
  end if;
  return new;
end $$;
drop trigger if exists trg_mg_love_before on public.magazine_loves;
create trigger trg_mg_love_before before insert on public.magazine_loves
  for each row execute function public.mg__t_love_before();

create or replace function public.mg__t_recount()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then perform public.mg__recount_writing(old.writing_id); return old; end if;
  perform public.mg__recount_writing(new.writing_id);
  if tg_op = 'UPDATE' and old.writing_id is distinct from new.writing_id then perform public.mg__recount_writing(old.writing_id); end if;
  return new;
end $$;
drop trigger if exists trg_mg_recount on public.magazine_loves;
create trigger trg_mg_recount after insert or delete or update of is_valid on public.magazine_loves
  for each row execute function public.mg__t_recount();
drop trigger if exists trg_mg_recount on public.magazine_comments;
create trigger trg_mg_recount after insert or delete or update of status on public.magazine_comments
  for each row execute function public.mg__t_recount();
drop trigger if exists trg_mg_recount on public.magazine_compliments;
create trigger trg_mg_recount after insert or delete or update of status on public.magazine_compliments
  for each row execute function public.mg__t_recount();

create or replace function public.mg__t_view()
returns trigger language plpgsql security definer set search_path = public as $$
declare first_time boolean; aid uuid;
begin
  if not new.counted then return new; end if;
  first_time := not exists (select 1 from public.magazine_views v
                            where v.writing_id = new.writing_id and v.visitor_key = new.visitor_key and v.counted and v.id <> new.id);
  update public.magazine_writings w
     set views_count = w.views_count + 1,
         unique_readers = w.unique_readers + case when first_time then 1 else 0 end
   where w.id = new.writing_id returning author_id into aid;
  if aid is not null then perform public.mg__sync_author_stats(aid); end if;
  return new;
end $$;
drop trigger if exists trg_mg_view on public.magazine_views;
create trigger trg_mg_view after insert on public.magazine_views
  for each row execute function public.mg__t_view();

-- ---------- 3) লেখক ও লেখা (RPC) ----------------------------------------
create or replace function public.mg_ensure_author()
returns public.magazine_authors language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); a public.magazine_authors; p jsonb;
begin
  if uid is null then raise exception 'লগইন করুন'; end if;
  select * into a from public.magazine_authors where user_id = uid;
  if found then return a; end if;
  if not public.mg_not_blocked() then raise exception 'আপনার অ্যাকাউন্ট ব্লক করা আছে'; end if;
  select to_jsonb(x) into p from public.profiles x where x.id = uid;
  insert into public.magazine_authors (user_id, display_name, department, session, kind)
  values (uid,
          left(coalesce(nullif(btrim(p ->> 'full_name'), ''), split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1), 'Reader'), 80),
          nullif(btrim(p ->> 'department'), ''), nullif(btrim(p ->> 'session'), ''),
          case when nullif(btrim(p ->> 'department'), '') is null then 'guest' else 'student' end)
  on conflict (user_id) do update set user_id = excluded.user_id
  returning * into a;
  return a;
end $$;

create or replace function public.mg_save_writing(
  p_id uuid, p_title text, p_category uuid, p_content_html text, p_excerpt text default null,
  p_language text default 'bn', p_cover_path text default null, p_department text default null, p_session text default null)
returns public.magazine_writings language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid(); adm boolean := public.mg_is_admin();
  a public.magazine_authors; w public.magazine_writings;
  html text; txt text; mins int; ttl text := btrim(coalesce(p_title, ''));
begin
  if uid is null then raise exception 'লগইন করুন'; end if;
  if not public.mg_not_blocked() then raise exception 'আপনার অ্যাকাউন্ট ব্লক করা আছে'; end if;
  if char_length(ttl) < 3 or char_length(ttl) > 200 then raise exception 'শিরোনাম ৩ থেকে ২০০ অক্ষরের মধ্যে দিন'; end if;
  if p_language not in ('bn','en','mixed') then raise exception 'ভাষা সঠিক নয়'; end if;
  if p_category is not null and not exists (select 1 from public.magazine_categories c where c.id = p_category and c.is_active) then
    raise exception 'ক্যাটাগরি সঠিক নয়';
  end if;
  html := public.mg__clean_html(p_content_html);
  txt  := public.mg__strip_html(html);
  if char_length(html) > 200000 then raise exception 'লেখা অনেক বড় — ছোট করুন'; end if;
  mins := greatest(1, ceil(coalesce(array_length(regexp_split_to_array(nullif(txt, ''), '\s+'), 1), 0) / 200.0)::int);

  if p_id is null then
    a := public.mg_ensure_author();
    if p_cover_path is not null and not adm and split_part(p_cover_path, '/', 1) <> uid::text then raise exception 'কভার ছবির পথ সঠিক নয়'; end if;
    insert into public.magazine_writings (author_id, category_id, title, excerpt, content_html, content_text, language, cover_path,
                                          department, session, reading_minutes)
    values (a.id, p_category, ttl, nullif(left(btrim(coalesce(p_excerpt, '')), 300), ''), html, txt, p_language, p_cover_path,
            coalesce(nullif(btrim(p_department), ''), a.department), coalesce(nullif(btrim(p_session), ''), a.session), mins)
    returning * into w;
    return w;
  end if;

  select * into w from public.magazine_writings where id = p_id for update;
  if not found then raise exception 'লেখাটি পাওয়া যায়নি'; end if;
  select * into a from public.magazine_authors where id = w.author_id;
  if not adm then
    if a.user_id <> uid then raise exception 'এই লেখা সম্পাদনার অনুমতি নেই'; end if;
    if w.status not in ('draft','rejected') then raise exception 'জমা দেওয়া লেখা সম্পাদনা করা যায় না — আগে প্রত্যাহার করুন'; end if;
    if p_cover_path is not null and split_part(p_cover_path, '/', 1) <> uid::text then raise exception 'কভার ছবির পথ সঠিক নয়'; end if;
  end if;
  update public.magazine_writings set
    title = ttl, category_id = p_category, content_html = html, content_text = txt, language = p_language,
    excerpt = nullif(left(btrim(coalesce(p_excerpt, '')), 300), ''), cover_path = p_cover_path,
    department = coalesce(nullif(btrim(p_department), ''), department), session = coalesce(nullif(btrim(p_session), ''), session),
    reading_minutes = mins
  where id = p_id returning * into w;
  return w;
end $$;

create or replace function public.mg_submit_writing(p_id uuid)
returns public.magazine_writings language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); w public.magazine_writings; a public.magazine_authors;
begin
  if uid is null then raise exception 'লগইন করুন'; end if;
  if not public.mg_not_blocked() then raise exception 'আপনার অ্যাকাউন্ট ব্লক করা আছে'; end if;
  select * into w from public.magazine_writings where id = p_id for update;
  if not found then raise exception 'লেখাটি পাওয়া যায়নি'; end if;
  select * into a from public.magazine_authors where id = w.author_id;
  if a.user_id <> uid then raise exception 'অনুমতি নেই'; end if;
  if w.status not in ('draft','rejected') then raise exception 'এই লেখা আগেই জমা দেওয়া হয়েছে'; end if;
  if w.category_id is null then raise exception 'জমা দেওয়ার আগে ক্যাটাগরি বাছাই করুন'; end if;
  if char_length(w.content_text) < 30 then raise exception 'লেখা খুব ছোট — আরও কিছু লিখুন'; end if;
  update public.magazine_writings set status = 'submitted', submitted_at = now(), reject_reason = null
   where id = p_id returning * into w;
  insert into public.magazine_notifications (user_id, type, title, body, link)
    select p.id, 'writing_status', 'নতুন লেখা জমা পড়েছে', w.title, '/magazine/admin?s=writings'
    from public.profiles p where coalesce((to_jsonb(p) ->> 'is_admin')::boolean, false);
  return w;
end $$;

create or replace function public.mg_withdraw_writing(p_id uuid)
returns public.magazine_writings language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); w public.magazine_writings;
begin
  select w2.* into w from public.magazine_writings w2 join public.magazine_authors a on a.id = w2.author_id
   where w2.id = p_id and a.user_id = uid for update of w2;
  if not found then raise exception 'লেখাটি পাওয়া যায়নি'; end if;
  if w.status <> 'submitted' then raise exception 'শুধু জমা দেওয়া (রিভিউ শুরু হয়নি) লেখা প্রত্যাহার করা যায়'; end if;
  update public.magazine_writings set status = 'draft', submitted_at = null where id = p_id returning * into w;
  return w;
end $$;

create or replace function public.mg_delete_draft(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.magazine_writings w using public.magazine_authors a
   where w.id = p_id and a.id = w.author_id and a.user_id = auth.uid() and w.status in ('draft','rejected');
  if not found then raise exception 'শুধু নিজের খসড়া বা প্রত্যাখ্যাত লেখা মোছা যায়'; end if;
end $$;

create or replace function public.mg_admin_set_status(p_id uuid, p_status text, p_reason text default null)
returns public.magazine_writings language plpgsql security definer set search_path = public as $$
declare w public.magazine_writings; ok boolean; au uuid;
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  select * into w from public.magazine_writings where id = p_id for update;
  if not found then raise exception 'লেখাটি পাওয়া যায়নি'; end if;
  ok := case p_status
    when 'under_review' then w.status = 'submitted'
    when 'approved'     then w.status in ('submitted','under_review')
    when 'published'    then w.status in ('approved','archived')
    when 'rejected'     then w.status in ('submitted','under_review','approved')
    when 'archived'     then w.status in ('published','approved','rejected')
    when 'draft'        then w.status in ('submitted','under_review','rejected','archived')
    else false end;
  if not ok then raise exception '% থেকে % করা যায় না', w.status, p_status; end if;
  if p_status = 'rejected' and char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'প্রত্যাখ্যানের কারণ লিখুন'; end if;

  update public.magazine_writings set
    status = p_status, reviewed_by = auth.uid(), reviewed_at = now(),
    published_at = case when p_status = 'published' then coalesce(published_at, now()) else published_at end,
    reject_reason = case when p_status = 'rejected' then btrim(p_reason) else null end,
    is_featured = case when p_status in ('archived','rejected','draft') then false else is_featured end
   where id = p_id returning * into w;

  select user_id into au from public.magazine_authors where id = w.author_id;
  perform public.mg__notify(au, 'writing_status',
    case p_status when 'published' then 'আপনার লেখা প্রকাশিত হয়েছে 🎉' when 'approved' then 'আপনার লেখা অনুমোদিত হয়েছে'
                  when 'rejected' then 'আপনার লেখা ফেরত এসেছে' when 'under_review' then 'আপনার লেখা রিভিউতে আছে'
                  else 'আপনার লেখার অবস্থা বদলেছে' end,
    case when p_status = 'rejected' then w.reject_reason else w.title end,
    case when p_status = 'published' then '/magazine/story/' || w.slug else '/magazine/me' end);
  return w;
end $$;

create or replace function public.mg_admin_feature(p_id uuid, p_featured boolean, p_order integer default null)
returns public.magazine_writings language plpgsql security definer set search_path = public as $$
declare w public.magazine_writings;
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  update public.magazine_writings set
    is_featured = p_featured, featured_order = case when p_featured then p_order else null end,
    featured_at = case when p_featured then now() else null end
   where id = p_id and status = 'published' returning * into w;
  if not found then raise exception 'শুধু প্রকাশিত লেখা ফিচার করা যায়'; end if;
  return w;
end $$;

create or replace function public.mg_admin_delete_writing(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  delete from public.magazine_writings where id = p_id;
  if not found then raise exception 'লেখাটি পাওয়া যায়নি'; end if;
end $$;

-- ---------- 4) লাভ / কমেন্ট / কমপ্লিমেন্ট --------------------------------
create or replace function public.mg_toggle_love(p_writing uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); loved boolean; cnt bigint;
begin
  if uid is null then raise exception 'লাভ দিতে লগইন করুন'; end if;
  if not public.mg_not_blocked() then raise exception 'আপনার অ্যাকাউন্ট ব্লক করা আছে'; end if;
  if not exists (select 1 from public.magazine_writings w where w.id = p_writing and w.status = 'published') then
    raise exception 'লেখাটি পাওয়া যায়নি';
  end if;
  delete from public.magazine_loves where writing_id = p_writing and user_id = uid;
  if found then loved := false;
  else insert into public.magazine_loves (writing_id, user_id) values (p_writing, uid); loved := true; end if;
  select loves_count into cnt from public.magazine_writings where id = p_writing;
  return jsonb_build_object('loved', loved, 'count', cnt);
end $$;

-- মূল কমেন্ট ফাংশন: শুধু service_role (Edge Function) ও নিচের wrapper চালাবে
create or replace function public.mg__add_comment(
  p_writing uuid, p_user uuid, p_guest_name text, p_body text, p_ip_hash text, p_parent uuid default null)
returns public.magazine_comments language plpgsql security definer set search_path = public as $$
declare
  b text := btrim(coalesce(p_body, '')); g text := nullif(btrim(coalesce(p_guest_name, '')), '');
  mod jsonb; maxlinks int; st text; rec public.magazine_comments; au uuid;
begin
  if p_user is null and g is null then raise exception 'আপনার নাম দিন'; end if;
  if char_length(b) < 1 or char_length(b) > 1500 then raise exception 'মন্তব্য ১ থেকে ১৫০০ অক্ষরের মধ্যে দিন'; end if;
  if not exists (select 1 from public.magazine_writings w where w.id = p_writing and w.status = 'published') then
    raise exception 'লেখাটি পাওয়া যায়নি';
  end if;
  select value into mod from public.magazine_settings where key = 'moderation';
  maxlinks := coalesce((mod ->> 'max_links_per_comment')::int, 1);
  if (select count(*) from regexp_matches(b, '(https?://|www\.)', 'gi')) > maxlinks then raise exception 'এত লিংক দেওয়া যাবে না'; end if;
  if b ~ '(.)\1{11,}' then raise exception 'মন্তব্যে একই অক্ষর অনেকবার দেওয়া যাবে না'; end if;
  if (select count(*) from public.magazine_comments c
       where c.created_at > now() - interval '2 minutes'
         and ((p_user is not null and c.user_id = p_user) or (p_user is null and c.ip_hash = p_ip_hash))) >= 5 then
    raise exception 'অনেক দ্রুত মন্তব্য হচ্ছে — একটু পরে চেষ্টা করুন';
  end if;
  if exists (select 1 from public.magazine_comments c
              where c.writing_id = p_writing and c.body = b and c.created_at > now() - interval '10 minutes'
                and ((p_user is not null and c.user_id = p_user) or (p_user is null and c.ip_hash = p_ip_hash))) then
    raise exception 'এই মন্তব্য আগেই করা হয়েছে';
  end if;
  if p_parent is not null and not exists (select 1 from public.magazine_comments c
        where c.id = p_parent and c.writing_id = p_writing and c.parent_id is null and c.status = 'approved') then
    raise exception 'যে মন্তব্যের উত্তর দিচ্ছেন সেটি পাওয়া যায়নি';
  end if;

  st := case when p_user is not null and coalesce(mod ->> 'comments', 'guests_pending') <> 'all_pending' then 'approved' else 'pending' end;
  insert into public.magazine_comments (writing_id, parent_id, user_id, guest_name, body, status, ip_hash)
  values (p_writing, p_parent, p_user, case when p_user is null then left(g, 60) end, b, st, p_ip_hash)
  returning * into rec;

  if st = 'approved' then
    select a.user_id into au from public.magazine_writings w join public.magazine_authors a on a.id = w.author_id where w.id = p_writing;
    if au is distinct from p_user then
      perform public.mg__notify(au, 'comment', 'আপনার লেখায় নতুন মন্তব্য', left(b, 120), '/magazine/story/' || (select slug from public.magazine_writings where id = p_writing));
    end if;
  end if;
  return rec;
end $$;

create or replace function public.mg_add_comment(p_writing uuid, p_body text, p_parent uuid default null)
returns public.magazine_comments language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'লগইন করুন'; end if;
  if not public.mg_not_blocked() then raise exception 'আপনার অ্যাকাউন্ট ব্লক করা আছে'; end if;
  return public.mg__add_comment(p_writing, auth.uid(), null, p_body, null, p_parent);
end $$;

create or replace function public.mg__add_compliment(
  p_writing uuid, p_user uuid, p_guest_name text, p_kind text, p_message text, p_ip_hash text)
returns public.magazine_compliments language plpgsql security definer set search_path = public as $$
declare
  g text := nullif(btrim(coalesce(p_guest_name, '')), ''); m text := nullif(btrim(coalesce(p_message, '')), '');
  mod jsonb; st text; rec public.magazine_compliments; au uuid;
begin
  if p_user is null and g is null then raise exception 'আপনার নাম দিন'; end if;
  if p_kind not in ('beautiful','inspiring','touching','brilliant','wow') then raise exception 'কমপ্লিমেন্টের ধরন সঠিক নয়'; end if;
  if m is not null and char_length(m) > 300 then raise exception 'বার্তা ৩০০ অক্ষরের বেশি হবে না'; end if;
  if m is not null and m ~ '(https?://|www\.)' then raise exception 'কমপ্লিমেন্টে লিংক দেওয়া যাবে না'; end if;
  if not exists (select 1 from public.magazine_writings w where w.id = p_writing and w.status = 'published') then
    raise exception 'লেখাটি পাওয়া যায়নি';
  end if;
  if (select count(*) from public.magazine_compliments c
       where c.writing_id = p_writing and c.created_at > now() - interval '1 day'
         and ((p_user is not null and c.user_id = p_user) or (p_user is null and c.ip_hash = p_ip_hash))) >= 3 then
    raise exception 'এই লেখায় আজ আর কমপ্লিমেন্ট পাঠানো যাবে না';
  end if;
  select value into mod from public.magazine_settings where key = 'moderation';
  st := case when p_user is not null and coalesce(mod ->> 'compliments', 'guests_pending') <> 'all_pending' then 'approved' else 'pending' end;
  insert into public.magazine_compliments (writing_id, user_id, guest_name, kind, message, status, ip_hash)
  values (p_writing, p_user, case when p_user is null then left(g, 60) end, p_kind, m, st, p_ip_hash) returning * into rec;
  if st = 'approved' then
    select a.user_id into au from public.magazine_writings w join public.magazine_authors a on a.id = w.author_id where w.id = p_writing;
    if au is distinct from p_user then
      perform public.mg__notify(au, 'compliment', 'আপনার লেখায় নতুন কমপ্লিমেন্ট', m, '/magazine/story/' || (select slug from public.magazine_writings where id = p_writing));
    end if;
  end if;
  return rec;
end $$;

create or replace function public.mg_add_compliment(p_writing uuid, p_kind text, p_message text default null)
returns public.magazine_compliments language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'লগইন করুন'; end if;
  if not public.mg_not_blocked() then raise exception 'আপনার অ্যাকাউন্ট ব্লক করা আছে'; end if;
  return public.mg__add_compliment(p_writing, auth.uid(), null, p_kind, p_message, null);
end $$;

-- ---------- 5) ভিউ ট্র্যাকিং (শুধু Edge Function / service_role) -------------
create or replace function public.mg_track_view(
  p_writing uuid, p_visitor_key text, p_user uuid, p_ip_hash text, p_ua_class text, p_is_bot boolean)
returns text language plpgsql security definer set search_path = public as $$
declare
  au uuid; n_ip int := 0; n_ipw int := 0; n_distinct int := 0; n_flag int := 0; why text;
begin
  if p_visitor_key is null or char_length(p_visitor_key) < 3 then return 'bad_request'; end if;
  select a.user_id into au from public.magazine_writings w join public.magazine_authors a on a.id = w.author_id
   where w.id = p_writing and w.status = 'published';
  if not found then return 'not_found'; end if;

  -- কলেজের একই Wi-Fi (NAT) থেকে অনেক ছাত্র আসে, তাই IP-সীমা অনেক বেশি; আসল পাহারা দর্শক-ভিত্তিক
  if p_ip_hash is not null then
    select count(*) into n_ip from public.magazine_views where ip_hash = p_ip_hash and created_at > now() - interval '10 minutes';
    -- একই IP থেকে একই লেখায় দিনে ৩০টির বেশি আলাদা "দর্শক" মানে ভিজিটর-আইডি বদলে ভিউ বাড়ানোর চেষ্টা
    select count(*) into n_ipw from public.magazine_views
     where ip_hash = p_ip_hash and writing_id = p_writing and counted and created_at > now() - interval '1 day';
  end if;
  select count(distinct writing_id) into n_distinct from public.magazine_views
   where visitor_key = p_visitor_key and writing_id <> p_writing and created_at > now() - interval '10 minutes';
  select count(*) into n_flag from public.magazine_views
   where not is_valid and created_at > now() - interval '10 minutes'
     and (visitor_key = p_visitor_key or (p_ip_hash is not null and ip_hash = p_ip_hash));

  why := case when coalesce(p_is_bot, false) then 'bot'
              when n_ip >= 400 then 'rate_limit'
              when n_ipw >= 30 then 'suspicious'
              when n_distinct >= 25 then 'suspicious'
              else null end;

  -- সন্দেহজনক/বট: গণনায় আসে না, অ্যাডমিন বিশ্লেষণের জন্য রাখা হয় (ফ্লাড হলে সীমা)
  if why is not null then
    if n_flag < 50 then
      insert into public.magazine_views (writing_id, visitor_key, user_id, ip_hash, ua_class, is_bot, is_valid, counted, reason)
      values (p_writing, p_visitor_key, p_user, p_ip_hash, left(p_ua_class, 20), why = 'bot', false, false, why);
    end if;
    return why;
  end if;
  if p_user is not null and p_user = au then return 'self'; end if;   -- নিজের লেখার ভিউ গোনা হয় না

  begin
    insert into public.magazine_views (writing_id, visitor_key, user_id, ip_hash, ua_class, is_bot, is_valid, counted)
    values (p_writing, p_visitor_key, p_user, p_ip_hash, left(p_ua_class, 20), false, true, true);
    return 'counted';
  exception when unique_violation then
    return 'duplicate';          -- একই দর্শক আজ আগেই গোনা হয়েছে (refresh inflation বন্ধ)
  end;
end $$;

-- ---------- 6) পাবলিক পাঠ ফাংশন -------------------------------------------
-- ট্রেন্ডিং: গত N দিনের বৈধ লাভ/ভিউ/মন্তব্য থেকে। হালকা তালিকা (content ছাড়া)।
create or replace function public.mg_trending(p_days integer default 7, p_limit integer default 8)
returns table (id uuid, slug text, title text, excerpt text, cover_path text, author_id uuid, author_name text,
               category_id uuid, published_at timestamptz, loves_count bigint, views_count bigint, comments_count bigint, score bigint)
language sql stable security definer set search_path = public as $$
  with win as (select now() - make_interval(days => greatest(1, least(coalesce(p_days, 7), 60))) as since),
  s as (
    select w.id,
      (select count(*) from public.magazine_loves l where l.writing_id = w.id and l.is_valid and l.created_at > (select since from win)) * 3
      + (select count(*) from public.magazine_views v where v.writing_id = w.id and v.counted and v.is_valid and v.created_at > (select since from win))
      + (select count(*) from public.magazine_comments c where c.writing_id = w.id and c.status = 'approved' and c.created_at > (select since from win)) * 2
      as score
    from public.magazine_writings w where w.status = 'published'
  )
  select w.id, w.slug, w.title, w.excerpt, w.cover_path, a.id, a.display_name, w.category_id, w.published_at,
         w.loves_count, w.views_count, w.comments_count, s.score
  from s join public.magazine_writings w on w.id = s.id join public.magazine_authors a on a.id = w.author_id
  where s.score > 0 and not a.is_blocked
  order by s.score desc, w.published_at desc
  limit greatest(1, least(coalesce(p_limit, 8), 30))
$$;

create or replace function public.mg_verify_certificate(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((
    select jsonb_build_object('valid', true, 'title', c.title, 'kind', c.kind, 'issued_at', c.issued_at, 'author', a.display_name)
    from public.magazine_certificates c join public.magazine_authors a on a.id = c.author_id
    where c.code = upper(btrim(p_code))
  ), jsonb_build_object('valid', false))
$$;

-- ---------- 7) execute অধিকার -----------------------------------------------
revoke all on function
  public.mg__strip_html(text), public.mg__clean_html(text), public.mg__notify(uuid, text, text, text, text),
  public.mg__sync_author_stats(uuid), public.mg__recount_writing(uuid),
  public.mg__add_comment(uuid, uuid, text, text, text, uuid),
  public.mg__add_compliment(uuid, uuid, text, text, text, text),
  public.mg_track_view(uuid, text, uuid, text, text, boolean)
from public, anon, authenticated;
grant execute on function
  public.mg__add_comment(uuid, uuid, text, text, text, uuid),
  public.mg__add_compliment(uuid, uuid, text, text, text, text),
  public.mg_track_view(uuid, text, uuid, text, text, boolean)
to service_role;

revoke all on function
  public.mg_ensure_author(), public.mg_save_writing(uuid, text, uuid, text, text, text, text, text, text),
  public.mg_submit_writing(uuid), public.mg_withdraw_writing(uuid), public.mg_delete_draft(uuid),
  public.mg_admin_set_status(uuid, text, text), public.mg_admin_feature(uuid, boolean, integer),
  public.mg_admin_delete_writing(uuid), public.mg_toggle_love(uuid), public.mg_add_comment(uuid, text, uuid),
  public.mg_add_compliment(uuid, text, text)
from public, anon;
grant execute on function
  public.mg_ensure_author(), public.mg_save_writing(uuid, text, uuid, text, text, text, text, text, text),
  public.mg_submit_writing(uuid), public.mg_withdraw_writing(uuid), public.mg_delete_draft(uuid),
  public.mg_admin_set_status(uuid, text, text), public.mg_admin_feature(uuid, boolean, integer),
  public.mg_admin_delete_writing(uuid), public.mg_toggle_love(uuid), public.mg_add_comment(uuid, text, uuid),
  public.mg_add_compliment(uuid, text, text)
to authenticated;

grant execute on function public.mg_trending(integer, integer), public.mg_verify_certificate(text) to anon, authenticated;

commit;

notify pgrst, 'reload schema';

select 'Magazine functions migration সফল ✅' as result;
