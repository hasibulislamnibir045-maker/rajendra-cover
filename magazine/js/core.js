/* ============================================================
   RAJENDRA MAGAZINE :: core
   Supabase client (shares the Student Hub login), helpers, router, auth glue.
   Nothing here can change a counter: reads use RLS-protected selects, writes go
   through SECURITY DEFINER functions or Edge Functions.
   ============================================================ */
(function () {
  var URL_ = window.SUPABASE_URL || 'https://dcwzxozhgysxhcptataq.supabase.co';
  var KEY = window.SUPABASE_ANON_KEY || 'sb_publishable_i7C5FVxKNwaBPABgdFHOIQ_HKrxz5rM';
  var MG = window.MG = { URL: URL_, KEY: KEY, BASE: '/magazine/', routes: [], cleanups: [], user: null, profile: null, jury: null, cats: [], settings: {}, authHook: null, ready: false };

  MG.sb = (window.HUBDB && window.HUBDB.client) ? window.HUBDB.client() : supabase.createClient(URL_, KEY);

  /* ---------- tiny helpers ---------- */
  MG.$ = function (s, r) { return (r || document).querySelector(s); };
  MG.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  MG.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  MG.num = function (n) { n = Number(n) || 0; if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M'; if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K'; return String(n); };
  MG.date = function (d, lang) {
    if (!d) return '';
    var x = new Date(d); if (isNaN(x)) return '';
    try { return x.toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return x.toDateString(); }
  };
  MG.dateTime = function (d) { var x = new Date(d); return isNaN(x) ? '' : x.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }); };
  MG.ago = function (d) {
    var s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
    if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + 'm ago'; if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    if (s < 86400 * 7) return Math.floor(s / 86400) + 'd ago'; return MG.date(d);
  };
  MG.hue = function (str) { var h = 0; str = String(str || ''); for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 360; return h; };
  MG.uuid = function () { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }); };
  MG.debounce = function (fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); }; };
  MG.lsGet = function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  MG.lsSet = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };

  /* ---------- small session cache (avoids repeat requests) ---------- */
  MG.cache = {
    get: function (k) { try { var o = JSON.parse(sessionStorage.getItem('mg:' + k) || 'null'); if (o && o.e > Date.now()) return o.v; } catch (e) {} return null; },
    set: function (k, v, sec) { try { sessionStorage.setItem('mg:' + k, JSON.stringify({ e: Date.now() + (sec || 300) * 1000, v: v })); } catch (e) {} },
    del: function (k) { try { sessionStorage.removeItem('mg:' + k); } catch (e) {} },
    clear: function () { try { Object.keys(sessionStorage).forEach(function (k) { if (k.indexOf('mg:') === 0) sessionStorage.removeItem(k); }); } catch (e) {} }
  };

  /* ---------- data helpers ---------- */
  MG.ok = function (r) { if (r && r.error) throw r.error; return r ? r.data : null; };
  MG.rpc = function (n, a) { return MG.sb.rpc(n, a || {}).then(MG.ok); };
  MG.err = function (e) {
    var m = (e && (e.message || e.details)) || String(e || '');
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'ইন্টারনেট সংযোগ পরীক্ষা করুন';
    if (/permission denied|row-level security/i.test(m)) return 'এই কাজের অনুমতি নেই';
    return m.replace(/^.*?RAISE.*?:\s*/, '');
  };
  var tt;
  MG.toast = function (m, bad) { var t = MG.$('#mg-toast'); if (!t) return; t.textContent = m; t.className = 'mg-toast on' + (bad ? ' bad' : ''); clearTimeout(tt); tt = setTimeout(function () { t.className = 'mg-toast'; }, 3600); };
  MG.fail = function (e) { console.warn(e); MG.toast(MG.err(e), true); };

  MG.publicUrl = function (bucket, path) {
    if (!path) return '';
    if (/^https?:\/\//.test(path)) return path;
    return MG.sb.storage.from(bucket).getPublicUrl(path).data.publicUrl;
  };
  MG.coverUrl = function (p) { return MG.publicUrl('magazine-covers', p); };
  MG.avatarUrl = function (p) { return MG.publicUrl('magazine-avatars', p); };
  MG.avatar = function (a, size) {
    a = a || {}; size = size || 36;
    var nm = a.display_name || a.name || '?';
    if (a.photo_path) return '<img class="mg-ava" style="width:' + size + 'px;height:' + size + 'px" src="' + MG.esc(MG.avatarUrl(a.photo_path)) + '" alt="" loading="lazy" decoding="async">';
    return '<span class="mg-ava mg-ini" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * .42) + 'px;--h:' + MG.hue(nm) + '">' + MG.esc(Array.from(String(nm).trim())[0] || '?') + '</span>';
  };

  /* ---------- safe HTML for article bodies ---------- */
  if (window.DOMPurify) {
    DOMPurify.addHook('afterSanitizeAttributes', function (n) {
      if (n.tagName === 'A') { n.setAttribute('rel', 'noopener noreferrer nofollow ugc'); n.setAttribute('target', '_blank'); }
      if (n.tagName === 'IMG') { n.setAttribute('loading', 'lazy'); n.setAttribute('decoding', 'async'); }
    });
  }
  MG.sanitize = function (html) {
    if (!window.DOMPurify) return MG.esc(String(html || '').replace(/<[^>]*>/g, ' '));
    return DOMPurify.sanitize(String(html || ''), {
      ALLOWED_TAGS: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'h1', 'h2', 'h3', 'h4', 'blockquote', 'ul', 'ol', 'li', 'a', 'img', 'span', 'div', 'hr', 'pre', 'code', 'sub', 'sup'],
      ALLOWED_ATTR: ['href', 'src', 'alt', 'title', 'class'],
      ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|\/)/i, ALLOW_DATA_ATTR: false
    });
  };

  /* ---------- lazy external scripts ---------- */
  var loaded = {};
  MG.loadScript = function (u) {
    if (loaded[u]) return loaded[u];
    loaded[u] = new Promise(function (res, rej) { var s = document.createElement('script'); s.src = u; s.onload = res; s.onerror = function () { delete loaded[u]; rej(new Error('Script load failed')); }; document.head.appendChild(s); });
    return loaded[u];
  };
  MG.loadCss = function (u) { if (loaded[u]) return; loaded[u] = 1; var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = u; document.head.appendChild(l); };

  /* ---------- modal / dialogs ---------- */
  MG.modal = function (html, opt) {
    opt = opt || {};
    var root = MG.$('#mg-modal-root');
    var el = document.createElement('div'); el.className = 'mg-modal'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.innerHTML = '<div class="mg-sheet' + (opt.wide ? ' wide' : '') + '"><button type="button" class="mg-x" aria-label="Close">✕</button>' + html + '</div>';
    root.appendChild(el);
    document.body.classList.add('mg-lock');
    function close(v) { if (!el.parentNode) return; el.remove(); if (!root.children.length) document.body.classList.remove('mg-lock'); document.removeEventListener('keydown', onKey); if (opt.onClose) opt.onClose(v); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    el.addEventListener('mousedown', function (e) { if (e.target === el) close(); });
    el.querySelector('.mg-x').onclick = function () { close(); };
    var f = el.querySelector('input,textarea,select,button.primary'); if (f && !opt.noFocus) setTimeout(function () { try { f.focus(); } catch (e) {} }, 30);
    return { el: el, close: close };
  };
  MG.confirm = function (msg, okText, danger) {
    return new Promise(function (res) {
      var m = MG.modal('<h3 class="mg-mh">' + MG.esc(msg) + '</h3><div class="mg-mact"><button type="button" class="mg-btn ghost" data-x>বাতিল</button><button type="button" class="mg-btn ' + (danger ? 'danger' : 'primary') + '" data-ok>' + MG.esc(okText || 'ঠিক আছে') + '</button></div>', { onClose: function (v) { res(!!v); } });
      m.el.querySelector('[data-x]').onclick = function () { m.close(false); };
      m.el.querySelector('[data-ok]').onclick = function () { m.close(true); };
    });
  };
  /* fields: [{name,label,type:'text'|'textarea'|'select'|'number'|'date'|'datetime-local'|'checkbox',value,options:[[v,l]],required,max,min,placeholder,help}] */
  MG.ask = function (title, fields, okText) {
    return new Promise(function (res) {
      var h = '<h3 class="mg-mh">' + MG.esc(title) + '</h3><form class="mg-form" novalidate>';
      fields.forEach(function (f) {
        var v = f.value == null ? '' : f.value, id = 'af_' + f.name, req = f.required ? ' required' : '';
        h += '<div class="mg-f"><label for="' + id + '">' + MG.esc(f.label) + (f.required ? ' *' : '') + '</label>';
        if (f.type === 'textarea') h += '<textarea id="' + id + '" name="' + f.name + '" rows="' + (f.rows || 4) + '"' + (f.max ? ' maxlength="' + f.max + '"' : '') + req + ' placeholder="' + MG.esc(f.placeholder || '') + '">' + MG.esc(v) + '</textarea>';
        else if (f.type === 'select') h += '<select id="' + id + '" name="' + f.name + '"' + req + '>' + (f.options || []).map(function (o) { return '<option value="' + MG.esc(o[0]) + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + MG.esc(o[1]) + '</option>'; }).join('') + '</select>';
        else if (f.type === 'checkbox') h += '<label class="mg-chk"><input type="checkbox" id="' + id + '" name="' + f.name + '"' + (v ? ' checked' : '') + '> ' + MG.esc(f.text || '') + '</label>';
        else h += '<input id="' + id + '" name="' + f.name + '" type="' + (f.type || 'text') + '" value="' + MG.esc(v) + '"' + (f.max ? ' maxlength="' + f.max + '"' : '') + (f.min != null ? ' min="' + f.min + '"' : '') + req + ' placeholder="' + MG.esc(f.placeholder || '') + '">';
        if (f.help) h += '<small class="mg-help">' + MG.esc(f.help) + '</small>';
        h += '</div>';
      });
      h += '<div class="mg-err" hidden></div><div class="mg-mact"><button type="button" class="mg-btn ghost" data-x>বাতিল</button><button type="submit" class="mg-btn primary">' + MG.esc(okText || 'সংরক্ষণ') + '</button></div></form>';
      var m = MG.modal(h, { onClose: function (v) { res(v || null); } });
      var form = m.el.querySelector('form');
      m.el.querySelector('[data-x]').onclick = function () { m.close(null); };
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var out = {}, bad = '';
        fields.forEach(function (f) {
          var el = form.elements[f.name], v = f.type === 'checkbox' ? el.checked : el.value.trim();
          if (f.required && (v === '' || v === false) && f.type !== 'checkbox') bad = bad || (f.label + ' দিন');
          if (f.type === 'number' && v !== '') { v = Number(v); if (isNaN(v) || (f.min != null && v < f.min)) bad = bad || (f.label + ' সঠিক নয়'); }
          out[f.name] = v;
        });
        if (bad) { var er = form.querySelector('.mg-err'); er.textContent = bad; er.hidden = false; return; }
        m.close(out);
      });
    });
  };

  /* ---------- document meta (title, description, OG, canonical) ---------- */
  function setMeta(sel, attr, val) { var el = document.head.querySelector(sel); if (!el) { el = document.createElement(sel.indexOf('link') === 0 ? 'link' : 'meta'); var m = sel.match(/\[(\w+)="([^"]+)"\]/); if (m) el.setAttribute(m[1], m[2]); document.head.appendChild(el); } el.setAttribute(attr, val); }
  MG.meta = function (o) {
    o = o || {};
    var title = o.title ? o.title + ' · Rajendra Magazine' : 'Rajendra Magazine — Every Voice Has a Story';
    document.title = title;
    var desc = o.desc || 'রাজেন্দ্র ম্যাগাজিন — কবিতা, গল্প, প্রবন্ধ ও ক্যাম্পাসের গল্প। Every Voice Has a Story.';
    setMeta('meta[name="description"]', 'content', desc);
    setMeta('meta[property="og:title"]', 'content', o.title || 'Rajendra Magazine');
    setMeta('meta[property="og:description"]', 'content', desc);
    setMeta('meta[property="og:type"]', 'content', o.type || 'website');
    setMeta('meta[property="og:url"]', 'content', location.origin + location.pathname);
    setMeta('meta[name="twitter:card"]', 'content', o.image ? 'summary_large_image' : 'summary');
    if (o.image) setMeta('meta[property="og:image"]', 'content', o.image);
    setMeta('link[rel="canonical"]', 'href', location.origin + location.pathname);
  };

  /* ---------- routing (clean URLs: /magazine/story/<slug>) ---------- */
  MG.route = function (pattern, fn, opt) {
    var keys = [], re = new RegExp('^' + pattern.replace(/:(\w+)/g, function (_, k) { keys.push(k); return '([^/]+)'; }) + '$');
    MG.routes.push({ re: re, keys: keys, fn: fn, opt: opt || {} });
  };
  MG.path = function () { var p = location.pathname; if (p.indexOf(MG.BASE) !== 0) p = MG.BASE; return decodeURIComponent(p.slice(MG.BASE.length).replace(/\/+$/, '')); };
  MG.query = function () { return new URLSearchParams(location.search); };
  MG.go = function (url, replace) { if (url.indexOf('/') !== 0) url = MG.BASE + url; history[replace ? 'replaceState' : 'pushState']({}, '', url); return MG.render(); };
  MG.view = function (html) { MG.$('#app').innerHTML = html; return MG.$('#app'); };
  MG.loading = function () { MG.view('<div class="mg-load"><i class="mg-spin"></i></div>'); };
  MG.empty = function (msg, cta) { return '<div class="mg-empty"><div class="mg-empty-ic" aria-hidden="true">✒️</div><p>' + MG.esc(msg) + '</p>' + (cta || '') + '</div>'; };
  MG.onLeave = function (fn) { MG.cleanups.push(fn); };
  MG.page404 = function () { MG.meta({ title: 'Not found' }); MG.view('<div class="mg-wrap">' + MG.empty('পেজটি খুঁজে পাওয়া যায়নি।', '<a class="mg-btn primary" href="/magazine/" data-link>হোমে ফিরুন</a>') + '</div>'); };

  var renderTok = 0;
  MG.render = function () {
    MG.cleanups.splice(0).forEach(function (f) { try { f(); } catch (e) {} });
    MG.authHook = null;
    var tok = ++renderTok, path = MG.path(), hit = null, params = {};
    for (var i = 0; i < MG.routes.length && !hit; i++) {
      var m = MG.routes[i].re.exec(path);
      if (m) { hit = MG.routes[i]; hit.keys.forEach(function (k, j) { params[k] = decodeURIComponent(m[j + 1]); }); }
    }
    var first = path.split('/')[0];
    MG.$$('[data-r]').forEach(function (a) { var on = a.getAttribute('data-r') === first || (a.getAttribute('data-r') === 'explore' && (first === 'c' || first === 'search')); a.classList.toggle('on', on); a.setAttribute('aria-current', on ? 'page' : 'false'); });
    MG.$('#hub-menu').classList.remove('on');
    if (!hit) { MG.page404(); return Promise.resolve(); }
    var ctx = { params: params, query: MG.query(), path: path, alive: function () { return tok === renderTok; } };
    MG.loading();
    return Promise.resolve().then(function () { return MG.baseReady; }).then(function () { return hit.fn(ctx); }).catch(function (e) {
      if (!ctx.alive()) return;
      console.error(e);
      MG.view('<div class="mg-wrap">' + MG.empty(MG.err(e) || 'কিছু একটা সমস্যা হয়েছে।', '<button class="mg-btn primary" onclick="MG.render()">আবার চেষ্টা করুন</button>') + '</div>');
    });
  };

  /* ---------- auth glue (reuses Student Hub login) ---------- */
  MG.uid = function () { return MG.user ? MG.user.id : null; };
  MG.isAdmin = function () { return !!(MG.profile && MG.profile.is_admin); };
  MG.isJury = function () { return !!MG.jury; };
  MG.requireLogin = function (msg) {
    if (MG.uid()) return Promise.resolve(true);
    if (msg) MG.toast(msg);
    if (window.HubAuth) return window.HubAuth.require().then(function () { return !!MG.uid(); });
    location.href = '/'; return Promise.resolve(false);
  };
  MG.login = function () { if (window.HubAuth) window.HubAuth.open(); else location.href = '/'; };
  MG.logout = function () { if (window.HubAuth) return window.HubAuth.signOut().then(function () { MG.cache.clear(); MG.go('/magazine/'); }); };

  MG.ensureAuthor = function () {
    if (MG.authorRow) return Promise.resolve(MG.authorRow);
    if (!MG.uid()) return Promise.reject(new Error('লগইন করুন'));
    return MG.rpc('mg_ensure_author').then(function (a) { MG.authorRow = a; return a; });
  };

  function loadRoles() {
    MG.authorRow = null; MG.jury = null; MG.unread = 0;
    if (!MG.uid()) return Promise.resolve();
    return Promise.all([
      MG.sb.from('magazine_jury_members').select('id,display_name,is_active').eq('user_id', MG.uid()).eq('is_active', true).maybeSingle().then(function (r) { MG.jury = r.data || null; }),
      MG.sb.from('magazine_authors').select('id,slug,display_name,photo_path,department,session,bio,kind,is_blocked').eq('user_id', MG.uid()).maybeSingle().then(function (r) { MG.authorRow = r.data || null; }),
      MG.sb.from('magazine_notifications').select('id', { count: 'exact', head: true }).eq('is_read', false).then(function (r) { MG.unread = r.count || 0; })
    ]).catch(function () {});
  }

  function renderAcct() {
    var h = '', box = MG.$('#acct');
    if (!MG.uid()) {
      h = '<button type="button" class="mg-btn ghost sm" id="login-btn">Login</button><a class="mg-btn primary sm" href="/magazine/join" data-link>Join</a>';
    } else {
      var a = MG.authorRow || { display_name: (MG.profile && MG.profile.full_name) || (MG.user && MG.user.email) || '?' };
      h = '<a class="mg-bell" href="/magazine/me?tab=notifications" data-link aria-label="Notifications"><svg viewBox="0 0 24 24"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg>' + (MG.unread ? '<b>' + (MG.unread > 9 ? '9+' : MG.unread) + '</b>' : '') + '</a>' +
        '<span class="mg-dd"><button type="button" class="mg-me" id="me-btn" aria-haspopup="true" aria-expanded="false">' + MG.avatar(a, 34) + '</button><div class="mg-menu right" id="me-menu">' +
        '<a href="/magazine/me" data-link>My Magazine</a><a href="/magazine/write" data-link>Write a story</a>' +
        (MG.authorRow ? '<a href="/magazine/writer/' + MG.esc(MG.authorRow.slug) + '" data-link>My public profile</a>' : '') +
        (MG.isJury() ? '<a href="/magazine/jury" data-link>Jury board</a>' : '') + (MG.isAdmin() ? '<a href="/magazine/admin" data-link>Admin panel</a>' : '') +
        '<a href="/">Student Hub</a><button type="button" id="logout-btn">Sign out</button></div></span>';
    }
    box.innerHTML = h;
    var lb = MG.$('#login-btn'); if (lb) lb.onclick = MG.login;
    var lo = MG.$('#logout-btn'); if (lo) lo.onclick = MG.logout;
  }

  function onAuth(me, profile) {
    var prev = MG.uid();
    MG.user = me || null; MG.profile = profile || null;
    loadRoles().then(function () {
      renderAcct();
      var changed = prev !== MG.uid();
      if (MG.ready && changed) { if (MG.authHook) MG.authHook(); }
    });
    renderAcct();
  }

  /* ---------- base data (categories + site settings), cached ---------- */
  MG.loadBase = function () {
    var c = MG.cache.get('base');
    if (c) { MG.cats = c.cats; MG.settings = c.settings; return Promise.resolve(); }
    return Promise.all([
      MG.sb.from('magazine_categories').select('id,slug,name_bn,name_en,icon,sort_order').eq('is_active', true).order('sort_order').then(MG.ok),
      MG.sb.from('magazine_settings').select('key,value').then(MG.ok)
    ]).then(function (r) {
      MG.cats = r[0] || []; MG.settings = {}; (r[1] || []).forEach(function (s) { MG.settings[s.key] = s.value; });
      MG.cache.set('base', { cats: MG.cats, settings: MG.settings }, 300);
    });
  };
  MG.cat = function (id) { for (var i = 0; i < MG.cats.length; i++) if (MG.cats[i].id === id || MG.cats[i].slug === id) return MG.cats[i]; return null; };
  MG.setting = function (k, d) { var v = MG.settings[k]; return v == null ? d : v; };

  /* ---------- Edge Function call (server-side tracking / guest engage) ---------- */
  MG.fn = function (name, body) {
    return MG.sb.auth.getSession().then(function (r) {
      var tok = r && r.data && r.data.session ? r.data.session.access_token : null;
      return fetch(MG.URL + '/functions/v1/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: MG.KEY, Authorization: 'Bearer ' + (tok || MG.KEY) }, body: JSON.stringify(body), keepalive: true });
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'Request failed'); return j; }); });
  };
  MG.visitorId = function () { var v = MG.lsGet('mg_vid'); if (!v) { v = MG.uuid(); MG.lsSet('mg_vid', v); } return v; };

  /* ---------- image resize before upload (saves bandwidth; WebP when possible) ---------- */
  MG.resizeImage = function (file, maxW, maxH, quality, square) {
    return new Promise(function (res, rej) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return rej(new Error('শুধু JPG, PNG বা WebP ছবি দিন'));
      if (file.size > 12 * 1024 * 1024) return rej(new Error('ছবি ১২ MB এর বেশি হবে না'));
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, sx = 0, sy = 0, sw = w, sh = h;
        if (square) { var s = Math.min(w, h); sx = (w - s) / 2; sy = (h - s) / 2; sw = sh = s; w = h = s; }
        var k = Math.min(1, maxW / w, maxH / h), cw = Math.round(w * k), ch = Math.round(h * k);
        var c = document.createElement('canvas'); c.width = cw; c.height = ch;
        c.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
        URL.revokeObjectURL(u);
        c.toBlob(function (b) { if (b && b.type === 'image/webp') return res({ blob: b, ext: 'webp', type: 'image/webp' }); c.toBlob(function (j) { j ? res({ blob: j, ext: 'jpg', type: 'image/jpeg' }) : rej(new Error('ছবি প্রসেস করা যায়নি')); }, 'image/jpeg', quality); }, 'image/webp', quality);
      };
      img.onerror = function () { URL.revokeObjectURL(u); rej(new Error('ছবিটি পড়া যায়নি')); };
      img.src = u;
    });
  };
  MG.upload = function (bucket, path, o) {
    return MG.sb.storage.from(bucket).upload(path, o.blob, { contentType: o.type, upsert: true, cacheControl: '31536000' }).then(function (r) { if (r.error) throw r.error; return path; });
  };

  /* ---------- start ---------- */
  MG.start = function () {
    MG.$('#yr').textContent = new Date().getFullYear();
    // global link handling (clean URLs without full reload)
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[data-link]') : null;
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
      var href = a.getAttribute('href'); if (!href || href.indexOf(MG.BASE) !== 0) return;
      e.preventDefault(); MG.go(href);
    });
    window.addEventListener('popstate', function () { MG.render(); });
    // dropdowns
    document.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('#hub-btn,#me-btn') : null;
      MG.$$('.mg-menu.on').forEach(function (m) { if (!b || m.previousElementSibling !== b) m.classList.remove('on'); });
      if (b) { var m = b.nextElementSibling; m.classList.toggle('on'); b.setAttribute('aria-expanded', m.classList.contains('on')); }
    });
    MG.$('#search').addEventListener('submit', function (e) { e.preventDefault(); var q = MG.$('#q').value.trim(); if (q.length >= 2) MG.go('/magazine/search?q=' + encodeURIComponent(q)); });
    // top bar shadow on scroll
    window.addEventListener('scroll', function () { MG.$('#top').classList.toggle('sc', window.scrollY > 8); }, { passive: true });

    MG.baseReady = MG.loadBase().catch(function (e) { console.warn('base load failed', e); });
    if (window.HubAuth) window.HubAuth.onChange(onAuth); else renderAcct();
    MG.baseReady.then(function () { MG.ready = true; return MG.render(); });
  };
})();
