# Rajendra Magazine — Deployment Guide

"Every Voice Has a Story." Plain HTML/CSS/JS (no build step) + Supabase + Vercel. Same Supabase project and same login (HubAuth) as the rest of the Hub.

## 1. Database (Supabase → SQL Editor)
Paste and run **in order** (each file is idempotent):
`supabase/migrations/0013_magazine_core.sql` → `0014_magazine_rls.sql` → `0015_magazine_functions.sql` → `0016_magazine_leaderboard.sql` → `0017_magazine_jury_awards_admin.sql` → `0018_magazine_admin_extras.sql`

Check: `select count(*) from information_schema.tables where table_name like 'magazine\_%';` → 22.
If `pg_cron` is enabled (Database → Extensions) the weekly leaderboard is computed every Friday night (Dhaka); otherwise press **Compute** in Admin → Leaderboard.

## 2. Edge Functions (view tracking + guest comments/compliments)
```
supabase functions deploy track-view --no-verify-jwt
supabase functions deploy guest-engage --no-verify-jwt
supabase secrets set MG_HASH_SALT=<long-random-string> MG_ALLOWED_ORIGINS=https://<your-domain>
# optional spam protection: supabase secrets set TURNSTILE_SECRET=...
```
Details: `supabase/functions/README.md`. The service-role key lives only in Supabase's function runtime — never in the frontend.

## 3. Vercel
`vercel.json` (repo root) rewrites clean URLs (`/magazine/story/<slug>` …) to the SPA, serves link-preview HTML to social crawlers (`api/magazine-og.js`) and `/magazine/sitemap.xml` (`api/magazine-sitemap.js`). Just push/redeploy. Optional env vars: `SUPABASE_URL`, `SUPABASE_ANON_KEY` (defaults to the public key already used by the Hub).

## 4. First admin / jury
- Admin = existing `profiles.is_admin = true` users. Open `/magazine/admin`.
- Jury: Admin → Jury Management → add teacher by the email they registered with.
- Admin → Categories / Homepage Layout / Settings to configure. Nothing is pre-filled with fake stats; empty sections show proper empty states.

## 5. Tests
```
cd supabase/tests/magazine && npm i
npm test              # 219 DB checks (PGlite): schema, RLS/permissions, leaderboard, awards
NODE_PATH=$(npm root -g) npm run test:browser   # 107 UI checks (Playwright, mocked Supabase API)
```
