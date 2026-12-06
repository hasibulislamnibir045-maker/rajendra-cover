/* ============================================================
   SPORTS ZONE :: Tournament dashboard page + Match Centre (football & cricket)
   ============================================================ */
(function () {
  var $ = SZ.$, esc = SZ.esc, sec = SZ.sec, empty = SZ.emptyBox;

  /* ---------- cricket maths (shared with scorer + PDF) ---------- */
  var BOWLER_WKT = ['bowled', 'caught', 'lbw', 'stumped', 'hit_wicket'];
  SZ.ck = {
    /* who is on strike AFTER the given (last) ball: same rules the scorer uses (odd runs, end of over, wicket) */
    crease: function (inn, b) {
      if (!b) return { striker: null, non: null };
      var s = b.striker_id, n = b.non_striker_id, odd = function (x) { return (x || 0) % 2 === 1; }, swap;
      if (b.extra_type === 'wd') swap = odd((b.extra_runs || 1) - 1); else if (b.extra_type === 'nb') swap = odd(b.runs_bat); else if (b.extra_type) swap = odd(b.extra_runs); else swap = odd(b.runs_bat);
      if (swap) { var x = s; s = n; n = x; }
      if (b.is_legal && inn.legal_balls % 6 === 0) { var y = s; s = n; n = y; }
      if (b.wicket_type && b.wicket_type !== 'retired') { if (b.out_player_id === s) s = null; else if (b.out_player_id === n) n = null; }
      return { striker: s, non: n };
    },
    stats: function (inn, balls, players) {
      var pm = {}; players.forEach(function (p) { pm[p.id] = p; });
      var bat = {}, bowl = {}, fow = [], runs = 0, wk = 0, order = [];
      var nm = function (id) { return (pm[id] || {}).name || '—'; };
      balls.filter(function (b) { return !b.voided; }).sort(function (a, b) { return a.seq - b.seq; }).forEach(function (b) {
        runs += b.runs_bat + b.extra_runs;
        [b.striker_id, b.non_striker_id].forEach(function (id) { if (id && !bat[id]) { bat[id] = { id: id, r: 0, b: 0, f: 0, s: 0, out: null }; order.push(id); } });
        var s = bat[b.striker_id];
        if (s) { if (b.extra_type !== 'wd') s.b++; if (!b.extra_type || b.extra_type === 'nb') { s.r += b.runs_bat; if (b.runs_bat === 4) s.f++; if (b.runs_bat === 6) s.s++; } }
        var bw = bowl[b.bowler_id] = bowl[b.bowler_id] || { id: b.bowler_id, lb: 0, r: 0, w: 0, m: 0, ov: {} };
        var charge = b.runs_bat + ((b.extra_type === 'wd' || b.extra_type === 'nb') ? b.extra_runs : 0);
        bw.r += charge; if (b.is_legal) bw.lb++;
        var o = bw.ov[b.over_no] = bw.ov[b.over_no] || { r: 0, l: 0 }; o.r += charge; if (b.is_legal) o.l++;
        if (b.wicket_type && b.wicket_type !== 'retired') {
          wk++; var out = b.out_player_id || b.striker_id; if (!bat[out]) { bat[out] = { id: out, r: 0, b: 0, f: 0, s: 0, out: null }; order.push(out); }
          var how = ({ bowled: 'b ' + nm(b.bowler_id), caught: 'c ' + (b.fielder_id ? nm(b.fielder_id) : 'sub') + ' b ' + nm(b.bowler_id), lbw: 'lbw b ' + nm(b.bowler_id), run_out: 'run out' + (b.fielder_id ? ' (' + nm(b.fielder_id) + ')' : ''), stumped: 'st ' + (b.fielder_id ? nm(b.fielder_id) : '') + ' b ' + nm(b.bowler_id), hit_wicket: 'hit wicket b ' + nm(b.bowler_id), other: 'out' })[b.wicket_type] || 'out';
          bat[out].out = how; if (BOWLER_WKT.indexOf(b.wicket_type) >= 0) bw.w++;
          fow.push({ n: wk, runs: runs, who: nm(out), over: b.over_no + '.' + b.ball_no });
        }
      });
      Object.keys(bowl).forEach(function (k) { var x = bowl[k]; x.m = Object.keys(x.ov).filter(function (o) { return x.ov[o].l === 6 && x.ov[o].r === 0; }).length; });
      return { bat: order.map(function (id) { return bat[id]; }), bowl: Object.keys(bowl).map(function (k) { return bowl[k]; }), fow: fow };
    },
    chip: function (b) {
      if (b.wicket_type && b.wicket_type !== 'retired') return 'W';
      if (b.extra_type === 'wd') return 'Wd' + (b.extra_runs > 1 ? b.extra_runs : '');
      if (b.extra_type === 'nb') return 'Nb' + (b.runs_bat ? '+' + b.runs_bat : '');
      if (b.extra_type === 'b') return b.extra_runs + 'b'; if (b.extra_type === 'lb') return b.extra_runs + 'lb';
      return String(b.runs_bat);
    },
    summary: function (i, cur) {
      if (!i) return '';
      if (i.target) {
        var need = i.target - i.runs, left = i.max_overs * 6 - i.legal_balls;
        if (i.status === 'live' || cur) return need > 0 ? SZ.tname(i.batting_team_id) + ' need ' + need + ' run' + (need > 1 ? 's' : '') + ' from ' + left + ' ball' + (left !== 1 ? 's' : '') : '';
      }
      return '';
    }
  };
  var table = function (head, rows, cls) { return '<div class="sz-tw"><table class="sz-t ' + (cls || '') + '"><thead><tr>' + head.map(function (h, i) { return '<th' + (i ? ' class="n"' : '') + '>' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table></div>'; };

  SZ.standTable = function (rows, sport, t) {
    var inactive = function (tid) { return false; };
    var fb = sport === 'football';
    var head = fb ? ['#', 'Team', 'P', 'W', 'D', 'L', 'GF', 'GA', 'GD', 'Pts'] : ['#', 'Team', 'P', 'W', 'L', 'T', 'NR', 'Pts', 'NRR'];
    return table(head, rows.map(function (r) {
      var tt = (t && t.tt || {})[r.team_id] || {};
      var c = '<td>' + (r.rank || '') + '</td><td class="tm' + (r.qualified ? ' q' : '') + '">' + SZ.logo(r.team_id, 'xs') + esc(SZ.tname(r.team_id)) + (r.qualified ? ' <em>Q</em>' : '') + '</td><td class="n">' + r.played + '</td>';
      c += fb ? '<td class="n">' + r.won + '</td><td class="n">' + r.drawn + '</td><td class="n">' + r.lost + '</td><td class="n">' + r.gf + '</td><td class="n">' + r.ga + '</td><td class="n">' + (r.gd > 0 ? '+' : '') + r.gd + '</td><td class="n pts">' + r.points + '</td>'
        : '<td class="n">' + r.won + '</td><td class="n">' + r.lost + '</td><td class="n">' + r.tied + '</td><td class="n">' + r.no_result + '</td><td class="n pts">' + r.points + '</td><td class="n">' + (r.nrr > 0 ? '+' : '') + Number(r.nrr).toFixed(3) + '</td>';
      return '<tr class="' + (tt.status === 'eliminated' ? 'out' : '') + '">' + c + '</tr>';
    }), 'stand');
  };
  SZ.bracket = function (ms) {
    var ko = ms.filter(function (m) { return ['r32', 'r16', 'qf', 'sf', 'final', 'third'].indexOf(m.stage) >= 0; });
    if (!ko.length) return empty('নক-আউট ব্র্যাকেট এখনো তৈরি হয়নি।');
    var rounds = {}; ko.forEach(function (m) { if (m.stage !== 'third') (rounds[m.round_no] = rounds[m.round_no] || []).push(m); });
    var keys = Object.keys(rounds).sort(function (a, b) { return a - b; }), ck = ((SZ.tour(ko[0].tournament_id) || {}).sport === 'cricket');
    var row = function (m, tid, sc) {
      var done = m.status === 'finished', win = done && m.winner_team_id && m.winner_team_id === tid, out = done && m.winner_team_id && m.winner_team_id !== tid;
      var name = tid ? SZ.logo(tid, 'xs') + '<span>' + esc(SZ.tname(tid, 1)) + '</span>' : '<span class="tbd">TBD</span>';
      return '<div class="br-t' + (win ? ' w' : '') + (out ? ' l' : '') + '">' + name + '<b>' + (m.status === 'scheduled' || !tid ? '' : (win ? '<em>✓</em>' : '') + sc) + '</b></div>';
    };
    var cell = function (m, i, last, first) {
      var live = SZ.isLive(m), sc = function (tid, g) { return ck ? '' : g; }, inf = live ? '<span class="br-live">● LIVE</span>' : (m.status === 'scheduled' && m.scheduled_at ? '<span>' + SZ.fmtDT(m.scheduled_at) + '</span>' : '');
      var hs = m.home_score, as = m.away_score; if (ck) { hs = ''; as = ''; }
      return '<div class="br-cell' + (last ? '' : ' o ' + (i % 2 ? 'p2' : 'p1')) + (first ? '' : ' in') + '"><a class="br-m' + (live ? ' lv' : '') + '" href="#/m/' + m.id + '">' + row(m, m.home_team_id, hs) + row(m, m.away_team_id, as) + (inf ? '<div class="br-i">' + inf + '</div>' : '') + '</a></div>';
    };
    var fin = rounds[keys[keys.length - 1]][0], champ = fin && fin.status === 'finished' && fin.winner_team_id;
    var cols = keys.map(function (r, ri) {
      var l = rounds[r].sort(function (a, b) { return a.slot_no - b.slot_no; }), last = ri === keys.length - 1;
      return '<div class="br-c' + (last ? ' fin' : '') + '"><h5>' + (last ? '🏆 ' : '') + SZ.STAGE[l[0].stage] + '</h5><div class="br-col">' + l.map(function (m, i) { return cell(m, i, last, ri === 0); }).join('') + '</div></div>';
    }).join('');
    var third = ko.filter(function (m) { return m.stage === 'third'; }).map(function (m) { return '<h5 class="sz-h4">Third Place</h5>' + SZ.matchCard(m); }).join('');
    return '<div class="sz-br-w"><div class="sz-br">' + cols + '</div><div class="sz-br-hint">← স্ক্রল করুন →</div></div>' + (champ ? '<div class="sz-champ" style="margin-top:12px"><span>🏆</span><div>' + SZ.logo(champ, 'lg') + '</div><div><small>CHAMPION</small><b>' + esc(SZ.tname(champ)) + '</b></div></div>' : '') + third;
  };

  /* ================= TOURNAMENT PAGE ================= */
  SZ.route(/^\/t\/([\w-]+)$/, function (mm, app, cur) {
    var t = SZ.tourBySlug(mm[1]); if (!t) { app.innerHTML = empty('টুর্নামেন্ট পাওয়া যায়নি।'); return; }
    var load = function () {
      return Promise.all([
        SZ.fetchMatches(function (q) { return q.eq('tournament_id', t.id).order('scheduled_at'); }),
        SZ.sb.from('tournament_teams').select('*').eq('tournament_id', t.id).then(SZ.ok),
        SZ.sb.from('tournament_groups').select('*').eq('tournament_id', t.id).order('ord').then(SZ.ok),
        SZ.sb.from('tournament_standings').select('*').eq('tournament_id', t.id).order('rank').then(SZ.ok),
        SZ.sb.from('match_reports').select('*').eq('tournament_id', t.id).then(SZ.ok),
        SZ.sb.from('tournament_history').select('*').eq('tournament_id', t.id).then(SZ.ok),
        SZ.sb.from('tournaments').select('*').eq('id', t.id).then(SZ.ok)
      ]).then(function (r) {
        if (!cur()) return; var ms = r[0], tt = r[1], gr = r[2], st = r[3], reps = r[4], hist = r[5][0], fresh = r[6][0] || t; t = fresh;
        var tmap = {}; tt.forEach(function (x) { tmap[x.team_id] = x; });
        var ids = ms.map(function (x) { return x.id; });
        var live = ms.filter(SZ.isLive), up = ms.filter(function (x) { return x.status === 'scheduled'; }), fin = ms.filter(function (x) { return x.status === 'finished'; }).sort(function (a, b) { return new Date(b.finished_at) - new Date(a.finished_at); });
        var lm = live[0] || up.filter(function (x) { return x.home_team_id && x.away_team_id; })[0] || fin[0];
        return Promise.all([SZ.innings(ids), lm ? SZ.sb.from('match_lineups').select('*').eq('match_id', lm.id).then(SZ.ok) : [], lm ? SZ.sb.from('match_team_setup').select('*').eq('match_id', lm.id).then(SZ.ok) : [],
          lm && t.sport === 'football' ? SZ.sb.from('match_events').select('*').eq('match_id', lm.id).then(SZ.ok) : [],
          lm ? SZ.sb.from('sports_players').select('*').in('team_id', [lm.home_team_id, lm.away_team_id].filter(Boolean)).then(SZ.ok) : []]).then(function (x) {
          if (!cur()) return; var inn = x[0], lu = x[1], setup = x[2], evs = x[3], pls = x[4];
          window.__szMatches = {}; ms.forEach(function (q) { window.__szMatches[q.id] = q; });
          var repm = {}; reps.forEach(function (q) { repm[q.match_id] = q; });
          var fb = t.sport === 'football', cfg = t.config || {};
          var fmtName = { group_knockout: 'Group Stage + Knockout', knockout: 'Direct Knockout', league: 'League' }[t.format];
          var h = '<section class="sz-tbanner" style="' + (t.banner_url ? 'background-image:linear-gradient(180deg,rgba(6,42,53,.35),rgba(6,42,53,.92)),url(' + esc(t.banner_url) + ')' : '') + '"><div>' + (t.logo_url ? '<img class="sz-tl lg" src="' + esc(t.logo_url) + '" alt="">' : '<span class="sz-tl lg ic">' + (fb ? '⚽' : '🏏') + '</span>') + '<span class="sz-sp">' + (fb ? '⚽ Football' : '🏏 Cricket') + ' · ' + fmtName + '</span><h1>' + esc(t.name) + '</h1><p>' + SZ.fmt(t.start_date) + (t.end_date ? ' – ' + SZ.fmt(t.end_date) : '') + (t.venue ? ' · ' + esc(t.venue) : '') + '</p><span class="sz-st ' + t.status + '">' + t.status + '</span></div></section>';
          h += '<nav class="sz-sub" id="subnav"><button data-s="s-ov">Overview</button><button data-s="s-mt">Matches</button><button data-s="s-tb">Table</button><button data-s="s-lu">Line-up</button><button data-s="s-br">Bracket</button><button data-s="s-tm">Teams</button></nav>';
          h += sec('ov', 'Tournament Overview', '<div class="sz-card flat"><div class="sz-kv"><div><small>Sport</small><b>' + (fb ? 'Football' : 'Cricket') + '</b></div><div><small>Format</small><b>' + fmtName + '</b></div><div><small>Teams</small><b>' + tt.length + '</b></div><div><small>Matches</small><b>' + fin.length + '/' + ms.length + '</b></div>' + (fb ? '<div><small>Half length</small><b>' + (cfg.half_min || 45) + ' min</b></div>' : '<div><small>Overs</small><b>' + (cfg.overs || 10) + '</b></div>') + '<div><small>Registration</small><b>' + (t.reg_open ? 'Open' : 'Closed') + '</b></div></div>' +
            (t.description ? '<p class="sz-desc">' + esc(t.description) + '</p>' : '') + (t.rules ? '<details class="sz-det"><summary>Rules</summary><p>' + esc(t.rules).replace(/\n/g, '<br>') + '</p></details>' : '') + '</div>');
          if (t.champion_team_id && (t.status === 'finished' || fin.some(function (f) { return f.stage === 'final'; }))) h += sec('champ', '🏆 Champion', '<div class="sz-champion">' + SZ.logo(t.champion_team_id, 'xl') + '<div><small>CHAMPION</small><h2>' + esc(SZ.tname(t.champion_team_id)) + '</h2><p>Runner-up: ' + esc(SZ.tname(t.runner_up_team_id)) + '</p></div></div>');
          if (live.length) h += sec('live', '<i class="sz-dot"></i>Live Match' + (live.length > 1 ? 'es' : ''), '<div class="sz-grid">' + live.map(function (q) { return SZ.matchCard(q, inn, q.id === (live.filter(function (z) { return z.featured; })[0] || live[0]).id ? { big: 1, cls: 'feat' } : null); }).join('') + '</div>');
          h += '<div id="s-mt"></div>' + sec('up', 'Upcoming Fixtures', up.length ? '<div class="sz-grid">' + up.map(function (q) { return '<div class="sz-up">' + SZ.matchCard(q, inn) + (q.scheduled_at ? '<div class="sz-up-c">⏱ <span class="sz-cd" data-cd="' + esc(q.scheduled_at) + '"></span></div>' : '') + '</div>'; }).join('') + '</div>' : empty('কোনো আসন্ন ফিক্সচার নেই।'));
          h += sec('rs', 'Recent Results', fin.length ? '<div class="sz-grid">' + fin.slice(0, 8).map(function (q) { return SZ.resultCard(q, inn, repm[q.id]); }).join('') + '</div>' : empty('এখনো কোনো ফলাফল নেই।'));
          var pub = setup.filter(function (s) { return s.published; });
          h += sec('lu', 'Starting Line-up', lm && lu.length ? '<p class="sz-muted">' + esc(SZ.tname(lm.home_team_id)) + ' vs ' + esc(SZ.tname(lm.away_team_id)) + ' · ' + SZ.fmtDT(lm.scheduled_at) + '</p><div class="sz-lus">' + [lm.home_team_id, lm.away_team_id].map(function (tid) {
            var rows = lu.filter(function (q) { return q.team_id === tid; }), fm = (setup.filter(function (s) { return s.team_id === tid; })[0] || {}).formation;
            if (!rows.length) return '<div><h4 class="sz-h4">' + esc(SZ.tname(tid)) + '</h4>' + empty('লাইন-আপ প্রকাশিত হয়নি।') + '</div>';
            return '<div><h4 class="sz-h4">' + SZ.logo(tid, 'xs') + esc(SZ.tname(tid)) + (fm ? ' · ' + esc(fm) : '') + '</h4>' + (fb ? SZ.pitch(rows, pls, fm) + SZ.subs(rows, pls) : SZ.cricketCards(rows, pls)) + '</div>'; }).join('') + '</div>' : empty('লাইন-আপ ম্যাচের আগে প্রকাশিত হবে।'));
          if (fb) {
            var cnt = function (type, tid) { return evs.filter(function (e) { return e.match_id === lm.id && !e.voided && e.type === type && e.team_id === tid; }).length; };
            var rowsx = [['shot', 'Shots'], ['sot', 'Shots on Target'], ['corner', 'Corners'], ['foul', 'Fouls'], ['yellow', 'Yellow Cards'], ['red', 'Red Cards']].filter(function (k) { return evs.some(function (e) { return e.type === k[0] && !e.voided; }); });
            h += sec('stats', 'Match Statistics', lm && rowsx.length ? '<p class="sz-muted">' + esc(SZ.tname(lm.home_team_id)) + ' vs ' + esc(SZ.tname(lm.away_team_id)) + '</p>' + SZ.statBars(rowsx, function (k, tid) { return cnt(k, tid); }, lm) + '<p class="sz-muted sm">শুধু স্কোরারের রেকর্ড করা পরিসংখ্যান দেখানো হয়।</p>' : empty('পরিসংখ্যান এখনো রেকর্ড করা হয়নি।'));
          }
          // groups
          var gtab = ''; var byG = {}; st.forEach(function (s) { (byG[s.group_id || 'x'] = byG[s.group_id || 'x'] || []).push(s); });
          var ttm = { tt: tmap };
          if (t.format !== 'knockout') {
            var gl = t.format === 'league' ? [{ id: 'x', name: 'League Table' }] : gr;
            h += '<div id="s-tb"></div>' + sec('grp', t.format === 'league' ? 'League Fixtures' : 'Group Stage', '<div class="sz-acc">' + gl.map(function (g, i) {
              var gm = ms.filter(function (q) { return (t.format === 'league' ? ['league', 'group'].indexOf(q.stage) >= 0 : q.group_id === g.id); });
              return '<details class="sz-ac"' + (i === 0 ? ' open' : '') + '><summary>' + esc(g.name.indexOf('Group') === 0 || t.format === 'league' ? g.name : 'Group ' + g.name) + '<small>' + gm.filter(function (q) { return q.status === 'finished'; }).length + '/' + gm.length + ' played</small></summary>' + (gm.length ? '<div class="sz-grid sm">' + gm.map(function (q) { return SZ.matchCard(q, inn); }).join('') + '</div>' : empty('ফিক্সচার নেই')) + '</details>';
            }).join('') + '</div>');
            h += sec('pt', 'Points Table', gl.map(function (g) { var rr = (byG[g.id] || []).sort(function (a, b) { return (a.rank || 99) - (b.rank || 99); }); return '<h4 class="sz-h4">' + esc(g.name) + '</h4>' + (rr.length ? SZ.standTable(rr, t.sport, ttm) : empty('টেবিল এখনো তৈরি হয়নি।')); }).join('') + '<p class="sz-muted sm">' + (fb ? 'Win ' + (cfg.win_pts || 3) + ' · Draw ' + (cfg.draw_pts || 1) + ' · Loss 0' : 'Win ' + (cfg.win_pts || 2) + ' · Tie ' + (cfg.tie_pts || 1) + ' · No result ' + (cfg.nr_pts || 1)) + (t.format === 'group_knockout' ? ' · Q = Qualified' : '') + '</p>');
          }
          if (t.format !== 'league') h += '<div id="s-br"></div>' + sec('ko', 'Knockout Bracket', SZ.bracket(ms));
          var tl = tt.slice().sort(function (a, b) { return SZ.tname(a.team_id).localeCompare(SZ.tname(b.team_id)); });
          h += '<div id="s-tm"></div>' + sec('teams', 'Team Profiles', tl.length ? '<div class="sz-teams">' + tl.map(function (q) { return '<a class="sz-team' + (q.status === 'eliminated' ? ' out' : '') + '" href="#/team/' + q.team_id + '">' + SZ.logo(q.team_id, 'lg') + '<b>' + esc(SZ.tname(q.team_id)) + '</b><small>' + ({ active: '', eliminated: 'Eliminated', champion: '🏆 Champion', runner_up: 'Runner-up' })[q.status] + '</small></a>'; }).join('') + '</div>' : empty('টিম নির্বাচন এখনো হয়নি।'));
          // reports archive
          var order = ['group', 'league', 'r32', 'r16', 'qf', 'sf', 'third', 'final'], by = {};
          reps.forEach(function (q) { var m = ms.filter(function (z) { return z.id === q.match_id; })[0]; (by[(m && m.stage) || q.stage || 'group'] = by[(m && m.stage) || q.stage || 'group'] || []).push({ q: q, m: m }); });
          h += sec('rep', 'Match Report Archive', reps.length ? order.filter(function (s) { return by[s]; }).map(function (s) { return '<h4 class="sz-h4">' + SZ.STAGE[s] + '</h4><div class="sz-rep">' + by[s].map(function (z) { return '<a class="sz-lk pdf" href="' + esc(z.q.pdf_url) + '" target="_blank" rel="noopener" download>⬇ ' + (z.m ? esc(SZ.tname(z.m.home_team_id, 1)) + ' vs ' + esc(SZ.tname(z.m.away_team_id, 1)) : 'Report') + '</a>'; }).join('') + '</div>'; }).join('') : empty('ম্যাচ শেষ হলে PDF রিপোর্ট এখানে জমা হবে।'));
          h += sec('hist', 'Tournament History', hist ? '<div class="sz-card flat"><p>🏆 <b>' + esc(SZ.tname(hist.champion_team_id)) + '</b> · Runner-up ' + esc(SZ.tname(hist.runner_up_team_id)) + (hist.final_score ? ' · Final ' + esc(hist.final_score) : '') + '</p><p class="sz-muted sm">ফাইনালাইজড: ' + SZ.fmt(hist.finalized_at) + (t.cleaned_final ? ' · বিস্তারিত ইভেন্ট আর্কাইভ করে পরিষ্কার করা হয়েছে (ফলাফল ও PDF সংরক্ষিত)।' : '') + '</p></div>' : empty('টুর্নামেন্ট শেষ হলে ইতিহাস সংরক্ষিত হবে।'));
          var scroll = window.scrollY; app.innerHTML = h; window.scrollTo(0, scroll);
          SZ.$$('#subnav button').forEach(function (b) { b.onclick = function () { var e = document.getElementById(b.getAttribute('data-s')); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' }); }; });
          SZ.runCd();
        });
      });
    };
    return load().then(function () {
      SZ.live([{ table: 'matches', filter: 'tournament_id=eq.' + t.id }, { table: 'tournament_standings', filter: 'tournament_id=eq.' + t.id }], function () { if (cur()) load(); });
      SZ.tick(function () { return window.__szMatches || {}; });
    });
  });
  SZ.statBars = function (rows, get, m) {
    return '<div class="sz-stat">' + rows.map(function (k) { var a = get(k[0], m.home_team_id), b = get(k[0], m.away_team_id), tot = (a + b) || 1;
      return '<div class="sz-sr"><b>' + a + '</b><div><span>' + k[1] + '</span><i><u style="width:' + (a / tot * 100) + '%"></u><s style="width:' + (b / tot * 100) + '%"></s></i></div><b>' + b + '</b></div>'; }).join('') + '</div>';
  };

  /* ================= MATCH CENTRE ================= */
  SZ.route(/^\/m\/([\w-]+)$/, function (mm, app, cur) {
    var id = mm[1], tab = 'timeline', cache = {};
    var load = function () {
      return SZ.sb.from('matches').select('*').eq('id', id).then(SZ.ok).then(function (r) {
        var m = r[0]; if (!m) { app.innerHTML = empty('ম্যাচ পাওয়া যায়নি।'); return; } if (!SZ.tours.length || !SZ.tour(m.tournament_id)) return SZ.loadBase().then(function () { return m; }); return m;
      }).then(function (m) {
        if (!m || !cur()) return; var t = SZ.tour(m.tournament_id) || {}, fb = t.sport === 'football';
        return Promise.all([SZ.sb.from('match_events').select('*').eq('match_id', id).order('seq').then(SZ.ok), SZ.innings([id]), SZ.sb.from('cricket_ball_events').select('*').eq('match_id', id).order('seq').then(SZ.ok),
          SZ.sb.from('match_lineups').select('*').eq('match_id', id).then(SZ.ok), SZ.sb.from('match_team_setup').select('*').eq('match_id', id).then(SZ.ok),
          SZ.sb.from('sports_players').select('*').in('team_id', [m.home_team_id, m.away_team_id].filter(Boolean)).then(SZ.ok), SZ.sb.from('match_reports').select('*').eq('match_id', id).then(SZ.ok)]).then(function (x) {
          if (!cur()) return; var prevS = window.__szSeen && window.__szSeen.id === id ? window.__szSeen : null, nowS = { id: id, set: {} }, fresh = [], pm0 = {}; x[5].forEach(function (p) { pm0[p.id] = p; });
          x[0].concat(x[2]).forEach(function (e) { if (e.voided) return; nowS.set[e.id] = 1; if (prevS && !prevS.set[e.id]) fresh.push(e); });
          window.__szSeen = nowS; var oldTxt = (SZ.$('.sz-board .sz-bsc') || {}).textContent;
          cache = { m: m, t: t, ev: x[0], inn: x[1], balls: x[2], lu: x[3], setup: x[4], pl: x[5], rep: x[6][0] }; window.__szMatches = {}; window.__szMatches[m.id] = m; draw();
          if (fresh.length && window.SZFX && SZ.isLive(m)) {
            var add = 0; fresh.forEach(function (e) { if (e.over_no != null) add += (e.runs_bat || 0) + (e.extra_runs || 0); });
            var sc = SZ.$$('.sz-board .sz-bsc .sz-num, .sz-board .sz-bsc .sz-cl, .sz-board .sz-tc.bat .tc-s b'); if (sc.length && (SZ.$('.sz-board .sz-bsc') || {}).textContent !== oldTxt) SZFX.pop(sc[sc.length - 1], add ? '+' + add : '');
          }
        });
      });
    };

    /* current striker / bowler / this-over chips (cricket) and latest incident (football) */
    function curSit() {
      var inn = cache.inn, ci = inn[inn.length - 1]; if (!ci) return null;
      var bb = (cache.balls || []).filter(function (b) { return b.innings_id === ci.id && !b.voided; }).sort(function (a, b) { return a.seq - b.seq; }), last = bb[bb.length - 1];
      var st = SZ.ck.stats(ci, bb, cache.pl); if (!last) return { ci: ci, bat: [], bowl: null, chips: [], st: st };
      var cr = SZ.ck.crease(ci, last);
      return { ci: ci, st: st, bat: [cr.striker, cr.non].filter(Boolean), striker: cr.striker, bowl: last.bowler_id, chips: bb.filter(function (b) { return b.over_no === last.over_no; }) };
    }
    var shortN = function (n) { n = String(n || '').trim().split(/\s+/); return n.length < 2 ? n.join(' ') : n[0][0] + ' ' + n.slice(1).join(' '); };
    var chipHtml = function (b) { var c = SZ.ck.chip(b); return '<i class="b' + (c === 'W' ? ' w' : (c === '4' ? ' f4' : c === '6' ? ' s6' : /^(Wd|Nb|B\d|LB)/.test(c) ? ' ex' : c === '0' ? ' dot' : '')) + '">' + c + '</i>'; };
    function situation(m, fb) {
      if (!SZ.isLive(m)) return '';
      var pm = {}; cache.pl.forEach(function (p) { pm[p.id] = p; });
      if (fb) {
        var ev = (cache.ev || []).filter(function (e) { return !e.voided && ['goal', 'pen_goal', 'own_goal', 'yellow', 'red', 'sub'].indexOf(e.type) >= 0; }).slice(-3).reverse(), ic = { goal: '⚽', pen_goal: '⚽', own_goal: '⚽', yellow: '🟨', red: '🟥', sub: '🔁' };
        return ev.length ? '<div class="sz-sit fb">' + ev.map(function (e) { var p = pm[e.player_id]; return '<span>' + (ic[e.type] || '') + ' <b>' + (e.minute || 0) + '′</b> ' + esc(p ? p.name.split(' ').slice(-1)[0] : '') + ' <small>' + esc(SZ.tname(e.team_id, 1)) + '</small></span>'; }).join('') + '</div>' : '';
      }
      var c = curSit(); if (!c || !c.ci || c.ci.status !== 'live') return '';
      var row = function (id) { var b = c.st.bat.filter(function (x) { return x.id === id; })[0] || { r: 0, b: 0 }; return '<span>' + (id === c.striker ? '🏏' : '<i class="ns"></i>') + ' ' + esc(shortN((pm[id] || {}).name)) + ' <b>' + b.r + (id === c.striker ? '*' : '') + '</b> <small>(' + b.b + ')</small></span>'; };
      var bw = c.bowl && c.st.bowl.filter(function (x) { return x.id === c.bowl; })[0];
      return '<div class="sz-sit ck"><div class="sd"><div>' + c.bat.map(row).join('') + '</div><div class="r">' + (bw ? '<span>🔴 ' + esc(shortN((pm[c.bowl] || {}).name)) + ' <b>' + bw.w + '/' + bw.r + '</b> <small>(' + SZ.overs(bw.lb) + ')</small></span>' : '') + '</div></div>' +
        (c.chips.length ? '<div class="ov"><em>This over</em><span class="ch">' + c.chips.map(chipHtml).join('') + '</span></div>' : '') + '</div>';
    }
    function draw() {
      var m = cache.m, t = cache.t, fb = t.sport === 'football', live = SZ.isLive(m);
      var head = '<a class="sz-back" href="#/t/' + esc(t.slug || '') + '">‹ ' + esc(t.name || 'Tournament') + '</a><section class="sz-board ' + (fb ? 'fb' : 'ck') + (live ? ' live' : '') + '"><div class="sz-board-t">' + (SZ.STAGE[m.stage] || '') + (m.scheduled_at ? ' · ' + SZ.fmtDT(m.scheduled_at) : '') + (m.venue ? ' · ' + esc(m.venue) : '') + ' ' + SZ.badge(m) + '</div><div class="sz-board-b">';
      var side = function (tid) { return '<div class="sz-bs" title="' + esc(SZ.tname(tid)) + '">' + SZ.logo(tid, 'xl mini') + '<b>' + esc(SZ.tname(tid, 1)) + '</b></div>'; };
      if (fb) {
        var s = m.state || {}, pen = (s.pen_home || s.pen_away || m.status === 'pens') ? '<small>Pens ' + (s.pen_home || 0) + ' - ' + (s.pen_away || 0) + '</small>' : '';
        head += side(m.home_team_id) + '<div class="sz-bsc"><span class="sz-num xl">' + (m.status === 'scheduled' ? 'vs' : m.home_score + ' - ' + m.away_score) + '</span>' + pen + '<div class="sz-bst">' + (m.status === 'live' ? '<b data-clock="' + m.id + '">' + SZ.clockTxt(m) + '</b> | ' : '') + SZ.period(m) + '</div></div>' + side(m.away_team_id);
      } else {
        var ins = cache.inn.filter(function (i) { return !i.is_super_over; });
        var ins = cache.inn.filter(function (i) { return !i.is_super_over; }), liveI = ins.filter(function (i) { return i.status === 'live'; })[0];
        var tc = function (tid) { var i = ins.filter(function (x) { return x.batting_team_id === tid; })[0], bat = liveI && liveI.batting_team_id === tid;
          return '<div class="sz-tc' + (bat ? ' bat' : '') + '" title="' + esc(SZ.tname(tid)) + '"><div class="tc-h">' + SZ.logo(tid, 'xl mini') + '<b>' + esc(SZ.tname(tid, 1)) + '</b>' + (bat ? '<em>🏏 BATTING</em>' : '') + '</div>' + (i ? '<div class="tc-s"><b>' + i.runs + '/' + i.wickets + '</b><small>' + SZ.overs(i.legal_balls) + ' ov</small></div>' : '<div class="tc-s"><small>Yet to bat</small></div>') + '</div>'; };
        head = head.replace('<div class="sz-board-b">', '<div class="sz-board-b ck3">') + tc(m.home_team_id) + '<i class="vs">vs</i>' + tc(m.away_team_id);
      }
      head += '</div>';
      var extra = '';
      if (m.status === 'finished') extra = '<div class="sz-result">' + SZ.resultText(m, t) + (m.motm_player_id ? ' · Player of the Match: <b>' + esc((cache.pl.filter(function (p) { return p.id === m.motm_player_id; })[0] || {}).name || '') + '</b>' : '') + '</div>';
      else if (!fb && cache.inn.length) { var ci = cache.inn[cache.inn.length - 1], sm = SZ.ck.summary(ci, true); var rr = SZ.rr(ci.runs, ci.legal_balls); extra = '<div class="sz-result live">CRR ' + rr + (ci.target ? ' · Target ' + ci.target + (ci.status === 'live' ? ' · RRR ' + ((ci.max_overs * 6 - ci.legal_balls) > 0 ? ((ci.target - ci.runs) * 6 / (ci.max_overs * 6 - ci.legal_balls)).toFixed(2) : '–') : '') : '') + (sm ? '<br>' + sm : '') + '</div>'; }
      head += extra + situation(m, fb) + '</section>';
      var tabs = fb ? [['timeline', 'Timeline'], ['lineup', 'Line-up'], ['stats', 'Stats']] : [['score', 'Scorecard'], ['balls', 'Ball by Ball'], ['lineup', 'Playing XI']];
      if (!tabs.some(function (z) { return z[0] === tab; })) tab = tabs[0][0];
      var hide = m.status === 'finished' && !(m.state || {}).show_details, adm = !!(SZ.roles && !SZ.roles.error && (SZ.roles.main || (SZ.roles.tournaments || []).indexOf(m.tournament_id) >= 0));
      if (hide && !adm) { var y0 = window.scrollY; app.innerHTML = head; window.scrollTo(0, y0); return; }
      var tg = (m.status === 'finished' && adm) ? '<div class="sz-card" style="margin-top:10px;display:flex;align-items:center;gap:10px;flex-wrap:wrap"><span class="sz-muted" style="flex:1;min-width:180px">' + (hide ? 'পাবলিক শুধু স্কোর দেখছে। (আপনি এডমিন, তাই সব দেখছেন)' : 'বিস্তারিত সবাইকে দেখানো হচ্ছে।') + '</span><button class="sz-btn ' + (hide ? 'pri' : '') + '" id="tgdet">' + (hide ? '👁 বিস্তারিত দেখান' : '🙈 শুধু স্কোর রাখুন') + '</button></div>' : '';
      var h = head + tg + '<div class="sz-tabs" id="mtabs">' + tabs.map(function (z) { return '<button data-t="' + z[0] + '" class="' + (tab === z[0] ? 'on' : '') + '">' + z[1] + '</button>'; }).join('') + '</div><div class="sz-tabc">' + body() + '</div>';
      h += '<div class="sz-mfoot">' + (m.status === 'finished' ? (cache.rep ? '<a class="sz-btn pri" href="' + esc(cache.rep.pdf_url) + '" target="_blank" rel="noopener" download>⬇ PDF Match Report</a>' : '<button class="sz-btn pri" id="mkpdf">⬇ PDF Match Report</button>') : '') + (SZ.user && SZ.roles && (SZ.roles.scorer || []).indexOf(m.id) >= 0 ? '<a class="sz-btn" href="#/score/' + m.id + '">Scorer Panel</a>' : '') + '</div>';
      var y = window.scrollY; app.innerHTML = h; window.scrollTo(0, y);
      SZ.$$('#mtabs button').forEach(function (b) { b.onclick = function () { tab = b.getAttribute('data-t'); draw(); }; });
      var tgb = $('#tgdet'); if (tgb) tgb.onclick = function () { tgb.disabled = true; var ns = Object.assign({}, m.state || {}, { show_details: hide }); SZ.sb.from('matches').update({ state: ns }).eq('id', m.id).then(function (r) { if (r.error) { tgb.disabled = false; return SZ.fail(r.error); } m.state = ns; SZ.toast(hide ? 'বিস্তারিত দেখানো হচ্ছে' : 'শুধু স্কোর দেখানো হচ্ছে'); draw(); }); };
      var pb = $('#mkpdf'); if (pb) pb.onclick = function () { if (!SZ.reportPDF) return SZ.toast('PDF মডিউল লোড হয়নি', true); pb.disabled = true; pb.textContent = 'তৈরি হচ্ছে…'; SZ.reportPDF(m.id, { download: true }).then(function () { pb.disabled = false; pb.textContent = '⬇ PDF Match Report'; }, function (e) { pb.disabled = false; SZ.fail(e); }); };
    }
    function body() {
      var m = cache.m, t = cache.t, fb = t.sport === 'football';
      if (tab === 'lineup') {
        var out = [m.home_team_id, m.away_team_id].map(function (tid) {
          var rows = cache.lu.filter(function (q) { return q.team_id === tid; }), fm = (cache.setup.filter(function (s) { return s.team_id === tid; })[0] || {}).formation;
          return '<div><h4 class="sz-h4">' + SZ.logo(tid, 'xs') + esc(SZ.tname(tid)) + (fm ? ' · ' + esc(fm) : '') + '</h4>' + (rows.length ? (fb ? SZ.pitch(rows, cache.pl, fm) + SZ.subs(rows, cache.pl) : SZ.cricketCards(rows, cache.pl)) : empty('লাইন-আপ প্রকাশিত হয়নি।')) + '</div>';
        });
        return '<div class="sz-lus">' + out.join('') + '</div>';
      }
      if (fb) {
        var pm = {}; cache.pl.forEach(function (p) { pm[p.id] = p; });
        if (tab === 'stats') {
          var cnt = function (k, tid) { return cache.ev.filter(function (e) { return !e.voided && e.type === k && e.team_id === tid; }).length; };
          var rows = [['shot', 'Shots'], ['sot', 'Shots on Target'], ['corner', 'Corners'], ['foul', 'Fouls'], ['yellow', 'Yellow Cards'], ['red', 'Red Cards']].filter(function (k) { return cache.ev.some(function (e) { return e.type === k[0] && !e.voided; }); });
          return rows.length ? SZ.statBars(rows, cnt, m) + '<p class="sz-muted sm">শুধু স্কোরারের রেকর্ড করা পরিসংখ্যান।</p>' : empty('এই ম্যাচের পরিসংখ্যান রেকর্ড করা হয়নি।');
        }
        var ic = { goal: '⚽', pen_goal: '⚽', own_goal: '⚽', yellow: '🟨', red: '🟥', sub: '🔁', shot: '🎯', sot: '🎯', corner: '🚩', foul: '✋', pso_goal: '✅', pso_miss: '❌' };
        var lab = { goal: 'Goal', pen_goal: 'Penalty Goal', own_goal: 'Own Goal', yellow: 'Yellow Card', red: 'Red Card', sub: 'Substitution', pso_goal: 'Shootout: scored', pso_miss: 'Shootout: missed', shot: 'Shot', sot: 'Shot on target', corner: 'Corner', foul: 'Foul' };
        var pl = { start: 'Kick-off', halftime: 'Half Time', second_half: 'Second half begins', extra_time: 'Extra time begins', et_second: 'Extra time 2nd half', penalties: 'Penalty Shootout', finish: 'Full Time', abandon: 'Match abandoned' };
        var list = cache.ev.filter(function (e) { return !e.voided && ['shot', 'sot', 'corner', 'foul'].indexOf(e.type) < 0; });
        if (!list.length) return empty(m.status === 'scheduled' ? 'ম্যাচ শুরু হলে ইভেন্ট এখানে দেখা যাবে।' : 'কোনো ইভেন্ট নেই।');
        return '<div class="sz-tl-w">' + list.slice().reverse().map(function (e) {
          if (e.type === 'period') return '<div class="tl-p">' + esc(pl[(e.payload || {}).action] || '') + '</div>';
          var p = pm[e.player_id], p2 = pm[e.player2_id], home = e.team_id === m.home_team_id;
          return '<div class="tl-e ' + (home ? 'h' : 'a') + '"><span class="mn">' + (e.minute || 0) + '′</span><span class="ic">' + (ic[e.type] || '•') + '</span><span class="tx"><b>' + lab[e.type] + '</b>' + (p ? ' — ' + esc(p.name) : '') + (e.type === 'sub' && p2 ? ' <small>⟵ ' + esc(p2.name) + '</small>' : '') + '<small>' + esc(SZ.tname(e.team_id, 1)) + '</small></span></div>'; }).join('') + '</div>';
      }
      // cricket
      if (!cache.inn.length) return empty(m.status === 'scheduled' ? 'ম্যাচ শুরু হলে স্কোরকার্ড এখানে দেখা যাবে।' : 'স্কোরকার্ড তৈরি হচ্ছে…');
      if (tab === 'balls') {
        var cur = cache.inn[cache.inn.length - 1], bb = cache.balls.filter(function (b) { return b.innings_id === cur.id && !b.voided; }), ovs = {};
        bb.forEach(function (b) { (ovs[b.over_no] = ovs[b.over_no] || []).push(b); });
        return '<p class="sz-muted">' + esc(SZ.tname(cur.batting_team_id)) + ' — Innings ' + cur.innings_no + '</p><div class="sz-legend"><span><i style="background:#f4f4f1;border:1px solid #ccc"></i>Dot</span><span><i style="background:#2f7fe6"></i>Four</span><span><i style="background:#7b3fe4"></i>Six</span><span><i style="background:var(--r)"></i>Wicket</span><span><i style="background:#fff0d6;border:1px solid var(--o)"></i>Wd/Nb/Bye</span></div>' + (Object.keys(ovs).length ? Object.keys(ovs).sort(function (a, b) { return b - a; }).map(function (o) { var r = ovs[o].reduce(function (a, b) { return a + b.runs_bat + b.extra_runs; }, 0); return '<div class="sz-ov"><b>Over ' + (+o + 1) + '</b><span class="ch">' + ovs[o].map(function (b) { var c = SZ.ck.chip(b); return '<i class="b' + (c === 'W' ? ' w' : (c === '4' ? ' f4' : c === '6' ? ' s6' : /^(Wd|Nb|B\d|LB)/.test(c) ? ' ex' : c === '0' ? ' dot' : '')) + '">' + c + '</i>'; }).join('') + '</span><em>' + r + ' runs</em></div>'; }).join('') : empty('এখনো কোনো বল হয়নি।'));
      }
      var pmm = cache.pl, cs = SZ.isLive(m) ? curSit() : null;
      return cache.inn.map(function (i) {
        var st = SZ.ck.stats(i, cache.balls.filter(function (b) { return b.innings_id === i.id; }), pmm), ex = i.extras || {}, pm = {}; pmm.forEach(function (p) { pm[p.id] = p; });
        var nm = function (id) { return esc((pm[id] || {}).name || '—'); };
        var lineup = cache.lu.filter(function (q) { return q.team_id === i.batting_team_id; }), batted = {}; st.bat.forEach(function (b) { batted[b.id] = 1; });
        var dnb = lineup.filter(function (q) { return !batted[q.player_id]; }).map(function (q) { return nm(q.player_id); });
        return '<div class="sz-inn"><h3>' + esc(SZ.tname(i.batting_team_id)) + (i.is_super_over ? ' (Super Over)' : '') + ' <span>' + i.runs + '/' + i.wickets + ' <small>(' + SZ.overs(i.legal_balls) + ' ov)</small></span></h3>' +
          table(['Batter', 'R', 'B', '4s', '6s', 'SR'], st.bat.map(function (b) { return '<tr><td class="tm">' + nm(b.id) + (i.status === 'live' && cs && cs.striker === b.id && i.id === cs.ci.id ? ' 🏏' : '') + '<small>' + (b.out || (i.status === 'live' ? 'batting' : 'not out')) + '</small></td><td class="n pts">' + b.r + '</td><td class="n">' + b.b + '</td><td class="n">' + b.f + '</td><td class="n">' + b.s + '</td><td class="n">' + (b.b ? (b.r * 100 / b.b).toFixed(1) : '0.0') + '</td></tr>'; })) +
          '<p class="sz-ex"><b>Extras</b> ' + (ex.wd + ex.nb + ex.b + ex.lb) + ' <small>(wd ' + ex.wd + ', nb ' + ex.nb + ', b ' + ex.b + ', lb ' + ex.lb + ')</small>' + (dnb.length ? '<br><b>Did not bat</b> ' + dnb.join(', ') : '') + '</p>' +
          table(['Bowler', 'O', 'M', 'R', 'W', 'Econ'], st.bowl.map(function (b) { return '<tr><td class="tm">' + nm(b.id) + (i.status === 'live' && cs && cs.bowl === b.id && i.id === cs.ci.id ? ' 🔴' : '') + '</td><td class="n">' + SZ.overs(b.lb) + '</td><td class="n">' + b.m + '</td><td class="n">' + b.r + '</td><td class="n pts">' + b.w + '</td><td class="n">' + SZ.rr(b.r, b.lb) + '</td></tr>'; })) +
          (st.fow.length ? '<p class="sz-ex"><b>Fall of wickets</b> ' + st.fow.map(function (f) { return f.runs + '-' + f.n + ' (' + esc(f.who) + ', ' + f.over + ' ov)'; }).join(', ') + '</p>' : '') + '</div>';
      }).join('');
    }
    return load().then(function () {
      SZ.live([{ table: 'matches', filter: 'id=eq.' + id }, { table: 'match_events', filter: 'match_id=eq.' + id }, { table: 'cricket_ball_events', filter: 'match_id=eq.' + id }, { table: 'cricket_innings', filter: 'match_id=eq.' + id }], function () { if (cur()) load(); });
      SZ.tick(function () { return window.__szMatches || {}; });
    });
  });
})();
