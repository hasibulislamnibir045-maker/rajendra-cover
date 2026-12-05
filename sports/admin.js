/* ============================================================
   SPORTS ZONE admin :: role dashboards, tournaments, teams, fixtures, brackets,
   staff assignment, line-up editor, finalize + smart cleanup.
   Every write goes through Supabase RLS / RPCs — buttons are hidden by role,
   but the database is what really enforces permissions.
   ============================================================ */
(function () {
  var SZ = window.SZ, esc = SZ.esc, $ = SZ.$;
  var isMain = function () { return !!(SZ.roles && SZ.roles.main); };
  var canT = function (tid) { return isMain() || ((SZ.roles && SZ.roles.tournaments) || []).indexOf(tid) >= 0; };
  var q = function (p) { return p.then(SZ.ok); };
  var T = function (n) { return SZ.sb.from(n); };
  var FM = { '4-3-3': 1, '4-4-2': 1, '4-2-3-1': 1, '3-5-2': 1, '3-4-3': 1, '5-3-2': 1 };
  var okFm = function (f) { var r = String(f || '').split('-').map(Number); return r.length >= 2 && r.length <= 6 && r.every(function (n) { return n > 0; }) && r.reduce(function (a, b) { return a + b; }, 0) === 10; };
  var fmOf = function (f) { return okFm(f) ? f : '4-4-2'; };

  /* ---------- shared helpers ---------- */
  SZ.modal = function (html, onMount) {
    var d = document.createElement('div'); d.className = 'ad-modal'; d.innerHTML = '<div>' + html + '</div>';
    d.onclick = function (e) { if (e.target === d) d.remove(); };
    document.body.appendChild(d); if (onMount) onMount(d); return d;
  };
  SZ.resizeImg = function (file, max) {
    return new Promise(function (res, rej) {
      var fr = new FileReader(); fr.onerror = rej;
      fr.onload = function () {
        var im = new Image(); im.onerror = rej;
        im.onload = function () {
          var s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
          c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
          c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
          c.toBlob(function (b) { b ? res(b) : rej(new Error('image')); }, 'image/webp', .85);
        }; im.src = fr.result;
      }; fr.readAsDataURL(file);
    });
  };
  SZ.upload = function (file, folder, max) {
    return SZ.resizeImg(file, max || 700).then(function (blob) {
      var path = folder + '/' + SZ.uuid() + '.webp';
      return SZ.sb.storage.from('sports').upload(path, blob, { contentType: 'image/webp', upsert: false }).then(function (r) {
        if (r.error) throw r.error; return SZ.sb.storage.from('sports').getPublicUrl(path).data.publicUrl;
      });
    });
  };
  var field = function (id, label, val, type, extra) { return '<div class="sz-f"><label for="' + id + '">' + label + '</label><input class="sz-in" id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val == null ? '' : val) + '" ' + (extra || '') + '></div>'; };
  var sel = function (id, label, opts, val) { return '<div class="sz-f"><label for="' + id + '">' + label + '</label><select class="sz-in" id="' + id + '">' + opts.map(function (o) { var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(v) === String(val) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select></div>'; };
  var gv = function (id) { var e = $('#' + id); return e ? e.value.trim() : ''; };
  var num = function (v, d) { var n = parseInt(v, 10); return isNaN(n) ? d : n; };
  var ask = function (msg) { return window.confirm(msg); };
  var busy = function (b, fn) { if (b) b.disabled = true; return Promise.resolve().then(fn).catch(SZ.fail).then(function () { if (b) b.disabled = false; }); };
  var gate = function (app) {
    if (!SZ.user) { SZ.go('#/login'); return false; }
    if (!SZ.hasRole()) { app.innerHTML = '<div class="sz-empty">এই অ্যাকাউন্টে কোনো Sports Zone রোল নেই।<br><small>প্রধান অ্যাডমিনকে আপনার ইমেইল দিন যেন তিনি রোল যোগ করেন।</small></div>'; return false; }
    return true;
  };
  SZ.userByEmail = function (email) { return SZ.rpc('sz_find_user', { p_email: email }); };

  /* ======================= DASHBOARD ======================= */
  var mtab = 'tours';
  SZ.route(/^\/admin$/, function (m, app, alive) {
    if (!gate(app)) return;
    var r = SZ.roles, rl = [];
    if (r.site_admin) rl.push('Main Website Admin'); if (r.main) rl.push('Main Sports Admin'); if ((r.tournaments || []).length) rl.push('Tournament Admin'); if ((r.setup || []).length) rl.push('Match Setup Admin'); if ((r.scorer || []).length) rl.push('Live Scorer');
    var head = '<div class="sz-pt"><h1>Dashboard</h1><p>' + esc(SZ.name()) + ' · <span class="sz-roles" style="display:inline-flex">' + rl.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</span></p></div>';
    var draw = function () {
      return SZ.loadBase().then(function () {
        var ids = (r.setup || []).concat(r.scorer || []);
        return ids.length ? SZ.fetchMatches(function (x) { return x.in('id', ids).order('scheduled_at'); }) : [];
      }).then(function (asg) {
        if (!alive()) return;
        var h = head, myT = SZ.tours.filter(function (t) { return canT(t.id); });
        if (isMain()) {
          h += '<div class="ad-tabs">' + [['tours', 'Tournaments'], ['friendly', 'Friendly Matches'], ['teams', 'Teams & Players'], ['news', 'Announcements'], ['settings', 'Site Settings'], ['staff', 'Staff'], ['log', 'Activity Log']].map(function (x) { return '<button data-tab="' + x[0] + '" class="' + (mtab === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div><div id="mt"></div>';
        } else if (myT.length) {
          h += '<div class="ad-card"><h3>আপনার টুর্নামেন্ট</h3><div class="ad-list">' + myT.map(function (t) { return '<div><span><b>' + esc(t.name) + '</b><br><small class="sz-muted">' + t.sport + ' · ' + t.status + '</small></span><a class="sz-btn sm dark" href="#/admin/t/' + t.id + '">Manage</a></div>'; }).join('') + '</div></div>';
        }
        if (asg.length) {
          h += '<div class="ad-card" style="margin-top:12px"><h3>আমার ম্যাচ</h3><div class="ad-list">' + asg.map(function (x) {
            return '<div><span><b>' + esc(SZ.tname(x.home_team_id, 1)) + ' vs ' + esc(SZ.tname(x.away_team_id, 1)) + '</b><br><small class="sz-muted">' + SZ.fmtDT(x.scheduled_at) + ' · ' + x.status + '</small></span><span class="sz-row">' +
              ((r.setup || []).indexOf(x.id) >= 0 ? '<a class="sz-btn sm" href="#/setup/' + x.id + '">Line-up</a>' : '') + ((r.scorer || []).indexOf(x.id) >= 0 ? '<a class="sz-btn sm pri" href="#/score/' + x.id + '">Score</a>' : '') + '</span></div>';
          }).join('') + '</div></div>';
        }
        app.innerHTML = h;
        SZ.$$('[data-tab]', app).forEach(function (b) { b.onclick = function () { mtab = b.getAttribute('data-tab'); draw(); }; });
        if (isMain()) mainTab($('#mt'), alive);
      });
    };
    return draw();
  });

  function mainTab(box, alive) {
    if (mtab === 'tours') return tabTours(box);
    if (mtab === 'teams') return tabTeams(box);
    if (mtab === 'friendly') return tabFriendly(box);
    if (mtab === 'news') return tabNews(box);
    if (mtab === 'settings') return tabSettings(box);
    if (mtab === 'staff') return tabStaff(box);
    return tabLog(box);
  }


  /* ----- friendly matches (no tournament needed) ----- */
  function tabFriendly(box) {
    var fids = SZ.tours.filter(SZ.isFriendlyT).map(function (t) { return t.id; });
    (fids.length ? q(T('matches').select('*').in('tournament_id', fids).order('scheduled_at', { ascending: false }).limit(60)) : Promise.resolve([])).then(function (ms) {
      var row = function (x) { var sp = SZ.sportOf(x);
        return '<div><span><b>' + (sp === 'cricket' ? '🏏 ' : '⚽ ') + esc(SZ.tname(x.home_team_id, 1)) + ' vs ' + esc(SZ.tname(x.away_team_id, 1)) + '</b><br><small class="sz-muted">' + SZ.fmtDT(x.scheduled_at) + (x.venue ? ' · ' + esc(x.venue) : '') + ' · ' + x.status + '</small></span><span class="sz-row">' +
          '<a class="sz-btn sm" href="#/setup/' + x.id + '">Line-up</a><a class="sz-btn sm pri" href="#/score/' + x.id + '">' + (x.status === 'scheduled' ? 'Start / Score' : 'Score') + '</a><a class="sz-btn sm dark" href="#/m/' + x.id + '">View</a>' + (x.status === 'scheduled' ? '<button class="sz-btn sm" data-del="' + x.id + '">Delete</button>' : '') + '</span></div>'; };
      box.innerHTML = '<div class="ad-card"><div class="sz-row sp"><h3>Friendly Matches</h3><button class="sz-btn pri sm" id="nf">+ Create Match</button></div><p class="sz-note">টুর্নামেন্ট ছাড়াই দুটি টিম নিয়ে ম্যাচ। Live / Upcoming / Results-এ “FRIENDLY” লেবেলসহ দেখাবে।</p><div class="ad-list">' + (ms.map(row).join('') || '<div class="sz-muted">কোনো ফ্রেন্ডলি ম্যাচ নেই।</div>') + '</div></div>';
      SZ.$$('[data-del]', box).forEach(function (b) { b.onclick = function () { if (!confirm('ম্যাচটি মুছবেন?')) return; q(T('matches').delete().eq('id', b.getAttribute('data-del'))).then(function () { SZ.log('delete_friendly', b.getAttribute('data-del')); tabFriendly(box); }).catch(SZ.fail); }; });
      $('#nf').onclick = function () {
        q(T('sports_teams').select('id,name').order('name')).then(function (teams) {
          if (teams.length < 2) return SZ.toast('আগে অন্তত দুটি টিম যোগ করুন (Teams & Players)', true);
          var opts = teams.map(function (t) { return [t.id, t.name]; });
          var md = SZ.modal('<h3>Create Friendly Match</h3><div class="sz-fg">' + sel('f-sp', 'খেলা', [['football', '⚽ Football'], ['cricket', '🏏 Cricket']], 'football') + sel('f-a', 'Team A', opts, teams[0].id) + sel('f-b', 'Team B', opts, teams[1].id) +
            field('f-dt', 'তারিখ ও সময়', SZ.toLocalInput(new Date(Date.now() + 3600e3)), 'datetime-local') + field('f-v', 'ভেন্যু', '') + field('f-d', 'হাফ/ওভার (ফুটবল: প্রতি হাফ মিনিট, ক্রিকেট: ওভার)', '45', 'number') + '</div><div class="sz-row"><button class="sz-btn pri" id="f-ok">Save</button><button class="sz-btn" id="f-x">বাতিল</button></div>');
          var spEl = $('#f-sp'); spEl.onchange = function () { $('#f-d').value = spEl.value === 'cricket' ? '10' : '45'; };
          $('#f-x').onclick = function () { md.remove(); };
          $('#f-ok').onclick = function () {
            var b = this, a = gv('f-a'), c = gv('f-b'), sp = gv('f-sp'), d = parseInt(gv('f-d'), 10);
            if (a === c) return SZ.toast('দুটি আলাদা টিম বাছুন', true); if (!d || d < 1) return SZ.toast('সময়/ওভার সঠিক দিন', true);
            busy(b, function () {
              return SZ.rpc('sz_friendly_container', { p_sport: sp }).then(function (tid) {
                return q(T('matches').insert({ tournament_id: tid, stage: 'group', home_team_id: a, away_team_id: c, scheduled_at: gv('f-dt') ? new Date(gv('f-dt')).toISOString() : null, venue: gv('f-v') || null, state: sp === 'cricket' ? { overs: d } : { half_min: d } }).select().single());
              }).then(function (m) { SZ.log('create_friendly', m.id); md.remove(); return SZ.loadBase().then(function () { SZ.toast('ম্যাচ তৈরি হয়েছে — এবার Line-up দিন'); tabFriendly(box); }); });
            });
          };
        }).catch(SZ.fail);
      };
    }).catch(SZ.fail);
  }

  /* ----- announcements ----- */
  function tabNews(box) {
    q(T('sports_notifications').select('*').eq('kind', 'announcement').order('created_at', { ascending: false }).limit(30)).then(function (list) {
      box.innerHTML = '<div class="ad-card"><h3>Sports News / Announcements</h3><p class="sz-note">এখানে লেখা Sports Zone হোমে “Sports News”-এ দেখাবে।</p><div class="sz-fg">' + field('a-t', 'শিরোনাম', '') + '<div class="sz-f"><label>বিস্তারিত (ঐচ্ছিক)</label><textarea class="sz-in" id="a-b" rows="3"></textarea></div></div><button class="sz-btn pri" id="a-ok">প্রকাশ করুন</button></div>' +
        '<div class="ad-card" style="margin-top:12px"><div class="ad-list">' + (list.map(function (x) { return '<div><span><b>' + esc(x.title) + '</b><br><small class="sz-muted">' + SZ.fmtDT(x.created_at) + '</small></span><button class="sz-btn sm" data-an="' + x.id + '">মুছুন</button></div>'; }).join('') || '<div class="sz-muted">কোনো ঘোষণা নেই।</div>') + '</div></div>';
      $('#a-ok').onclick = function () { var t = gv('a-t'); if (t.length < 2) return SZ.toast('শিরোনাম লিখুন', true); busy(this, function () { return q(T('sports_notifications').insert({ kind: 'announcement', title: t, body: ($('#a-b').value || '').trim() || null })).then(function () { SZ.log('announce', t); tabNews(box); }); }); };
      SZ.$$('[data-an]', box).forEach(function (b) { b.onclick = function () { q(T('sports_notifications').delete().eq('id', b.getAttribute('data-an'))).then(function () { tabNews(box); }).catch(SZ.fail); }; });
    }).catch(SZ.fail);
  }

  /* ----- tournaments list + create ----- */
  function tabTours(box) {
    var list = SZ.realTours().map(function (t) { return '<div><span><b>' + esc(t.name) + '</b><br><small class="sz-muted">' + (t.sport === 'football' ? '⚽' : '🏏') + ' ' + t.format.replace('_', ' + ') + ' · ' + t.status + '</small></span><a class="sz-btn sm dark" href="#/admin/t/' + t.id + '">Manage</a></div>'; }).join('');
    box.innerHTML = '<div class="ad-card"><div class="sz-row sp"><h3>Tournaments</h3><button class="sz-btn pri sm" id="nt">+ নতুন টুর্নামেন্ট</button></div><div class="ad-list">' + (list || '<div class="sz-muted">কোনো টুর্নামেন্ট নেই।</div>') + '</div></div>';
    $('#nt').onclick = function () {
      var md = SZ.modal('<h3>নতুন টুর্নামেন্ট</h3><div class="sz-fg">' + field('n-name', 'নাম', '', 'text', 'placeholder="Inter-Department Football 2026"') + sel('n-sport', 'খেলা', [['football', '⚽ Football'], ['cricket', '🏏 Cricket']], 'football') +
        sel('n-fmt', 'ফরম্যাট', [['group_knockout', 'Group + Knockout'], ['knockout', 'Direct Knockout'], ['league', 'League']], 'group_knockout') + field('n-venue', 'ভেন্যু', '') + field('n-sd', 'শুরু', '', 'date') + field('n-ed', 'শেষ', '', 'date') + '</div><div class="sz-row"><button class="sz-btn pri" id="n-ok">তৈরি করুন</button><button class="sz-btn" id="n-x">বাতিল</button></div>');
      $('#n-x').onclick = function () { md.remove(); };
      $('#n-ok').onclick = function () {
        var b = this, name = gv('n-name'), sport = gv('n-sport'), slug = SZ.slug(name);
        if (name.length < 3 || slug.length < 3) return SZ.toast('নাম লিখুন (ইংরেজিতে অন্তত ৩ অক্ষর)', true);
        busy(b, function () {
          var cfg = sport === 'football' ? { half_min: 45, et_min: 15, win_pts: 3, draw_pts: 1, qualify_per_group: 2, tiebreak: ['gd', 'gf', 'won'] } : { overs: 20, max_wickets: 10, win_pts: 2, tie_pts: 1, nr_pts: 1, qualify_per_group: 2, tiebreak: ['won', 'nrr'] };
          var exists = SZ.tourBySlug(slug); if (exists) slug += '-' + Math.random().toString(36).slice(2, 5);
          return q(T('tournaments').insert({ name: name, slug: slug, sport: sport, format: gv('n-fmt'), venue: gv('n-venue') || null, start_date: gv('n-sd') || null, end_date: gv('n-ed') || null, config: cfg, status: 'draft' }).select().single()).then(function (t) {
            SZ.log('create_tournament', t.id); md.remove(); SZ.go('#/admin/t/' + t.id);
          });
        });
      };
    };
  }

  /* ----- teams & players ----- */
  var curTeam = null;
  function tabTeams(box) {
    Promise.all([q(T('sports_teams').select('*').order('name')), q(T('sports_players').select('*').order('jersey'))]).then(function (r) {
      var teams = r[0], pls = r[1]; if (!curTeam || !teams.some(function (t) { return t.id === curTeam; })) curTeam = teams[0] && teams[0].id;
      var ct = teams.filter(function (t) { return t.id === curTeam; })[0], my = pls.filter(function (p) { return p.team_id === curTeam; });
      box.innerHTML = '<div class="ad-card"><div class="sz-row sp"><h3>Teams (' + teams.length + ')</h3><button class="sz-btn pri sm" id="nteam">+ নতুন টিম</button></div>' +
        '<div class="ad-pills">' + teams.map(function (t) { return '<button class="ad-pill ' + (t.id === curTeam ? 'on' : '') + '" data-tm="' + t.id + '">' + esc(t.name) + '</button>'; }).join('') + '</div></div>' +
        (ct ? '<div class="ad-card" style="margin-top:12px"><div class="sz-row sp"><div class="sz-row">' + SZ.logo(ct.id, 'lg') + '<div><h3 style="margin:0">' + esc(ct.name) + '</h3><small class="sz-muted">' + esc(ct.dept || '') + '</small></div></div><div class="sz-row"><button class="sz-btn sm" id="eteam">Edit</button><button class="sz-btn sm red" id="dteam">Delete</button></div></div>' +
          '<h3 style="margin-top:14px">Players (' + my.length + ')</h3><div class="ad-list">' + my.map(function (p) { return '<div><span><b>' + (p.jersey != null ? '#' + p.jersey + ' ' : '') + esc(p.name) + '</b> <small class="sz-muted">' + (p.position || '') + ' ' + (p.cricket_role || '') + '</small></span><span class="sz-row"><button class="sz-btn sm" data-ep="' + p.id + '">Edit</button><button class="sz-btn sm red" data-dp="' + p.id + '">✕</button></span></div>'; }).join('') + '</div>' +
          '<div class="sz-row" style="margin-top:10px"><button class="sz-btn pri" id="np">+ প্লেয়ার</button><button class="sz-btn" id="bp">একসাথে অনেক প্লেয়ার</button></div></div>' : '<div class="sz-empty" style="margin-top:12px">প্রথমে একটি টিম যোগ করুন।</div>');
      var teamForm = function (t) {
        var md = SZ.modal('<h3>' + (t ? 'টিম এডিট' : 'নতুন টিম') + '</h3><div class="sz-fg">' + field('t-n', 'টিমের নাম', t && t.name) + field('t-s', 'সংক্ষিপ্ত নাম (≤৮)', t && t.short_name, 'text', 'maxlength="8"') + field('t-d', 'বিভাগ', t && t.dept) + field('t-c', 'টিম রঙ', (t && t.color) || '#063B3B', 'color') + '</div>' +
          '<div class="sz-f"><label>লোগো (ঐচ্ছিক)</label><input type="file" id="t-l" accept="image/*"></div><div class="sz-row"><button class="sz-btn pri" id="t-ok">সেভ</button><button class="sz-btn" id="t-x">বাতিল</button></div>');
        $('#t-x').onclick = function () { md.remove(); };
        $('#t-ok').onclick = function () {
          var b = this; if (gv('t-n').length < 2) return SZ.toast('নাম দিন', true);
          busy(b, function () {
            var f = $('#t-l').files[0], row = { name: gv('t-n'), short_name: gv('t-s') || null, dept: gv('t-d') || null, color: gv('t-c') };
            return (f ? SZ.upload(f, 'teams', 400) : Promise.resolve(null)).then(function (u) {
              if (u) row.logo_url = u;
              return q(t ? T('sports_teams').update(row).eq('id', t.id).select().single() : T('sports_teams').insert(row).select().single());
            }).then(function (x) { curTeam = x.id; md.remove(); tabTeams(box); });
          });
        };
      };
      var pForm = function (p) {
        var md = SZ.modal('<h3>' + (p ? 'প্লেয়ার এডিট' : 'নতুন প্লেয়ার') + '</h3><div class="sz-fg">' + field('p-n', 'নাম', p && p.name) + field('p-j', 'জার্সি নম্বর', p && p.jersey, 'number', 'min="0" max="999"') + sel('p-p', 'ফুটবল পজিশন', [['', '—'], 'GK', 'DF', 'MF', 'FW'], p && p.position) + sel('p-r', 'ক্রিকেট রোল', [['', '—'], ['BAT', 'Batter'], ['BOWL', 'Bowler'], ['AR', 'All-rounder'], ['WK', 'Wicket-keeper']], p && p.cricket_role) + '</div>' +
          '<div class="sz-f"><label>ছবি (ঐচ্ছিক)</label><input type="file" id="p-f" accept="image/*"></div><div class="sz-row"><button class="sz-btn pri" id="p-ok">সেভ</button><button class="sz-btn" id="p-x">বাতিল</button></div>');
        $('#p-x').onclick = function () { md.remove(); };
        $('#p-ok').onclick = function () {
          var b = this; if (gv('p-n').length < 2) return SZ.toast('নাম দিন', true);
          busy(b, function () {
            var f = $('#p-f').files[0], row = { team_id: curTeam, name: gv('p-n'), jersey: gv('p-j') === '' ? null : num(gv('p-j'), null), position: gv('p-p') || null, cricket_role: gv('p-r') || null };
            return (f ? SZ.upload(f, 'players', 300) : Promise.resolve(null)).then(function (u) {
              if (u) row.photo_url = u; return q(p ? T('sports_players').update(row).eq('id', p.id) : T('sports_players').insert(row));
            }).then(function () { md.remove(); tabTeams(box); });
          });
        };
      };
      $('#nteam').onclick = function () { teamForm(); };
      SZ.$$('[data-tm]', box).forEach(function (b) { b.onclick = function () { curTeam = b.getAttribute('data-tm'); tabTeams(box); }; });
      if (!ct) return;
      $('#eteam').onclick = function () { teamForm(ct); };
      $('#dteam').onclick = function () { if (ask('"' + ct.name + '" টিম ও এর সব প্লেয়ার মুছবেন? এটি আর ফেরানো যাবে না।')) q(T('sports_teams').delete().eq('id', ct.id)).then(function () { curTeam = null; tabTeams(box); }).catch(SZ.fail); };
      $('#np').onclick = function () { pForm(); };
      $('#bp').onclick = function () {
        var md = SZ.modal('<h3>একসাথে প্লেয়ার যোগ</h3><p class="sz-muted">প্রতি লাইনে একজন: <code>নাম, জার্সি, পজিশন/রোল</code><br>যেমন: <code>Rakib Hasan, 10, FW</code> বা <code>Sakib, 7, AR</code></p><textarea class="sz-in" id="bp-t" rows="9"></textarea><div class="sz-row" style="margin-top:10px"><button class="sz-btn pri" id="bp-ok">যোগ করুন</button><button class="sz-btn" id="bp-x">বাতিল</button></div>');
        $('#bp-x').onclick = function () { md.remove(); };
        $('#bp-ok').onclick = function () {
          var rows = gv('bp-t').split('\n').map(function (l) { return l.split(',').map(function (x) { return x.trim(); }); }).filter(function (c) { return c[0] && c[0].length >= 2; }).map(function (c) {
            var o = { team_id: curTeam, name: c[0], jersey: c[1] ? num(c[1], null) : null }, pr = (c[2] || '').toUpperCase();
            if (['GK', 'DF', 'MF', 'FW'].indexOf(pr) >= 0) o.position = pr; if (['BAT', 'BOWL', 'AR', 'WK'].indexOf(pr) >= 0) o.cricket_role = pr; return o;
          });
          if (!rows.length) return SZ.toast('কিছু লিখুন', true);
          busy(this, function () { return q(T('sports_players').insert(rows)).then(function () { md.remove(); SZ.toast(rows.length + ' জন যোগ হয়েছে'); tabTeams(box); }); });
        };
      };
      SZ.$$('[data-ep]', box).forEach(function (b) { b.onclick = function () { pForm(my.filter(function (p) { return p.id === b.getAttribute('data-ep'); })[0]); }; });
      SZ.$$('[data-dp]', box).forEach(function (b) { b.onclick = function () { if (ask('প্লেয়ারটি মুছবেন?')) q(T('sports_players').delete().eq('id', b.getAttribute('data-dp'))).then(function () { tabTeams(box); }).catch(SZ.fail); }; });
    }).catch(SZ.fail);
  }

  /* ----- site settings (homepage live card etc.) ----- */
  function tabSettings(box) {
    var S = SZ.settings, on = function (k) { return S[k] !== false; };
    Promise.all([SZ.fetchMatches(function (x) { return x.in('status', ['live', 'paused', 'ht', 'pens', 'innings_break', 'scheduled']).order('scheduled_at').limit(60); })]).then(function (r) {
      var ms = r[0], tg = [['enabled', 'Sports Zone চালু (বন্ধ করলে পাবলিক পেজ অফ)'], ['home_section', 'মূল ওয়েবসাইটের হোমপেজে Sports সেকশন'], ['show_live', 'লাইভ ম্যাচ দেখানো'], ['show_upcoming', 'আসন্ন ম্যাচ দেখানো'], ['floating_btn', 'ফ্লোটিং “Live” বাটন (মূল সাইটে)']];
      box.innerHTML = '<div class="ad-card"><h3>হোমপেজ ও লাইভ কন্ট্রোল</h3>' + tg.map(function (x) { return '<label class="ad-tg"><span>' + x[1] + '</span><input type="checkbox" data-k="' + x[0] + '" ' + (on(x[0]) ? 'checked' : '') + '></label>'; }).join('') +
        sel('fm', 'ফিচার্ড ম্যাচ', [['', 'স্বয়ংক্রিয় (প্রথম লাইভ ম্যাচ)']].concat(ms.map(function (m) { return [m.id, (SZ.tour(m.tournament_id) || {}).name + ': ' + SZ.tname(m.home_team_id, 1) + ' vs ' + SZ.tname(m.away_team_id, 1) + ' (' + m.status + ')']; })), S.featured_match || '') +
        '<button class="sz-btn pri" id="ss">সেভ</button><p class="sz-note">ম্যাচ শেষ হলে লাইভ কার্ড নিজে থেকেই ফাইনাল রেজাল্টে বদলে যায়।</p></div>';
      $('#ss').onclick = function () {
        var rows = SZ.$$('[data-k]', box).map(function (c) { return { key: c.getAttribute('data-k'), value: c.checked }; }); rows.push({ key: 'featured_match', value: gv('fm') || null });
        busy(this, function () { return q(T('sports_settings').upsert(rows)).then(function () { SZ.log('settings', null, {}); return SZ.loadBase(); }).then(function () { SZ.toast('সেভ হয়েছে'); }); });
      };
    }).catch(SZ.fail);
  }

  /* ----- staff ----- */
  function tabStaff(box) {
    var site = !!SZ.roles.site_admin;
    q(T('sports_admins').select('*')).then(function (rows) {
      return SZ.rpc('sz_user_names', { p_ids: rows.map(function (x) { return x.user_id; }) }).then(function (nm) { return [rows, nm || {}]; });
    }).then(function (r) {
      box.innerHTML = '<div class="ad-card"><h3>Main Sports Admins</h3><div class="ad-list">' + (r[0].map(function (x) { var n = r[1][x.user_id] || {}; return '<div><span><b>' + esc(n.name || x.user_id) + '</b><br><small class="sz-muted">' + esc(n.email || '') + '</small></span>' + (site ? '<button class="sz-btn sm red" data-rm="' + x.user_id + '">Remove</button>' : '') + '</div>'; }).join('') || '<div class="sz-muted">কেউ নেই</div>') + '</div>' +
        (site ? '<div class="sz-row" style="margin-top:10px"><input class="sz-in" id="sa-e" type="email" placeholder="ইউজারের ইমেইল" style="flex:1"><button class="sz-btn pri" id="sa-add">Admin বানান</button></div><p class="sz-note">ইউজারকে আগে Student Hub-এ অ্যাকাউন্ট খুলতে হবে।</p>' : '<p class="sz-note">শুধু Main Website Admin নতুন Main Sports Admin যোগ করতে পারেন।</p>') + '</div>';
      if (!site) return;
      $('#sa-add').onclick = function () { var b = this; busy(b, function () { return SZ.userByEmail(gv('sa-e')).then(function (u) { if (!u) throw new Error('এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি'); return q(T('sports_admins').upsert({ user_id: u.id, role: 'main' })).then(function () { SZ.log('add_main', u.id); tabStaff(box); }); }); }); };
      SZ.$$('[data-rm]', box).forEach(function (b) { b.onclick = function () { if (ask('রোল সরাবেন?')) q(T('sports_admins').delete().eq('user_id', b.getAttribute('data-rm'))).then(function () { tabStaff(box); }).catch(SZ.fail); }; });
    }).catch(SZ.fail);
  }
  function tabLog(box) {
    q(T('admin_activity_logs').select('*').order('created_at', { ascending: false }).limit(60)).then(function (rows) {
      return SZ.rpc('sz_user_names', { p_ids: rows.map(function (x) { return x.user_id; }).filter(Boolean) }).then(function (nm) { return [rows, nm || {}]; });
    }).then(function (r) {
      box.innerHTML = '<div class="ad-card"><h3>Activity Log</h3><div class="ad-list">' + (r[0].map(function (x) { var n = r[1][x.user_id] || {}; return '<div><span><b>' + esc(x.action) + '</b> <small class="sz-muted">' + esc(n.name || '') + '</small></span><small class="sz-muted">' + SZ.fmtDT(x.created_at) + '</small></div>'; }).join('') || '<div class="sz-muted">কিছু নেই</div>') + '</div></div>';
    }).catch(SZ.fail);
  }

  /* ======================= TOURNAMENT MANAGER ======================= */
  var ttab = 'info';
  SZ.route(/^\/admin\/t\/([0-9a-f-]{36})$/, function (m, app, alive) {
    if (!gate(app)) return; var tid = m[1];
    if (!canT(tid)) { app.innerHTML = '<div class="sz-empty">এই টুর্নামেন্ট ম্যানেজ করার অনুমতি নেই।</div>'; return; }
    var draw = function () {
      return SZ.loadBase().then(function () {
        var t = SZ.tour(tid); if (!t) throw new Error('টুর্নামেন্ট পাওয়া যায়নি');
        return Promise.all([q(T('tournament_teams').select('*').eq('tournament_id', tid)), q(T('tournament_groups').select('*').eq('tournament_id', tid).order('ord')), SZ.fetchMatches(function (x) { return x.eq('tournament_id', tid).order('round_no').order('slot_no').order('scheduled_at'); }),
          q(T('tournament_standings').select('*').eq('tournament_id', tid))]).then(function (r) { return { t: t, tt: r[0], gr: r[1], ms: r[2], st: r[3] }; });
      }).then(function (D) {
        if (!alive()) return; var t = D.t;
        app.innerHTML = '<a class="sz-back" href="#/admin">‹ Dashboard</a><div class="sz-pt"><h1>' + esc(t.name) + '</h1><p>' + (t.sport === 'football' ? '⚽ Football' : '🏏 Cricket') + ' · ' + t.status + ' · <a class="sz-lk" href="#/t/' + esc(t.slug) + '">পাবলিক পেজ</a></p></div>' +
          '<div class="ad-tabs">' + [['info', 'Info'], ['teams', 'Teams & Groups'], ['fix', 'Fixtures'], ['staff', 'Staff'], ['fin', 'Finish & Cleanup']].map(function (x) { return '<button data-tab="' + x[0] + '" class="' + (ttab === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div><div id="tb"></div>';
        SZ.$$('[data-tab]', app).forEach(function (b) { b.onclick = function () { ttab = b.getAttribute('data-tab'); draw(); }; });
        var box = $('#tb'), re = function () { return draw(); };
        if (ttab === 'info') tInfo(box, D, re); else if (ttab === 'teams') tTeams(box, D, re); else if (ttab === 'fix') tFix(box, D, re); else if (ttab === 'staff') tStaff(box, D, re); else tFin(box, D, re);
      });
    };
    return draw();
  });

  function tInfo(box, D, re) {
    var t = D.t, c = t.config || {}, fb = t.sport === 'football';
    box.innerHTML = '<div class="ad-card"><h3>টুর্নামেন্ট তথ্য</h3><div class="sz-fg">' + field('i-n', 'নাম', t.name) + sel('i-s', 'স্ট্যাটাস', ['draft', 'registration', 'live', 'finished', 'archived'], t.status) + field('i-v', 'ভেন্যু', t.venue) + field('i-sd', 'শুরু', t.start_date, 'date') + field('i-ed', 'শেষ', t.end_date, 'date') +
      sel('i-reg', 'রেজিস্ট্রেশন', [['false', 'বন্ধ'], ['true', 'চালু']], String(!!t.reg_open)) + '</div>' + '<div class="sz-f"><label>বিবরণ</label><textarea class="sz-in" id="i-d">' + esc(t.description || '') + '</textarea></div><div class="sz-f"><label>নিয়মাবলী</label><textarea class="sz-in" id="i-r">' + esc(t.rules || '') + '</textarea></div>' +
      '<div class="sz-fg"><div class="sz-f"><label>ব্যানার</label><input type="file" id="i-b" accept="image/*"></div><div class="sz-f"><label>লোগো</label><input type="file" id="i-l" accept="image/*"></div></div>' +
      '<h3 style="margin-top:8px">পয়েন্ট ও নিয়ম</h3><div class="sz-fg">' + (fb ? field('c-half', 'প্রতি हाফ (মিনিট)', c.half_min == null ? 45 : c.half_min, 'number') + field('c-et', 'এক্সট্রা টাইম/হাফ (মিনিট)', c.et_min == null ? 15 : c.et_min, 'number') + field('c-w', 'জয়ের পয়েন্ট', c.win_pts == null ? 3 : c.win_pts, 'number') + field('c-d', 'ড্র-এর পয়েন্ট', c.draw_pts == null ? 1 : c.draw_pts, 'number') :
        field('c-ov', 'ওভার সংখ্যা', c.overs || 20, 'number') + field('c-wk', 'সর্বোচ্চ উইকেট', c.max_wickets || 10, 'number') + field('c-w', 'জয়ের পয়েন্ট', c.win_pts == null ? 2 : c.win_pts, 'number') + field('c-t', 'টাই-এর পয়েন্ট', c.tie_pts == null ? 1 : c.tie_pts, 'number') + field('c-nr', 'নো-রেজাল্ট পয়েন্ট', c.nr_pts == null ? 1 : c.nr_pts, 'number')) +
      field('c-q', 'প্রতি গ্রুপ থেকে কোয়ালিফাই', c.qualify_per_group || 2, 'number') + field('c-tb', 'টাই-ব্রেকার ক্রম (কমা দিয়ে: ' + (fb ? 'gd,gf,won' : 'won,nrr') + ')', (c.tiebreak || (fb ? ['gd', 'gf', 'won'] : ['won', 'nrr'])).join(',')) + '</div>' +
      '<p class="sz-note">টাই-ব্রেকারে ব্যবহার করা যায়: gd, gf, won, nrr, lost, drawn। পয়েন্ট সবসময় প্রথম। নিয়ম বদলালে টেবিল নতুন করে হিসাব হবে।</p><button class="sz-btn pri" id="i-ok">সেভ করুন</button></div>';
    $('#i-ok').onclick = function () {
      busy(this, function () {
        var cfg = Object.assign({}, c), n = function (id, d) { return num(gv(id), d); };
        if (fb) { cfg.half_min = n('c-half', 45); cfg.et_min = n('c-et', 15); cfg.win_pts = n('c-w', 3); cfg.draw_pts = n('c-d', 1); } else { cfg.overs = n('c-ov', 20); cfg.max_wickets = n('c-wk', 10); cfg.win_pts = n('c-w', 2); cfg.tie_pts = n('c-t', 1); cfg.nr_pts = n('c-nr', 1); }
        cfg.qualify_per_group = n('c-q', 2); cfg.tiebreak = gv('c-tb').split(',').map(function (x) { return x.trim(); }).filter(function (x) { return ['gd', 'gf', 'won', 'nrr', 'lost', 'drawn'].indexOf(x) >= 0; });
        var row = { name: gv('i-n'), status: gv('i-s'), venue: gv('i-v') || null, start_date: gv('i-sd') || null, end_date: gv('i-ed') || null, reg_open: gv('i-reg') === 'true', description: gv('i-d') || null, rules: gv('i-r') || null, config: cfg };
        var fb1 = $('#i-b').files[0], fl = $('#i-l').files[0];
        return Promise.all([fb1 ? SZ.upload(fb1, 'tournaments', 1400) : null, fl ? SZ.upload(fl, 'tournaments', 400) : null]).then(function (u) {
          if (u[0]) row.banner_url = u[0]; if (u[1]) row.logo_url = u[1];
          return q(T('tournaments').update(row).eq('id', t.id));
        }).then(function () { return SZ.rpc('sz_recompute_standings', { p_tid: t.id }); }).then(function () { SZ.log('edit_tournament', t.id); SZ.toast('সেভ হয়েছে'); re(); });
      });
    };
  }

  function tTeams(box, D, re) {
    var t = D.t, inT = {}; D.tt.forEach(function (x) { inT[x.team_id] = x; });
    q(T('sports_teams').select('*').order('name')).then(function (all) {
      var grpOpt = function (cur) { return '<option value="">—</option>' + D.gr.map(function (g) { return '<option value="' + g.id + '"' + (g.id === cur ? ' selected' : '') + '>' + esc(g.name) + '</option>'; }).join(''); };
      box.innerHTML = '<div class="ad-card"><h3>টিম নির্বাচন (' + D.tt.length + ')</h3><div class="ad-pick">' + all.map(function (x) { return '<label class="' + (inT[x.id] ? 'on' : '') + '"><input type="checkbox" data-pt="' + x.id + '" ' + (inT[x.id] ? 'checked' : '') + '> ' + esc(x.name) + '</label>'; }).join('') + '</div>' +
        '<button class="sz-btn pri" id="pt-ok" style="margin-top:10px">টিম আপডেট</button><p class="sz-note">টিম না থাকলে Dashboard → Teams & Players থেকে যোগ করুন।</p></div>' +
        (t.format === 'group_knockout' ? '<div class="ad-card" style="margin-top:12px"><h3>গ্রুপ</h3><div class="sz-row">' + field('g-n', 'গ্রুপ সংখ্যা', D.gr.length || 2, 'number', 'min="1" max="16" style="width:90px"') + '<button class="sz-btn" id="g-mk">গ্রুপ তৈরি + স্বয়ংক্রিয় ভাগ</button></div>' +
          '<div class="ad-list">' + D.tt.map(function (x) { return '<div><span>' + SZ.logo(x.team_id, 'xs') + ' <b>' + esc(SZ.tname(x.team_id)) + '</b></span><select class="sz-in" style="width:130px" data-gt="' + x.team_id + '">' + grpOpt(x.group_id) + '</select></div>'; }).join('') + '</div></div>' : '');
      $('#pt-ok').onclick = function () {
        var want = SZ.$$('[data-pt]', box).filter(function (c) { return c.checked; }).map(function (c) { return c.getAttribute('data-pt'); });
        var add = want.filter(function (x) { return !inT[x]; }).map(function (x) { return { tournament_id: t.id, team_id: x }; }), del = D.tt.map(function (x) { return x.team_id; }).filter(function (x) { return want.indexOf(x) < 0; });
        if (del.length && D.ms.length && !ask('টিম বাদ দিলে ফিক্সচারে সমস্যা হতে পারে। চালিয়ে যাবেন?')) return;
        busy(this, function () { return (add.length ? q(T('tournament_teams').insert(add)) : Promise.resolve()).then(function () { return del.length ? q(T('tournament_teams').delete().eq('tournament_id', t.id).in('team_id', del)) : null; }).then(function () { return SZ.rpc('sz_recompute_standings', { p_tid: t.id }); }).then(function () { SZ.toast('আপডেট হয়েছে'); re(); }); });
      };
      var mk = $('#g-mk'); if (mk) mk.onclick = function () {
        var n = Math.max(1, Math.min(16, num(gv('g-n'), 2))); if (!D.tt.length) return SZ.toast('আগে টিম বাছুন', true);
        if (D.ms.some(function (x) { return x.stage === 'group'; }) && !ask('গ্রুপ ফিক্সচার আছে — গ্রুপ বদলালে আগের গ্রুপ ফিক্সচার মুছে ফেলতে হবে। চালিয়ে যাবেন?')) return;
        busy(mk, function () {
          var names = 'ABCDEFGHIJKLMNOP'; var teams = D.tt.map(function (x) { return x.team_id; }).sort(function () { return Math.random() - .5; });
          return q(T('matches').delete().eq('tournament_id', t.id).eq('stage', 'group')).then(function () { return q(T('tournament_groups').delete().eq('tournament_id', t.id)); }).then(function () {
            var gs = []; for (var i = 0; i < n; i++) gs.push({ tournament_id: t.id, name: 'Group ' + names[i], ord: i }); return q(T('tournament_groups').insert(gs).select());
          }).then(function (gs) {
            gs.sort(function (a, b) { return a.ord - b.ord; });
            return Promise.all(teams.map(function (tm, i) { return q(T('tournament_teams').update({ group_id: gs[i % n].id }).eq('tournament_id', t.id).eq('team_id', tm)); }));
          }).then(function () { return SZ.rpc('sz_recompute_standings', { p_tid: t.id }); }).then(function () { SZ.toast('গ্রুপ তৈরি হয়েছে'); re(); });
        });
      };
      SZ.$$('[data-gt]', box).forEach(function (s) { s.onchange = function () { q(T('tournament_teams').update({ group_id: s.value || null }).eq('tournament_id', t.id).eq('team_id', s.getAttribute('data-gt'))).then(function () { return SZ.rpc('sz_recompute_standings', { p_tid: t.id }); }).then(function () { SZ.toast('সেভ'); }).catch(SZ.fail); }; });
    }).catch(SZ.fail);
  }

  /* round robin (circle method) */
  function robin(ids) {
    var a = ids.slice(), out = []; if (a.length % 2) a.push(null); var n = a.length;
    for (var r = 0; r < n - 1; r++) { for (var i = 0; i < n / 2; i++) { var x = a[i], y = a[n - 1 - i]; if (x && y) out.push({ r: r + 1, h: r % 2 ? y : x, a: r % 2 ? x : y }); } a.splice(1, 0, a.pop()); }
    return out;
  }
  /* standard seeded bracket order: for size 8 => [1,8,4,5,2,7,3,6] */
  function seedOrder(size) { var o = [1, 2]; while (o.length < size) { var n = o.length * 2, nx = []; o.forEach(function (s) { nx.push(s, n + 1 - s); }); o = nx; } return o; }
  var STG = { 2: 'final', 4: 'sf', 8: 'qf', 16: 'r16', 32: 'r32' };
  function buildBracket(tid, seeds) {
    var N = seeds.length, size = 2; while (size < N) size *= 2; if (size > 32) throw new Error('সর্বোচ্চ ৩২ টিম');
    var rounds = Math.log2(size), ord = seedOrder(size), rows = [], byRound = {};
    for (var r = 1; r <= rounds; r++) { var cnt = size / Math.pow(2, r); byRound[r] = []; for (var s = 1; s <= cnt; s++) { var m = { id: SZ.uuid(), tournament_id: tid, stage: STG[size / Math.pow(2, r - 1)], round_no: r, slot_no: s, status: 'scheduled', home_team_id: null, away_team_id: null, next_match_id: null, next_slot: null }; byRound[r].push(m); rows.push(m); } }
    for (var r2 = 1; r2 < rounds; r2++) byRound[r2].forEach(function (m, i) { var nm = byRound[r2 + 1][Math.floor(i / 2)]; m.next_match_id = nm.id; m.next_slot = i % 2 ? 'away' : 'home'; });
    var drop = [];
    byRound[1].forEach(function (m, i) {
      var a = seeds[ord[2 * i] - 1] || null, b = seeds[ord[2 * i + 1] - 1] || null;
      if (a && b) { m.home_team_id = a; m.away_team_id = b; }
      else if (a || b) { /* BYE: the lone team goes straight to the next round */ var nm = byRound[2] && byRound[2].filter(function (x) { return x.id === m.next_match_id; })[0]; var tm = a || b; if (nm) nm[m.next_slot + '_team_id'] = tm; drop.push(m.id); }
      else drop.push(m.id);
    });
    return rows.filter(function (m) { return drop.indexOf(m.id) < 0; }).map(function (m) { if (drop.indexOf(m.next_match_id) >= 0) { /* next is dropped (both byes) – rare, only when N tiny */ } return m; }).map(function (m) { return Object.assign({}, m, { _size: size, _rounds: rounds }); });
  }

  function tFix(box, D, re) {
    var t = D.t, ms = D.ms, grp = {}; D.gr.forEach(function (g) { grp[g.id] = g.name; });
    var hasKO = ms.some(function (m) { return ['r32', 'r16', 'qf', 'sf', 'final'].indexOf(m.stage) >= 0; });
    var tools = '<div class="ad-card"><h3>ফিক্সচার টুলস</h3><div class="sz-row">';
    if (t.format !== 'knockout') tools += '<button class="sz-btn" id="f-rr">' + (t.format === 'league' ? 'লিগ ফিক্সচার তৈরি (রাউন্ড-রবিন)' : 'গ্রুপ ফিক্সচার তৈরি') + '</button>';
    if (t.format !== 'league') tools += '<button class="sz-btn" id="f-ko">' + (t.format === 'knockout' ? 'ব্র্যাকেট তৈরি' : 'কোয়ালিফাইড টিম থেকে নক-আউট ব্র্যাকেট') + '</button>';
    tools += '<button class="sz-btn" id="f-add">+ ম্যাচ যোগ</button></div><p class="sz-note">ব্র্যাকেটে টিম সংখ্যা ২-এর ঘাত না হলে BYE স্বয়ংক্রিয়ভাবে বসে। বিজয়ী পরের রাউন্ডে নিজে থেকে উঠে যায়।</p></div>';
    var byStage = {}; ms.forEach(function (m) { (byStage[m.stage] = byStage[m.stage] || []).push(m); });
    var order = ['group', 'league', 'r32', 'r16', 'qf', 'sf', 'third', 'final'];
    var list = order.filter(function (s) { return byStage[s]; }).map(function (s) {
      return '<div class="ad-card" style="margin-top:12px"><h3>' + SZ.STAGE[s] + ' (' + byStage[s].length + ')</h3><div class="ad-list">' + byStage[s].map(function (m) {
        return '<div><span><b>' + esc(SZ.tname(m.home_team_id, 1)) + ' vs ' + esc(SZ.tname(m.away_team_id, 1)) + '</b> ' + SZ.badge(m) + '<br><small class="sz-muted">' + (m.group_id ? esc(grp[m.group_id] || '') + ' · ' : '') + SZ.fmtDT(m.scheduled_at) + (m.venue ? ' · ' + esc(m.venue) : '') + '</small></span>' +
          '<span class="sz-row"><button class="sz-btn sm" data-em="' + m.id + '">Edit</button><button class="sz-btn sm" data-as="' + m.id + '">Staff</button><a class="sz-btn sm" href="#/setup/' + m.id + '">Line-up</a><a class="sz-btn sm pri" href="#/score/' + m.id + '">Score</a>' + (m.status === 'finished' ? '<button class="sz-btn sm" data-ro="' + m.id + '">Reopen</button>' : '') + '<button class="sz-btn sm red" data-dm="' + m.id + '">✕</button></span></div>';
      }).join('') + '</div></div>';
    }).join('');
    box.innerHTML = tools + (list || '<div class="sz-empty" style="margin-top:12px">এখনো কোনো ম্যাচ নেই।</div>');
    var cfg = t.config || {};
    var rr = $('#f-rr'); if (rr) rr.onclick = function () {
      if (ms.some(function (m) { return ['group', 'league'].indexOf(m.stage) >= 0; }) && !ask('আগের গ্রুপ/লিগ ফিক্সচার থাকলে ডুপ্লিকেট হবে। আগেরগুলো মুছে নতুন করে তৈরি করবেন?')) return;
      busy(rr, function () {
        var groups = t.format === 'league' ? [{ id: null, teams: D.tt.map(function (x) { return x.team_id; }) }] : D.gr.map(function (g) { return { id: g.id, teams: D.tt.filter(function (x) { return x.group_id === g.id; }).map(function (x) { return x.team_id; }) }; });
        if (!groups.length || groups.every(function (g) { return g.teams.length < 2; })) throw new Error('আগে টিম/গ্রুপ ঠিক করুন');
        var rows = []; groups.forEach(function (g) { robin(g.teams).forEach(function (x, i) { rows.push({ tournament_id: t.id, stage: t.format === 'league' ? 'league' : 'group', group_id: g.id, round_no: x.r, slot_no: i + 1, home_team_id: x.h, away_team_id: x.a, venue: t.venue || null, status: 'scheduled' }); }); });
        return q(T('matches').delete().eq('tournament_id', t.id).in('stage', ['group', 'league'])).then(function () { return q(T('matches').insert(rows)); }).then(function () { SZ.log('gen_fixtures', t.id, { n: rows.length }); SZ.toast(rows.length + ' টি ম্যাচ তৈরি হয়েছে'); re(); });
      });
    };
    var ko = $('#f-ko'); if (ko) ko.onclick = function () {
      if (hasKO && !ask('আগের নক-আউট ব্র্যাকেট মুছে নতুন করে তৈরি হবে। চালিয়ে যাবেন?')) return;
      busy(ko, function () {
        var seeds;
        if (t.format === 'knockout') seeds = D.tt.map(function (x) { return x.team_id; }).sort(function (a, b) { var sa = (D.tt.filter(function (x) { return x.team_id === a; })[0] || {}).seed || 99, sb = (D.tt.filter(function (x) { return x.team_id === b; })[0] || {}).seed || 99; return sa - sb || Math.random() - .5; });
        else {
          var gs = ms.filter(function (m) { return m.stage === 'group'; }); if (!gs.length) throw new Error('গ্রুপ ফিক্সচার নেই');
          if (gs.some(function (m) { return ['finished', 'abandoned', 'no_result'].indexOf(m.status) < 0; })) throw new Error('গ্রুপ পর্ব এখনো শেষ হয়নি');
          var qn = cfg.qualify_per_group || 2, qs = D.st.filter(function (s) { return s.group_id && s.rank && s.rank <= qn; });
          var gord = {}; D.gr.forEach(function (g) { gord[g.id] = g.ord; });
          qs.sort(function (a, b) { return a.rank - b.rank || (gord[a.group_id] - gord[b.group_id]); }); seeds = qs.map(function (s) { return s.team_id; });
          if (seeds.length < 2) throw new Error('কোয়ালিফাইড টিম পাওয়া যায়নি');
        }
        var rows = buildBracket(t.id, seeds), size = rows[0]._size, rounds = rows[0]._rounds;
        rows = rows.map(function (r) { var o = Object.assign({}, r); delete o._size; delete o._rounds; return o; });
        /* insert without next links first (FK), then set the links */
        var links = rows.map(function (r) { return { id: r.id, next_match_id: r.next_match_id, next_slot: r.next_slot }; });
        rows.forEach(function (r) { r.next_match_id = null; r.next_slot = null; });
        return q(T('matches').delete().eq('tournament_id', t.id).in('stage', ['r32', 'r16', 'qf', 'sf', 'third', 'final'])).then(function () { return q(T('matches').insert(rows)); }).then(function () {
          return Promise.all(links.filter(function (l) { return l.next_match_id; }).map(function (l) { return q(T('matches').update({ next_match_id: l.next_match_id, next_slot: l.next_slot }).eq('id', l.id)); }));
        }).then(function () { return q(T('knockout_brackets').upsert({ tournament_id: t.id, size: size, rounds: rounds })); }).then(function () { SZ.log('gen_bracket', t.id, { size: size }); SZ.toast('ব্র্যাকেট তৈরি হয়েছে'); re(); });
      });
    };
    $('#f-add').onclick = function () { matchForm(t, D, null, re); };
    SZ.$$('[data-em]', box).forEach(function (b) { b.onclick = function () { matchForm(t, D, ms.filter(function (m) { return m.id === b.getAttribute('data-em'); })[0], re); }; });
    SZ.$$('[data-as]', box).forEach(function (b) { b.onclick = function () { assignForm(b.getAttribute('data-as')); }; });
    SZ.$$('[data-dm]', box).forEach(function (b) { b.onclick = function () { if (ask('ম্যাচটি ও এর সব ডেটা মুছবেন?')) q(T('matches').delete().eq('id', b.getAttribute('data-dm'))).then(function () { SZ.log('delete_match', b.getAttribute('data-dm')); re(); }).catch(SZ.fail); }; });
    SZ.$$('[data-ro]', box).forEach(function (b) { b.onclick = function () { if (ask('ফিনিশ হওয়া ম্যাচ আবার খুলবেন? (টেবিল ঠিক করতে হতে পারে)')) SZ.rpc('sz_match_action', { p_match: b.getAttribute('data-ro'), p_action: 'reopen', p_arg: {} }).then(function () { re(); }).catch(SZ.fail); }; });
  }

  function matchForm(t, D, m, re) {
    var tms = D.tt.map(function (x) { return x.team_id; }), opt = function (cur) { return '<option value="">TBD</option>' + tms.map(function (x) { return '<option value="' + x + '"' + (x === cur ? ' selected' : '') + '>' + esc(SZ.tname(x)) + '</option>'; }).join(''); };
    var md = SZ.modal('<h3>' + (m ? 'ম্যাচ এডিট' : 'নতুন ম্যাচ') + '</h3><div class="sz-fg"><div class="sz-f"><label>Home</label><select class="sz-in" id="m-h">' + opt(m && m.home_team_id) + '</select></div><div class="sz-f"><label>Away</label><select class="sz-in" id="m-a">' + opt(m && m.away_team_id) + '</select></div>' +
      field('m-t', 'সময়', m && SZ.toLocalInput(m.scheduled_at), 'datetime-local') + field('m-v', 'ভেন্যু', (m && m.venue) || t.venue) + sel('m-st', 'পর্ব', Object.keys(SZ.STAGE).map(function (k) { return [k, SZ.STAGE[k]]; }), (m && m.stage) || (t.format === 'league' ? 'league' : t.format === 'knockout' ? 'qf' : 'group')) +
      sel('m-g', 'গ্রুপ', [['', '—']].concat(D.gr.map(function (g) { return [g.id, g.name]; })), m && m.group_id) + '</div><div class="sz-row"><button class="sz-btn pri" id="m-ok">সেভ</button><button class="sz-btn" id="m-x">বাতিল</button></div>');
    $('#m-x').onclick = function () { md.remove(); };
    $('#m-ok').onclick = function () {
      var h = gv('m-h') || null, a = gv('m-a') || null; if (h && h === a) return SZ.toast('একই দল দুই পাশে হতে পারে না', true);
      var row = { tournament_id: t.id, home_team_id: h, away_team_id: a, scheduled_at: gv('m-t') ? new Date(gv('m-t')).toISOString() : null, venue: gv('m-v') || null, stage: gv('m-st'), group_id: gv('m-g') || null };
      busy(this, function () { return q(m ? T('matches').update(row).eq('id', m.id) : T('matches').insert(row)).then(function () { md.remove(); SZ.log(m ? 'edit_match' : 'add_match', m && m.id); re(); }); });
    };
  }

  /* per-match staff: setup admins + scorers */
  function assignForm(mid) {
    var load = function (md) {
      q(T('match_assignments').select('*').eq('match_id', mid)).then(function (rows) { return SZ.rpc('sz_user_names', { p_ids: rows.map(function (x) { return x.user_id; }) }).then(function (nm) { return [rows, nm || {}]; }); }).then(function (r) {
        md.firstChild.innerHTML = '<h3>ম্যাচ স্টাফ</h3><div class="ad-list">' + (r[0].map(function (x) { var n = r[1][x.user_id] || {}; return '<div><span><b>' + esc(n.name || x.user_id) + '</b> <small class="sz-muted">' + esc(n.email || '') + '</small></span><span class="sz-row"><span class="sz-roles"><span>' + (x.role === 'setup' ? 'Match Setup' : 'Live Scorer') + '</span></span><button class="sz-btn sm red" data-rm="' + x.user_id + '|' + x.role + '">✕</button></span></div>'; }).join('') || '<div class="sz-muted">কেউ নেই</div>') + '</div>' +
          '<div class="sz-row" style="margin-top:10px"><input class="sz-in" id="as-e" type="email" placeholder="ইউজারের ইমেইল" style="flex:1;min-width:180px"><select class="sz-in" id="as-r" style="width:140px"><option value="scorer">Live Scorer</option><option value="setup">Match Setup</option></select><button class="sz-btn pri" id="as-ok">যোগ</button></div><button class="sz-btn" id="as-x" style="margin-top:10px">বন্ধ করুন</button>';
        $('#as-x').onclick = function () { md.remove(); };
        $('#as-ok').onclick = function () { busy(this, function () { return SZ.userByEmail(gv('as-e')).then(function (u) { if (!u) throw new Error('এই ইমেইলে কোনো অ্যাকাউন্ট নেই — আগে Student Hub-এ সাইন আপ করতে বলুন'); return q(T('match_assignments').upsert({ match_id: mid, user_id: u.id, role: gv('as-r') })).then(function () { SZ.log('assign', mid, { role: gv('as-r') }); load(md); }); }); }); };
        SZ.$$('[data-rm]', md).forEach(function (b) { b.onclick = function () { var p = b.getAttribute('data-rm').split('|'); q(T('match_assignments').delete().eq('match_id', mid).eq('user_id', p[0]).eq('role', p[1])).then(function () { load(md); }).catch(SZ.fail); }; });
      }).catch(SZ.fail);
    };
    var md = SZ.modal('<div class="sz-muted">লোড হচ্ছে…</div>'); load(md);
  }

  function tStaff(box, D, re) {
    q(T('tournament_admins').select('*').eq('tournament_id', D.t.id)).then(function (rows) { return SZ.rpc('sz_user_names', { p_ids: rows.map(function (x) { return x.user_id; }) }).then(function (nm) { return [rows, nm || {}]; }); }).then(function (r) {
      box.innerHTML = '<div class="ad-card"><h3>Tournament Admins</h3><div class="ad-list">' + (r[0].map(function (x) { var n = r[1][x.user_id] || {}; return '<div><span><b>' + esc(n.name || x.user_id) + '</b><br><small class="sz-muted">' + esc(n.email || '') + '</small></span>' + (isMain() ? '<button class="sz-btn sm red" data-rm="' + x.user_id + '">Remove</button>' : '') + '</div>'; }).join('') || '<div class="sz-muted">কেউ নেই</div>') + '</div>' +
        (isMain() ? '<div class="sz-row" style="margin-top:10px"><input class="sz-in" id="ta-e" type="email" placeholder="ইউজারের ইমেইল" style="flex:1"><button class="sz-btn pri" id="ta-add">Tournament Admin বানান</button></div>' : '<p class="sz-note">শুধু Main Sports Admin নতুন Tournament Admin যোগ করতে পারেন।</p>') +
        '<p class="sz-note">Match Setup Admin ও Live Scorer প্রতিটি ম্যাচে আলাদাভাবে Fixtures ট্যাব → “Staff” থেকে দিন।</p></div>';
      if (!isMain()) return;
      $('#ta-add').onclick = function () { busy(this, function () { return SZ.userByEmail(gv('ta-e')).then(function (u) { if (!u) throw new Error('এই ইমেইলে কোনো অ্যাকাউন্ট নেই'); return q(T('tournament_admins').upsert({ tournament_id: D.t.id, user_id: u.id })).then(function () { SZ.log('add_tadmin', D.t.id); re(); }); }); }); };
      SZ.$$('[data-rm]', box).forEach(function (b) { b.onclick = function () { if (ask('রোল সরাবেন?')) q(T('tournament_admins').delete().eq('tournament_id', D.t.id).eq('user_id', b.getAttribute('data-rm'))).then(re).catch(SZ.fail); }; });
    }).catch(SZ.fail);
  }

  function tFin(box, D, re) {
    var t = D.t, fin = D.ms.filter(function (m) { return m.status === 'finished'; });
    q(T('match_reports').select('*').eq('tournament_id', t.id)).then(function (reps) {
      var rm = {}; reps.forEach(function (x) { rm[x.match_id] = x; });
      box.innerHTML = '<div class="ad-card"><h3>PDF রিপোর্ট (' + reps.length + '/' + fin.length + ')</h3><div class="ad-list">' + (fin.map(function (m) { var r = rm[m.id]; return '<div><span><b>' + esc(SZ.tname(m.home_team_id, 1)) + ' vs ' + esc(SZ.tname(m.away_team_id, 1)) + '</b> <small class="sz-muted">' + SZ.STAGE[m.stage] + '</small></span><span class="sz-row">' + (r ? '<a class="sz-btn sm" target="_blank" rel="noopener" href="' + esc(r.pdf_url) + '">PDF</a><button class="sz-btn sm ' + (r.verified ? 'grn' : '') + '" data-vr="' + m.id + '">' + (r.verified ? '✓ যাচাইকৃত' : 'যাচাই করুন') + '</button>' : '') + '<button class="sz-btn sm pri" data-mk="' + m.id + '">' + (r ? 'নতুন করে বানান' : 'PDF বানান') + '</button></span></div>'; }).join('') || '<div class="sz-muted">কোনো ফিনিশ ম্যাচ নেই</div>') + '</div></div>' +
        '<div class="ad-card" style="margin-top:12px"><h3>টুর্নামেন্ট ফাইনালাইজ</h3>' + (t.status === 'finished' || t.status === 'archived' ? '<div class="ad-warn">ফাইনালাইজ হয়ে গেছে। চ্যাম্পিয়ন: <b>' + esc(SZ.tname(t.champion_team_id)) + '</b></div>' : '<p class="sz-muted">ফাইনাল শেষ হলে (লিগে: সব ম্যাচ শেষে) চ্যাম্পিয়ন, ফাইনাল টেবিল ও ফলাফল আর্কাইভে সংরক্ষিত হবে।</p>' + (isMain() ? '<button class="sz-btn grn" id="fz">🏆 ফাইনালাইজ করুন</button>' : '<p class="sz-note">শুধু Main Sports Admin ফাইনালাইজ করতে পারেন।</p>')) + '</div>' +
        (isMain() ? '<div class="ad-card" style="margin-top:12px"><h3>স্মার্ট ডেটা ক্লিনআপ</h3><p class="sz-muted">ফিনিশ ম্যাচের বল-বাই-বল/ইভেন্ট/লাইনআপ মুছে স্টোরেজ বাঁচানো হয়। <b>স্কোর, পয়েন্ট টেবিল, রেজাল্ট, চ্যাম্পিয়ন, ইতিহাস ও PDF থেকে যায়।</b> যাচাইকৃত PDF ছাড়া ক্লিনআপ হবে না।</p><div class="sz-row"><button class="sz-btn" data-cl="group">গ্রুপ পর্বের ডেটা ক্লিনআপ</button><button class="sz-btn" data-cl="final">পুরো টুর্নামেন্ট ক্লিনআপ</button></div></div>' : '');
      SZ.$$('[data-mk]', box).forEach(function (b) { b.onclick = function () { busy(b, function () { return SZ.reportPDF(b.getAttribute('data-mk'), { upload: true }).then(function () { SZ.toast('PDF তৈরি হয়েছে'); re(); }); }); }; });
      SZ.$$('[data-vr]', box).forEach(function (b) { b.onclick = function () { var r = rm[b.getAttribute('data-vr')]; q(T('match_reports').update({ verified: !r.verified, verified_by: SZ.user.id }).eq('id', r.id)).then(re).catch(SZ.fail); }; });
      var fz = $('#fz'); if (fz) fz.onclick = function () { if (ask('ফাইনালাইজ করবেন? এটি টুর্নামেন্টকে Finished ও আর্কাইভে পাঠাবে।')) busy(fz, function () { return SZ.rpc('sz_finalize_tournament', { p_tid: t.id }).then(function () { SZ.toast('ফাইনালাইজ হয়েছে'); re(); }); }); };
      SZ.$$('[data-cl]', box).forEach(function (b) {
        b.onclick = function () {
          var kind = b.getAttribute('data-cl');
          SZ.rpc('sz_cleanup_preview', { p_tid: t.id, p_kind: kind }).then(function (pv) {
            var bad = pv.unverified_reports > 0;
            var md = SZ.modal('<h3>ক্লিনআপ প্রিভিউ</h3><div class="ad-warn">মুছে যাবে: <b>' + pv.events + '</b> ইভেন্ট, <b>' + pv.balls + '</b> বল, <b>' + pv.lineups + '</b> লাইনআপ (' + pv.matches + ' ম্যাচ)</div><div class="ad-warn" style="background:#eaf6ee;border-color:var(--gr)">থেকে যাবে: স্কোর, পয়েন্ট টেবিল, রেজাল্ট, চ্যাম্পিয়ন, PDF রিপোর্ট, ইতিহাস</div>' +
              (bad ? '<div class="ad-danger"><b>' + pv.unverified_reports + '</b> ম্যাচের PDF রিপোর্ট যাচাই হয়নি — আগে PDF বানিয়ে “যাচাই করুন”।</div>' : '') +
              '<div class="sz-f"><label>নিশ্চিত করতে DELETE লিখুন</label><input class="sz-in" id="cl-c" autocomplete="off"></div><div class="sz-row"><button class="sz-btn red" id="cl-ok" ' + (bad ? 'disabled' : '') + '>ক্লিনআপ করুন</button><button class="sz-btn" id="cl-x">বাতিল</button></div>');
            $('#cl-x').onclick = function () { md.remove(); };
            $('#cl-ok').onclick = function () { busy(this, function () { return SZ.rpc('sz_cleanup', { p_tid: t.id, p_kind: kind, p_confirm: gv('cl-c') }).then(function () { md.remove(); SZ.toast('ক্লিনআপ সম্পন্ন'); re(); }); }); };
          }).catch(SZ.fail);
        };
      });
    }).catch(SZ.fail);
  }

  /* ======================= LINE-UP EDITOR (Match Setup Admin) ======================= */
  SZ.route(/^\/setup\/([0-9a-f-]{36})$/, function (m, app, alive) {
    if (!gate(app)) return; var mid = m[1];
    return Promise.all([SZ.loadBase(), q(T('matches').select('*').eq('id', mid).single())]).then(function (r) {
      var mt = r[1], t = SZ.tour(mt.tournament_id), fb = t.sport === 'football';
      var can = isMain() || canT(mt.tournament_id) || ((SZ.roles.setup || []).indexOf(mid) >= 0);
      if (!can) { app.innerHTML = '<div class="sz-empty">এই ম্যাচের লাইনআপ এডিটের অনুমতি নেই।</div>'; return; }
      var sides = [mt.home_team_id, mt.away_team_id].filter(Boolean), cur = sides[0], st = {};
      if (!cur) { app.innerHTML = '<div class="sz-empty">দুই দল নির্ধারিত হয়নি।</div>'; return; }
      var load = function () {
        return Promise.all([q(T('match_lineups').select('*').eq('match_id', mid)), q(T('match_team_setup').select('*').eq('match_id', mid)), q(T('sports_players').select('*').in('team_id', sides).eq('active', true).order('jersey'))]).then(function (x) {
          st.rows = x[0]; st.setup = {}; x[1].forEach(function (s) { st.setup[s.team_id] = s; }); st.players = x[2];
        });
      };
      var rowsOf = function (tid) { return st.rows.filter(function (z) { return z.team_id === tid; }); };
      var draw = function () {
        var rows = rowsOf(cur), su = st.setup[cur] || { formation: '4-3-3', published: false }, pls = st.players.filter(function (p) { return p.team_id === cur; }), used = {}; rows.forEach(function (z) { used[z.player_id] = z; });
        var h = '<a class="sz-back" href="#/admin">‹ Dashboard</a><div class="sz-pt"><h1>Line-up</h1><p>' + esc(SZ.tname(mt.home_team_id)) + ' vs ' + esc(SZ.tname(mt.away_team_id)) + ' · ' + SZ.fmtDT(mt.scheduled_at) + '</p></div>' +
          '<div class="ad-tabs">' + sides.map(function (s) { return '<button data-side="' + s + '" class="' + (s === cur ? 'on' : '') + '">' + esc(SZ.tname(s)) + (st.setup[s] && st.setup[s].published ? ' ✓' : '') + '</button>'; }).join('') + '</div>';
        if (fb) {
          h += '<div class="ad-card"><div class="sz-row sp"><h3 style="margin:0">Formation</h3><select class="sz-in" id="fm" style="width:150px">' + Object.keys(FM).concat(['custom']).map(function (f) { return '<option' + ((f === su.formation || (f === 'custom' && !FM[su.formation])) ? ' selected' : '') + '>' + f + '</option>'; }).join('') + '</select></div>' +
            '<p class="sz-note">পিচের ফাঁকা বৃত্তে ট্যাপ করে প্লেয়ার বসান। ' + (!FM[su.formation] ? 'Custom ফর্মেশন: ' + esc(fmOf(su.formation)) : '') + '</p>' +
            SZ.pitch(rows, pls, fmOf(su.formation), { pick: true }) + '<h4 class="sz-h4">সাবস্টিটিউট</h4><div class="ad-pick">' + pls.filter(function (p) { return !used[p.id] || !used[p.id].is_starter; }).map(function (p) { var z = used[p.id]; return '<label class="' + (z ? 'on' : '') + '"><input type="checkbox" data-sub="' + p.id + '" ' + (z ? 'checked' : '') + '> ' + (p.jersey != null ? '#' + p.jersey + ' ' : '') + esc(p.name) + '</label>'; }).join('') + '</div></div>';
        } else {
          h += '<div class="ad-card"><h3>Playing XI (ব্যাটিং অর্ডার)</h3><div class="ad-pick">' + pls.map(function (p) { var z = used[p.id]; return '<label class="' + (z ? 'on' : '') + '"><input type="checkbox" data-xi="' + p.id + '" ' + (z ? 'checked' : '') + '> ' + (p.jersey != null ? '#' + p.jersey + ' ' : '') + esc(p.name) + ' <small>' + (p.cricket_role || '') + '</small></label>'; }).join('') + '</div>' +
            '<h4 class="sz-h4">ব্যাটিং অর্ডার ও রোল</h4><div class="ad-list">' + rows.slice().sort(function (a, b) { return (a.batting_order || 99) - (b.batting_order || 99); }).map(function (z, i) { var p = st.players.filter(function (x) { return x.id === z.player_id; })[0] || {}; return '<div><span><b>' + (i + 1) + '. ' + esc(p.name) + '</b></span><span class="sz-row"><button class="sz-btn sm" data-up="' + z.player_id + '">↑</button><button class="sz-btn sm' + (z.is_captain ? ' pri' : '') + '" data-cap="' + z.player_id + '">C</button><button class="sz-btn sm' + (z.is_vc ? ' pri' : '') + '" data-vc="' + z.player_id + '">VC</button><button class="sz-btn sm' + (z.is_wk ? ' pri' : '') + '" data-wk="' + z.player_id + '">WK</button></span></div>'; }).join('') + '</div></div>';
        }
        h += '<div class="sz-row" style="margin-top:12px"><button class="sz-btn pri" id="pub">' + (su.published ? 'আপডেট করে প্রকাশিত রাখুন' : 'লাইনআপ প্রকাশ করুন') + '</button>' + (su.published ? '<button class="sz-btn" id="unpub">প্রকাশ বাতিল</button>' : '') + '</div><p class="sz-note">প্রকাশ না করা পর্যন্ত লাইনআপ শুধু আপনি ও অ্যাডমিনরা দেখতে পারবেন।</p>';
        app.innerHTML = h;
        SZ.$$('[data-side]', app).forEach(function (b) { b.onclick = function () { cur = b.getAttribute('data-side'); draw(); }; });
        var saveSetup = function (over) { return q(T('match_team_setup').upsert(Object.assign({ match_id: mid, team_id: cur, formation: su.formation, published: su.published }, over))).then(function (x) { st.setup[cur] = Object.assign({}, su, over); }); };
        var wrap = function (fn) { return function () { var a = arguments; return Promise.resolve().then(function () { return fn.apply(null, a); }).then(load).then(draw).catch(SZ.fail); }; };
        var fm = $('#fm'); if (fm) fm.onchange = function () { var v = fm.value; if (v === 'custom') { v = (prompt('Custom ফর্মেশন লিখুন (গোলকিপার বাদে মোট ১০ জন, যেমন 3-3-4 বা 4-1-4-1):', FM[su.formation] ? '4-4-2' : su.formation) || '').trim(); if (!okFm(v)) { SZ.toast('ফর্মেশনের মোট ১০ জন হতে হবে (যেমন 3-3-4)', true); return draw(); } } saveSetup({ formation: v }).then(draw).catch(SZ.fail); };
        SZ.$$('.sz-pp.pick', app).forEach(function (el) {
          el.onclick = function () {
            var slot = num(el.getAttribute('data-slot'), 0), exist = rows.filter(function (z) { return z.slot === slot && z.is_starter; })[0];
            var free = pls.filter(function (p) { return !used[p.id] || !used[p.id].is_starter; });
            var md = SZ.modal('<h3>' + (SZ.slots(fmOf(su.formation))[slot] || {}).pos + ' — প্লেয়ার বাছুন</h3><div class="ad-list">' + free.map(function (p) { return '<div><span><b>' + (p.jersey != null ? '#' + p.jersey + ' ' : '') + esc(p.name) + '</b> <small class="sz-muted">' + (p.position || '') + '</small></span><button class="sz-btn sm pri" data-pk="' + p.id + '">বসান</button></div>'; }).join('') + (exist ? '<div><span class="sz-muted">এই স্লট খালি করুন</span><button class="sz-btn sm red" id="pk-x">খালি</button><button class="sz-btn sm' + (exist.is_captain ? ' pri' : '') + '" id="pk-c">© ক্যাপ্টেন</button></div>' : '') + '</div>');
            SZ.$$('[data-pk]', md).forEach(function (b) {
              b.onclick = wrap(function () {
                md.remove(); var pid = b.getAttribute('data-pk'), p = pls.filter(function (x) { return x.id === pid; })[0], sp = SZ.slots(fmOf(su.formation))[slot];
                var ops = []; if (used[pid]) ops.push(q(T('match_lineups').delete().eq('id', used[pid].id))); if (exist) ops.push(q(T('match_lineups').delete().eq('id', exist.id)));
                return Promise.all(ops).then(function () { return q(T('match_lineups').insert({ match_id: mid, team_id: cur, player_id: pid, is_starter: true, slot: slot, shirt_no: p.jersey, pos: sp && sp.pos, is_captain: false })); }).then(function () { return saveSetup({}); });
              });
            });
            var x = md.querySelector('#pk-x'); if (x) x.onclick = wrap(function () { md.remove(); return q(T('match_lineups').delete().eq('id', exist.id)); });
            var cc = md.querySelector('#pk-c'); if (cc) cc.onclick = wrap(function () { md.remove(); return q(T('match_lineups').update({ is_captain: false }).eq('match_id', mid).eq('team_id', cur)).then(function () { return q(T('match_lineups').update({ is_captain: !exist.is_captain }).eq('id', exist.id)); }); });
          };
        });
        SZ.$$('[data-sub]', app).forEach(function (c) { c.onchange = wrap(function () { var pid = c.getAttribute('data-sub'), p = pls.filter(function (x) { return x.id === pid; })[0]; return c.checked ? q(T('match_lineups').insert({ match_id: mid, team_id: cur, player_id: pid, is_starter: false, shirt_no: p.jersey, pos: p.position })) : q(T('match_lineups').delete().eq('match_id', mid).eq('player_id', pid)); }); });
        SZ.$$('[data-xi]', app).forEach(function (c) { c.onchange = wrap(function () { var pid = c.getAttribute('data-xi'), p = pls.filter(function (x) { return x.id === pid; })[0]; if (c.checked && rows.length >= 15) throw new Error('সর্বোচ্চ ১৫ জন'); return c.checked ? q(T('match_lineups').insert({ match_id: mid, team_id: cur, player_id: pid, is_starter: true, batting_order: rows.length + 1, shirt_no: p.jersey, cricket_role: p.cricket_role, is_wk: p.cricket_role === 'WK' })) : q(T('match_lineups').delete().eq('match_id', mid).eq('player_id', pid)); }); });
        var flag = function (attr, col, excl) { SZ.$$('[data-' + attr + ']', app).forEach(function (b) { b.onclick = wrap(function () { var pid = b.getAttribute('data-' + attr), z = used[pid]; return (excl ? q(T('match_lineups').update(function () { var o = {}; o[col] = false; return o; }()).eq('match_id', mid).eq('team_id', cur)) : Promise.resolve()).then(function () { var o = {}; o[col] = !z[col]; return q(T('match_lineups').update(o).eq('id', z.id)); }); }); }); };
        flag('cap', 'is_captain', true); flag('vc', 'is_vc', true); flag('wk', 'is_wk', true);
        SZ.$$('[data-up]', app).forEach(function (b) { b.onclick = wrap(function () { var srt = rows.slice().sort(function (a, c) { return (a.batting_order || 99) - (c.batting_order || 99); }), i = srt.findIndex(function (z) { return z.player_id === b.getAttribute('data-up'); }); if (i < 1) return; var a = srt[i], p = srt[i - 1]; srt[i] = p; srt[i - 1] = a; return Promise.all(srt.map(function (z, k) { return q(T('match_lineups').update({ batting_order: k + 1 }).eq('id', z.id)); })); }); });
        $('#pub').onclick = function () { var n = rows.filter(function (z) { return z.is_starter; }).length; if (n < (fb ? 11 : 2) && !ask('মাত্র ' + n + ' জন স্টার্টার আছে — তবুও প্রকাশ করবেন?')) return; busy(this, function () { return saveSetup({ published: true }).then(function () { return q(T('matches').update({ lineup_published: true }).eq('id', mid)); }).then(function () { SZ.toast('প্রকাশিত হয়েছে'); su.published = true; draw(); }); }); };
        var up = $('#unpub'); if (up) up.onclick = function () { saveSetup({ published: false }).then(function () { SZ.toast('প্রকাশ বাতিল'); draw(); }).catch(SZ.fail); };
      };
      return load().then(draw);
    });
  });
})();
