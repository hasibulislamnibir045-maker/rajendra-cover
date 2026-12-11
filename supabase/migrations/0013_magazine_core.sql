-- =============================================================
-- 0013_magazine_core.sql
-- Rajendra Magazine — Phase 2: মূল ডাটাবেস স্কিমা (২২টি টেবিল)
--
-- Supabase SQL Editor-এ পেস্ট করে RUN করলেই হবে।
--   * বারবার চালানো যাবে (idempotent) — কোনো টেবিল বা ডাটা মোছে না
--   * শুধু magazine_* টেবিল ও mg_* ফাংশন তৈরি করে; আগের কোনো টেবিল বদলায় না
--   * নতুন অ্যাকাউন্ট সিস্টেম নেই: user_id সবসময় auth.users / profiles.id
--   * প্রতিটি টেবিলে RLS চালু এবং anon/authenticated-এর সব অধিকার তোলা (deny-by-default)।
--     কে কী পড়বে/লিখবে তা 0014 (RLS) ও 0015 (ফাংশন)-এ খোলা হবে — তার আগে
--     এই টেবিলগুলো API দিয়ে কেউ পড়তে বা লিখতে পারবে না।
--   * counter (views/loves/comments...) ক্লায়েন্ট বদলাতে পারবে না — 0015 এর trigger/Edge Function বদলাবে।
-- =============================================================

begin;

-- ---------- 0) সঠিক প্রজেক্ট কিনা ---------------------------------
do $$
begin
  if to_regclass('public.profiles') is null
     or not exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = 'profiles' and column_name = 'id') then
    raise exception 'Magazine migration থামানো হলো: public.profiles টেবিল নেই। ভুল Supabase প্রজেক্টে চালাচ্ছেন কিনা দেখুন (সঠিক প্রজেক্ট: dcwzxozhgysxhcptataq)।';
  end if;
end $$;

-- ---------- 1) ছোট সহায়ক ফাংশন ------------------------------------
create or replace function public.mg_touch()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

-- বাংলা + ইংরেজি slug (বাংলা অক্ষর রেখে, বাকি সব '-')
create or replace function public.mg_slugify(p text)
returns text language sql immutable as $$
  select nullif(trim(both '-' from regexp_replace(lower(coalesce(p, '')), '[^a-z0-9ঀ-৿‌‍]+', '-', 'g')), '')
$$;

-- ---------- 2) ক্যাটাগরি -------------------------------------------
create table if not exists public.magazine_categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name_bn     text not null check (char_length(name_bn) between 1 and 60),
  name_en     text not null check (char_length(name_en) between 1 and 60),
  icon        text,
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- 3) লেখক (Student Hub প্রোফাইলের সাথে যুক্ত) -------------
create table if not exists public.magazine_authors (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null unique references auth.users(id) on delete cascade,  -- = profiles.id
  slug              text not null unique,
  display_name      text not null check (char_length(display_name) between 1 and 80),
  department        text,
  session           text,
  bio               text check (char_length(bio) <= 600),
  photo_path        text,
  kind              text not null default 'student' check (kind in ('student','alumni','teacher','guest')),
  is_blocked        boolean not null default false,
  -- নিচের counter গুলো শুধু trigger বদলাবে
  writings_count    integer not null default 0 check (writings_count >= 0),
  total_views       bigint  not null default 0 check (total_views >= 0),
  total_loves       bigint  not null default 0 check (total_loves >= 0),
  total_comments    bigint  not null default 0 check (total_comments >= 0),
  total_compliments bigint  not null default 0 check (total_compliments >= 0),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- ---------- 4) লেখা -------------------------------------------------
create table if not exists public.magazine_writings (
  id               uuid primary key default gen_random_uuid(),
  author_id        uuid not null references public.magazine_authors(id) on delete cascade,
  category_id      uuid references public.magazine_categories(id) on delete set null,
  title            text not null check (char_length(title) between 3 and 200),
  slug             text not null unique,
  excerpt          text check (char_length(excerpt) <= 300),
  content_html     text not null default '' check (char_length(content_html) <= 200000),  -- sanitize করা HTML
  content_text     text not null default '',                                              -- সার্চ/রিডিং টাইমের জন্য
  language         text not null default 'bn' check (language in ('bn','en','mixed')),
  cover_path       text,
  department       text,
  session          text,
  reading_minutes  integer not null default 1 check (reading_minutes between 1 and 240),
  status           text not null default 'draft'
                   check (status in ('draft','submitted','under_review','approved','published','rejected','archived')),
  reject_reason    text,
  is_featured      boolean not null default false,
  featured_order   integer,
  featured_at      timestamptz,
  submitted_at     timestamptz,
  reviewed_by      uuid references auth.users(id) on delete set null,
  reviewed_at      timestamptz,
  published_at     timestamptz,
  -- counter: শুধু trigger / Edge Function বদলাবে
  views_count       bigint not null default 0 check (views_count >= 0),
  unique_readers    bigint not null default 0 check (unique_readers >= 0),
  loves_count       bigint not null default 0 check (loves_count >= 0),
  comments_count    bigint not null default 0 check (comments_count >= 0),
  compliments_count bigint not null default 0 check (compliments_count >= 0),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint mg_published_has_date check (status <> 'published' or published_at is not null)
);

create or replace function public.mg_writing_slug()
returns trigger language plpgsql as $$
begin
  if new.slug is null or new.slug = '' then
    new.slug := coalesce(public.mg_slugify(left(new.title, 60)), 'story') || '-' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;
  return new;
end $$;

create or replace function public.mg_author_slug()
returns trigger language plpgsql as $$
begin
  if new.slug is null or new.slug = '' then
    new.slug := coalesce(public.mg_slugify(left(new.display_name, 40)), 'writer') || '-' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;
  return new;
end $$;

-- slug-এ not null থাকায় trigger-কে default দিয়ে আগে ধরতে হয়: default '' রাখা হলো
alter table public.magazine_writings alter column slug set default '';
alter table public.magazine_authors  alter column slug set default '';

create table if not exists public.magazine_writing_images (
  id          uuid primary key default gen_random_uuid(),
  writing_id  uuid not null references public.magazine_writings(id) on delete cascade,
  path        text not null,
  caption     text check (char_length(caption) <= 200),
  sort_order  integer not null default 0,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

-- ---------- 5) ভিউ (শুধু Edge Function লিখবে) -----------------------
create table if not exists public.magazine_views (
  id           bigint generated always as identity primary key,
  writing_id   uuid not null references public.magazine_writings(id) on delete cascade,
  visitor_key  text not null,                       -- 'u:<user_id>' অথবা 'a:<hash(ip+ua+salt)>' — কাঁচা IP রাখা হয় না
  user_id      uuid references auth.users(id) on delete set null,
  ip_hash      text,
  ua_class     text,                                -- browser / bot / unknown
  is_bot       boolean not null default false,
  is_valid     boolean not null default true,       -- false = সন্দেহজনক, র‍্যাংকিং ও গণনার বাইরে
  counted      boolean not null default false,      -- এই ভিউ views_count-এ ধরা হয়েছে
  reason       text,                                -- বাদ পড়ার কারণ (bot, rate_limit, refresh, ...)
  view_day     date not null default (now() at time zone 'Asia/Dhaka')::date,
  created_at   timestamptz not null default now()
);
-- একই দর্শক একই লেখা দিনে একবারের বেশি গণনায় আসবে না (refresh inflation বন্ধ)
create unique index if not exists uq_mg_views_daily
  on public.magazine_views (writing_id, visitor_key, view_day) where counted;

-- ---------- 6) লাভ ---------------------------------------------------
create table if not exists public.magazine_loves (
  id          uuid primary key default gen_random_uuid(),
  writing_id  uuid not null references public.magazine_writings(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  is_valid    boolean not null default true,        -- fraud ধরা পড়লে অ্যাডমিন false করবে
  created_at  timestamptz not null default now(),
  unique (writing_id, user_id)
);

-- ---------- 7) মন্তব্য ------------------------------------------------
create table if not exists public.magazine_comments (
  id          uuid primary key default gen_random_uuid(),
  writing_id  uuid not null references public.magazine_writings(id) on delete cascade,
  parent_id   uuid references public.magazine_comments(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete set null,
  guest_name  text check (char_length(guest_name) between 1 and 60),
  body        text not null check (char_length(body) between 1 and 1500),
  status      text not null default 'pending' check (status in ('pending','approved','hidden','spam')),
  ip_hash     text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint mg_comment_has_author check (user_id is not null or guest_name is not null)
);

-- ---------- 8) কমপ্লিমেন্ট -------------------------------------------
create table if not exists public.magazine_compliments (
  id          uuid primary key default gen_random_uuid(),
  writing_id  uuid not null references public.magazine_writings(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete set null,
  guest_name  text check (char_length(guest_name) between 1 and 60),
  kind        text not null default 'beautiful' check (kind in ('beautiful','inspiring','touching','brilliant','wow')),
  message     text check (char_length(message) <= 300),
  status      text not null default 'pending' check (status in ('pending','approved','hidden','spam')),
  ip_hash     text,
  created_at  timestamptz not null default now(),
  constraint mg_compliment_has_author check (user_id is not null or guest_name is not null)
);

-- ---------- 9) রিপোর্ট ------------------------------------------------
create table if not exists public.magazine_reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid references auth.users(id) on delete set null,
  target_type  text not null check (target_type in ('writing','comment','compliment','author')),
  target_id    uuid not null,
  reason       text not null check (char_length(reason) between 2 and 120),
  details      text check (char_length(details) <= 1000),
  status       text not null default 'open' check (status in ('open','resolved','dismissed')),
  resolved_by  uuid references auth.users(id) on delete set null,
  resolved_at  timestamptz,
  created_at   timestamptz not null default now()
);

-- ---------- 10) ব্যাজ -------------------------------------------------
create table if not exists public.magazine_badges (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique check (code ~ '^[a-z0-9_]{2,40}$'),
  name_bn      text not null,
  name_en      text not null,
  description  text,
  icon         text,
  color        text check (color is null or color ~ '^#[0-9A-Fa-f]{6}$'),
  kind         text not null default 'manual' check (kind in ('auto','manual')),
  is_active    boolean not null default true,
  sort_order   integer not null default 0,
  created_at   timestamptz not null default now()
);

create table if not exists public.magazine_author_badges (
  id          uuid primary key default gen_random_uuid(),
  author_id   uuid not null references public.magazine_authors(id) on delete cascade,
  badge_id    uuid not null references public.magazine_badges(id) on delete cascade,
  period_key  text not null default '',             -- যেমন সাপ্তাহিক চ্যাম্পিয়নের জন্য '2026-W50'
  awarded_by  uuid references auth.users(id) on delete set null,
  note        text,
  awarded_at  timestamptz not null default now(),
  unique (author_id, badge_id, period_key)
);

-- ---------- 11) বার্ষিক পুরস্কার ----------------------------------
create table if not exists public.magazine_awards (
  id                    uuid primary key default gen_random_uuid(),
  year                  integer not null unique check (year between 2020 and 2100),
  title                 text not null,
  status                text not null default 'upcoming'
                        check (status in ('upcoming','nominations_open','voting','judging','closed','announced')),
  nomination_deadline   timestamptz,
  voting_deadline       timestamptz,
  ceremony_at           timestamptz,
  ceremony_venue        text,
  ceremony_note         text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table if not exists public.magazine_award_categories (
  id           uuid primary key default gen_random_uuid(),
  award_id     uuid not null references public.magazine_awards(id) on delete cascade,
  code         text not null check (code ~ '^[a-z0-9_]{2,40}$'),
  name_bn      text not null,
  name_en      text not null,
  -- People's Choice (পাঠকের ভোট/লাভ) আর Jury Choice (শিক্ষক জুরি) আলাদা রাখতে 'kind'
  kind         text not null default 'jury' check (kind in ('jury','people','mixed')),
  description  text,
  sort_order   integer not null default 0,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (award_id, code)
);

create table if not exists public.magazine_nominations (
  id                 uuid primary key default gen_random_uuid(),
  award_category_id  uuid not null references public.magazine_award_categories(id) on delete cascade,
  author_id          uuid not null references public.magazine_authors(id) on delete cascade,
  writing_id         uuid references public.magazine_writings(id) on delete cascade,
  nominated_by       uuid references auth.users(id) on delete set null,
  source             text not null default 'jury' check (source in ('jury','admin','auto')),
  status             text not null default 'nominated' check (status in ('nominated','shortlisted','rejected','withdrawn')),
  private_note       text,                          -- শুধু জুরি/অ্যাডমিন দেখবে
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create unique index if not exists uq_mg_nomination_once
  on public.magazine_nominations (award_category_id, author_id, coalesce(writing_id, '00000000-0000-0000-0000-000000000000'::uuid));

create table if not exists public.magazine_award_winners (
  id                 uuid primary key default gen_random_uuid(),
  award_category_id  uuid not null references public.magazine_award_categories(id) on delete cascade,
  nomination_id      uuid references public.magazine_nominations(id) on delete set null,
  author_id          uuid not null references public.magazine_authors(id) on delete cascade,
  writing_id         uuid references public.magazine_writings(id) on delete set null,
  rank               integer not null default 1 check (rank between 1 and 3),   -- ১ = বিজয়ী
  citation           text,
  is_published       boolean not null default false,
  announced_at       timestamptz,
  created_at         timestamptz not null default now(),
  unique (award_category_id, rank)
);

-- ---------- 12) সার্টিফিকেট -----------------------------------------
create table if not exists public.magazine_certificates (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),  -- যাচাইয়ের কোড
  author_id         uuid not null references public.magazine_authors(id) on delete cascade,
  writing_id        uuid references public.magazine_writings(id) on delete set null,
  award_winner_id   uuid references public.magazine_award_winners(id) on delete set null,
  kind              text not null default 'custom' check (kind in ('weekly','award','jury','participation','custom')),
  title             text not null,
  meta              jsonb not null default '{}'::jsonb,
  issued_by         uuid references auth.users(id) on delete set null,
  issued_at         timestamptz not null default now()
);

-- ---------- 13) সাপ্তাহিক লিডারবোর্ড ---------------------------------
create table if not exists public.magazine_weekly_results (
  id           uuid primary key default gen_random_uuid(),
  week_start   date not null,
  week_end     date not null,
  metric       text not null check (metric in ('loved','read','appreciated')),
  rank         integer not null check (rank between 1 and 10),
  writing_id   uuid references public.magazine_writings(id) on delete set null,
  author_id    uuid not null references public.magazine_authors(id) on delete cascade,
  score        bigint not null default 0,            -- শুধু valid (fraud বাদ) গণনা
  excluded     bigint not null default 0,            -- বাদ দেওয়া সন্দেহজনক সংখ্যা (অ্যাডমিন রিভিউয়ের জন্য)
  status       text not null default 'draft' check (status in ('draft','published')),
  published_by uuid references auth.users(id) on delete set null,
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  unique (week_start, metric, rank),
  check (week_end >= week_start)
);

create table if not exists public.magazine_weekly_archive (
  id            uuid primary key default gen_random_uuid(),
  week_start    date not null unique,
  week_end      date not null,
  snapshot      jsonb not null,                      -- প্রকাশিত ফল ও ইতিহাস স্থায়ীভাবে
  published_by  uuid references auth.users(id) on delete set null,
  published_at  timestamptz not null default now(),
  created_at    timestamptz not null default now()
);

-- আর্কাইভ স্থায়ী: বদলানো বা মোছা যাবে না
create or replace function public.mg_archive_immutable()
returns trigger language plpgsql as $$
begin
  raise exception 'সাপ্তাহিক আর্কাইভ স্থায়ী — বদলানো বা মোছা যায় না';
end $$;

-- ---------- 14) জুরি বোর্ড ------------------------------------------
create table if not exists public.magazine_jury_members (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null unique references auth.users(id) on delete cascade,
  display_name  text not null,
  designation   text,
  department    text,
  is_active     boolean not null default true,
  added_by      uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now()
);

create table if not exists public.magazine_jury_evaluations (
  id               uuid primary key default gen_random_uuid(),
  writing_id       uuid not null references public.magazine_writings(id) on delete cascade,
  jury_id          uuid not null references public.magazine_jury_members(id) on delete cascade,
  creativity       integer not null default 0 check (creativity between 0 and 20),
  language_score   integer not null default 0 check (language_score between 0 and 20),
  originality      integer not null default 0 check (originality between 0 and 25),
  literary_quality integer not null default 0 check (literary_quality between 0 and 25),
  presentation     integer not null default 0 check (presentation between 0 and 10),
  total            integer generated always as (creativity + language_score + originality + literary_quality + presentation) stored,
  private_comment  text check (char_length(private_comment) <= 2000),
  status           text not null default 'draft' check (status in ('draft','submitted')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (writing_id, jury_id)
);

-- ---------- 15) নোটিফিকেশন ও সেটিংস --------------------------------
create table if not exists public.magazine_notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  type        text not null default 'general'
              check (type in ('general','writing_status','comment','compliment','love','badge','certificate','award','jury')),
  title       text not null,
  body        text,
  link        text,
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.magazine_settings (
  key         text primary key check (key ~ '^[a-z0-9_]{2,60}$'),
  value       jsonb not null,
  updated_by  uuid references auth.users(id) on delete set null,
  updated_at  timestamptz not null default now()
);

-- ---------- 16) ইনডেক্স ----------------------------------------------
create index if not exists idx_mg_cat_active        on public.magazine_categories (is_active, sort_order);
create index if not exists idx_mg_authors_stats     on public.magazine_authors (is_blocked, total_loves desc);
create index if not exists idx_mg_writings_pub      on public.magazine_writings (status, published_at desc);
create index if not exists idx_mg_writings_author   on public.magazine_writings (author_id, status);
create index if not exists idx_mg_writings_cat      on public.magazine_writings (category_id, status, published_at desc);
create index if not exists idx_mg_writings_feat     on public.magazine_writings (is_featured, featured_order) where is_featured;
create index if not exists idx_mg_writings_loves    on public.magazine_writings (loves_count desc) where status = 'published';
create index if not exists idx_mg_images_writing    on public.magazine_writing_images (writing_id, sort_order);
create index if not exists idx_mg_views_writing_ts  on public.magazine_views (writing_id, created_at desc);
create index if not exists idx_mg_views_visitor     on public.magazine_views (writing_id, visitor_key);
create index if not exists idx_mg_views_ip_ts       on public.magazine_views (ip_hash, created_at desc);
create index if not exists idx_mg_views_flagged     on public.magazine_views (created_at desc) where not is_valid;
create index if not exists idx_mg_loves_writing     on public.magazine_loves (writing_id, created_at desc);
create index if not exists idx_mg_loves_user        on public.magazine_loves (user_id);
create index if not exists idx_mg_comments_writing  on public.magazine_comments (writing_id, status, created_at desc);
create index if not exists idx_mg_comments_parent   on public.magazine_comments (parent_id);
create index if not exists idx_mg_comments_user     on public.magazine_comments (user_id);
create index if not exists idx_mg_compl_writing     on public.magazine_compliments (writing_id, status, created_at desc);
create index if not exists idx_mg_compl_user        on public.magazine_compliments (user_id);
create index if not exists idx_mg_reports_status    on public.magazine_reports (status, created_at desc);
create index if not exists idx_mg_author_badges     on public.magazine_author_badges (author_id);
create index if not exists idx_mg_award_cats        on public.magazine_award_categories (award_id, sort_order);
create index if not exists idx_mg_nominations_cat   on public.magazine_nominations (award_category_id, status);
create index if not exists idx_mg_nominations_auth  on public.magazine_nominations (author_id);
create index if not exists idx_mg_winners_author    on public.magazine_award_winners (author_id);
create index if not exists idx_mg_certs_author      on public.magazine_certificates (author_id, issued_at desc);
create index if not exists idx_mg_weekly_week       on public.magazine_weekly_results (week_start desc, metric, rank);
create index if not exists idx_mg_weekly_author     on public.magazine_weekly_results (author_id);
create index if not exists idx_mg_eval_writing      on public.magazine_jury_evaluations (writing_id);
create index if not exists idx_mg_eval_jury         on public.magazine_jury_evaluations (jury_id);
create index if not exists idx_mg_notif_user        on public.magazine_notifications (user_id, is_read, created_at desc);

-- ---------- 17) Trigger --------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['magazine_categories','magazine_authors','magazine_writings','magazine_comments',
                           'magazine_awards','magazine_nominations','magazine_jury_evaluations'] loop
    execute format('drop trigger if exists trg_%1$s_touch on public.%1$s', t);
    execute format('create trigger trg_%1$s_touch before update on public.%1$s for each row execute function public.mg_touch()', t);
  end loop;
end $$;

drop trigger if exists trg_mg_writing_slug on public.magazine_writings;
create trigger trg_mg_writing_slug before insert on public.magazine_writings
  for each row execute function public.mg_writing_slug();

drop trigger if exists trg_mg_author_slug on public.magazine_authors;
create trigger trg_mg_author_slug before insert on public.magazine_authors
  for each row execute function public.mg_author_slug();

drop trigger if exists trg_mg_archive_immutable on public.magazine_weekly_archive;
create trigger trg_mg_archive_immutable before update or delete on public.magazine_weekly_archive
  for each row execute function public.mg_archive_immutable();

-- ---------- 18) RLS চালু + deny-by-default -------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'magazine_categories','magazine_authors','magazine_writings','magazine_writing_images','magazine_views',
    'magazine_loves','magazine_comments','magazine_compliments','magazine_reports','magazine_badges',
    'magazine_author_badges','magazine_certificates','magazine_weekly_results','magazine_weekly_archive',
    'magazine_jury_members','magazine_jury_evaluations','magazine_nominations','magazine_awards',
    'magazine_award_categories','magazine_award_winners','magazine_notifications','magazine_settings'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
revoke all on sequence public.magazine_views_id_seq from anon, authenticated;

-- ---------- 19) ডিফল্ট ডাটা (কাঠামো; কোনো নকল পরিসংখ্যান নয়) ----------
insert into public.magazine_categories (slug, name_bn, name_en, icon, sort_order) values
  ('poetry',      'কবিতা',        'Poetry',      'feather',  1),
  ('story',       'গল্প',         'Story',       'book',     2),
  ('essay',       'প্রবন্ধ',       'Essay',       'scroll',   3),
  ('article',     'নিবন্ধ',        'Article',     'file',     4),
  ('fiction',     'কথাসাহিত্য',    'Fiction',     'masks',    5),
  ('campus-life', 'ক্যাম্পাস লাইফ', 'Campus Life', 'tree',     6),
  ('memories',    'স্মৃতিকথা',     'Memories',    'photo',    7),
  ('travel',      'ভ্রমণ',         'Travel',      'plane',    8),
  ('opinion',     'মতামত',        'Opinion',     'chat',     9),
  ('others',      'অন্যান্য',       'Others',      'dots',     10)
on conflict (slug) do nothing;

insert into public.magazine_badges (code, name_bn, name_en, description, color, kind, sort_order) values
  ('new_author',      'নতুন লেখক',        'New Author',      'প্রথম লেখা প্রকাশিত হলে',               '#E8832A', 'auto',   1),
  ('rising_star',     'উদীয়মান তারকা',    'Rising Star',     'দ্রুত বাড়তে থাকা পাঠকপ্রিয়তা',          '#E8832A', 'auto',   2),
  ('weekly_champion', 'সাপ্তাহিক চ্যাম্পিয়ন', 'Weekly Champion', 'সাপ্তাহিক লিডারবোর্ডে প্রথম স্থান',     '#0F3D3E', 'auto',   3),
  ('loved_writer',    'পাঠকের প্রিয় লেখক', 'Loved Writer',    'পাঠকদের অনেক ভালোবাসা পেয়েছেন',         '#C0392B', 'auto',   4),
  ('jury_selected',   'জুরি নির্বাচিত',     'Jury Selected',   'শিক্ষক জুরি বোর্ড মনোনীত করেছে',         '#0F3D3E', 'manual', 5),
  ('literary_gem',    'সাহিত্যরত্ন',       'Literary Gem',    'অসাধারণ সাহিত্যমান',                     '#B8860B', 'manual', 6),
  ('annual_winner',   'বার্ষিক বিজয়ী',    'Annual Winner',   'বার্ষিক সাহিত্য পুরস্কার বিজয়ী',         '#B8860B', 'auto',   7)
on conflict (code) do nothing;

insert into public.magazine_settings (key, value) values
  ('home_layout', '[
    {"key":"hero","visible":true,"order":1},
    {"key":"categories","visible":true,"order":2},
    {"key":"featured","visible":true,"order":3},
    {"key":"trending","visible":true,"order":4},
    {"key":"latest","visible":true,"order":5},
    {"key":"leaderboard","visible":true,"order":6},
    {"key":"writers","visible":true,"order":7},
    {"key":"awards","visible":true,"order":8}
  ]'::jsonb),
  ('home_banners', '[]'::jsonb),
  ('site', '{"tagline":"Every Voice Has a Story.","latest_page_size":12,"featured_limit":4,"trending_days":7,"writers_limit":6}'::jsonb),
  ('moderation', '{"comments":"guests_pending","compliments":"guests_pending","max_links_per_comment":1}'::jsonb)
on conflict (key) do nothing;

commit;
