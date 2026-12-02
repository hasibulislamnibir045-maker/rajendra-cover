/* ===== DZ :: বিভাগভিত্তিক বুকশেলফ + রিপ প্যানেল + কমিউনিটি লিংক =====
   Database: supabase/migrations/0006_dept_reps_community.sql
   Public data REST diye ashe (login lagbe na); upload/delete shudhu rep ba admin-er. */
(function () {
  var SB = window.SUPABASE_URL || 'https://dcwzxozhgysxhcptataq.supabase.co';
  var SK = window.SUPABASE_ANON_KEY || 'sb_publishable_i7C5FVxKNwaBPABgdFHOIQ_HKrxz5rM';
  var TYPES = ['বই', 'নোট', 'সিলেবাস', 'প্রশ্নপত্র', 'লেকচার', 'অন্যান্য'];
  var TICO = { 'বই': '📕', 'নোট': '📝', 'সিলেবাস': '📋', 'প্রশ্নপত্র': '❓', 'প্রশ্ন': '❓', 'লেকচার': '🎞️', 'অন্যান্য': '📎' };
  var COL = [['#f4623a', '#ff9a6b'], ['#0f9d62', '#46cd95'], ['#2f6fe0', '#6fa6ff'], ['#7b4be0', '#a98bff'], ['#e23c64', '#ff7d98'], ['#0f93ab', '#2fc4d8'], ['#e68a00', '#ffc04d'], ['#344d7a', '#6b86b8']];
  var PLAT = {
    facebook_page: ['Facebook পেজ', 'f', '#1877f2'], facebook_group: ['Facebook গ্রুপ', 'f', '#1877f2'],
    messenger: ['Messenger গ্রুপ', '✉', 'linear-gradient(135deg,#0a7cff,#a334fa)'], whatsapp: ['WhatsApp গ্রুপ', 'W', '#25d366'],
    telegram: ['Telegram', 'T', '#2aabee'], youtube: ['YouTube', '▶', '#e62117'], other: ['লিংক', '↗', '#5c6f93']
  };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function bn(n) { return String(n).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[+d]; }); }
  function $(id) { return document.getElementById(id); }
  function safe(u) { u = String(u || '').trim(); return /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : ''; }
  function jget(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function dname(d) { return (typeof DEPT !== 'undefined' && DEPT[d]) || d || ''; }
  function depts() { return typeof DEPT !== 'undefined' ? Object.keys(DEPT) : []; }
  function dopts(sel, none) { return (none ? '<option value="">' + none + '</option>' : '') + depts().map(function (d) { return '<option value="' + esc(d) + '"' + (d === sel ? ' selected' : '') + '>' + esc(DEPT[d]) + ' (' + esc(d) + ')</option>'; }).join(''); }
  function rest(path) {
    return fetch(SB + '/rest/v1/' + path, { headers: { apikey: SK, Authorization: 'Bearer ' + SK } }).then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; });
  }
  function toast(m) { var t = document.createElement('div'); t.className = 'hub-toast'; t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3200); }
  function myDept() { var o = jget('rsh_pf', null) || {}; return o.dd || ''; }
  function setMyDept(d) { var o = jget('rsh_pf', null) || {}; o.dd = d; jset('rsh_pf', o); }
  function mk(h, c) { var d = document.createElement('div'); d.className = c || ''; d.innerHTML = h; return d; }

  /* ---------------- Community links ---------------- */
  var G = jget('rsh_grp', []), RN = jget('rsh_rn', []), gLoaded = 0;
  function loadGroups() {
    return Promise.all([rest('hub_groups?select=*&active=eq.true&order=sort.asc,created_at.asc&limit=300'), rest('hub_rep_names?select=dept,name&limit=300')]).then(function (a) {
      G = a[0] || []; RN = a[1] || []; gLoaded = 1; jset('rsh_grp', G); jset('rsh_rn', RN);
    });
  }
  function gcard(g) {
    var p = PLAT[g.platform] || PLAT.other, u = safe(g.url); if (!u) return '';
    return '<a class="cm-card" href="' + esc(u) + '" target="_blank" rel="noopener"><span class="cm-badge" style="background:' + p[2] + '">' + p[1] + '</span><div><b>' + esc(g.title) + '</b><small>' + p[0] + (g.description ? ' · ' + esc(g.description) : '') + '</small></div><em>যুক্ত হন</em></a>';
  }
  function college() { return G.filter(function (g) { return g.scope === 'college'; }); }
  function ofDept(d) { return G.filter(function (g) { return g.scope === 'dept' && g.dept === d; }); }
  var homeDept = '';
  function drawHome() {
    var w = $('commw'); if (!w) return;
    var c = college(), h = '';
    h += '<div class="cm-h">🏛 কলেজের পেজ ও গ্রুপ</div>';
    h += c.length ? '<div class="cm-grid">' + c.map(gcard).join('') + '</div>' : '<div class="cm-empty">শীঘ্রই আসছে। অ্যাডমিন লিংক দিলে রাজেন্দ্র কলেজের Facebook পেজ ও গ্রুপ এখানে দেখা যাবে।</div>';
    homeDept = homeDept || myDept() || '';
    h += '<div class="cm-h" style="margin-top:12px">🎓 বিভাগের গ্রুপ <select id="cmd" aria-label="বিভাগ">' + dopts(homeDept, 'বিভাগ বেছে নিন') + '</select></div>';
    var dg = homeDept ? ofDept(homeDept) : [];
    h += homeDept ? (dg.length ? '<div class="cm-grid">' + dg.map(gcard).join('') + '</div>' : '<div class="cm-empty">এই বিভাগের গ্রুপ লিংক এখনো দেওয়া হয়নি। বিভাগের প্রতিনিধি বা অ্যাডমিন দিলে এখানে আসবে।</div>') : '<div class="cm-empty">উপরে নিজের বিভাগ বেছে নিন।</div>';
    w.innerHTML = h;
    var s = $('cmd'); if (s) s.onchange = function () { homeDept = s.value; drawHome(); };
  }
  function initHome() { drawHome(); loadGroups().then(drawHome); }

  /* ---------------- Bookshelf (profile) ---------------- */
  var ST = { dept: '', type: 'all', q: '', items: [], loaded: '', rep: [], canDept: [] };
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function perRow() { return window.innerWidth >= 700 ? 5 : 3; }
  function repLine(d) {
    var n = RN.filter(function (r) { return r.dept === d && r.name; }).map(function (r) { return r.name; });
    return n.length ? '<div class="bs-rep">🎓 বিভাগ প্রতিনিধি: <b>' + esc(n.join(', ')) + '</b></div>' : '';
  }
  function shelfHTML() {
    var d = ST.dept;
    if (!d) return '<div class="bs-pick"><p>নিজের বিভাগ বেছে নিলে ওই বিভাগের সব বই, নোট, সিলেবাস ও প্রশ্ন এখানে সাজানো থাকবে।</p><select id="bsd">' + dopts('', 'বিভাগ বেছে নিন') + '</select></div>';
    var all = ST.items, types = ['all'];
    all.forEach(function (x) { var t = x.type || 'অন্যান্য'; if (types.indexOf(t) < 0) types.push(t); });
    var q = ST.q.toLowerCase();
    var list = all.filter(function (x) { return (ST.type === 'all' || (x.type || 'অন্যান্য') === ST.type) && (!q || (x.t + ' ' + x.a + ' ' + x.yr).toLowerCase().indexOf(q) >= 0); });
    var h = '<div class="bs-top"><div><b>' + esc(dname(d)) + ' বিভাগ</b><small>' + bn(all.length) + 'টি জিনিস</small></div><button type="button" id="bsc">বিভাগ বদলান</button></div>';
    h += '<div class="bs-tabs">' + types.map(function (t) { return '<button type="button" data-t="' + esc(t) + '" class="' + (ST.type === t ? 'on' : '') + '">' + (t === 'all' ? 'সব' : (TICO[t] || '📎') + ' ' + esc(t)) + '</button>'; }).join('') + '</div>';
    if (all.length > 6) h += '<input class="bs-q" id="bsq" placeholder="🔎 বই বা নোট খুঁজুন" value="' + esc(ST.q) + '">';
    if (!ST.loaded) h += '<div class="bs-empty">লোড হচ্ছে…</div>';
    else if (!list.length) h += '<div class="bs-empty">' + (all.length ? 'কিছু পাওয়া যায়নি।' : 'এই বিভাগের শেলফ এখনো ফাঁকা। প্রতিনিধি আপলোড করলে এখানে সাজানো হবে।') + '</div>';
    else {
      var n = perRow();
      h += '<div class="bs-case">';
      for (var i = 0; i < list.length; i += n) {
        h += '<div class="bs-row">' + list.slice(i, i + n).map(function (x) {
          var c = COL[hash(x.t) % COL.length], t = x.type || 'অন্যান্য';
          return '<button type="button" class="bs-book" data-id="' + esc(x.id) + '" style="--x:' + c[0] + ';--y:' + c[1] + '"><span class="bs-tag">' + esc(t) + '</span><i>' + (TICO[t] || '📎') + '</i><b>' + esc(x.t) + '</b><small>' + esc(x.a || x.yr || '') + '</small></button>';
        }).join('') + '</div>';
      }
      h += '</div>';
    }
    return h + repLine(d);
  }
  function drawShelf() { var w = $('pf-shelf'); if (!w) return; w.innerHTML = shelfHTML(); bindShelf(w); }
  function bindShelf(w) {
    var s = $('bsd'); if (s) s.onchange = function () { if (s.value) pickDept(s.value); };
    var c = $('bsc'); if (c) c.onclick = function () { ST.dept = ''; drawShelf(); };
    var q = $('bsq'); if (q) q.oninput = function () { ST.q = q.value; var p = q.selectionStart; drawShelf(); var n = $('bsq'); if (n) { n.focus(); n.setSelectionRange(p, p); } };
    w.onclick = function (e) {
      var t = e.target.closest('[data-t]'); if (t) { ST.type = t.dataset.t; drawShelf(); return; }
      var b = e.target.closest('.bs-book'); if (b) openBook(b.dataset.id);
    };
  }
  function pickDept(d) { setMyDept(d); ST.dept = d; ST.type = 'all'; ST.q = ''; ST.loaded = ''; loadItems(); drawShelf(); drawGroups(); }
  function loadItems() {
    var d = ST.dept; if (!d) return Promise.resolve();
    var key = 'rsh_bs_' + d, cached = jget(key, null);
    if (cached && ST.loaded !== d) { ST.items = cached; ST.loaded = d; drawShelf(); }
    return rest('resources?select=*&dept=eq.' + encodeURIComponent(d) + '&order=created_at.desc&limit=300').then(function (a) {
      if (ST.dept !== d) return;
      ST.items = a.map(function (x) { return { id: x.id, t: x.title, dept: x.dept, yr: x.yr || '', type: x.type || 'অন্যান্য', u: x.url, a: x.author || '' }; });
      ST.loaded = d; jset(key, ST.items); drawShelf(); drawRep();
    });
  }
  function openBook(id) {
    var x = ST.items.filter(function (i) { return String(i.id) === String(id); })[0]; if (!x) return;
    var c = COL[hash(x.t) % COL.length], u = safe(x.u), t = x.type || 'অন্যান্য';
    var o = mk('<div class="bs-sheet"><button class="bs-x" type="button" aria-label="বন্ধ">✕</button><div class="bs-big" style="--x:' + c[0] + ';--y:' + c[1] + '"><i>' + (TICO[t] || '📎') + '</i><b>' + esc(x.t) + '</b></div>' +
      '<h4>' + esc(x.t) + '</h4><p>' + [t, x.a, x.yr, dname(x.dept)].filter(Boolean).map(esc).join(' · ') + '</p>' +
      (u ? '<a class="bs-open" href="' + esc(u) + '" target="_blank" rel="noopener">📖 খুলুন / ডাউনলোড</a>' : '<p class="bs-empty">লিংক নেই</p>') + '</div>', 'bs-modal');
    o.onclick = function (e) { if (e.target === o || e.target.closest('.bs-x')) o.remove(); };
    document.body.appendChild(o);
  }

  /* ---------------- Dept groups card (profile) ---------------- */
  function drawGroups() {
    var w = $('pf-groups'); if (!w) return;
    var d = ST.dept, g = d ? ofDept(d) : [];
    w.innerHTML = '<div class="pf-ch"><b>💬 আমার বিভাগের কমিউনিটি</b><button type="button" onclick="go(\'home\',\'sec-comm\')">সব গ্রুপ</button></div>' +
      (!d ? '<div class="cm-empty">বুকশেলফে নিজের বিভাগ বেছে নিলে এখানে বিভাগের Messenger, WhatsApp ও Facebook গ্রুপ দেখা যাবে।</div>'
        : g.length ? '<div class="cm-grid">' + g.map(gcard).join('') + '</div>' : '<div class="cm-empty">' + esc(dname(d)) + ' বিভাগের গ্রুপ লিংক এখনো দেওয়া হয়নি। বিভাগের প্রতিনিধি বা অ্যাডমিন দিলে এখানে আসবে।</div>');
  }

  /* ---------------- Rep panel (shudhu rep / admin dekhe) ---------------- */
  var RPD = '', RPOK = 0, MYG = [];
  function drawRep() {
    var w = $('pf-rep'); if (!w) return;
    if (!RPOK || !ST.canDept.length) { w.innerHTML = ''; return; }
    if (ST.canDept.indexOf(RPD) < 0) RPD = ST.canDept.indexOf(ST.dept) >= 0 ? ST.dept : ST.canDept[0];
    var mine = ST.dept === RPD ? ST.items : null;
    w.innerHTML = '<div class="pf-card rp"><div class="pf-ch"><b>🎓 প্রতিনিধি প্যানেল</b>' + (ST.canDept.length > 1 ? '<select id="rpd">' + ST.canDept.map(function (d) { return '<option value="' + esc(d) + '"' + (d === RPD ? ' selected' : '') + '>' + esc(dname(d)) + '</option>'; }).join('') + '</select>' : '<span class="rp-d">' + esc(dname(RPD)) + '</span>') + '</div>' +
      '<p class="rp-n">শুধু আপনি এই প্যানেল দেখছেন। এই বিভাগের শিক্ষার্থীরা আপলোড করা সবকিছু নিজের বুকশেলফে দেখবে।</p>' +
      '<form id="rpf"><div class="r2"><div><label>ধরন</label><select id="rpt">' + TYPES.map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select></div><div><label>বর্ষ / সেমিস্টার</label><input id="rpy" maxlength="40" placeholder="১ম বর্ষ"></div></div>' +
      '<label>নাম / শিরোনাম *</label><input id="rpn" maxlength="120" required placeholder="যেমন: Introduction to Poetry">' +
      '<label>লেখক (ঐচ্ছিক)</label><input id="rpa" maxlength="80">' +
      '<label>ফাইল (PDF/ছবি/Word, সর্বোচ্চ ২৫MB)</label><input id="rpfile" type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.epub,image/*">' +
      '<label>অথবা লিংক (Google Drive ইত্যাদি, https://…)</label><input id="rpl" placeholder="https://">' +
      '<button class="pf-cta rp-btn" type="submit" id="rps">⬆ শেলফে যোগ করুন</button></form>' +
      '<div class="pf-ch" style="margin-top:12px"><b>এই বিভাগের আপলোড</b><small>' + bn(mine ? mine.length : 0) + 'টি</small></div>' +
      '<div class="rp-list">' + (mine && mine.length ? mine.map(function (x) { return '<div><span>' + (TICO[x.type] || '📎') + '</span><b>' + esc(x.t) + '</b><button type="button" data-rm="' + esc(x.id) + '" aria-label="মুছুন">✕</button></div>'; }).join('') : '<p class="cm-empty">কিছু আপলোড করা হয়নি</p>') + '</div>' +
      '<div class="pf-ch" style="margin-top:12px"><b>কমিউনিটি লিংক যোগ</b></div>' +
      '<form id="rpg"><div class="r2"><div><label>কোথায়</label><select id="rgp">' + Object.keys(PLAT).map(function (k) { return '<option value="' + k + '">' + PLAT[k][0] + '</option>'; }).join('') + '</select></div><div><label>নাম</label><input id="rgt" maxlength="90" required placeholder="১ম বর্ষ গ্রুপ"></div></div><label>লিংক (https://…)</label><input id="rgu" required placeholder="https://chat.whatsapp.com/…"><button class="pf-cta rp-btn" type="submit">+ লিংক যোগ করুন</button></form>' +
      '<div class="rp-list">' + MYG.map(function (g) { return '<div><span class="cm-badge sm" style="background:' + (PLAT[g.platform] || PLAT.other)[2] + '">' + (PLAT[g.platform] || PLAT.other)[1] + '</span><b>' + esc(g.title) + '</b><button type="button" data-rg="' + esc(g.id) + '" aria-label="মুছুন">✕</button></div>'; }).join('') + '</div></div>';
    bindRep(w);
  }
  function bindRep(w) {
    var s = $('rpd'); if (s) s.onchange = function () { RPD = s.value; if (RPD !== ST.dept) { ST.dept = RPD; ST.loaded = ''; loadItems(); drawShelf(); drawGroups(); } loadMyG(); };
    $('rpf').onsubmit = function (e) {
      e.preventDefault();
      var f = $('rpfile').files[0], l = $('rpl').value.trim(), b = $('rps');
      if (!f && !safe(l)) return toast('ফাইল দিন অথবা https:// লিংক দিন');
      if (f && f.size > 26214400) return toast('ফাইল ২৫MB-এর বেশি');
      b.disabled = true; b.textContent = 'আপলোড হচ্ছে…';
      Promise.resolve(f ? HUBDB.uploadResourceFile(f, RPD) : safe(l)).then(function (url) {
        return HUBDB.addResource({ t: $('rpn').value.trim(), dept: RPD, yr: $('rpy').value.trim(), type: $('rpt').value, u: url, a: $('rpa').value.trim() });
      }).then(function () { toast('শেলফে যোগ হয়েছে ✅'); ST.loaded = ''; return loadItems(); }).catch(function (er) { toast('হয়নি: ' + (er.message || er)); b.disabled = false; b.textContent = '⬆ শেলফে যোগ করুন'; });
    };
    $('rpg').onsubmit = function (e) {
      e.preventDefault(); var u = safe($('rgu').value);
      if (!u) return toast('লিংক https:// দিয়ে শুরু হতে হবে');
      HUBDB.addGroup({ scope: 'dept', dept: RPD, platform: $('rgp').value, title: $('rgt').value.trim(), url: u }).then(function () { toast('লিংক যোগ হয়েছে ✅'); return loadGroups(); }).then(function () { return loadMyG(); }).then(drawGroups).catch(function (er) { toast('হয়নি: ' + (er.message || er)); });
    };
    w.onclick = function (e) {
      var r = e.target.closest('[data-rm]'), g = e.target.closest('[data-rg]');
      if (r) {
        if (!confirm('এটি শেলফ থেকে মুছবেন?')) return;
        var it = ST.items.filter(function (i) { return String(i.id) === r.dataset.rm; })[0];
        HUBDB.delResource(r.dataset.rm).then(function () { return it && HUBDB.delResourceFile(it.u); }).then(function () { toast('মুছে ফেলা হয়েছে'); ST.loaded = ''; return loadItems(); }).catch(function (er) { toast('হয়নি: ' + er.message); });
      }
      if (g) { if (!confirm('লিংকটি মুছবেন?')) return; HUBDB.delGroup(g.dataset.rg).then(function () { return loadGroups(); }).then(function () { return loadMyG(); }).then(drawGroups).catch(function (er) { toast('হয়নি: ' + er.message); }); }
    };
  }
  function loadMyG() { MYG = ofDept(RPD); drawRep(); return Promise.resolve(); }
  function detectRep() {
    RPOK = 0; ST.canDept = [];
    if (!window.HUBDB || !HUBDB.user()) { drawRep(); return; }
    Promise.all([HUBDB.isAdmin().catch(function () { return false; }), HUBDB.myRepDepts().catch(function () { return []; })]).then(function (a) {
      ST.canDept = a[0] ? depts() : a[1]; RPOK = 1; RPD = ''; MYG = []; drawRep(); if (ST.canDept.length) { RPD = ST.canDept.indexOf(ST.dept) >= 0 ? ST.dept : ST.canDept[0]; MYG = ofDept(RPD); drawRep(); }
    });
  }

  /* profile-e boshano holo: student.js draw() er por ekhane call hoy */
  function mount() {
    ST.dept = myDept(); ST.type = 'all'; ST.q = '';
    drawShelf(); drawGroups(); drawRep();
    if (ST.dept) loadItems();
    loadGroups().then(function () { drawGroups(); drawShelf(); MYG = ofDept(RPD); drawRep(); });
    detectRep();
  }
  window.DZ = { mount: mount, initHome: initHome, PLAT: PLAT, TYPES: TYPES, esc: esc };
  if (document.readyState !== 'loading') setTimeout(initHome, 0); else document.addEventListener('DOMContentLoaded', initHome);
})();
