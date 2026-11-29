-- ============================================================================
-- CAMPUS HUT :: Migration 3 - marketplace upgrade
-- Supabase Dashboard > SQL Editor > New query > paste > Run
-- Purono kono data muchbe na. Bar bar Run korleo khoti nei.
-- Kono column na mille ekta error dekhiye pura script bondho hobe (kichui bodlabe na).
-- ============================================================================
begin;

-- 0) Age check: purono table gulo ja asha kora hocche ta ache kina
do $$
declare missing text;
begin
  select string_agg(w.t || '.' || w.c || coalesce(' (' || w.ty || ')', ''), ', ') into missing
  from (values
    ('products','id','uuid'),('products','seller_id','uuid'),('products','title',null),('products','price',null),
    ('products','category',null),('products','status',null),('products','approval',null),('products','is_hidden',null),
    ('orders','id','uuid'),('orders','buyer_id','uuid'),('orders','seller_id','uuid'),('orders','status',null),
    ('order_items','order_id','uuid'),('order_items','product_id','uuid'),('order_items','price',null),('order_items','qty',null),
    ('profiles','id','uuid'),('profiles','full_name',null),('profiles','role',null),('profiles','is_blocked',null),
    ('reports','id',null),('reports','product_id',null)
  ) as w(t,c,ty)
  where not exists (
    select 1 from information_schema.columns k
    where k.table_schema='public' and k.table_name=w.t and k.column_name=w.c and (w.ty is null or k.data_type=w.ty));
  if missing is not null then
    raise exception 'Campus Hut migration thamano holo. Ei column gulo pawa jayni: %', missing;
  end if;
end $$;

-- 1) Notun column
alter table public.products add column if not exists archived_at timestamptz;
alter table public.products add column if not exists attrs jsonb not null default '{}'::jsonb;
alter table public.orders   add column if not exists completed_at timestamptz;
alter table public.reports  add column if not exists resolved_at timestamptz;

-- marketplace admin = profiles.role = 'admin'
create or replace function public.ch_is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.profiles where id = auth.uid() and role::text = 'admin') $$;

-- 2) Notun table
create table if not exists public.ch_product_costs (
  product_id uuid primary key references public.products(id) on delete cascade,
  seller_id  uuid not null default auth.uid(),
  cost       numeric not null check (cost >= 0)
);
create table if not exists public.ch_sale_costs (
  order_id   uuid not null,
  product_id uuid not null,
  seller_id  uuid not null,
  cost       numeric not null,
  primary key (order_id, product_id)
);
create table if not exists public.ch_views (
  product_id uuid not null references public.products(id) on delete cascade,
  day        date not null default current_date,
  n          integer not null default 1,
  primary key (product_id, day)
);
create table if not exists public.ch_wishlist (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create table if not exists public.ch_reviews (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null,
  product_id uuid not null,
  seller_id  uuid not null,
  buyer_id   uuid not null,
  buyer_name text,
  rating     integer not null check (rating between 1 and 5),
  comment    text check (char_length(comment) <= 500),
  created_at timestamptz not null default now(),
  unique (order_id, product_id)
);
create table if not exists public.ch_shops (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  bio        text check (char_length(bio) <= 300),
  updated_at timestamptz not null default now()
);
create table if not exists public.ch_featured (
  product_id uuid primary key references public.products(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 3) Row Level Security
alter table public.ch_product_costs enable row level security;
alter table public.ch_sale_costs    enable row level security;
alter table public.ch_views         enable row level security;
alter table public.ch_wishlist      enable row level security;
alter table public.ch_reviews       enable row level security;
alter table public.ch_shops         enable row level security;
alter table public.ch_featured      enable row level security;

-- kena dam: shudhu bikreta nije
drop policy if exists ch_costs_own on public.ch_product_costs;
create policy ch_costs_own on public.ch_product_costs for all
  using (seller_id = auth.uid())
  with check (seller_id = auth.uid() and exists (select 1 from public.products p where p.id = product_id and p.seller_id = auth.uid()));
drop policy if exists ch_sale_costs_own on public.ch_sale_costs;
create policy ch_sale_costs_own on public.ch_sale_costs for select using (seller_id = auth.uid());

drop policy if exists ch_views_read on public.ch_views;
create policy ch_views_read on public.ch_views for select
  using (public.ch_is_admin() or exists (select 1 from public.products p where p.id = product_id and p.seller_id = auth.uid()));

drop policy if exists ch_wish_own on public.ch_wishlist;
create policy ch_wish_own on public.ch_wishlist for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists ch_reviews_read on public.ch_reviews;
create policy ch_reviews_read on public.ch_reviews for select
  using (buyer_id = auth.uid() or seller_id = auth.uid() or public.ch_is_admin());

drop policy if exists ch_shops_read on public.ch_shops;
drop policy if exists ch_shops_ins on public.ch_shops;
drop policy if exists ch_shops_upd on public.ch_shops;
create policy ch_shops_read on public.ch_shops for select using (true);
create policy ch_shops_ins  on public.ch_shops for insert with check (user_id = auth.uid());
create policy ch_shops_upd  on public.ch_shops for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists ch_feat_read on public.ch_featured;
drop policy if exists ch_feat_admin on public.ch_featured;
create policy ch_feat_read  on public.ch_featured for select using (true);
create policy ch_feat_admin on public.ch_featured for all using (public.ch_is_admin()) with check (public.ch_is_admin());

grant select on public.ch_shops, public.ch_featured to anon, authenticated;
grant select, insert, update, delete on public.ch_product_costs, public.ch_wishlist to authenticated;
grant select on public.ch_sale_costs, public.ch_views, public.ch_reviews to authenticated;
grant insert, update on public.ch_shops to authenticated;
grant insert, update, delete on public.ch_featured to authenticated;

-- 4) Trigger
-- Order sompurno hole: somoy ar tokhonkar kena dam save
create or replace function public.ch_stamp_completed() returns trigger
language plpgsql as $$
begin
  if new.status::text = 'completed' and old.status::text is distinct from 'completed' then
    new.completed_at := now();
  end if;
  return new;
end $$;
drop trigger if exists ch_stamp_completed on public.orders;
create trigger ch_stamp_completed before update on public.orders
  for each row execute function public.ch_stamp_completed();

create or replace function public.ch_snapshot_cost() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status::text = 'completed' and old.status::text is distinct from 'completed' then
    insert into ch_sale_costs (order_id, product_id, seller_id, cost)
    select new.id, c.product_id, new.seller_id, c.cost
    from order_items i join ch_product_costs c on c.product_id = i.product_id
    where i.order_id = new.id
    on conflict do nothing;
  end if;
  return null;
end $$;
drop trigger if exists ch_snapshot_cost on public.orders;
create trigger ch_snapshot_cost after update on public.orders
  for each row execute function public.ch_snapshot_cost();

-- Archive kora ponne notun order bondho
create or replace function public.ch_block_archived() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from products where id = new.product_id and archived_at is not null) then
    raise exception 'এই পণ্যটি আর বিক্রির জন্য নেই';
  end if;
  return new;
end $$;
drop trigger if exists ch_block_archived on public.order_items;
create trigger ch_block_archived before insert on public.order_items
  for each row execute function public.ch_block_archived();

-- Nirapotta: sadharon user nijeke admin banate ba nijer block tulte parbe na
-- (SQL Editor theke change korle ager motoi kaj korbe)
create or replace function public.ch_protect_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or ch_is_admin() then return new; end if;
  if tg_op = 'UPDATE' then
    -- purono man (null holeo) ferot boshano hoy
    new := jsonb_populate_record(new, (select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
      from jsonb_each(to_jsonb(old)) where key in ('role','is_blocked','is_admin')));
  elsif to_jsonb(new)->>'role' = 'admin' or to_jsonb(new)->>'is_admin' = 'true' then
    raise exception 'not allowed';
  end if;
  return new;
end $$;
drop trigger if exists ch_protect_profile on public.profiles;
create trigger ch_protect_profile before insert or update on public.profiles
  for each row execute function public.ch_protect_profile();

-- 5) Function (RPC)
create or replace function public.ch_ready() returns integer
language sql stable as $$ select 1 $$;

create or replace function public.ch_view(p_product uuid) returns void
language sql volatile security definer set search_path = public as $$
  insert into ch_views (product_id)
  select id from products
  where id = p_product and approval::text = 'approved' and not coalesce(is_hidden,false)
    and archived_at is null and seller_id is distinct from auth.uid()
  on conflict (product_id, day) do update set n = ch_views.n + 1
$$;

create or replace function public.ch_popular() returns table (product_id uuid, views bigint)
language sql stable security definer set search_path = public as $$
  select v.product_id, sum(v.n)::bigint from ch_views v
  where v.day > current_date - 30 group by v.product_id order by 2 desc limit 50
$$;

create or replace function public.ch_review(p_order uuid, p_product uuid, p_rating integer, p_comment text)
returns void language plpgsql security definer set search_path = public as $$
declare o record;
begin
  select id, buyer_id, seller_id, status::text as status into o from orders where id = p_order;
  if o.id is null or auth.uid() is null or o.buyer_id <> auth.uid() or o.buyer_id = o.seller_id or o.status <> 'completed'
     or not exists (select 1 from order_items where order_id = p_order and product_id = p_product) then
    raise exception 'শুধু সম্পন্ন অর্ডারের ক্রেতা রিভিউ দিতে পারবেন';
  end if;
  if exists (select 1 from profiles where id = auth.uid() and is_blocked) then
    raise exception 'আপনার অ্যাকাউন্ট ব্লক করা আছে';
  end if;
  insert into ch_reviews (order_id, product_id, seller_id, buyer_id, buyer_name, rating, comment)
  values (p_order, p_product, o.seller_id, auth.uid(),
          (select full_name from profiles where id = auth.uid()), p_rating, left(p_comment, 500))
  on conflict (order_id, product_id) do update
    set rating = excluded.rating, comment = excluded.comment, created_at = now();
end $$;

create or replace function public.ch_public_reviews(p_seller uuid)
returns table (id uuid, product_id uuid, buyer_name text, rating integer, comment text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select r.id, r.product_id, r.buyer_name, r.rating, r.comment, r.created_at
  from ch_reviews r where r.seller_id = p_seller order by r.created_at desc limit 100
$$;

create or replace function public.ch_ratings()
returns table (product_id uuid, seller_id uuid, total bigint, n bigint)
language sql stable security definer set search_path = public as $$
  select r.product_id, r.seller_id, sum(r.rating)::bigint, count(*)::bigint from ch_reviews r group by 1, 2
$$;

create or replace function public.ch_admin_data() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not ch_is_admin() then raise exception 'admin only'; end if;
  return jsonb_build_object(
    'users', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'full_name', p.full_name, 'department', to_jsonb(p)->>'department', 'session', to_jsonb(p)->>'session',
        'mobile', to_jsonb(p)->>'mobile', 'role', p.role, 'is_blocked', p.is_blocked, 'email', u.email, 'created_at', u.created_at)), '[]')
      from profiles p left join auth.users u on u.id = p.id),
    'products', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from products x),
    'orders', (select coalesce(jsonb_agg(to_jsonb(o) || jsonb_build_object('order_items',
        (select coalesce(jsonb_agg(to_jsonb(i)), '[]') from order_items i where i.order_id = o.id))), '[]') from orders o),
    'reports', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from reports r),
    'reviews', (select coalesce(jsonb_agg(to_jsonb(v)), '[]') from ch_reviews v)
  );
end $$;

create or replace function public.ch_admin_set_blocked(p_user uuid, p_blocked boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not ch_is_admin() then raise exception 'admin only'; end if;
  if exists (select 1 from profiles where id = p_user and role::text = 'admin') then
    raise exception 'অ্যাডমিন অ্যাকাউন্ট ব্লক করা যাবে না';
  end if;
  update profiles set is_blocked = p_blocked where id = p_user;
end $$;

create or replace function public.ch_admin_resolve_report(p_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not ch_is_admin() then raise exception 'admin only'; end if;
  update reports set resolved_at = now() where id::text = p_id;
end $$;

create or replace function public.ch_admin_delete_review(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not ch_is_admin() then raise exception 'admin only'; end if;
  delete from ch_reviews where id = p_id;
end $$;

revoke execute on function public.ch_review(uuid,uuid,integer,text), public.ch_admin_data(),
  public.ch_admin_set_blocked(uuid,boolean), public.ch_admin_resolve_report(text), public.ch_admin_delete_review(uuid) from public, anon;
grant execute on function public.ch_review(uuid,uuid,integer,text), public.ch_admin_data(),
  public.ch_admin_set_blocked(uuid,boolean), public.ch_admin_resolve_report(text), public.ch_admin_delete_review(uuid) to authenticated;
grant execute on function public.ch_ready(), public.ch_view(uuid), public.ch_popular(),
  public.ch_public_reviews(uuid), public.ch_ratings(), public.ch_is_admin() to anon, authenticated;

notify pgrst, 'reload schema';
commit;
