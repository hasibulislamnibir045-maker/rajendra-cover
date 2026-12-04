/* ===== Sports Zone live popup for the main Student Hub site (Google-style) =====
   Small floating "Live" pill (flag + score) -> tap = score card -> tap "Stats, news and more" = Sports Zone match centre.
   Shows only while a match is live. Public read-only data; Realtime + polling fallback. */
(function () {
  if (window.__szw) return;
  if (typeof supabase === 'undefined') { var tries = 0, w = setInterval(function () { if (typeof supabase !== 'undefined') { clearInterval(w); window.__szwInit(); } else if (++tries > 80) clearInterval(w); }, 250); window.__szwInit = function () { }; var deferred = true; }
  window.__szwInit = function () { init(); };
  if (!deferred) init();
  function init() {
  if (window.__szw) return; window.__szw = 1;
  var URL = window.SUPABASE_URL || 'https://dcwzxozhgysxhcptataq.supabase.co', KEY = window.SUPABASE_ANON_KEY || 'sb_publishable_i7C5FVxKNwaBPABgdFHOIQ_HKrxz5rM';
  var sb = supabase.createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  var LIVE = ['live', 'paused', 'ht', 'pens', 'innings_break'];
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var css = document.createElement('style');
  css.textContent = '.szw-pill{position:fixed;top:74px;right:10px;z-index:9990;background:#fff;color:#111;border-radius:16px;padding:10px 12px 7px;min-width:150px;max-width:210px;box-shadow:0 6px 22px rgba(0,0,0,.3);cursor:pointer;font-family:inherit;border:0;text-align:center;-webkit-tap-highlight-color:transparent}' +
    '.szw-pill>em{position:absolute;top:-9px;left:50%;transform:translateX(-50%);font-style:normal;font-size:11px;font-weight:800;background:#16a34a;color:#fff;border-radius:99px;padding:1px 10px;white-space:nowrap;box-shadow:0 2px 6px #0003}.szw-pill>em.ht{background:#f59e0b}.szw-pill>em.pn{background:#7c3aed}' +
    '.szw-r{display:flex;align-items:center;justify-content:center;gap:7px;font-weight:800;font-size:15px;white-space:nowrap}.szw-r b{position:relative;display:inline-block}.szw-r small{font-weight:600;color:#555;font-size:11.5px}' +
    '.szw-c{font-size:10.5px;color:#444;margin-top:3px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.szw-l{width:24px;height:20px;border-radius:4px;object-fit:cover;display:inline-flex;align-items:center;justify-content:center;font-size:10px;font-weight:900;color:#fff;flex:none;box-shadow:0 0 0 1px #0002}' +
    '.szw-n{position:fixed;inset:0;z-index:9995;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:18px}' +
    '.szw-card{background:#fff;color:#111;width:100%;max-width:400px;border-radius:22px;padding:16px 18px 6px;box-shadow:0 18px 50px rgba(0,0,0,.45);font-family:inherit;max-height:88vh;overflow:auto;animation:szwin .22s ease-out}@keyframes szwin{from{transform:translateY(24px) scale(.96);opacity:0}}' +
    '.szw-h{padding-right:34px;display:flex;justify-content:space-between;align-items:center;font-size:13px;color:#555;margin-bottom:12px;gap:8px}.szw-h b{color:#16a34a;font-size:14px}.szw-h b.ht{color:#f59e0b}.szw-h span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.szw-s{display:grid;grid-template-columns:1fr auto 1fr;gap:6px;align-items:start;text-align:center}.szw-s>div{display:flex;flex-direction:column;align-items:center;gap:4px;font-size:14px;font-weight:700}.szw-s .szw-l{width:46px;height:36px;border-radius:6px;font-size:14px}' +
    '.szw-s .sc{font-size:23px;font-weight:900;padding-top:2px;position:relative}.szw-s .sc small{display:block;font-size:12px;font-weight:600;color:#666}' +
    '.szw-st{text-align:center;font-size:13px;color:#333;margin:12px 0 10px;padding-bottom:10px;border-bottom:1px solid #e5e7eb}' +
    '.szw-bb{display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12.5px;padding-bottom:10px;border-bottom:1px solid #e5e7eb}.szw-bb h6{margin:0 0 4px;font-size:12.5px;font-weight:800}.szw-bb div:last-child{text-align:right}.szw-bb p{margin:2px 0;color:#333}' +
    '.szw-ch{display:flex;gap:5px;flex-wrap:wrap;justify-content:center;padding:10px 0}.szw-ch i{font-style:normal;min-width:26px;height:26px;border-radius:7px;background:#eef0f3;color:#222;font-weight:800;font-size:12.5px;display:inline-flex;align-items:center;justify-content:center}.szw-ch i.f{background:#4ade80}.szw-ch i.s{background:#a855f7;color:#fff}.szw-ch i.w{background:#ef4444;color:#fff}.szw-ch i.x{background:#fcd34d}' +
    '.szw-go{display:block;text-align:center;padding:12px 0;margin:6px 0 12px;font-weight:800;font-size:15px;color:#fff;background:#16a34a;border-radius:14px;text-decoration:none}' +
    '.szw-x{position:absolute;top:10px;right:12px;background:#f1f3f5;border:0;color:#555;width:28px;height:28px;border-radius:50%;font-size:14px;cursor:pointer;z-index:2}.szw-card{position:relative}';
  document.head.appendChild(css);
  var inSZ = /\/sports(\/|$)/.test(location.pathname), base = inSZ ? '#/m/' : 'sports/#/m/', T = {}, TO = {}, pill, ov, busy = 0, cur = null, open = false, last = {}, hidden = false, S = {}, ALL = [], MS = [], INN = [];
  try { hidden = sessionStorage.getItem('szw_hide') === '1'; } catch (e) {}
  var shn = function (id) { var t = T[id] || {}; return esc((t.short_name || t.name || 'TBD').slice(0, 4).toUpperCase()); };
  var logo = function (id) { var t = T[id] || { color: '#555' }; return t.logo_url ? '<img class="szw-l" alt="" src="' + esc(t.logo_url) + '">' : '<span class="szw-l" style="background:' + esc(t.color || '#555') + '">' + esc((t.short_name || t.name || '?').slice(0, 1).toUpperCase()) + '</span>'; };
  var ovs = function (n) { return Math.floor(n / 6) + '.' + (n % 6); };
  var clk = function (m) { return Math.floor(((m.clock_sec || 0) + (m.clock_at ? (Date.now() - new Date(m.clock_at)) / 1000 : 0)) / 60); };
  var inn = function (m) { var a = INN.filter(function (x) { return x.match_id === m.id; }); return { all: a, live: a.filter(function (x) { return x.status === 'live'; })[0] || a[a.length - 1] }; };
  function fx() { if (window.SZFX || window.__szfxLoading) return; window.__szfxLoading = 1; var s = document.createElement('script'); s.src = (inSZ ? '' : 'sports/') + 'fx.js?v=1'; document.head.appendChild(s); }
  function parts(m) {
    var t = TO[m.tournament_id] || {}, ck = t.sport === 'cricket', st = m.status, badge = st === 'ht' ? 'Half time' : st === 'pens' ? 'Penalties' : st === 'innings_break' ? 'Innings break' : st === 'paused' ? 'Paused' : 'Live';
    if (ck) { var z = inn(m), i = z.live; var cap = i ? (i.target ? esc(shn(i.batting_team_id)) + ' need ' + Math.max(0, i.target - i.runs) + ' from ' + Math.max(0, i.max_overs * 6 - i.legal_balls) : esc(shn(i.batting_team_id)) + ' batting · CRR ' + (i.legal_balls ? (i.runs * 6 / i.legal_balls).toFixed(2) : '0.00')) : 'Starting soon';
      return { ck: ck, badge: badge, main: i ? i.runs + '/' + i.wickets + ' <small>(' + ovs(i.legal_balls) + ')</small>' : 'LIVE', cap: cap, t: t, i: i, key: i ? i.runs + '/' + i.wickets : '' }; }
    return { ck: ck, badge: badge, main: m.home_score + ' - ' + m.away_score, cap: st === 'ht' ? 'Half time' : st === 'pens' ? 'Penalty shootout' : clk(m) + "′ · " + esc(shn(m.home_team_id)) + ' v ' + esc(shn(m.away_team_id)), t: t, key: m.home_score + '-' + m.away_score };
  }
  function drawPill(m) {
    var p = parts(m); if (!pill) { pill = document.createElement('div'); pill.className = 'szw-pill'; pill.setAttribute('role', 'button'); pill.onclick = openCard; document.body.appendChild(pill); }
    var prev = last[m.id], h = '<em class="' + (m.status === 'ht' || m.status === 'innings_break' ? 'ht' : m.status === 'pens' ? 'pn' : '') + '">' + p.badge + (MS.length > 1 ? ' · ' + MS.length : '') + '</em><div class="szw-r">' + logo(m.home_team_id) + '<b>' + p.main + '</b>' + logo(m.away_team_id) + '</div><div class="szw-c">' + p.cap + '</div>';
    pill.innerHTML = h;
    if (prev && prev !== p.key) { fx(); var b = pill.querySelector('b'), d = 0; try { var a = prev.split(/[\/-]/).map(Number), c = p.key.split(/[\/-]/).map(Number); d = p.ck ? (c[0] - a[0]) : 0; var wk = p.ck && c[1] > a[1]; var go = !p.ck; setTimeout(function () { if (window.SZFX) { SZFX.pop(b, d > 0 ? '+' + d : ''); if (wk) SZFX.play(pill, 'wicket'); else if (d === 4) SZFX.play(pill, 'four'); else if (d === 6) SZFX.play(pill, 'six'); else if (go) SZFX.play(pill, 'goal'); } }, 400); } catch (e) {} }
    last[m.id] = p.key; cur = m;
  }
  function openCard() { if (!cur) return; open = true; drawCard(); }
  function closeCard() { open = false; if (ov) { ov.remove(); ov = null; } }
  function drawCard() {
    var m = cur; if (!m || !open) return; var p = parts(m);
    var body = '<div class="szw-h"><span>' + esc(p.t.name || 'Sports Zone') + '</span><b class="' + (m.status === 'ht' || m.status === 'innings_break' ? 'ht' : '') + '">' + p.badge + '</b></div>';
    var scoreSide = function (id) { return '<div>' + logo(id) + shn(id) + '</div>'; }, mid;
    if (p.ck) { var z = inn(m), a = z.all.filter(function (x) { return x.batting_team_id === m.home_team_id; })[0], b = z.all.filter(function (x) { return x.batting_team_id === m.away_team_id; })[0], f = function (x) { return x ? x.runs + '/' + x.wickets + '<small>(' + ovs(x.legal_balls) + ')</small>' : '<small>Yet to bat</small>'; };
      body += '<div class="szw-s">' + '<div>' + logo(m.home_team_id) + shn(m.home_team_id) + '<span class="sc">' + f(a) + '</span></div><span></span><div>' + logo(m.away_team_id) + shn(m.away_team_id) + '<span class="sc">' + f(b) + '</span></div></div>';
    } else body += '<div class="szw-s">' + scoreSide(m.home_team_id) + '<div class="sc">' + m.home_score + ' - ' + m.away_score + '<small>' + (m.status === 'ht' ? 'HT' : clk(m) + "′") + '</small></div>' + scoreSide(m.away_team_id) + '</div>';
    body += '<div class="szw-st">' + p.cap + '</div><div id="szw-d"></div>';
    var html = '<div class="szw-card"><button class="szw-x" id="szw-close" aria-label="Close">✕</button>' + body + '<a class="szw-go" id="szw-visit" href="' + base + m.id + '">Visit the live ›</a></div>';
    if (!ov) { ov = document.createElement('div'); ov.className = 'szw-n'; ov.onclick = function (e) { if (e.target === ov) closeCard(); }; document.body.appendChild(ov); }
    var keep = ov.querySelector('#szw-d'); var old = keep && keep.innerHTML; ov.innerHTML = html; if (old) ov.querySelector('#szw-d').innerHTML = old;
    ov.querySelector('#szw-close').onclick = closeCard; ov.querySelector('#szw-visit').onclick = function () { closeCard(); };
    detail(m, p);
  }
  function detail(m, p) {
    var box = function (h) { var d = ov && ov.querySelector('#szw-d'); if (d) d.innerHTML = h; };
    if (p.ck) {
      var i = p.i; if (!i) return;
      sb.from('cricket_ball_events').select('over_no,seq,striker_id,non_striker_id,bowler_id,runs_bat,extra_type,extra_runs,is_legal,wicket_type,out_player_id,voided').eq('innings_id', i.id).order('seq').then(function (r) {
        var bb = (r.data || []).filter(function (b) { return !b.voided; }), l = bb[bb.length - 1]; if (!l) return box('');
        var ids = {}; [l.striker_id, l.non_striker_id, l.bowler_id].forEach(function (x) { if (x) ids[x] = 1; });
        sb.from('sports_players').select('id,name').in('id', Object.keys(ids)).then(function (pr) {
          var nm = {}; (pr.data || []).forEach(function (x) { nm[x.id] = x.name; }); var sh = function (n) { n = String(n || '').trim().split(/\s+/); return esc(n.length < 2 ? n[0] || '' : n[0][0] + '. ' + n.slice(1).join(' ')); };
          var out = {}; bb.forEach(function (b) { if (b.wicket_type && b.wicket_type !== 'retired') out[b.out_player_id || b.striker_id] = 1; });
          var bat = function (id) { var rn = 0, bl = 0; bb.forEach(function (b) { if (b.striker_id === id) { if (b.extra_type !== 'wd') bl++; if (!b.extra_type || b.extra_type === 'nb') rn += b.runs_bat; } }); return '<p>' + (id === l.striker_id ? '🏏 ' : '') + sh(nm[id]) + ': <b>' + rn + (id === l.striker_id ? '*' : '') + '</b> (' + bl + ')</p>'; };
          var bw = { r: 0, w: 0, lb: 0 }; bb.forEach(function (b) { if (b.bowler_id === l.bowler_id) { bw.r += b.runs_bat + ((b.extra_type === 'wd' || b.extra_type === 'nb') ? b.extra_runs : 0); if (b.is_legal) bw.lb++; if (b.wicket_type && ['run_out', 'retired', 'other'].indexOf(b.wicket_type) < 0) bw.w++; } });
          var chips = bb.filter(function (b) { return b.over_no === l.over_no; }).map(function (b) { var c = b.wicket_type && b.wicket_type !== 'retired' ? 'W' : b.extra_type === 'wd' ? 'Wd' : b.extra_type === 'nb' ? 'Nb' : String(b.runs_bat + (b.extra_type ? b.extra_runs : 0)); return '<i class="' + (c === 'W' ? 'w' : c === '4' ? 'f' : c === '6' ? 's' : /^(Wd|Nb)$/.test(c) ? 'x' : '') + '">' + c + '</i>'; }).join('');
          box('<div class="szw-bb"><div><h6>' + shn(i.batting_team_id) + ' batting</h6>' + [l.striker_id, l.non_striker_id].filter(function (x) { return x && !out[x]; }).map(bat).join('') + '</div><div><h6>' + shn(i.bowling_team_id) + ' bowling</h6><p>🔴 ' + sh(nm[l.bowler_id]) + ': <b>' + bw.w + '/' + bw.r + '</b> (' + ovs(bw.lb) + ')</p></div></div><div class="szw-ch">' + chips + '</div>');
        });
      });
    } else {
      sb.from('match_events').select('type,minute,team_id,player_id,voided').eq('match_id', m.id).in('type', ['goal', 'pen_goal', 'own_goal', 'yellow', 'red']).order('seq', { ascending: false }).limit(6).then(function (r) {
        var ev = (r.data || []).filter(function (e) { return !e.voided; }).slice(0, 4); if (!ev.length) return box('');
        var ids = ev.map(function (e) { return e.player_id; }).filter(Boolean);
        sb.from('sports_players').select('id,name').in('id', ids).then(function (pr) { var nm = {}; (pr.data || []).forEach(function (x) { nm[x.id] = x.name; }); var ic = { goal: '⚽', pen_goal: '⚽', own_goal: '⚽', yellow: '🟨', red: '🟥' };
          box('<div class="szw-bb" style="grid-template-columns:1fr;text-align:left">' + ev.map(function (e) { return '<p>' + ic[e.type] + ' <b>' + (e.minute || 0) + '′</b> ' + esc(nm[e.player_id] || '') + ' <small>' + shn(e.team_id) + '</small></p>'; }).join('') + '</div>'); });
      });
    }
  }
  function render() {
    var on = function (k) { return !S || S[k] !== false; };
    var live = (on('enabled') && on('show_live') && (on('floating_btn') || on('home_section'))) ? ALL.filter(function (m) { return LIVE.indexOf(m.status) >= 0; }) : [];
    var h = inSZ ? location.hash : '';
    live = live.filter(function (m) { return h.indexOf('#/m/' + m.id) !== 0; });
    if (inSZ && /^#\/(score|setup|admin|login)/.test(h)) live = [];
    if (hidden || !live.length) { if (pill) { pill.remove(); pill = null; } closeCard(); cur = null; return; }
    var m = (S && S.featured_match && live.filter(function (x) { return x.id === S.featured_match; })[0]) || (cur && live.filter(function (x) { return x.id === cur.id; })[0]) || live[0];
    MS = live; drawPill(m); if (open) drawCard();
  }
  function pull() {
    if (busy) return; busy = 1;
    Promise.all([sb.from('sports_settings').select('*'), sb.from('sports_teams').select('id,name,short_name,logo_url,color'), sb.from('tournaments').select('id,name,sport'), sb.from('matches').select('*').in('status', LIVE)]).then(function (r) {
      if (r.some(function (x) { return x.error; })) throw r.filter(function (x) { return x.error; })[0].error;
      S = {}; (r[0].data || []).forEach(function (s) { S[s.key] = s.value; }); T = {}; (r[1].data || []).forEach(function (t) { T[t.id] = t; }); TO = {}; (r[2].data || []).forEach(function (t) { TO[t.id] = t; });
      ALL = MS = r[3].data || []; var ids = MS.map(function (m) { return m.id; });
      return (ids.length ? sb.from('cricket_innings').select('*').in('match_id', ids) : Promise.resolve({ data: [] })).then(function (i) { INN = i.data || []; render(); });
    }).catch(function (e) { window.__szwErr = e; }).then(function () { busy = 0; });
  }
  var deb; function soon() { clearTimeout(deb); deb = setTimeout(pull, 400); }
  function start() {
    pull();
    try { var ch = sb.channel('szw'); ['matches', 'cricket_innings', 'cricket_ball_events', 'match_events', 'sports_settings'].forEach(function (t) { ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, soon); }); ch.subscribe(); } catch (e) {}
    setInterval(function () { if (!document.hidden) pull(); }, 20000);
    window.addEventListener('hashchange', function () { if (open) closeCard(); render(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) pull(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }
})();
