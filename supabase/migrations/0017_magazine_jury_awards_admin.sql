-- =============================================================
-- 0017_magazine_jury_awards_admin.sql
-- Rajendra Magazine — জুরি বোর্ড, মনোনয়ন, বার্ষিক পুরস্কার, Hall of Fame, অ্যাডমিন অ্যানালিটিক্স
--
-- আগে 0013–0016 চালানো থাকতে হবে। বারবার চালানো যাবে।
-- মূল্যায়ন (evaluation) শুধু সংশ্লিষ্ট জুরি ও অ্যাডমিন দেখে; লেখক বা পাবলিক কখনও নয়।
-- =============================================================

begin;

do $$
begin
  if to_regprocedure('public.mg_publish_weekly(date)') is null then
    raise exception 'আগে 0016_magazine_leaderboard.sql RUN করুন।';
  end if;
end $$;

-- ---------- 1) জুরি: মূল্যায়ন সংরক্ষণ ------------------------------------
create or replace function public.mg_jury_save_eval(
  p_writing uuid, p_creativity int, p_language int, p_originality int, p_literary int, p_presentation int,
  p_comment text default null, p_submit boolean default false)
returns public.magazine_jury_evaluations language plpgsql security definer set search_path = public as $$
declare jid uuid := public.mg_my_jury_id(); ev public.magazine_jury_evaluations;
begin
  if jid is null then raise exception 'শুধু সক্রিয় জুরি সদস্য'; end if;
  if not exists (select 1 from public.magazine_writings w where w.id = p_writing and w.status in ('submitted','under_review','approved','published')) then
    raise exception 'লেখাটি মূল্যায়নের জন্য উপলব্ধ নয়';
  end if;
  if p_creativity not between 0 and 20 then raise exception 'সৃজনশীলতা ০–২০ এর মধ্যে'; end if;
  if p_language not between 0 and 20 then raise exception 'ভাষা ০–২০ এর মধ্যে'; end if;
  if p_originality not between 0 and 25 then raise exception 'মৌলিকত্ব ০–২৫ এর মধ্যে'; end if;
  if p_literary not between 0 and 25 then raise exception 'সাহিত্যমান ০–২৫ এর মধ্যে'; end if;
  if p_presentation not between 0 and 10 then raise exception 'উপস্থাপনা ০–১০ এর মধ্যে'; end if;
  if exists (select 1 from public.magazine_jury_evaluations e where e.writing_id = p_writing and e.jury_id = jid and e.status = 'submitted') then
    raise exception 'জমা দেওয়া মূল্যায়ন আর বদলানো যায় না';
  end if;
  insert into public.magazine_jury_evaluations (writing_id, jury_id, creativity, language_score, originality, literary_quality, presentation, private_comment, status)
  values (p_writing, jid, p_creativity, p_language, p_originality, p_literary, p_presentation,
          nullif(left(btrim(coalesce(p_comment, '')), 2000), ''), case when p_submit then 'submitted' else 'draft' end)
  on conflict (writing_id, jury_id) do update set
    creativity = excluded.creativity, language_score = excluded.language_score, originality = excluded.originality,
    literary_quality = excluded.literary_quality, presentation = excluded.presentation,
    private_comment = excluded.private_comment, status = excluded.status
  returning * into ev;
  return ev;
end $$;

-- ---------- 2) মনোনয়ন / শর্টলিস্ট / বাতিল -----------------------------------
create or replace function public.mg_jury_set_nomination(p_writing uuid, p_category uuid, p_action text, p_note text default null)
returns public.magazine_nominations language plpgsql security definer set search_path = public as $$
declare
  adm boolean := public.mg_is_admin(); jury boolean := public.mg_is_jury();
  w public.magazine_writings; cat public.magazine_award_categories; aw public.magazine_awards;
  nom public.magazine_nominations; st text; jname text; note text;
begin
  if not (adm or jury) then raise exception 'অনুমতি নেই'; end if;
  if p_action not in ('nominate','shortlist','reject') then raise exception 'অ্যাকশন সঠিক নয়'; end if;
  select * into w from public.magazine_writings where id = p_writing and status = 'published';
  if not found then raise exception 'শুধু প্রকাশিত লেখা মনোনীত করা যায়'; end if;
  select * into cat from public.magazine_award_categories where id = p_category and is_active;
  if not found then raise exception 'পুরস্কার ক্যাটাগরি পাওয়া যায়নি'; end if;
  select * into aw from public.magazine_awards where id = cat.award_id;
  if aw.status not in ('nominations_open','voting','judging') then raise exception 'এই বছরের মনোনয়ন এখন চালু নেই'; end if;
  if not adm and aw.nomination_deadline is not null and aw.nomination_deadline < now() and p_action = 'nominate' then
    raise exception 'মনোনয়নের সময়সীমা শেষ';
  end if;
  st := case p_action when 'nominate' then 'nominated' when 'shortlist' then 'shortlisted' else 'rejected' end;
  select coalesce((select display_name from public.magazine_jury_members where user_id = auth.uid()), 'Admin') into jname;
  note := case when nullif(btrim(coalesce(p_note, '')), '') is null then null else jname || ': ' || left(btrim(p_note), 500) end;

  select * into nom from public.magazine_nominations
   where award_category_id = p_category and author_id = w.author_id and writing_id = p_writing for update;
  if found then
    update public.magazine_nominations set
      status = case when p_action = 'nominate' and status in ('shortlisted','rejected') then status else st end,
      private_note = case when note is null then private_note else coalesce(private_note || E'\n', '') || note end
     where id = nom.id returning * into nom;
    if p_action = 'nominate' then return nom; end if;
    update public.magazine_nominations set status = st where id = nom.id returning * into nom;
  else
    insert into public.magazine_nominations (award_category_id, author_id, writing_id, nominated_by, source, status, private_note)
    values (p_category, w.author_id, p_writing, auth.uid(), case when adm then 'admin' else 'jury' end, st, note)
    returning * into nom;
  end if;
  return nom;
end $$;

-- ---------- 3) বার্ষিক পুরস্কার (অ্যাডমিন) ---------------------------------
create or replace function public.mg_admin_create_award(p_year integer, p_title text,
    p_nomination_deadline timestamptz default null, p_voting_deadline timestamptz default null, p_ceremony_at timestamptz default null)
returns public.magazine_awards language plpgsql security definer set search_path = public as $$
declare aw public.magazine_awards;
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  if p_year not between 2020 and 2100 then raise exception 'সাল সঠিক নয়'; end if;
  insert into public.magazine_awards (year, title, status, nomination_deadline, voting_deadline, ceremony_at)
  values (p_year, coalesce(nullif(btrim(p_title), ''), 'Rajendra Literary Awards ' || p_year), 'upcoming', p_nomination_deadline, p_voting_deadline, p_ceremony_at)
  returning * into aw;
  insert into public.magazine_award_categories (award_id, code, name_bn, name_en, kind, sort_order) values
    (aw.id, 'best_poet',          'শ্রেষ্ঠ কবি',            'Best Poet',            'jury',   1),
    (aw.id, 'best_story_writer',  'শ্রেষ্ঠ গল্পকার',         'Best Story Writer',    'jury',   2),
    (aw.id, 'best_article_writer','শ্রেষ্ঠ প্রাবন্ধিক',       'Best Article Writer',  'jury',   3),
    (aw.id, 'best_emerging',      'শ্রেষ্ঠ উদীয়মান লেখক',   'Best Emerging Writer', 'jury',   4),
    (aw.id, 'best_campus_writer', 'শ্রেষ্ঠ ক্যাম্পাস লেখক',  'Best Campus Writer',   'jury',   5),
    (aw.id, 'peoples_choice',     'পাঠকের পছন্দ',           'People''s Choice',     'people', 6),
    (aw.id, 'jury_special',       'জুরির বিশেষ পছন্দ',       'Jury''s Special Choice','jury',  7),
    (aw.id, 'literary_excellence','সাহিত্য শ্রেষ্ঠত্ব',       'Literary Excellence',  'mixed',  8);
  return aw;
end $$;

-- সাল-ভিত্তিক স্ট্যান্ডিং: People's Choice = বৈধ লাভ (লেখকের নিজের বাদ), Jury Choice = জমা-দেওয়া মূল্যায়নের গড়
create or replace function public.mg_award_standings(p_award uuid)
returns table (category_id uuid, category_code text, kind text, nomination_id uuid, status text,
               author_id uuid, author_name text, writing_id uuid, writing_title text,
               people_score bigint, jury_avg numeric, jury_count integer)
language plpgsql stable security definer set search_path = public as $$
declare yr int; t0 timestamptz; t1 timestamptz;
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  select year into yr from public.magazine_awards where id = p_award;
  if yr is null then raise exception 'পুরস্কার পাওয়া যায়নি'; end if;
  t0 := make_date(yr, 1, 1)::timestamp at time zone 'Asia/Dhaka';
  t1 := make_date(yr + 1, 1, 1)::timestamp at time zone 'Asia/Dhaka';
  return query
  select c.id, c.code, c.kind, n.id, n.status, a.id, a.display_name, w.id, w.title,
    coalesce((select count(*) from public.magazine_loves l join public.magazine_writings lw on lw.id = l.writing_id
               where l.is_valid and l.created_at >= t0 and l.created_at < t1
                 and (lw.id = n.writing_id or (n.writing_id is null and lw.author_id = n.author_id))), 0)::bigint,
    (select round(avg(e.total)::numeric, 1) from public.magazine_jury_evaluations e join public.magazine_writings ew on ew.id = e.writing_id
      where e.status = 'submitted' and (ew.id = n.writing_id or (n.writing_id is null and ew.author_id = n.author_id))),
    (select count(*)::int from public.magazine_jury_evaluations e join public.magazine_writings ew on ew.id = e.writing_id
      where e.status = 'submitted' and (ew.id = n.writing_id or (n.writing_id is null and ew.author_id = n.author_id)))
  from public.magazine_award_categories c
  join public.magazine_nominations n on n.award_category_id = c.id and n.status in ('nominated','shortlisted')
  join public.magazine_authors a on a.id = n.author_id
  left join public.magazine_writings w on w.id = n.writing_id
  where c.award_id = p_award
  order by c.sort_order, 11 desc nulls last, 10 desc;
end $$;

create or replace function public.mg_admin_set_winner(p_category uuid, p_nomination uuid, p_rank integer default 1, p_citation text default null)
returns public.magazine_award_winners language plpgsql security definer set search_path = public as $$
declare nom public.magazine_nominations; wn public.magazine_award_winners;
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  select * into nom from public.magazine_nominations where id = p_nomination and award_category_id = p_category;
  if not found then raise exception 'মনোনয়ন এই ক্যাটাগরির নয়'; end if;
  if exists (select 1 from public.magazine_award_winners w where w.award_category_id = p_category and w.rank = p_rank and w.is_published) then
    raise exception 'এই স্থানের বিজয়ী ইতিমধ্যে ঘোষিত';
  end if;
  delete from public.magazine_award_winners where award_category_id = p_category and rank = p_rank;
  insert into public.magazine_award_winners (award_category_id, nomination_id, author_id, writing_id, rank, citation)
  values (p_category, nom.id, nom.author_id, nom.writing_id, p_rank, nullif(btrim(coalesce(p_citation, '')), ''))
  returning * into wn;
  return wn;
end $$;

create or replace function public.mg_admin_publish_winners(p_award uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; bid uuid; aw public.magazine_awards;
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  select * into aw from public.magazine_awards where id = p_award;
  if not found then raise exception 'পুরস্কার পাওয়া যায়নি'; end if;
  select id into bid from public.magazine_badges where code = 'annual_winner' and is_active;
  for r in
    select wi.id, wi.author_id, wi.rank, wi.writing_id, ac.name_en, ac.name_bn, a.user_id
      from public.magazine_award_winners wi
      join public.magazine_award_categories ac on ac.id = wi.award_category_id
      join public.magazine_authors a on a.id = wi.author_id
     where ac.award_id = p_award and not wi.is_published
  loop
    update public.magazine_award_winners set is_published = true, announced_at = now() where id = r.id;
    insert into public.magazine_certificates (author_id, writing_id, award_winner_id, kind, title, meta, issued_by)
    values (r.author_id, r.writing_id, r.id, 'award',
            r.name_en || case r.rank when 1 then '' when 2 then ' — Runner-up' else ' — Third Place' end || ' ' || aw.year,
            jsonb_build_object('year', aw.year, 'category', r.name_en, 'category_bn', r.name_bn, 'rank', r.rank), auth.uid());
    if r.rank = 1 and bid is not null then
      insert into public.magazine_author_badges (author_id, badge_id, period_key, awarded_by)
      values (r.author_id, bid, aw.year::text, auth.uid()) on conflict do nothing;
    end if;
    perform public.mg__notify(r.user_id, 'award', 'অভিনন্দন! ' || r.name_bn || ' ' || aw.year || ' 🏆', aw.title, '/magazine/me');
    n := n + 1;
  end loop;
  if n > 0 then update public.magazine_awards set status = 'announced' where id = p_award; end if;
  return n;
end $$;

create or replace function public.mg_hall_of_fame()
returns table (year integer, award_title text, category_code text, category_bn text, category_en text, kind text, rank integer, citation text,
               announced_at timestamptz, author_id uuid, author_name text, author_slug text, photo_path text, department text,
               writing_title text, writing_slug text)
language sql stable security definer set search_path = public as $$
  select aw.year, aw.title, ac.code, ac.name_bn, ac.name_en, ac.kind, wi.rank, wi.citation, wi.announced_at,
         a.id, a.display_name, a.slug, a.photo_path, a.department, w.title, w.slug
    from public.magazine_award_winners wi
    join public.magazine_award_categories ac on ac.id = wi.award_category_id
    join public.magazine_awards aw on aw.id = ac.award_id
    join public.magazine_authors a on a.id = wi.author_id
    left join public.magazine_writings w on w.id = wi.writing_id
   where wi.is_published
   order by aw.year desc, ac.sort_order, wi.rank
$$;

-- ---------- 4) অ্যাডমিন অ্যানালিটিক্স -----------------------------------------
create or replace function public.mg_admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare d7 timestamptz := now() - interval '7 days'; d30 timestamptz := now() - interval '30 days';
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  return jsonb_build_object(
    'writings', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb) from (select status, count(*) n from public.magazine_writings group by status) s),
    'authors', (select count(*) from public.magazine_authors),
    'authors_students', (select count(*) from public.magazine_authors where kind = 'student'),
    'readers_guest', (select count(*) from public.magazine_authors where kind = 'guest'),
    'views_7d', (select count(*) from public.magazine_views where counted and is_valid and created_at > d7),
    'views_30d', (select count(*) from public.magazine_views where counted and is_valid and created_at > d30),
    'views_total', (select coalesce(sum(views_count), 0) from public.magazine_writings),
    'loves_7d', (select count(*) from public.magazine_loves where is_valid and created_at > d7),
    'loves_total', (select coalesce(sum(loves_count), 0) from public.magazine_writings),
    'comments_pending', (select count(*) from public.magazine_comments where status = 'pending'),
    'compliments_pending', (select count(*) from public.magazine_compliments where status = 'pending'),
    'reports_open', (select count(*) from public.magazine_reports where status = 'open'),
    'flagged_7d', (select count(*) from public.magazine_views where not is_valid and created_at > d7),
    'jury_members', (select count(*) from public.magazine_jury_members where is_active),
    'weekly_draft', (select count(distinct week_start) from public.magazine_weekly_results where status = 'draft'));
end $$;

create or replace function public.mg_admin_timeseries(p_days integer default 30)
returns table (day date, views bigint, unique_readers bigint, loves bigint, comments bigint, compliments bigint, flagged bigint)
language plpgsql stable security definer set search_path = public as $$
declare n int := greatest(1, least(coalesce(p_days, 30), 180));
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  return query
  with days as (select generate_series(((now() at time zone 'Asia/Dhaka')::date - (n - 1)), (now() at time zone 'Asia/Dhaka')::date, interval '1 day')::date as d)
  select days.d,
    (select count(*) from public.magazine_views v where v.view_day = days.d and v.counted and v.is_valid),
    (select count(distinct v.visitor_key) from public.magazine_views v where v.view_day = days.d and v.counted and v.is_valid),
    (select count(*) from public.magazine_loves l where (l.created_at at time zone 'Asia/Dhaka')::date = days.d and l.is_valid),
    (select count(*) from public.magazine_comments c where (c.created_at at time zone 'Asia/Dhaka')::date = days.d),
    (select count(*) from public.magazine_compliments c where (c.created_at at time zone 'Asia/Dhaka')::date = days.d),
    (select count(*) from public.magazine_views v where v.view_day = days.d and not v.is_valid)
  from days order by days.d;
end $$;

create or replace function public.mg_admin_top_writings(p_days integer default 30, p_by text default 'views', p_limit integer default 10)
returns table (writing_id uuid, title text, slug text, author_name text, n bigint)
language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)));
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  if p_by = 'loves' then
    return query select w.id, w.title, w.slug, a.display_name, count(*)::bigint
      from public.magazine_loves l join public.magazine_writings w on w.id = l.writing_id join public.magazine_authors a on a.id = w.author_id
     where l.is_valid and l.created_at > since group by w.id, a.display_name order by 5 desc limit greatest(1, least(p_limit, 50));
  else
    return query select w.id, w.title, w.slug, a.display_name, count(*)::bigint
      from public.magazine_views v join public.magazine_writings w on w.id = v.writing_id join public.magazine_authors a on a.id = w.author_id
     where v.counted and v.is_valid and v.created_at > since group by w.id, a.display_name order by 5 desc limit greatest(1, least(p_limit, 50));
  end if;
end $$;

create or replace function public.mg_admin_bot_summary(p_days integer default 7)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 7), 90)));
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  return jsonb_build_object(
    'by_reason', coalesce((select jsonb_agg(jsonb_build_object('reason', reason, 'n', n) order by n desc)
        from (select coalesce(reason, 'unknown') reason, count(*) n from public.magazine_views where not is_valid and created_at > since group by 1) s), '[]'::jsonb),
    'top_ips', coalesce((select jsonb_agg(jsonb_build_object('ip', left(ip_hash, 8), 'n', n, 'last', last) order by n desc)
        from (select ip_hash, count(*) n, max(created_at) last from public.magazine_views
               where not is_valid and ip_hash is not null and created_at > since group by ip_hash order by 2 desc limit 15) s), '[]'::jsonb),
    'total_valid', (select count(*) from public.magazine_views where is_valid and counted and created_at > since),
    'total_flagged', (select count(*) from public.magazine_views where not is_valid and created_at > since));
end $$;

create or replace function public.mg_admin_love_analytics(p_days integer default 14)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare since timestamptz := now() - make_interval(days => greatest(1, least(coalesce(p_days, 14), 180)));
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  return jsonb_build_object(
    'valid', (select count(*) from public.magazine_loves where is_valid and created_at > since),
    'invalid', (select count(*) from public.magazine_loves where not is_valid and created_at > since),
    'top_lovers', coalesce((select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'name', s.nm, 'n', s.n, 'authors', s.authors) order by s.n desc)
        from (select l.user_id, coalesce(max(a.display_name), 'Reader') nm, count(*) n, count(distinct w.author_id) authors
                from public.magazine_loves l join public.magazine_writings w on w.id = l.writing_id
                left join public.magazine_authors a on a.user_id = l.user_id
               where l.created_at > since group by l.user_id order by 3 desc limit 15) s), '[]'::jsonb),
    'concentrated', coalesce((select jsonb_agg(jsonb_build_object('user_id', s.user_id, 'name', s.nm, 'author', s.an, 'n', s.n) order by s.n desc)
        from (select l.user_id, coalesce(max(la.display_name), 'Reader') nm, wa.display_name an, count(*) n
                from public.magazine_loves l join public.magazine_writings w on w.id = l.writing_id
                join public.magazine_authors wa on wa.id = w.author_id
                left join public.magazine_authors la on la.user_id = l.user_id
               where l.created_at > since and l.is_valid group by l.user_id, wa.display_name having count(*) >= 8 order by 4 desc limit 15) s), '[]'::jsonb));
end $$;

create or replace function public.mg_admin_invalidate_loves(p_user uuid, p_days integer default 30)
returns integer language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  update public.magazine_loves set is_valid = false where user_id = p_user and is_valid
     and created_at > now() - make_interval(days => greatest(1, least(coalesce(p_days, 30), 365)));
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.mg_admin_find_user(p_email text)
returns table (id uuid, full_name text, email text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  return query select u.id, coalesce(to_jsonb(p) ->> 'full_name', '')::text, u.email::text
    from auth.users u left join public.profiles p on p.id = u.id
   where lower(u.email) = lower(btrim(coalesce(p_email, ''))) limit 1;
end $$;

create or replace function public.mg_admin_recount_all()
returns integer language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  for r in select id from public.magazine_writings loop perform public.mg__recount_writing(r.id); n := n + 1; end loop;
  return n;
end $$;

-- ---------- 5) execute অধিকার -------------------------------------------------
revoke all on function
  public.mg_jury_save_eval(uuid, int, int, int, int, int, text, boolean),
  public.mg_jury_set_nomination(uuid, uuid, text, text),
  public.mg_admin_create_award(integer, text, timestamptz, timestamptz, timestamptz),
  public.mg_award_standings(uuid), public.mg_admin_set_winner(uuid, uuid, integer, text), public.mg_admin_publish_winners(uuid),
  public.mg_admin_overview(), public.mg_admin_timeseries(integer), public.mg_admin_top_writings(integer, text, integer),
  public.mg_admin_bot_summary(integer), public.mg_admin_love_analytics(integer), public.mg_admin_invalidate_loves(uuid, integer),
  public.mg_admin_find_user(text), public.mg_admin_recount_all()
from public, anon;
grant execute on function
  public.mg_jury_save_eval(uuid, int, int, int, int, int, text, boolean),
  public.mg_jury_set_nomination(uuid, uuid, text, text),
  public.mg_admin_create_award(integer, text, timestamptz, timestamptz, timestamptz),
  public.mg_award_standings(uuid), public.mg_admin_set_winner(uuid, uuid, integer, text), public.mg_admin_publish_winners(uuid),
  public.mg_admin_overview(), public.mg_admin_timeseries(integer), public.mg_admin_top_writings(integer, text, integer),
  public.mg_admin_bot_summary(integer), public.mg_admin_love_analytics(integer), public.mg_admin_invalidate_loves(uuid, integer),
  public.mg_admin_find_user(text), public.mg_admin_recount_all()
to authenticated;
grant execute on function public.mg_hall_of_fame() to anon, authenticated;

commit;

notify pgrst, 'reload schema';

select 'Magazine jury/awards/admin migration সফল ✅' as result;
