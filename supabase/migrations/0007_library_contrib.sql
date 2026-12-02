-- ============================================================
-- 0007_library_contrib.sql
-- কেন্দ্রীয় লাইব্রেরি: যে কোনো লগইন করা শিক্ষার্থী বইয়ের লিংক যোগ করতে পারবে (নামসহ দেখাবে),
-- আর লাইব্রেরি থেকে বই নিজের প্রোফাইল-শেলফে সেভ করতে পারবে।
-- আগে 0005 ও 0006 চালানো থাকতে হবে। নিরাপদে বারবার RUN করা যায়।
-- ============================================================
begin;

do $$
begin
  if to_regprocedure('public.is_rep(text)') is null then
    raise exception 'থামানো হলো: আগে 0006_dept_reps_community.sql RUN করুন।';
  end if;
end $$;

alter table public.resources add column if not exists uploader_name text;
alter table public.resources add column if not exists created_by uuid;

-- যে কেউ (লগইন করা) নিজের নামে https লিংক যোগ করতে পারবে; নিজেরটা নিজে মুছতে পারবে
drop policy if exists res_member_ins on public.resources;
create policy res_member_ins on public.resources for insert to authenticated
  with check (
    auth.uid() is not null
    and created_by = auth.uid()
    and url ~* '^https://[^[:space:]"''<>]+$'
    and char_length(coalesce(title, '')) between 2 and 140
  );
drop policy if exists res_member_del on public.resources;
create policy res_member_del on public.resources for delete to authenticated
  using (created_by is not null and created_by = auth.uid());

-- নিজের প্রোফাইল-শেলফ (লাইব্রেরি থেকে সেভ করা বই)
create table if not exists public.hub_shelf (
  user_id uuid not null default auth.uid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, resource_id)
);
alter table public.hub_shelf enable row level security;
revoke all on public.hub_shelf from anon, authenticated;
grant select, insert, delete on public.hub_shelf to authenticated;
drop policy if exists hub_shelf_own_read on public.hub_shelf;
create policy hub_shelf_own_read on public.hub_shelf for select to authenticated using (user_id = auth.uid());
drop policy if exists hub_shelf_own_ins on public.hub_shelf;
create policy hub_shelf_own_ins on public.hub_shelf for insert to authenticated with check (user_id = auth.uid());
drop policy if exists hub_shelf_own_del on public.hub_shelf;
create policy hub_shelf_own_del on public.hub_shelf for delete to authenticated using (user_id = auth.uid());

commit;

notify pgrst, 'reload schema';

select 'লাইব্রেরি কন্ট্রিবিউশন ও প্রোফাইল-শেলফ চালু হয়েছে ✅' as result;
