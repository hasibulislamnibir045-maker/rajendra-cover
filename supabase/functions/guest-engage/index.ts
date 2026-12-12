// POST /functions/v1/guest-engage
//   { action: 'comment',    writing_id, name, body, parent_id?, hp?, t? }
//   { action: 'compliment', writing_id, name, kind, message?,   hp?, t? }
// For external (not logged-in) readers. Entries start as "pending" until an admin approves them.
// Deploy:  supabase functions deploy guest-engage --no-verify-jwt
// Optional: set TURNSTILE_SECRET to also require a Cloudflare Turnstile token (cf_token).
import { admin, cors, ipHash, isUuid, json } from '../_shared/util.ts';

async function turnstileOk(token: unknown, req: Request): Promise<boolean> {
  const secret = Deno.env.get('TURNSTILE_SECRET');
  if (!secret) return true;
  if (typeof token !== 'string' || !token) return false;
  const form = new URLSearchParams({ secret, response: token });
  const ip = req.headers.get('cf-connecting-ip');
  if (ip) form.set('remoteip', ip);
  const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
  return !!(await r.json()).success;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return json(req, { error: 'method_not_allowed' }, 405);

  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json(req, { error: 'bad_json' }, 400); }
  if (!isUuid(b.writing_id)) return json(req, { error: 'বাছাই করা লেখাটি সঠিক নয়' }, 400);

  // Bot traps: a hidden field real people never fill, and a form that was "submitted" within 3 seconds.
  if (typeof b.hp === 'string' && b.hp.length > 0) return json(req, { ok: true, status: 'pending' }); // pretend success
  const t = Number(b.t);
  if (!Number.isFinite(t) || Date.now() - t < 3000 || Date.now() - t > 6 * 3600_000) {
    return json(req, { error: 'ফর্মটি আবার লোড করে চেষ্টা করুন' }, 400);
  }
  if (!(await turnstileOk(b.cf_token, req))) return json(req, { error: 'যাচাই ব্যর্থ হয়েছে' }, 400);

  const ip = await ipHash(req);
  if (!ip) return json(req, { error: 'অনুরোধ যাচাই করা যায়নি' }, 400);
  const name = typeof b.name === 'string' ? b.name : '';
  const db = admin();

  if (b.action === 'comment') {
    const { data, error } = await db.rpc('mg__add_comment', {
      p_writing: b.writing_id, p_user: null, p_guest_name: name,
      p_body: typeof b.body === 'string' ? b.body : '', p_ip_hash: ip,
      p_parent: isUuid(b.parent_id) ? b.parent_id : null,
    });
    if (error) return json(req, { error: error.message }, 400);
    return json(req, { ok: true, status: data?.status ?? 'pending' });
  }
  if (b.action === 'compliment') {
    const { data, error } = await db.rpc('mg__add_compliment', {
      p_writing: b.writing_id, p_user: null, p_guest_name: name,
      p_kind: typeof b.kind === 'string' ? b.kind : '', p_message: typeof b.message === 'string' ? b.message : null,
      p_ip_hash: ip,
    });
    if (error) return json(req, { error: error.message }, 400);
    return json(req, { ok: true, status: data?.status ?? 'pending' });
  }
  return json(req, { error: 'unknown_action' }, 400);
});
