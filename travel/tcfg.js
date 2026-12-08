/* Rajendra Campus Travel — CMS config: every editable look/content value lives in tr_cfg (published) / tr_cfg_draft (preview). */
(function () {
  var $ = TR.$, esc = TR.esc;
  var PAGES = ['Identity', 'Personal information', 'Travel authorization', 'Visa records', 'Travel history', 'Destination stamps', 'Travel memories', 'Achievements', 'Certificates', 'Journey summary'];
  var DEF = {
    brand: { name: 'Rajendra', sub: 'CAMPUS TRAVEL', logo: '../logo.png', tagline: 'One College. Many Departments. Endless Destinations.', motto: 'Every Journey Deserves a Stamp.', footer: 'The Campus Passport, Embassy, Visa and Immigration features are a fictional, entertainment-themed part of Rajendra College Campus Travel. They are not official government documents.' },
    theme: { navy: '#102B45', gold: '#D6AD62', ivory: '#F7F3E9', green: '#174C43', fh: 'Playfair Display', fb: 'Inter', radius: 14 },
    nav: { items: [{ l: 'Home', h: '#/', on: 1 }, { l: 'Explore', h: '#/explore', on: 1 }, { l: 'Tours', h: '#/tours', on: 1 }, { l: 'Embassies', h: '#/embassies', on: 1 }, { l: 'Memories', h: '#/memories', on: 1 }, { l: 'Leaderboard', h: '#/leaderboard', on: 1 }, { l: 'About', h: '#/about', on: 1 }] },
    home: { sections: [
      { id: 'hero', type: 'hero', on: 1, kicker: 'Rajendra College · Campus Travel', title: 'One College.|Many Departments.|Endless Destinations.', sub: 'Your campus passport to Bangladesh — apply for departmental tours, collect digital visas, earn stamps and keep every journey.', img: '', btn1: 'Get your passport', btn2: 'Explore Bangladesh' },
      { id: 'featured', type: 'featured', on: 1, kicker: 'Featured departure', title: '' },
      { id: 'explore', type: 'explore', on: 1, kicker: 'Explore Bangladesh', title: 'Where will your next stamp be?' },
      { id: 'map', type: 'map', on: 1, kicker: 'Interactive map', title: 'Bangladesh, one pin at a time' },
      { id: 'embassies', type: 'embassies', on: 1, kicker: 'Department embassies', title: 'Every department has its own embassy' },
      { id: 'journey', type: 'journey', on: 1, kicker: 'The journey', title: 'From application to stamp' },
      { id: 'memories', type: 'memories', on: 1, kicker: 'Travel memories', title: 'Moments worth keeping' },
      { id: 'leaderboard', type: 'leaderboard', on: 1, kicker: 'Leaderboard', title: 'Top campus travelers' },
      { id: 'passport', type: 'passport', on: 1, kicker: 'Digital passport', title: 'A passport that fills up with your stories', sub: 'Permanent QR identity, visas, destination stamps, achievement badges and completion certificates — in one 10-page book you can flip through and download as a PDF.' },
      { id: 'voices', type: 'voices', on: 1, kicker: 'Student voices', title: 'What travelers say' }
    ] },
    passport: {
      cover: { bg: '#102B45', bg2: '#0a1d30', gold: '#D6AD62', img: '', emblem: '', title: 'PASSPORT', college: 'RAJENDRA COLLEGE', sub: 'FARIDPUR · BANGLADESH', note: 'For entertainment purposes only — not an official document', logo: 'college-logo.png' },
      paper: { bg: '#F7F3E9', bg2: '#efe4c8', ink: '#14202c', accent: '#B8913F', font: 'Playfair Display', texture: 1 },
      wm: { url: '', opacity: 0.06, size: 56, on: 1 },
      pages: PAGES.map(function (t, i) { return { n: i + 1, title: t, on: 1, bg: '', wm: 1 }; })
    },
    dash: { order: ['kpi', 'approvals', 'chart', 'activity', 'quick'], hidden: [] }
  };
  var THEMES = { 'Navy & Gold': { bg: '#102B45', bg2: '#0a1d30', gold: '#D6AD62', paper: '#F7F3E9', paper2: '#efe4c8', accent: '#B8913F' }, 'Emerald': { bg: '#174C43', bg2: '#0c2f29', gold: '#E2C78F', paper: '#F5F2E7', paper2: '#e6e2cb', accent: '#9a7a35' }, 'Maroon': { bg: '#5a1424', bg2: '#35091a', gold: '#D6AD62', paper: '#F9F1E6', paper2: '#efdcc4', accent: '#8a6a2d' }, 'Midnight': { bg: '#0b1220', bg2: '#05080f', gold: '#C9D6E8', paper: '#EEF1F6', paper2: '#dce3ee', accent: '#51677f' } };
  TR.CFG_DEF = DEF; TR.PASS_PAGES = PAGES; TR.PASS_THEMES = THEMES;
  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  var merge = function (a, b) { if (b == null) return a; if (Array.isArray(a) || typeof a !== 'object' || a === null) return b; var o = {}; Object.keys(a).forEach(function (k) { o[k] = k in b ? (Array.isArray(a[k]) ? b[k] : merge(a[k], b[k])) : a[k]; }); Object.keys(b).forEach(function (k) { if (!(k in o)) o[k] = b[k]; }); return o; };
  TR.cfg = clone(DEF); TR.cfgRaw = {};
  TR.preview = /[?&]preview=1/.test(location.search);
  var fix = function (c) { /* make sure structural lists are complete */
    var have = {}; (c.home.sections || []).forEach(function (s) { have[s.id] = 1; });
    DEF.home.sections.forEach(function (s) { if (!have[s.id]) c.home.sections.push(clone(s)); });
    var pg = c.passport.pages || []; PAGES.forEach(function (t, i) { if (!pg[i]) pg[i] = { n: i + 1, title: t, on: 1, bg: '', wm: 1 }; pg[i].n = i + 1; }); c.passport.pages = pg.slice(0, 10);
    return c;
  };
  TR.cfgBuild = function (pub, draft) { var c = clone(DEF); Object.keys(DEF).forEach(function (k) { if (pub && pub[k] != null) c[k] = merge(c[k], pub[k]); if (draft && draft[k] != null) c[k] = merge(c[k], draft[k]); }); return fix(c); };
  TR.cfgLoad = function () {
    var pubP = TR.q('tr_cfg').select('key,published,version').then(function (r) { return r.data || []; }, function () { return []; });
    var drP = TR.preview ? TR.q('tr_cfg_draft').select('key,data').then(function (r) { return r.data || []; }, function () { return []; }) : Promise.resolve([]);
    return Promise.all([pubP, drP]).then(function (x) {
      var pub = {}, dr = {}; TR.cfgVer = {}; x[0].forEach(function (r) { pub[r.key] = r.published; TR.cfgVer[r.key] = r.version; }); x[1].forEach(function (r) { dr[r.key] = r.data; });
      TR.cfgRaw = { pub: pub, draft: dr }; TR.cfg = TR.cfgBuild(pub, dr); TR.cfgApply();
    }).catch(function (e) { console.warn('cfg', e); TR.cfg = fix(clone(DEF)); });
  };
  /* ---- apply theme / brand / nav / footer ---- */
  var tc = function (x) { return String(x).toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); }); };
  var loaded = {};
  TR.fontLink = function (f) { if (!f || /^(Inter|Playfair Display)$/.test(f) || loaded[f]) return; loaded[f] = 1; var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(f).replace(/%20/g, '+') + ':wght@400;600;700&display=swap'; document.head.appendChild(l); };
  TR.cfgApply = function (c) {
    c = c || TR.cfg; var t = c.theme, r = document.documentElement.style;
    r.setProperty('--navy', t.navy); r.setProperty('--gold', t.gold); r.setProperty('--cream', t.ivory); r.setProperty('--green', t.green); r.setProperty('--r', (+t.radius || 14) + 'px');
    TR.fontLink(t.fh); TR.fontLink(t.fb);
    r.setProperty('--serif', "'" + t.fh + "',Georgia,serif"); r.setProperty('--sans', "'" + t.fb + "',Inter,'Hind Siliguri','Noto Sans Bengali',system-ui,sans-serif");
    var b = c.brand, br = $('.tr-brand'); if (br) br.innerHTML = '<img src="' + esc(b.logo || '../logo.png') + '" alt=""><span><b>' + esc(b.name) + '</b><small>' + esc(b.sub) + '</small></span>';
    var nav = $('#nav'); if (nav) { nav.innerHTML = c.nav.items.filter(function (i) { return i.on; }).map(function (i) { var k = (i.h.replace(/^#\/?/, '').split(/[/?]/)[0]) || 'home'; return '<a href="' + esc(i.h) + '" data-r="' + esc(k) + '">' + esc(i.l) + '</a>'; }).join(''); }
    var f = $('.tr-foot'); if (f) { var d = $('.tr-foot-in > div:first-child', f); if (d) d.innerHTML = '<b>' + esc(b.name) + ' ' + esc(tc(b.sub)) + '</b><p>“' + esc(b.tagline) + '”<br><em>“' + esc(b.motto) + '”</em></p>'; var s = $('small', f); if (s) s.textContent = b.footer; }
    document.title = b.name + ' ' + tc(b.sub);
    if (TR.preview && !$('#pvbar')) { var p = document.createElement('div'); p.id = 'pvbar'; p.className = 'pvbar'; p.textContent = 'PREVIEW — unpublished draft changes are visible only to admins'; document.body.appendChild(p); }
  };
  var lb = TR.loadBase; TR.loadBase = function () { return Promise.all([lb(), TR.cfgLoad()]); };
  /* ---- image slot helper: photo auto-fits (cover) a frame ---- */
  TR.slot = function (url, cls, fallback) { return '<div class="' + (cls || 'slot') + '" style="' + (url ? "background:#102B45 url('" + String(url).replace(/'/g, '%27') + "') center/cover no-repeat" : (fallback || '')) + '"></div>'; };
  /* ---- home assembly (sections ordered / hidden / renamed from config) ---- */
  TR.homeAssemble = function (S) {
    return TR.cfg.home.sections.filter(function (s) { return s.on; }).map(function (s) {
      if (s.type === 'custom') return '<div class="tr-wrap xw"><section class="cx rv" data-sid="' + esc(s.id) + '"' + (s.img ? " style=\"background-image:linear-gradient(90deg,#102B45e6,#102B4599),url('" + esc(s.img) + "')\"" : '') + '><span class="kick gold">' + esc(s.kicker || '') + '</span><h2>' + esc(s.title || '') + '</h2><p>' + esc(s.sub || '') + '</p>' + (s.btn1 ? '<a class="tr-btn gold lg" href="' + esc(s.href || '#/') + '">' + esc(s.btn1) + '</a>' : '') + '</section></div>';
      var x = S[s.id]; if (!x) return ''; return s.type === 'hero' ? x : '<div class="tr-wrap xw">' + x + '</div>';
    }).join('');
  };
  TR.homeApply = function (root) {
    TR.cfg.home.sections.forEach(function (s) {
      if (!s.on || s.type === 'custom') return; var el = $('[data-sid="' + s.id + '"]', root); if (!el) return;
      var k = $('.kick', el), h = $(s.type === 'hero' ? 'h1' : 'h2', el), p = $(s.type === 'hero' ? '.hx-tx > p' : (s.type === 'passport' ? '.pps-tx > p' : '.zzz'), el);
      if (k && s.kicker != null && s.kicker !== '') k.textContent = s.kicker; if (h && s.title) h.innerHTML = s.type === 'hero' ? s.title.split('|').map(function (x, i, a) { return i === a.length - 1 && a.length > 1 ? '<em>' + esc(x) + '</em>' : esc(x); }).join('<br>') : esc(s.title);
      if (p && s.sub) p.textContent = s.sub;
      if (s.type === 'hero') { if (s.img) el.style.cssText = "background:#102B45 url('" + String(s.img).replace(/'/g, '%27') + "') center/cover"; var bs = TR.$$('.hx-tx .tr-btn', el); if (bs[0] && s.btn1) bs[0].textContent = s.btn1; if (bs[1] && s.btn2) bs[1].textContent = s.btn2; }
      else if (s.img && s.type !== 'passport') el.style.backgroundImage = "linear-gradient(#f7f3e9ee,#f7f3e9ee),url('" + String(s.img).replace(/'/g, '%27') + "')";
    });
  };
})();
