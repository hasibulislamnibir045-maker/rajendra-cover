/* Public site: home, explore, tours, departments, embassies, memories, about, verify, login */
(function () {
  var $ = TR.$, esc = TR.esc;
  var DEST = {};
  TR.loadDest = function () { return TR.q('tr_destinations').select('*').order('name').then(TR.ok).then(function (r) { DEST = {}; (r || []).forEach(function (d) { DEST[d.id] = d; }); return r || []; }); };
  TR.destOf = function (id) { return DEST[id] || null; };
  TR.tourCard = function (t) {
    var d = DEST[t.destination_id] || {}, e = TR.emb(t.embassy_id) || {}, open = t.status === 'published' && !t.reg_closed_at && (!t.reg_close || new Date(t.reg_close) > new Date());
    return '<a class="t-card" href="#/tour/' + t.id + '"><div class="cv" style="' + TR.cover(t.cover_url ? { cover_url: t.cover_url } : d) + '"><span class="ic">' + esc(d.icon || '🧭') + '</span><b>' + esc(t.title) + '</b></div><div class="bd"><div class="meta"><span>📍 ' + esc(d.name || 'TBA') + '</span><span>🗓 ' + TR.fmt(t.dep_date) + '</span></div><p>' + esc(e.name || '') + '</p>' +
      '<div class="ft"><b>' + (t.fee > 0 ? TR.money(t.fee) : 'Free') + '</b>' + (t.status === 'completed' ? '<span class="tr-pill navy">Completed</span>' : t.status === 'cancelled' ? '<span class="tr-pill bad">Cancelled</span>' : open ? '<span class="tr-pill ok">Registration open</span>' : '<span class="tr-pill warn">Registration closed</span>') + '</div></div></a>';
  };
  var tours = function () { return TR.q('tr_tours').select('*').neq('status', 'draft').order('dep_date', { ascending: true }); };
  TR.embCard = function (e) { var d = TR.dept(e.department_id) || {}; return '<a class="emb-card" href="#/embassy/' + e.id + '"><span class="sl">' + esc((d.name || '?').slice(0, 2).toUpperCase()) + '</span><span><b>' + esc(e.name) + '</b><br><small class="tr-mut">RAJENDRA COLLEGE</small></span></a>'; };

  TR.route(/^\/tours$/, function (m, app, alive) {
    return Promise.all([TR.loadDest(), tours().then(TR.ok)]).then(function (r) {
      if (!alive()) return; var all = r[1] || [], up = all.filter(function (t) { return t.status === 'published'; }), done = all.filter(function (t) { return t.status === 'completed'; });
      app.innerHTML = '<div class="tr-wrap"><div class="tr-eyebrow">All departments</div><h1>Upcoming Tours</h1>' + (up.length ? '<div class="tr-cards">' + up.map(TR.tourCard).join('') + '</div>' : '<div class="tr-card tr-mut">No tours are open right now.</div>') +
        (done.length ? '<div class="tr-sec"><div class="hd"><h2>Previous Tours</h2></div><div class="tr-cards">' + done.map(TR.tourCard).join('') + '</div></div>' : '') + '</div>';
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
