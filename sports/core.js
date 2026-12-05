/* ============================================================
   SPORTS ZONE core :: Supabase client, auth/roles, router, realtime, helpers
   Shares the Student Hub login (same Supabase project + session storage).
   ============================================================ */
(function () {
  var URL = window.SUPABASE_URL || 'https://dcwzxozhgysxhcptataq.supabase.co';
  var KEY = window.SUPABASE_ANON_KEY || 'sb_publishable_i7C5FVxKNwaBPABgdFHOIQ_HKrxz5rM';
  var SZ = window.SZ = { URL: URL, KEY: KEY, user: null, roles: null, teams: {}, tours: [], routes: [], cleanups: [], settings: {} };
  SZ.sb = supabase.createClient(URL, KEY);

  /* ---------- tiny helpers ---------- */
  SZ.$ = function (s, r) { return (r || document).querySelector(s); };
  SZ.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  SZ.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  SZ.uuid = function () { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }); };
  SZ.slug = function (s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60); };
  var tt;
  SZ.toast = function (m, bad) { var t = SZ.$('#toast'); t.textContent = m; t.className = 'sz-toast on' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(function () { t.className = 'sz-toast'; }, 3200); };
  SZ.fail = function (e) { var m = (e && (e.message || e.details)) || String(e); SZ.toast(m.replace(/^.*?RAISE.*?:/, ''), true); console.warn(e); };
  SZ.ok = function (r) { if (r && r.error) throw r.error; return r ? r.data : null; };
  SZ.rpc = function (n, a) { return SZ.sb.rpc(n, a || {}).then(SZ.ok); };
  SZ.fmt = function (d, o) { if (!d) return '—'; var x = new Date(d); if (isNaN(x)) return '—'; return x.toLocaleString('en-GB', o || { day: 'numeric', month: 'short', year: 'numeric' }); };
  SZ.fmtDT = function (d) { return SZ.fmt(d, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }); };
  SZ.toLocalInput = function (d) { if (!d) return ''; var x = new Date(d), z = function (n) { return ('0' + n).slice(-2); }; return x.getFullYear() + '-' + z(x.getMonth() + 1) + '-' + z(x.getDate()) + 'T' + z(x.getHours()) + ':' + z(x.getMinutes()); };

  /* ---------- teams / tournaments cache ---------- */
  SZ.loadBase = function () {
    return Promise.all([
      SZ.sb.from('sports_teams').select('*').order('name').then(SZ.ok),
      SZ.sb.from('tournaments').select('*').order('created_at', { ascending: false }).then(SZ.ok),
      SZ.sb.from('sports_settings').select('*').then(SZ.ok)
    ]).then(function (r) {
      SZ.teams = {}; (r[0] || []).forEach(function (t) { SZ.teams[t.id] = t; });
      SZ.tours = r[1] || [];
      SZ.settings = {}; (r[2] || []).forEach(function (s) { SZ.settings[s.key] = s.value; });
    });
  };
  SZ.team = function (id) { return SZ.teams[id] || { id: id, name: id ? 'Team' : 'TBD', short_name: id ? '' : 'TBD', color: '#92999B' }; };
  SZ.tour = function (id) { for (var i = 0; i < SZ.tours.length; i++) if (SZ.tours[i].id === id) return SZ.tours[i]; return null; };
  SZ.isFriendlyT = function (t) { return !!(t && t.config && t.config.friendly); };
  SZ.realTours = function () { return SZ.tours.filter(function (t) { return !SZ.isFriendlyT(t); }); };
  SZ.sportOf = function (m) { return (SZ.tour(m.tournament_id) || {}).sport; };
  SZ.isFriendly = function (m) { return SZ.isFriendlyT(SZ.tour(m.tournament_id)); };
  SZ.tourBySlug = function (s) { for (var i = 0; i < SZ.tours.length; i++) if (SZ.tours[i].slug === s) return SZ.tours[i]; return null; };
  SZ.logo = function (id, cls) {
    var t = SZ.team(id), c = cls || '';
    if (t.logo_url) return '<img class="sz-logo ' + c + '" alt="" src="' + SZ.esc(t.logo_url) + '" loading="lazy">';
    return '<span class="sz-logo sz-init ' + c + '" style="background:' + SZ.esc(t.color || '#063B3B') + '">' + SZ.esc((t.short_name || t.name || '?').slice(0, /mini/.test(c) ? 1 : 3).toUpperCase()) + '</span>';
  };
  SZ.tname = function (id, short) { var t = SZ.team(id); return short ? (t.short_name || t.name) : t.name; };

  /* ---------- match helpers ---------- */
  SZ.STAGE = { group: 'Group Stage', league: 'League', r32: 'Round of 32', r16: 'Round of 16', qf: 'Quarter Final', sf: 'Semi Final', third: 'Third Place', final: 'Final' };
  SZ.isLive = function (m) { return m && ['live', 'paused', 'ht', 'pens', 'innings_break'].indexOf(m.status) >= 0; };
  SZ.clockSec = function (m) { return (m.clock_sec || 0) + (m.clock_at ? Math.max(0, Math.floor((Date.now() - new Date(m.clock_at).getTime()) / 1000)) : 0); };
  SZ.clockTxt = function (m) { var s = SZ.clockSec(m), mm = Math.floor(s / 60), ss = s % 60; return mm + ':' + ('0' + ss).slice(-2); };
  SZ.period = function (m) {
    if (m.status === 'scheduled') return 'Upcoming'; if (m.status === 'finished') return 'Full Time'; if (m.status === 'ht') return 'Half Time';
    if (m.status === 'abandoned') return 'Abandoned'; if (m.status === 'no_result') return 'No Result'; if (m.status === 'innings_break') return 'Innings Break';
    if (m.status === 'pens') return 'Penalty Shootout'; if (m.status === 'paused') return 'Paused';
    return ({ 1: '1st Half', 2: '2nd Half', 3: 'Extra Time 1', 4: 'Extra Time 2' })[m.period] || 'Live';
  };
  SZ.overs = function (lb) { return Math.floor(lb / 6) + '.' + (lb % 6); };
  SZ.rr = function (runs, lb) { return lb > 0 ? (runs * 6 / lb).toFixed(2) : '0.00'; };
  SZ.badge = function (m) {
    var s = m.status;
    if (s === 'finished') return '<span class="sz-bd ft">FT</span>';
    if (s === 'scheduled') return '<span class="sz-bd up">Upcoming</span>';
    if (s === 'abandoned' || s === 'no_result') return '<span class="sz-bd na">' + SZ.period(m) + '</span>';
    return '<span class="sz-bd live"><i></i>LIVE</span>';
  };
  SZ.fetchMatches = function (qf) {
    var q = SZ.sb.from('matches').select('*'); if (qf) q = qf(q); return q.then(SZ.ok);
  };
  SZ.innings = function (ids) {
    if (!ids.length) return Promise.resolve([]);
    return SZ.sb.from('cricket_innings').select('*').in('match_id', ids).order('innings_no').then(SZ.ok);
  };
  /* one-line score text for a match: football "2 - 1", cricket "120/4 (9.2)" per side */
  /* compact one-line match row (default). Pass {big:1} for the large card (used for the featured live match). */
  SZ.matchCard = function (m, inn, opt) {
    opt = opt || {}; if (opt.big) return SZ.matchBig(m, inn, opt);
    var t = SZ.tour(m.tournament_id) || {}, ck = t.sport === 'cricket', live = SZ.isLive(m), h = SZ.team(m.home_team_id), a = SZ.team(m.away_team_id), E = SZ.esc;
    var sc = function (tid, goals) { if (m.status === 'scheduled') return ''; if (!ck) return goals;
      var is = (inn || []).filter(function (i) { return i.match_id === m.id && i.batting_team_id === tid && !i.is_super_over; })[0]; return is ? is.runs + '/' + is.wickets : '–'; };
    var win = m.status === 'finished' && m.winner_team_id, fr = SZ.isFriendlyT(t);
    var meta = m.status === 'scheduled' ? '<span>' + SZ.fmtDT(m.scheduled_at) + '</span>' : (live ? SZ.badge(m) + (ck ? '' : '<span><span data-clock="' + m.id + '">' + SZ.clockTxt(m) + '</span></span>') : '<span>' + (m.status === 'finished' ? 'FT' : (SZ.period(m) || '')) + '</span>');
    var sub = m.status === 'finished' ? SZ.resultText(m, t) : (ck && live ? SZ.period(m) : '');
    return '<a class="sz-mr ' + (ck ? 'ck' : 'fb') + (live ? ' is-live' : '') + '" href="#/m/' + m.id + '" data-mid="' + m.id + '">' +
      '<span class="mr-t' + (win && m.winner_team_id === m.home_team_id ? ' w' : '') + '">' + SZ.logo(m.home_team_id, 'mini') + '<b>' + E(h.short_name || h.name) + '</b></span>' +
      '<span class="mr-s">' + (m.status === 'scheduled' ? '<i>vs</i>' : '<b>' + sc(m.home_team_id, m.home_score) + '</b><i>-</i><b>' + sc(m.away_team_id, m.away_score) + '</b>') + '</span>' +
      '<span class="mr-t r' + (win && m.winner_team_id === m.away_team_id ? ' w' : '') + '"><b>' + E(a.short_name || a.name) + '</b>' + SZ.logo(m.away_team_id, 'mini') + '</span>' +
      '<span class="mr-m">' + (fr ? '<em class="fr">FRIENDLY</em>' : '') + meta + '</span>' + (sub ? '<span class="mr-f">' + E(sub) + '</span>' : '') + '</a>';
  };
  SZ.matchBig = function (m, inn, opt) {
    opt = opt || {}; var t = SZ.tour(m.tournament_id) || {}, ck = t.sport === 'cricket', sc;
    var h = SZ.team(m.home_team_id), a = SZ.team(m.away_team_id), live = SZ.isLive(m);
    var side = function (tid, goals) {
      if (!ck) return '<b class="sz-num">' + (m.status === 'scheduled' ? '' : goals) + '</b>';
      var is = (inn || []).filter(function (i) { return i.match_id === m.id && i.batting_team_id === tid && !i.is_super_over; })[0];
      return is ? '<b class="sz-num sm">' + is.runs + '/' + is.wickets + '<small> (' + SZ.overs(is.legal_balls) + ')</small></b>' : '<b class="sz-num"></b>';
    };
    var mid = m.status === 'scheduled' ? '<span class="sz-vs">vs</span>' : '';
    var foot = m.status === 'scheduled' ? SZ.fmtDT(m.scheduled_at) + (m.venue ? ' · ' + SZ.esc(m.venue) : '') :
      (m.status === 'finished' ? SZ.resultText(m, t) : (ck ? SZ.period(m) : (m.status === 'live' ? '<span data-clock="' + m.id + '">' + SZ.clockTxt(m) + '</span> · ' : '') + SZ.period(m)));
    return '<a class="sz-mc ' + (ck ? 'ck' : 'fb') + (live ? ' is-live' : '') + (opt.cls ? ' ' + opt.cls : '') + '" href="#/m/' + m.id + '" data-mid="' + m.id + '">' +
      '<div class="sz-mc-h"><span>' + (SZ.isFriendlyT(t) ? '<b class="sz-fr">FRIENDLY</b>' : SZ.esc(t.name || '') + ' · ' + (SZ.STAGE[m.stage] || '')) + '</span>' + SZ.badge(m) + '</div>' +
      '<div class="sz-mc-b"><div class="sz-side">' + SZ.logo(m.home_team_id, 'mini') + '<span>' + SZ.esc(h.short_name || h.name) + '</span></div>' +
      '<div class="sz-sc">' + side(m.home_team_id, m.home_score) + mid + (m.status === 'scheduled' ? '' : '<i>-</i>') + side(m.away_team_id, m.away_score) + '</div>' +
      '<div class="sz-side r">' + SZ.logo(m.away_team_id, 'mini') + '<span>' + SZ.esc(a.short_name || a.name) + '</span></div></div>' +
      '<div class="sz-mc-f">' + foot + '</div></a>';
  };
  SZ.resultText = function (m, t) {
    var r = m.result || {}, w = m.winner_team_id ? SZ.tname(m.winner_team_id) : '';
    if (r.type === 'runs') return w + ' won by ' + r.margin + ' run' + (r.margin > 1 ? 's' : '');
    if (r.type === 'wickets') return w + ' won by ' + r.margin + ' wicket' + (r.margin > 1 ? 's' : '');
    if (r.type === 'tie' || r.type === 'draw') return r.type === 'tie' ? 'Match tied' : 'Draw';
    if (r.type === 'no_result') return 'No result';
    if (w) { var s = m.state || {}; return w + ' won' + ((s.pen_home || s.pen_away) ? ' on penalties (' + s.pen_home + '-' + s.pen_away + ')' : ''); }
    return 'Full Time';
  };

  /* ---------- auth + roles ---------- */
  SZ.loadAuth = function () {
    return SZ.sb.auth.getSession().then(function (r) {
      SZ.user = (r.data && r.data.session && r.data.session.user) || null;
      if (!SZ.user) { SZ.roles = null; return; }
      return SZ.sb.rpc('sz_my_roles').then(function (x) { SZ.roles = x.error ? { error: true } : x.data; });
    }).catch(function () { SZ.user = null; SZ.roles = null; }).then(SZ.paintNav);
  };
  SZ.hasRole = function () { var r = SZ.roles; return !!(r && !r.error && (r.main || r.site_admin || (r.tournaments || []).length || (r.setup || []).length || (r.scorer || []).length)); };
  SZ.paintNav = function () {
    var a = SZ.$('#nav-login'); if (!a) return; var tl = SZ.$('#top-login');
    if (tl) { tl.textContent = SZ.user ? (SZ.hasRole() ? 'Dashboard' : 'Account') : 'Login'; tl.setAttribute('href', SZ.user && SZ.hasRole() ? '#/admin' : '#/login'); }
    if (SZ.user) { a.textContent = SZ.hasRole() ? 'Dashboard' : 'Account'; a.setAttribute('href', SZ.hasRole() ? '#/admin' : '#/login'); }
    else { a.textContent = 'Login'; a.setAttribute('href', '#/login'); }
  };
  SZ.name = function () { var u = SZ.user; return u ? ((u.user_metadata && (u.user_metadata.full_name || u.user_metadata.name)) || (u.email || '').split('@')[0]) : ''; };
  SZ.log = function (action, target, details) { return SZ.sb.rpc('sz_log', { p_action: action, p_target: target || null, p_details: details || {} }).then(function () {}, function () {}); };

  /* ---------- realtime (+ polling safety net + reconnect refetch) ---------- */
  var connEl = function () { return SZ.$('#conn'); };
  function setConn(state) { var c = connEl(); if (!c) return; c.className = 'sz-conn ' + state; c.querySelector('em').textContent = ({ on: 'Live', off: 'Offline', poll: 'Auto-refresh', wait: 'Connecting…' })[state] || state; }
  SZ.live = function (specs, refresh) {
    var deb, ch, poll, ok = false, gone = false;
    var fire = function () { clearTimeout(deb); deb = setTimeout(function () { if (!gone) refresh(); }, 350); };
    try {
      ch = SZ.sb.channel('sz-' + Math.random().toString(36).slice(2));
      specs.forEach(function (s) { var o = { event: '*', schema: 'public', table: s.table }; if (s.filter) o.filter = s.filter; ch.on('postgres_changes', o, fire); });
      setConn('wait');
      ch.subscribe(function (st) {
        if (gone) return;
        if (st === 'SUBSCRIBED') { ok = true; setConn('on'); fire(); } /* refetch the latest state after (re)connect */
        else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') { ok = false; setConn(navigator.onLine ? 'poll' : 'off'); }
      });
    } catch (e) { setConn('poll'); }
    poll = setInterval(function () { if (!ok || document.hidden === false && !ok) refresh(); }, 6000);
    var onl = function () { setConn(ok ? 'on' : (navigator.onLine ? 'poll' : 'off')); if (navigator.onLine) fire(); };
    window.addEventListener('online', onl); window.addEventListener('offline', onl);
    SZ.cleanups.push(function () {
      gone = true; clearInterval(poll); clearTimeout(deb); window.removeEventListener('online', onl); window.removeEventListener('offline', onl);
      try { if (ch) SZ.sb.removeChannel(ch); } catch (e) {}
    });
  };
  /* live clock ticker */
  var ticker; SZ.tick = function (getMatches) {
    clearInterval(ticker);
    ticker = setInterval(function () { SZ.$$('[data-clock]').forEach(function (el) { var m = getMatches()[el.getAttribute('data-clock')]; if (m) el.textContent = SZ.clockTxt(m); }); }, 1000);
    SZ.cleanups.push(function () { clearInterval(ticker); });
  };

  /* ---------- router ---------- */
  SZ.route = function (re, fn) { SZ.routes.push([re, fn]); };
  SZ.go = function (h) { location.hash = h; };
  var seq = 0;
  SZ.render = function () {
    var h = location.hash.replace(/^#/, '') || '/', n = ++seq;
    SZ.cleanups.splice(0).forEach(function (f) { try { f(); } catch (e) {} });
    SZ.$('#nav').classList.remove('open'); SZ.$('#burger').setAttribute('aria-expanded', 'false');
    SZ.$$('#nav a').forEach(function (a) { var r = a.getAttribute('data-r'); a.classList.toggle('on', (r === 'home' && h === '/') || (r && r !== 'home' && h.indexOf('/' + r) === 0) || (r === 'tournaments' && /^\/t\//.test(h)) || (r === 'login' && /^\/admin|^\/score|^\/setup/.test(h))); });
    var app = SZ.$('#app'); window.scrollTo(0, 0);
    if (SZ.disabled && !/^\/(login|admin|score|setup)/.test(h)) { app.className = 'sz-main'; app.innerHTML = '<div class="sz-empty big"><div>🏟️</div><h2>Sports Zone এখন বন্ধ আছে</h2><p>শীঘ্রই আবার চালু হবে।</p><a class="sz-btn" href="#/login">অ্যাডমিন লগইন</a></div>'; return; }
    for (var i = 0; i < SZ.routes.length; i++) {
      var m = h.match(SZ.routes[i][0]);
      if (m) { app.className = 'sz-main'; Promise.resolve(SZ.routes[i][1](m, app, function () { return n === seq; })).catch(function (e) { if (n === seq) app.innerHTML = '<div class="sz-empty">কিছু একটা সমস্যা হয়েছে।<br><small>' + SZ.esc((e && e.message) || e) + '</small><br><button class="sz-btn" onclick="SZ.render()">আবার চেষ্টা করুন</button></div>'; console.error(e); }); return; }
    }
    app.innerHTML = '<div class="sz-empty">পেজটি পাওয়া যায়নি। <a href="#/">হোমে ফিরুন</a></div>';
  };
  SZ.start = function () {
    SZ.$('#burger').onclick = function () { var n = SZ.$('#nav'); var o = n.classList.toggle('open'); this.setAttribute('aria-expanded', String(o)); };
    window.addEventListener('hashchange', SZ.render);
    SZ.sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') SZ.loadAuth().then(function () { if (/^\/login/.test(location.hash.slice(1))) SZ.render(); }); });
    Promise.all([SZ.loadBase().catch(function (e) { console.warn('base', e); SZ.baseError = e; }), SZ.loadAuth()]).then(function () {
      if (SZ.settings.enabled === false) SZ.disabled = true;
      SZ.render();
    });
  };
})();
