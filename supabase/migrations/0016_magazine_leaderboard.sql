-- =============================================================
-- 0016_magazine_leaderboard.sql
-- Rajendra Magazine — সাপ্তাহিক লিডারবোর্ড, ব্যাজ, সার্টিফিকেট, হোম/সার্চ ফাংশন
--
-- আগে 0013–0015 চালানো থাকতে হবে। বারবার চালানো যাবে।
--
-- সপ্তাহ = শনিবার থেকে শুক্রবার (বাংলাদেশ সময়)।
-- হিসাব: প্রতি শনিবার ভোরে (pg_cron থাকলে) আগের সপ্তাহের ফল "draft" হিসেবে তৈরি হয়।
--         অ্যাডমিন রিভিউ করে "publish" দিলে তবেই পাবলিক হয় এবং স্থায়ী আর্কাইভে যায়।
-- ভুয়া এনগেজমেন্ট: অবৈধ (is_valid=false) লাভ, নিজের লেখায় লাভ, অতিরিক্ত-লাভ-দেওয়া অ্যাকাউন্ট
--         (সপ্তাহে ৪০+), বট/সন্দেহজনক ভিউ, অনুমোদনহীন মন্তব্য/কমপ্লিমেন্ট — সবই র‍্যাংকিং থেকে বাদ।
-- =============================================================

begin;

do $$
begin
  if to_regprocedure('public.mg_track_view(uuid,text,uuid,text,text,boolean)') is null then
    raise exception 'আগে 0015_magazine_functions.sql RUN করুন।';
  end if;
end $$;

insert into public.magazine_settings (key, value) values
  ('badge_rules', '{"loved_writer_loves":50,"rising_star_views14":100}'::jsonb),
  ('leaderboard', '{"bulk_lover_threshold":40}'::jsonb),
  ('certificate_template', '{"heading":"Certificate of Appreciation","org":"Rajendra Magazine","college":"Govt. Rajendra College, Faridpur","line":"is proudly awarded to","signatory1":"Editor, Rajendra Magazine","signatory2":"Principal","accent":"#E8832A","dark":"#0F3D3E"}'::jsonb)
on conflict (key) do nothing;

-- ---------- 1) সপ্তাহ সহায়ক -------------------------------------------
create or replace function public.mg_week_start(d date)
returns date language sql immutable as $$
  select d - ((extract(dow from d)::int + 1) % 7)
$$;

create or replace function public.mg__week_label(d date)
returns text language sql immutable as $$ select to_char(d, 'IYYY') || '-W' || to_char(d, 'IW') $$;

-- ---------- 2) ব্যাজ (স্বয়ংক্রিয়) --------------------------------------
create or replace function public.mg_refresh_badges(p_author uuid default null)
returns integer language plpgsql security definer set search_path = public as $$
declare
  rules jsonb; loved_min int; rising_min int; r record; bid uuid; added int := 0; ins int; bcode text;
begin
  if auth.uid() is not null and not public.mg_is_admin() and p_author is distinct from public.mg_my_author_id() then
    raise exception 'অনুমতি নেই';
  end if;
  select value into rules from public.magazine_settings where key = 'badge_rules';
  loved_min  := coalesce((rules ->> 'loved_writer_loves')::int, 50);
  rising_min := coalesce((rules ->> 'rising_star_views14')::int, 100);

  for r in
    select a.id, a.user_id, a.writings_count, a.total_loves,
           coalesce((select count(*) from public.magazine_views v join public.magazine_writings w on w.id = v.writing_id
                      where w.author_id = a.id and v.counted and v.is_valid and v.created_at > now() - interval '14 days'), 0) as v14
      from public.magazine_authors a
     where not a.is_blocked and (p_author is null or a.id = p_author)
  loop
    foreach bcode in array array['new_author','loved_writer','rising_star'] loop
      if (bcode = 'new_author'   and r.writings_count >= 1)
      or (bcode = 'loved_writer' and r.total_loves >= loved_min)
      or (bcode = 'rising_star'  and r.writings_count >= 1 and r.v14 >= rising_min) then
        select b.id into bid from public.magazine_badges b where b.code = bcode and b.is_active and b.kind = 'auto';
        if bid is not null then
          insert into public.magazine_author_badges (author_id, badge_id, period_key) values (r.id, bid, '')
          on conflict do nothing;
          get diagnostics ins = row_count;
          if ins > 0 then
            added := added + 1;
            perform public.mg__notify(r.user_id, 'badge', 'নতুন ব্যাজ পেয়েছেন 🏅',
              (select name_bn from public.magazine_badges where id = bid), '/magazine/me');
          end if;
        end if;
      end if;
    end loop;
  end loop;
  return added;
end $$;

-- লেখা প্রকাশ হলেই লেখকের ব্যাজ হালনাগাদ
create or replace function public.mg__t_publish_badges()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'published' and old.status is distinct from 'published' then
    perform public.mg_refresh_badges(new.author_id);
  end if;
  return new;
end $$;
drop trigger if exists trg_mg_publish_badges on public.magazine_writings;
create trigger trg_mg_publish_badges after update of status on public.magazine_writings
  for each row execute function public.mg__t_publish_badges();

-- ---------- 3) সাপ্তাহিক ফল তৈরি (draft) --------------------------------
create or replace function public.mg_compute_weekly(p_week_start date default null)
returns integer language plpgsql security definer set search_path = public as $$
declare
  ws date; we date; t0 timestamptz; t1 timestamptz; bulk int; n int := 0; cnt int;
begin
  if auth.uid() is not null and not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  ws := coalesce(p_week_start, public.mg_week_start((now() at time zone 'Asia/Dhaka')::date) - 7);
  if public.mg_week_start(ws) <> ws then raise exception 'সপ্তাহ শনিবার থেকে শুরু হতে হবে'; end if;
  we := ws + 6;
  if exists (select 1 from public.magazine_weekly_results r where r.week_start = ws and r.status = 'published') then
    raise exception 'এই সপ্তাহের ফল প্রকাশিত — আর্কাইভ স্থায়ী, বদলানো যায় না';
  end if;
  t0 := ws::timestamp at time zone 'Asia/Dhaka';
  t1 := (we + 1)::timestamp at time zone 'Asia/Dhaka';
  select coalesce((value ->> 'bulk_lover_threshold')::int, 40) into bulk from public.magazine_settings where key = 'leaderboard';
  bulk := coalesce(bulk, 40);

  delete from public.magazine_weekly_results where week_start = ws and status = 'draft';

  -- Most Loved: বৈধ লাভ (নিজের লাভ, অবৈধ, এবং বাল্ক-লাভদাতা বাদ)
  with bulk_users as (
    select user_id from public.magazine_loves where created_at >= t0 and created_at < t1 group by user_id having count(*) > bulk
  ), per_writing as (
    select w.author_id, w.id as writing_id,
           count(*) filter (where l.is_valid and l.user_id not in (select user_id from bulk_users)) as good,
           count(*) filter (where not (l.is_valid and l.user_id not in (select user_id from bulk_users))) as bad
      from public.magazine_loves l join public.magazine_writings w on w.id = l.writing_id
     where l.created_at >= t0 and l.created_at < t1 and w.status = 'published'
     group by w.author_id, w.id
  ), per_author as (
    select author_id, sum(good)::bigint as score, sum(bad)::bigint as excluded,
           (array_agg(writing_id order by good desc))[1] as top_writing
      from per_writing group by author_id
  ), ranked as (
    select pa.*, row_number() over (order by pa.score desc, a.created_at, a.id) as rk
      from per_author pa join public.magazine_authors a on a.id = pa.author_id
     where pa.score > 0 and not a.is_blocked
  )
  insert into public.magazine_weekly_results (week_start, week_end, metric, rank, writing_id, author_id, score, excluded)
  select ws, we, 'loved', rk, top_writing, author_id, score, excluded from ranked where rk <= 10;
  get diagnostics cnt = row_count; n := n + cnt;

  -- Most Read: বৈধ গণনাকৃত ভিউ (বট/সন্দেহজনক বাদ)
  with per_writing as (
    select w.author_id, w.id as writing_id,
           count(*) filter (where v.counted and v.is_valid) as good,
           count(*) filter (where not (v.counted and v.is_valid)) as bad
      from public.magazine_views v join public.magazine_writings w on w.id = v.writing_id
     where v.created_at >= t0 and v.created_at < t1 and w.status = 'published'
     group by w.author_id, w.id
  ), per_author as (
    select author_id, sum(good)::bigint as score, sum(bad)::bigint as excluded,
           (array_agg(writing_id order by good desc))[1] as top_writing
      from per_writing group by author_id
  ), ranked as (
    select pa.*, row_number() over (order by pa.score desc, a.created_at, a.id) as rk
      from per_author pa join public.magazine_authors a on a.id = pa.author_id
     where pa.score > 0 and not a.is_blocked
  )
  insert into public.magazine_weekly_results (week_start, week_end, metric, rank, writing_id, author_id, score, excluded)
  select ws, we, 'read', rk, top_writing, author_id, score, excluded from ranked where rk <= 10;
  get diagnostics cnt = row_count; n := n + cnt;

  -- Most Appreciated: অনুমোদিত কমপ্লিমেন্ট + অনুমোদিত মন্তব্য (লেখকের নিজের মন্তব্য বাদ)
  with ev as (
    select w.author_id, w.id as writing_id, (c.status = 'approved') as good
      from public.magazine_compliments c join public.magazine_writings w on w.id = c.writing_id
     where c.created_at >= t0 and c.created_at < t1 and w.status = 'published'
    union all
    select w.author_id, w.id, (c.status = 'approved')
      from public.magazine_comments c join public.magazine_writings w on w.id = c.writing_id
      join public.magazine_authors a on a.id = w.author_id
     where c.created_at >= t0 and c.created_at < t1 and w.status = 'published'
       and c.parent_id is null and (c.user_id is null or c.user_id <> a.user_id)
  ), per_writing as (
    select author_id, writing_id, count(*) filter (where good) as good, count(*) filter (where not good) as bad from ev group by author_id, writing_id
  ), per_author as (
    select author_id, sum(good)::bigint as score, sum(bad)::bigint as excluded,
           (array_agg(writing_id order by good desc))[1] as top_writing
      from per_writing group by author_id
  ), ranked as (
    select pa.*, row_number() over (order by pa.score desc, a.created_at, a.id) as rk
      from per_author pa join public.magazine_authors a on a.id = pa.author_id
     where pa.score > 0 and not a.is_blocked
  )
  insert into public.magazine_weekly_results (week_start, week_end, metric, rank, writing_id, author_id, score, excluded)
  select ws, we, 'appreciated', rk, top_writing, author_id, score, excluded from ranked where rk <= 10;
  get diagnostics cnt = row_count; n := n + cnt;

  return n;
end $$;

-- অ্যাডমিন ড্রাফট থেকে সন্দেহজনক লেখককে সরাতে পারবে; নিচের র‍্যাংক এক ধাপ উঠবে
create or replace function public.mg_admin_remove_result(p_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare rr public.magazine_weekly_results; x record;
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  select * into rr from public.magazine_weekly_results where id = p_id for update;
  if not found then raise exception 'ফলাফল পাওয়া যায়নি'; end if;
  if rr.status <> 'draft' then raise exception 'প্রকাশিত ফল বদলানো যায় না'; end if;
  delete from public.magazine_weekly_results where id = p_id;
  for x in select id from public.magazine_weekly_results
            where week_start = rr.week_start and metric = rr.metric and rank > rr.rank order by rank loop
    update public.magazine_weekly_results set rank = rank - 1 where id = x.id;
  end loop;
end $$;

-- প্রকাশ: পাবলিক হয়, স্থায়ী আর্কাইভে যায়, সেরা তিনজন সার্টিফিকেট পায়, ১ম স্থান "Weekly Champion" ব্যাজ পায়
create or replace function public.mg_publish_weekly(p_week_start date)
returns integer language plpgsql security definer set search_path = public as $$
declare
  n int; snap jsonb; rw record; bid uuid; lbl text; mname text;
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  select count(*) into n from public.magazine_weekly_results where week_start = p_week_start and status = 'draft';
  if n = 0 then raise exception 'প্রকাশ করার মতো ড্রাফট ফল নেই — আগে হিসাব চালান'; end if;
  if exists (select 1 from public.magazine_weekly_archive where week_start = p_week_start) then
    raise exception 'এই সপ্তাহ আগেই আর্কাইভ হয়েছে';
  end if;
  lbl := public.mg__week_label(p_week_start);

  update public.magazine_weekly_results set status = 'published', published_by = auth.uid(), published_at = now()
   where week_start = p_week_start and status = 'draft';

  select jsonb_build_object('week_start', p_week_start, 'week_end', p_week_start + 6, 'label', lbl, 'rows', coalesce(jsonb_agg(jsonb_build_object(
           'metric', r.metric, 'rank', r.rank, 'score', r.score, 'excluded', r.excluded,
           'author_id', r.author_id, 'author_name', a.display_name, 'author_slug', a.slug,
           'writing_id', r.writing_id, 'writing_title', w.title, 'writing_slug', w.slug) order by r.metric, r.rank), '[]'::jsonb))
    into snap
    from public.magazine_weekly_results r join public.magazine_authors a on a.id = r.author_id
    left join public.magazine_writings w on w.id = r.writing_id
   where r.week_start = p_week_start;
  insert into public.magazine_weekly_archive (week_start, week_end, snapshot, published_by)
  values (p_week_start, p_week_start + 6, snap, auth.uid());

  select id into bid from public.magazine_badges where code = 'weekly_champion' and is_active;
  for rw in
    select wr.*, a.user_id, a.display_name from public.magazine_weekly_results wr join public.magazine_authors a on a.id = wr.author_id
     where wr.week_start = p_week_start and wr.rank <= 3
  loop
    mname := case rw.metric when 'loved' then 'Most Loved' when 'read' then 'Most Read' else 'Most Appreciated' end;
    insert into public.magazine_certificates (author_id, writing_id, kind, title, meta, issued_by)
    values (rw.author_id, rw.writing_id, 'weekly', 'Weekly ' || mname || ' — #' || rw.rank,
            jsonb_build_object('week', lbl, 'metric', rw.metric, 'rank', rw.rank, 'week_start', p_week_start, 'week_end', p_week_start + 6),
            auth.uid());
    if rw.rank = 1 and bid is not null then
      insert into public.magazine_author_badges (author_id, badge_id, period_key, awarded_by)
      values (rw.author_id, bid, lbl, auth.uid()) on conflict do nothing;
    end if;
    perform public.mg__notify(rw.user_id, 'award', 'সাপ্তাহিক লিডারবোর্ডে আপনি #' || rw.rank || ' 🎉', mname || ' · ' || lbl, '/magazine/me');
  end loop;
  perform public.mg_refresh_badges(null);
  return n;
end $$;

-- ---------- 4) পাবলিক পাঠ ------------------------------------------------
create or replace function public.mg_leaderboard(p_week date default null)
returns table (week_start date, week_end date, metric text, rank integer, score bigint,
               author_id uuid, author_name text, author_slug text, photo_path text, department text,
               writing_id uuid, writing_title text, writing_slug text)
language sql stable security definer set search_path = public as $$
  with wk as (
    select coalesce(p_week, (select max(r.week_start) from public.magazine_weekly_results r where r.status = 'published')) as ws
  )
  select r.week_start, r.week_end, r.metric, r.rank, r.score, a.id, a.display_name, a.slug, a.photo_path, a.department,
         w.id, w.title, w.slug
    from public.magazine_weekly_results r
    join wk on r.week_start = wk.ws
    join public.magazine_authors a on a.id = r.author_id
    left join public.magazine_writings w on w.id = r.writing_id
   where r.status = 'published'
   order by r.metric, r.rank
$$;

create or replace function public.mg_writers_to_discover(p_limit integer default 6)
returns table (id uuid, slug text, display_name text, department text, photo_path text, writings_count integer, total_loves bigint)
language sql stable security definer set search_path = public as $$
  select a.id, a.slug, a.display_name, a.department, a.photo_path, a.writings_count, a.total_loves
    from public.magazine_authors a
   where a.writings_count > 0 and not a.is_blocked
   order by md5(a.id::text || (now() at time zone 'Asia/Dhaka')::date::text)
   limit greatest(1, least(coalesce(p_limit, 6), 24))
$$;

create or replace function public.mg_search(p_q text, p_limit integer default 12, p_offset integer default 0)
returns table (id uuid, slug text, title text, excerpt text, cover_path text, author_id uuid, author_name text, author_slug text,
               category_id uuid, language text, reading_minutes integer, published_at timestamptz,
               views_count bigint, loves_count bigint, comments_count bigint)
language plpgsql stable security definer set search_path = public as $$
declare q text := btrim(coalesce(p_q, '')); pat text;
begin
  if char_length(q) < 2 then return; end if;
  pat := '%' || replace(replace(replace(left(q, 80), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return query
  select w.id, w.slug, w.title, w.excerpt, w.cover_path, a.id, a.display_name, a.slug, w.category_id, w.language,
         w.reading_minutes, w.published_at, w.views_count, w.loves_count, w.comments_count
    from public.magazine_writings w join public.magazine_authors a on a.id = w.author_id
   where w.status = 'published' and not a.is_blocked
     and (w.title ilike pat or a.display_name ilike pat or w.excerpt ilike pat or w.content_text ilike pat)
   order by (w.title ilike pat) desc, w.published_at desc
   limit greatest(1, least(coalesce(p_limit, 12), 50)) offset greatest(0, coalesce(p_offset, 0));
end $$;

-- নিজের অর্জন একসাথে
create or replace function public.mg_my_achievements()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'badges', coalesce((select jsonb_agg(jsonb_build_object('code', b.code, 'name_bn', b.name_bn, 'name_en', b.name_en,
              'color', b.color, 'icon', b.icon, 'description', b.description, 'period_key', ab.period_key, 'awarded_at', ab.awarded_at)
              order by ab.awarded_at desc)
         from public.magazine_author_badges ab join public.magazine_badges b on b.id = ab.badge_id
        where ab.author_id = public.mg_my_author_id()), '[]'::jsonb),
    'certificates', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'code', c.code, 'title', c.title, 'kind', c.kind,
              'meta', c.meta, 'issued_at', c.issued_at) order by c.issued_at desc)
         from public.magazine_certificates c where c.author_id = public.mg_my_author_id()), '[]'::jsonb),
    'awards', coalesce((select jsonb_agg(jsonb_build_object('year', aw.year, 'category_bn', ac.name_bn, 'category_en', ac.name_en,
              'rank', wi.rank, 'citation', wi.citation) order by aw.year desc)
         from public.magazine_award_winners wi
         join public.magazine_award_categories ac on ac.id = wi.award_category_id
         join public.magazine_awards aw on aw.id = ac.award_id
        where wi.author_id = public.mg_my_author_id() and wi.is_published), '[]'::jsonb)
  )
$$;

-- পাবলিক লেখক-প্রোফাইল অর্জন (ব্যাজ, পুরস্কার)
create or replace function public.mg_author_public_achievements(p_author uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'badges', coalesce((select jsonb_agg(jsonb_build_object('code', b.code, 'name_bn', b.name_bn, 'name_en', b.name_en,
              'color', b.color, 'period_key', ab.period_key) order by ab.awarded_at desc)
         from public.magazine_author_badges ab join public.magazine_badges b on b.id = ab.badge_id
        where ab.author_id = p_author and b.is_active), '[]'::jsonb),
    'certificates', coalesce((select jsonb_agg(jsonb_build_object('code', c.code, 'title', c.title, 'kind', c.kind, 'issued_at', c.issued_at)
              order by c.issued_at desc) from public.magazine_certificates c where c.author_id = p_author), '[]'::jsonb),
    'awards', coalesce((select jsonb_agg(jsonb_build_object('year', aw.year, 'category_bn', ac.name_bn, 'category_en', ac.name_en,
              'rank', wi.rank) order by aw.year desc)
         from public.magazine_award_winners wi
         join public.magazine_award_categories ac on ac.id = wi.award_category_id
         join public.magazine_awards aw on aw.id = ac.award_id
        where wi.author_id = p_author and wi.is_published), '[]'::jsonb)
  )
$$;

-- অ্যাডমিন: কাস্টম সার্টিফিকেট ইস্যু
create or replace function public.mg_admin_issue_certificate(p_author uuid, p_title text, p_kind text default 'custom',
                                                             p_writing uuid default null, p_meta jsonb default '{}'::jsonb)
returns public.magazine_certificates language plpgsql security definer set search_path = public as $$
declare c public.magazine_certificates; au uuid;
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  if char_length(btrim(coalesce(p_title, ''))) < 3 then raise exception 'সার্টিফিকেটের শিরোনাম দিন'; end if;
  if p_kind not in ('weekly','award','jury','participation','custom') then raise exception 'ধরন সঠিক নয়'; end if;
  insert into public.magazine_certificates (author_id, writing_id, kind, title, meta, issued_by)
  values (p_author, p_writing, p_kind, btrim(p_title), coalesce(p_meta, '{}'::jsonb), auth.uid()) returning * into c;
  select user_id into au from public.magazine_authors where id = p_author;
  perform public.mg__notify(au, 'certificate', 'আপনি একটি সার্টিফিকেট পেয়েছেন 📜', c.title, '/magazine/me');
  return c;
end $$;

-- ---------- 5) ধার্য সময়সূচি (pg_cron থাকলে) -------------------------------
-- প্রতি শনিবার ০০:১০ BDT (= শুক্রবার ১৮:১০ UTC) আগের সপ্তাহের draft তৈরি হবে। pg_cron না থাকলে অ্যাডমিন বাটনে চালাতে পারবে।
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule(jobid) from cron.job where jobname = 'magazine-weekly-compute';
    perform cron.schedule('magazine-weekly-compute', '10 18 * * 5', 'select public.mg_compute_weekly(null)');
  end if;
exception when others then
  raise notice 'pg_cron সেট করা যায়নি (%) — অ্যাডমিন প্যানেল থেকে হাতে হিসাব চালাতে পারবেন।', sqlerrm;
end $$;

-- ---------- 6) execute অধিকার ----------------------------------------------
revoke all on function public.mg_refresh_badges(uuid), public.mg_compute_weekly(date), public.mg_admin_remove_result(uuid),
  public.mg_publish_weekly(date), public.mg_admin_issue_certificate(uuid, text, text, uuid, jsonb),
  public.mg_my_achievements() from public, anon;
grant execute on function public.mg_refresh_badges(uuid), public.mg_compute_weekly(date), public.mg_admin_remove_result(uuid),
  public.mg_publish_weekly(date), public.mg_admin_issue_certificate(uuid, text, text, uuid, jsonb),
  public.mg_my_achievements() to authenticated;
grant execute on function public.mg_compute_weekly(date) to service_role;
grant execute on function public.mg_leaderboard(date), public.mg_writers_to_discover(integer),
  public.mg_search(text, integer, integer), public.mg_author_public_achievements(uuid), public.mg_week_start(date)
  to anon, authenticated;
revoke all on function public.mg__week_label(date), public.mg__t_publish_badges() from public, anon, authenticated;

commit;

notify pgrst, 'reload schema';

select 'Magazine leaderboard migration সফল ✅' as result;
