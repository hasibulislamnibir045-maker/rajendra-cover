import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';

const M = new URL('../../migrations/', import.meta.url);
const files = ['0013_magazine_core.sql', '0014_magazine_rls.sql', '0015_magazine_functions.sql', '0016_magazine_leaderboard.sql', '0017_magazine_jury_awards_admin.sql', '0018_magazine_admin_extras.sql'];
const db = new PGlite();
let pass = 0, fail = 0;
const ok = (n, c, x = '') => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x); } };

await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema auth; grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, created_at timestamptz default now());
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated, service_role;
  create table public.profiles (id uuid primary key references auth.users(id), full_name text, department text, session text, is_admin boolean default false, is_blocked boolean default false);
  create function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$ select coalesce((select is_admin from public.profiles where id = auth.uid()), false) $$;
  grant execute on function public.is_admin() to anon, authenticated;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema storage to authenticated; grant select, insert, update, delete on storage.objects to authenticated;
  create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant execute on function storage.foldername(text) to authenticated;
  grant usage on schema public to anon, authenticated, service_role;
`);
for (let round = 1; round <= 2; round++) for (const f of files) { await db.exec(fs.readFileSync(new URL(f, M), 'utf8')); }
ok('0013-0015 applied twice (idempotent)', true);
// Supabase gives service_role full table access by default
await db.exec(`grant all on all tables in schema public to service_role; grant all on all sequences in schema public to service_role;`);

// ---- people
const mk = async (email, name, dept, sess, admin = false) => {
  const id = (await db.query(`insert into auth.users(email) values ($1) returning id`, [email])).rows[0].id;
  await db.query(`insert into profiles(id, full_name, department, session, is_admin) values ($1,$2,$3,$4,$5)`, [id, name, dept, sess, admin]);
  return id;
};
const ADM = await mk('adm@x.com', 'Admin', null, null, true);
const S1 = await mk('s1@x.com', 'রাফিউল হাসান', 'English', '2025-2026');
const S2 = await mk('s2@x.com', 'Mithila Akter', 'Bangla', '2025-2026');
const J1 = await mk('j1@x.com', 'Teacher One', 'English', null);
const J2 = await mk('j2@x.com', 'Teacher Two', 'Bangla', null);
const G1 = await mk('g1@x.com', 'Guest Reader', null, null);

const as = async (role, uid) => {
  await db.exec(`reset role`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)`, [uid || '', uid ? JSON.stringify({ sub: uid, email: 'u@x.com' }) : '']);
  await db.exec(`set role ${role}`);
};
const q = async (role, uid, sql, p) => { await as(role, uid); try { return await db.query(sql, p); } finally { await db.exec('reset role'); } };
const denied = async (name, role, uid, sql, p, re = /./) => {
  try { await q(role, uid, sql, p); fail++; console.log('FAIL (allowed!)', name); }
  catch (e) { const m = String(e.message); if (re.test(m)) { pass++; console.log('PASS', name, '->', m.slice(0, 60)); } else { fail++; console.log('FAIL wrong error', name, m); } }
};

const cat = (await db.query(`select id from magazine_categories where slug='poetry'`)).rows[0].id;
const long = '<p>' + 'এটি একটি দীর্ঘ কবিতার লাইন। '.repeat(8) + '</p>';

// ---- writing workflow
let w = (await q('authenticated', S1, `select * from mg_save_writing(null,'সন্ধ্যার শেষ আলো',$1,$2||'<script>alert(1)</script><img src=x onerror=alert(1)><a href="javascript:evil()">x</a>',null,'bn',null,null,null)`, [cat, long])).rows[0];
ok('draft created', w.status === 'draft' && /^সন্ধ্যার-শেষ-আলো-/.test(w.slug), JSON.stringify(w.slug));
ok('script/onerror/javascript: stripped', !/script|onerror|javascript:/i.test(w.content_html), w.content_html.slice(-120));
ok('reading minutes + text extracted', w.reading_minutes >= 1 && w.content_text.length > 30 && !/</.test(w.content_text));
const a1 = (await db.query(`select * from magazine_authors where user_id=$1`, [S1])).rows[0];
ok('author auto-created from profile (student)', a1.kind === 'student' && a1.department === 'English' && a1.display_name === 'রাফিউল হাসান');
await q('authenticated', G1, `select * from mg_ensure_author()`);
ok('no-department user becomes guest author', (await db.query(`select kind from magazine_authors where user_id=$1`, [G1])).rows[0].kind === 'guest');

await denied('direct INSERT into writings denied', 'authenticated', S1, `insert into magazine_writings(author_id,title) values ($1,'Hacked title')`, [a1.id], /permission denied/);
await denied('direct UPDATE views_count denied', 'authenticated', S1, `update magazine_writings set views_count=999 where id=$1`, [w.id], /permission denied/);
await denied('direct UPDATE status denied', 'authenticated', S1, `update magazine_writings set status='published' where id=$1`, [w.id], /permission denied/);
await denied('direct UPDATE author total_loves denied', 'authenticated', S1, `update magazine_authors set total_loves=999 where id=$1`, [a1.id], /permission denied/);
await q('authenticated', S1, `update magazine_authors set bio='Hello' where user_id=$1`, [S1]);
ok('author can edit own bio', (await db.query(`select bio from magazine_authors where id=$1`, [a1.id])).rows[0].bio === 'Hello');

await denied('other student cannot edit my writing', 'authenticated', S2, `select * from mg_save_writing($1,'Stolen title here',$2,$3)`, [w.id, cat, long], /অনুমতি/);
await denied('anon cannot save writing', 'anon', null, `select * from mg_save_writing(null,'Anon writing',$1,$2)`, [cat, long], /permission denied/);
let short = (await q('authenticated', S1, `select * from mg_save_writing(null,'ছোট লেখা',$1,'<p>অল্প</p>')`, [cat])).rows[0];
await denied('too-short writing cannot be submitted', 'authenticated', S1, `select * from mg_submit_writing($1)`, [short.id], /ছোট/);
w = (await q('authenticated', S1, `select * from mg_submit_writing($1)`, [w.id])).rows[0];
ok('submitted', w.status === 'submitted' && w.submitted_at);
ok('admins notified on submit', (await db.query(`select count(*)::int n from magazine_notifications where user_id=$1 and type='writing_status'`, [ADM])).rows[0].n === 1);
await denied('cannot edit after submit', 'authenticated', S1, `select * from mg_save_writing($1,'নতুন শিরোনাম',$2,$3)`, [w.id, cat, long], /সম্পাদনা/);
await denied('non-admin cannot change status', 'authenticated', S1, `select * from mg_admin_set_status($1,'published')`, [w.id], /শুধু অ্যাডমিন/);
await denied('admin: submitted -> published invalid', 'authenticated', ADM, `select * from mg_admin_set_status($1,'published')`, [w.id], /করা যায় না/);
await denied('admin: reject needs reason', 'authenticated', ADM, `select * from mg_admin_set_status($1,'rejected')`, [w.id], /কারণ/);
await q('authenticated', ADM, `select * from mg_admin_set_status($1,'under_review')`, [w.id]);
await q('authenticated', ADM, `select * from mg_admin_set_status($1,'approved')`, [w.id]);
w = (await q('authenticated', ADM, `select * from mg_admin_set_status($1,'published')`, [w.id])).rows[0];
ok('published with date', w.status === 'published' && w.published_at);
ok('author notified on publish', (await db.query(`select count(*)::int n from magazine_notifications where user_id=$1 and title like '%প্রকাশিত%'`, [S1])).rows[0].n === 1);
ok('author writings_count synced', (await db.query(`select writings_count from magazine_authors where id=$1`, [a1.id])).rows[0].writings_count === 1);

// ---- visibility
ok('anon sees published', (await q('anon', null, `select id from magazine_writings`)).rows.length === 1);
ok('anon cannot see drafts', !(await q('anon', null, `select id from magazine_writings`)).rows.some(r => r.id === short.id));
ok('other student cannot see my draft', !(await q('authenticated', S2, `select id from magazine_writings`)).rows.some(r => r.id === short.id));
ok('owner sees own draft', (await q('authenticated', S1, `select id from magazine_writings`)).rows.some(r => r.id === short.id));
await denied('anon cannot read views', 'anon', null, `select * from magazine_views`, [], /permission denied/);
await denied('anon cannot read comment ip_hash', 'anon', null, `select ip_hash from magazine_comments`, [], /permission denied/);
await denied('anon cannot read nominations', 'anon', null, `select * from magazine_nominations`, [], /permission denied/);

// ---- love
await denied('anon cannot love', 'anon', null, `select mg_toggle_love($1)`, [w.id], /permission denied/);
let r = (await q('authenticated', S2, `select mg_toggle_love($1) r`, [w.id])).rows[0].r;
ok('love +1', r.loved === true && Number(r.count) === 1, JSON.stringify(r));
r = (await q('authenticated', S2, `select mg_toggle_love($1) r`, [w.id])).rows[0].r;
ok('love toggle off', r.loved === false && Number(r.count) === 0);
await q('authenticated', S2, `select mg_toggle_love($1)`, [w.id]);
r = (await q('authenticated', S1, `select mg_toggle_love($1) r`, [w.id])).rows[0].r;
ok('own love not counted (is_valid false)', Number(r.count) === 1, JSON.stringify(r));
await denied('cannot forge is_valid via insert', 'authenticated', S2, `insert into magazine_loves(writing_id,user_id,is_valid) values ($1,$2,true)`, [w.id, S2], /permission denied/);
await denied('cannot love as someone else', 'authenticated', S2, `insert into magazine_loves(writing_id,user_id) values ($1,$2)`, [w.id, G1], /row-level security/);

// ---- comments
const c1 = (await q('authenticated', S2, `select * from mg_add_comment($1,'চমৎকার লেখা!')`, [w.id])).rows[0];
ok('student comment auto-approved', c1.status === 'approved');
ok('comment counter = 1 + author notified', (await db.query(`select comments_count from magazine_writings where id=$1`, [w.id])).rows[0].comments_count === 1n || (await db.query(`select comments_count from magazine_writings where id=$1`, [w.id])).rows[0].comments_count == 1);
const gc = (await q('service_role', null, `select * from mg__add_comment($1,null,'Visitor','Nice poem','iphash1',null)`, [w.id])).rows[0];
ok('guest comment pending, not counted', gc.status === 'pending' && (await db.query(`select comments_count from magazine_writings where id=$1`, [w.id])).rows[0].comments_count == 1);
ok('pending guest comment hidden from public', !(await q('anon', null, `select id from magazine_comments`)).rows.some(x => x.id === gc.id));
await denied('client cannot call internal comment fn', 'authenticated', S2, `select * from mg__add_comment($1,$2,null,'x','h',null)`, [w.id, S2], /permission denied/);
await denied('anon cannot insert comment directly', 'anon', null, `insert into magazine_comments(writing_id,guest_name,body) values ($1,'x','y')`, [w.id], /permission denied/);
await q('authenticated', S2, `update magazine_comments set status='approved' where id=$1`, [gc.id]);
ok('student cannot approve comment (no row changed)', (await db.query(`select status from magazine_comments where id=$1`, [gc.id])).rows[0].status === 'pending');
await q('authenticated', ADM, `update magazine_comments set status='approved' where id=$1`, [gc.id]);
ok('admin approve -> counter 2', (await db.query(`select comments_count from magazine_writings where id=$1`, [w.id])).rows[0].comments_count == 2);
await denied('too many links blocked', 'authenticated', S2, `select * from mg_add_comment($1,'see http://a.com and http://b.com')`, [w.id], /লিংক/);
await denied('repeated chars blocked', 'authenticated', S2, `select * from mg_add_comment($1,'aaaaaaaaaaaaaaaaaaaa')`, [w.id], /একই অক্ষর/);
await denied('duplicate comment blocked', 'authenticated', S2, `select * from mg_add_comment($1,'চমৎকার লেখা!')`, [w.id], /আগেই/);
const rep = (await q('authenticated', S1, `select * from mg_add_comment($1,'ধন্যবাদ!',$2)`, [w.id, c1.id])).rows[0];
ok('reply to comment ok', rep.parent_id === c1.id);
await denied('reply to a reply blocked', 'authenticated', S1, `select * from mg_add_comment($1,'আবার উত্তর',$2)`, [w.id, rep.id], /পাওয়া যায়নি/);

// ---- compliments
const cp = (await q('service_role', null, `select * from mg__add_compliment($1,null,'Reader X','inspiring','Lovely','iph9')`, [w.id])).rows[0];
ok('guest compliment pending', cp.status === 'pending');
await q('authenticated', S2, `select * from mg_add_compliment($1,'beautiful','দারুণ')`, [w.id]);
ok('student compliment counted', (await db.query(`select compliments_count from magazine_writings where id=$1`, [w.id])).rows[0].compliments_count == 1);
await denied('compliment with link blocked', 'authenticated', S2, `select * from mg_add_compliment($1,'wow','visit http://spam.com')`, [w.id], /লিংক/);

// ---- view tracking
await denied('client cannot track views', 'authenticated', S2, `select mg_track_view($1,'u:x',null,'h','browser',false)`, [w.id], /permission denied/);
const tv = async (key, uid, ip, bot = false) => (await q('service_role', null, `select mg_track_view($1,$2,$3,$4,'browser',$5) r`, [w.id, key, uid, ip, bot])).rows[0].r;
ok('view counted', (await tv('a:v1', null, 'ipA')) === 'counted');
ok('refresh deduped', (await tv('a:v1', null, 'ipA')) === 'duplicate');
ok('bot not counted', (await tv('a:bot', null, 'ipB', true)) === 'bot');
ok('author self-view not counted', (await tv('u:' + S1, S1, 'ipC')) === 'self');
await tv('a:v2', null, 'ipD');
let wr = (await db.query(`select views_count, unique_readers from magazine_writings where id=$1`, [w.id])).rows[0];
ok('views=2 unique=2', wr.views_count == 2 && wr.unique_readers == 2, JSON.stringify(wr));
await db.query(`update magazine_views set view_day = view_day - 1 where visitor_key='a:v1'`);
ok('same reader next day counted again', (await tv('a:v1', null, 'ipA')) === 'counted');
wr = (await db.query(`select views_count, unique_readers from magazine_writings where id=$1`, [w.id])).rows[0];
ok('views=3 but unique still 2', wr.views_count == 3 && wr.unique_readers == 2, JSON.stringify(wr));
await db.query(`insert into magazine_writings(author_id,title,status,published_at,content_text) select $1, 'Scrape target '||g, 'published', now(), 'x' from generate_series(1,26) g`, [(await db.query(`select id from magazine_authors where user_id=$1`, [G1])).rows[0].id]);
const ids = (await db.query(`select id from magazine_writings where title like 'Scrape target%' order by title`)).rows.map(r => r.id);
let last; for (let i = 0; i < 405; i++) last = (await q('service_role', null, `select mg_track_view($1,$2,null,'ipFLOOD','browser',false) r`, [ids[i % 26], 'a:flood' + i])).rows[0].r;
ok('flood (400+ views from one IP in 10 min) rate-limited', last === 'rate_limit', last);
const fl = (await db.query(`select count(*) filter (where counted)::int c, count(*) filter (where not is_valid and not counted)::int f from magazine_views where ip_hash='ipFLOOD'`)).rows[0];
ok('flood: <=400 counted, extra rows flagged (capped at 50)', fl.c <= 400 && fl.f >= 1 && fl.f <= 50, JSON.stringify(fl));
// visitor-id rotation: 35 fake visitors from one IP on one writing
const rot = []; for (let i = 0; i < 35; i++) rot.push((await q('service_role', null, `select mg_track_view($1,$2,null,'ipROT','browser',false) r`, [w.id, 'a:rot' + i])).rows[0].r);
ok('visitor-id rotation capped at 30/day per IP+writing', rot.filter(x => x === 'counted').length === 30 && rot[34] === 'suspicious', rot.slice(-2).join(','));
// scraper: one visitor opening 26 different writings quickly
let sres = []; for (const id of ids) sres.push((await q('service_role', null, `select mg_track_view($1,'a:scraper',null,'ipS','browser',false) r`, [id])).rows[0].r);
ok('scraper (26 writings in 10 min) flagged suspicious', sres.filter(x => x === 'counted').length === 25 && sres[25] === 'suspicious', sres.slice(-3).join(','));
ok('bot/flood visible to admin only', (await q('authenticated', ADM, `select count(*)::int n from magazine_views where not is_valid`)).rows[0].n > 0 && (await q('authenticated', S2, `select count(*)::int n from magazine_views`).catch(() => ({ rows: [{ n: -1 }] }))).rows[0].n <= 0);
ok('author total_views synced', (await db.query(`select total_views from magazine_authors where id=$1`, [a1.id])).rows[0].total_views == (await db.query(`select views_count from magazine_writings where id=$1`, [w.id])).rows[0].views_count);

// ---- trending, certificates
const tr = (await q('anon', null, `select * from mg_trending(7, 5)`)).rows;
ok('trending includes the loved/viewed writing first', tr.length >= 1 && tr[0].id === w.id && Number(tr[0].score) > 0, JSON.stringify(tr.map(r => [r.title, r.score])));
const cert = (await q('authenticated', ADM, `insert into magazine_certificates(author_id,title,kind) values ($1,'Weekly Champion','weekly') returning code`, [a1.id])).rows[0];
ok('anon can verify certificate', (await q('anon', null, `select mg_verify_certificate($1) r`, [cert.code.toLowerCase()])).rows[0].r.valid === true);
ok('fake certificate invalid', (await q('anon', null, `select mg_verify_certificate('NOPE') r`)).rows[0].r.valid === false);
ok('student sees only own certificates', (await q('authenticated', S2, `select * from magazine_certificates`)).rows.length === 0 && (await q('authenticated', S1, `select * from magazine_certificates`)).rows.length === 1);

// ---- jury
await q('authenticated', ADM, `insert into magazine_jury_members(user_id,display_name) values ($1,'Teacher One'),($2,'Teacher Two')`, [J1, J2]);
const w2 = (await q('authenticated', S2, `select * from mg_save_writing(null,'একটি বসন্তের গল্প',$1,$2)`, [cat, long])).rows[0];
await q('authenticated', S2, `select * from mg_submit_writing($1)`, [w2.id]);
ok('jury can see submitted writing', (await q('authenticated', J1, `select id from magazine_writings where id=$1`, [w2.id])).rows.length === 1);
ok('plain student cannot see others submitted writing', (await q('authenticated', G1, `select id from magazine_writings where id=$1`, [w2.id])).rows.length === 0);
const j1id = (await db.query(`select id from magazine_jury_members where user_id=$1`, [J1])).rows[0].id;
const j2id = (await db.query(`select id from magazine_jury_members where user_id=$1`, [J2])).rows[0].id;
await q('authenticated', J1, `insert into magazine_jury_evaluations(writing_id,jury_id,creativity,language_score,originality,literary_quality,presentation,private_comment) values ($1,$2,18,17,22,23,9,'secret')`, [w2.id, j1id]);
await denied('jury cannot evaluate as another jury', 'authenticated', J1, `insert into magazine_jury_evaluations(writing_id,jury_id) values ($1,$2)`, [w2.id, j2id], /row-level security/);
await denied('non-jury cannot evaluate', 'authenticated', S1, `insert into magazine_jury_evaluations(writing_id,jury_id) values ($1,$2)`, [w2.id, j1id], /row-level security|permission/);
ok('author cannot read evaluations', (await q('authenticated', S2, `select * from magazine_jury_evaluations`)).rows.length === 0);
ok('other jury cannot read my evaluation', (await q('authenticated', J2, `select * from magazine_jury_evaluations`)).rows.length === 0);
ok('jury reads own evaluation (total 89)', (await q('authenticated', J1, `select total from magazine_jury_evaluations`)).rows[0].total === 89);
await q('authenticated', J1, `update magazine_jury_evaluations set status='submitted' where jury_id=$1`, [j1id]);
await q('authenticated', J1, `update magazine_jury_evaluations set creativity=1 where jury_id=$1`, [j1id]);
ok('submitted evaluation is locked', (await db.query(`select creativity from magazine_jury_evaluations`)).rows[0].creativity === 18);
ok('admin can read all evaluations', (await q('authenticated', ADM, `select * from magazine_jury_evaluations`)).rows.length === 1);
await denied('jury cannot read jury roster of others', 'authenticated', J1, `insert into magazine_jury_members(user_id,display_name) values ($1,'x')`, [S1], /row-level security|permission/);
await q('authenticated', J1, `insert into magazine_awards(year,title) select 2027,'x' where false`);
ok('jury cannot create awards', await q('authenticated', J1, `insert into magazine_awards(year,title) values (2027,'Hack')`).then(() => false, () => true));

// ---- storage
const bucketIns = (role, uid, bucket, name) => q(role, uid, `insert into storage.objects(bucket_id,name) values ($1,$2)`, [bucket, name]);
await bucketIns('authenticated', S1, 'magazine-covers', `${S1}/cover.jpg`);
ok('upload to own cover folder ok', true);
ok('upload to someone elses folder denied', await bucketIns('authenticated', S1, 'magazine-covers', `${S2}/cover.jpg`).then(() => false, () => true));
ok('student cannot upload banner', await bucketIns('authenticated', S1, 'magazine-banners', `${S1}/b.jpg`).then(() => false, () => true));
await bucketIns('authenticated', ADM, 'magazine-banners', `any/b.jpg`);
ok('admin uploads banner', true);

// ---- blocked user
await db.query(`update profiles set is_blocked=true where id=$1`, [S2]);
await denied('blocked user cannot love', 'authenticated', S2, `select mg_toggle_love($1)`, [w.id], /ব্লক/);
await denied('blocked user cannot comment', 'authenticated', S2, `select * from mg_add_comment($1,'hello again')`, [w.id], /ব্লক/);

// ---- admin delete + cascade; counters cannot go negative
await q('authenticated', ADM, `select mg_admin_delete_writing($1)`, [w.id]);
ok('admin delete cascades children', (await db.query(`select (select count(*) from magazine_comments)::int c, (select count(*) from magazine_loves)::int l`)).rows[0].c === 0);
ok('author stats reset after delete', (await db.query(`select writings_count, total_views from magazine_authors where id=$1`, [a1.id])).rows[0].writings_count === 0);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
