import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';

const db = new PGlite();
const sql = fs.readFileSync(new URL('../../migrations/0013_magazine_core.sql', import.meta.url), 'utf8');
let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra); } };
const throws = async (name, q, params) => {
  try { await db.query(q, params); fail++; console.log('FAIL (no error)', name); }
  catch (e) { pass++; console.log('PASS', name, '->', String(e.message).slice(0, 70)); }
};

// Supabase stubs
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text);
  create table public.profiles (id uuid primary key references auth.users(id), full_name text, is_admin boolean default false);
`);

// 1st run, 2nd run (idempotent)
await db.exec(sql); ok('migration run #1', true);
await db.exec(sql); ok('migration run #2 (idempotent)', true);

// 22 tables, all RLS on, no grants for anon/authenticated
const t = await db.query(`select count(*)::int n, count(*) filter (where relrowsecurity)::int rls from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relname like 'magazine\\_%'`);
ok('22 magazine tables', t.rows[0].n === 22, JSON.stringify(t.rows[0]));
ok('RLS on all 22', t.rows[0].rls === 22, JSON.stringify(t.rows[0]));
const g = await db.query(`select count(*)::int n from information_schema.role_table_grants where table_schema='public' and table_name like 'magazine\\_%' and grantee in ('anon','authenticated')`);
ok('no anon/authenticated grants', g.rows[0].n === 0, JSON.stringify(g.rows[0]));

// seeds
const s = await db.query(`select (select count(*) from magazine_categories)::int c, (select count(*) from magazine_badges)::int b, (select count(*) from magazine_settings)::int s`);
ok('seeds 10/7/4', s.rows[0].c === 10 && s.rows[0].b === 7 && s.rows[0].s === 4, JSON.stringify(s.rows[0]));

// data
const u = (await db.query(`insert into auth.users(email) values ('a@x.com'),('b@x.com') returning id`)).rows;
const a = (await db.query(`insert into magazine_authors(user_id, display_name, department) values ($1,'রাফিউল হাসান','English') returning id, slug`, [u[0].id])).rows[0];
ok('author slug generated (Bengali kept)', /^রাফিউল-হাসান-[0-9a-f]{6}$/.test(a.slug), a.slug);
const cat = (await db.query(`select id from magazine_categories where slug='poetry'`)).rows[0];
const w = (await db.query(`insert into magazine_writings(author_id, category_id, title) values ($1,$2,'সন্ধ্যার শেষ আলো') returning id, slug, status`, [a.id, cat.id])).rows[0];
ok('writing slug generated', /^সন্ধ্যার-শেষ-আলো-[0-9a-f]{6}$/.test(w.slug), w.slug);
const w2 = (await db.query(`insert into magazine_writings(author_id, title) values ($1,'My Campus, My Home!') returning slug`, [a.id])).rows[0];
ok('english slug', /^my-campus-my-home-[0-9a-f]{6}$/.test(w2.slug), w2.slug);

await throws('title too short', `insert into magazine_writings(author_id,title) values ($1,'ab')`, [a.id]);
await throws('published needs published_at', `update magazine_writings set status='published' where id=$1`, [w.id]);
await throws('bad status', `update magazine_writings set status='live' where id=$1`, [w.id]);
await throws('negative counter', `update magazine_writings set views_count=-1 where id=$1`, [w.id]);
const pub = await db.query(`update magazine_writings set status='published', published_at=now() where id=$1 returning status`, [w.id]);
ok('publish with date ok', pub.rows[0].status === 'published');

// love uniqueness
await db.query(`insert into magazine_loves(writing_id,user_id) values ($1,$2)`, [w.id, u[1].id]);
await throws('duplicate love blocked', `insert into magazine_loves(writing_id,user_id) values ($1,$2)`, [w.id, u[1].id]);

// comments need an author
await throws('comment without author', `insert into magazine_comments(writing_id, body) values ($1,'hello')`, [w.id]);
await db.query(`insert into magazine_comments(writing_id, guest_name, body) values ($1,'Guest','Nice')`, [w.id]);
const cm = (await db.query(`select status from magazine_comments`)).rows[0];
ok('guest comment defaults to pending', cm.status === 'pending');

// views: daily dedupe for counted, multiple uncounted allowed
await db.query(`insert into magazine_views(writing_id, visitor_key, counted) values ($1,'a:h1',true)`, [w.id]);
await throws('same visitor same day counted twice', `insert into magazine_views(writing_id, visitor_key, counted) values ($1,'a:h1',true)`, [w.id]);
await db.query(`insert into magazine_views(writing_id, visitor_key, counted, is_valid, reason) values ($1,'a:h1',false,false,'refresh')`, [w.id]);
ok('uncounted refresh rows allowed', true);

// jury scores
const j = (await db.query(`insert into magazine_jury_members(user_id, display_name) values ($1,'Teacher') returning id`, [u[1].id])).rows[0];
await throws('score over limit (creativity 21)', `insert into magazine_jury_evaluations(writing_id,jury_id,creativity) values ($1,$2,21)`, [w.id, j.id]);
const ev = (await db.query(`insert into magazine_jury_evaluations(writing_id,jury_id,creativity,language_score,originality,literary_quality,presentation) values ($1,$2,20,20,25,25,10) returning total`, [w.id, j.id])).rows[0];
ok('total generated = 100', ev.total === 100, String(ev.total));
await throws('one evaluation per jury per writing', `insert into magazine_jury_evaluations(writing_id,jury_id) values ($1,$2)`, [w.id, j.id]);

// awards + nominations
const aw = (await db.query(`insert into magazine_awards(year,title) values (2027,'Rajendra Literary Awards 2027') returning id`)).rows[0];
const ac = (await db.query(`insert into magazine_award_categories(award_id,code,name_bn,name_en,kind) values ($1,'best_poet','শ্রেষ্ঠ কবি','Best Poet','jury') returning id`, [aw.id])).rows[0];
await db.query(`insert into magazine_nominations(award_category_id,author_id) values ($1,$2)`, [ac.id, a.id]);
await throws('duplicate nomination (null writing) blocked', `insert into magazine_nominations(award_category_id,author_id) values ($1,$2)`, [ac.id, a.id]);
await throws('bad award kind', `insert into magazine_award_categories(award_id,code,name_bn,name_en,kind) values ($1,'x_y','a','b','vote')`, [aw.id]);
await db.query(`insert into magazine_award_winners(award_category_id,author_id,rank) values ($1,$2,1)`, [ac.id, a.id]);
await throws('one winner per rank', `insert into magazine_award_winners(award_category_id,author_id,rank) values ($1,$2,1)`, [ac.id, a.id]);

// certificate code auto
const cert = (await db.query(`insert into magazine_certificates(author_id,title,kind) values ($1,'Best Poet 2027','award') returning code`, [a.id])).rows[0];
ok('certificate code auto 12 chars', /^[0-9A-F]{12}$/.test(cert.code), cert.code);

// weekly + immutable archive
await throws('rank 11 rejected', `insert into magazine_weekly_results(week_start,week_end,metric,rank,author_id) values ('2026-12-05','2026-12-11','loved',11,$1)`, [a.id]);
await db.query(`insert into magazine_weekly_results(week_start,week_end,metric,rank,author_id,writing_id,score) values ('2026-12-05','2026-12-11','loved',1,$1,$2,5)`, [a.id, w.id]);
await db.query(`insert into magazine_weekly_archive(week_start,week_end,snapshot) values ('2026-12-05','2026-12-11','{"x":1}')`);
await throws('archive UPDATE blocked', `update magazine_weekly_archive set snapshot='{}'`);
await throws('archive DELETE blocked', `delete from magazine_weekly_archive`);

// cascade: deleting user removes author + writings
await db.query(`delete from auth.users where id=$1`, [u[0].id]);
const left = (await db.query(`select (select count(*) from magazine_authors)::int a, (select count(*) from magazine_writings)::int w`)).rows[0];
ok('user delete cascades', left.a === 0 && left.w === 0, JSON.stringify(left));

// updated_at trigger
const c1 = (await db.query(`select updated_at from magazine_categories where slug='poetry'`)).rows[0].updated_at;
await new Promise(r => setTimeout(r, 20));
const c2 = (await db.query(`update magazine_categories set icon='x' where slug='poetry' returning updated_at`)).rows[0].updated_at;
ok('updated_at touched', new Date(c2) > new Date(c1));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
