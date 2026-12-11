# Magazine DB tests

Runs migrations 0013–0015 in an in-memory Postgres (PGlite) with Supabase-style
`auth` / `storage` stubs and checks schema, RLS and anti-fraud rules per role
(anon, student, admin, jury, service_role).

    cd supabase/tests/magazine
    npm install
    npm test

Does not touch your real Supabase project.
