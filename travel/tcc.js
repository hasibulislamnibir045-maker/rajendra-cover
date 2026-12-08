/* Super Admin Control Center: SaaS shell (sidebar, command search, notifications, profile) + operations modules. Studios live in tstudio.js. */
(function () {
  var $ = TR.$, esc = TR.esc;
  TR.routes = TR.routes.filter(function (r) { return String(r[0]) !== String(/^\/admin$/); });
  var CC = TR.cc = { mods: {}, order: [] };
  CC.add = function (key, m) { m.key = key; CC.mods[key] = m; CC.order.push(key); };
  var GROUPS = [['Overview', ['dash']], ['Website', ['brand', 'theme', 'nav', 'home', 'gallery']], ['Studios', ['passport', 'visa', 'stamp', 'ticket', 'cert', 'idcard']], ['Operations', ['passports', 'students', 'embassies', 'depts', 'tours', 'dests', 'payments', 'notify']], ['System', ['analytics', 'roles', 'audit', 'versions']]];
  var tbl = CC.tbl = function (head, rows, cls) { return '<div class="tr-scroll"><table class="tr-tbl ' + (cls || '') + '"><tr>' + head.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr>' + (rows.length ? rows.join('') : '<tr><td colspan="' + head.length + '" class="tr-mut">Nothing here yet.</td></tr>') + '</table></div>'; };
  var card = CC.card = function (t, body, act, cls) { return '<section class="cc-c ' + (cls || '') + '"><header><h4>' + t + '</h4>' + (act || '') + '</header><div class="cc-cb">' + body + '</div></section>'; };
  var sum = function (a, kind, tid) { return a.filter(function (f) { return f.kind === kind && (!tid || f.tour_id === tid); }).reduce(function (s, f) { return s + +f.amount; }, 0); };
  CC.charts = [];
  CC.chart = function (el, cfg) { if (!window.Chart || !el) return; var c = new Chart(el, cfg); CC.charts.push(c); return c; };
  CC.act = function (root, sel, attr, fn) { TR.$$(sel, root).forEach(function (b) { b.onclick = function () { fn(b.dataset[attr], b); }; }); };
  CC.run = function (btn, p, msg, again) { return TR.busy(btn, function () { return Promise.resolve(p()).then(function () { if (msg) TR.toast(msg); return again && again(); }); }); };
  var ico = { dash: '▦', brand: '✎', theme: '🎨', nav: '☰', home: '⌂', gallery: '🖼', passport: '🛂', visa: '📄', stamp: '🔖', ticket: '🎫', cert: '🎓', idcard: '🪪', passports: '📘', students: '🎒', embassies: '🏛', depts: '🏫', tours: '🚌', dests: '📍', payments: '💳', notify: '🔔', analytics: '📈', roles: '🔐', audit: '🧾', versions: '⏱' };

  /* ---------- shell ---------- */
  TR.route(/^\/admin(?:\/([\w-]+))?$/, function (m, app, alive) {
    if (TR.need(app)) return;
    if (!TR.isMain()) { app.innerHTML = '<div class="tr-empty">Only the Super Admin can open the Control Center.</div>'; return; }
    var key = m[1] && CC.mods[m[1]] ? m[1] : 'dash', mod = CC.mods[key];
    document.body.classList.add('cc-on'); TR.cleanups.push(function () { document.body.classList.remove('cc-on'); CC.charts.splice(0).forEach(function (c) { try { c.destroy(); } catch (e) {} }); });
    var col = localStorage.getItem('cc_col') === '1';
    app.innerHTML = '<div class="cc' + (col ? ' col' : '') + '" id="cc"><aside class="cc-sb"><a class="cc-lg" href="#/admin"><img src="' + esc(TR.cfg.brand.logo || '../logo.png') + '" alt=""><span><b>' + esc(TR.cfg.brand.name) + '</b><small>Control Center</small></span></a><nav>' +
      GROUPS.map(function (g) { return '<div class="cc-g"><h6>' + g[0] + '</h6>' + g[1].filter(function (k) { return CC.mods[k]; }).map(function (k) { return '<a href="#/admin/' + k + '" class="' + (k === key ? 'on' : '') + '" title="' + esc(CC.mods[k].t) + '"><i>' + (ico[k] || '•') + '</i><span>' + esc(CC.mods[k].t) + '</span>' + (CC.mods[k].soon ? '<em>soon</em>' : '') + '</a>'; }).join('') + '</div>'; }).join('') + '</nav></aside>' +
      '<div class="cc-main"><header class="cc-tb"><button class="cc-ic" id="ccT" aria-label="Toggle sidebar">☰</button><div class="cc-sr"><input id="ccQ" placeholder="Search modules, students…  (Ctrl K)" autocomplete="off"><div id="ccR" class="cc-dd" hidden></div></div><div class="cc-rt"><a class="tr-btn sm" href="index.html?preview=1#/" target="_blank" rel="noopener">Preview site</a><div class="cc-pw"><button class="cc-ic" id="ccB" aria-label="Notifications">🔔<i id="ccBn" hidden></i></button><div id="ccBd" class="cc-dd r" hidden></div></div><div class="cc-pw"><button class="cc-av" id="ccP">' + esc((TR.name() || 'A').charAt(0).toUpperCase()) + '</button><div id="ccPd" class="cc-dd r" hidden><b>' + esc(TR.name()) + '</b><small>Super Admin</small><a href="#/me">My account</a><a href="#/">View website</a><a href="#/embassy-admin">Embassy panel</a><a href="#" id="ccOut">Sign out</a></div></div></div></header><main class="cc-body" id="ccb"><div class="tr-loading">Loading…</div></main></div></div>';
    $('#ccT').onclick = function () { var c = $('#cc').classList.toggle('col'); localStorage.setItem('cc_col', c ? '1' : '0'); $('#cc').classList.remove('open'); if (window.innerWidth < 900) $('#cc').classList.toggle('open'); };
    $('#ccOut').onclick = function (e) { e.preventDefault(); TR.sb.auth.signOut().then(function () { TR.go('#/'); }); };
    var pop = function (btn, dd) { $(btn).onclick = function (e) { e.stopPropagation(); var o = $(dd).hidden; TR.$$('.cc-dd.r').forEach(function (x) { x.hidden = true; }); $(dd).hidden = !o; }; };
    pop('#ccP', '#ccPd'); pop('#ccB', '#ccBd'); document.addEventListener('click', function f(e) { if (!document.body.classList.contains('cc-on')) return document.removeEventListener('click', f); if (!e.target.closest('.cc-pw')) TR.$$('.cc-dd.r').forEach(function (x) { x.hidden = true; }); });
    /* command search */
    var qi = $('#ccQ'), qr = $('#ccR'), qt; document.addEventListener('keydown', function f(e) { if (!$('#ccQ')) return document.removeEventListener('keydown', f); if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#ccQ').focus(); } });
    qi.oninput = function () {
      var q = qi.value.trim().toLowerCase(); clearTimeout(qt); if (!q) { qr.hidden = true; return; }
      var mods = CC.order.filter(function (k) { return CC.mods[k].t.toLowerCase().indexOf(q) >= 0; }).slice(0, 6), draw = function (st) { qr.hidden = false; qr.innerHTML = (mods.length ? '<h6>Go to</h6>' + mods.map(function (k) { return '<a href="#/admin/' + k + '">' + (ico[k] || '•') + ' ' + esc(CC.mods[k].t) + '</a>'; }).join('') : '') + (st && st.length ? '<h6>Students</h6>' + st.map(function (p) { return '<a href="#/admin/students?q=' + encodeURIComponent(p.passport_no || p.full_name) + '">👤 ' + esc(p.full_name) + ' <small>' + esc(p.passport_no || p.roll || '') + '</small></a>'; }).join('') : '') || '<p class="tr-mut tr-sm" style="padding:8px">No results</p>'; };
      draw(); qt = setTimeout(function () { if (q.length < 2) return; TR.q('tr_passports').select('full_name,roll,passport_no').or('full_name.ilike.%' + q.replace(/[,%()]/g, '') + '%,roll.ilike.%' + q.replace(/[,%()]/g, '') + '%,passport_no.ilike.%' + q.replace(/[,%()]/g, '') + '%').limit(5).then(function (r) { if ($('#ccR') && qi.value.trim().toLowerCase() === q) draw(r.data || []); }); }, 250);
    };
    qr.onclick = function (e) { if (e.target.closest('a')) { qr.hidden = true; qi.value = ''; } };
    /* notification bell: pending approvals */
    Promise.all([TR.q('tr_passports').select('id,full_name').eq('status', 'pending'), TR.q('tr_embassy_apps').select('id,embassy_name').eq('status', 'pending'), TR.q('tr_renewals').select('id,booklet_no').eq('status', 'pending')]).then(function (r) {
      var it = [].concat((r[0].data || []).map(function (x) { return ['📘 Passport: ' + x.full_name, '#/admin/passports']; }), (r[1].data || []).map(function (x) { return ['🏛 Embassy: ' + (x.embassy_name || ''), '#/admin/embassies']; }), (r[2].data || []).map(function (x) { return ['🔁 Renewal → booklet ' + x.booklet_no, '#/admin/passports']; }));
      if (!$('#ccBd')) return; $('#ccBn').hidden = !it.length; $('#ccBn').textContent = it.length > 9 ? '9+' : it.length; $('#ccBd').innerHTML = '<b>Pending approvals</b>' + (it.length ? it.slice(0, 10).map(function (x) { return '<a href="' + x[1] + '">' + esc(x[0]) + '</a>'; }).join('') : '<small>All clear ✓</small>');
    }).catch(function () {});
    var body = $('#ccb'); body.className = 'cc-body k-' + key;
    return Promise.resolve(mod.render(body, { alive: alive, again: function () { return TR.render(); } })).catch(function (e) { body.innerHTML = '<div class="tr-empty">' + esc(e.message || e) + '</div>'; console.warn(e); });
  });

  /* ---------- Dashboard ---------- */
  CC.add('dash', { t: 'Dashboard', render: function (el) {
    var edit = false;
    var load = function () { return Promise.all([TR.q('tr_passports').select('id,full_name,status,department_id,created_at'), TR.q('tr_tours').select('id,title,status,embassy_id'), TR.q('tr_participants').select('tour_id,status'), TR.q('tr_finances').select('tour_id,kind,amount'), TR.q('tr_embassy_apps').select('*').eq('status', 'pending'), TR.q('tr_renewals').select('*').eq('status', 'pending'), TR.q('tr_activity').select('*').order('created_at', { ascending: false }).limit(12), TR.q('tr_embassies').select('id,status')]).then(function (r) { return r.map(function (x) { return x.data || []; }); }); };
    var draw = function (r) {
      CC.charts.splice(0).forEach(function (c) { try { c.destroy(); } catch (e) {} });
      var pp = r[0], ts = r[1], parts = r[2], fin = r[3], eapps = r[4], rens = r[5], act = r[6], embs = r[7], pend = pp.filter(function (p) { return p.status === 'pending'; });
      var W = {
        kpi: { t: 'Overview', h: function () { var k = function (n, l, c, href) { return '<a class="kpi ' + (c || '') + '" href="' + (href || '#/admin') + '"><b data-n="' + n + '">' + n + '</b><span>' + l + '</span></a>'; }; return '<div class="tr-kpis">' + k(pp.filter(function (p) { return p.status === 'approved'; }).length, 'Passport holders', '', '#/admin/students') + k(embs.filter(function (e) { return e.status === 'active'; }).length, 'Active embassies', '', '#/admin/embassies') + k(ts.filter(function (t) { return t.status === 'published'; }).length, 'Live tours', 'o', '#/admin/tours') + k(parts.filter(function (p) { return p.status === 'active'; }).length, 'Participants', 'g', '#/admin/analytics') + k(TR.money(sum(fin, 'income')), 'Income', 'g', '#/admin/payments') + k(pend.length + eapps.length + rens.length, 'Pending approvals', pend.length + eapps.length + rens.length ? 'o' : '', '#/admin/passports') + '</div>'; } },
        approvals: { t: 'Pending approvals', h: function () {
          var rows = pend.slice(0, 5).map(function (p) { return '<div class="ap"><span>📘</span><div><b>' + esc(p.full_name) + '</b><small>Passport application</small></div><button class="tr-btn sm ok" data-pa="' + p.id + '">Approve</button></div>'; }).concat(eapps.slice(0, 4).map(function (a) { return '<div class="ap"><span>🏛</span><div><b>' + esc(a.embassy_name || '') + '</b><small>Embassy · ' + esc(a.rep_name || '') + '</small></div><button class="tr-btn sm ok" data-ea="' + a.id + '">Approve</button></div>'; }), rens.slice(0, 4).map(function (a) { return '<div class="ap"><span>🔁</span><div><b>Booklet ' + a.booklet_no + ' renewal</b><small>Passport renewal</small></div><button class="tr-btn sm ok" data-rn="' + a.id + '">Approve</button></div>'; }));
          return rows.length ? rows.join('') + '<a class="tr-sm" href="#/admin/passports">Open all →</a>' : '<p class="tr-mut">Nothing is waiting ✓</p>'; } },
        chart: { t: 'Tour activity', h: function () { return '<div class="chart-box"><canvas id="ccCh"></canvas></div>'; } },
        activity: { t: 'Recent activity', h: function () { return act.length ? '<ul class="feed">' + act.map(function (a) { return '<li><b>' + esc(a.action) + '</b><small>' + TR.fmtDT(a.created_at) + '</small></li>'; }).join('') + '</ul>' : '<p class="tr-mut">No activity yet.</p>'; } },
        quick: { t: 'Quick actions', h: function () { return '<div class="qa"><a href="#/admin/home">✎ Edit homepage</a><a href="#/admin/passport">🛂 Passport Studio</a><a href="#/admin/theme">🎨 Theme Studio</a><a href="#/admin/embassies">🏛 Embassies</a><a href="#/admin/notify">🔔 Send notification</a><a href="#/admin/dests">📍 Add destination</a></div>'; } }
      };
      var d = TR.cfg.dash, order = d.order.filter(function (k) { return W[k]; }); Object.keys(W).forEach(function (k) { if (order.indexOf(k) < 0) order.push(k); });
      el.innerHTML = '<div class="cc-hd"><div><h2>Welcome back, ' + esc((TR.name() || 'Admin').split(' ')[0]) + '</h2><p class="tr-mut">Everything about Campus Travel at a glance.</p></div><button class="tr-btn" id="dcs">' + (edit ? '✔ Done' : '⚙ Customize widgets') + '</button></div><div class="cc-grid">' + order.map(function (k, i) { var hid = d.hidden.indexOf(k) >= 0; if (hid && !edit) return ''; return '<div class="w w-' + k + (hid ? ' off' : '') + '">' + card(W[k].t, W[k].h(), edit ? '<span class="wc"><button data-up="' + i + '" title="Move up">▲</button><button data-dn="' + i + '" title="Move down">▼</button><button data-hd="' + k + '">' + (hid ? 'Show' : 'Hide') + '</button></span>' : '') + '</div>'; }).join('') + '</div>';
      $('#dcs').onclick = function () { edit = !edit; draw(r); };
      var save = function (nd) { TR.cfg.dash = nd; return TR.rpc('tr_cfg_save', { p_key: 'dash', p_data: nd }).then(function () { return TR.rpc('tr_cfg_publish', { p_key: 'dash', p_note: 'dashboard layout' }); }).then(function () { draw(r); }).catch(TR.fail); };
      CC.act(el, '[data-up]', 'up', function (i) { i = +i; if (!i) return; var o = order.slice(); var t = o[i]; o[i] = o[i - 1]; o[i - 1] = t; save({ order: o, hidden: d.hidden }); });
      CC.act(el, '[data-dn]', 'dn', function (i) { i = +i; if (i >= order.length - 1) return; var o = order.slice(); var t = o[i]; o[i] = o[i + 1]; o[i + 1] = t; save({ order: o, hidden: d.hidden }); });
      CC.act(el, '[data-hd]', 'hd', function (k) { var h = d.hidden.slice(), i = h.indexOf(k); if (i >= 0) h.splice(i, 1); else h.push(k); save({ order: order, hidden: h }); });
      var again = function () { return load().then(function (x) { draw(x); r = x; }); };
      CC.act(el, '[data-pa]', 'pa', function (id, b) { CC.run(b, function () { return TR.rpc('tr_review_passport', { p_id: id, p_approve: true }); }, 'Approved', again); });
      CC.act(el, '[data-ea]', 'ea', function (id, b) { CC.run(b, function () { return TR.rpc('tr_review_embassy_app', { p_id: id, p_action: 'approve' }); }, 'Embassy approved', again); });
      CC.act(el, '[data-rn]', 'rn', function (id, b) { CC.run(b, function () { return TR.rpc('tr_review_renewal', { p_id: id, p_approve: true }); }, 'Renewal approved', again); });
      TR.count && TR.count(el);
      var byE = {}; parts.filter(function (p) { return p.status === 'active'; }).forEach(function (p) { var t = ts.filter(function (z) { return z.id === p.tour_id; })[0], n = t && (TR.emb(t.embassy_id) || {}).name || '?'; n = n.replace(' EMBASSY', ''); byE[n] = (byE[n] || 0) + 1; });
      var lab = Object.keys(byE);
      CC.chart($('#ccCh'), { type: 'bar', data: { labels: lab, datasets: [{ label: 'Participants', data: lab.map(function (k) { return byE[k]; }), backgroundColor: '#174C43', borderRadius: 6, maxBarThickness: 34 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } });
    };
    return load().then(draw);
  } });

  /* ---------- Passports & renewals ---------- */
  CC.add('passports', { t: 'Passports & Renewals', render: function (el) {
    var load = function () { return Promise.all([TR.q('tr_passports').select('*').order('created_at', { ascending: false }), TR.q('tr_renewals').select('*').order('created_at', { ascending: false })]).then(function (r) { return [r[0].data || [], r[1].data || []]; }); };
    var draw = function (r) {
      var pp = r[0], rn = r[1], byU = {}; pp.forEach(function (p) { byU[p.user_id] = p; });
      var row = function (p) { var d = TR.dept(p.department_id) || {}; return '<tr><td>' + TR.slot(p.photo_url, 'thumb') + '</td><td><b>' + esc(p.full_name) + '</b><br><small class="tr-mut">' + esc(p.mobile || '') + '</small></td><td>' + esc(d.name || '') + '<br><small class="tr-mut">' + esc(p.session || '') + ' · ' + esc(p.roll || '') + '</small></td><td>' + TR.stat(p.status) + '<br><small>' + esc(p.passport_no || '') + '</small></td><td>' + (p.status === 'pending' || p.status === 'rejected' ? '<button class="tr-btn sm ok" data-pa="' + p.id + '">Approve</button> ' : '') + (p.status === 'pending' ? '<button class="tr-btn sm bad" data-pr="' + p.id + '">Reject</button>' : '') + '</td></tr>'; };
      var pend = pp.filter(function (p) { return p.status === 'pending'; });
      el.innerHTML = '<div class="cc-hd"><h2>Passports &amp; Renewals</h2></div>' + card('Passport applications (' + pend.length + ')', tbl(['', 'Name', 'Department', 'Status', ''], pend.map(row))) + card('Booklet renewal requests', tbl(['Student', 'Booklet', 'Note', 'Status', ''], rn.map(function (x) { var p = byU[x.user_id] || {}; return '<tr><td><b>' + esc(p.full_name || '?') + '</b></td><td>#' + x.booklet_no + '</td><td class="tr-sm">' + esc(x.note || '') + '</td><td>' + TR.stat(x.status) + '</td><td>' + (x.status === 'pending' ? '<button class="tr-btn sm ok" data-rn="' + x.id + '">Approve 10 new pages</button> <button class="tr-btn sm bad" data-rx="' + x.id + '">Reject</button>' : '') + '</td></tr>'; }))) + card('All passports', '<input class="tr-in" id="psq" placeholder="Search name / roll / passport no" style="max-width:320px;margin-bottom:8px">' + tbl(['', 'Name', 'Department', 'Status', ''], pp.map(row), 'ptb'));
      var again = function () { return load().then(function (x) { r = x; draw(x); }); };
      CC.act(el, '[data-pa]', 'pa', function (id, b) { CC.run(b, function () { return TR.rpc('tr_review_passport', { p_id: id, p_approve: true }); }, 'Approved', again); });
      CC.act(el, '[data-pr]', 'pr', function (id, b) { var why = window.prompt('Reject reason?'); if (why === null) return; CC.run(b, function () { return TR.rpc('tr_review_passport', { p_id: id, p_approve: false, p_reason: why }); }, 'Rejected', again); });
      CC.act(el, '[data-rn]', 'rn', function (id, b) { CC.run(b, function () { return TR.rpc('tr_review_renewal', { p_id: id, p_approve: true }); }, 'New booklet issued', again); });
      CC.act(el, '[data-rx]', 'rx', function (id, b) { var why = window.prompt('Reason?'); if (why === null) return; CC.run(b, function () { return TR.rpc('tr_review_renewal', { p_id: id, p_approve: false, p_note: why }); }, 'Rejected', again); });
      $('#psq').oninput = function () { var q = this.value.toLowerCase(); TR.$$('.ptb tr', el).forEach(function (tr, i) { if (i) tr.style.display = tr.textContent.toLowerCase().indexOf(q) >= 0 ? '' : 'none'; }); };
    };
    return load().then(draw);
  } });

  /* ---------- Students ---------- */
  CC.add('students', { t: 'Students', render: function (el) {
    return Promise.all([TR.q('tr_passports').select('*').eq('status', 'approved').order('full_name'), TR.q('tr_applications').select('user_id,tour_id,status'), TR.q('tr_history').select('user_id')]).then(function (r) {
      var apps = {}, hs = {}; (r[1].data || []).forEach(function (a) { if (['submitted', 'under_review', 'approved', 'waitlisted'].indexOf(a.status) >= 0) apps[a.user_id] = (apps[a.user_id] || 0) + 1; }); (r[2].data || []).forEach(function (h) { hs[h.user_id] = (hs[h.user_id] || 0) + 1; });
      var q0 = (location.hash.split('?q=')[1] || ''); q0 = decodeURIComponent(q0);
      el.innerHTML = '<div class="cc-hd"><h2>Students</h2><input class="tr-in" id="sq" placeholder="Search…" value="' + esc(q0) + '" style="max-width:280px"></div>' + card('Passport holders (' + (r[0].data || []).length + ')', tbl(['', 'Name', 'Department', 'Passport', 'Booklet', 'Tours', 'Completed'], (r[0].data || []).map(function (p) { return '<tr><td>' + TR.slot(p.photo_url, 'thumb') + '</td><td><b>' + esc(p.full_name) + '</b><br><small class="tr-mut">' + esc(p.mobile || '') + '</small></td><td>' + esc((TR.dept(p.department_id) || {}).name || '') + '<br><small class="tr-mut">' + esc(p.session || '') + ' · ' + esc(p.roll || '') + '</small></td><td class="mono">' + esc(p.passport_no || '') + '</td><td>' + (p.booklets || 1) + '</td><td>' + (apps[p.user_id] || 0) + '</td><td>' + (hs[p.user_id] || 0) + '</td></tr>'; }), 'stb'));
      var f = function () { var q = $('#sq').value.toLowerCase(); TR.$$('.stb tr', el).forEach(function (tr, i) { if (i) tr.style.display = tr.textContent.toLowerCase().indexOf(q) >= 0 ? '' : 'none'; }); }; $('#sq').oninput = f; f();
    });
  } });

  /* ---------- Embassies (applications + accounts) ---------- */
  CC.add('embassies', { t: 'Embassy Accounts', render: function (el) {
    var load = function () { return Promise.all([TR.q('tr_embassy_apps').select('*').order('created_at', { ascending: false }), TR.q('tr_embassies').select('*'), TR.q('tr_embassy_admins').select('*')]).then(function (r) { return r.map(function (x) { return x.data || []; }); }); };
    var draw = function (r) {
      var apps = r[0], embs = r[1], adm = r[2];
      var off = function (a) { return (a.officials || []).map(function (o) { return '<span class="off" title="' + esc(o.title || '') + '">' + TR.slot(o.photo, 'thumb s') + esc(o.name) + '</span>'; }).join(''); };
      el.innerHTML = '<div class="cc-hd"><h2>Embassy Accounts</h2></div>' + card('Applications from department representatives', tbl(['Embassy', 'Department', 'Representative', 'Officials', 'Status', ''], apps.map(function (a) { return '<tr><td><b>' + esc(a.embassy_name || '') + '</b></td><td>' + esc((TR.dept(a.department_id) || {}).name || '') + '</td><td>' + esc(a.rep_name || '') + '<br><small class="tr-mut">' + esc(a.rep_title || '') + ' · ' + esc(a.phone || '') + '</small></td><td>' + off(a) + '</td><td>' + TR.stat(a.status) + '</td><td>' + (a.status === 'pending' ? '<button class="tr-btn sm ok" data-ea="' + a.id + '">Approve</button> <button class="tr-btn sm bad" data-er="' + a.id + '">Reject</button>' : '<small class="tr-mut">' + esc(a.review_note || '') + '</small>') + '</td></tr>'; }))) +
        card('Embassy accounts', tbl(['Embassy', 'Department', 'Admins', 'Status', ''], embs.map(function (e) { var n = adm.filter(function (a) { return a.embassy_id === e.id; }).length; return '<tr><td><b>' + esc(e.name) + '</b></td><td>' + esc((TR.dept(e.department_id) || {}).name || '') + '</td><td>' + n + '</td><td>' + TR.stat(e.status === 'suspended' ? 'rejected' : 'active') + ' <small>' + esc(e.status || 'active') + '</small></td><td><a class="tr-btn sm" href="#/embassy-admin/' + e.id + '">Open panel</a> ' + (e.status === 'suspended' ? '<button class="tr-btn sm ok" data-su="' + e.id + '|active">Reactivate</button>' : '<button class="tr-btn sm bad" data-su="' + e.id + '|suspended">Suspend</button>') + ' <button class="tr-btn sm" data-as="' + e.id + '">+ Admin</button></td></tr>'; })));
      var again = function () { return Promise.all([load(), TR.loadBase()]).then(function (x) { r = x[0]; draw(x[0]); }); };
      CC.act(el, '[data-ea]', 'ea', function (id, b) { CC.run(b, function () { return TR.rpc('tr_review_embassy_app', { p_id: id, p_action: 'approve' }); }, 'Approved — embassy is active', again); });
      CC.act(el, '[data-er]', 'er', function (id, b) { var why = window.prompt('Reject reason?'); if (why === null) return; CC.run(b, function () { return TR.rpc('tr_review_embassy_app', { p_id: id, p_action: 'reject', p_note: why }); }, 'Rejected', again); });
      CC.act(el, '[data-su]', 'su', function (v, b) { var x = v.split('|'); if (x[1] === 'suspended' && !TR.confirm('Suspend this embassy? Its admins lose access until reactivated.')) return; CC.run(b, function () { return TR.rpc('tr_set_embassy_status', { p_emb: x[0], p_status: x[1] }); }, x[1] === 'active' ? 'Reactivated' : 'Suspended', again); });
      CC.act(el, '[data-as]', 'as', function (id) { var em = window.prompt('User email to make embassy admin'); if (!em) return; TR.rpc('tr_find_user', { p_email: em }).then(function (u) { if (!u) throw new Error('এই ইমেইলে ইউজার নেই'); return TR.q('tr_embassy_admins').insert({ embassy_id: id, user_id: u.id }).then(TR.ok); }).then(function () { TR.toast('Admin assigned'); return again(); }).catch(TR.fail); });
    };
    return load().then(draw);
  } });

  /* ---------- Departments ---------- */
  CC.add('depts', { t: 'Departments', render: function (el) {
    var draw = function () {
      el.innerHTML = '<div class="cc-hd"><h2>Departments</h2></div>' + card('New department (an embassy is created, pending representative)', '<div class="tr-row"><input class="tr-in" id="dnm" placeholder="Department name" style="max-width:280px"><button class="tr-btn pri" id="dadd">Create</button></div>') + card('All departments', tbl(['Department', 'Embassy', 'Public page', ''], TR.depts.map(function (d) { var e = TR.embs.filter(function (x) { return x.department_id === d.id; })[0] || {}; return '<tr><td><b>' + esc(d.name) + '</b></td><td>' + esc(e.name || '—') + '</td><td>' + (e.id ? '<a href="#/embassy/' + e.id + '">view</a>' : '') + '</td><td><button class="tr-btn sm" data-rn="' + d.id + '">Rename</button></td></tr>'; })));
      var again = function () { return TR.loadBase().then(draw); };
      $('#dadd').onclick = function () { var b = this, nm = $('#dnm').value.trim(); CC.run(b, function () { if (!nm) throw new Error('নাম দিন'); return TR.q('tr_departments').insert({ name: nm, slug: nm.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') }).select().single().then(TR.ok).then(function (d) { return TR.q('tr_embassies').insert({ department_id: d.id, name: nm.toUpperCase() + ' EMBASSY', description: 'Official travel embassy of the Department of ' + nm + ', Rajendra College.', status: 'suspended' }).then(TR.ok); }); }, 'Created (embassy stays inactive until its representative applies and you approve)', again); };
      CC.act(el, '[data-rn]', 'rn', function (id) { var d = TR.dept(id), n = window.prompt('Department name', d.name); if (!n) return; TR.q('tr_departments').update({ name: n }).eq('id', id).then(TR.ok).then(again).catch(TR.fail); });
    }; draw();
  } });

  /* ---------- Tours ---------- */
  CC.add('tours', { t: 'Tour Management', render: function (el) {
    var load = function () { return TR.q('tr_tours').select('*').order('created_at', { ascending: false }).then(TR.ok); };
    var draw = function (ts) {
      el.innerHTML = '<div class="cc-hd"><h2>Tour Management</h2><select class="tr-in" id="tf" style="max-width:180px"><option value="">All statuses</option>' + ['draft', 'published', 'completed', 'cancelled'].map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select></div>' + card('Tours (' + ts.length + ')', tbl(['Tour', 'Embassy', 'Date', 'Status', ''], ts.map(function (t) { return '<tr data-s="' + t.status + '"><td><a href="#/manage/' + t.id + '"><b>' + esc(t.title) + '</b></a></td><td>' + esc((TR.emb(t.embassy_id) || {}).name || '') + '</td><td>' + TR.fmt(t.dep_date) + '</td><td>' + TR.stat(t.status) + '</td><td>' + (t.status !== 'cancelled' && t.status !== 'completed' ? '<button class="tr-btn sm bad" data-cx="' + t.id + '">Suspend</button>' : t.status === 'cancelled' ? '<button class="tr-btn sm" data-rs="' + t.id + '">Re-open</button>' : '') + '</td></tr>'; }), 'ttb'));
      $('#tf').onchange = function () { var v = this.value; TR.$$('.ttb tr[data-s]', el).forEach(function (r) { r.style.display = !v || r.dataset.s === v ? '' : 'none'; }); };
      var again = function () { return load().then(draw); };
      CC.act(el, '[data-cx]', 'cx', function (id) { if (!TR.confirm('এই ট্যুর বাতিল/স্থগিত করবেন?')) return; TR.q('tr_tours').update({ status: 'cancelled' }).eq('id', id).then(function () { TR.rpc('tr_log', { p_action: 'tour_cancel', p_target: id }).catch(function () {}); return again(); }); });
      CC.act(el, '[data-rs]', 'rs', function (id) { TR.q('tr_tours').update({ status: 'published' }).eq('id', id).then(again); });
    }; return load().then(draw);
  } });

  /* ---------- Destinations ---------- */
  CC.add('dests', { t: 'Destinations', render: function (el) {
    var load = function () { return TR.q('tr_destinations').select('*').order('created_at', { ascending: false }).then(TR.ok); };
    var draw = function (ds) {
      el.innerHTML = '<div class="cc-hd"><h2>Destinations &amp; stamps</h2><button class="tr-btn gold" id="dnew">+ Add destination</button></div><div class="cc-cards">' + ds.map(function (d) { return '<div class="dcard"><div class="cv" style="' + TR.cover(d) + '"><b>' + esc(d.icon || '') + ' ' + esc(d.name) + '</b></div><div class="bd"><div style="width:62px">' + TR.stamp(d.stamp, d, { date: '' }) + '</div><div class="tr-sm">' + esc(d.district || '') + '<br>' + (d.approved ? TR.stat('approved') : '<span class="tr-pill warn">Pending</span>') + '</div><div class="act">' + (d.approved ? '' : '<button class="tr-btn sm ok" data-da="' + d.id + '">Approve</button>') + '<button class="tr-btn sm" data-ed="' + d.id + '">Edit</button><button class="tr-btn sm bad" data-dd="' + d.id + '">Delete</button></div></div></div>'; }).join('') + '</div>';
      var again = function () { return TR.loadDest && TR.loadDest(true); }; var re = function () { return load().then(draw); };
      $('#dnew').onclick = function () { TR.newDestination(re); };
      CC.act(el, '[data-da]', 'da', function (id) { TR.q('tr_destinations').update({ approved: true }).eq('id', id).then(re); });
      CC.act(el, '[data-dd]', 'dd', function (id) { if (TR.confirm('Delete destination?')) TR.q('tr_destinations').delete().eq('id', id).then(function (x) { if (x.error) TR.fail(x.error); else re(); }); });
      CC.act(el, '[data-ed]', 'ed', function (id) { var d = ds.filter(function (x) { return x.id === id; })[0]; TR.modal('Edit destination', '<label class="tr-f"><span>Name</span><input id="en" value="' + esc(d.name) + '"></label><label class="tr-f"><span>Description</span><textarea id="ex">' + esc(d.description || '') + '</textarea></label><div class="tr-grid2"><label class="tr-f"><span>District</span><input id="ed2" value="' + esc(d.district || '') + '"></label><label class="tr-f"><span>Icon</span><input id="ei" value="' + esc(d.icon || '') + '"></label></div>' + TR.fileField('ec', 'Cover photo (replace)', d.cover_url) + '<button class="tr-btn pri block" id="esv">Save</button>', function (mm, close) { $('#esv', mm).onclick = function () { var b = this; TR.busy(b, function () { var f = $('#ec', mm).files[0]; return (f ? TR.upload(f, 'dest', 1600) : Promise.resolve(d.cover_url)).then(function (u) { return TR.q('tr_destinations').update({ name: $('#en', mm).value, description: $('#ex', mm).value, district: $('#ed2', mm).value, icon: $('#ei', mm).value, cover_url: u }).eq('id', id).then(TR.ok); }).then(function () { close(); return re(); }); }); }; }); });
    }; return load().then(draw);
  } });

  /* ---------- Payments ---------- */
  CC.add('payments', { t: 'Payments', render: function (el) {
    return Promise.all([TR.q('tr_payments').select('*').order('created_at', { ascending: false }).limit(300), TR.q('tr_tours').select('id,title'), TR.q('tr_finances').select('tour_id,kind,amount'), TR.q('tr_passports').select('user_id,full_name')]).then(function (r) {
      var pay = r[0].data || [], tm = {}, pm = {}; (r[1].data || []).forEach(function (t) { tm[t.id] = t; }); (r[3].data || []).forEach(function (p) { pm[p.user_id] = p; }); var fin = r[2].data || [];
      var by = function (s) { return pay.filter(function (p) { return p.status === s; }).reduce(function (a, p) { return a + +p.amount; }, 0); };
      el.innerHTML = '<div class="cc-hd"><h2>Payments</h2></div><div class="tr-kpis"><div class="kpi g"><b>' + TR.money(by('verified')) + '</b><span>Verified</span></div><div class="kpi o"><b>' + TR.money(by('verifying')) + '</b><span>Awaiting verification</span></div><div class="kpi"><b>' + TR.money(sum(fin, 'expense')) + '</b><span>Expenses</span></div><div class="kpi"><b>' + TR.money(sum(fin, 'income') - sum(fin, 'expense')) + '</b><span>Balance</span></div></div>' + card('Recent payments', tbl(['When', 'Student', 'Tour', 'Method / TrxID', 'Amount', 'Status'], pay.map(function (p) { return '<tr><td>' + TR.fmt(p.created_at) + '</td><td>' + esc((pm[p.user_id] || {}).full_name || '') + '</td><td>' + esc((tm[p.tour_id] || {}).title || '') + '</td><td class="tr-sm">' + esc(p.method) + ' · ' + esc(p.trx_id) + '</td><td><b>' + TR.money(p.amount) + '</b></td><td>' + TR.stat(p.status) + '</td></tr>'; }))) + '<p class="tr-mut tr-sm">Payment verification is done by each tour’s Finance team from the tour page.</p>';
    });
  } });

  /* ---------- Notification Center ---------- */
  CC.add('notify', { t: 'Notification Center', render: function (el) {
    var load = function () { return TR.q('tr_activity').select('*').eq('action', 'broadcast').order('created_at', { ascending: false }).limit(15).then(TR.ok); };
    var draw = function (log) {
      el.innerHTML = '<div class="cc-hd"><h2>Notification Center</h2></div>' + card('Send a notification', '<label class="tr-f"><span>Audience</span><select id="na"><option value="holders">All passport holders</option><option value="embassies">Embassy admins</option><option value="all">Everyone</option></select></label><label class="tr-f"><span>Title</span><input id="nt"></label><label class="tr-f"><span>Message</span><textarea id="nb"></textarea></label><label class="tr-f"><span>Link (optional)</span><input id="nl" placeholder="#/tours"></label><button class="tr-btn pri" id="ns">Send</button>') + card('Recently sent', tbl(['When', 'Audience', 'Title', 'Recipients'], log.map(function (a) { var d = a.details || {}; return '<tr><td>' + TR.fmtDT(a.created_at) + '</td><td>' + esc(a.target || '') + '</td><td>' + esc(d.title || '') + '</td><td>' + (d.sent || 0) + '</td></tr>'; })));
      $('#ns').onclick = function () { var b = this; CC.run(b, function () { return TR.rpc('tr_broadcast', { p_title: $('#nt').value, p_body: $('#nb').value, p_audience: $('#na').value, p_link: $('#nl').value || null }).then(function (n) { TR.toast('Sent to ' + n + ' people'); return load().then(draw); }); }); };
    }; return load().then(draw);
  } });

  /* ---------- Gallery & memories ---------- */
  CC.add('gallery', { t: 'Gallery & Memories', render: function (el) {
    var load = function () { return TR.q('tr_gallery').select('*').order('created_at', { ascending: false }).limit(60).then(TR.ok); };
    var draw = function (g) {
      el.innerHTML = '<div class="cc-hd"><h2>Gallery &amp; Memories</h2></div>' + card('Add photo to site gallery', TR.fileField('gf', 'Photo') + '<label class="tr-f"><span>Caption</span><input id="gc"></label><button class="tr-btn pri" id="gadd">Upload</button>') + card('Site gallery', '<div class="cc-cards sm">' + (g.map(function (x) { return '<div class="dcard"><div class="cv" style="background-image:url(\'' + esc(x.url) + '\')"><b>' + esc(x.caption || '') + '</b></div><div class="bd"><button class="tr-btn sm bad" data-dg="' + x.id + '">Delete</button></div></div>'; }).join('') || '<p class="tr-mut">No photos yet.</p>') + '</div>') + card('Student memories awaiting review', '<div id="mq"></div>');
      var re = function () { return load().then(draw); };
      $('#gadd').onclick = function () { var b = this; CC.run(b, function () { var f = $('#gf').files[0]; if (!f) throw new Error('ছবি বাছুন'); return TR.upload(f, 'gallery', 1600).then(function (u) { return TR.q('tr_gallery').insert({ url: u, caption: $('#gc').value }).then(TR.ok); }); }, 'Uploaded', re); };
      CC.act(el, '[data-dg]', 'dg', function (id) { TR.q('tr_gallery').delete().eq('id', id).then(re); });
      if (TR.modQueue) TR.modQueue($('#mq'), null);
    }; return load().then(draw);
  } });

  /* ---------- Analytics ---------- */
  CC.add('analytics', { t: 'Analytics', render: function (el) {
    return Promise.all([TR.q('tr_tours').select('id,title,status,embassy_id'), TR.q('tr_participants').select('tour_id,status'), TR.q('tr_finances').select('tour_id,kind,amount'), TR.q('tr_passports').select('department_id,status'), TR.q('tr_history').select('destination_id')]).then(function (r) {
      var ts = r[0].data || [], parts = r[1].data || [], fin = r[2].data || [], pp = r[3].data || [], hs = r[4].data || [];
      el.innerHTML = '<div class="cc-hd"><h2>Analytics</h2></div><div class="cc-grid"><div class="w">' + card('Passport holders by department', '<div class="chart-box"><canvas id="a1"></canvas></div>') + '</div><div class="w">' + card('Tours by status', '<div class="chart-box"><canvas id="a2"></canvas></div>') + '</div><div class="w wide">' + card('Income vs expense per tour', '<div class="chart-box"><canvas id="a3"></canvas></div>') + '</div></div>';
      var cnt = function (arr, f) { var o = {}; arr.forEach(function (x) { var k = f(x); o[k] = (o[k] || 0) + 1; }); return o; };
      var bd = cnt(pp.filter(function (p) { return p.status === 'approved'; }), function (p) { return (TR.dept(p.department_id) || {}).name || '?'; }), bs = cnt(ts, function (t) { return t.status; });
      CC.chart($('#a1'), { type: 'bar', data: { labels: Object.keys(bd), datasets: [{ label: 'Holders', data: Object.values(bd), backgroundColor: '#174C43', borderRadius: 6, maxBarThickness: 30 }] }, options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } } });
      CC.chart($('#a2'), { type: 'doughnut', data: { labels: Object.keys(bs), datasets: [{ data: Object.values(bs), backgroundColor: ['#D6AD62', '#174C43', '#102B45', '#C94C4C', '#6a7686'], borderWidth: 2 }] }, options: { responsive: true, maintainAspectRatio: false } });
      var rows = ts.filter(function (t) { return sum(fin, 'income', t.id) || sum(fin, 'expense', t.id); });
      CC.chart($('#a3'), { type: 'bar', data: { labels: rows.map(function (t) { return t.title; }), datasets: [{ label: 'Income', data: rows.map(function (t) { return sum(fin, 'income', t.id); }), backgroundColor: '#23845B', borderRadius: 6 }, { label: 'Expense', data: rows.map(function (t) { return sum(fin, 'expense', t.id); }), backgroundColor: '#D6AD62', borderRadius: 6 }] }, options: { responsive: true, maintainAspectRatio: false } });
    });
  } });

  /* ---------- Roles & permissions ---------- */
  var PERMS = [['finance', [['pay.verify', 'Verify payments'], ['ledger.view', 'View ledger']]], ['coordinator', [['seat.manage', 'Manage seats'], ['ticket.confirm', 'Confirm tickets'], ['scan.run', 'Run scanner']]], ['organizer', [['tour.manage', 'Manage tour']]]];
  CC.add('roles', { t: 'Roles & Permissions', render: function (el) {
    var load = function () { return Promise.all([TR.q('tr_role_perms').select('*'), TR.q('tr_admins').select('*')]).then(function (r) { return [r[0].data || [], r[1].data || []]; }); };
    var draw = function (r) {
      var allow = function (ro, pm) { var x = r[0].filter(function (z) { return z.role === ro && z.perm === pm; })[0]; return x ? x.allowed : true; };
      el.innerHTML = '<div class="cc-hd"><h2>Roles &amp; Permissions</h2></div>' + card('Permission matrix (enforced in the database)', '<p class="tr-sm tr-mut">Embassy admins and tour organizers always manage their own tours. Toggle what team roles may do.</p>' + PERMS.map(function (g) { return '<h5 style="margin:12px 0 4px;text-transform:capitalize">' + g[0] + '</h5>' + g[1].map(function (p) { return '<label class="sw"><input type="checkbox" data-pm="' + g[0] + '|' + p[0] + '"' + (allow(g[0], p[0]) ? ' checked' : '') + '><i></i><span>' + p[1] + '</span></label>'; }).join(''); }).join('')) +
        card('Super Admins', (r[1].map(function (a) { return '<div class="tr-row" style="margin-bottom:4px"><span class="tr-sm">' + esc(a.user_id) + '</span><button class="tr-btn sm bad" data-rma="' + a.user_id + '">Remove</button></div>'; }).join('') || '<p class="tr-mut">Site admins from Student Hub are always Super Admins. No extra admins added.</p>') + '<div class="tr-row"><input class="tr-in" id="mem" placeholder="User email" style="max-width:260px"><button class="tr-btn sm pri" id="madd">Add Super Admin</button></div>');
      TR.$$('[data-pm]', el).forEach(function (c) { c.onchange = function () { var x = c.dataset.pm.split('|'); TR.rpc('tr_set_perm', { p_role: x[0], p_perm: x[1], p_allowed: c.checked }).then(function () { TR.toast('Saved'); }).catch(function (e) { c.checked = !c.checked; TR.fail(e); }); }; });
      var again = function () { return load().then(function (x) { r = x; draw(x); }); };
      $('#madd').onclick = function () { var b = this; CC.run(b, function () { return TR.rpc('tr_find_user', { p_email: $('#mem').value }).then(function (u) { if (!u) throw new Error('ইউজার নেই'); return TR.q('tr_admins').insert({ user_id: u.id }).then(TR.ok); }); }, 'Added', again); };
      CC.act(el, '[data-rma]', 'rma', function (id) { TR.q('tr_admins').delete().eq('user_id', id).then(again); });
    }; return load().then(draw);
  } });

  /* ---------- Audit log ---------- */
  CC.add('audit', { t: 'Audit Logs', render: function (el) {
    return TR.q('tr_activity').select('*').order('created_at', { ascending: false }).limit(300).then(TR.ok).then(function (a) {
      var acts = {}; a.forEach(function (x) { acts[x.action] = 1; });
      el.innerHTML = '<div class="cc-hd"><h2>Audit Logs</h2><div class="tr-row"><input class="tr-in" id="lq" placeholder="Search…" style="max-width:220px"><select class="tr-in" id="lf" style="max-width:200px"><option value="">All actions</option>' + Object.keys(acts).sort().map(function (k) { return '<option>' + esc(k) + '</option>'; }).join('') + '</select></div></div>' + card('Last ' + a.length + ' events', tbl(['When', 'Action', 'Target', 'Details'], a.map(function (x) { return '<tr data-a="' + esc(x.action) + '"><td>' + TR.fmtDT(x.created_at) + '</td><td><b>' + esc(x.action) + '</b></td><td class="tr-sm">' + esc(x.target || '') + '</td><td class="tr-sm">' + esc(JSON.stringify(x.details || {})) + '</td></tr>'; }), 'ltb'));
      var f = function () { var q = $('#lq').value.toLowerCase(), v = $('#lf').value; TR.$$('.ltb tr[data-a]', el).forEach(function (r) { r.style.display = (!v || r.dataset.a === v) && r.textContent.toLowerCase().indexOf(q) >= 0 ? '' : 'none'; }); }; $('#lq').oninput = f; $('#lf').onchange = f;
    });
  } });
})();
