// Shared bits for the Magazine SEO functions. Uses ONLY the public (anon/publishable) key —
// the same one the browser uses — so RLS decides what is visible. No service key here.
const SB = process.env.SUPABASE_URL || 'https://dcwzxozhgysxhcptataq.supabase.co';
const KEY = process.env.SUPABASE_ANON_KEY || 'sb_publishable_i7C5FVxKNwaBPABgdFHOIQ_HKrxz5rM';

async function rest(path) {
  const r = await fetch(`${SB}/rest/v1/${path}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
  if (!r.ok) throw new Error('rest ' + r.status);
  return r.json();
}
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const origin = (req) => `https://${(req.headers['x-forwarded-host'] || req.headers.host || 'localhost').split(',')[0].trim()}`;
module.exports = { SB, rest, esc, origin };
