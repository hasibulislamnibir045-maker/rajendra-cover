/* ===== Sports Zone live card + floating button for the main Student Hub homepage =====
   Reads only public data; admin toggles live in sports_settings. Updates by Realtime, polling as a safety net. */
(function () {
  if (window.__szw) return;
  if (typeof supabase === 'undefined') { var tries = 0, w = setInterval(function () { if (typeof supabase !== 'undefined') { clearInterval(w); window.__szwInit(); } else if (++tries > 80) clearInterval(w); }, 250); window.__szwInit = function () { }; var deferred = true; }
  window.__szwInit = function () { init(); };
  if (!deferred) init();
  function init() {
  if (window.__szw) return; window.__szw = 1;
  var URL = window.SUPABASE_URL || 'https://dcwzxozhgysxhcptataq.supabase.co', KEY = window.SUPABASE_ANON_KEY || 'sb_publishable_i7C5FVxKNwaBPABgdFHOIQ_HKrxz5rM';
  var sb = supabase.createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  var LIVE = ['live', 'paused', 'ht', 'pens', 'innings_break'], esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var css = document.createElement('style');
  css.textContent = '.szw{margin:8px 12px 10px;border-radius:16px;background:linear-gradient(135deg,#062A35,#063B3B);color:#fff;padding:12px 14px;display:block;text-decoration:none;box-shadow:0 4px 14px rgba(6,42,53,.25);border:1.5px solid #ff9d1966}' +
    '.szw-h{display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:#ff9d19;font-weight:800;letter-spacing:.06em;margin-bottom:8px}.szw-h em{font-style:normal;color:#e8f0f0;font-weight:600;letter-spacing:0;font-size:11px;opacity:.85}' +
    '.szw-b{display:grid;grid-template-columns:1fr auto 1fr;gap:8px;align-items:center;text-align:center}.szw-b>div{font-size:12.5px;font-weight:700;display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0}.szw-b>div span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.szw-l{width:38px;height:38px;border-radius:50%;background:#fff;object-fit:cover;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#fff}' +
    '.szw-s{font-size:26px;font-weight:900;color:#ff9d19;line-height:1}.szw-s small{display:block;font-size:11px;color:#fff;font-weight:600;margin-top:3px}.szw-f{margin-top:8px;text-align:center;font-size:11.5px;opacity:.9}' +
    '.szw-d{display:inline-block;width:8px;height:8px;border-radius:50%;background:#e53935;margin-right:5px;animation:szwp 1.1s infinite}@keyframes szwp{50%{opacity:.25}}' +
    '.szw-fab{position:fixed;right:14px;bottom:84px;z-index:60;background:#e53935;color:#fff;font-weight:800;font-size:13px;padding:10px 15px;border-radius:99px;text-decoration:none;box-shadow:0 6px 18px rgba(229,57,53,.45);display:flex;align-items:center;gap:7px}.szw-fab i{width:8px;height:8px;border-radius:50%;background:#fff;animation:szwp 1.1s infinite}';
  document.head.appendChild(css);
  var card, fab, T = {}, TO = {}, busy = 0;
  var logo = function (id) { var t = T[id] || { name: 'TBD', color: '#92999B' }; return t.logo_url ? '<img class="szw-l" alt="" src="' + esc(t.logo_url) + '">' : '<span class="szw-l" style="background:' + esc(t.color || '#063B3B') + '">' + esc((t.short_name || t.name || '?').slice(0, 3).toUpperCase()) + '</span>'; };
  var nm = function (id) { return (T[id] || { name: 'TBD' }).name; };
  var ov = function (n) { return Math.floor(n / 6) + '.' + (n % 6); };
  function host() { var h = document.querySelector('.h-hero'); return h; }
  function render(set, ms, inn) {
    var on = function (k) { return !set || set[k] !== false; };
    if (!on('enabled') || !on('home_section')) { if (card) card.remove(), card = null; if (fab) fab.remove(), fab = null; return; }
    var live = on('show_live') ? ms.filter(function (m) { return LIVE.indexOf(m.status) >= 0; }) : [], fin = ms.filter(function (m) { return m.status === 'finished'; }).sort(function (a, b) { return new Date(b.finished_at) - new Date(a.finished_at); });
    var up = on('show_upcoming') ? ms.filter(function (m) { return m.status === 'scheduled' && m.scheduled_at; }).sort(function (a, b) { return new Date(a.scheduled_at) - new Date(b.scheduled_at); }) : [];
    var feat = (set && set.featured_match && live.filter(function (m) { return m.id === set.featured_match; })[0]) || live[0]; /* card only while a match is actually live */
    /* floating button */
    var fabOn = on('floating_btn') && live.length;
    if (fabOn) { if (!fab) { fab = document.createElement('a'); fab.className = 'szw-fab'; document.body.appendChild(fab); } fab.href = 'sports/#/m/' + live[0].id; fab.innerHTML = '<i></i>LIVE' + (live.length > 1 ? ' · ' + live.length : ''); } else if (fab) { fab.remove(); fab = null; }
    if (!feat) { if (card) card.remove(), card = null; return; }
    var t = TO[feat.tournament_id] || {}, ck = t.sport === 'cricket', isLive = LIVE.indexOf(feat.status) >= 0, fin1 = feat.status === 'finished';
    var score = function (tid, g) { if (feat.status === 'scheduled') return ''; if (!ck) return g; var i = inn.filter(function (x) { return x.match_id === feat.id && x.batting_team_id === tid && !x.is_super_over; })[0]; return i ? i.runs + '/' + i.wickets : '-'; };
    var mid = feat.status === 'scheduled' ? 'VS' : (ck ? score(feat.home_team_id) + '<small>vs</small>' + score(feat.away_team_id) : feat.home_score + ' - ' + feat.away_score);
    var foot = isLive ? (ck ? (function () { var i = inn.filter(function (x) { return x.match_id === feat.id && x.status === 'live'; })[0]; return i ? esc(nm(i.batting_team_id)) + ' ' + i.runs + '/' + i.wickets + ' (' + ov(i.legal_balls) + ' ov)' : 'Innings Break'; })() : (feat.status === 'ht' ? 'Half Time' : feat.status === 'pens' ? 'Penalty Shootout' : '<span data-szc>' + Math.floor(((feat.clock_sec || 0) + (feat.clock_at ? (Date.now() - new Date(feat.clock_at)) / 1000 : 0)) / 60) + '′</span>')) :
      fin1 ? (feat.winner_team_id ? esc(nm(feat.winner_team_id)) + ' won' : 'Match drawn') + ' · Full Time' : new Date(feat.scheduled_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
    var html = '<div class="szw-h"><span>' + (isLive ? '<i class="szw-d"></i>LIVE NOW' : fin1 ? 'FINAL RESULT' : 'UP NEXT') + '</span><em>' + esc(t.name || 'Sports Zone') + '</em></div><div class="szw-b"><div>' + logo(feat.home_team_id) + '<span>' + esc(nm(feat.home_team_id)) + '</span></div><div class="szw-s">' + mid + '</div><div>' + logo(feat.away_team_id) + '<span>' + esc(nm(feat.away_team_id)) + '</span></div></div><div class="szw-f">' + foot + '</div>';
    if (!card) { var h = host(); if (!h) return; card = document.createElement('a'); card.className = 'szw'; h.parentNode.insertBefore(card, h); }
    card.href = 'sports/#/m/' + feat.id; card.innerHTML = html;
  }
  function pull() {
    if (busy) return; busy = 1;
    var since = new Date(Date.now() - 3 * 3600e3).toISOString();
    Promise.all([
      sb.from('sports_settings').select('*'), sb.from('sports_teams').select('id,name,short_name,logo_url,color'), sb.from('tournaments').select('id,name,sport'),
      sb.from('matches').select('*').in('status', LIVE), sb.from('matches').select('*').eq('status', 'finished').gte('finished_at', since).order('finished_at', { ascending: false }).limit(2),
      sb.from('matches').select('*').eq('status', 'scheduled').not('scheduled_at', 'is', null).gte('scheduled_at', new Date(Date.now() - 6 * 3600e3).toISOString()).order('scheduled_at').limit(1)
    ]).then(function (r) {
      if (r.some(function (x) { return x.error; })) throw r.filter(function (x) { return x.error; })[0].error;
      var set = {}; (r[0].data || []).forEach(function (s) { set[s.key] = s.value; }); T = {}; (r[1].data || []).forEach(function (t) { T[t.id] = t; }); TO = {}; (r[2].data || []).forEach(function (t) { TO[t.id] = t; });
      var ms = [].concat(r[3].data || [], r[4].data || [], r[5].data || []), ids = ms.map(function (m) { return m.id; });
      return (ids.length ? sb.from('cricket_innings').select('*').in('match_id', ids) : Promise.resolve({ data: [] })).then(function (i) { render(set, ms, i.data || []); });
    }).catch(function (e) { window.__szwErr = e; /* silent on the main site */ }).then(function () { busy = 0; });
  }
  var deb; function soon() { clearTimeout(deb); deb = setTimeout(pull, 400); }
  function start() {
    pull();
    try { var ch = sb.channel('szw'); ['matches', 'cricket_innings', 'sports_settings'].forEach(function (t) { ch.on('postgres_changes', { event: '*', schema: 'public', table: t }, soon); }); ch.subscribe(); } catch (e) {}
    setInterval(function () { if (!document.hidden) pull(); }, 30000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) pull(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }
})();
