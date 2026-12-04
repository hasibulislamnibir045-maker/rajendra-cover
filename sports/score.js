/* ============================================================
   SPORTS ZONE live scorer :: football + cricket panels (mobile-first, big touch targets)
   All writes are RPCs that validate role, scorer lock and duplicate ids on the server.
   ============================================================ */
(function () {
  var SZ = window.SZ, esc = SZ.esc, $ = SZ.$;
  var q = function (p) { return p.then(SZ.ok); };

  SZ.route(/^\/score\/([0-9a-f-]{36})$/, function (mm, app, alive) {
    if (!SZ.user) { SZ.go('#/login'); return; }
    var mid = mm[1], S = { m: null, t: null, ev: [], inn: [], balls: [], lu: [], pl: {}, locked: null, cr: {}, ui: {} }, busy = false;
    var fb, pid = function (id) { return S.pl[id] || { name: '—' }; };
    var nm = function (id) { return pid(id).name; };

    function load() {
      return Promise.all([
        q(SZ.sb.from('matches').select('*').eq('id', mid).single()),
        q(SZ.sb.from('match_events').select('*').eq('match_id', mid).order('seq')),
        q(SZ.sb.from('cricket_innings').select('*').eq('match_id', mid).order('innings_no')),
        q(SZ.sb.from('cricket_ball_events').select('*').eq('match_id', mid).order('seq')),
        q(SZ.sb.from('match_lineups').select('*').eq('match_id', mid))
      ]).then(function (r) {
        S.m = r[0]; S.ev = r[1]; S.inn = r[2]; S.balls = r[3]; S.lu = r[4];
        S.t = SZ.tour(S.m.tournament_id); fb = S.t.sport === 'football';
        return q(SZ.sb.from('sports_players').select('*').in('team_id', [S.m.home_team_id, S.m.away_team_id].filter(Boolean)));
      }).then(function (pl) { S.pl = {}; pl.forEach(function (p) { S.pl[p.id] = p; }); });
    }
    var roster = function (tid) {
      var ids = S.lu.filter(function (z) { return z.team_id === tid; }).sort(function (a, b) { return (b.is_starter - a.is_starter) || ((a.batting_order || 99) - (b.batting_order || 99)) || ((a.slot || 0) - (b.slot || 0)); }).map(function (z) { return z.player_id; });
      if (!ids.length) ids = Object.keys(S.pl).filter(function (k) { return S.pl[k].team_id === tid && S.pl[k].active !== false; });
      return ids.map(function (i) { return S.pl[i]; }).filter(Boolean);
    };
    var rpc = function (n, a) { return SZ.rpc(n, a); };
    /* run a server action once; disable the UI meanwhile; always refetch the truth afterwards */
    function act(fn) {
      if (busy) return; if (!navigator.onLine) return SZ.toast('ইন্টারনেট নেই — স্কোর পাঠানো যাবে না', true);
      busy = true; SZ.$$('button', app).forEach(function (b) { b.disabled = true; });
      return Promise.resolve().then(fn).catch(function (e) { SZ.fail(e); if (/স্কোরার/.test((e && e.message) || '')) S.locked = e.message; }).then(function () { busy = false; return load(); }).then(draw);
    }
    function pickPlayer(title, tid, opt, cb) {
      opt = opt || {}; var list = roster(tid), used = opt.exclude || [];
      var md = SZ.modal('<h3>' + title + '</h3><div class="ad-list">' + list.filter(function (p) { return used.indexOf(p.id) < 0; }).map(function (p) { return '<div><span><b>' + (p.jersey != null ? '#' + p.jersey + ' ' : '') + esc(p.name) + '</b> <small class="sz-muted">' + (p.position || p.cricket_role || '') + '</small></span><button class="sz-btn sm pri" data-p="' + p.id + '">বাছুন</button></div>'; }).join('') +
        (opt.skip ? '<div><span class="sz-muted">' + opt.skip + '</span><button class="sz-btn sm" data-p="">এড়িয়ে যান</button></div>' : '') + '</div><button class="sz-btn" id="pp-x" style="margin-top:10px">বাতিল</button>');
      $('#pp-x').onclick = function () { md.remove(); };
      SZ.$$('[data-p]', md).forEach(function (b) { b.onclick = function () { md.remove(); cb(b.getAttribute('data-p') || null); }; });
    }

    /* ---------------- header ---------------- */
    function bar() {
      var m = S.m, h = SZ.team(m.home_team_id), a = SZ.team(m.away_team_id), sc;
      if (fb) sc = m.home_score + ' - ' + m.away_score; else {
        var gi = function (tid) { var i = S.inn.filter(function (x) { return x.batting_team_id === tid && !x.is_super_over; })[0]; return i ? i.runs + '/' + i.wickets : '—'; };
        sc = gi(m.home_team_id) + ' · ' + gi(m.away_team_id);
      }
      return '<a class="sz-back" href="#/admin">‹ Dashboard</a><div class="sc-bar"><div class="sc-t"><span>' + esc(h.name) + '</span><span class="sc-s" style="font-size:' + (fb ? 28 : 18) + 'px">' + sc + '</span><span>' + esc(a.name) + '</span></div><div class="sc-m">' +
        (fb && m.status === 'live' ? '<b data-clock="' + m.id + '">' + SZ.clockTxt(m) + '</b> · ' : '') + SZ.period(m) + ' · <a href="#/m/' + m.id + '" style="color:var(--o)">পাবলিক পেজ</a></div></div>' +
        (S.locked ? '<div class="sc-lock">🔒 ' + esc(S.locked) + ' <button class="sz-btn sm" id="relock">আবার চেষ্টা</button></div>' : '') +
        (!navigator.onLine ? '<div class="sc-lock" style="background:#fdeaea;border-color:var(--r)">⚠ ইন্টারনেট নেই। নেট ফিরলে স্বয়ংক্রিয়ভাবে সিঙ্ক হবে; ততক্ষণ স্কোর দেওয়া যাবে না।</div>' : '');
    }

    /* ======================= FOOTBALL ======================= */
    var ICON = { goal: '⚽ Goal', pen_goal: '⚽ Penalty', own_goal: '🥅 Own goal', yellow: '🟨 Yellow', red: '🟥 Red', sub: '🔁 Sub', shot: 'Shot', sot: 'On target', corner: 'Corner', foul: 'Foul', pso_goal: 'PSO ✓', pso_miss: 'PSO ✗' };
    function fbPanel() {
      var m = S.m, st = m.status, side = S.ui.side || m.home_team_id, h = '', A = function (a, lbl, cls) { return '<button class="sc-b ' + (cls || '') + '" data-a="' + a + '">' + lbl + '</button>'; };
      var ctl = '';
      if (st === 'scheduled') ctl = A('start', 'Kick-off ▶', 'g');
      else if (st === 'live') ctl = (m.period === 1 ? A('halftime', 'Half-time', 'o') : m.period === 2 ? A('extra_time', 'Extra time', 'bl') + A('penalties', 'Penalties', 'pu') : m.period === 3 ? A('et_second', 'ET 2nd half', 'o') : A('penalties', 'Penalties', 'pu')) + A('pause', 'Pause', 'n') + A('finish', 'Full time ■', 'r');
      else if (st === 'ht') ctl = A('second_half', '2nd half ▶', 'g');
      else if (st === 'paused') ctl = A('resume', 'Resume ▶', 'g') + A('finish', 'Full time ■', 'r');
      else if (st === 'pens') ctl = A('finish', 'Finish match ■', 'r');
      else if (st === 'finished') ctl = '<button class="sc-b o" id="pdfb">📄 PDF রিপোর্ট</button>' + (SZ.roles.main || (SZ.roles.tournaments || []).indexOf(m.tournament_id) >= 0 ? A('reopen', 'Reopen', 'n') : '');
      h += '<div class="sc-h">ম্যাচ কন্ট্রোল</div><div class="sc-grid' + (ctl.split('sc-b').length > 4 ? '' : '') + '">' + ctl + '</div>';
      if (['live', 'paused', 'ht', 'pens'].indexOf(st) >= 0) {
        h += '<div class="sc-h">দল</div><div class="sc-grid" style="grid-template-columns:1fr 1fr">' + [m.home_team_id, m.away_team_id].map(function (t) { return '<button class="sc-b ' + (side === t ? 'n' : '') + '" data-side="' + t + '">' + esc(SZ.tname(t, 1)) + '</button>'; }).join('') + '</div>';
        if (st === 'pens') {
          var s = m.state || {};
          h += '<div class="sc-h">পেনাল্টি শুটআউট — ' + (s.pen_home || 0) + ' : ' + (s.pen_away || 0) + '</div><div class="sc-grid" style="grid-template-columns:1fr 1fr"><button class="sc-b g" data-ev="pso_goal">Scored ✓</button><button class="sc-b r" data-ev="pso_miss">Missed ✗</button></div>';
        } else {
          h += '<div class="sc-h">ইভেন্ট (' + esc(SZ.tname(side)) + ')</div><div class="sc-grid">' + ['goal', 'pen_goal', 'own_goal', 'yellow', 'red', 'sub'].map(function (k) { return '<button class="sc-b ' + (k === 'goal' ? 'g' : k === 'red' ? 'r' : k === 'yellow' ? 'y' : '') + '" data-ev="' + k + '">' + ICON[k] + '</button>'; }).join('') + '</div>' +
            '<div class="sc-h">পরিসংখ্যান (ঐচ্ছিক — যা ট্র্যাক করবেন শুধু সেটাই দেখানো হবে)</div><div class="sc-grid c4">' + ['shot', 'sot', 'corner', 'foul'].map(function (k) { return '<button class="sc-b" data-ev="' + k + '" style="min-height:52px;font-size:13px">' + ICON[k] + '</button>'; }).join('') + '</div>';
        }
      }
      var evs = S.ev.filter(function (e) { return e.type !== 'period'; }).slice().reverse();
      h += '<div class="sc-h">অ্যাকশন হিস্ট্রি</div><div class="sc-hist">' + (evs.map(function (e) { return '<div><span class="' + (e.voided ? 'v' : '') + '" style="flex:1"><b>' + (e.minute || 0) + '′</b> ' + (ICON[e.type] || e.type) + ' — ' + esc(SZ.tname(e.team_id, 1)) + (e.player_id ? ' · ' + esc(nm(e.player_id)) : '') + (e.type === 'sub' && e.player2_id ? ' → ' + esc(nm(e.player2_id)) : '') + '</span><button class="sz-btn sm' + (e.voided ? '' : ' red') + '" data-void="' + e.id + '" data-to="' + (e.voided ? 0 : 1) + '">' + (e.voided ? 'ফেরত' : 'Undo') + '</button></div>'; }).join('') || '<div class="sz-muted">কিছু নেই</div>') + '</div>';
      return h;
    }
    function fbWire() {
      var m = S.m;
      SZ.$$('[data-side]', app).forEach(function (b) { b.onclick = function () { S.ui.side = b.getAttribute('data-side'); draw(); }; });
      SZ.$$('[data-a]', app).forEach(function (b) {
        b.onclick = function () {
          var a = b.getAttribute('data-a');
          if (a === 'finish') {
            if (m.home_score === m.away_score && ['group', 'league'].indexOf(m.stage) < 0 && !(m.state && (m.state.pen_home || m.state.pen_away))) return SZ.toast('নক-আউটে ড্র চলবে না — অতিরিক্ত সময় বা পেনাল্টি শুটআউট করুন', true);
            return pickPlayer('Man of the Match', m.home_score >= m.away_score ? m.home_team_id : m.away_team_id, { skip: 'কেউ নয়' }, function (p) { act(function () { return rpc('sz_match_action', { p_match: mid, p_action: 'finish', p_arg: { motm: p || '' } }); }); });
          }
          if (['abandon', 'reopen'].indexOf(a) >= 0 && !confirm('নিশ্চিত?')) return;
          act(function () { return rpc('sz_match_action', { p_match: mid, p_action: a, p_arg: {} }); });
        };
      });
      var pb = $('#pdfb'); if (pb) pb.onclick = function () { pb.disabled = true; SZ.reportPDF(mid, { upload: true, download: true }).then(function () { SZ.toast('PDF তৈরি হয়েছে'); }).catch(SZ.fail).then(function () { pb.disabled = false; }); };
      SZ.$$('[data-ev]', app).forEach(function (b) {
        b.onclick = function () {
          var k = b.getAttribute('data-ev'), tid = S.ui.side || m.home_team_id, id = SZ.uuid();
          var send = function (p1, p2, pay) { act(function () { return rpc('sz_football_event', { p_id: id, p_match: mid, p_type: k, p_team: tid, p_player: p1 || null, p_player2: p2 || null, p_payload: pay || {} }); }); };
          if (['shot', 'sot', 'corner', 'foul', 'pso_goal', 'pso_miss'].indexOf(k) >= 0) {
            if (k.indexOf('pso') === 0) return pickPlayer('পেনাল্টি টেকার (' + esc(SZ.tname(tid, 1)) + ')', tid, { skip: 'অজানা' }, function (p) { send(p); });
            return send();
          }
          if (k === 'sub') return pickPlayer('বেরিয়ে যাচ্ছে', tid, {}, function (off) { pickPlayer('নামছে', tid, { exclude: [off] }, function (on) { send(off, on); }); });
          if (k === 'own_goal') return pickPlayer('Own goal — কে করেছে? (' + esc(SZ.tname(tid, 1)) + ' এর খেলোয়াড়)', tid, { skip: 'অজানা' }, function (p) { /* own goal credited to the opponent by the server */ send(p); });
          pickPlayer((k === 'goal' || k === 'pen_goal' ? 'গোলদাতা' : 'খেলোয়াড়') + ' (' + esc(SZ.tname(tid, 1)) + ')', tid, { skip: 'অজানা' }, function (p1) {
            if (k === 'goal') return pickPlayer('অ্যাসিস্ট (ঐচ্ছিক)', tid, { skip: 'অ্যাসিস্ট নেই', exclude: p1 ? [p1] : [] }, function (p2) { send(p1, p2); });
            send(p1);
          });
        };
      });
      SZ.$$('[data-void]', app).forEach(function (b) { b.onclick = function () { act(function () { return rpc('sz_void_event', { p_event: b.getAttribute('data-void'), p_void: b.getAttribute('data-to') === '1' }); }); }; });
    }

    /* ======================= CRICKET ======================= */
    var lastBalls = function (inn) { return S.balls.filter(function (b) { return b.innings_id === inn.id && !b.voided; }); };
    var ballRuns = function (b) { return b.runs_bat + b.extra_runs; };
    var chip = function (b) {
      var t = b.wicket_type ? 'W' : b.extra_type ? ({ wd: 'Wd', nb: 'Nb', b: 'B', lb: 'LB' })[b.extra_type] + (ballRuns(b) > 1 ? (b.extra_type === 'wd' || b.extra_type === 'nb' ? ballRuns(b) : b.extra_runs) : '') : String(b.runs_bat);
      var c = b.wicket_type ? 'bw' : b.extra_type ? 'ex' : b.runs_bat === 4 ? 'b4' : b.runs_bat === 6 ? 'b6' : '';
      return '<span class="ch ' + c + '">' + t + '</span>';
    };
    /* who faces next, derived from the last ball (so a reload / second scorer resumes correctly) */
    function nextCrease(inn) {
      var bl = lastBalls(inn), c = S.cr[inn.id] || (S.cr[inn.id] = {});
      if (!bl.length) return c;
      var b = bl[bl.length - 1], s = b.striker_id, n = b.non_striker_id, swap = 0;
      var odd = function (x) { return x % 2 === 1; };
      if (b.extra_type === 'wd') swap = odd(b.extra_runs - 1) ? 1 : 0; else if (b.extra_type === 'nb') swap = odd(b.runs_bat) ? 1 : 0; else if (b.extra_type) swap = odd(b.extra_runs) ? 1 : 0; else swap = odd(b.runs_bat) ? 1 : 0;
      if (swap) { var x = s; s = n; n = x; }
      var overEnd = b.is_legal && (inn.legal_balls % 6 === 0);
      if (overEnd) { var y = s; s = n; n = y; }
      if (b.wicket_type && b.wicket_type !== 'retired') { if (b.out_player_id === s) s = null; else if (b.out_player_id === n) n = null; }
      c.striker = s; c.non = n; c.bowler = overEnd ? null : b.bowler_id; c.afterOver = overEnd; return c;
    }
    function ckPanel() {
      var m = S.m, h = '', st = m.state || {}, live = S.inn.filter(function (i) { return i.status === 'live'; })[0], last = S.inn[S.inn.length - 1];
      var mx = m.status === 'finished' || m.status === 'no_result';
      if (mx) return '<div class="sz-card" style="margin-top:12px"><b>' + esc(SZ.resultText(m, S.t)) + '</b></div><div class="sc-grid"><button class="sc-b o" id="pdfb">📄 PDF রিপোর্ট</button>' + (SZ.roles.main || (SZ.roles.tournaments || []).indexOf(m.tournament_id) >= 0 ? '<button class="sc-b n" data-ca="reopen">Reopen</button>' : '') + '</div>' + ballHist(last);
      if (!S.inn.length) {
        if (!st.toss_winner) return '<div class="sc-h">টস</div><div class="sz-f"><label>টস জিতেছে</label><select class="sz-in" id="tw"><option value="' + m.home_team_id + '">' + esc(SZ.tname(m.home_team_id)) + '</option><option value="' + m.away_team_id + '">' + esc(SZ.tname(m.away_team_id)) + '</option></select></div><div class="sc-grid" style="grid-template-columns:1fr 1fr"><button class="sc-b g" data-toss="bat">ব্যাট করবে</button><button class="sc-b bl" data-toss="bowl">বোলিং করবে</button></div>';
        var bat = st.toss_decision === 'bat' ? st.toss_winner : (st.toss_winner === m.home_team_id ? m.away_team_id : m.home_team_id);
        return '<div class="sz-card" style="margin-top:12px">টস: <b>' + esc(SZ.tname(st.toss_winner)) + '</b> — ' + (st.toss_decision === 'bat' ? 'ব্যাটিং' : 'বোলিং') + ' নিয়েছে।</div><div class="sc-grid"><button class="sc-b g" data-start="' + bat + '">১ম ইনিংস শুরু<small>' + esc(SZ.tname(bat, 1)) + ' ব্যাট</small></button></div>';
      }
      if (!live) {
        var tiedAll = last && S.inn.length >= 2 && S.inn.filter(function (i) { return !i.is_super_over; }).length >= 2;
        var done1 = S.inn.length === 1 || (st.super_over && S.inn.filter(function (i) { return i.is_super_over; }).length === 1);
        if (done1) { var nb = last.bowling_team_id; return '<div class="sz-card" style="margin-top:12px">' + (last.is_super_over ? 'সুপার ওভার ' : '১ম ') + 'ইনিংস শেষ: <b>' + last.runs + '/' + last.wickets + '</b> (' + SZ.overs(last.legal_balls) + ') — টার্গেট <b>' + (last.runs + 1) + '</b></div><div class="sc-grid"><button class="sc-b g" data-start="' + nb + '" data-so="' + (last.is_super_over ? 1 : 0) + '">পরের ইনিংস শুরু<small>' + esc(SZ.tname(nb, 1)) + ' ব্যাট</small></button></div>' + ballHist(last); }
        var a = S.inn.filter(function (i) { return i.is_super_over === last.is_super_over; })[0], tie = a && a.runs === last.runs;
        return '<div class="sz-card" style="margin-top:12px">উভয় ইনিংস শেষ।' + (tie ? ' <b>টাই!</b>' : '') + '</div><div class="sc-grid">' + (tie && ['group', 'league'].indexOf(m.stage) < 0 ? '<button class="sc-b pu" data-start="' + m.home_team_id + '" data-so="1">সুপার ওভার<small>' + esc(SZ.tname(m.home_team_id, 1)) + ' আগে ব্যাট</small></button>' : '') + '<button class="sc-b r" id="cfin">ম্যাচ শেষ ■</button><button class="sc-b n" id="cnr">No result</button></div>' + ballHist(last);
      }
      var c = nextCrease(live), bl = lastBalls(live), ui = S.ui;
      var curOv = c.afterOver ? [] : bl.filter(function (b) { return b.over_no === Math.floor(live.legal_balls / 6); });
      var batT = live.batting_team_id, bowT = live.bowling_team_id, dis = {}; bl.forEach(function (b) { if (b.wicket_type && b.wicket_type !== 'retired' && b.out_player_id) dis[b.out_player_id] = 1; });
      var man = ui.manual = ui.manual || {};
      var cc = { striker: man.s || (bl.length ? c.striker : null) || null, non: man.n || (bl.length ? c.non : null) || null, bowler: man.b || (bl.length ? c.bowler : null) || null };
      var need = live.target ? live.target - live.runs : null, left = live.max_overs * 6 - live.legal_balls;
      h += '<div class="sz-card" style="margin-top:12px"><div class="sz-row sp"><b>' + esc(SZ.tname(batT)) + ' — ' + live.runs + '/' + live.wickets + ' (' + SZ.overs(live.legal_balls) + '/' + live.max_overs + ')</b><span class="sz-muted">RR ' + SZ.rr(live.runs, live.legal_balls) + '</span></div>' +
        (need != null ? '<div class="sz-muted">টার্গেট ' + live.target + ' · দরকার ' + Math.max(0, need) + ' (' + left + ' বলে) · RRR ' + (left > 0 ? (Math.max(0, need) * 6 / left).toFixed(2) : '—') + '</div>' : '') + '</div>';
      var selBox = function (id, label, tid, cur, excl) { return '<div class="sz-f"><label>' + label + '</label><select class="sz-in" data-sel="' + id + '"><option value="">— বাছুন —</option>' + roster(tid).filter(function (p) { return excl.indexOf(p.id) < 0 || p.id === cur; }).map(function (p) { return '<option value="' + p.id + '"' + (p.id === cur ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select></div>'; };
      var dl = Object.keys(dis);
      h += '<div class="sz-fg" style="margin-top:10px">' + selBox('s', '🏏 স্ট্রাইকার', batT, cc.striker, dl.concat([cc.non])) + selBox('n', 'নন-স্ট্রাইকার', batT, cc.non, dl.concat([cc.striker])) + selBox('b', '🎯 বোলার' + (c.afterOver ? ' (নতুন ওভার)' : ''), bowT, cc.bowler, []) + '</div>';
      S.cc = cc;
      var ready = cc.striker && cc.non && cc.bowler;
      h += '<div class="sc-h">এই ওভার</div><div class="sc-ball">' + (curOv.map(chip).join('') || '<span class="sz-muted">—</span>') + '</div>';
      h += '<div class="sc-grid c4">' + [0, 1, 2, 3, 4, 6].map(function (r) { return '<button class="sc-b ' + (r === 4 ? 'bl' : r === 6 ? 'pu' : '') + '" data-run="' + r + '"' + (ready ? '' : ' disabled') + '>' + r + '</button>'; }).join('') + '<button class="sc-b" data-run="5"' + (ready ? '' : ' disabled') + '>5</button><button class="sc-b r" id="wk"' + (ready ? '' : ' disabled') + '>Wicket</button></div>';
      h += '<div class="sc-grid c4">' + [['wd', 'Wide'], ['nb', 'No ball'], ['b', 'Bye'], ['lb', 'Leg bye']].map(function (x) { return '<button class="sc-b o" data-ex="' + x[0] + '"' + (ready ? '' : ' disabled') + '>' + x[1] + '</button>'; }).join('') + '</div>';
      h += '<div class="sc-grid" style="grid-template-columns:1fr 1fr"><button class="sc-b n" id="undo">↶ Undo শেষ বল</button><button class="sc-b" id="endinn">ইনিংস শেষ করুন</button></div>' + ballHist(live);
      return h;
    }
    function ballHist(inn) {
      if (!inn) return '';
      var bl = S.balls.filter(function (b) { return b.innings_id === inn.id; }).slice().reverse().slice(0, 14);
      return '<div class="sc-h">শেষ বলগুলো</div><div class="sc-hist">' + (bl.map(function (b) { return '<div class="' + (b.voided ? 'v' : '') + '"><b>' + b.over_no + '.' + b.ball_no + '</b> ' + chip(b) + ' <span style="flex:1">' + esc(nm(b.bowler_id)) + ' → ' + esc(nm(b.striker_id)) + (b.wicket_type ? ' · ' + b.wicket_type : '') + '</span></div>'; }).join('') || '<div class="sz-muted">কোনো বল নেই</div>') + '</div>';
    }
    function ckWire() {
      var m = S.m, live = S.inn.filter(function (i) { return i.status === 'live'; })[0];
      var tw = $('#tw'); SZ.$$('[data-toss]', app).forEach(function (b) { b.onclick = function () { act(function () { return rpc('sz_cricket_toss', { p_match: mid, p_winner: tw.value, p_decision: b.getAttribute('data-toss') }); }); }; });
      SZ.$$('[data-start]', app).forEach(function (b) { b.onclick = function () { S.ui.manual = {}; act(function () { return rpc('sz_cricket_start_innings', { p_match: mid, p_batting: b.getAttribute('data-start'), p_super: b.getAttribute('data-so') === '1' }); }); }; });
      SZ.$$('[data-ca]', app).forEach(function (b) { b.onclick = function () { if (confirm('ম্যাচ আবার খুলবেন?')) act(function () { return SZ.sb.from('matches').update({ status: 'innings_break', winner_team_id: null, finished_at: null, result: {} }).eq('id', mid).then(SZ.ok); }); }; });
      var pb = $('#pdfb'); if (pb) pb.onclick = function () { pb.disabled = true; SZ.reportPDF(mid, { upload: true, download: true }).then(function () { SZ.toast('PDF তৈরি হয়েছে'); }).catch(SZ.fail).then(function () { pb.disabled = false; }); };
      var fin = $('#cfin'); if (fin) fin.onclick = function () { var win = (S.inn[S.inn.length - 1] || {}).batting_team_id; pickPlayer('Man of the Match', win || m.home_team_id, { skip: 'কেউ নয়' }, function (p) { act(function () { return rpc('sz_cricket_finish', { p_match: mid, p_motm: p, p_no_result: false }); }); }); };
      var nr = $('#cnr'); if (nr) nr.onclick = function () { if (confirm('No result ঘোষণা করবেন?')) act(function () { return rpc('sz_cricket_finish', { p_match: mid, p_motm: null, p_no_result: true }); }); };
      if (!live) return;
      SZ.$$('[data-sel]', app).forEach(function (s) { s.onchange = function () { var man = S.ui.manual = S.ui.manual || {}, k = s.getAttribute('data-sel'); man[k] = s.value || null; draw(); }; });
      var cc = S.cc, base = function (o) { return Object.assign({ p_id: SZ.uuid(), p_innings: live.id, p_striker: cc.striker, p_non_striker: cc.non, p_bowler: cc.bowler, p_runs_bat: 0, p_extra_type: null, p_extra_runs: 0, p_wicket_type: null, p_out_player: null, p_fielder: null }, o); };
      var send = function (o) { S.ui.manual = {}; act(function () { return rpc('sz_cricket_ball', o); }); };
      SZ.$$('[data-run]', app).forEach(function (b) { b.onclick = function () { send(base({ p_runs_bat: +b.getAttribute('data-run') })); }; });
      SZ.$$('[data-ex]', app).forEach(function (b) {
        b.onclick = function () {
          var k = b.getAttribute('data-ex'), lbl = { wd: 'Wide', nb: 'No ball', b: 'Bye', lb: 'Leg bye' }[k], id = SZ.uuid();
          var opts = k === 'wd' ? [0, 1, 2, 3, 4] : k === 'nb' ? [0, 1, 2, 3, 4, 6] : [1, 2, 3, 4];
          var md = SZ.modal('<h3>' + lbl + '</h3><p class="sz-muted">' + (k === 'wd' ? 'ওয়াইডের পর অতিরিক্ত রান (দৌড়/বাউন্ডারি):' : k === 'nb' ? 'নো-বলে ব্যাট থেকে রান:' : 'কত রান?') + '</p><div class="sc-grid c4">' + opts.map(function (r) { return '<button class="sc-b" data-r="' + r + '">' + r + '</button>'; }).join('') + '</div><button class="sz-btn" id="ex-x">বাতিল</button>');
          $('#ex-x').onclick = function () { md.remove(); };
          SZ.$$('[data-r]', md).forEach(function (x) { x.onclick = function () { var r = +x.getAttribute('data-r'); md.remove(); send(base({ p_id: id, p_extra_type: k, p_extra_runs: k === 'wd' ? 1 + r : k === 'nb' ? 1 : r, p_runs_bat: k === 'nb' ? r : 0 })); }; });
        };
      });
      $('#wk').onclick = function () {
        var id = SZ.uuid(), types = [['bowled', 'Bowled'], ['caught', 'Caught'], ['lbw', 'LBW'], ['run_out', 'Run out'], ['stumped', 'Stumped'], ['hit_wicket', 'Hit wicket'], ['retired', 'Retired'], ['other', 'Other']];
        var md = SZ.modal('<h3>Wicket</h3><div class="sc-grid">' + types.map(function (t) { return '<button class="sc-b r" data-w="' + t[0] + '" style="font-size:14px">' + t[1] + '</button>'; }).join('') + '</div><button class="sz-btn" id="w-x">বাতিল</button>');
        $('#w-x').onclick = function () { md.remove(); };
        SZ.$$('[data-w]', md).forEach(function (x) {
          x.onclick = function () {
            var w = x.getAttribute('data-w'); md.remove();
            var fin = function (out, fld, runs) { send(base({ p_id: id, p_wicket_type: w, p_out_player: out, p_fielder: fld || null, p_runs_bat: runs || 0 })); };
            var askField = function (out, runs) { if (['caught', 'run_out', 'stumped'].indexOf(w) < 0) return fin(out, null, runs); pickPlayer('ফিল্ডার (ঐচ্ছিক)', live.bowling_team_id, { skip: 'এড়িয়ে যান' }, function (f) { fin(out, f, runs); }); };
            if (w === 'run_out' || w === 'retired') {
              var md2 = SZ.modal('<h3>কে আউট?</h3><div class="sc-grid" style="grid-template-columns:1fr 1fr"><button class="sc-b" data-o="' + cc.striker + '">' + esc(nm(cc.striker)) + '<small>স্ট্রাইকার</small></button><button class="sc-b" data-o="' + cc.non + '">' + esc(nm(cc.non)) + '<small>নন-স্ট্রাইকার</small></button></div>' + (w === 'run_out' ? '<p class="sz-muted">আউটের আগে দৌড়ে নেওয়া রান:</p><div class="sc-grid c4">' + [0, 1, 2, 3].map(function (r) { return '<button class="sc-b' + (r === 0 ? ' n' : '') + '" data-rr="' + r + '">' + r + '</button>'; }).join('') + '</div>' : ''));
              var runs = 0; SZ.$$('[data-rr]', md2).forEach(function (r) { r.onclick = function () { runs = +r.getAttribute('data-rr'); SZ.$$('[data-rr]', md2).forEach(function (z) { z.classList.toggle('n', z === r); }); }; });
              SZ.$$('[data-o]', md2).forEach(function (o) { o.onclick = function () { md2.remove(); askField(o.getAttribute('data-o'), runs); }; }); return;
            }
            askField(cc.striker, 0);
          };
        });
      };
      $('#undo').onclick = function () { if (confirm('শেষ বলটি বাতিল করবেন?')) { S.ui.manual = {}; act(function () { return rpc('sz_cricket_undo', { p_innings: live.id }); }); } };
      $('#endinn').onclick = function () { if (confirm('ইনিংস এখনই শেষ করবেন?')) act(function () { return rpc('sz_cricket_end_innings', { p_innings: live.id }); }); };
    }

    /* ---------------- render ---------------- */
    function draw() {
      if (!alive() || !S.m) return;
      var m = S.m; app.innerHTML = bar() + (fb ? fbPanel() : ckPanel());
      var rl = $('#relock'); if (rl) rl.onclick = function () { S.locked = null; claim().then(function () { return load(); }).then(draw); };
      if (fb) fbWire(); else ckWire();
    }
    function claim() { return SZ.rpc('sz_claim_scoring', { p_match: mid }).then(function () { S.locked = null; }, function (e) { S.locked = (e && e.message) || 'লক'; }); }
    return load().then(function () {
      var can = SZ.roles.main || (SZ.roles.tournaments || []).indexOf(S.m.tournament_id) >= 0 || (SZ.roles.scorer || []).indexOf(mid) >= 0;
      if (!can) { app.innerHTML = '<div class="sz-empty">এই ম্যাচ স্কোর করার অনুমতি আপনার নেই।</div>'; return; }
      return claim().then(function () { draw();
        var hb = setInterval(function () { if (!busy && !document.hidden) claim().then(function () { if (S.locked) draw(); }); }, 30000); SZ.cleanups.push(function () { clearInterval(hb); });
        SZ.tick(function () { var o = {}; o[mid] = S.m; return o; });
        SZ.live([{ table: 'matches', filter: 'id=eq.' + mid }, { table: 'match_events', filter: 'match_id=eq.' + mid }, { table: 'cricket_ball_events', filter: 'match_id=eq.' + mid }, { table: 'cricket_innings', filter: 'match_id=eq.' + mid }], function () { if (!busy && !document.querySelector('.ad-modal')) load().then(draw); });
        var on = function () { draw(); }; window.addEventListener('online', on); window.addEventListener('offline', on); SZ.cleanups.push(function () { window.removeEventListener('online', on); window.removeEventListener('offline', on); });
      });
    });
  });
})();
