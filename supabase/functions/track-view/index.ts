// POST /functions/v1/track-view   { writing_id, vid? }
// Counts a view on the SERVER. The browser can never change counters.
// Deploy:  supabase functions deploy track-view --no-verify-jwt
import { admin, cors, ipHash, isUuid, json, sha256, uaClass, userFromRequest } from '../_shared/util.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return json(req, { error: 'method_not_allowed' }, 405);

  let body: { writing_id?: string; vid?: string };
  try { body = await req.json(); } catch { return json(req, { error: 'bad_json' }, 400); }
  if (!isUuid(body.writing_id)) return json(req, { error: 'bad_writing' }, 400);

  const ua = req.headers.get('user-agent') ?? '';
  const cls = uaClass(ua);
  const ip = await ipHash(req);
  const userId = await userFromRequest(req);
  const salt = Deno.env.get('MG_HASH_SALT') ?? '';
  const vid = typeof body.vid === 'string' ? body.vid.slice(0, 64) : '';

  // logged-in: one reader = one user id. Anonymous: salted hash of ip + browser + local visitor id.
  const visitorKey = userId ? `u:${userId}` : `a:${(await sha256(`v|${ip ?? ''}|${ua}|${vid}|${salt}`)).slice(0, 32)}`;

  const { data, error } = await admin().rpc('mg_track_view', {
    p_writing: body.writing_id,
    p_visitor_key: visitorKey,
    p_user: userId,
    p_ip_hash: ip,
    p_ua_class: cls,
    p_is_bot: cls === 'bot' || (cls === 'unknown' && !ua),
  });
  if (error) return json(req, { error: 'server_error' }, 500);
  // Only the status is returned; counters are read through normal (read-only) queries.
  return json(req, { status: data });
});
