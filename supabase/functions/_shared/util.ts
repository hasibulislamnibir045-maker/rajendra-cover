// Shared helpers for Magazine Edge Functions (Deno runtime on Supabase).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';

export const admin = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

const ORIGINS = (Deno.env.get('MG_ALLOWED_ORIGINS') ?? '*').split(',').map((s) => s.trim()).filter(Boolean);

export function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  const allow = ORIGINS.includes('*') ? '*' : ORIGINS.includes(origin) ? origin : ORIGINS[0] ?? '';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

export function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });
}

export async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Raw IPs are never stored: only a salted hash.
export function clientIp(req: Request): string {
  return (
    req.headers.get('cf-connecting-ip') ??
    req.headers.get('x-real-ip') ??
    (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() ??
    ''
  );
}

export async function ipHash(req: Request): Promise<string | null> {
  const ip = clientIp(req);
  if (!ip) return null;
  const salt = Deno.env.get('MG_HASH_SALT') ?? '';
  return (await sha256(`ip|${ip}|${salt}`)).slice(0, 32);
}

const BOT_RE =
  /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|preview|headless|phantom|puppeteer|playwright|selenium|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|aiohttp|httpclient|go-http|java\/|okhttp|axios|node-fetch|scrapy|libwww|feedfetcher|embedly|telegram|discord|skype|bingpreview|yandex|baidu|ahrefs|semrush|mj12|dotbot/i;

export function uaClass(ua: string): 'bot' | 'browser' | 'unknown' {
  if (!ua) return 'unknown';
  if (BOT_RE.test(ua)) return 'bot';
  return /mozilla|opera|webkit|gecko/i.test(ua) ? 'browser' : 'unknown';
}

/** Verifies a Supabase user JWT sent by a logged-in reader. Returns the user id or null. */
export async function userFromRequest(req: Request): Promise<string | null> {
  const h = req.headers.get('authorization') ?? '';
  const token = h.toLowerCase().startsWith('bearer ') ? h.slice(7).trim() : '';
  // The publishable/anon key is not a user token — only real session JWTs (3 dot-separated parts) are checked.
  if (!token || token.split('.').length !== 3) return null;
  const { data, error } = await admin().auth.getUser(token);
  return error || !data?.user ? null : data.user.id;
}

export const isUuid = (s: unknown): s is string =>
  typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
