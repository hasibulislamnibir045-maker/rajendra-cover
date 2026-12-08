/* Control Center studios: Brand, Theme, Navigation, Homepage sections, Passport Studio — draft / publish / versions / live preview. */
(function () {
  var $ = TR.$, esc = TR.esc, CC = TR.cc, clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  var getP = function (o, p) { return p.split('.').reduce(function (a, k) { return a == null ? a : a[k]; }, o); };
  var setP = function (o, p, v) { var k = p.split('.'), l = k.pop(), t = k.reduce(function (a, x) { return a[x]; }, o); t[l] = v; };
  var FONTS = ['Playfair Display', 'Inter', 'Cormorant Garamond', 'Lora', 'Merriweather', 'DM Serif Display', 'Poppins', 'Montserrat', 'Hind Siliguri'];
  var mv = function (a, i, d) { var j = i + d; if (j < 0 || j >= a.length) return; var t = a[i]; a[i] = a[j]; a[j] = t; };

  /* ---- form field helpers (bind by data-p) ---- */
  var F = {
    t: function (W, p, l, x) { return '<label class="tr-f"><span>' + l + '</span><input data-p="' + p + '" value="' + esc(getP(W, p) || '') + '" ' + (x || '') + '></label>'; },
    a: function (W, p, l) { return '<label class="tr-f"><span>' + l + '</span><textarea data-p="' + p + '" rows="3">' + esc(getP(W, p) || '') + '</textarea></label>'; },
    c: function (W, p, l) { var v = getP(W, p) || '#000000'; return '<label class="tr-f col"><span>' + l + '</span><span class="cw"><input type="color" data-p="' + p + '" value="' + esc(/^#[0-9a-f]{6}$/i.test(v) ? v : '#000000') + '"><code>' + esc(v) + '</code></span></label>'; },
    k: function (W, p, l) { return '<label class="sw"><input type="checkbox" data-p="' + p + '"' + (getP(W, p) ? ' checked' : '') + '><i></i><span>' + l + '</span></label>'; },
    r: function (W, p, l, min, max, st) { return '<label class="tr-f"><span>' + l + ' <b>' + esc(getP(W, p)) + '</b></span><input type="range" data-p="' + p + '" data-num="1" min="' + min + '" max="' + max + '" step="' + (st || 1) + '" value="' + esc(getP(W, p)) + '"></label>'; },
    s: function (W, p, l, opts) { return '<label class="tr-f"><span>' + l + '</span><select data-p="' + p + '">' + opts.map(function (o) { return '<option' + (getP(W, p) === o ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></label>'; },
    i: function (W, p, l, w) { var v = getP(W, p); return '<div class="tr-f imgf"><span>' + l + '</span><div class="ig">' + (v ? '<i class="th" style="background-image:url(\'' + esc(v) + '\')"></i>' : '<i class="th e"></i>') + '<label class="tr-btn sm">Upload<input type="file" accept="image/*" data-up="' + p + '" data-w="' + (w || 1400) + '" hidden></label>' + (v ? '<button class="tr-btn sm bad" data-clr="' + p + '">Remove</button>' : '') + '</div></div>'; }
  };

  /* ---- generic draft/publish editor ---- */
  var editor = function (el, key, o) {
    return Promise.all([TR.q('tr_cfg').select('published,version').eq('key', key).maybeSingle(), TR.q('tr_cfg_draft').select('data,updated_at').eq('key', key).maybeSingle()]).then(function (r) {
      var pub = r[0].data, dr = r[1].data, ver = pub ? pub.version : 0, hasDraft = !!dr;
      var W = clone(TR.cfgBuild(pub ? (function (x) { x[key] = pub.published; return x; })({}) : {}, dr ? (function (x) { x[key] = dr.data; return x; })({}) : {})[key]), dirty = false, pvT;
      var status = function () { var s = $('#stS', el); if (s) s.innerHTML = dirty ? '<span class="tr-pill warn">Unsaved changes</span>' : hasDraft ? '<span class="tr-pill warn">Draft saved — not published</span>' : '<span class="tr-pill ok">Published' + (ver ? ' · v' + ver : ' · defaults') + '</span>'; };
      var pv = function () { clearTimeout(pvT); pvT = setTimeout(function () { var p = $('#stP', el); if (p && o.preview) o.preview(p, W, ctx); }, 120); };
      var ctx = { W: W, redraw: null, save: null };
      var form = function () {
        var keep = $('#stF', el) ? $('#stF', el).scrollTop : 0;
        $('#stF', el).innerHTML = o.form(W, ctx); bind(); $('#stF', el).scrollTop = keep; pv();
      };
      var change = function () { dirty = true; status(); pv(); };
      var bind = function () {
        TR.$$('[data-p]', el).forEach(function (n) {
          n.oninput = n.onchange = function () { var v = n.type === 'checkbox' ? (n.checked ? 1 : 0) : n.dataset.num ? +n.value : n.value; setP(W, n.dataset.p, v); if (n.type === 'range') { var b = n.parentNode.querySelector('b'); if (b) b.textContent = v; } if (n.type === 'color') { var c = n.parentNode.querySelector('code'); if (c) c.textContent = v; } change(); };
        });
        TR.$$('[data-up]', el).forEach(function (n) { n.onchange = function () { var f = n.files[0]; if (!f) return; TR.toast('Uploading…'); TR.upload(f, 'cms', +n.dataset.w).then(function (u) { setP(W, n.dataset.up, u); change(); form(); }).catch(TR.fail); }; });
        TR.$$('[data-clr]', el).forEach(function (n) { n.onclick = function () { setP(W, n.dataset.clr, ''); change(); form(); }; });
        TR.$$('[data-act]', el).forEach(function (n) { n.onclick = function () { o.act(n.dataset.act, n.dataset.arg, W, ctx); change(); form(); }; });
        if (o.bind) o.bind(el, W, change, form);
      };
      var save = function () { return TR.rpc('tr_cfg_save', { p_key: key, p_data: W }).then(function () { dirty = false; hasDraft = true; status(); }); };
      ctx.save = save; ctx.redraw = form;
      el.innerHTML = '<div class="cc-hd"><div><h2>' + o.title + '</h2><p class="tr-mut tr-sm">' + (o.sub || '') + '</p></div><div class="tr-row"><span id="stS"></span><button class="tr-btn" id="stV">⏱ Versions</button><button class="tr-btn" id="stD">Discard draft</button><button class="tr-btn" id="stSv">Save draft</button><button class="tr-btn gold" id="stPb">Publish</button></div></div><div class="st"><div class="st-f" id="stF"></div><div class="st-p"><div class="st-pt" id="stT"></div><div id="stP" class="st-pv"></div></div></div>';
      if (o.tools) o.tools($('#stT', el), W, ctx);
      $('#stSv').onclick = function () { CC.run(this, save, 'Draft saved'); };
      $('#stPb').onclick = function () { var b = this, note = window.prompt('Version note (optional)', ''); if (note === null) return; CC.run(b, function () { return save().then(function () { return TR.rpc('tr_cfg_publish', { p_key: key, p_note: note }); }).then(function (v) { ver = v; hasDraft = false; return TR.cfgLoad(); }).then(function () { status(); }); }, 'Published — live for everyone'); };
      $('#stD').onclick = function () { if (!TR.confirm('Discard the draft and go back to the published version?')) return; TR.rpc('tr_cfg_discard', { p_key: key }).then(function () { TR.toast('Draft discarded'); return CC.mods[key].render(el); }).catch(TR.fail); };
      $('#stV').onclick = function () { CC.versions(key, function () { TR.toast('Version loaded into draft — review and publish'); CC.mods[key].render(el); }); };
      status(); form(); window.addEventListener('beforeunload', function f() { if (!$('#stF')) return window.removeEventListener('beforeunload', f); if (dirty) { /* browser prompt is not possible to customise */ } });
    });
  };
  CC.versions = function (key, done) {
    TR.q('tr_cfg_versions').select('id,version,note,created_at').eq('key', key).order('version', { ascending: false }).limit(30).then(TR.ok).then(function (v) {
      TR.modal('Version history · ' + esc(key), v.length ? '<div class="vh">' + v.map(function (x) { return '<div class="tr-row" style="justify-content:space-between;border-bottom:1px solid var(--line);padding:8px 0"><div><b>v' + x.version + '</b> <small class="tr-mut">' + TR.fmtDT(x.created_at) + '</small><br><small>' + esc(x.note || '') + '</small></div><button class="tr-btn sm" data-rv="' + x.version + '">Restore</button></div>'; }).join('') + '</div>' : '<p class="tr-mut">Nothing published yet.</p>', function (m, close) {
        TR.$$('[data-rv]', m).forEach(function (b) { b.onclick = function () { TR.rpc('tr_cfg_restore', { p_key: key, p_version: +b.dataset.rv }).then(function () { close(); done(); }).catch(TR.fail); }; });
      });
    }).catch(TR.fail);
  };

  /* ---- scoped theme preview shell ---- */
  var themeVars = function (t) { return '--navy:' + t.navy + ';--gold:' + t.gold + ';--cream:' + t.ivory + ';--green:' + t.green + ';--r:' + t.radius + 'px;--serif:\'' + t.fh + '\',Georgia,serif;--sans:\'' + t.fb + '\',system-ui,sans-serif;'; };

  /* ================= Brand ================= */
  CC.add('brand', { t: 'Website Content', render: function (el) {
    return editor(el, 'brand', { title: 'Website content', sub: 'Name, logo, tagline and footer used across the Campus Travel site.',
      form: function (W) { return '<div class="cc-c"><div class="cc-cb">' + F.t(W, 'name', 'Brand name') + F.t(W, 'sub', 'Sub title (shown small, capitals)') + F.i(W, 'logo', 'Logo', 400) + F.t(W, 'tagline', 'Tagline') + F.t(W, 'motto', 'Motto') + F.a(W, 'footer', 'Footer disclaimer') + '</div></div>'; },
      preview: function (p, W) { p.innerHTML = '<div class="pvs"><div class="pv-top"><img src="' + esc(W.logo || '../logo.png') + '" alt=""><span><b>' + esc(W.name) + '</b><small>' + esc(W.sub) + '</small></span></div><div class="pv-hero"><h3>' + esc(W.tagline) + '</h3><em>' + esc(W.motto) + '</em></div><div class="pv-ft">' + esc(W.footer) + '</div></div>'; } });
  } });

  /* ================= Theme Studio ================= */
  CC.add('theme', { t: 'Theme Studio', render: function (el) {
    return editor(el, 'theme', { title: 'Theme Studio', sub: 'Colours, typography and corner radius for the whole site.',
      form: function (W) { return '<div class="cc-c"><header><h4>Palette</h4></header><div class="cc-cb">' + F.c(W, 'navy', 'Primary — navy') + F.c(W, 'gold', 'Accent — gold') + F.c(W, 'ivory', 'Background — ivory') + F.c(W, 'green', 'Secondary — green') + '</div></div><div class="cc-c"><header><h4>Typography &amp; shape</h4></header><div class="cc-cb">' + F.s(W, 'fh', 'Heading font', FONTS) + F.s(W, 'fb', 'Body font', FONTS) + F.r(W, 'radius', 'Corner radius', 0, 28) + '<button class="tr-btn" data-act="reset">Reset to brand defaults</button></div></div>'; },
      act: function (a, arg, W) { if (a === 'reset') Object.assign(W, clone(TR.CFG_DEF.theme)); },
      preview: function (p, W) { TR.fontLink(W.fh); TR.fontLink(W.fb); p.innerHTML = '<div class="pvs" style="' + themeVars(W) + '"><div class="pv-top"><b>Rajendra</b><nav><a>Home</a><a>Explore</a><a>Tours</a></nav></div><div class="pv-hero"><span class="kick gold">Campus Travel</span><h3>Endless Destinations</h3><p>Your campus passport to Bangladesh.</p><button class="tr-btn gold">Get your passport</button> <button class="tr-btn ghost">Explore</button></div><div class="pv-cards"><div class="tr-card"><h4>Cox’s Bazar</h4><p class="tr-mut tr-sm">The longest sea beach.</p><button class="tr-btn pri sm">Apply</button></div><div class="tr-card"><h4>Sylhet</h4><p class="tr-mut tr-sm">Tea gardens &amp; hills.</p><button class="tr-btn sm">Details</button></div></div></div>'; } });
  } });

  /* ================= Navigation ================= */
  CC.add('nav', { t: 'Navigation', render: function (el) {
    return editor(el, 'nav', { title: 'Navigation Manager', sub: 'Reorder, rename, hide or add top-menu links.',
      form: function (W) { return '<div class="cc-c"><div class="cc-cb">' + W.items.map(function (it, i) { return '<div class="ni"><span class="nb"><button data-act="up" data-arg="' + i + '">▲</button><button data-act="dn" data-arg="' + i + '">▼</button></span><input class="tr-in" data-p="items.' + i + '.l" value="' + esc(it.l) + '" placeholder="Label"><input class="tr-in" data-p="items.' + i + '.h" value="' + esc(it.h) + '" placeholder="#/page"><label class="sw s"><input type="checkbox" data-p="items.' + i + '.on"' + (it.on ? ' checked' : '') + '><i></i></label><button class="tr-btn sm bad" data-act="del" data-arg="' + i + '">✕</button></div>'; }).join('') + '<button class="tr-btn" data-act="add">+ Add link</button></div></div>'; },
      act: function (a, arg, W) { var i = +arg; if (a === 'up') mv(W.items, i, -1); else if (a === 'dn') mv(W.items, i, 1); else if (a === 'del') W.items.splice(i, 1); else if (a === 'add') W.items.push({ l: 'New link', h: '#/', on: 1 }); },
      preview: function (p, W) { p.innerHTML = '<div class="pvs"><div class="pv-top"><b>Rajendra</b><nav>' + W.items.filter(function (i) { return i.on; }).map(function (i) { return '<a>' + esc(i.l) + '</a>'; }).join('') + '</nav></div><p class="tr-mut tr-sm" style="padding:12px">Hidden links are not shown. The bottom mobile bar keeps Home · Explore · Tours · Passport · Me.</p></div>'; } });
  } });

  /* ================= Homepage sections ================= */
  var SEC_NAME = { hero: 'Hero', featured: 'Featured tour', explore: 'Explore destinations', map: 'Interactive map', embassies: 'Embassies', journey: 'Journey steps', memories: 'Memories', leaderboard: 'Leaderboard', passport: 'Passport showcase', voices: 'Student voices', custom: 'Custom banner' };
  CC.add('home', { t: 'Homepage Sections', render: function (el) {
    var dev = 'desktop';
    return editor(el, 'home', { title: 'Homepage Sections', sub: 'Show, hide, reorder and rewrite every home section, add your own banners, and upload photos.',
      form: function (W) { return W.sections.map(function (s, i) { return '<details class="cc-c sec"' + (i === 0 ? ' open' : '') + '><summary><span class="nb"><button data-act="up" data-arg="' + i + '">▲</button><button data-act="dn" data-arg="' + i + '">▼</button></span><b>' + esc(SEC_NAME[s.type] || s.type) + (s.type === 'custom' ? ' · ' + esc(s.title || '') : '') + '</b><label class="sw s"><input type="checkbox" data-p="sections.' + i + '.on"' + (s.on ? ' checked' : '') + '><i></i></label></summary><div class="cc-cb">' + F.t(W, 'sections.' + i + '.kicker', 'Small label') + F.t(W, 'sections.' + i + '.title', s.type === 'hero' ? 'Headline (use | for line breaks; last line is highlighted)' : 'Title') + (['hero', 'passport', 'custom'].indexOf(s.type) >= 0 ? F.a(W, 'sections.' + i + '.sub', 'Text') : '') + (s.type !== 'passport' ? F.i(W, 'sections.' + i + '.img', s.type === 'hero' ? 'Background photo (auto-fits)' : 'Background photo') : '') + (s.type === 'hero' ? F.t(W, 'sections.' + i + '.btn1', 'Primary button') + F.t(W, 'sections.' + i + '.btn2', 'Secondary button') : '') + (s.type === 'custom' ? F.t(W, 'sections.' + i + '.btn1', 'Button text') + F.t(W, 'sections.' + i + '.href', 'Button link (#/…)') + '<button class="tr-btn sm bad" data-act="del" data-arg="' + i + '">Delete section</button>' : '') + '</div></details>'; }).join('') + '<button class="tr-btn gold" data-act="add">+ Add custom banner section</button>'; },
      act: function (a, arg, W) { var i = +arg; if (a === 'up') mv(W.sections, i, -1); else if (a === 'dn') mv(W.sections, i, 1); else if (a === 'del') W.sections.splice(i, 1); else if (a === 'add') W.sections.push({ id: 'c' + Date.now().toString(36), type: 'custom', on: 1, kicker: 'New', title: 'Your headline', sub: 'Write something inspiring.', img: '', btn1: 'Learn more', href: '#/' }); },
      tools: function (t, W, ctx) { t.innerHTML = ['desktop', 'tablet', 'mobile'].map(function (d) { return '<button class="tr-btn sm' + (d === dev ? ' pri' : '') + '" data-dv="' + d + '">' + d + '</button>'; }).join('') + '<button class="tr-btn sm" id="pvR">↻ Save draft &amp; refresh preview</button>'; TR.$$('[data-dv]', t).forEach(function (b) { b.onclick = function () { dev = b.dataset.dv; TR.$$('[data-dv]', t).forEach(function (x) { x.classList.toggle('pri', x === b); }); var f = $('#pvF'); if (f) f.className = 'dv ' + dev; }; }); $('#pvR', t).onclick = function () { CC.run(this, function () { return ctx.save().then(function () { var f = $('#pvF'); if (f) f.contentWindow.location.reload(); }); }); }; },
      preview: function (p) { if (!$('#pvF', p)) p.innerHTML = '<iframe id="pvF" class="dv ' + dev + '" src="index.html?preview=1#/" title="Homepage preview"></iframe>'; } });
  } });

  /* ================= Passport Studio ================= */
  CC.add('passport', { t: 'Passport Studio', render: function (el) {
    var view = 'spread', page = 1;
    return editor(el, 'passport', { title: 'Passport Studio', sub: 'Design the 10-page passport: cover, paper, watermark and every page. Student data is never changed by design updates.',
      form: function (W) {
        var th = Object.keys(TR.PASS_THEMES).map(function (n) { var x = TR.PASS_THEMES[n]; return '<button class="th2" data-act="theme" data-arg="' + esc(n) + '" style="background:linear-gradient(135deg,' + x.bg + ',' + x.bg2 + ');color:' + x.gold + '">' + esc(n) + '</button>'; }).join('');
        return '<div class="cc-c"><header><h4>Theme presets</h4></header><div class="cc-cb th-row">' + th + '</div></div>' +
          '<details class="cc-c" open><summary><h4>Cover</h4></summary><div class="cc-cb">' + F.i(W, 'cover.logo', 'College logo (top of cover)', 500) + F.t(W, 'cover.title', 'Title') + F.t(W, 'cover.college', 'College name') + F.t(W, 'cover.sub', 'Sub line') + F.t(W, 'cover.note', 'Bottom note (entertainment line)') + F.c(W, 'cover.bg', 'Cover colour') + F.c(W, 'cover.bg2', 'Cover shade') + F.c(W, 'cover.gold', 'Foil colour') + F.i(W, 'cover.img', 'Cover background photo (optional)', 900) + F.i(W, 'cover.emblem', 'Emblem / sign (optional photo; replaces generated emblem)', 300) + '</div></details>' +
          '<details class="cc-c"><summary><h4>Paper &amp; typography</h4></summary><div class="cc-cb">' + F.c(W, 'paper.bg', 'Paper colour') + F.c(W, 'paper.bg2', 'Paper shade') + F.c(W, 'paper.ink', 'Ink colour') + F.c(W, 'paper.accent', 'Accent colour') + F.s(W, 'paper.font', 'Page font', FONTS) + F.k(W, 'paper.texture', 'Paper texture') + '</div></details>' +
          '<details class="cc-c"><summary><h4>Watermark</h4></summary><div class="cc-cb">' + F.k(W, 'wm.on', 'Show watermark on pages') + F.i(W, 'wm.url', 'Watermark image (empty = college logo)', 800) + F.r(W, 'wm.opacity', 'Opacity', 0.02, 0.4, 0.01) + F.r(W, 'wm.size', 'Size %', 20, 100) + '</div></details>' +
          '<details class="cc-c"><summary><h4>Pages (structure is fixed — 10 pages)</h4></summary><div class="cc-cb">' + W.pages.map(function (pg, i) { return '<div class="pgrow"><b>' + ('0' + (i + 1)).slice(-2) + '</b><input class="tr-in" data-p="pages.' + i + '.title" value="' + esc(pg.title) + '"><label class="sw s" title="Page on"><input type="checkbox" data-p="pages.' + i + '.on"' + (pg.on !== 0 ? ' checked' : '') + '><i></i></label><label class="sw s" title="Watermark"><input type="checkbox" data-p="pages.' + i + '.wm"' + (pg.wm !== 0 ? ' checked' : '') + '><i></i></label><input class="tr-in" data-p="pages.' + i + '.bg" placeholder="bg colour / image url" value="' + esc(pg.bg || '') + '"><label class="tr-btn sm">🖼<input type="file" accept="image/*" data-up="pages.' + i + '.bg" data-w="1000" hidden></label><button class="tr-btn sm" data-act="show" data-arg="' + (i + 1) + '">👁</button></div>'; }).join('') + '<small class="tr-mut">Toggles: page visible · watermark on this page</small></div></details>';
      },
      act: function (a, arg, W) {
        if (a === 'theme') { var x = TR.PASS_THEMES[arg]; Object.assign(W.cover, { bg: x.bg, bg2: x.bg2, gold: x.gold }); Object.assign(W.paper, { bg: x.paper, bg2: x.paper2, accent: x.accent }); }
        else if (a === 'show') { page = +arg; if (view === 'book') view = 'spread'; }
      },
      tools: function (t, W, ctx) { var draw = function () { t.innerHTML = [['single', 'Single page'], ['spread', 'Spread'], ['book', 'Whole book']].map(function (v) { return '<button class="tr-btn sm' + (v[0] === view ? ' pri' : '') + '" data-vw="' + v[0] + '">' + v[1] + '</button>'; }).join('') + '<select class="tr-in" id="pgS" style="width:auto">' + TR.PASS_PAGES.map(function (n, i) { return '<option value="' + (i + 1) + '"' + (page === i + 1 ? ' selected' : '') + '>' + (i + 1) + ' · ' + n + '</option>'; }).join('') + '</select>'; TR.$$('[data-vw]', t).forEach(function (b) { b.onclick = function () { view = b.dataset.vw; draw(); ctx.redraw(); }; }); $('#pgS', t).onchange = function () { page = +this.value; ctx.redraw(); }; }; draw(); ctx.tools = draw; },
      preview: function (p, W) {
        var c = TR.passMock(); p.className = 'st-pv pp';
        if (view === 'book') TR.passBook(p, c, { cfg: W, view: 'spread' });
        else TR.passBook(p, c, { cfg: W, view: view, start: view === 'single' ? page - 1 : Math.floor(page / 2) });
      } });
  } });

  /* ---- Studios coming next ---- */
  [['visa', 'Visa Studio', 'visa'], ['stamp', 'Stamp Studio', 'stamp'], ['ticket', 'Ticket Studio', 'ticket'], ['cert', 'Certificate Studio', 'certificate'], ['idcard', 'Identity Card Studio', 'ID card']].forEach(function (s) {
    CC.add(s[0], { t: s[1], soon: true, render: function (el) { el.innerHTML = '<div class="cc-hd"><h2>' + s[1] + '</h2></div>' + CC.card('Coming in the next update', '<p>The ' + s[2] + ' designer (backgrounds, logo upload, fonts, colours, field visibility, draft / publish / versions) is the next phase. Until then, generated ' + s[2] + 's keep using the built-in template — nothing is broken.</p><p class="tr-mut tr-sm">The Passport Studio and Theme Studio are already live.</p>'); } });
  });

  /* ================= System: versions ================= */
  CC.add('versions', { t: 'Versions & Backup', render: function (el) {
    return TR.q('tr_cfg').select('key,version,updated_at').order('key').then(TR.ok).then(function (r) {
      var keys = ['brand', 'theme', 'nav', 'home', 'passport', 'dash'], by = {}; r.forEach(function (x) { by[x.key] = x; });
      el.innerHTML = '<div class="cc-hd"><h2>Versions &amp; Backup</h2></div>' + CC.card('Published configuration', CC.tbl(['Setting', 'Live version', 'Updated', ''], keys.map(function (k) { var x = by[k]; return '<tr><td><b>' + k + '</b></td><td>' + (x ? 'v' + x.version : '<span class="tr-mut">defaults</span>') + '</td><td>' + (x ? TR.fmtDT(x.updated_at) : '—') + '</td><td><button class="tr-btn sm" data-h="' + k + '">History</button></td></tr>'; }))) + '<p class="tr-mut tr-sm">Every Publish saves a version. Restoring loads that version into the draft so you can review it before publishing.</p>';
      CC.act(el, '[data-h]', 'h', function (k) { CC.versions(k, function () { TR.go('#/admin/' + (k === 'dash' ? 'dash' : k)); }); });
    });
  } });
})();
