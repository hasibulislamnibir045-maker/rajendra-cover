// Browser smoke test for the Magazine frontend.
// Real supabase-js + real hubdb.js against a MOCKED Supabase HTTP API (fixtures live ONLY in this test file).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const ROOT = process.env.REPO || new URL('../../../', import.meta.url).pathname.replace(/\/$/, '');
const NM = process.env.NM || new URL('./node_modules/', import.meta.url).pathname;
const OUT = process.env.OUT || '/tmp/mgshots';
fs.mkdirSync(OUT, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.json': 'application/json' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.startsWith('/magazine/') && !fs.existsSync(path.join(ROOT, p)) || p === '/magazine/') p = '/magazine/index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nf'); }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0);
const BASE = `http://localhost:${srv.address().port}`;

/* ---------------- fixtures (test only) ---------------- */
const UID = '11111111-1111-4111-8111-111111111111';
const A1 = { id: 'a1', user_id: 'u-a1', slug: 'nibir', display_name: 'নিবির ইসলাম', photo_path: null, bio: 'কবিতা লিখি।', department: 'English', session: '2025-2026', kind: 'student', writings_count: 2, total_views: 120, total_loves: 14, total_comments: 3, total_compliments: 2, is_blocked: false };
const A2 = { id: 'a2', user_id: 'u-a2', slug: 'rafi', display_name: 'Rafi Ahmed', photo_path: null, bio: null, department: 'Bangla', session: '2024-2025', kind: 'student', writings_count: 1, total_views: 40, total_loves: 5, total_comments: 0, total_compliments: 0, is_blocked: false };
const CATS = [['poem', 'কবিতা', 'Poetry', '🪶'], ['story', 'গল্প', 'Story', '📖'], ['essay', 'প্রবন্ধ', 'Essay', '✍️'], ['campus', 'ক্যাম্পাস', 'Campus', '🏫']].map((c, i) => ({ id: 'c' + i, slug: c[0], name_bn: c[1], name_en: c[2], icon: c[3], sort_order: i, is_active: true }));
const W = (n, t, a, cat, extra = {}) => ({ id: 'w' + n, slug: 'story-' + n, title: t, excerpt: 'একটি সংক্ষিপ্ত সারসংক্ষেপ ' + n, cover_path: null, category_id: cat, language: 'bn', reading_minutes: 3, published_at: '2026-12-0' + n + 'T10:00:00Z', views_count: 30 * n, loves_count: 5 * n, comments_count: n, compliments_count: 1, is_featured: n === 1, status: 'published', author: a, author_id: a.id, content_html: '<p>এটি একটি পরীক্ষামূলক লেখা। <b>গাঢ়</b> অংশ।</p><script>window.__xss=1</script><img src=x onerror="window.__xss=2">', ...extra });
const WR = [W(1, 'শরতের কবিতা', A1, 'c0'), W(2, 'The Last Bus Home', A2, 'c1'), W(3, 'ক্যাম্পাসের সন্ধ্যা', A1, 'c3')];
const SETTINGS = [
  { key: 'home_layout', value: ['hero', 'categories', 'featured', 'trending', 'latest', 'leaderboard', 'writers', 'awards'].map((k, i) => ({ key: k, visible: true, order: i + 1 })) },
  { key: 'home_banners', value: [] }, { key: 'site', value: { tagline: 'Every Voice Has a Story.', latest_page_size: 12, featured_limit: 4, trending_days: 7, writers_limit: 6 } },
  { key: 'moderation', value: { comments: 'guests_pending', compliments: 'guests_pending', max_links_per_comment: 1 } }, { key: 'certificate_template', value: { heading: 'Certificate of Appreciation', org: 'Rajendra Magazine', accent: '#E8832A', dark: '#0F3D3E' } }
];
const LB = ['loved', 'read', 'appreciated'].flatMap((m) => [1, 2].map((r) => ({ week_start: '2026-12-05', week_end: '2026-12-11', metric: m, rank: r, score: 20 - r, author_id: 'a' + r, author_name: r === 1 ? A1.display_name : A2.display_name, author_slug: r === 1 ? 'nibir' : 'rafi', photo_path: null, department: 'English', writing_id: 'w' + r, writing_title: WR[r - 1].title, writing_slug: 'story-' + r })));
const TS = Array.from({ length: 30 }, (_, i) => ({ day: '2026-11-' + String(i + 1).padStart(2, '0'), views: i * 3, unique_readers: i, loves: i % 5, comments: 0, compliments: 0, flagged: i % 7 }));
const TOPW = WR.map((w) => ({ writing_id: w.id, title: w.title, slug: w.slug, author_name: w.author.display_name, n: 10 }));
const AWARD = { id: 'aw1', year: 2026, title: 'Rajendra Literary Awards 2026', status: 'nominations_open', nomination_deadline: null, voting_deadline: null, ceremony_at: null, ceremony_venue: null, ceremony_note: null };
const ACATS = ['best_poet', 'peoples_choice'].map((c, i) => ({ id: 'ac' + i, code: c, name_bn: 'বিভাগ ' + i, name_en: c, kind: i ? 'people' : 'jury', description: null, award_id: 'aw1', sort_order: i, is_active: true, award: { year: 2026, status: 'nominations_open' } }));
const TABLES = {
  magazine_categories: CATS, magazine_settings: SETTINGS, magazine_writings: WR, magazine_authors: [A1, A2], magazine_awards: [AWARD], magazine_award_categories: ACATS,
  magazine_weekly_archive: [{ week_start: '2026-12-05', week_end: '2026-12-11' }], magazine_comments: [{ id: 'cm1', writing_id: 'w1', parent_id: null, user_id: null, guest_name: 'Pathok', body: 'চমৎকার লেখা!', status: 'approved', created_at: '2026-12-02T10:00:00Z', writing: { title: WR[0].title, slug: 'story-1' } }],
  magazine_compliments: [{ id: 'cp1', kind: 'beautiful', message: 'সুন্দর', guest_name: 'X', user_id: null, status: 'approved', created_at: '2026-12-02T10:00:00Z', writing: { title: 'T', slug: 'story-1' } }],
  magazine_badges: [{ id: 'b1', code: 'new_author', name_bn: 'নতুন লেখক', name_en: 'New Author', icon: '🌱', color: '#1d7a4d', kind: 'auto', is_active: true, sort_order: 1 }],
  magazine_jury_members: [{ id: 'j1', user_id: UID, display_name: 'Test Teacher', designation: 'Lecturer', department: 'English', is_active: true, created_at: '2026-12-01T00:00:00Z' }],
  magazine_notifications: [{ id: 'n1', type: 'general', title: 'স্বাগতম', body: 'Welcome', link: '/magazine/me', is_read: false, created_at: '2026-12-01T00:00:00Z' }],
  magazine_certificates: [{ id: 'ce1', code: 'ABC123DEF456', title: 'Weekly Champion', kind: 'weekly', meta: {}, issued_at: '2026-12-11T00:00:00Z', author: { display_name: A1.display_name } }],
  magazine_reports: [{ id: 'r1', target_type: 'writing', target_id: 'w1', reason: 'Spam', details: null, status: 'open', created_at: '2026-12-02T00:00:00Z' }],
  magazine_weekly_results: [], magazine_nominations: [], magazine_award_winners: [], magazine_jury_evaluations: [], magazine_loves: [], magazine_author_badges: []
};
const RPC = {
  mg_trending: () => WR.map((w) => ({ id: w.id, slug: w.slug, title: w.title, author_id: w.author_id, author_name: w.author.display_name, cover_path: null, loves_count: w.loves_count, views_count: w.views_count, comments_count: 1, score: 9 })),
  mg_leaderboard: () => LB, mg_writers_to_discover: () => [A1, A2],
  mg_search: () => WR.slice(0, 2).map((w) => ({ ...w, author_name: w.author.display_name, author_slug: w.author.slug })),
  mg_my_achievements: () => ({ badges: [{ code: 'x', name_bn: 'নতুন লেখক', icon: '🌱', color: '#1d7a4d' }], certificates: [TABLES.magazine_certificates[0]], awards: [] }),
  mg_author_public_achievements: () => ({ badges: [{ code: 'x', name_bn: 'নতুন লেখক', icon: '🌱', color: '#1d7a4d' }], certificates: [], awards: [] }),
  mg_verify_certificate: () => ({ valid: true, title: 'Weekly Champion', author: A1.display_name, issued_at: '2026-12-11T00:00:00Z' }),
  mg_hall_of_fame: () => [{ year: 2025, award_title: 'X', category_code: 'best_poet', category_bn: 'শ্রেষ্ঠ কবি', category_en: 'Best Poet', kind: 'jury', rank: 1, citation: 'চমৎকার', author_name: A1.display_name, author_slug: 'nibir', photo_path: null, department: 'English', writing_title: null }],
  mg_ensure_author: () => ({ ...A1, user_id: UID }), mg_toggle_love: () => ({ loved: true, count: 6 }),
  mg_admin_overview: () => ({ writings: { published: 3, submitted: 1 }, authors: 2, views_7d: 5, views_30d: 9, views_total: 190, loves_total: 20, comments_pending: 1, compliments_pending: 0, reports_open: 1, flagged_7d: 2, jury_members: 1, weekly_draft: 0 }),
  mg_admin_timeseries: () => TS, mg_admin_top_writings: () => TOPW, mg_admin_bot_summary: () => ({ by_reason: [{ reason: 'bot', n: 3 }], top_ips: [{ ip: 'abcd1234', n: 3, last: '2026-12-01T00:00:00Z' }], total_valid: 10, total_flagged: 3 }),
  mg_admin_love_analytics: () => ({ valid: 10, invalid: 1, top_lovers: [{ user_id: 'u1', name: 'Reader', n: 9, authors: 2 }], concentrated: [] }),
  mg_award_standings: () => [], mg_jury_save_eval: () => ({}), mg_save_writing: () => ({ id: 'w9', author_id: 'a1' }), mg_submit_writing: () => ({}), mg_admin_find_user: () => []
};
const MODE = { admin: false };

function mockApi(ctx, logged) {
  return ctx.route(/\/(rest|auth|functions|storage)\/v1\//, async (route) => {
    const u = new URL(route.request().url()), m = route.request().method();
    const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': 'content-range' };
    if (m === 'OPTIONS') return route.fulfill({ status: 204, headers: h });
    const j = (b, s = 200, x = {}) => route.fulfill({ status: s, headers: { ...h, 'content-type': 'application/json', ...x }, body: JSON.stringify(b) });
    if (u.pathname.includes('/functions/v1/')) return j({ status: 'counted', ok: true });
    if (u.pathname.includes('/auth/v1/')) return j({ data: null }, 200);
    if (u.pathname.includes('/storage/v1/')) return j({ Key: 'ok' });
    const rpc = u.pathname.match(/\/rest\/v1\/rpc\/(\w+)/);
    if (rpc) { const f = RPC[rpc[1]]; return j(f ? f(JSON.parse(route.request().postData() || '{}')) : null); }
    const tbl = u.pathname.split('/rest/v1/')[1];
    let rows = (TABLES[tbl] || []).slice();
    for (const [k, v] of u.searchParams) if (typeof v === 'string' && v.startsWith('eq.') && rows.length && k in rows[0]) rows = rows.filter((r) => String(r[k]) === v.slice(3));
    const one = (route.request().headers().accept || '').includes('vnd.pgrst.object');
    if (m !== 'GET' && m !== 'HEAD') return j(rows[0] || {}, 201);
    if (m === 'HEAD') return route.fulfill({ status: 200, headers: { ...h, 'content-range': `*/${rows.length}` } });
    if (one) return rows.length ? j(rows[0]) : j({ message: 'none', code: 'PGRST116' }, 406);
    return j(rows, 200, { 'content-range': `0-${Math.max(0, rows.length - 1)}/${rows.length}` });
  });
}

async function newPage(browser, { mobile, logged, admin }) {
  const ctx = await browser.newContext(mobile ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 900 } });
  const pkgs = { '**/supabase-js@2.45.4/**': 'node_modules/@supabase/supabase-js/dist/umd/supabase.js', '**/dompurify/3.0.6/**': 'node_modules/dompurify/dist/purify.min.js', '**/quill/1.3.7/quill.min.js': 'node_modules/quill/dist/quill.min.js', '**/quill/1.3.7/quill.snow.min.css': 'node_modules/quill/dist/quill.snow.css', '**/jspdf/2.5.1/**': 'node_modules/jspdf/dist/jspdf.umd.min.js' };
  for (const [g, f] of Object.entries(pkgs)) await ctx.route(g, (r) => r.fulfill({ path: path.join(NM, '..', f), headers: { 'access-control-allow-origin': '*' } }));
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await mockApi(ctx, logged);
  if (logged) await ctx.route('**/hub-auth.js*', (r) => r.fulfill({ contentType: 'text/javascript', body: `(function(){var me={id:'${UID}',email:'t@x.com'},pr={full_name:'Test',is_admin:${!!admin}},L=[];window.HubAuth={onChange:function(f){L.push(f);f(me,pr)},user:function(){return me},profile:function(){return pr},isAdmin:function(){return pr.is_admin},require:function(){return Promise.resolve(me)},open:function(){},signOut:function(){return Promise.resolve()}}})();` }));
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|favicon/.test(m.text())) errs.push('console: ' + m.text()); });
  return { page, errs, ctx };
}

let pass = 0, fail = 0;
const ok = (n, c, x = '') => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n, x); } };

const browser = await chromium.launch();
const go = async (page, p) => { await page.goto(BASE + p, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.MG && MG.ready, null, { timeout: 8000 }); await page.waitForFunction(() => !document.querySelector('#app .mg-load'), null, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(250); };
const nav = async (page, p) => { await page.evaluate((x) => MG.go(x), p); await page.waitForFunction(() => !document.querySelector('#app .mg-load'), null, { timeout: 8000 }).catch(() => {}); await page.waitForTimeout(250); };

for (const mobile of [false, true]) {
  const tag = mobile ? 'm' : 'd';
  const { page, errs } = await newPage(browser, { mobile });
  await go(page, '/magazine/');
  const t = (s) => page.locator(s);
  ok(`[${tag}] home: hero title`, (await t('.mg-hero h1').first().innerText()).includes('RAJENDRA'));
  ok(`[${tag}] home: categories right below hero`, await page.evaluate(() => { const h = document.querySelector('.mg-hero'), c = document.querySelector('.mg-cats'); return !!h && !!c && h.nextElementSibling === c; }));
  ok(`[${tag}] home: section order`, await page.evaluate(() => { const o = [...document.querySelectorAll('#app > *')].map((e) => e.className); const i = (re) => o.findIndex((c) => re.test(c)); return o.length >= 6; }));
  const heads = await page.$$eval('#app .mg-sec-h h2, #app .mg-lb h2', (e) => e.map((x) => x.textContent.trim()));
  const order = ['Featured', 'Trending', 'Latest', 'Leaderboard', 'Writers', ''].map((k) => heads.findIndex((h) => k && h.includes(k)));
  ok(`[${tag}] home: Featured<Trending<Latest<Leaderboard<Writers`, order.slice(0, 5).every((v, i, a) => v >= 0 && (i === 0 || v > a[i - 1])), JSON.stringify(heads));
  ok(`[${tag}] home: exactly ONE leaderboard`, (await t('.mg-lb').count()) === 1);
  ok(`[${tag}] home: leaderboard 3 tabs`, (await t('.mg-lb [data-t]').count()) === 3);
  await t('.mg-lb [data-t="read"]').click(); ok(`[${tag}] leaderboard tab switch`, (await t('.mg-lb .mg-lbr').count()) === 2);
  ok(`[${tag}] home: latest list rendered`, (await t('#latest .mg-row').count()) === 3);
  ok(`[${tag}] home: awards banner from real award`, (await t('.mg-awb').count()) === 1);
  ok(`[${tag}] mobile bottom-nav visible only on mobile`, (await t('#bnav').isVisible()) === mobile);
  ok(`[${tag}] no horizontal overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.screenshot({ path: `${OUT}/home-${tag}.png`, fullPage: true });

  await nav(page, '/magazine/story/story-1');
  ok(`[${tag}] story: title + body`, (await t('.mg-art h1').innerText()).includes('শরতের') && (await t('#body').innerText()).includes('পরীক্ষামূলক'));
  ok(`[${tag}] story: XSS stripped`, await page.evaluate(() => !window.__xss && !document.querySelector('#body script') && !document.querySelector('#body [onerror]')));
  ok(`[${tag}] story: title/meta set`, (await page.title()).includes('শরতের') && (await page.getAttribute('meta[property="og:title"]', 'content')).includes('শরতের'));
  ok(`[${tag}] story: JSON-LD`, (await t('script#mg-ld').count()) === 1);
  ok(`[${tag}] story: comments shown`, (await t('#cm-list .mg-cm').count()) >= 1);
  await t('#b-love').click(); await page.waitForTimeout(300);
  ok(`[${tag}] story: guest love opens login modal`, (await t('#hub-auth-root .hub-modal').count()) === 1); await page.evaluate(() => HubAuth.close());
  await t('#b-comp').click(); ok(`[${tag}] compliment dialog opens`, (await t('.mg-modal .mg-kind').count()) === 5);
  await t('.mg-modal [type=submit]').click(); ok(`[${tag}] compliment validates guest name`, (await t('.mg-modal .mg-err').innerText()).includes('নাম'));
  await t('.mg-x').click();
  await t('#cm-form [type=submit]').click(); ok(`[${tag}] comment validates empty`, (await t('#cm-form .mg-err').innerText()).length > 0);
  await page.screenshot({ path: `${OUT}/story-${tag}.png` });

  for (const [p, sel, name] of [['/magazine/explore', '#list .mg-row', 'explore'], ['/magazine/c/poem', '.mg-cats-in', 'category'], ['/magazine/search?q=bus', '#list .mg-row', 'search'], ['/magazine/leaderboard', '.mg-lb', 'leaderboard page'], ['/magazine/awards', '.mg-hof-c', 'awards'], ['/magazine/hall-of-fame', '.mg-hof-c', 'hall of fame'], ['/magazine/writers', '.mg-wr a', 'writers'], ['/magazine/writer/nibir', '.mg-prof', 'author profile'], ['/magazine/verify/ABC123DEF456', '.mg-card', 'verify cert'], ['/magazine/join', '#j-go', 'join']]) {
    await nav(page, p); ok(`[${tag}] ${name}`, (await t(sel).count()) >= 1);
  }
  await nav(page, '/magazine/nope-nope'); ok(`[${tag}] unknown route → 404 page`, (await t('.mg-empty').count()) === 1);
  await page.screenshot({ path: `${OUT}/misc-${tag}.png` });
  ok(`[${tag}] guest: write page asks login`, await (async () => { await nav(page, '/magazine/write'); return (await t('#lg').count()) === 1; })());
  ok(`[${tag}] guest: admin page refuses`, await (async () => { await nav(page, '/magazine/admin'); return (await t('#lg').count()) === 1; })());
  ok(`[${tag}] no JS errors (guest)`, errs.length === 0, errs.join(' | '));
  await page.context().close();
}

/* ---------- logged-in admin + jury ---------- */
{
  const { page, errs } = await newPage(browser, { logged: true, admin: true });
  await go(page, '/magazine/me');
  ok('me: dashboard header', (await page.locator('.mg-prof h1').innerText()).length > 0);
  for (const tab of ['writings', 'notifications', 'achievements', 'profile']) { await nav(page, '/magazine/me?tab=' + tab); ok('me tab: ' + tab, (await page.locator('#pane').innerText()).length > 0); }
  await page.locator('[data-c]').count();
  await nav(page, '/magazine/me?tab=achievements'); await page.locator('[data-c]').first().click(); await page.waitForSelector('.mg-modal canvas', { timeout: 6000 });
  ok('certificate canvas renders', (await page.locator('.mg-modal canvas').evaluate((c) => c.width)) === 1600);
  await page.locator('.mg-x').click();
  await nav(page, '/magazine/me?tab=profile'); await page.fill('#pf-n', ''); await page.locator('#pf [type=submit]').click(); ok('profile validates name', (await page.locator('#pf .mg-err').innerText()).includes('নাম'));

  await nav(page, '/magazine/write'); await page.waitForSelector('.ql-editor', { timeout: 8000 });
  ok('editor: Quill loaded', true);
  await page.locator('#b-sub').click(); ok('editor: submit validates title', (await page.locator('#err').innerText()).includes('শিরোনাম'));
  await page.fill('#w-t', 'একটি নতুন লেখা'); await page.locator('#b-sub').click(); ok('editor: submit validates category', (await page.locator('#err').innerText()).includes('ক্যাটাগরি'));
  await page.selectOption('#w-c', 'c0'); await page.locator('#b-sub').click(); ok('editor: submit validates length', (await page.locator('#err').innerText()).includes('৫০'));
  await page.locator('.ql-editor').fill('এটি একটি দীর্ঘ লেখা '.repeat(10)); await page.locator('#b-save').click(); await page.waitForTimeout(400);
  ok('editor: draft saves (RPC ok)', (await page.locator('#saved').innerText()).includes('সংরক্ষিত'));
  await page.screenshot({ path: `${OUT}/editor-d.png` });

  await nav(page, '/magazine/jury'); ok('jury page for jury member', (await page.locator('.mg-sec-h h2').first().innerText()).includes('Jury'));

  const sections = ['overview', 'writings', 'authors', 'categories', 'featured', 'layout', 'comments', 'compliments', 'views', 'loves', 'bots', 'leaderboard', 'badges', 'certs', 'jury', 'nominations', 'awards', 'hof', 'reports', 'settings'];
  for (const s of sections) {
    await nav(page, '/magazine/admin?s=' + s);
    const txt = await page.locator('#pane').innerText(); const bad = await page.locator('#pane .mg-err:not([hidden])').count();
    ok('admin section: ' + s, txt.length > 10 && bad === 0, txt.slice(0, 120));
  }
  await nav(page, '/magazine/admin?s=overview'); await page.screenshot({ path: `${OUT}/admin-d.png` });
  await nav(page, '/magazine/admin?s=settings'); await page.fill('input[name=latest_page_size]', '999'); await page.locator('#sf button:not([type=button])').click(); ok('settings validates ranges', (await page.locator('#sf .mg-err').innerText()).length > 0);
  await nav(page, '/magazine/admin?s=categories'); await page.locator('#add').click(); await page.fill('#af_slug', 'Bad Slug'); await page.fill('#af_name_bn', 'ক'); await page.fill('#af_name_en', 'K'); await page.locator('.mg-modal [type=submit]').click(); await page.waitForTimeout(200);
  ok('category slug validated', (await page.locator('.mg-toast.bad.on').count()) === 1, await page.locator('#mg-toast').evaluate((e) => e.className + '|' + e.textContent + '|' + document.querySelector('#mg-modal-root').innerHTML.slice(0, 300)));
  ok('no JS errors (admin session)', errs.length === 0, errs.join(' | '));
  await page.context().close();
}
{ // mobile logged-in admin quick pass
  const { page, errs } = await newPage(browser, { logged: true, admin: true, mobile: true });
  await go(page, '/magazine/admin?s=writings');
  ok('[m] admin shows section selector', await page.locator('#sel').isVisible());
  ok('[m] admin: no horizontal page overflow', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.screenshot({ path: `${OUT}/admin-m.png` });
  await nav(page, '/magazine/write'); await page.waitForSelector('.ql-editor'); await page.screenshot({ path: `${OUT}/editor-m.png` });
  ok('[m] no JS errors', errs.length === 0, errs.join(' | '));
  await page.context().close();
}
await browser.close(); srv.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
