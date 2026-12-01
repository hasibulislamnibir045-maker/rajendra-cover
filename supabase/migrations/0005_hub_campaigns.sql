-- =============================================================
-- 0005_hub_campaigns.sql
-- হোম পেজের বিজ্ঞাপন ও ক্যাম্পেইন (উপরের স্লাইডার + মাঝের ব্যানার)
--
-- এই একটা ফাইল Supabase SQL Editor-এ পেস্ট করে RUN করলেই হবে।
--   * বারবার চালানো যাবে (re-runnable)
--   * কোনো পুরনো টেবিল বা ডাটা মোছে না
--   * সবাই শুধু চালু ক্যাম্পেইন দেখবে; যোগ/বদল/মোছা শুধু অ্যাডমিন
-- =============================================================

begin;

do $$
begin
  if to_regclass('public.profiles') is null then
    raise exception 'থামানো হলো: public.profiles টেবিল নেই। সঠিক Supabase প্রজেক্টে (dcwzxozhgysxhcptataq) চালাচ্ছেন কিনা দেখুন।';
  end if;
end $$;

alter table public.profiles add column if not exists is_admin boolean not null default false;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin is true) $$;
grant execute on function public.is_admin() to anon, authenticated;

-- কেউ যেন নিজেকে অ্যাডমিন বানিয়ে বিজ্ঞাপন বসাতে না পারে
-- (SQL Editor থেকে অ্যাডমিন বানানো আগের মতোই চলবে)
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

create table if not exists public.hub_campaigns (
  id          uuid primary key default gen_random_uuid(),
  placement   text not null default 'slider' check (placement in ('slider', 'banner')),
  title       text not null check (char_length(title) between 1 and 90),
  subtitle    text check (char_length(subtitle) <= 140),
  image_url   text check (image_url ~ '^https://[^[:space:]"''<>]+$'),
  -- javascript: ইত্যাদি লিংক আটকানো
  link_url    text check (link_url ~* '^((https?://|tel:|mailto:)[^[:space:]"''<>]+|(tuition\.html|mess\.html|marketplace/|#cover)[a-z0-9_./#?=&%-]*)$'),
  button_text text check (char_length(button_text) <= 30),
  is_ad       boolean not null default false,
  active      boolean not null default true,
  starts_on   date,
  ends_on     date,
  sort        integer not null default 0,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

alter table public.hub_campaigns enable row level security;
revoke all on public.hub_campaigns from anon, authenticated;
grant select on public.hub_campaigns to anon;
grant select, insert, update, delete on public.hub_campaigns to authenticated;

drop policy if exists hub_camp_read on public.hub_campaigns;
create policy hub_camp_read on public.hub_campaigns for select
  using (
    (active
      and (starts_on is null or starts_on <= (now() at time zone 'Asia/Dhaka')::date)
      and (ends_on   is null or ends_on   >= (now() at time zone 'Asia/Dhaka')::date))
    or public.is_admin()
  );
drop policy if exists hub_camp_insert on public.hub_campaigns;
create policy hub_camp_insert on public.hub_campaigns for insert to authenticated with check (public.is_admin());
drop policy if exists hub_camp_update on public.hub_campaigns;
create policy hub_camp_update on public.hub_campaigns for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists hub_camp_delete on public.hub_campaigns;
create policy hub_camp_delete on public.hub_campaigns for delete to authenticated using (public.is_admin());

-- ক্যাম্পেইনের ছবি (সবাই দেখবে, শুধু অ্যাডমিন আপলোড/মুছবে)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('campaigns', 'campaigns', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists hub_camp_img_insert on storage.objects;
create policy hub_camp_img_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'campaigns' and public.is_admin());
drop policy if exists hub_camp_img_read on storage.objects;
create policy hub_camp_img_read on storage.objects for select to authenticated
  using (bucket_id = 'campaigns' and public.is_admin());
drop policy if exists hub_camp_img_delete on storage.objects;
create policy hub_camp_img_delete on storage.objects for delete to authenticated
  using (bucket_id = 'campaigns' and public.is_admin());

commit;

notify pgrst, 'reload schema';

select 'ক্যাম্পেইন ব্যবস্থা চালু হয়েছে ✅  অ্যাডমিন প্যানেল → ক্যাম্পেইন' as result;
