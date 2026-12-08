/* Rajendra Campus Travel — 10-page Digital Passport book (config-driven), booklets/renewal, per-tour seal pages. Loaded after tstu.js: replaces its /passport route and cover. */
(function () {
  var $ = TR.$, esc = TR.esc, CAP = 5, uid = 0;
  TR.routes = TR.routes.filter(function (r) { return String(r[0]) !== String(/^\/passport$/); });
  var pc = function () { return TR.cfg.passport; };

  /* ---------- cover ---------- */
  TR.coverSvg = function (c) {
    c = c || pc().cover; var u = 'c' + (++uid), g = c.gold || '#D6AD62';
    var rays = ''; for (var i = 0; i < 16; i++) rays += '<line x1="0" y1="-30" x2="0" y2="-19" transform="rotate(' + (i * 22.5) + ')"/>';
    var emblem = c.emblem ? '<clipPath id="' + u + 'e"><circle r="34"/></clipPath><image href="' + esc(c.emblem) + '" x="-34" y="-34" width="68" height="68" preserveAspectRatio="xMidYMid slice" clip-path="url(#' + u + 'e)"/><circle r="34" fill="none" stroke="url(#' + u + 'g)" stroke-width="1.6"/>'
      : '<circle r="30" fill="none" stroke="url(#' + u + 'g)" stroke-width="1.8"/><circle r="25" fill="none" stroke="url(#' + u + 'g)" stroke-width=".6"/><g stroke="url(#' + u + 'g)" stroke-width="1.2">' + rays + '</g><path d="M0 -17 L4 0 L0 17 L-4 0Z M-17 0 L0 -4 L17 0 L0 4Z" fill="url(#' + u + 'g)"/><circle r="3.2" fill="' + esc(c.bg) + '" stroke="url(#' + u + 'g)" stroke-width="1.2"/>';
    return '<svg viewBox="0 0 300 420" xmlns="http://www.w3.org/2000/svg" class="pp-svg"><defs>' +
      '<linearGradient id="' + u + 'b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + esc(c.bg) + '"/><stop offset="1" stop-color="' + esc(c.bg2 || c.bg) + '"/></linearGradient>' +
      '<linearGradient id="' + u + 'g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3c9"/><stop offset=".45" stop-color="' + esc(g) + '"/><stop offset="1" stop-color="#8f6d2c"/></linearGradient>' +
      '<pattern id="' + u + 't" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.2" r=".7" fill="#fff" opacity=".07"/><circle cx="3.7" cy="3.7" r=".6" fill="#000" opacity=".18"/></pattern>' +
      '<radialGradient id="' + u + 's" cx=".3" cy=".15" r=".95"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient>' +
      '<clipPath id="' + u + 'r"><rect width="300" height="420" rx="14"/></clipPath><clipPath id="' + u + 'l"><circle cx="160" cy="92" r="44"/></clipPath>' +
      '<filter id="' + u + 'f" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="1" stdDeviation=".6" flood-color="#000" flood-opacity=".65"/></filter></defs>' +
      '<g clip-path="url(#' + u + 'r)"><rect width="300" height="420" fill="url(#' + u + 'b)"/>' + (c.img ? '<image href="' + esc(c.img) + '" width="300" height="420" preserveAspectRatio="xMidYMid slice" opacity=".32"/>' : '') + '<rect width="300" height="420" fill="url(#' + u + 't)"/><rect width="300" height="420" fill="url(#' + u + 's)"/>' +
      '<rect width="22" height="420" fill="#000" opacity=".3"/><rect x="21" width="2" height="420" fill="#000" opacity=".42"/><rect x="23" width="1.5" height="420" fill="#fff" opacity=".13"/></g>' +
      '<g fill="none" stroke="url(#' + u + 'g)" filter="url(#' + u + 'f)"><rect x="38" y="20" width="244" height="380" rx="6" stroke-width="1.6"/><rect x="45" y="27" width="230" height="366" rx="4" stroke-width=".7"/></g>' +
      '<g filter="url(#' + u + 'f)"><circle cx="160" cy="92" r="49" fill="url(#' + u + 'g)"/><circle cx="160" cy="92" r="45" fill="#fffdf6"/>' + (c.logo ? '<image href="' + esc(c.logo) + '" x="116" y="48" width="88" height="88" preserveAspectRatio="xMidYMid slice" clip-path="url(#' + u + 'l)"/>' : '') + '<circle cx="160" cy="92" r="45" fill="none" stroke="url(#' + u + 'g)" stroke-width="1.2"/></g>' +
      '<g filter="url(#' + u + 'f)" fill="url(#' + u + 'g)" text-anchor="middle" font-family="Georgia,serif"><text x="160" y="182" font-size="30" letter-spacing="8" font-weight="700">' + esc((c.title || 'PASSPORT').toUpperCase()) + '</text>' +
      '<text x="160" y="206" font-size="12" letter-spacing="5">' + esc((c.college || 'RAJENDRA COLLEGE').toUpperCase()) + '</text><text x="160" y="220" font-size="7" letter-spacing="3" opacity=".85">' + esc(c.sub || '') + '</text></g>' +
      '<g transform="translate(160 288)" filter="url(#' + u + 'f)">' + emblem + '</g>' +
      '<g transform="translate(160 350)" filter="url(#' + u + 'f)" fill="none" stroke="url(#' + u + 'g)" stroke-width="1.3"><rect x="-13" y="-9" width="26" height="18" rx="3.5"/><path d="M-13 -3H13M-13 3H13M-4 -9V9M4 -9V9" stroke-width=".8"/></g>' +
      '<g filter="url(#' + u + 'f)" fill="url(#' + u + 'g)" text-anchor="middle" font-family="Georgia,serif"><text x="160" y="380" font-size="6" letter-spacing=".8" opacity=".9">' + esc(c.note || '') + '</text></g></svg>';
  };
  TR.passportCover = function () { return '<div class="pp-cover" style="margin:0 auto">' + TR.coverSvg() + '</div>'; };

  /* ---------- data ---------- */
  TR.passLoad = function (u) {
    return Promise.all([TR.loadDest(), TR.q('tr_passports').select('*').eq('user_id', u).maybeSingle(), TR.q('tr_applications').select('*').eq('user_id', u).order('created_at'), TR.q('tr_visas').select('*').eq('user_id', u), TR.q('tr_history').select('*').eq('user_id', u), TR.q('tr_tours').select('*'), TR.q('tr_stages').select('id,tour_id,skey'), TR.q('tr_attendance').select('tour_id,stage_id,scanned_at').eq('user_id', u).eq('status', 'ok'), TR.q('tr_achievements').select('*').eq('user_id', u).order('earned_at'), TR.q('tr_memories').select('*').eq('user_id', u).neq('status', 'rejected').order('created_at', { ascending: false }), TR.q('tr_renewals').select('*').eq('user_id', u).order('created_at', { ascending: false })]).then(function (x) {
      var sk = {}; (x[6].data || []).forEach(function (s) { sk[s.id] = s; });
      var tm = {}; (x[5].data || []).forEach(function (t) { tm[t.id] = t; });
      var att = {}; (x[7].data || []).forEach(function (a) { var s = sk[a.stage_id]; if (s) (att[a.tour_id] = att[a.tour_id] || {})[s.skey] = a; });
      var visas = x[3].data || [], hist = x[4].data || [];
      var tours = (x[2].data || []).filter(function (a) { return ['submitted', 'under_review', 'approved', 'waitlisted'].indexOf(a.status) >= 0 && tm[a.tour_id]; }).map(function (a) {
        var t = tm[a.tour_id]; return { app: a, t: t, visa: visas.filter(function (v) { return v.tour_id === t.id; })[0], hist: hist.filter(function (h) { return h.tour_id === t.id; })[0], att: att[t.id] || {}, emb: TR.emb(t.embassy_id) || {}, dest: TR.destOf(t.destination_id) || {} };
      });
      return { p: x[1].data, tours: tours, tm: tm, visas: visas, hist: hist, ach: x[8].data || [], mem: x[9].data || [], ren: x[10].data || [] };
    });
  };
  TR.passMock = function () {
    var d = function (n) { return { name: n, icon: '📍' }; }, e = { name: 'CSE EMBASSY' };
    var mk = function (i, n) { return { t: { id: 't' + i, title: n + ' Study Tour', dep_date: '2026-0' + (i + 1) + '-12' }, visa: i < 4 ? { visa_no: 'VSA-26-00' + i, valid_from: '2026-0' + (i + 1) + '-10', valid_to: '2026-0' + (i + 1) + '-16' } : null, hist: i < 2 ? { cert_no: 'CERT-00' + i, visited_on: '2026-0' + (i + 1) + '-13' } : null, att: i < 3 ? { immigration: {}, arrival: {}, final: i < 2 ? {} : null } : {}, emb: e, dest: d(n) }; };
    return { p: { full_name: 'Sample Student', passport_no: 'RC-2026-0001', department_id: (TR.depts[0] || {}).id, session: '2025-26', roll: '1234', mobile: '01700000000', emergency_name: 'Guardian', emergency_phone: '01800000000', address: 'Faridpur', blood: 'B+', issued_at: new Date().toISOString(), status: 'approved', qr_token: 'preview', booklets: 1 }, tours: ['Cox\'s Bazar', 'Sylhet', 'Sundarbans', 'Bandarban'].map(function (n, i) { return mk(i, n); }), tm: {}, visas: [], hist: [{}, {}], ach: [{ title: 'First Stamp', earned_at: new Date().toISOString() }, { title: 'Explorer', earned_at: new Date().toISOString() }], mem: [], ren: [], mock: true };
  };

  /* ---------- page content ---------- */
  var SEAL = [['visa', 'VISA', '🛂', '#174C43', 'hex'], ['immigration', 'IMMIGRATION', '🛃', '#102A43', 'round'], ['arrival', 'ARRIVAL', '📍', '#7b1d33', 'square'], ['final', 'RETURNED', '🏫', '#92400e', 'round'], ['stamp', 'DESTINATION', '🔖', '#4c1d95', 'hex']];
  TR.passSeals = function (tr) {
    return SEAL.map(function (s) {
      var done = s[0] === 'visa' ? !!tr.visa : s[0] === 'stamp' ? !!tr.hist : !!tr.att[s[0]], date = s[0] === 'visa' ? tr.visa && tr.visa.issued_at : s[0] === 'stamp' ? tr.hist && tr.hist.visited_on : tr.att[s[0]] && tr.att[s[0]].scanned_at;
      return { k: s[0], label: s[1], done: done, html: done ? TR.stamp({ top: s[1], bottom: (tr.emb.name || 'CAMPUS TRAVEL').replace(/ EMBASSY$/, ''), icon: s[2], color: s[3], shape: s[4] }, tr.dest, { date: date ? TR.fmt(date, { day: 'numeric', month: 'short', year: '2-digit' }) : '', rot: [-7, 4, -3, 6, -5][SEAL.indexOf(s)], sub: tr.dest.name || '' }) : '' };
    });
  };
  var mrz = function (p) { var n = String(p.full_name || '').toUpperCase().replace(/[^A-Z ]/g, '').trim().replace(/ +/g, '<'); return ('P&lt;BGD' + n + '<<<<<<<<<<<<<<<<<<<<<<<<<<<<<').slice(0, 44) + '<br>' + (String(p.passport_no || 'PENDING').replace(/[^A-Z0-9]/gi, '').toUpperCase() + '<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<<').slice(0, 44); };
  var row = function (k, v) { return '<div class="r"><dt>' + k + '</dt><dd>' + (v == null || v === '' ? '—' : v) + '</dd></div>'; };
  var empty = function (m) { return '<p class="emp">' + m + '</p>'; };
  var PG = [
    function (c) { var p = c.p, d = TR.dept(p.department_id) || {}; return '<div class="idg"><div class="ph">' + TR.slot(p.photo_url, 'ph-i', '') + (p.photo_url ? '' : '<i>👤</i>') + '</div><dl>' + row('Surname / Name', esc(p.full_name)) + row('Passport No.', '<b class="mono">' + esc(p.passport_no || 'PENDING') + '</b>') + row('Department', esc(d.name || '')) + row('Session', esc(p.session)) + row('Nationality', 'Rajendrian') + row('Issued', TR.fmt(p.issued_at)) + '</dl></div><div class="qrw">' + (p.qr_token ? TR.qrImg(p.qr_token, 220) : '') + '<span>Scan to verify</span></div><div class="mrz">' + mrz(p) + '</div>'; },
    function (c) { var p = c.p; return '<dl class="lst">' + row('Student ID / Roll', esc(p.roll)) + row('Session', esc(p.session)) + row('Department', esc((TR.dept(p.department_id) || {}).name)) + row('Mobile', esc(p.mobile)) + row('Email', esc(c.mock ? 'student@example.com' : (TR.user && TR.user.email) || '')) + row('Blood group', esc(p.blood)) + row('Address', esc(p.address)) + '</dl><h5>Emergency contact</h5><dl class="lst">' + row('Name', esc(p.emergency_name)) + row('Phone', esc(p.emergency_phone)) + '</dl>'; },
    function (c) { var p = c.p, used = c.tours.length, b = p.booklets || 1; return '<div class="auth"><div class="seal ok">✔</div><h3>Authorized to travel</h3><p>The holder is authorized to join <b>Rajendra College Campus Tours</b> organised by the department embassies, subject to visa approval, payment verification and a confirmed ticket.</p></div><dl class="lst">' + row('Status', p.status === 'approved' ? '<b style="color:#23845B">VERIFIED</b>' : esc(p.status)) + row('Issued', TR.fmt(p.issued_at)) + row('Booklet', 'No. ' + b + ' (10 pages)') + row('Tour pages used', Math.min(used, b * CAP) + ' / ' + b * CAP) + '</dl><small class="fine">Fictional, entertainment-themed travel document of Rajendra College. Not an official government document.</small>'; },
    function (c) { var vs = c.tours.filter(function (t) { return t.visa; }); return vs.length ? vs.map(function (t) { return '<div class="vrow"><div class="vs">' + TR.passSeals(t)[0].html + '</div><div><b>' + esc(t.t.title) + '</b><small>' + esc(t.emb.name || '') + '</small><small class="mono">' + esc(t.visa.visa_no) + '</small><small>Valid ' + TR.fmt(t.visa.valid_from) + ' – ' + TR.fmt(t.visa.valid_to) + '</small>' + (c.mock ? '' : '<button class="tr-btn sm" data-v="' + t.visa.id + '">⬇ Visa PDF</button>') + '</div></div>'; }).join('') : empty('Visa seals appear here when an embassy approves your tour application.'); },
    function (c) { return c.tours.length ? '<ol class="tl">' + c.tours.map(function (t) { var s = t.hist ? 'Completed' : t.visa ? 'Visa approved' : 'Application ' + esc(t.app.status || 'pending'); return '<li class="' + (t.hist ? 'done' : '') + '"><b>' + esc(t.t.title) + '</b><small>' + esc(t.dest.name || '') + ' · ' + TR.fmt(t.t.dep_date) + '</small><em>' + s + '</em></li>'; }).join('') + '</ol>' : empty('Your tours will be listed here.'); },
    function (c) { return c.tours.length ? c.tours.map(function (t) { return '<div class="srow"><div class="sh"><b>' + esc(t.t.title) + '</b><small>' + esc(t.emb.name || '') + '</small></div><div class="ss">' + TR.passSeals(t).map(function (s) { return '<div class="sl ' + (s.done ? 'on' : '') + '">' + (s.done ? s.html : '<span>' + s.label + '</span>') + '</div>'; }).join('') + '</div></div>'; }).join('') : empty('One row per tour — visa, immigration, arrival, return and destination seals collect here.'); },
    function (c) { var ph = c.mem.filter(function (m) { return m.kind === 'photo' && m.url; }).slice(0, 6); return ph.length ? '<div class="mg">' + ph.map(function (m) { return '<figure>' + TR.slot(m.url, 'mi') + '<figcaption>' + esc(m.title || '') + '</figcaption></figure>'; }).join('') + '</div>' : empty('Photos you share from your tours are kept on this page.'); },
    function (c) { return c.ach.length ? '<div class="badges">' + c.ach.map(function (z) { return '<div class="bdg"><i>🏅</i><b>' + esc(z.title) + '</b><small>' + TR.fmt(z.earned_at) + '</small></div>'; }).join('') + '</div>' : empty('Badges unlock as you complete tours and visit new destinations.'); },
    function (c) { var hs = c.tours.filter(function (t) { return t.hist; }); return hs.length ? hs.map(function (t) { return '<div class="vrow"><div class="vs cert">🎓</div><div><b>' + esc(t.t.title) + '</b><small>' + esc(t.dest.name || '') + ' · ' + TR.fmt(t.hist.visited_on) + '</small><small class="mono">' + esc(t.hist.cert_no) + '</small>' + (c.mock ? '' : '<button class="tr-btn sm" data-c="' + t.hist.id + '">⬇ Certificate</button>') + '</div></div>'; }).join('') : empty('Completion certificates are issued after a verified tour.'); },
    function (c) {
      var p = c.p, b = p.booklets || 1, used = c.tours.length, full = used >= b * CAP, pend = c.ren.filter(function (r) { return r.status === 'pending'; })[0], dests = {}; c.tours.forEach(function (t) { if (t.hist && t.t.destination_id) dests[t.t.destination_id] = 1; });
      var seals = c.tours.reduce(function (a, t) { return a + TR.passSeals(t).filter(function (s) { return s.done; }).length; }, 0);
      return '<div class="sum"><div><b>' + c.tours.length + '</b><span>Tours</span></div><div><b>' + c.tours.filter(function (t) { return t.hist; }).length + '</b><span>Completed</span></div><div><b>' + Object.keys(dests).length + '</b><span>Destinations</span></div><div><b>' + seals + '</b><span>Seals</span></div></div><div class="cap"><div class="bar"><i style="width:' + Math.min(100, used / (b * CAP) * 100) + '%"></i></div><small>' + Math.min(used, b * CAP) + ' of ' + b * CAP + ' tour pages used · booklet ' + b + '</small></div>' +
        (c.mock ? '' : full ? (pend ? '<div class="tr-note warn">Renewal request is under review by the Super Admin.</div>' : '<div class="tr-note warn">Your booklet is full. Apply for a fresh 10-page booklet.</div><button class="tr-btn gold block" id="renew">Apply for renewal</button>') : '<small class="fine">When all tour pages are used you can apply for a new 10-page booklet.</small>') + '<div class="sig">Authorized · Rajendra College Campus Travel</div>';
    }
  ];
  TR.passPage = function (n, c, cfg) {
    cfg = cfg || pc(); var pg = cfg.pages[n - 1] || {}, pp = cfg.paper, wm = cfg.wm, style = '--pbg:' + esc(pp.bg) + ';--pbg2:' + esc(pp.bg2) + ';';
    if (pg.bg) style += /^(https?:|data:|\.\.?\/)/.test(pg.bg) ? "background-image:url('" + esc(pg.bg) + "');background-size:cover;" : 'background:' + esc(pg.bg) + ';';
    var wmurl = wm.url || cfg.cover.logo;
    return '<div class="pgc' + (pp.texture ? ' tx' : '') + '" style="' + style + '" data-pn="' + n + '">' + (wm.on && pg.wm !== 0 && wmurl ? '<i class="wm" style="background-image:url(\'' + esc(wmurl) + '\');opacity:' + wm.opacity + ';background-size:' + wm.size + '%"></i>' : '') + '<header class="ph"><span class="pn">' + ('0' + n).slice(-2) + '</span><b>' + esc(pg.title || TR.PASS_PAGES[n - 1]) + '</b><span>RAJENDRA COLLEGE</span></header><div class="pb">' + PG[n - 1](c) + '</div><footer class="pf">' + n + '</footer></div>';
  };
  var vars = function (cfg) { var p = cfg.paper; return '--pink:' + esc(p.ink) + ';--pac:' + esc(p.accent) + ';--pfont:\'' + esc(p.font) + '\',Georgia,serif;'; };

  /* ---------- book (cover → spreads → back) ---------- */
  TR.passBook = function (root, c, o) {
    o = o || {}; var cfg = o.cfg || pc(); TR.fontLink(cfg.paper.font);
    var pages = cfg.pages.filter(function (p) { return p.on !== 0; }).map(function (p) { return p.n; });
    var wide = function () { return o.view ? o.view !== 'single' : window.innerWidth >= 900; };
    var pos = o.start != null ? o.start : -1, dir = 1, N = pages.length;
    var draw = function (anim) {
      var w = wide(), h = '';
      if (pos < 0) h = '<div class="bkc" id="bkc"><div class="pp-cover">' + TR.coverSvg(cfg.cover) + '</div><button class="tr-btn gold lg">Open passport</button></div>';
      else if (pos >= (w ? Math.ceil((N + 1) / 2) : N)) h = '<div class="bkc back"><div class="pp-cover">' + TR.coverSvg(Object.assign({}, cfg.cover, { title: 'THANK YOU', note: cfg.cover.note })).replace(/>THANK YOU</, '>THANK YOU<') + '</div><button class="tr-btn" id="bkr">↺ Back to start</button></div>';
      else if (w) {
        var L = pos === 0 ? null : pages[pos * 2 - 1], R = pages[pos * 2] || null; /* spread 0: [inside cover | page1] */
        var half = function (n, cls) { return '<div class="half ' + cls + (anim === cls ? ' turn' + (dir > 0 ? 'f' : 'b') : '') + '">' + (n ? TR.passPage(n, c, cfg) : '<div class="pgc blank tx" style="--pbg:' + esc(cfg.paper.bg) + ';--pbg2:' + esc(cfg.paper.bg2) + '"><i class="wm" style="background-image:url(\'' + esc(cfg.wm.url || cfg.cover.logo) + '\');opacity:' + (cfg.wm.opacity * 1.4) + ';background-size:' + cfg.wm.size + '%"></i><div class="ins"><b>RAJENDRA COLLEGE</b><small>Campus Travel · Digital Passport</small></div></div>') + '</div>'; };
        h = '<div class="spread">' + half(L, 'l') + '<span class="spine"></span>' + half(R, 'r') + '</div>';
      } else h = '<div class="single"><div class="half r' + (anim ? ' turn' + (dir > 0 ? 'f' : 'b') : '') + '">' + TR.passPage(pages[pos], c, cfg) + '</div></div>';
      var total = w ? Math.ceil((N + 1) / 2) : N;
      root.innerHTML = '<div class="bookx" style="' + vars(cfg) + '">' + h + (pos >= 0 && pos < total ? '<div class="bk-nav"><button class="tr-btn" id="pgp">← Prev</button><span class="pg">' + (w ? (pos === 0 ? 'Cover · 1' : (pos * 2) + ' · ' + (pos * 2 + 1 <= N ? pos * 2 + 1 : 'back')) : (pages[pos] + ' / ' + N)) + '</span><button class="tr-btn" id="pgn">Next →</button></div>' : '') + '</div>';
      var b = $('#bkc', root); if (b) b.onclick = function () { b.classList.add('open'); setTimeout(function () { pos = 0; dir = 1; draw('r'); }, 520); };
      var go = function (d) { var t = w ? Math.ceil((N + 1) / 2) : N, np = pos + d; if (np < -1 || np > t) return; dir = d; pos = np; draw(d > 0 ? 'r' : 'l'); }, pp = $('#pgp', root), pn = $('#pgn', root), br = $('#bkr', root);
      if (pp) pp.onclick = function () { go(-1); }; if (pn) pn.onclick = function () { go(1); }; if (br) br.onclick = function () { pos = -1; draw(); };
      var el = $('.bookx', root), sx = null; if (el && !root.__sw) { root.__sw = 1; root.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true }); root.addEventListener('touchend', function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 60 && pos >= 0) go(dx < 0 ? 1 : -1); }); }
      if (o.onDraw) o.onDraw(root, c);
    };
    root.__go = function (n) { pos = n; draw(); }; root.__pos = function () { return pos; }; draw();
  };

  /* ---------- application form ---------- */
  var form = function (p) {
    p = p || {}; var v = function (k) { return esc(p[k] || ''); };
    return '<label class="tr-f"><span>Full name *</span><input id="pn" value="' + esc(p.full_name || TR.name()) + '"></label>' + TR.fileField('pf', 'Profile photograph *', p.photo_url) +
      '<div class="tr-grid2"><label class="tr-f"><span>Department *</span><select id="pd"><option value="">Select…</option>' + TR.depts.map(function (d) { return '<option value="' + d.id + '"' + (p.department_id === d.id ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="tr-f"><span>Session *</span><input id="ps" placeholder="2025-26" value="' + v('session') + '"></label><label class="tr-f"><span>Student ID / Roll *</span><input id="pr" value="' + v('roll') + '"></label><label class="tr-f"><span>Mobile number *</span><input id="pm" type="tel" value="' + v('mobile') + '"></label>' +
      '<label class="tr-f"><span>Emergency contact name *</span><input id="pen" value="' + v('emergency_name') + '"></label><label class="tr-f"><span>Emergency contact phone *</span><input id="pep" type="tel" value="' + v('emergency_phone') + '"></label><label class="tr-f"><span>Blood group</span><input id="pbl" placeholder="B+" value="' + v('blood') + '"></label><label class="tr-f"><span>Address</span><input id="pad" value="' + v('address') + '"></label></div>';
  };
  var read = function (cur) {
    var v = function (i) { return $('#' + i).value.trim(); };
    if (!v('pn') || !v('pd') || !v('ps') || !v('pr') || !v('pm') || !v('pen') || !v('pep')) throw new Error('সব * ঘর পূরণ করুন');
    var f = $('#pf').files[0]; if (!f && !(cur && cur.photo_url)) throw new Error('একটি ছবি দিন');
    return (f ? TR.upload(f, 'passport', 600) : Promise.resolve(cur.photo_url)).then(function (url) { return { user_id: TR.user.id, full_name: v('pn'), photo_url: url, department_id: v('pd'), session: v('ps'), roll: v('pr'), mobile: v('pm'), emergency_name: v('pen'), emergency_phone: v('pep'), blood: v('pbl'), address: v('pad') }; });
  };
  TR.identityPage = function (p) { return '<div class="bookx" style="' + vars(pc()) + '"><div class="single"><div class="half r">' + TR.passPage(1, { p: p, tours: [], ach: [], mem: [], ren: [] }) + '</div></div></div>'; };

  TR.route(/^\/passport$/, function (m, app, alive) {
    if (TR.need(app)) return;
    return TR.q('tr_passports').select('*').eq('user_id', TR.user.id).maybeSingle().then(function (r) {
      if (!alive()) return; var p = r.data; TR.passport = p;
      if (!p || p.status === 'rejected') {
        app.innerHTML = '<div class="tr-narrow"><div class="tr-card"><div class="tr-eyebrow">Passport Authority · Rajendra College</div><h2>' + (p ? 'Update &amp; re-apply' : 'Apply for your Campus Passport') + '</h2>' + (p ? '<div class="tr-note bad" style="margin-bottom:10px">Rejected: ' + esc(p.reject_reason || 'please correct your details') + '</div>' : '<p class="tr-mut tr-sm">Every student gets a Campus Passport — a 10-page booklet. The main admin verifies your application.</p>') + form(p) + '<button class="tr-btn pri block" id="ps1">' + (p ? 'Re-submit' : 'Submit application') + '</button></div></div>';
        $('#ps1').onclick = function () { var b = this; TR.busy(b, function () { return Promise.resolve(read(p)).then(function (row) { return p ? TR.q('tr_passports').update(row).eq('id', p.id).then(TR.ok) : TR.q('tr_passports').insert(row).then(TR.ok); }).then(function () { TR.toast('আবেদন জমা হয়েছে'); TR.render(); }); }); };
        return;
      }
      if (p.status === 'pending') { app.innerHTML = '<div class="tr-narrow"><div class="tr-card" style="text-align:center"><div style="font-size:44px">⏳</div><h2>Application under review</h2><p class="tr-mut">The main admin will verify your details. You will get a notification when your passport is ready.</p></div></div>'; return; }
      var booklet = +sessionStorage.getItem('tr_bk') || 0;
      var show = function (c) {
        var b = p.booklets || 1; if (!booklet || booklet > b) booklet = b;
        var bc = Object.assign({}, c, { tours: c.tours.slice((booklet - 1) * CAP, booklet * CAP) });
        app.innerHTML = '<div class="tr-wrap pbk"><div class="tr-row" style="justify-content:space-between;margin-bottom:12px"><div><div class="tr-eyebrow">Digital passport</div><h1 style="margin:0">My Passport</h1></div><div class="tr-row">' + (b > 1 ? '<select class="tr-in" id="bks">' + Array.apply(null, Array(b)).map(function (z, i) { return '<option value="' + (i + 1) + '"' + (i + 1 === booklet ? ' selected' : '') + '>Booklet ' + (i + 1) + '</option>'; }).join('') + '</select>' : '') + '<button class="tr-btn gold" id="dl">⬇ Download PDF</button></div></div><div id="bk"></div></div>';
        if ($('#bks')) $('#bks').onchange = function () { booklet = +this.value; sessionStorage.setItem('tr_bk', booklet); show(c); };
        $('#dl').onclick = function () { var bt = this; TR.busy(bt, function () { return TR.pdf.passport(p, c.hist, c.tm, TR.destOf); }); };
        TR.passBook($('#bk'), bc, { onDraw: function (root) {
          TR.$$('[data-v]', root).forEach(function (bt) { bt.onclick = function () { var t = bc.tours.filter(function (z) { return z.visa && z.visa.id === bt.dataset.v; })[0]; TR.pdf.visa(p, t.visa, t.t, t.emb, t.dest).catch(TR.fail); }; });
          TR.$$('[data-c]', root).forEach(function (bt) { bt.onclick = function () { var t = bc.tours.filter(function (z) { return z.hist && z.hist.id === bt.dataset.c; })[0]; TR.pdf.certificate(p, t.hist, t.t, t.emb, t.dest).catch(TR.fail); }; });
          var rn = $('#renew', root); if (rn) rn.onclick = function () { var note = window.prompt('Note for the admin (optional)'); if (note === null) return; TR.busy(rn, function () { return TR.rpc('tr_request_renewal', { p_note: note }).then(function () { TR.toast('Renewal আবেদন জমা হয়েছে'); TR.render(); }); }); };
        } });
      };
      return TR.passLoad(TR.user.id).then(function (c) { if (alive()) { c.p = p; show(c); } });
    });
  });
})();
