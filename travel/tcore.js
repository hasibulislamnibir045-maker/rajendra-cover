/* Rajendra Campus Travel — core: Supabase, auth/roles, router, helpers, QR, stamps, uploads, realtime */
(function () {
  var URL = window.SUPABASE_URL || 'https://dcwzxozhgysxhcptataq.supabase.co';
  var KEY = window.SUPABASE_ANON_KEY || 'sb_publishable_i7C5FVxKNwaBPABgdFHOIQ_HKrxz5rM';
  var TR = window.TR = { user: null, roles: null, passport: null, routes: [], cleanups: [], depts: [], embs: [] };
  TR.sb = supabase.createClient(URL, KEY);
  var $ = TR.$ = function (s, r) { return (r || document).querySelector(s); };
  TR.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = TR.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  TR.ok = function (r) { if (r && r.error) throw r.error; return r ? r.data : null; };
  TR.rpc = function (n, a) { return TR.sb.rpc(n, a || {}).then(TR.ok); };
  TR.q = function (t) { return TR.sb.from(t); };
  var tt; TR.toast = function (m, bad) { var t = $('#toast'); t.textContent = m; t.className = 'tr-toast on' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(function () { t.className = 'tr-toast'; }, 3600); };
  TR.fail = function (e) { var m = (e && (e.message || e.details)) || String(e); TR.toast(m, true); console.warn(e); };
  TR.fmt = function (d, o) { if (!d) return '—'; var x = /^\d{4}-\d\d-\d\d$/.test(d) ? new Date(d + 'T00:00:00') : new Date(d); if (isNaN(x)) return '—'; return x.toLocaleString('en-GB', o || { day: 'numeric', month: 'short', year: 'numeric' }); };
  TR.fmtDT = function (d) { return TR.fmt(d, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }); };
  TR.money = function (n) { return '৳' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 }); };
  TR.local = function (d) { if (!d) return ''; var x = new Date(d), z = function (n) { return ('0' + n).slice(-2); }; return x.getFullYear() + '-' + z(x.getMonth() + 1) + '-' + z(x.getDate()) + 'T' + z(x.getHours()) + ':' + z(x.getMinutes()); };
  TR.busy = function (btn, fn) { var t = btn.textContent; btn.disabled = true; btn.textContent = '…'; return Promise.resolve().then(fn).catch(TR.fail).then(function () { btn.disabled = false; btn.textContent = t; }); };
  TR.stat = function (s) { var m = { approved: 'ok', verified: 'ok', confirmed: 'ok', active: 'ok', completed: 'ok', published: 'ok', pending: 'warn', submitted: 'warn', under_review: 'warn', verifying: 'warn', waitlisted: 'warn', draft: 'warn', rejected: 'bad', cancelled: 'bad', withdrawn: 'bad', suspended: 'bad', refunded: 'gold', refund_requested: 'warn' }; return '<span class="tr-pill ' + (m[s] || '') + '">' + esc(String(s || '').replace(/_/g, ' ')) + '</span>'; };
  TR.dept = function (id) { for (var i = 0; i < TR.depts.length; i++) if (TR.depts[i].id === id) return TR.depts[i]; return null; };
  TR.emb = function (id) { for (var i = 0; i < TR.embs.length; i++) if (TR.embs[i].id === id) return TR.embs[i]; return null; };

  /* ---------- modal ---------- */
  TR.modal = function (title, html, onMount) {
    var m = document.createElement('div'); m.className = 'tr-md'; m.innerHTML = '<div><h3><span>' + title + '</span><button class="x" aria-label="Close">×</button></h3>' + html + '</div>';
    document.body.appendChild(m); var close = function () { m.remove(); }; m.querySelector('.x').onclick = close; m.addEventListener('mousedown', function (e) { if (e.target === m) close(); });
    if (onMount) onMount(m, close); return { el: m, close: close };
  };
  TR.confirm = function (msg) { return window.confirm(msg); };

  /* ---------- QR (PNG data URL) ---------- */
  TR.verifyUrl = function (tok) { return location.origin + location.pathname.replace(/[^/]*$/, '') + '#/verify/' + tok; };
  TR.qr = function (text, px) {
    px = px || 240; var q = window.qrcode(0, 'M'); q.addData(String(text)); q.make();
    var n = q.getModuleCount(), cell = Math.max(2, Math.floor(px / (n + 4))), size = cell * (n + 4), c = document.createElement('canvas'); c.width = c.height = size;
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, size, size); g.fillStyle = '#102A43';
    for (var r = 0; r < n; r++) for (var k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect((k + 2) * cell, (r + 2) * cell, cell, cell);
    return c.toDataURL('image/png');
  };
  TR.qrImg = function (tok, px) { return '<span class="tr-qr"><img alt="QR" src="' + TR.qr(TR.verifyUrl(tok), px || 300) + '"></span>'; };

  /* ---------- stamps (SVG) ---------- */
  var sid = 0;
  var hash = function (s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
  var COLORS = ['#1F5D50', '#102A43', '#7b1d33', '#0e7490', '#92400e', '#4c1d95', '#166534', '#9a3412'];
  TR.stampCfg = function (cfg, dest) {
    cfg = cfg || {}; var nm = (dest && dest.name) || cfg.top || 'DESTINATION', h = hash(nm);
    if (cfg.mode === 'auto' || !cfg.color) cfg = Object.assign({}, cfg, { color: COLORS[h % COLORS.length], shape: ['round', 'hex', 'square'][h % 3] });
    return cfg;
  };
  TR.stamp = function (cfg, dest, o) {
    o = o || {}; cfg = TR.stampCfg(cfg, dest); var id = 'st' + (++sid), c = cfg.color || '#1F5D50', shape = cfg.shape || 'round';
    var name = String(cfg.top || (dest && dest.name) || 'DESTINATION').toUpperCase().slice(0, 22), bottom = String(cfg.bottom || 'BANGLADESH').toUpperCase().slice(0, 22), ic = cfg.icon || (dest && dest.icon) || '📍';
    var border = shape === 'hex' ? '<polygon points="100,8 182,54 182,146 100,192 18,146 18,54" fill="none" stroke="' + c + '" stroke-width="5"/><polygon points="100,22 170,62 170,138 100,178 30,138 30,62" fill="none" stroke="' + c + '" stroke-width="1.5"/>'
      : shape === 'square' ? '<rect x="12" y="12" width="176" height="176" rx="10" fill="none" stroke="' + c + '" stroke-width="5"/><rect x="24" y="24" width="152" height="152" rx="6" fill="none" stroke="' + c + '" stroke-width="1.5"/>'
      : '<circle cx="100" cy="100" r="90" fill="none" stroke="' + c + '" stroke-width="5"/><circle cx="100" cy="100" r="78" fill="none" stroke="' + c + '" stroke-width="1.5"/>';
    var date = o.date ? String(o.date).toUpperCase() : '', sub = o.sub ? String(o.sub).toUpperCase().slice(0, 28) : 'RAJENDRA CAMPUS TRAVEL';
    return '<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" style="' + (o.rot != null ? '--rot:' + o.rot + 'deg' : '') + '"><defs><path id="' + id + 'a" d="M 36 100 A 64 64 0 0 1 164 100"/><path id="' + id + 'b" d="M 28 100 A 72 72 0 0 0 172 100"/></defs>' + border +
      '<text font-family="Georgia,serif" font-weight="800" font-size="' + (name.length > 14 ? 13 : 16) + '" fill="' + c + '" letter-spacing="2"><textPath href="#' + id + 'a" startOffset="50%" text-anchor="middle">' + esc(name) + '</textPath></text>' +
      '<text font-family="Georgia,serif" font-weight="700" font-size="11" fill="' + c + '" letter-spacing="3"><textPath href="#' + id + 'b" startOffset="50%" text-anchor="middle" side="right">' + esc(bottom) + '</textPath></text>' +
      '<text x="100" y="' + (date ? 104 : 112) + '" text-anchor="middle" font-size="44">' + esc(ic) + '</text>' +
      (date ? '<rect x="52" y="116" width="96" height="20" rx="3" fill="none" stroke="' + c + '" stroke-width="1.5"/><text x="100" y="130" text-anchor="middle" font-family="Courier New,monospace" font-weight="800" font-size="11" fill="' + c + '">' + esc(date) + '</text>' : '') +
      '<text x="100" y="152" text-anchor="middle" font-family="Georgia,serif" font-size="7.5" fill="' + c + '" letter-spacing="1.5">' + esc(sub) + '</text></svg>';
  };
  /* destination cover (photo or generated illustration) */
  var GR = [['#0f4c5c', '#e36414'], ['#1f5d50', '#c6a15b'], ['#102A43', '#4f9da6'], ['#5a1424', '#c6a15b'], ['#14532d', '#a3b18a'], ['#312e81', '#38bdf8']];
  TR.cover = function (d, extra) {
    d = d || {}; if (d.cover_url) return 'background-image:url(' + esc(d.cover_url) + ');' + (extra || '');
    var g = GR[hash(d.name || 'x') % GR.length]; return 'background:radial-gradient(circle at 80% 20%,' + g[1] + '88,transparent 55%),linear-gradient(150deg,' + g[0] + ',' + g[0] + 'cc 60%,' + g[1] + '55);' + (extra || '');
  };
  /* ---------- uploads ---------- */
  TR.upload = function (file, folder, maxW) {
    if (!file) return Promise.resolve(null); if (!TR.user) return Promise.reject(new Error('লগইন করুন'));
    return new Promise(function (res, rej) {
      var img = new Image(), u = window.URL.createObjectURL(file);
      img.onload = function () { var w = Math.min(img.width, maxW || 1000), h = Math.round(img.height * w / img.width), c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h); c.toBlob(function (b) { res(b); }, 'image/jpeg', 0.82); };
      img.onerror = function () { rej(new Error('ছবিটি পড়া যায়নি')); }; img.src = u;
    }).then(function (blob) {
      var path = TR.user.id + '/' + (folder || 'misc') + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.jpg';
      return TR.sb.storage.from('travel').upload(path, blob, { contentType: 'image/jpeg', upsert: false }).then(function (r) { if (r.error) throw r.error; return TR.sb.storage.from('travel').getPublicUrl(path).data.publicUrl; });
    });
  };
  TR.fileField = function (id, label, cur) { return '<label class="tr-f"><span>' + label + '</span><input type="file" id="' + id + '" accept="image/*">' + (cur ? '<small class="tr-mut">Current: <a href="' + esc(cur) + '" target="_blank">view</a></small>' : '') + '</label>'; };

  /* ---------- realtime with polling fallback ---------- */
  TR.live = function (tables, filter, fn) {
    var t, run = function () { clearTimeout(t); t = setTimeout(function () { Promise.resolve(fn()).catch(function () {}); }, 350); };
    var ch = TR.sb.channel('tr-' + Math.random().toString(36).slice(2));
    tables.forEach(function (tb) { var o = { event: '*', schema: 'public', table: tb }; if (filter) o.filter = filter; ch.on('postgres_changes', o, run); });
    try { ch.subscribe(); } catch (e) {}
    var iv = setInterval(run, 9000);
    TR.cleanups.push(function () { clearInterval(iv); clearTimeout(t); try { TR.sb.removeChannel(ch); } catch (e) {} });
  };

  /* ---------- auth ---------- */
  TR.name = function () { return (TR.passport && TR.passport.full_name) || (TR.user && ((TR.user.user_metadata && (TR.user.user_metadata.full_name || TR.user.user_metadata.name)) || (TR.user.email || '').split('@')[0])) || ''; };
  TR.isMain = function () { return !!(TR.roles && TR.roles.main); };
  TR.isEmb = function () { return !!(TR.roles && (TR.roles.main || (TR.roles.embassies || []).length)); };
  TR.tourRoles = function (tid) { return ((TR.roles && TR.roles.tours) || []).filter(function (x) { return !tid || x.tour === tid; }).map(function (x) { return x.role; }); };
  TR.isScanner = function () { return !!(TR.roles && ((TR.roles.scanner || []).length || TR.tourRoles().some(function (r) { return r === 'coordinator' || r === 'organizer'; }))); };
  TR.loadBase = function () {
    return Promise.all([TR.q('tr_departments').select('*').order('name').then(TR.ok), TR.q('tr_embassies').select('*').then(TR.ok)]).then(function (r) { TR.depts = r[0] || []; TR.embs = r[1] || []; });
  };
  TR.loadAuth = function () {
    return TR.sb.auth.getSession().then(function (r) {
      TR.user = (r.data && r.data.session && r.data.session.user) || null;
      if (!TR.user) { TR.roles = null; TR.passport = null; return; }
      return Promise.all([TR.sb.rpc('tr_my_roles').then(function (x) { TR.roles = x.error ? null : x.data; }), TR.q('tr_passports').select('*').eq('user_id', TR.user.id).maybeSingle().then(function (x) { TR.passport = x.data || null; })]);
    }).catch(function () { TR.user = null; TR.roles = null; }).then(TR.paintNav);
  };
  TR.paintNav = function () {
    var a = $('#acct'), b = $('#bell'); if (!a) return;
    a.textContent = TR.user ? 'My Account' : 'Login'; a.setAttribute('href', TR.user ? '#/me' : '#/login'); b.hidden = !TR.user;
    if (TR.user) TR.q('tr_notifications').select('id', { count: 'exact', head: true }).eq('is_read', false).then(function (r) { var n = r.count || 0, i = $('#bellN'); i.hidden = !n; i.textContent = n > 9 ? '9+' : n; });
  };
  TR.need = function (app) { if (TR.user) return false; app.innerHTML = '<div class="tr-narrow"><div class="tr-card"><h2>Login required</h2><p class="tr-mut">Please login to continue.</p><a class="tr-btn pri" href="#/login">Login / Sign up</a></div></div>'; sessionStorage.setItem('tr_next', location.hash); return true; };

  /* ---------- router ---------- */
  TR.route = function (re, fn) { TR.routes.push([re, fn]); };
  TR.go = function (h) { location.hash = h; };
  var seq = 0;
  TR.render = function () {
    var h = location.hash.replace(/^#/, '') || '/', n = ++seq;
    TR.cleanups.splice(0).forEach(function (f) { try { f(); } catch (e) {} });
    $('#nav').classList.remove('open'); $('#burger').setAttribute('aria-expanded', 'false');
    TR.$$('#bn a').forEach(function (a) { var b = a.getAttribute('data-b'); a.classList.toggle('on', (b === 'home' && h === '/') || (b !== 'home' && h.indexOf('/' + b) === 0) || (b === 'tours' && /^\/(tour|manage)\//.test(h))); });
    TR.$$('#nav a').forEach(function (a) { var r = a.getAttribute('data-r'); a.classList.toggle('on', (r === 'home' && h === '/') || (r !== 'home' && h.indexOf('/' + r) === 0) || (r === 'tours' && /^\/tour\//.test(h))); });
    var app = $('#app'); window.scrollTo(0, 0);
    for (var i = 0; i < TR.routes.length; i++) {
      var m = h.match(TR.routes[i][0]);
      if (m) { Promise.resolve(TR.routes[i][1](m, app, function () { return n === seq; })).catch(function (e) { if (n === seq) { app.innerHTML = '<div class="tr-empty">Something went wrong. <a href="#/">Go home</a><br><small>' + esc((e && e.message) || e) + '</small></div>'; console.warn(e); } }); return; }
    }
    app.innerHTML = '<div class="tr-empty">Page not found. <a href="#/">Go home</a></div>';
  };
  TR.start = function () {
    $('#burger').onclick = function () { var o = $('#nav').classList.toggle('open'); this.setAttribute('aria-expanded', String(o)); };
    window.addEventListener('hashchange', TR.render);
    TR.sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') TR.loadAuth().then(function () { if (/^\/login/.test(location.hash.slice(1))) TR.render(); }); });
    Promise.all([TR.loadBase().catch(function (e) { console.warn('base', e); TR.baseError = e; }), TR.loadAuth()]).then(TR.render);
  };
})();
