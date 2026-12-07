/* Public site: home, explore, tours, departments, embassies, memories, about, verify, login */
(function () {
  var $ = TR.$, esc = TR.esc;
  var DEST = {};
  TR.loadDest = function () { return TR.q('tr_destinations').select('*').order('name').then(TR.ok).then(function (r) { DEST = {}; (r || []).forEach(function (d) { DEST[d.id] = d; }); return r || []; }); };
  TR.destOf = function (id) { return DEST[id] || null; };
  TR.destCard = function (d) {
    return '<a class="d-card" href="#/explore/' + d.id + '"><div class="cv" style="' + TR.cover(d) + '"><span class="ic">' + esc(d.icon || '📍') + '</span><b>' + esc(d.name) + '</b></div><div class="bd"><span class="tr-sm tr-mut">' + esc(d.district || '') + (d.division ? ' · ' + esc(d.division) : '') + '</span><p>' + esc((d.description || '').slice(0, 90)) + '</p><span><span class="tr-pill gold">' + esc(d.category || 'Nature') + '</span></span></div></a>';
  };
  TR.tourCard = function (t) {
    var d = DEST[t.destination_id] || {}, e = TR.emb(t.embassy_id) || {}, open = t.status === 'published' && !t.reg_closed_at && (!t.reg_close || new Date(t.reg_close) > new Date());
    return '<a class="t-card" href="#/tour/' + t.id + '"><div class="cv" style="' + TR.cover(t.cover_url ? { cover_url: t.cover_url } : d) + '"><span class="ic">' + esc(d.icon || '🧭') + '</span><b>' + esc(t.title) + '</b></div><div class="bd"><div class="meta"><span>📍 ' + esc(d.name || 'TBA') + '</span><span>🗓 ' + TR.fmt(t.dep_date) + '</span></div><p>' + esc(e.name || '') + '</p>' +
      '<div class="ft"><b>' + (t.fee > 0 ? TR.money(t.fee) : 'Free') + '</b>' + (t.status === 'completed' ? '<span class="tr-pill navy">Completed</span>' : t.status === 'cancelled' ? '<span class="tr-pill bad">Cancelled</span>' : open ? '<span class="tr-pill ok">Registration open</span>' : '<span class="tr-pill warn">Registration closed</span>') + '</div></div></a>';
  };
  var tours = function () { return TR.q('tr_tours').select('*').neq('status', 'draft').order('dep_date', { ascending: true }); };
  TR.embCard = function (e) { var d = TR.dept(e.department_id) || {}; return '<a class="emb-card" href="#/embassy/' + e.id + '"><span class="sl">' + esc((d.name || '?').slice(0, 2).toUpperCase()) + '</span><span><b>' + esc(e.name) + '</b><br><small class="tr-mut">RAJENDRA COLLEGE</small></span></a>'; };

  TR.route(/^\/$/, function (m, app, alive) {
    return Promise.all([TR.loadDest(), tours().then(TR.ok), TR.rpc('tr_public_stats').catch(function () { return {}; }), TR.q('tr_gallery').select('*').order('created_at', { ascending: false }).limit(8).then(TR.ok)]).then(function (r) {
      if (!alive()) return; var ds = r[0], ts = (r[1] || []).filter(function (t) { return t.status === 'published'; }).slice(0, 6), st = r[2] || {}, gal = r[3] || [];
      app.innerHTML = '<section class="tr-hero"><div class="tr-hero-in"><div><div class="tr-eyebrow">Rajendra College · Department Tours</div><h1>One College. Many Departments. <em>Endless Destinations.</em></h1><p>Get your Campus Passport, apply to your Department Embassy, collect your visa, board the bus and fill your passport with destination stamps.</p>' +
        '<div class="tr-row" style="margin-top:18px"><a class="tr-btn gold" href="#/passport">Get your Passport</a><a class="tr-btn" style="background:transparent;color:#fff;border-color:#ffffff66" href="#/tours">Browse Tours</a></div>' +
        '<div class="tr-stats"><div class="tr-stat"><b>' + (st.passports || 0) + '</b><span>Passport holders</span></div><div class="tr-stat"><b>' + (st.tours || 0) + '</b><span>Tours</span></div><div class="tr-stat"><b>' + (st.stamps || 0) + '</b><span>Stamps issued</span></div><div class="tr-stat"><b>' + (st.embassies || 0) + '</b><span>Embassies</span></div></div></div>' +
        '<div class="tr-cover3d"><div class="pp-cover"><small>RAJENDRA COLLEGE</small><div class="em">🧭</div><b>CAMPUS<br>PASSPORT</b><i>Every Journey Deserves a Stamp</i></div></div></div></section>' +
        '<div class="tr-wrap">' +
        '<section class="tr-sec"><div class="hd"><h2>Explore Destinations</h2><a href="#/explore">All destinations →</a></div><div class="tr-cards">' + ds.slice(0, 8).map(TR.destCard).join('') + '</div></section>' +
        '<section class="tr-sec"><div class="hd"><h2>Upcoming Department Tours</h2><a href="#/tours">All tours →</a></div>' + (ts.length ? '<div class="tr-cards">' + ts.map(TR.tourCard).join('') + '</div>' : '<div class="tr-card tr-mut">No tours published yet. Department embassies will announce their tours here.</div>') + '</section>' +
        '<section class="tr-sec"><div class="hd"><h2>Department Embassies</h2><a href="#/embassies">All embassies →</a></div><div class="tr-cards">' + TR.embs.slice(0, 8).map(TR.embCard).join('') + '</div></section>' +
        '<section class="tr-sec"><div class="hd"><h2>How Campus Travel Works</h2></div><div class="steps"><div><b>Passport</b><p>Apply once; the main admin verifies and issues your permanent passport.</p></div><div><b>Apply</b><p>Pick a tour from your department embassy and apply.</p></div><div><b>Visa</b><p>The embassy approves and issues your tour visa.</p></div><div><b>Pay</b><p>Submit your payment; the organizer verifies it.</p></div><div><b>Ticket</b><p>Get your bus and seat, then a QR ticket.</p></div><div><b>Travel</b><p>Scan at every checkpoint and follow your live journey.</p></div><div><b>Stamp</b><p>Verified travellers receive stamps and certificates.</p></div></div></section>' +
        '<section class="tr-sec"><div class="tr-card" style="display:grid;grid-template-columns:auto 1fr;gap:18px;align-items:center"><div class="stamps" style="grid-template-columns:repeat(2,90px)">' + ds.slice(0, 2).map(function (d, i) { return '<div class="stamp-cell">' + TR.stamp(d.stamp, d, { rot: i ? 7 : -6, date: '25 DEC 2026' }) + '</div>'; }).join('') + '</div><div><h2>Your digital Campus Passport</h2><p class="tr-mut">An identity page, visas &amp; permits, destination stamps and travel history — all in one downloadable PDF with a permanent QR.</p><a class="tr-btn pri" href="#/passport">Open my Passport</a></div></div></section>' +
        (gal.length ? '<section class="tr-sec"><div class="hd"><h2>Recent Travel Memories</h2><a href="#/memories">See more →</a></div><div class="tr-cards" style="grid-template-columns:repeat(auto-fill,minmax(160px,1fr))">' + gal.map(function (g) { return '<div class="d-card"><div class="cv" style="background-image:url(' + esc(g.url) + ')"><b style="font-size:13px">' + esc(g.caption || '') + '</b></div></div>'; }).join('') + '</div></section>' : '') +
        '<section class="tr-sec"><div class="hd"><h2>Travel Statistics</h2></div><div class="tr-kpis"><div class="kpi"><b>' + (st.passports || 0) + '</b><span>Passports issued</span></div><div class="kpi"><b>' + (st.destinations || 0) + '</b><span>Destinations</span></div><div class="kpi"><b>' + (st.tours || 0) + '</b><span>Tours</span></div><div class="kpi g"><b>' + (st.completed || 0) + '</b><span>Completed tours</span></div><div class="kpi"><b>' + (st.stamps || 0) + '</b><span>Stamps</span></div></div></section></div>';
    });
  });

  TR.route(/^\/explore(?:\/([\w-]+))?$/, function (m, app, alive) {
    return TR.loadDest().then(function (ds) {
      if (!alive()) return; ds = ds.filter(function (d) { return d.approved || TR.isEmb(); });
      if (m[1]) {
        var d = DEST[m[1]]; if (!d) { app.innerHTML = '<div class="tr-empty">Destination not found.</div>'; return; }
        return tours().eq('destination_id', d.id).then(TR.ok).then(function (ts) {
          if (!alive()) return; app.innerHTML = '<div class="tr-wrap"><a href="#/explore">← All destinations</a><div class="cv" style="' + TR.cover(d) + ';border-radius:16px;aspect-ratio:21/9;margin:10px 0"><span class="ic" style="font-size:44px">' + esc(d.icon) + '</span><b style="font-size:30px">' + esc(d.name) + '</b></div>' +
            '<div class="tr-row" style="margin-bottom:8px"><span class="tr-pill gold">' + esc(d.category) + '</span><span class="tr-mut">' + esc(d.district || '') + (d.division ? ', ' + esc(d.division) + ' Division' : '') + '</span>' + (d.approved ? '' : '<span class="tr-pill warn">Pending approval</span>') + '</div><p>' + esc(d.description || '') + '</p>' +
            '<div class="tr-card" style="display:flex;gap:16px;align-items:center;max-width:420px"><div style="width:110px">' + TR.stamp(d.stamp, d, { date: '' }) + '</div><div><b>Travel stamp</b><p class="tr-mut tr-sm">Visit this destination on a verified Campus Travel tour to collect it.</p></div></div>' +
            '<div class="tr-sec"><div class="hd"><h2>Tours to ' + esc(d.name) + '</h2></div>' + (ts.length ? '<div class="tr-cards">' + ts.map(TR.tourCard).join('') + '</div>' : '<div class="tr-card tr-mut">No tours to this destination yet.</div>') + '</div></div>';
        });
      }
      var divs = ds.reduce(function (a, d) { if (d.division && a.indexOf(d.division) < 0) a.push(d.division); return a; }, []).sort(), cats = ds.reduce(function (a, d) { if (d.category && a.indexOf(d.category) < 0) a.push(d.category); return a; }, []).sort();
      app.innerHTML = '<div class="tr-wrap"><div class="tr-eyebrow">Destination Library</div><h1>Explore Bangladesh</h1><div class="tr-row" style="margin:12px 0"><input class="tr-in" id="q" placeholder="Search destination…" style="max-width:240px"><select class="tr-in" id="dv" style="max-width:180px"><option value="">All divisions</option>' + divs.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select><select class="tr-in" id="ct" style="max-width:180px"><option value="">All categories</option>' + cats.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select></div><div class="tr-cards" id="dl"></div></div>';
      var draw = function () { var q = $('#q').value.toLowerCase(), dv = $('#dv').value, ct = $('#ct').value; $('#dl').innerHTML = ds.filter(function (d) { return (!q || (d.name + ' ' + (d.district || '')).toLowerCase().indexOf(q) >= 0) && (!dv || d.division === dv) && (!ct || d.category === ct); }).map(TR.destCard).join('') || '<div class="tr-empty">No destination found.</div>'; };
      ['q', 'dv', 'ct'].forEach(function (i) { $('#' + i).oninput = draw; }); draw();
    });
  });

  TR.route(/^\/tours$/, function (m, app, alive) {
    return Promise.all([TR.loadDest(), tours().then(TR.ok)]).then(function (r) {
      if (!alive()) return; var all = r[1] || [], up = all.filter(function (t) { return t.status === 'published'; }), done = all.filter(function (t) { return t.status === 'completed'; });
      app.innerHTML = '<div class="tr-wrap"><div class="tr-eyebrow">All departments</div><h1>Upcoming Tours</h1>' + (up.length ? '<div class="tr-cards">' + up.map(TR.tourCard).join('') + '</div>' : '<div class="tr-card tr-mut">No tours are open right now.</div>') +
        (done.length ? '<div class="tr-sec"><div class="hd"><h2>Previous Tours</h2></div><div class="tr-cards">' + done.map(TR.tourCard).join('') + '</div></div>' : '') + '</div>';
    });
  });

  TR.route(/^\/(?:departments|embassies)$/, function (m, app) {
    app.innerHTML = '<div class="tr-wrap"><div class="tr-eyebrow">Rajendra College</div><h1>Department Embassies</h1><p class="tr-mut">Every department runs its own embassy, with its own tours, officials and announcements.</p><div class="tr-cards">' + TR.embs.map(TR.embCard).join('') + '</div></div>';
  });

  TR.route(/^\/embassy\/([\w-]+)$/, function (m, app, alive) {
    var e = TR.emb(m[1]); if (!e) { app.innerHTML = '<div class="tr-empty">Embassy not found.</div>'; return; }
    return Promise.all([TR.loadDest(), tours().eq('embassy_id', e.id).then(TR.ok), TR.q('tr_announcements').select('*').eq('embassy_id', e.id).order('created_at', { ascending: false }).limit(8).then(TR.ok), TR.q('tr_gallery').select('*').eq('embassy_id', e.id).order('created_at', { ascending: false }).limit(12).then(TR.ok)]).then(function (r) {
      if (!alive()) return; var ts = r[1] || [], act = ts.filter(function (t) { return t.status === 'published' && t.reg_closed_at == null; }), upc = ts.filter(function (t) { return t.status === 'published' && t.reg_closed_at != null; }), prev = ts.filter(function (t) { return t.status === 'completed'; }), off = e.officials || [];
      app.innerHTML = '<div class="tr-wrap"><div class="tr-eyebrow">Rajendra College</div><h1>' + esc(e.name) + '</h1><p>' + esc(e.description || '') + '</p>' + (TR.roles && TR.isEmb() && ((TR.roles.embassies || []).indexOf(e.id) >= 0 || TR.isMain()) ? '<a class="tr-btn pri" href="#/embassy-admin/' + e.id + '">Open Tour Management</a>' : '') +
        (off.length ? '<div class="tr-sec"><div class="hd"><h2>Embassy Officials</h2></div><div class="tr-cards">' + off.map(function (o) { return '<div class="tr-card"><b>' + esc(o.name) + '</b><br><span class="tr-mut">' + esc(o.title || '') + '</span></div>'; }).join('') + '</div></div>' : '') +
        '<div class="tr-sec"><div class="hd"><h2>Active Tours</h2></div>' + (act.length ? '<div class="tr-cards">' + act.map(TR.tourCard).join('') + '</div>' : '<div class="tr-card tr-mut">No active tours.</div>') + '</div>' +
        (upc.length ? '<div class="tr-sec"><div class="hd"><h2>Upcoming Tours (registration closed)</h2></div><div class="tr-cards">' + upc.map(TR.tourCard).join('') + '</div></div>' : '') +
        (prev.length ? '<div class="tr-sec"><div class="hd"><h2>Previous Tours</h2></div><div class="tr-cards">' + prev.map(TR.tourCard).join('') + '</div></div>' : '') +
        ((r[2] || []).length ? '<div class="tr-sec"><div class="hd"><h2>Announcements</h2></div>' + r[2].map(function (a) { return '<div class="tr-card"><b>' + esc(a.title) + '</b> <span class="tr-mut tr-sm">' + TR.fmt(a.created_at) + '</span><p>' + esc(a.body || '') + '</p></div>'; }).join('') + '</div>' : '') +
        ((r[3] || []).length ? '<div class="tr-sec"><div class="hd"><h2>Gallery</h2></div><div class="tr-cards" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">' + r[3].map(function (g) { return '<div class="d-card"><div class="cv" style="background-image:url(' + esc(g.url) + ')"><b style="font-size:12px">' + esc(g.caption || '') + '</b></div></div>'; }).join('') + '</div></div>' : '') + '</div>';
    });
  });

  TR.route(/^\/memories$/, function (m, app, alive) {
    return Promise.all([TR.q('tr_gallery').select('*').order('created_at', { ascending: false }).limit(60).then(TR.ok), TR.q('tr_tours').select('id,title,destination_id,dep_date').eq('status', 'completed').then(TR.ok), TR.loadDest()]).then(function (r) {
      if (!alive()) return; var g = r[0] || [], c = r[1] || [];
      app.innerHTML = '<div class="tr-wrap"><div class="tr-eyebrow">Moments</div><h1>Travel Memories</h1>' + (c.length ? '<div class="tr-sec"><div class="hd"><h2>Completed journeys</h2></div><div class="tr-cards">' + c.map(function (t) { return TR.tourCard(Object.assign({ status: 'completed', fee: 0 }, t)); }).join('') + '</div></div>' : '') +
        '<div class="tr-sec"><div class="hd"><h2>Gallery</h2></div>' + (g.length ? '<div class="tr-cards" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr))">' + g.map(function (x) { return '<div class="d-card"><div class="cv" style="background-image:url(' + esc(x.url) + ')"><b style="font-size:13px">' + esc(x.caption || '') + '</b></div></div>'; }).join('') + '</div>' : '<div class="tr-card tr-mut">Photos from completed tours will appear here.</div>') + '</div></div>';
    });
  });

  TR.route(/^\/about$/, function (m, app) {
    app.innerHTML = '<div class="tr-wrap" style="max-width:760px"><div class="tr-eyebrow">About</div><h1>Rajendra Campus Travel</h1><p style="font-size:17px">“One College. Many Departments. Endless Destinations.”</p><p>Rajendra Campus Travel is the tour management platform of Rajendra College. Each department runs its own <b>Embassy</b>, students hold one permanent <b>Campus Passport</b>, and every tour moves through application, visa, payment, bus ticket, QR checkpoints and — finally — a destination stamp.</p>' +
      '<div class="tr-note warn">The Passport, Embassy, Visa and Immigration features are fictional and entertainment-themed. They belong to Rajendra College Campus Travel and are <b>not</b> official government documents.</div></div>';
  });

  TR.route(/^\/verify\/(\w+)$/, function (m, app) {
    return TR.rpc('tr_verify', { p_token: m[1] }).then(function (r) {
      app.innerHTML = '<div class="tr-narrow"><div class="tr-card" style="text-align:center"><div style="font-size:46px">' + (r && r.valid ? '✅' : '❌') + '</div><h2>' + (r && r.valid ? 'Valid ' + esc(r.type) : 'Not valid') + '</h2>' +
        (r && r.name ? '<p><b>' + esc(r.name) + '</b><br>' + esc(r.no || '') + (r.tour ? '<br>' + esc(r.tour) : '') + (r.dept ? '<br>' + esc(r.dept) : '') + '</p>' : '<p class="tr-mut">This code was not recognised.</p>') + '<small class="tr-mut">Campus Travel verification · entertainment-themed, not a government document.</small></div></div>';
    });
  });

  /* ---------- login / sign-up ---------- */
  TR.route(/^\/login$/, function (m, app) {
    var mode = 'in';
    var draw = function (msg, ok) {
      if (TR.user) { app.innerHTML = '<div class="tr-narrow"><div class="tr-card"><h2>You are signed in</h2><p><b>' + esc(TR.name()) + '</b><br><small class="tr-mut">' + esc(TR.user.email || '') + '</small></p><div class="tr-row"><a class="tr-btn pri" href="#/me">My Account</a><button class="tr-btn" id="out">Logout</button></div></div></div>';
        $('#out').onclick = function () { TR.sb.auth.signOut().then(function () { TR.user = null; TR.roles = null; TR.passport = null; TR.paintNav(); TR.render(); }); }; return; }
      app.innerHTML = '<div class="tr-narrow"><div class="tr-card"><div class="tr-eyebrow">Rajendra Campus Travel</div><h2>' + (mode === 'in' ? 'Login' : 'Create account') + '</h2><p class="tr-mut tr-sm">Same account as Student Hub. New here? Sign up in a minute.</p>' + (msg ? '<div class="tr-note ' + (ok ? 'ok' : 'bad') + '" style="margin-bottom:10px">' + esc(msg) + '</div>' : '') +
        (mode === 'up' ? '<label class="tr-f"><span>Full name</span><input id="ln" autocomplete="name"></label>' : '') + '<label class="tr-f"><span>Email</span><input id="le" type="email" autocomplete="username"></label><label class="tr-f"><span>Password</span><input id="lp" type="password" autocomplete="' + (mode === 'in' ? 'current-password' : 'new-password') + '"></label>' +
        '<button class="tr-btn pri block" id="lg">' + (mode === 'in' ? 'Login' : 'Sign up') + '</button><p class="tr-sm" style="text-align:center;margin:12px 0 0"><a href="#" id="sw">' + (mode === 'in' ? 'No account? Sign up' : 'Have an account? Login') + '</a></p><div style="text-align:center;margin-top:12px"><button class="tr-btn sm" id="gg">Continue with Google</button></div></div></div>';
      $('#sw').onclick = function (e) { e.preventDefault(); mode = mode === 'in' ? 'up' : 'in'; draw(); };
      var go = function () {
        var b = $('#lg'), em = $('#le').value.trim(), pw = $('#lp').value; if (!em || pw.length < 6) return draw('Enter your email and a password (6+ characters).');
        b.disabled = true; b.textContent = '…';
        var p = mode === 'in' ? TR.sb.auth.signInWithPassword({ email: em, password: pw }) : TR.sb.auth.signUp({ email: em, password: pw, options: { data: { full_name: $('#ln').value.trim() } } });
        p.then(function (r) {
          if (r.error) return draw(/invalid/i.test(r.error.message) ? 'Wrong email or password.' : r.error.message);
          if (mode === 'up' && !r.data.session) { mode = 'in'; return draw('Account created. Check your email to confirm it, then login.', true); }
          return TR.loadAuth().then(function () { var n = sessionStorage.getItem('tr_next'); sessionStorage.removeItem('tr_next'); TR.go(n && !/login/.test(n) ? n : '#/me'); });
        });
      };
      $('#lg').onclick = go; $('#lp').onkeydown = function (e) { if (e.key === 'Enter') go(); };
      $('#gg').onclick = function () { TR.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname + '#/me' } }); };
    };
    draw();
  });
})();
