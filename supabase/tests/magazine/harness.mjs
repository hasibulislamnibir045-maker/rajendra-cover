// Shared test harness: in-memory Postgres (PGlite) + Supabase-like auth/storage stubs.
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';

export const M = new URL('../../migrations/', import.meta.url);
export const FILES = [
  '0013_magazine_core.sql', '0014_magazine_rls.sql', '0015_magazine_functions.sql',
  '0016_magazine_leaderboard.sql', '0017_magazine_jury_awards_admin.sql', '0018_magazine_admin_extras.sql',
];

export async function boot() {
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
  for (const f of FILES) await db.exec(fs.readFileSync(new URL(f, M), 'utf8'));
  await db.exec(`grant all on all tables in schema public to service_role; grant all on all sequences in schema public to service_role;`);

  const mk = async (email, name, dept, sess, admin = false) => {
    const id = (await db.query(`insert into auth.users(email) values ($1) returning id`, [email])).rows[0].id;
    await db.query(`insert into profiles(id, full_name, department, session, is_admin) values ($1,$2,$3,$4,$5)`, [id, name, dept, sess, admin]);
    return id;
  };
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
  const done = () => { console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); };
  return { db, ok, mk, q, denied, done };
}
