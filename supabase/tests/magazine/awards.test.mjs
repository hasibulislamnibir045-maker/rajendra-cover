// Tests for 0016 (leaderboard, badges, certificates, search) and 0017 (jury, awards, hall of fame, admin analytics)
import { boot } from './harness.mjs';
const { db, ok, mk, q, denied, done } = await boot();

const ADM = await mk('adm@x.com', 'Admin', null, null, true);
const A = await mk('a@x.com', 'Alpha Writer', 'English', '2025-2026');
const B = await mk('b@x.com', 'Beta Writer', 'Bangla', '2025-2026');
const C = await mk('c@x.com', 'Gamma Writer', 'History', '2024-2025');
const R1 = await mk('r1@x.com', 'Reader One', null, null);
const R2 = await mk('r2@x.com', 'Reader Two', null, null);
const BULK = await mk('bulk@x.com', 'Bulk Lover', null, null);
const J1 = await mk('j1@x.com', 'Teacher One', 'English', null);
const J2 = await mk('j2@x.com', 'Teacher Two', 'Bangla', null);

const author = async (uid) => (await q('authenticated', uid, `select * from mg_ensure_author()`)).rows[0];
const aA = await author(A), aB = await author(B), aC = await author(C);
const cat = (await db.query(`select id from magazine_categories where slug='poetry'`)).rows[0].id;
const text = '<p>' + 'কবিতার একটি দীর্ঘ লাইন এখানে। '.repeat(6) + '</p>';
const publish = async (aid, title, pubAt) => {
  const r = await db.query(`insert into magazine_writings(author_id,category_id,title,content_text,content_html,status,published_at)
    values ($1,$2,$3,'long enough content for tests here, long enough',$4,'published',$5) returning id`, [aid, cat, title, text, pubAt || new Date()]);
  return r.rows[0].id;
};

// ---- a past, fixed Saturday–Friday week
const WS = '2026-11-28';
ok('week helper: Saturday stays', (await db.query(`select mg_week_start('2026-11-28') d`)).rows[0].d.toISOString().startsWith('2026-11-28'));
ok('week helper: Friday maps back to Saturday', (await db.query(`select mg_week_start('2026-12-04') d`)).rows[0].d.toISOString().startsWith('2026-11-28'));
ok('week helper: Sunday maps back to Saturday', (await db.query(`select mg_week_start('2026-11-29') d`)).rows[0].d.toISOString().startsWith('2026-11-28'));
const wA = await publish(aA.id, 'Alpha poem', '2026-11-10');
const wA2 = await publish(aA.id, 'Alpha second', '2026-11-11');
const wB = await publish(aB.id, 'Beta poem', '2026-11-10');
const wC = await publish(aC.id, 'Gamma poem', '2026-11-10');
const day = (d, h = 10) => `2026-11-${d}T${String(h).padStart(2, '0')}:00:00+06:00`;
const love = (w, u, at, valid = true) => db.query(`insert into magazine_loves(writing_id,user_id,created_at) values ($1,$2,$3)`, [w, u, at]).then(async () => { if (!valid) await db.query(`update magazine_loves set is_valid=false where writing_id=$1 and user_id=$2`, [w, u]); });

// Alpha: 2 valid loves (R1,R2) ; Beta: 1 valid ; Gamma: 0 valid but 1 invalid-by-self ; Alpha self-love excluded
await love(wA, R1, day(29)); await love(wA, R2, day(30)); await love(wA2, A, day(29));   // self love invalid by trigger
await love(wB, R1, day(29));
await love(wC, C, day(29));                                                               // self love only
// Bulk lover: 41 loves in the week => excluded from rankings
await db.query(`insert into magazine_writings(author_id,category_id,title,content_text,status,published_at)
  select $1,$2,'Filler '||g,'x','published','2026-11-10' from generate_series(1,41) g`, [aC.id, cat]);
const fill = (await db.query(`select id from magazine_writings where title like 'Filler %'`)).rows;
for (const f of fill) await db.query(`insert into magazine_loves(writing_id,user_id,created_at) values ($1,$2,$3)`, [f.id, BULK, day(1, 12).replace('2026-11-01', '2026-12-01')]);
// views in the week
for (let i = 0; i < 5; i++) await db.query(`insert into magazine_views(writing_id,visitor_key,counted,is_valid,created_at,view_day) values ($1,$2,true,true,$3,'2026-11-29')`, [wB, 'a:b' + i, day(29)]);
for (let i = 0; i < 2; i++) await db.query(`insert into magazine_views(writing_id,visitor_key,counted,is_valid,created_at,view_day) values ($1,$2,true,true,$3,'2026-11-29')`, [wA, 'a:a' + i, day(29)]);
await db.query(`insert into magazine_views(writing_id,visitor_key,counted,is_valid,reason,created_at,view_day) values ($1,'a:bot',false,false,'bot',$2,'2026-11-29')`, [wA, day(29)]);
// appreciation
await db.query(`insert into magazine_comments(writing_id,user_id,body,status,created_at) values ($1,$2,'nice','approved',$3)`, [wC, R1, day(30)]);
await db.query(`insert into magazine_compliments(writing_id,user_id,kind,status,created_at) values ($1,$2,'wow','approved',$3)`, [wC, R2, day(30)]);
await db.query(`insert into magazine_compliments(writing_id,guest_name,kind,status,created_at) values ($1,'Spam','wow','pending',$2)`, [wC, day(30)]);
await db.query(`insert into magazine_comments(writing_id,user_id,body,status,created_at) values ($1,$2,'my own comment','approved',$3)`, [wA, A, day(30)]);

await denied('student cannot compute weekly', 'authenticated', A, `select mg_compute_weekly($1)`, [WS], /শুধু অ্যাডমিন/);
await denied('anon cannot compute weekly', 'anon', null, `select mg_compute_weekly($1)`, [WS], /permission denied/);
await denied('week must start Saturday', 'authenticated', ADM, `select mg_compute_weekly('2026-11-30')`, [], /শনিবার/);
const n = (await q('authenticated', ADM, `select mg_compute_weekly($1) n`, [WS])).rows[0].n;
const rows = (await db.query(`select metric, rank, score, excluded, a.display_name from magazine_weekly_results r join magazine_authors a on a.id=r.author_id where week_start=$1 order by metric, rank`, [WS])).rows;
const by = (m) => rows.filter((r) => r.metric === m);
ok('compute produced rows', n === rows.length && rows.length > 0, String(n));
ok('loved: Alpha=2 first, Beta=1 second, Gamma absent (self-love only)', by('loved').length === 2 && by('loved')[0].display_name === 'Alpha Writer' && Number(by('loved')[0].score) === 2 && by('loved')[1].display_name === 'Beta Writer', JSON.stringify(by('loved')));
ok('loved: self-love counted as excluded', Number(by('loved')[0].excluded) >= 1, JSON.stringify(by('loved')[0]));
ok('loved: bulk lover (41 loves) fully excluded', !by('loved').some((r) => r.display_name === 'Gamma Writer'));
ok('read: Beta=5 first, Alpha=2 second, bot view excluded', by('read')[0].display_name === 'Beta Writer' && Number(by('read')[0].score) === 5 && Number(by('read')[1].score) === 2 && Number(by('read')[1].excluded) === 1, JSON.stringify(by('read')));
ok('appreciated: Gamma=2 (approved only), Alpha own comment ignored', by('appreciated').length === 1 && by('appreciated')[0].display_name === 'Gamma Writer' && Number(by('appreciated')[0].score) === 2 && Number(by('appreciated')[0].excluded) === 1, JSON.stringify(by('appreciated')));
ok('draft results are NOT public', (await q('anon', null, `select * from magazine_weekly_results`)).rows.length === 0);
ok('mg_leaderboard empty before publish', (await q('anon', null, `select * from mg_leaderboard()`)).rows.length === 0);
// re-compute is idempotent for drafts
await q('authenticated', ADM, `select mg_compute_weekly($1)`, [WS]);
ok('recompute replaces draft (no duplicates)', (await db.query(`select count(*)::int n from magazine_weekly_results where week_start=$1`, [WS])).rows[0].n === rows.length);

// admin removes a suspicious author from "read" and ranks close up
const bRead = (await db.query(`select id from magazine_weekly_results where week_start=$1 and metric='read' and rank=1`, [WS])).rows[0].id;
await denied('student cannot remove a result', 'authenticated', A, `select mg_admin_remove_result($1)`, [bRead], /শুধু অ্যাডমিন/);
await q('authenticated', ADM, `select mg_admin_remove_result($1)`, [bRead]);
const rd = (await db.query(`select rank, a.display_name from magazine_weekly_results r join magazine_authors a on a.id=r.author_id where week_start=$1 and metric='read'`, [WS])).rows;
ok('removed author gone, next moves up to rank 1', rd.length === 1 && rd[0].rank === 1 && rd[0].display_name === 'Alpha Writer', JSON.stringify(rd));

await denied('student cannot publish', 'authenticated', A, `select mg_publish_weekly($1)`, [WS], /শুধু অ্যাডমিন/);
await q('authenticated', ADM, `select mg_publish_weekly($1)`, [WS]);
const lb = (await q('anon', null, `select * from mg_leaderboard()`)).rows;
ok('published leaderboard visible to anon (top 10 per metric)', lb.length === 4 && lb.every((r) => r.rank <= 10), String(lb.length));
ok('archive snapshot stored', (await q('anon', null, `select snapshot from magazine_weekly_archive`)).rows.length === 1);
await denied('cannot publish same week twice', 'authenticated', ADM, `select mg_publish_weekly($1)`, [WS], /ডপ্রকাশ|আর্কাইভ|ড্রাফট/);
await denied('cannot recompute a published week', 'authenticated', ADM, `select mg_compute_weekly($1)`, [WS], /প্রকাশিত/);
await denied('archive is permanent (UPDATE)', 'authenticated', ADM, `update magazine_weekly_archive set snapshot='{}'`, [], /permission denied|স্থায়ী/);
ok('rank-1 authors (Alpha loved+read, Gamma appreciated) got weekly_champion badge', (await db.query(`select count(*)::int n from magazine_author_badges ab join magazine_badges b on b.id=ab.badge_id where b.code='weekly_champion'`)).rows[0].n === 2);
ok('top-3 certificates issued (weekly)', (await db.query(`select count(*)::int n from magazine_certificates where kind='weekly'`)).rows[0].n === 4);
ok('winner notified', (await db.query(`select count(*)::int n from magazine_notifications where user_id=$1 and type='award'`, [A])).rows[0].n >= 1);
ok('new_author badge auto-awarded', (await db.query(`select count(*)::int n from magazine_author_badges ab join magazine_badges b on b.id=ab.badge_id where b.code='new_author' and ab.author_id=$1`, [aA.id])).rows[0].n === 1);
const ach = (await q('authenticated', A, `select mg_my_achievements() a`)).rows[0].a;
ok('my achievements lists badges + certificates', ach.badges.length >= 2 && ach.certificates.length >= 1, JSON.stringify(ach).slice(0, 120));
const pub = (await q('anon', null, `select mg_author_public_achievements($1) a`, [aA.id])).rows[0].a;
ok('public author achievements hide nothing private (no cert meta/ids)', pub.badges.length >= 1 && !('id' in (pub.certificates[0] || {})));

// ---- custom certificate
await denied('student cannot issue certificate', 'authenticated', A, `select mg_admin_issue_certificate($1,'Hack')`, [aA.id], /শুধু অ্যাডমিন/);
const cc = (await q('authenticated', ADM, `select * from mg_admin_issue_certificate($1,'Participation 2026','participation')`, [aB.id])).rows[0];
ok('custom certificate issued', /^[0-9A-F]{12}$/.test(cc.code));

// ---- search + writers to discover
ok('search finds by title', (await q('anon', null, `select * from mg_search('poem')`)).rows.length >= 3);
ok('search finds by author name', (await q('anon', null, `select * from mg_search('Gamma')`)).rows.length >= 1);
ok('search ignores 1-char query', (await q('anon', null, `select * from mg_search('a')`)).rows.length === 0);
ok('search is injection-safe (% and _ literal)', (await q('anon', null, `select * from mg_search('%%')`)).rows.length === 0);
ok('writers to discover returns authors with writings', (await q('anon', null, `select * from mg_writers_to_discover(6)`)).rows.length === 3);

// ---- jury
await q('authenticated', ADM, `insert into magazine_jury_members(user_id,display_name) values ($1,'Teacher One'),($2,'Teacher Two')`, [J1, J2]);
await denied('non-jury cannot save evaluation', 'authenticated', R1, `select mg_jury_save_eval($1,10,10,10,10,5)`, [wA], /জুরি/);
await denied('score over limit rejected', 'authenticated', J1, `select mg_jury_save_eval($1,21,10,10,10,5)`, [wA], /০–২০/);
await denied('originality max 25', 'authenticated', J1, `select mg_jury_save_eval($1,10,10,26,10,5)`, [wA], /০–২৫/);
let ev = (await q('authenticated', J1, `select * from mg_jury_save_eval($1,18,17,22,23,9,'private note',false)`, [wA])).rows[0];
ok('jury draft evaluation total 89', ev.total === 89 && ev.status === 'draft');
ev = (await q('authenticated', J1, `select * from mg_jury_save_eval($1,19,18,23,24,10,'final',true)`, [wA])).rows[0];
ok('jury submits evaluation total 94', ev.total === 94 && ev.status === 'submitted');
await denied('submitted evaluation locked', 'authenticated', J1, `select mg_jury_save_eval($1,1,1,1,1,1)`, [wA], /বদলানো যায় না/);
await q('authenticated', J2, `select * from mg_jury_save_eval($1,15,15,20,20,8,null,true)`, [wA]);
ok('author cannot read evaluations', (await q('authenticated', A, `select * from magazine_jury_evaluations`)).rows.length === 0);
ok('jury sees only own evaluation', (await q('authenticated', J1, `select * from magazine_jury_evaluations`)).rows.length === 1);

// ---- awards
await denied('student cannot create award', 'authenticated', A, `select mg_admin_create_award(2026,'X')`, [], /শুধু অ্যাডমিন/);
const aw = (await q('authenticated', ADM, `select * from mg_admin_create_award(2026,'Rajendra Literary Awards 2026')`)).rows[0];
const cats = (await db.query(`select code, kind from magazine_award_categories where award_id=$1 order by sort_order`, [aw.id])).rows;
ok('8 award categories created', cats.length === 8, String(cats.length));
ok('People\'s Choice is separate (kind=people) from jury choices', cats.find((c) => c.code === 'peoples_choice').kind === 'people' && cats.find((c) => c.code === 'jury_special').kind === 'jury');
ok('upcoming award hidden from public', (await q('anon', null, `select * from magazine_awards`)).rows.length === 0);
const poet = (await db.query(`select id from magazine_award_categories where award_id=$1 and code='best_poet'`, [aw.id])).rows[0].id;
const people = (await db.query(`select id from magazine_award_categories where award_id=$1 and code='peoples_choice'`, [aw.id])).rows[0].id;
await denied('nomination blocked while upcoming', 'authenticated', J1, `select mg_jury_set_nomination($1,$2,'nominate')`, [wA, poet], /চালু নেই/);
await q('authenticated', ADM, `update magazine_awards set status='nominations_open', nomination_deadline = now() + interval '30 days' where id=$1`, [aw.id]);
ok('open award visible to public', (await q('anon', null, `select * from magazine_awards`)).rows.length === 1);
await denied('student cannot nominate', 'authenticated', A, `select mg_jury_set_nomination($1,$2,'nominate')`, [wA, poet], /অনুমতি/);
let nom = (await q('authenticated', J1, `select * from mg_jury_set_nomination($1,$2,'nominate','strong imagery')`, [wA, poet])).rows[0];
ok('jury nominates', nom.status === 'nominated' && /Teacher One: strong imagery/.test(nom.private_note));
nom = (await q('authenticated', J2, `select * from mg_jury_set_nomination($1,$2,'shortlist','agree')`, [wA, poet])).rows[0];
ok('another jury shortlists + adds private comment', nom.status === 'shortlisted' && /Teacher Two: agree/.test(nom.private_note));
await q('authenticated', J1, `select * from mg_jury_set_nomination($1,$2,'nominate')`, [wB, poet]);
const nB = (await q('authenticated', J2, `select * from mg_jury_set_nomination($1,$2,'reject','weak')`, [wB, poet])).rows[0];
ok('jury rejects', nB.status === 'rejected');
await q('authenticated', J1, `select * from mg_jury_set_nomination($1,$2,'nominate')`, [wA, people]);
await q('authenticated', ADM, `select * from mg_jury_set_nomination($1,$2,'nominate')`, [wC, poet]);
ok('nominations hidden from public & authors', (await q('anon', null, `select * from magazine_nominations`).catch(() => ({ rows: [] }))).rows.length === 0 && (await q('authenticated', A, `select * from magazine_nominations`)).rows.length === 0);
ok('jury can read nominations (with private notes)', (await q('authenticated', J1, `select * from magazine_nominations`)).rows.length >= 3);
await q('authenticated', ADM, `update magazine_awards set nomination_deadline = now() - interval '1 day' where id=$1`, [aw.id]);
await denied('jury cannot nominate after deadline', 'authenticated', J1, `select mg_jury_set_nomination($1,$2,'nominate')`, [wA2, poet], /সময়সীমা/);
await q('authenticated', ADM, `select * from mg_jury_set_nomination($1,$2,'nominate')`, [wA2, poet]);
ok('admin may nominate after deadline', true);

await denied('standings admin-only', 'authenticated', J1, `select * from mg_award_standings($1)`, [aw.id], /শুধু অ্যাডমিন/);
const st = (await q('authenticated', ADM, `select * from mg_award_standings($1)`, [aw.id])).rows;
const stA = st.find((r) => r.category_code === 'best_poet' && r.writing_id === wA);
ok('standings: jury average from submitted evaluations (94+78)/2', stA && Number(stA.jury_avg) === 86 && stA.jury_count === 2, JSON.stringify(stA));
const peopleRow = st.find((r) => r.category_code === 'peoples_choice');
ok('People\'s Choice score = valid loves in award year (2 readers)', Number(peopleRow.people_score) === 2, JSON.stringify(peopleRow));
ok('rejected nominations not in standings', !st.some((r) => r.status === 'rejected'));

const winNom = (await db.query(`select id from magazine_nominations where award_category_id=$1 and writing_id=$2`, [poet, wA])).rows[0].id;
await denied('student cannot set winner', 'authenticated', A, `select mg_admin_set_winner($1,$2,1)`, [poet, winNom], /শুধু অ্যাডমিন/);
await denied('nomination must belong to category', 'authenticated', ADM, `select mg_admin_set_winner($1,$2,1)`, [people, winNom], /ক্যাটাগরির নয়/);
await q('authenticated', ADM, `select mg_admin_set_winner($1,$2,1,'চমৎকার কবিতা')`, [poet, winNom]);
ok('unpublished winner hidden', (await q('anon', null, `select * from mg_hall_of_fame()`)).rows.length === 0);
await denied('student cannot publish winners', 'authenticated', A, `select mg_admin_publish_winners($1)`, [aw.id], /শুধু অ্যাডমিন/);
const pw = (await q('authenticated', ADM, `select mg_admin_publish_winners($1) n`, [aw.id])).rows[0].n;
ok('winners published (1)', pw === 1);
const hof = (await q('anon', null, `select * from mg_hall_of_fame()`)).rows;
ok('Hall of Fame public + permanent', hof.length === 1 && hof[0].author_name === 'Alpha Writer' && hof[0].year === 2026 && hof[0].citation === 'চমৎকার কবিতা', JSON.stringify(hof[0]));
ok('award status -> announced', (await db.query(`select status from magazine_awards where id=$1`, [aw.id])).rows[0].status === 'announced');
ok('award certificate issued', (await db.query(`select count(*)::int n from magazine_certificates where kind='award' and author_id=$1`, [aA.id])).rows[0].n === 1);
ok('annual_winner badge granted', (await db.query(`select count(*)::int n from magazine_author_badges ab join magazine_badges b on b.id=ab.badge_id where b.code='annual_winner' and ab.author_id=$1`, [aA.id])).rows[0].n === 1);
await denied('published winner cannot be silently replaced', 'authenticated', ADM, `select mg_admin_set_winner($1,$2,1)`, [poet, winNom], /ইতিমধ্যে ঘোষিত/);
const awardCode = (await db.query(`select code from magazine_certificates where kind='award' limit 1`)).rows[0].code;
ok('verify award certificate (public)', (await q('anon', null, `select mg_verify_certificate($1) r`, [awardCode])).rows[0].r.valid === true);

// ---- admin analytics + user lookup
for (const f of ['mg_admin_overview()', 'mg_admin_timeseries(7)', "mg_admin_top_writings(30,'views',5)", 'mg_admin_bot_summary(7)', 'mg_admin_love_analytics(14)', "mg_admin_find_user('a@x.com')"]) {
  await denied('analytics admin-only: ' + f.split('(')[0], 'authenticated', A, `select * from ${f}`, [], /শুধু অ্যাডমিন/);
  await denied('analytics not for anon: ' + f.split('(')[0], 'anon', null, `select * from ${f}`, [], /permission denied/);
}
const ov = (await q('authenticated', ADM, `select mg_admin_overview() o`)).rows[0].o;
ok('overview counts are real', ov.authors === 5 || ov.authors >= 3, JSON.stringify(ov).slice(0, 160));
ok('overview: writings by status', ov.writings.published >= 4);
const ts = (await q('authenticated', ADM, `select * from mg_admin_timeseries(7)`)).rows;
ok('timeseries returns 7 consecutive days', ts.length === 7);
const lo = (await q('authenticated', ADM, `select mg_admin_love_analytics(60) a`)).rows[0].a;
ok('love analytics flags the bulk lover', lo.top_lovers.some((l) => l.n >= 41), JSON.stringify(lo.top_lovers).slice(0, 100));
const inv = (await q('authenticated', ADM, `select mg_admin_invalidate_loves($1,365) n`, [R1])).rows[0].n;
ok('admin can invalidate a user\'s loves (counters recomputed)', inv >= 1 && Number((await db.query(`select loves_count from magazine_writings where id=$1`, [wB])).rows[0].loves_count) === 0);
const fu = (await q('authenticated', ADM, `select * from mg_admin_find_user('B@X.com')`)).rows;
ok('admin finds a user by email (case-insensitive)', fu.length === 1 && fu[0].id === B);
ok('recount all works', (await q('authenticated', ADM, `select mg_admin_recount_all() n`)).rows[0].n >= 4);

// ---- 0018: admin block/unblock author + kind
const aBlk = (await db.query(`select id from magazine_authors where user_id=$1`, [B])).rows[0].id;
await denied('block author: non-admin refused', 'authenticated', A, `select mg_admin_set_author_blocked($1,true)`, [aBlk], /শুধু অ্যাডমিন/);
await denied('block author: anon refused', 'anon', null, `select mg_admin_set_author_blocked($1,true)`, [aBlk], /permission denied/);
ok('admin blocks an author', (await q('authenticated', ADM, `select (mg_admin_set_author_blocked($1,true)).is_blocked b`, [aBlk])).rows[0].b === true);
ok('blocked author hidden from public', (await q('anon', null, `select count(*)::int n from magazine_authors where id=$1`, [aBlk])).rows[0].n === 0);
ok('admin unblocks', (await q('authenticated', ADM, `select (mg_admin_set_author_blocked($1,false)).is_blocked b`, [aBlk])).rows[0].b === false);
await denied('invalid author kind rejected', 'authenticated', ADM, `select mg_admin_set_author_kind($1,'god')`, [aBlk], /ধরন সঠিক নয়/);
ok('admin sets kind', (await q('authenticated', ADM, `select (mg_admin_set_author_kind($1,'alumni')).kind k`, [aBlk])).rows[0].k === 'alumni');

done();
