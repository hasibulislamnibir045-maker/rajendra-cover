# Magazine Edge Functions

| Function | Who calls it | What it does |
|---|---|---|
| `track-view` | every reader's browser (anonymous or logged in) | counts a view on the server: bot filter, daily dedupe, rate limit, suspicious-traffic flag |
| `guest-engage` | external (not logged-in) readers | adds a **pending** comment or compliment, with honeypot + timing + optional Turnstile |

Raw IPs are never stored — only a salted hash. Counters can only be changed by these
functions (through `mg_track_view` / `mg__add_*`, which only `service_role` may run).

## Deploy (once)

    npm i -g supabase           # or: npx supabase ...
    supabase login
    supabase link --project-ref dcwzxozhgysxhcptataq
    supabase secrets set MG_HASH_SALT="$(openssl rand -hex 24)"
    supabase secrets set MG_ALLOWED_ORIGINS="https://<your-vercel-domain>,http://localhost:3000"
    supabase functions deploy track-view --no-verify-jwt
    supabase functions deploy guest-engage --no-verify-jwt

`--no-verify-jwt` is needed because anonymous visitors call these and the site's
publishable key is not a JWT. The functions do their own checks. `SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY` are provided to functions automatically — never put the
service-role key in the frontend.

Optional spam wall: `supabase secrets set TURNSTILE_SECRET=<cloudflare secret>` and send `cf_token` from the form.
