-- ============================================================================
-- 0018 — অ্যাডমিন অতিরিক্ত ফাংশন: লেখক ব্লক/আনব্লক
-- (authors টেবিলে is_blocked কলামে সরাসরি write grant দেওয়া হয়নি; তাই RPC)
-- আগে 0013–0017 চালাতে হবে। বারবার চালালেও সমস্যা নেই।
-- ============================================================================
create or replace function public.mg_admin_set_author_blocked(p_author uuid, p_blocked boolean)
returns public.magazine_authors language plpgsql security definer set search_path = public as $$
declare a public.magazine_authors;
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  update public.magazine_authors set is_blocked = coalesce(p_blocked, false) where id = p_author returning * into a;
  if not found then raise exception 'লেখক পাওয়া যায়নি'; end if;
  return a;
end $$;

create or replace function public.mg_admin_set_author_kind(p_author uuid, p_kind text)
returns public.magazine_authors language plpgsql security definer set search_path = public as $$
declare a public.magazine_authors;
begin
  if not public.mg_is_admin() then raise exception 'শুধু অ্যাডমিন'; end if;
  if p_kind not in ('student','alumni','teacher','guest') then raise exception 'ধরন সঠিক নয়'; end if;
  update public.magazine_authors set kind = p_kind where id = p_author returning * into a;
  if not found then raise exception 'লেখক পাওয়া যায়নি'; end if;
  return a;
end $$;

revoke all on function public.mg_admin_set_author_blocked(uuid, boolean), public.mg_admin_set_author_kind(uuid, text) from public, anon;
grant execute on function public.mg_admin_set_author_blocked(uuid, boolean), public.mg_admin_set_author_kind(uuid, text) to authenticated;
