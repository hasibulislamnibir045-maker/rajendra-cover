/* ============================================================
   SPORTS ZONE public pages: Home, Tournaments, Matches, Results, Teams, Archive,
   Tournament dashboard, Match Centre (football + cricket), Login
   ============================================================ */
(function () {
  var $ = SZ.$, esc = SZ.esc;

  /* ---------- shared pieces ---------- */
  var FORMS = { '4-3-3': 1, '4-4-2': 1, '4-2-3-1': 1, '3-5-2': 1 };
  SZ.FORMS = Object.keys(FORMS);
  SZ.slots = function (f) {
    var rows = String(f || '4-4-2').split('-').map(Number).filter(function (n) { return n > 0; });
    if (rows.reduce(function (a, b) { return a + b; }, 0) !== 10) rows = [4, 4, 2];
    var out = [{ x: 50, y: 90, pos: 'GK' }], n = rows.length;
    rows.forEach(function (c, ri) {
      var y = 72 - ri * (58 / Math.max(1, n - 1)); if (n === 1) y = 45;
      var pos = ri === 0 ? 'DF' : (ri === n - 1 ? 'FW' : 'MF');
      for (var i = 0; i < c; i++) out.push({ x: Math.round((i + 1) / (c + 1) * 100), y: Math.round(y), pos: pos });
    });
    return out;
  };
  SZ.pitch = function (rows, players, formation, opt) {
    opt = opt || {}; var sl = SZ.slots(formation), pm = {}; players.forEach(function (p) { pm[p.id] = p; });
    var h = '<div class="sz-pitch"><i class="pl-c"></i><i class="pl-b t"></i><i class="pl-b b"></i>';
    sl.forEach(function (s, i) {
      var r = rows.filter(function (x) { return x.slot === i && x.is_starter; })[0], p = r && pm[r.player_id];
      h += '<div class="sz-pp' + (p ? '' : ' empty') + (opt.pick ? ' pick' : '') + '" style="left:' + s.x + '%;top:' + s.y + '%" data-slot="' + i + '">' +
        (p ? (p.photo_url ? '<img src="' + esc(p.photo_url) + '" alt="">' : '<b>' + esc(r.shirt_no || p.jersey || '') + '</b>') + '<span>' + esc(p.name.split(' ').slice(-1)[0]) + (r.is_captain ? ' ©' : '') + '</span>' : '<b>+</b><span>' + s.pos + '</span>') + '</div>';
    });
    return h + '</div>';
  };
  /* football: substitutes sit on the same field panel (bench strip under the pitch) */
  SZ.subs = function (rows, players) {
    var pm = {}; players.forEach(function (p) { pm[p.id] = p; });
    var s = rows.filter(function (r) { return !r.is_starter; }); if (!s.length) return '';
    return '<div class="sz-bench"><em>SUBSTITUTES</em><div>' + s.map(function (r) { var p = pm[r.player_id] || {};
      return '<div class="bn">' + (p.photo_url ? '<img src="' + esc(p.photo_url) + '" alt="">' : '<b>' + esc(r.shirt_no || p.jersey || '–') + '</b>') + '<span>' + esc((p.name || '').split(' ').slice(-1)[0]) + '</span><small>' + esc(r.shirt_no || p.jersey || '') + (r.pos || p.position ? ' · ' + esc(r.pos || p.position) : '') + '</small></div>'; }).join('') + '</div></div>';
  };
  /* cricket: one single squad list (XI + extras together) like a broadcast squad graphic */
  var ckIcon = function (r, p) {
    var role = String(r.cricket_role || p.cricket_role || '').toLowerCase();
    if (r.is_wk || /wk|keeper/.test(role)) return '<i class="ri" title="Wicket-keeper">🧤</i>';
    if (/all/.test(role)) return '<i class="ri" title="All-rounder">🏏🔴</i>';
    if (/bowl/.test(role)) return '<i class="ri" title="Bowler">🔴</i>';
    return '<i class="ri" title="Batter">🏏</i>';
  };
  var shortNm = function (n) { n = String(n || '').trim().split(/\s+/); if (n.length < 2) return n.join(' '); return n[0][0] + ' ' + n.slice(1).join(' '); };
  SZ.cricketCards = function (rows, players) {
    var pm = {}; players.forEach(function (p) { pm[p.id] = p; });
    var srt = rows.slice().sort(function (a, b) { return (b.is_starter ? 1 : 0) - (a.is_starter ? 1 : 0) || (a.batting_order || 99) - (b.batting_order || 99); });
    var cap = srt.filter(function (r) { return r.is_captain; })[0];
    return '<div class="sz-sq">' + srt.map(function (r) {
      var p = pm[r.player_id] || {}, tag = r.is_captain ? '<u>C</u>' : (r.is_vc ? '<u>VC</u>' : '');
      return '<div class="sq-p' + (r.is_starter ? '' : ' ex') + (r.is_captain ? ' cap' : '') + '">' + ckIcon(r, p) + tag +
        '<div class="ph">' + (p.photo_url ? '<img src="' + esc(p.photo_url) + '" alt="">' : '<b>' + esc(r.shirt_no || p.jersey || r.batting_order || '') + '</b>') + '</div>' +
        '<span>' + esc(shortNm(p.name)) + '</span>' + (r.is_starter ? '' : '<small>12th / Bench</small>') + '</div>'; }).join('') + '</div>' +
      '<p class="sz-sqk"><span>🏏 Batter</span><span>🧤 Keeper</span><span>🔴 Bowler</span><span><u>C</u> Captain</span></p>';
  };
  var empty = function (t) { return '<div class="sz-empty small">' + t + '</div>'; };
  var sec = function (id, title, body, extra) { return '<section class="sz-sec" id="s-' + id + '"><div class="sz-sh"><h2>' + title + '</h2>' + (extra || '') + '</div>' + body + '</section>'; };
  SZ.sec = sec; SZ.emptyBox = empty;
  var cdown = function (d) { return '<span class="sz-cd" data-cd="' + esc(d) + '"></span>'; };
  var cdTimer;
  function runCd() { clearInterval(cdTimer); var f = function () { SZ.$$('[data-cd]').forEach(function (e) { var s = Math.floor((new Date(e.getAttribute('data-cd')) - Date.now()) / 1000); if (isNaN(s)) return; if (s <= 0) { e.textContent = 'শুরু হচ্ছে…'; return; } var d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60); e.textContent = (d ? d + 'd ' : '') + h + 'h ' + m + 'm ' + (s % 60) + 's'; }); }; f(); cdTimer = setInterval(f, 1000); SZ.cleanups.push(function () { clearInterval(cdTimer); }); }
  SZ.runCd = runCd;

  function reportsMap(ids) {
    if (!ids.length) return Promise.resolve({});
    return SZ.sb.from('match_reports').select('match_id,pdf_url,stage,verified').in('match_id', ids).then(SZ.ok).then(function (r) { var o = {}; (r || []).forEach(function (x) { o[x.match_id] = x; }); return o; });
  }
  SZ.resultCard = function (m, inn, rep) {
    return '<div class="sz-rc">' + SZ.matchCard(m, inn) + '<div class="sz-rc-a"><a class="sz-lk" href="#/m/' + m.id + '">Match Details</a>' +
      (rep && rep.pdf_url ? '<a class="sz-lk pdf" href="' + esc(rep.pdf_url) + '" target="_blank" rel="noopener" download>⬇ PDF Report</a>' : '<a class="sz-lk pdf" href="#/m/' + m.id + '" data-pdf="' + m.id + '">⬇ PDF Report</a>') + '</div></div>';
  };
  SZ.tourCard = function (t, counts) {
    var c = counts || {};
    return '<a class="sz-tc" href="#/t/' + esc(t.slug) + '"><div class="sz-tc-b" style="' + (t.banner_url ? 'background-image:linear-gradient(180deg,rgba(6,42,53,.15),rgba(6,42,53,.85)),url(' + esc(t.banner_url) + ')' : '') + '"><span class="sz-sp">' + (t.sport === 'football' ? '⚽ Football' : '🏏 Cricket') + '</span>' +
      (t.logo_url ? '<img class="sz-tl" src="' + esc(t.logo_url) + '" alt="">' : '') + '<h3>' + esc(t.name) + '</h3></div>' +
      '<div class="sz-tc-f"><span class="sz-st ' + t.status + '">' + ({ draft: 'Draft', registration: 'Registration', live: 'Live', finished: 'Finished', archived: 'Archived' })[t.status] + '</span>' +
      '<span>' + (c.teams != null ? c.teams + ' teams' : '') + '</span><span>' + (c.total ? c.done + '/' + c.total + ' matches' : '') + '</span><b>View ›</b></div></a>';
  };
  function tourCounts() {
    return Promise.all([SZ.sb.from('tournament_teams').select('tournament_id').then(SZ.ok), SZ.sb.from('matches').select('tournament_id,status').then(SZ.ok)]).then(function (r) {
      var o = {}; (r[0] || []).forEach(function (x) { (o[x.tournament_id] = o[x.tournament_id] || { teams: 0, total: 0, done: 0 }).teams++; });
      (r[1] || []).forEach(function (x) { var c = o[x.tournament_id] = o[x.tournament_id] || { teams: 0, total: 0, done: 0 }; c.total++; if (x.status === 'finished') c.done++; });
      return o;
    });
  }
  function latestEvent(mid, evs, tournaments) {
    var e = evs.filter(function (x) { return x.match_id === mid && !x.voided && ['goal', 'pen_goal', 'own_goal', 'red', 'yellow'].indexOf(x.type) >= 0; }).sort(function (a, b) { return b.seq - a.seq; })[0];
    return e ? ({ goal: 'Goal', pen_goal: 'Penalty Goal', own_goal: 'Own Goal', red: 'Red Card', yellow: 'Yellow Card' })[e.type] + ' ' + (e.minute || 0) + '′' : '';
  }

  /* ================= HOME ================= */
  SZ.route(/^\/$/, function (m, app, cur) {
    var load = function () {
      return Promise.all([
        SZ.fetchMatches(function (q) { return q.in('status', ['live', 'paused', 'ht', 'pens', 'innings_break']).order('scheduled_at'); }),
        SZ.fetchMatches(function (q) { return q.eq('status', 'scheduled').order('scheduled_at').limit(8); }),
        SZ.fetchMatches(function (q) { return q.eq('status', 'finished').order('finished_at', { ascending: false }).limit(8); }),
        SZ.sb.from('tournament_history').select('*').order('finalized_at', { ascending: false }).limit(6).then(SZ.ok),
        tourCounts(), SZ.sb.from('sports_teams').select('*').order('name').limit(12).then(SZ.ok)
      ]).then(function (r) {
        if (!cur()) return;
        var live = r[0], up = r[1], res = r[2], hist = r[3], cn = r[4], teams = r[5];
        var ids = live.concat(up, res).map(function (x) { return x.id; });
        return Promise.all([SZ.innings(ids), reportsMap(res.map(function (x) { return x.id; })), live.length ? SZ.sb.from('match_events').select('*').in('match_id', live.map(function (x) { return x.id; })).then(SZ.ok) : []]).then(function (x) {
          if (!cur()) return; var inn = x[0], reps = x[1], evs = x[2] || [];
          var feat = SZ.settings.featured_match && live.filter(function (l) { return l.id === SZ.settings.featured_match; })[0] || live.filter(function (l) { return l.featured; })[0] || live[0];
          var act = SZ.tours.filter(function (t) { return t.status === 'live' || t.status === 'registration' || t.status === 'draft' && false; });
          var h = '<section class="sz-hero"><div class="sz-hero-in"><img class="sz-hero-logo" src="../logo.png" alt=""><span class="sz-eyebrow">Rajendra College</span><h1>SPORTS ZONE</h1><p>Every Match. Every Moment. One Sports Platform.</p>' +
            '<div class="sz-hero-v"><span>⚽</span><span>🏏</span></div><div class="sz-hero-st">' + (act.length ? '<b>' + act.length + '</b> active tournament' + (act.length > 1 ? 's' : '') : 'কোনো সক্রিয় টুর্নামেন্ট নেই') + (live.length ? ' · <b class="lv">' + live.length + ' LIVE</b>' : '') + '</div><a class="sz-btn pri" href="#/tournaments">View Tournaments</a></div></section>';
          if (feat) {
            var ck = (SZ.tour(feat.tournament_id) || {}).sport === 'cricket';
            h += '<section class="sz-sec"><div class="sz-sh"><h2><i class="sz-dot"></i>LIVE NOW</h2></div><a class="sz-feat ' + (ck ? 'ck' : 'fb') + '" href="#/m/' + feat.id + '"><div class="sz-feat-t">' + esc((SZ.tour(feat.tournament_id) || {}).name || '') + ' · ' + (SZ.STAGE[feat.stage] || '') + '</div>' +
              '<div class="sz-feat-b"><div>' + SZ.logo(feat.home_team_id, 'xl') + '<b>' + esc(SZ.tname(feat.home_team_id, 1)) + '</b><small>' + esc(SZ.tname(feat.home_team_id)) + '</small></div><div class="sz-feat-s">' + (ck ? SZ.cricketLine(feat, inn) : '<span class="sz-num xl">' + feat.home_score + ' - ' + feat.away_score + '</span>') + '</div><div>' + SZ.logo(feat.away_team_id, 'xl') + '<b>' + esc(SZ.tname(feat.away_team_id, 1)) + '</b><small>' + esc(SZ.tname(feat.away_team_id)) + '</small></div></div>' +
              '<div class="sz-feat-f"><span>' + (ck ? SZ.period(feat) : '<b data-clock="' + feat.id + '">' + SZ.clockTxt(feat) + '</b> | ' + SZ.period(feat)) + '</span>' + (latestEvent(feat.id, evs) ? '<span>Latest: ' + latestEvent(feat.id, evs) + '</span>' : '') + '</div><span class="sz-btn pri">VIEW LIVE MATCH</span></a>' +
              (live.length > 1 ? '<div class="sz-grid sm">' + live.filter(function (l) { return l.id !== feat.id; }).map(function (l) { return SZ.matchCard(l, inn); }).join('') + '</div>' : '') + '</section>';
          }
          h += sec('up', 'Upcoming Matches', up.length ? '<div class="sz-grid">' + up.map(function (u) { return '<div class="sz-up">' + SZ.matchCard(u, inn) + '<div class="sz-up-c">⏱ ' + (u.scheduled_at ? cdown(u.scheduled_at) : 'সময় ঠিক হয়নি') + '</div></div>'; }).join('') + '</div>' : empty('আপাতত কোনো আসন্ন ম্যাচ নেই।'), '<a class="sz-more" href="#/matches">সব ম্যাচ ›</a>');
          h += sec('res', 'Recent Results', res.length ? '<div class="sz-grid">' + res.map(function (x) { return SZ.resultCard(x, inn, reps[x.id]); }).join('') + '</div>' : empty('এখনো কোনো ম্যাচ শেষ হয়নি।'), '<a class="sz-more" href="#/results">সব ফলাফল ›</a>');
          var tl = SZ.tours.filter(function (t) { return t.status !== 'archived' && t.status !== 'draft'; });
          h += sec('tour', 'Active Tournaments', tl.length ? '<div class="sz-grid t">' + tl.slice(0, 6).map(function (t) { return SZ.tourCard(t, cn[t.id]); }).join('') + '</div>' : empty('কোনো টুর্নামেন্ট এখনো প্রকাশিত হয়নি।'), '<a class="sz-more" href="#/tournaments">সব টুর্নামেন্ট ›</a>');
          h += sec('teams', 'Teams', teams.length ? '<div class="sz-teams">' + teams.map(function (t) { return '<a class="sz-team" href="#/team/' + t.id + '">' + SZ.logo(t.id, 'lg') + '<b>' + esc(t.name) + '</b><small>' + esc(t.dept || '') + '</small></a>'; }).join('') + '</div>' : empty('টিম প্রোফাইল শীঘ্রই আসছে।'), '<a class="sz-more" href="#/teams">সব টিম ›</a>');
          h += sec('champ', 'Previous Champions', hist.length ? '<div class="sz-grid t">' + hist.map(function (x) { return '<a class="sz-champ" href="#/archive"><span>🏆</span><div><b>' + esc(SZ.tname(x.champion_team_id)) + '</b><small>' + esc(x.name) + ' · ' + (x.year || '') + '</small><em>Runner-up: ' + esc(SZ.tname(x.runner_up_team_id)) + (x.final_score ? ' · Final ' + esc(x.final_score) : '') + '</em></div></a>'; }).join('') + '</div>' : empty('এখনো কোনো টুর্নামেন্ট শেষ হয়নি।'));
          h += sec('arch', 'Sports Archive', '<a class="sz-arch" href="#/archive"><span>🗂️</span><div><b>পুরোনো টুর্নামেন্ট ও ম্যাচ রিপোর্ট</b><small>PDF রিপোর্টসহ সব ইতিহাস এক জায়গায়</small></div><i>›</i></a>');
          window.__szMatches = {}; live.concat(up, res).forEach(function (q) { window.__szMatches[q.id] = q; });
          app.innerHTML = h; SZ.runCd();
        });
      });
    };
    return load().then(function () {
      SZ.live([{ table: 'matches' }, { table: 'match_events' }, { table: 'cricket_innings' }], function () { if (cur()) load(); });
      SZ.tick(function () { return window.__szMatches || {}; });
    });
  });
  SZ.cricketLine = function (m, inn) {
    var my = inn.filter(function (i) { return i.match_id === m.id; });
    if (!my.length) return '<span class="sz-num">vs</span>';
    return my.filter(function (i) { return !i.is_super_over; }).map(function (i) { return '<div class="sz-cl"><b>' + esc(SZ.tname(i.batting_team_id, 1)) + '</b> ' + i.runs + '/' + i.wickets + ' <small>(' + SZ.overs(i.legal_balls) + ')</small></div>'; }).join('');
  };

  /* ================= TOURNAMENTS ================= */
  SZ.route(/^\/tournaments$/, function (m, app) {
    return tourCounts().then(function (cn) {
      var f = function (s) { return SZ.tours.filter(function (t) { return s.indexOf(t.status) >= 0; }); };
      var blk = function (title, list) { return list.length ? sec(title.toLowerCase(), title, '<div class="sz-grid t">' + list.map(function (t) { return SZ.tourCard(t, cn[t.id]); }).join('') + '</div>') : ''; };
      app.innerHTML = '<div class="sz-pt"><h1>Tournaments</h1><p>ফুটবল ও ক্রিকেট — সব টুর্নামেন্ট</p></div>' + (blk('Live & Upcoming', f(['live', 'registration'])) + blk('Finished', f(['finished'])) + blk('Archived', f(['archived'])) || empty('কোনো টুর্নামেন্ট নেই।'));
    });
  });

  /* ================= MATCHES / RESULTS ================= */
  function listPage(kind) {
    return function (m, app, cur) {
      var st = { sport: '', t: '' };
      var load = function () {
        return SZ.fetchMatches(function (q) { q = kind === 'results' ? q.eq('status', 'finished').order('finished_at', { ascending: false }) : q.in('status', ['live', 'paused', 'ht', 'pens', 'innings_break', 'scheduled']).order('scheduled_at'); return q.limit(200); }).then(function (ms) {
          if (!cur()) return; var ids = ms.map(function (x) { return x.id; });
          return Promise.all([SZ.innings(ids), kind === 'results' ? reportsMap(ids) : {}]).then(function (x) {
            if (!cur()) return; window.__szMatches = {}; ms.forEach(function (q) { window.__szMatches[q.id] = q; });
            var draw = function () {
              var list = ms.filter(function (q) { var t = SZ.tour(q.tournament_id) || {}; return (!st.sport || t.sport === st.sport) && (!st.t || q.tournament_id === st.t); });
              var h = '<div class="sz-pt"><h1>' + (kind === 'results' ? 'Results' : 'Matches') + '</h1></div><div class="sz-filters"><select id="fsp"><option value="">All sports</option><option value="football"' + (st.sport === 'football' ? ' selected' : '') + '>⚽ Football</option><option value="cricket"' + (st.sport === 'cricket' ? ' selected' : '') + '>🏏 Cricket</option></select><select id="ft"><option value="">All tournaments</option>' + SZ.tours.map(function (t) { return '<option value="' + t.id + '"' + (st.t === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>'; }).join('') + '</select></div>';
              h += list.length ? '<div class="sz-grid">' + list.map(function (q) { return kind === 'results' ? SZ.resultCard(q, x[0], x[1][q.id]) : '<div class="sz-up">' + SZ.matchCard(q, x[0]) + (q.status === 'scheduled' && q.scheduled_at ? '<div class="sz-up-c">⏱ ' + cdown(q.scheduled_at) + '</div>' : '') + '</div>'; }).join('') + '</div>' : empty(kind === 'results' ? 'কোনো ফলাফল নেই।' : 'কোনো ম্যাচ নেই।');
              app.innerHTML = h; SZ.runCd();
              $('#fsp').onchange = function () { st.sport = this.value; draw(); }; $('#ft').onchange = function () { st.t = this.value; draw(); };
            };
            draw();
          });
        });
      };
      return load().then(function () { SZ.live([{ table: 'matches' }], function () { if (cur()) load(); }); SZ.tick(function () { return window.__szMatches || {}; }); });
    };
  }
  SZ.route(/^\/matches$/, listPage('matches'));
  SZ.route(/^\/results$/, listPage('results'));

  /* ================= TEAMS ================= */
  SZ.route(/^\/teams$/, function (m, app) {
    var l = Object.keys(SZ.teams).map(function (k) { return SZ.teams[k]; });
    app.innerHTML = '<div class="sz-pt"><h1>Teams</h1><p>বিভাগভিত্তিক টিম প্রোফাইল</p></div>' + (l.length ? '<div class="sz-teams">' + l.map(function (t) { return '<a class="sz-team" href="#/team/' + t.id + '">' + SZ.logo(t.id, 'lg') + '<b>' + esc(t.name) + '</b><small>' + esc(t.dept || '') + '</small></a>'; }).join('') + '</div>' : empty('এখনো কোনো টিম যোগ করা হয়নি।'));
  });
  SZ.route(/^\/team\/([\w-]+)$/, function (m, app) {
    var t = SZ.teams[m[1]]; if (!t) { app.innerHTML = empty('টিম পাওয়া যায়নি।'); return; }
    return Promise.all([SZ.sb.from('sports_players').select('*').eq('team_id', t.id).eq('active', true).order('jersey').then(SZ.ok),
      SZ.fetchMatches(function (q) { return q.or('home_team_id.eq.' + t.id + ',away_team_id.eq.' + t.id).order('scheduled_at', { ascending: false }).limit(20); })]).then(function (r) {
      var inn;
      return SZ.innings(r[1].map(function (x) { return x.id; })).then(function (inn) {
        app.innerHTML = '<div class="sz-th">' + SZ.logo(t.id, 'xl') + '<div><h1>' + esc(t.name) + '</h1><p>' + esc(t.dept || '') + '</p></div></div>' +
          sec('pl', 'Players', r[0].length ? '<div class="sz-subs">' + r[0].map(function (p) { return '<div class="sz-pc">' + (p.photo_url ? '<img src="' + esc(p.photo_url) + '" alt="">' : '<b>' + esc(p.jersey == null ? '–' : p.jersey) + '</b>') + '<span>' + esc(p.name) + '<small>' + esc(p.position || p.cricket_role || '') + '</small></span></div>'; }).join('') + '</div>' : empty('প্লেয়ার তালিকা এখনো নেই।')) +
          sec('mt', 'Matches', r[1].length ? '<div class="sz-grid">' + r[1].map(function (x) { return SZ.matchCard(x, inn); }).join('') + '</div>' : empty('কোনো ম্যাচ নেই।'));
      });
    });
  });

  /* ================= ARCHIVE ================= */
  SZ.route(/^\/archive$/, function (m, app) {
    return Promise.all([SZ.sb.from('tournament_history').select('*').order('finalized_at', { ascending: false }).then(SZ.ok), SZ.sb.from('match_reports').select('*').order('created_at', { ascending: false }).then(SZ.ok)]).then(function (r) {
      var rep = r[1] || [], h = '<div class="sz-pt"><h1>Archive</h1><p>পুরোনো টুর্নামেন্ট, চ্যাম্পিয়ন ও ম্যাচ রিপোর্ট</p></div>';
      var order = ['group', 'league', 'r32', 'r16', 'qf', 'sf', 'third', 'final'];
      var items = r[0].length ? r[0] : [];
      h += items.length ? items.map(function (x) {
        var rs = rep.filter(function (q) { return q.tournament_id === x.tournament_id; });
        var by = {}; rs.forEach(function (q) { (by[q.stage || 'group'] = by[q.stage || 'group'] || []).push(q); });
        return '<section class="sz-sec"><div class="sz-arc"><span>🏆</span><div><h3>' + esc(x.name) + ' <small>' + (x.year || '') + ' · ' + (x.sport === 'football' ? 'Football' : 'Cricket') + '</small></h3><p><b>Champion:</b> ' + esc(SZ.tname(x.champion_team_id)) + ' &nbsp; <b>Runner-up:</b> ' + esc(SZ.tname(x.runner_up_team_id)) + (x.final_score ? ' &nbsp; <b>Final:</b> ' + esc(x.final_score) : '') + '</p></div></div>' +
          order.filter(function (s) { return by[s]; }).map(function (s) { return '<h4 class="sz-h4">' + SZ.STAGE[s] + '</h4><div class="sz-rep">' + by[s].map(function (q) { return '<a class="sz-lk pdf" href="' + esc(q.pdf_url) + '" target="_blank" rel="noopener" download>⬇ Match report</a>'; }).join('') + '</div>'; }).join('') +
          (!rs.length ? '<p class="sz-muted">কোনো PDF রিপোর্ট সংরক্ষিত নেই।</p>' : '') + '<a class="sz-more" href="#/t/' + esc((SZ.tour(x.tournament_id) || {}).slug || '') + '">টুর্নামেন্ট পেজ ›</a></section>';
      }).join('') : empty('আর্কাইভে এখনো কিছু নেই।');
      app.innerHTML = h;
    });
  });

  /* ================= LOGIN ================= */
  SZ.route(/^\/login$/, function (m, app) {
    var draw = function (msg) {
      if (SZ.user) {
        var rr = SZ.roles || {}, rl = [];
        if (rr.site_admin) rl.push('Main Website Admin'); if (rr.main) rl.push('Main Sports Admin'); if ((rr.tournaments || []).length) rl.push('Tournament Admin (' + rr.tournaments.length + ')');
        if ((rr.setup || []).length) rl.push('Match Setup Admin (' + rr.setup.length + ')'); if ((rr.scorer || []).length) rl.push('Live Scorer (' + rr.scorer.length + ')');
        app.innerHTML = '<div class="sz-card narrow"><h2>আপনার অ্যাকাউন্ট</h2><p><b>' + esc(SZ.name()) + '</b><br><small>' + esc(SZ.user.email || '') + '</small></p>' +
          (SZ.hasRole() ? '<p class="sz-roles">' + rl.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</p><a class="sz-btn pri" href="#/admin">Dashboard খুলুন</a>' : (rr.error ? '<div class="ad-danger">রোল লোড করা যায়নি। Supabase-এ <b>0008_sports_zone.sql</b> পুরোপুরি run হয়েছে কিনা দেখুন (SQL Editor-এ error ছাড়া শেষ হতে হবে)।</div>' : '<p class="sz-muted">এই অ্যাকাউন্টে এখনো কোনো স্পোর্টস রোল দেওয়া হয়নি। রোল পেতে প্রধান স্পোর্টস অ্যাডমিনকে আপনার ইমেইল জানান।</p>') + '<div class="ad-warn"><b>আপনিই প্রথম অ্যাডমিন?</b> Supabase → SQL Editor-এ এটি run করুন, তারপর এই পেজ রিফ্রেশ করুন:<br><code style="word-break:break-all">update public.profiles set is_admin = true where id = \'' + esc(SZ.user.id) + '\';</code></div>') +
          ' <button class="sz-btn" id="out">Logout</button></div>';
        $('#out').onclick = function () { SZ.sb.auth.signOut().then(function () { SZ.user = null; SZ.roles = null; SZ.paintNav(); SZ.render(); }); };
        return;
      }
      app.innerHTML = '<div class="sz-card narrow"><h2>Sports Zone Login</h2><p class="sz-muted">Student Hub-এর একই অ্যাকাউন্ট দিয়ে লগইন করুন।</p>' + (msg ? '<div class="sz-note bad">' + esc(msg) + '</div>' : '') +
        '<label>ইমেইল<input id="le" type="email" autocomplete="username"></label><label>পাসওয়ার্ড<input id="lp" type="password" autocomplete="current-password"></label><button class="sz-btn pri block" id="lg">Login</button>' +
        '<div class="sz-or"><span>অথবা</span></div><div class="sz-soc"><button class="sz-btn" data-p="google">Google</button><button class="sz-btn" data-p="facebook">Facebook</button></div></div>';
      var go = function () {
        var b = $('#lg'); b.disabled = true; b.textContent = '…';
        SZ.sb.auth.signInWithPassword({ email: $('#le').value.trim(), password: $('#lp').value }).then(function (r) {
          if (r.error) { draw(/invalid/i.test(r.error.message) ? 'ইমেইল বা পাসওয়ার্ড ভুল' : r.error.message); return; }
          return SZ.loadAuth().then(function () { SZ.hasRole() ? SZ.go('#/admin') : draw(); });
        });
      };
      $('#lg').onclick = go; $('#lp').onkeydown = function (e) { if (e.key === 'Enter') go(); };
      SZ.$$('.sz-soc button').forEach(function (b) { b.onclick = function () { SZ.sb.auth.signInWithOAuth({ provider: b.getAttribute('data-p'), options: { redirectTo: location.origin + location.pathname + '#/admin' } }).then(function (r) { if (r.error) draw('এই লগইন এখনো চালু করা হয়নি'); }); }; });
    };
    draw();
  });
})();
