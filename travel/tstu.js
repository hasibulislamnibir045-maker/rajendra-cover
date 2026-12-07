/* Student side: passport, dashboard, tour page (apply / visa / payment / ticket / journey / live progress), notifications */
(function () {
  var $ = TR.$, esc = TR.esc;
  var pageRoot = function (h) { return '<div class="tr-wrap">' + h + '</div>'; };

  /* ================= PASSPORT ================= */
  var passForm = function (p) {
    p = p || {};
    return '<label class="tr-f"><span>Full name *</span><input id="pn" value="' + esc(p.full_name || TR.name()) + '"></label>' +
      TR.fileField('pf', 'Profile photograph *', p.photo_url) +
      '<div class="tr-grid2"><label class="tr-f"><span>Department *</span><select id="pd"><option value="">Select…</option>' + TR.depts.map(function (d) { return '<option value="' + d.id + '"' + (p.department_id === d.id ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select></label>' +
      '<label class="tr-f"><span>Session *</span><input id="ps" placeholder="2025-26" value="' + esc(p.session || '') + '"></label>' +
      '<label class="tr-f"><span>Student ID / Roll *</span><input id="pr" value="' + esc(p.roll || '') + '"></label><label class="tr-f"><span>Mobile number *</span><input id="pm" type="tel" value="' + esc(p.mobile || '') + '"></label></div>';
  };
  var readPass = function (cur) {
    var v = function (i) { return $('#' + i).value.trim(); };
    if (!v('pn') || !v('pd') || !v('ps') || !v('pr') || !v('pm')) throw new Error('সব ঘর পূরণ করুন');
    var f = $('#pf').files[0]; if (!f && !(cur && cur.photo_url)) throw new Error('একটি ছবি দিন');
    return (f ? TR.upload(f, 'passport', 600) : Promise.resolve(cur.photo_url)).then(function (url) {
      return { user_id: TR.user.id, full_name: v('pn'), photo_url: url, department_id: v('pd'), session: v('ps'), roll: v('pr'), mobile: v('pm') };
    });
  };
  TR.coverSvg = function () {
    var rays = ''; for (var i = 0; i < 16; i++) rays += '<line x1="0" y1="-52" x2="0" y2="-34" transform="rotate(' + (i * 22.5) + ')"/>';
    var lau = function (sx) { var o = ''; for (var i = 0; i < 9; i++) { var a = 18 + i * 17; o += '<ellipse cx="0" cy="0" rx="3.6" ry="9" transform="scale(' + sx + ',1) rotate(' + (-a) + ') translate(0,-62) rotate(-28)"/>'; } return o; };
    return '<svg viewBox="0 0 300 420" xmlns="http://www.w3.org/2000/svg" class="pp-svg"><defs>' +
      '<linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#17395c"/><stop offset=".55" stop-color="#102A43"/><stop offset="1" stop-color="#0a1d30"/></linearGradient>' +
      '<linearGradient id="gf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1dca0"/><stop offset=".45" stop-color="#C6A15B"/><stop offset="1" stop-color="#8f6d2c"/></linearGradient>' +
      '<pattern id="lt" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="none"/><circle cx="1.5" cy="1.5" r=".8" fill="#ffffff" opacity=".07"/><circle cx="4.5" cy="4.5" r=".7" fill="#000" opacity=".16"/></pattern>' +
      '<radialGradient id="sh" cx=".3" cy=".2" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></radialGradient>' +
      '<filter id="em" x="-5%" y="-5%" width="110%" height="110%"><feDropShadow dx="0" dy="1" stdDeviation=".5" flood-color="#000" flood-opacity=".6"/></filter></defs>' +
      '<rect width="300" height="420" rx="14" fill="url(#lg)"/><rect width="300" height="420" rx="14" fill="url(#lt)"/><rect width="300" height="420" rx="14" fill="url(#sh)"/>' +
      '<rect x="0" y="0" width="22" height="420" rx="14" fill="#000" opacity=".28"/><rect x="21" y="0" width="2" height="420" fill="#000" opacity=".4"/><rect x="23" y="0" width="1.5" height="420" fill="#fff" opacity=".12"/>' +
      '<g fill="none" stroke="url(#gf)" filter="url(#em)"><rect x="38" y="20" width="244" height="380" rx="6" stroke-width="1.6"/><rect x="45" y="27" width="230" height="366" rx="4" stroke-width=".7"/></g>' +
      '<g filter="url(#em)" fill="url(#gf)" text-anchor="middle" font-family="Georgia,serif">' +
      '<text x="160" y="62" font-size="11" letter-spacing="5">RAJENDRA COLLEGE</text><text x="160" y="77" font-size="7.5" letter-spacing="3" opacity=".85">FARIDPUR · BANGLADESH</text>' +
      '<text x="160" y="118" font-size="26" letter-spacing="7" font-weight="700">CAMPUS</text><text x="160" y="146" font-size="26" letter-spacing="7" font-weight="700">PASSPORT</text>' +
      '<text x="160" y="164" font-size="8" letter-spacing="3.5" opacity=".9">PASSEPORT · PASAPORTE · پاسپورٹ</text></g>' +
      '<g transform="translate(160 255)" filter="url(#em)"><g fill="url(#gf)">' + lau(1) + lau(-1) + '</g>' +
      '<circle r="31" fill="none" stroke="url(#gf)" stroke-width="2"/><circle r="26" fill="none" stroke="url(#gf)" stroke-width=".7"/><g stroke="url(#gf)" stroke-width="1.4">' + rays + '</g>' +
      '<path d="M0 -30 L6 0 L0 30 L-6 0Z M-30 0 L0 -6 L30 0 L0 6Z" fill="url(#gf)" opacity=".95"/><circle r="4.5" fill="#102A43" stroke="url(#gf)" stroke-width="1.5"/></g>' +
      '<g filter="url(#em)" fill="url(#gf)" text-anchor="middle" font-family="Georgia,serif"><text x="160" y="337" font-size="7.5" letter-spacing="3" opacity=".9">EVERY JOURNEY DESERVES A STAMP</text></g>' +
      '<g transform="translate(160 365)" filter="url(#em)" fill="none" stroke="url(#gf)" stroke-width="1.5"><rect x="-14" y="-10" width="28" height="20" rx="4"/><path d="M-14 -3H14M-14 3H14M-4 -10V10M4 -10V10" stroke-width=".9"/><circle cx="0" cy="0" r="3.2" fill="url(#gf)" stroke="none" opacity=".0"/></g>' +
      '</svg>';
  };
  TR.passportCover = function () { return '<div class="pp-cover" style="margin:0 auto">' + TR.coverSvg() + '</div>'; };
  TR.identityPage = function (p) {
    var d = TR.dept(p.department_id) || {};
    return '<div class="pp-page"><div class="pp-hd"><span>RAJENDRA COLLEGE</span><span>CAMPUS PASSPORT</span></div><div class="pp-id"><div class="ph" style="' + (p.photo_url ? 'background-image:url(' + esc(p.photo_url) + ')' : '') + '">' + (p.photo_url ? '' : '👤') + '</div><dl>' +
      '<dt>Name</dt><dd>' + esc(p.full_name) + '</dd><dt>Department</dt><dd>' + esc(d.name || '') + '</dd><dt>Session</dt><dd>' + esc(p.session) + '</dd><dt>Roll</dt><dd>' + esc(p.roll) + '</dd><dt>Issued</dt><dd>' + TR.fmt(p.issued_at) + '</dd><dt>Status</dt><dd>' + (p.status === 'approved' ? '✔ VERIFIED' : esc(p.status)) + '</dd></dl></div>' +
      '<div class="pp-no">' + esc(p.passport_no || 'PENDING') + '</div>' + (p.qr_token ? '<div style="position:relative;z-index:1">' + TR.qrImg(p.qr_token, 260) + '</div>' : '') +
      '<p style="position:relative;z-index:1;font-size:10.5px;color:#8a7338;margin:10px 0 0">Fictional, entertainment-themed Campus Passport. Not an official government document.</p></div>';
  };
  TR.route(/^\/passport$/, function (m, app, alive) {
    if (TR.need(app)) return;
    return TR.q('tr_passports').select('*').eq('user_id', TR.user.id).maybeSingle().then(function (r) {
      if (!alive()) return; var p = r.data; TR.passport = p;
      if (!p || p.status === 'rejected') {
        app.innerHTML = '<div class="tr-narrow"><div class="tr-card"><div class="tr-eyebrow">Passport Authority · Rajendra College</div><h2>' + (p ? 'Update &amp; re-apply' : 'Apply for your Campus Passport') + '</h2>' + (p ? '<div class="tr-note bad" style="margin-bottom:10px">Rejected: ' + esc(p.reject_reason || 'please correct your details') + '</div>' : '<p class="tr-mut tr-sm">Every student has one permanent Campus Passport. The main admin verifies your application.</p>') + passForm(p) + '<button class="tr-btn pri block" id="ps1">' + (p ? 'Re-submit' : 'Submit application') + '</button></div></div>';
        $('#ps1').onclick = function () { var b = this; TR.busy(b, function () { return Promise.resolve(readPass(p)).then(function (row) { return p ? TR.q('tr_passports').update(row).eq('id', p.id).then(TR.ok) : TR.q('tr_passports').insert(row).then(TR.ok); }).then(function () { TR.toast('আবেদন জমা হয়েছে'); TR.render(); }); }); };
        return;
      }
      if (p.status === 'pending') { app.innerHTML = '<div class="tr-narrow"><div class="tr-card" style="text-align:center"><div style="font-size:44px">⏳</div><h2>Application under review</h2><p class="tr-mut">The main admin will verify your details. You will get a notification when your passport is ready.</p></div><div style="margin-top:14px">' + TR.identityPage(p) + '</div></div>'; return; }
      return Promise.all([TR.q('tr_history').select('*').eq('user_id', TR.user.id).order('visited_on', { ascending: false }).then(TR.ok), TR.q('tr_visas').select('*').eq('user_id', TR.user.id).order('issued_at', { ascending: false }).then(TR.ok), TR.q('tr_tours').select('*').then(TR.ok), TR.loadDest(), TR.q('tr_achievements').select('*').eq('user_id', TR.user.id).order('earned_at').then(TR.ok)]).then(function (x) {
        if (!alive()) return; var hist = x[0] || [], visas = x[1] || [], tm = {}; (x[2] || []).forEach(function (t) { tm[t.id] = t; });
        var tabs = ['Identity Page', 'Visas & Permits', 'Destination Stamps', 'Travel History', 'Achievements'], cur = 0, dirBack = false, ach = x[4] || [];
        var draw = function () {
          var body = [
            TR.identityPage(p),
            '<div class="pp-page">' + (visas.length ? visas.map(function (v) { var t = tm[v.tour_id] || {}; return '<div class="tr-card" style="background:#fffdf5"><div class="tr-row" style="justify-content:space-between"><div><b>' + esc(t.title || 'Tour') + '</b><br><small class="tr-mut">' + esc(v.visa_no) + ' · valid ' + TR.fmt(v.valid_from) + ' – ' + TR.fmt(v.valid_to) + '</small></div><button class="tr-btn sm" data-v="' + v.id + '">⬇ Visa PDF</button></div></div>'; }).join('') : '<p class="tr-mut" style="position:relative;z-index:1">No visas yet. Apply to a tour to get one.</p>') + '</div>',
            '<div class="pp-page">' + (hist.length ? '<div class="stamps">' + hist.map(function (h, i) { var d = TR.destOf(h.destination_id) || {}; return '<div class="stamp-cell">' + TR.stamp(h.stamp, d, { date: TR.fmt(h.visited_on, { day: 'numeric', month: 'short', year: 'numeric' }), rot: [-6, 5, -3, 8][i % 4], sub: (TR.emb((tm[h.tour_id] || {}).embassy_id) || {}).name }) + '<small>' + esc(d.name || '') + '</small></div>'; }).join('') + '</div>' : '<p class="tr-mut" style="position:relative;z-index:1">Your stamps will appear here after you complete a verified tour.</p>') + '</div>',
            '<div class="pp-page">' + (hist.length ? hist.map(function (h) { var t = tm[h.tour_id] || {}, d = TR.destOf(h.destination_id) || {}; return '<div class="tr-card" style="background:#fffdf5"><div class="tr-row" style="justify-content:space-between"><div><b>' + esc(t.title || 'Tour') + '</b><br><small class="tr-mut">' + esc(d.name || '') + ' · visited ' + TR.fmt(h.visited_on) + ' · ' + esc(h.cert_no) + '</small></div><button class="tr-btn sm" data-c="' + h.id + '">⬇ Certificate</button></div></div>'; }).join('') : '<p class="tr-mut" style="position:relative;z-index:1">No completed journeys yet.</p>') + '</div>',
            '<div class="pp-page">' + (ach.length ? '<div class="badges">' + ach.map(function (z) { return '<div class="bdg"><i>🏅</i><b>' + esc(z.title) + '</b><small>' + TR.fmt(z.earned_at) + '</small></div>'; }).join('') + '</div>' : '<p class="tr-mut" style="position:relative;z-index:1">Badges unlock as you complete tours and visit new destinations.</p>') + '</div>'][cur];
          $('#ppb').innerHTML = '<div class="leaf' + (dirBack ? ' back' : '') + '">' + body + '</div>'; $('#pgl').textContent = tabs[cur] + '  ·  ' + (cur + 1) + ' / ' + tabs.length; $('#pgp').disabled = cur === 0; $('#pgn').disabled = cur === tabs.length - 1;
          TR.$$('#ppb [data-v]').forEach(function (b) { b.onclick = function () { var v = visas.filter(function (z) { return z.id === b.dataset.v; })[0]; TR.pdf.visa(p, v, tm[v.tour_id], TR.emb((tm[v.tour_id] || {}).embassy_id), TR.destOf((tm[v.tour_id] || {}).destination_id)).catch(TR.fail); }; });
          TR.$$('#ppb [data-c]').forEach(function (b) { b.onclick = function () { var h = hist.filter(function (z) { return z.id === b.dataset.c; })[0]; TR.pdf.certificate(p, h, tm[h.tour_id], TR.emb((tm[h.tour_id] || {}).embassy_id), TR.destOf(h.destination_id)).catch(TR.fail); }; });
          
        };
        app.innerHTML = '<div class="tr-wrap" style="max-width:640px"><div class="tr-row" style="justify-content:space-between;margin-bottom:12px"><h1 style="margin:0;font-size:30px">My Passport</h1><button class="tr-btn gold" id="dl">⬇ Download PDF</button></div><div class="book"><div class="bk-cover" id="bkc"><div class="pp-cover">' + TR.coverSvg() + '</div><button class="tr-btn pri lg">Open passport</button></div><div class="bk-pages" id="bkp"><div id="ppb"></div><div class="bk-nav"><button class="tr-btn" id="pgp">← Prev</button><span class="pg" id="pgl"></span><button class="tr-btn" id="pgn">Next →</button></div></div></div></div>';
        var go = function (n) { if (n < 0 || n >= tabs.length) return; dirBack = n < cur; cur = n; draw(); };
        $('#bkc').onclick = function () { this.classList.add('open'); setTimeout(function () { $('#bkc').style.display = 'none'; $('#bkp').classList.add('on'); draw(); }, 650); };
        $('#pgp').onclick = function () { go(cur - 1); }; $('#pgn').onclick = function () { go(cur + 1); };
        var sx = null; $('#bkp').addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true }); $('#bkp').addEventListener('touchend', function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 60) go(cur + (dx < 0 ? 1 : -1)); });
        $('#dl').onclick = function () { var b = this; TR.busy(b, function () { return TR.pdf.passport(p, hist, tm, TR.destOf); }); };
        draw();
      });
    });
  });

  /* ================= DASHBOARD ================= */
  TR.route(/^\/me$/, function (m, app, alive) {
    if (TR.need(app)) return;
    var u = TR.user.id;
    return Promise.all([TR.loadDest(), TR.q('tr_passports').select('*').eq('user_id', u).maybeSingle(), TR.q('tr_applications').select('*').eq('user_id', u).order('created_at', { ascending: false }), TR.q('tr_visas').select('*').eq('user_id', u), TR.q('tr_tickets').select('*').eq('user_id', u), TR.q('tr_tours').select('*'), TR.q('tr_history').select('*').eq('user_id', u), TR.q('tr_achievements').select('*').eq('user_id', u), TR.q('tr_notifications').select('*').order('created_at', { ascending: false }).limit(6), TR.q('tr_payments').select('*').eq('user_id', u)]).then(function (r) {
      if (!alive()) return; var p = r[1].data, apps = r[2].data || [], visas = r[3].data || [], tix = r[4].data || [], tm = {}, hist = r[6].data || [], ach = r[7].data || [], nots = r[8].data || [], pays = r[9].data || [];
      (r[5].data || []).forEach(function (t) { tm[t.id] = t; }); TR.passport = p;
      var role = [TR.isMain() ? 'Main Admin' : '', (TR.roles && (TR.roles.embassies || []).length) ? 'Embassy Admin' : '', TR.isScanner() ? 'Scanner Manager' : '', ((TR.roles && TR.roles.tours) || []).length ? 'Tour Team' : ''].filter(Boolean);
      var active = apps.filter(function (a) { return a.status !== 'withdrawn' && tm[a.tour_id] && tm[a.tour_id].status !== 'completed'; });
      app.innerHTML = '<div class="tr-wrap"><div class="tr-eyebrow">Welcome</div><h1>' + esc(TR.name()) + '</h1>' + TR.rolesBox() + (role.length ? '<div class="tr-row" style="margin-bottom:10px">' + role.map(function (x) { return '<span class="tr-pill navy">' + x + '</span>'; }).join('') + (TR.isMain() ? '<a class="tr-btn sm" href="#/admin">Main Admin Panel</a>' : '') + ((TR.roles.embassies || []).length || TR.isMain() ? '<a class="tr-btn sm" href="#/embassy-admin">Embassy Panel</a>' : '') + (TR.isScanner() ? '<a class="tr-btn sm gold" href="#/scanner">Open Scanner</a>' : '') + '</div>' : '') +
        '<div style="display:grid;grid-template-columns:minmax(0,320px) 1fr;gap:16px" class="dash-g"><div>' +
        (p && p.status === 'approved' ? TR.identityPage(p).replace('<p style', '<p hidden style') + '<a class="tr-btn pri block" style="margin-top:10px" href="#/passport">Open full passport</a>' : '<div class="tr-card">' + (p ? '<b>Passport ' + TR.stat(p.status) + '</b><p class="tr-mut tr-sm">' + (p.status === 'pending' ? 'Waiting for verification.' : esc(p.reject_reason || '')) + '</p>' : '<b>You have no passport yet</b><p class="tr-mut tr-sm">Apply once to unlock tours.</p>') + '<a class="tr-btn pri block" href="#/passport">' + (p ? 'View passport' : 'Apply for Passport') + '</a></div>') +
        '</div><div>' +
        '<h3>My Active Tours</h3>' + (active.length ? active.map(function (a) { var t = tm[a.tour_id], v = visas.filter(function (z) { return z.application_id === a.id; })[0], k = tix.filter(function (z) { return z.tour_id === a.tour_id && z.status === 'confirmed'; })[0], py = pays.filter(function (z) { return z.application_id === a.id; })[0]; return '<a class="tr-card" style="display:block;color:inherit" href="#/tour/' + t.id + '"><div class="tr-row" style="justify-content:space-between"><b>' + esc(t.title) + '</b>' + TR.stat(a.status) + '</div><div class="tr-sm tr-mut">' + TR.fmt(t.dep_date) + ' · Visa: ' + (v ? '✔ ' + esc(v.visa_no) : '—') + ' · Payment: ' + (py ? esc(py.status) : '—') + ' · Ticket: ' + (k ? '✔ ' + esc(k.ticket_no) : '—') + '</div></a>'; }).join('') : '<div class="tr-card tr-mut">No active tours. <a href="#/tours">Browse tours</a></div>') +
        '<h3 style="margin-top:18px">Stamps &amp; Certificates</h3><div class="tr-card">' + (hist.length ? '<div class="stamps" style="grid-template-columns:repeat(auto-fill,minmax(90px,1fr))">' + hist.map(function (h) { var d = TR.destOf(h.destination_id) || {}; return '<div class="stamp-cell">' + TR.stamp(h.stamp, d, { date: '' }) + '<small>' + esc(d.name || '') + '</small></div>'; }).join('') + '</div>' : '<span class="tr-mut">Complete a tour to earn your first stamp.</span>') + (ach.length ? '<div class="tr-row" style="margin-top:10px">' + ach.map(function (a) { return '<span class="tr-pill gold">🏅 ' + esc(a.title) + '</span>'; }).join('') + '</div>' : '') + '</div>' +
        '<h3 style="margin-top:18px">Notifications <a class="tr-sm" href="#/notifications">all →</a></h3>' + (nots.length ? nots.map(function (n) { return '<div class="tr-card"><b>' + esc(n.title) + '</b> <span class="tr-mut tr-sm">' + TR.fmtDT(n.created_at) + '</span><br><span class="tr-sm">' + esc(n.body || '') + '</span></div>'; }).join('') : '<div class="tr-card tr-mut">Nothing yet.</div>') +
        '</div></div></div><style>@media(max-width:760px){.dash-g{grid-template-columns:1fr!important}}</style>';
    });
  });

  TR.route(/^\/notifications$/, function (m, app, alive) {
    if (TR.need(app)) return;
    return TR.q('tr_notifications').select('*').order('created_at', { ascending: false }).limit(80).then(TR.ok).then(function (ns) {
      if (!alive()) return; app.innerHTML = '<div class="tr-wrap" style="max-width:700px"><div class="tr-row" style="justify-content:space-between"><h1>Notifications</h1><button class="tr-btn sm" id="mr">Mark all read</button></div>' + (ns.length ? ns.map(function (n) { return '<a class="tr-card" style="display:block;color:inherit;' + (n.is_read ? 'opacity:.7' : 'border-color:var(--gold)') + '" href="' + esc(n.link || '#/me') + '"><b>' + esc(n.title) + '</b> <span class="tr-mut tr-sm">' + TR.fmtDT(n.created_at) + '</span><br><span class="tr-sm">' + esc(n.body || '') + '</span></a>'; }).join('') : '<div class="tr-empty">No notifications.</div>') + '</div>';
      $('#mr').onclick = function () { TR.q('tr_notifications').update({ is_read: true }).eq('is_read', false).then(function () { TR.paintNav(); TR.toast('Done'); TR.render(); }); };
      TR.live(['tr_notifications'], null, function () { if (alive()) return TR.paintNav(); });
    });
  });

  /* ================= TOUR PAGE ================= */
  TR.stageStatus = function (c) {
    /* c: {stages, app, visa, pays, ticket, seat, part, att:{stage_id:row}, prog:{stage_id:row}, hist, tour} -> [{s,status,at,doc}] */
    var out = [], firstOpen = true, bad = c.tour.status === 'cancelled' || (c.part && c.part.status !== 'active');
    c.stages.filter(function (s) { return s.enabled && s.visible; }).forEach(function (s) {
      var st = 'up', at = null, note = '';
      var pay = (c.pays || []).filter(function (p) { return p.status === 'verified'; })[0], payP = (c.pays || []).filter(function (p) { return p.status === 'verifying'; })[0], payR = (c.pays || []).filter(function (p) { return p.status === 'rejected'; })[0];
      if (s.kind === 'core_app') { if (c.app && c.app.status !== 'withdrawn') { st = 'done'; at = c.app.created_at; } }
      else if (s.kind === 'core_visa') { if (c.visa) { st = 'done'; at = c.visa.issued_at; } else if (c.app && c.app.status === 'rejected') { st = 'bad'; note = 'Application rejected'; } else if (c.app && c.app.status !== 'withdrawn') st = 'pend'; }
      else if (s.kind === 'core_pay') { if (pay) { st = 'done'; at = pay.verified_at; } else if (payP) st = 'pend'; else if (payR && !payP) { st = 'bad'; note = 'Payment rejected — submit again'; } else if (c.visa) st = 'cur0'; }
      else if (s.kind === 'core_ticket') { if (c.ticket && c.ticket.status === 'confirmed') { st = 'done'; at = c.ticket.confirmed_at; } else if (c.seat) st = 'pend'; else if (pay) st = 'cur0'; }
      else if (s.kind === 'checkpoint') { var a = c.att[s.id]; if (a) { st = 'done'; at = a.scanned_at; } else if (c.ticket && c.ticket.status === 'confirmed') st = 'cur0'; }
      else if (s.kind === 'manual') { var pr = c.prog[s.id]; if (pr) { st = 'done'; at = pr.at; } else if (c.ticket) st = 'cur0'; }
      else if (s.kind === 'final') { if (c.hist) { st = 'done'; at = c.hist.created_at; } }
      if (st === 'cur0') st = 'up';
      if (st !== 'done' && st !== 'bad' && bad) st = 'bad';
      out.push({ s: s, status: st, at: at, note: note });
    });
    var cur = out.filter(function (o) { return o.status !== 'done'; })[0]; if (cur && cur.status === 'up') cur.status = 'cur'; else if (cur && cur.status === 'pend') cur.cur = true;
    return out;
  };
  TR.journeyHtml = function (items) {
    return '<div class="jr">' + items.map(function (o, i) {
      var s = o.s, cls = o.status === 'done' ? 'done' : o.status === 'cur' ? 'cur' : o.status === 'pend' ? 'pend' : o.status === 'bad' ? 'bad' : 'up';
      return '<div class="jr-s ' + cls + (o.cur ? ' cur' : '') + '" style="animation-delay:' + (i * 0.05) + 's"><span class="dot">' + (cls === 'done' ? '✓' : cls === 'bad' ? '✕' : cls === 'pend' ? '…' : i + 1) + '</span><span class="ico">' + (s.image_url ? '<img alt="" src="' + esc(s.image_url) + '">' : esc(s.icon || '📍')) + '</span><div class="tx"><b>' + esc(s.name) + '</b><p>' + esc(o.note || s.description || '') + '</p><div class="tm">' + (cls === 'done' ? 'Completed ' + TR.fmtDT(o.at) : cls === 'cur' ? 'Current stage' : cls === 'pend' ? 'Pending' : cls === 'bad' ? 'Not completed' : 'Upcoming') + '</div></div>' + (s.kind !== 'checkpoint' ? '<button class="tr-btn sm go" data-st="' + s.id + '">Details</button>' : '') + '</div>';
    }).join('') + '</div>';
  };
  TR.progressHtml = function (st) {
    if (!st) return '';
    return '<div class="tr-kpis" style="margin-bottom:10px"><div class="kpi"><b>' + st.official + '</b><span>Official participants</span></div><div class="kpi g"><b>' + st.visa + '</b><span>Visa approved</span></div><div class="kpi g"><b>' + st.payment + '</b><span>Payment verified</span></div><div class="kpi g"><b>' + st.tickets + '</b><span>Tickets confirmed</span></div><div class="kpi o"><b>' + st.seats_free + '</b><span>Seats available</span></div></div>' +
      (st.frozen ? '' : '<div class="tr-note warn" style="margin-bottom:8px">Registration is still open — numbers are a preview until the cohort is frozen.</div>') +
      st.stages.filter(function (s) { return s.kind !== 'core_app' && s.kind !== 'final'; }).map(function (s) { return '<div class="prog"><div class="t"><span>' + esc(s.icon || '') + ' ' + esc(s.name) + '</span><span>' + s.completed + ' / ' + s.eligible + '</span></div><div class="bar"><i style="width:' + s.pct + '%"></i></div><small>' + s.pct + '% completed · ' + s.remaining + ' remaining</small></div>'; }).join('');
  };

  TR.route(/^\/tour\/([\w-]+)$/, function (m, app, alive) {
    var tid = m[1], u = TR.user && TR.user.id;
    var load = function () {
      return Promise.all([TR.loadDest(), TR.q('tr_tours').select('*').eq('id', tid).maybeSingle(), TR.q('tr_stages').select('*').eq('tour_id', tid).order('position'), TR.rpc('tr_tour_stats', { p_tour: tid }).catch(function () { return null; }), TR.q('tr_announcements').select('*').eq('tour_id', tid).order('created_at', { ascending: false }).limit(5),
        u ? Promise.all([TR.q('tr_applications').select('*').eq('tour_id', tid).eq('user_id', u).maybeSingle(), TR.q('tr_visas').select('*').eq('tour_id', tid).eq('user_id', u).maybeSingle(), TR.q('tr_payments').select('*').eq('tour_id', tid).eq('user_id', u).order('created_at', { ascending: false }), TR.q('tr_tickets').select('*').eq('tour_id', tid).eq('user_id', u).maybeSingle(), TR.q('tr_bus_seats').select('*').eq('tour_id', tid).eq('user_id', u).maybeSingle(), TR.q('tr_participants').select('*').eq('tour_id', tid).eq('user_id', u).maybeSingle(), TR.q('tr_attendance').select('*').eq('tour_id', tid).eq('user_id', u).eq('status', 'ok'), TR.q('tr_stage_progress').select('*').eq('tour_id', tid).eq('user_id', u), TR.q('tr_history').select('*').eq('tour_id', tid).eq('user_id', u).maybeSingle(), TR.q('tr_hotels').select('*').eq('tour_id', tid), TR.q('tr_room_members').select('*,tr_rooms(*)').eq('tour_id', tid).eq('user_id', u).maybeSingle(), TR.q('tr_buses').select('*').eq('tour_id', tid)]) : Promise.resolve(null)]);
    };
    var draw = function (r) {
      var t = r[1].data; if (!t) { app.innerHTML = '<div class="tr-empty">Tour not found.</div>'; return; }
      var d = TR.destOf(t.destination_id) || {}, e = TR.emb(t.embassy_id) || {}, stages = r[2].data || [], st = r[3], an = r[4].data || [], me = r[5], app_ = me && me[0].data, visa = me && me[1].data, pays = (me && me[2].data) || [], tk = me && me[3].data, seat = me && me[4].data, part = me && me[5].data, att = {}, prog = {}, hist = me && me[8].data, hotels = (me && me[9].data) || [], room = me && me[10].data, buses = (me && me[11].data) || [];
      ((me && me[6].data) || []).forEach(function (a) { att[a.stage_id] = a; }); ((me && me[7].data) || []).forEach(function (a) { prog[a.stage_id] = a; });
      var open = t.status === 'published' && !t.reg_closed_at && (!t.reg_open || new Date(t.reg_open) <= new Date()) && (!t.reg_close || new Date(t.reg_close) > new Date());
      var canManage = TR.user && TR.roles && (TR.isMain() || (TR.roles.embassies || []).indexOf(t.embassy_id) >= 0);
      var items = me ? TR.stageStatus({ stages: stages, app: app_, visa: visa, pays: pays, ticket: tk, seat: seat, part: part, att: att, prog: prog, hist: hist, tour: t }) : [];
      var action = '';
      if (!u) action = '<a class="tr-btn gold" href="#/login" onclick="sessionStorage.setItem(\'tr_next\',location.hash)">Login to apply</a>';
      else if (!app_ || app_.status === 'withdrawn') action = open ? '<button class="tr-btn gold" id="ap">Apply for this tour</button>' : '<span class="tr-pill warn">Registration closed</span>';
      else action = '<span>Your application: ' + TR.stat(app_.status) + '</span> ' + ((app_.status === 'submitted' || app_.status === 'under_review' || app_.status === 'waitlisted' || app_.status === 'approved') && !part ? '<button class="tr-btn sm" id="wd">Withdraw</button>' : '');
      var pm = (t.payment && t.payment.methods) || [], paid = pays.filter(function (p) { return p.status === 'verifying' || p.status === 'verified'; })[0];
      var payBox = '';
      if (app_ && app_.status === 'approved' && !paid) payBox = '<div class="tr-card"><h3>Payment</h3><div class="tr-note" style="margin-bottom:10px">' + (pm.length ? pm.map(function (x) { return '<b>' + esc(x.type) + '</b>: ' + esc(x.number || '') + (x.note ? ' (' + esc(x.note) + ')' : ''); }).join('<br>') : 'Ask your embassy for payment details.') + (t.payment && t.payment.instructions ? '<br>' + esc(t.payment.instructions) : '') + (t.payment && t.payment.deadline ? '<br><b>Deadline:</b> ' + TR.fmt(t.payment.deadline) : '') + '</div>' +
        (pays.filter(function (p) { return p.status === 'rejected'; })[0] ? '<div class="tr-note bad" style="margin-bottom:10px">Your last payment was rejected' + (pays[0].note ? ': ' + esc(pays[0].note) : '') + '. Please submit again.</div>' : '') +
        '<div class="tr-grid2"><label class="tr-f"><span>Method</span><select id="pmth">' + (pm.length ? pm.map(function (x) { return '<option>' + esc(x.type) + '</option>'; }).join('') : '<option>bKash</option><option>Nagad</option><option>Bank</option><option>Cash</option>') + '</select></label><label class="tr-f"><span>Transaction ID</span><input id="ptx"></label><label class="tr-f"><span>Amount (৳)</span><input id="pam" type="number" value="' + (t.fee || '') + '"></label><label class="tr-f"><span>Payment date</span><input id="pdt" type="date" value="' + new Date().toISOString().slice(0, 10) + '"></label></div>' + TR.fileField('psh', 'Screenshot (optional)') + '<button class="tr-btn pri" id="ppay">Submit payment</button></div>';
      else if (paid) payBox = '<div class="tr-card"><h3>Payment</h3><p>' + TR.stat(paid.status) + ' &nbsp;' + TR.money(paid.amount) + ' · ' + esc(paid.method) + ' · ' + esc(paid.trx_id) + '</p></div>';
      var tix = tk && tk.status === 'confirmed' ? (function () { var bus = buses.filter(function (b) { return b.id === tk.bus_id; })[0] || {}, sn = seat ? seat.seat_no : '?'; return '<div class="tr-card" style="border:2px dashed var(--gold)"><div class="tr-row" style="justify-content:space-between"><div><div class="tr-eyebrow">Digital bus ticket</div><h3 style="margin:2px 0">' + esc(t.title) + '</h3><p class="tr-sm" style="margin:0">' + esc(bus.name || 'Bus') + ' ' + esc(bus.bus_no || '') + ' · <b>Seat ' + esc(sn) + '</b><br>Report: ' + esc(t.dep_location || '—') + ' at ' + esc((t.report_time || '').slice(0, 5)) + ' · ' + TR.fmt(t.dep_date) + '<br>' + esc(tk.ticket_no) + ' ' + TR.stat('confirmed') + '</p></div>' + TR.qrImg(tk.qr_token, 260) + '</div><button class="tr-btn sm" id="tkpdf" style="margin-top:8px">⬇ Ticket PDF</button></div>'; })() : '';
      var visaBox = visa ? '<div class="tr-card"><div class="tr-row" style="justify-content:space-between"><div><div class="tr-eyebrow">Tour visa</div><b>' + esc(visa.visa_no) + '</b><br><span class="tr-sm tr-mut">Valid ' + TR.fmt(visa.valid_from) + ' – ' + TR.fmt(visa.valid_to) + ' · ' + esc(e.name || '') + '</span></div><div class="tr-row">' + TR.qrImg(visa.qr_token, 220).replace('<img', '<img style="width:84px;height:84px"') + '<button class="tr-btn sm" id="vpdf">⬇ Visa PDF</button></div></div><p class="tr-sm tr-mut" style="margin:6px 0 0">Visa approval does not by itself confirm participation — payment and ticket confirmation are separate steps.</p></div>' : '';
      var hotelBox = (room && room.tr_rooms) ? '<div class="tr-card"><h3>Hotel &amp; Room</h3><p>' + (function () { var h = hotels.filter(function (x) { return x.id === room.tr_rooms.hotel_id; })[0] || {}; return '<b>' + esc(h.name || '') + '</b> · ' + esc(h.address || '') + '<br>Room ' + esc(room.tr_rooms.room_no) + ' (' + esc(room.tr_rooms.room_type || '') + ') · Check-in ' + TR.fmtDT(h.checkin_at) + ' · Check-out ' + TR.fmtDT(h.checkout_at); })() + '</p></div>' : '';
      app.innerHTML = '<div class="tr-wrap"><div class="cv" style="' + TR.cover(t.cover_url ? { cover_url: t.cover_url } : d) + ';border-radius:16px;aspect-ratio:21/9;min-height:150px"><span class="ic" style="font-size:42px">' + esc(d.icon || '🧭') + '</span><b style="font-size:28px">' + esc(t.title) + '</b></div>' +
        '<div class="tr-row" style="margin:12px 0;justify-content:space-between"><div><a href="#/embassy/' + e.id + '"><b>' + esc(e.name || '') + '</b></a><div class="tr-sm tr-mut">📍 ' + esc(d.name || 'TBA') + ' · 🗓 ' + TR.fmt(t.dep_date) + ' → ' + TR.fmt(t.ret_date) + ' · ' + (t.fee > 0 ? TR.money(t.fee) : 'Free') + ' ' + TR.stat(t.status) + '</div></div><div class="tr-row">' + (canManage ? '<a class="tr-btn pri" href="#/manage/' + t.id + '">Manage tour</a>' : '') + action + '</div></div>' +
        (t.reg_closed_at ? '<div class="tr-note warn">Registration is closed. Official cohort: <b>' + (st ? st.official : '') + '</b> participants.</div>' : '') +
        '<div class="tr-card" style="margin-top:12px"><p style="margin:0">' + esc(t.description || '') + '</p>' + (t.rules ? '<p class="tr-sm"><b>Rules:</b> ' + esc(t.rules) + '</p>' : '') + '<p class="tr-sm tr-mut" style="margin:6px 0 0">Reporting: ' + esc(t.dep_location || '—') + ' at ' + esc((t.report_time || '').slice(0, 5)) + (t.reg_close ? ' · Registration closes ' + TR.fmtDT(t.reg_close) : '') + '</p></div>' +
        (an.length ? '<div style="margin-top:12px">' + an.map(function (a) { return '<div class="tr-note" style="margin-bottom:6px"><b>' + esc(a.title) + '</b> — ' + esc(a.body || '') + '</div>'; }).join('') + '</div>' : '') +
        TR.tourStory(t, d, e, st) + '<h2 style="margin-top:40px">Your journey</h2>' + '<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;margin-top:14px" class="tg"><div>' + visaBox + payBox + tix + hotelBox +
        (items.length ? '<h3 style="margin-top:16px">MY TRAVEL JOURNEY</h3>' + TR.journeyHtml(items) : '') + '</div><div><h3>Live Tour Progress</h3><div class="tr-card" id="lp">' + TR.progressHtml(st) + '</div></div></div><style>@media(max-width:820px){.tg{grid-template-columns:1fr!important}}</style></div>';
      TR.tourStoryMount(t, d);
      var go = function (fn) { return function () { var b = this; TR.busy(b, fn).then(function () { TR.render(); }); }; };
      if ($('#ap')) $('#ap').onclick = go(function () { return TR.rpc('tr_apply', { p_tour: tid }).then(function () { TR.toast('আবেদন জমা হয়েছে'); }); });
      if ($('#wd')) $('#wd').onclick = go(function () { if (!TR.confirm('আবেদন প্রত্যাহার করবেন?')) return; return TR.rpc('tr_withdraw_application', { p_app: app_.id }); });
      if ($('#ppay')) $('#ppay').onclick = go(function () { var f = $('#psh').files[0]; return (f ? TR.upload(f, 'payments', 900) : Promise.resolve(null)).then(function (url) { return TR.rpc('tr_submit_payment', { p_app: app_.id, p_method: $('#pmth').value, p_trx: $('#ptx').value, p_amount: +$('#pam').value, p_paid_on: $('#pdt').value || null, p_shot: url }); }).then(function () { TR.toast('পেমেন্ট জমা হয়েছে — যাচাইয়ের অপেক্ষায়'); }); });
      if ($('#vpdf')) $('#vpdf').onclick = function () { TR.passport && TR.pdf.visa(TR.passport, visa, t, e, d).catch(TR.fail); };
      if ($('#tkpdf')) $('#tkpdf').onclick = function () { var bus = buses.filter(function (b) { return b.id === tk.bus_id; })[0] || {}; TR.pdf.ticket(TR.passport, tk, seat, bus, t, e, d).catch(TR.fail); };
      TR.$$('[data-st]').forEach(function (b) { b.onclick = function () { var o = items.filter(function (x) { return x.s.id === b.dataset.st; })[0]; TR.modal(esc(o.s.icon + ' ' + o.s.name), '<p>' + esc(o.s.description || '') + '</p><p class="tr-sm tr-mut">' + (o.status === 'done' ? 'Completed ' + TR.fmtDT(o.at) : 'Status: ' + esc(o.status)) + '</p>' + (o.s.kind === 'core_visa' && visa ? '<button class="tr-btn pri" id="mv">⬇ Download visa</button>' : '') + (o.s.kind === 'core_ticket' && tk ? '<button class="tr-btn pri" id="mt">⬇ Download ticket</button>' : ''), function (md) { var mv = md.querySelector('#mv'), mt = md.querySelector('#mt'); if (mv) mv.onclick = function () { $('#vpdf').click(); }; if (mt) mt.onclick = function () { $('#tkpdf').click(); }; }); }; });
    };
    return load().then(function (r) {
      if (!alive()) return; if (u && !TR.passport) TR.passport = null; draw(r);
      var refresh = function () { if (!alive()) return; load().then(function (x) { if (alive() && !document.querySelector('.tr-md') && !/INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) draw(x); else if (alive() && x[3]) { var lp = $('#lp'); if (lp) lp.innerHTML = TR.progressHtml(x[3]); } }); };
      TR.live(['tr_applications', 'tr_payments', 'tr_tickets', 'tr_attendance', 'tr_participants', 'tr_bus_seats', 'tr_stage_progress', 'tr_stages'], null, refresh);
    });
  });
})();
