/* ===== HUB-ADMIN :: Admin Panel (ONE shared login + Supabase) =====
   - Ek login site-jure (HubAuth)
   - profiles.is_admin = true holei admin panel dekhabe
   - Notice + Routine + Resource + Tuition + Mess manage kora jay */
(function () {
  var admin = false, busy = 0, msg = '';
  var N = [], R = [], RE = [], C = [], campErr = '', REP = [], GR = [], repErr = '';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function bn(n) { return String(n).replace(/\d/g, function (d) { return '\u09E6\u09E7\u09E8\u09E9\u09EA\u09EB\u09EC\u09ED\u09EE\u09EF'[+d]; }); }
  function v(id) { var e = document.getElementById(id); return e ? String(e.value).trim() : ''; }
  function toast(m) { var t = document.createElement('div'); t.className = 'hub-toast'; t.textContent = m; document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3200); }

  function check() {
    if (!window.HUBDB || !HUBDB.user()) { admin = false; draw(); return; }
    HUBDB.isAdmin().then(function (ok) { admin = !!ok; if (admin) load(); else draw(); }).catch(function () { admin = false; draw(); });
  }
  function load() {
    if (!admin) return;
    busy = 1; draw();
    Promise.all([HUBDB.getNotices(), HUBDB.getRoutines(null, null, null), HUBDB.getResources(null, null), loadC(), loadRG()]).then(function (r) {
      N = r[0]; R = r[1]; RE = r[2]; busy = 0; draw();
    }).catch(function (e) { msg = e.message; busy = 0; draw(); });
  }
  /* campaign table na thakle (0005 run hoyni) baki panel jeno atke na thake */
  function loadC() {
    return HUBDB.getCampaigns().then(function (c) { C = c; campErr = ''; }).catch(function (e) {
      C = [];
      campErr = /hub_campaigns|PGRST205|42P01/.test((e.code || '') + ' ' + (e.message || ''))
        ? 'ক্যাম্পেইন চালু করতে আগে supabase/migrations/0005_hub_campaigns.sql ফাইলটি Supabase SQL Editor-এ RUN করুন।'
        : 'ক্যাম্পেইন লোড হয়নি: ' + e.message;
    });
  }

  function loadRG() {
    return Promise.all([HUBDB.getReps(), HUBDB.getGroups()]).then(function (a) { REP = a[0]; GR = a[1]; repErr = ''; }).catch(function (e) {
      REP = []; GR = [];
      repErr = /dept_reps|hub_groups|PGRST205|42P01/.test((e.code || '') + ' ' + (e.message || ''))
        ? 'এটি চালু করতে আগে supabase/migrations/0006_dept_reps_community.sql ফাইলটি Supabase SQL Editor-এ RUN করুন।' : 'লোড হয়নি: ' + e.message;
    });
  }
  function dsel(id, none) {
    var D = typeof DEPT !== 'undefined' ? DEPT : {};
    return '<select id="' + id + '">' + (none ? '<option value="">' + none + '</option>' : '') + Object.keys(D).map(function (k) { return '<option value="' + esc(k) + '">' + esc(D[k]) + ' (' + esc(k) + ')</option>'; }).join('') + '</select>';
  }
  function repUI() {
    if (repErr) return '<p class="hub-empty">' + esc(repErr) + '</p>';
    var h = '<p class="hub-sub">বিভাগের প্রতিনিধির <b>ইমেইল</b> দিন (সে এই ইমেইলে সাইটে অ্যাকাউন্ট খুলে লগইন করলে নিজের প্রোফাইলে "প্রতিনিধি প্যানেল" পাবে। অন্য কেউ দেখবে না)। প্রতিনিধি শুধু নিজের বিভাগের বই, নোট, সিলেবাস, প্রশ্ন ও গ্রুপ লিংক দিতে পারবে।</p>' +
      '<form class="hub-form" id="repF"><label>বিভাগ *</label>' + dsel('rp_d') + '<label>ইমেইল *</label><input id="rp_e" type="email" required placeholder="rep@gmail.com"><label>নাম (শিক্ষার্থীরা দেখবে)</label><input id="rp_n" maxlength="80" placeholder="যেমন: রাহিম উদ্দিন">' +
      '<button type="submit" class="hub-btn">প্রতিনিধি বানান</button></form><div class="hub-sub" style="margin-top:14px">মোট: <b>' + bn(REP.length) + '</b> জন প্রতিনিধি</div>';
    REP.forEach(function (r) {
      h += '<article class="hub-card"><h4>' + esc(r.name || r.email) + '</h4><p><small>' + esc((typeof DEPT !== 'undefined' && DEPT[r.dept]) || r.dept) + ' · ' + esc(r.email) + '</small></p><div class="hub-tools"><button class="hub-btn2" onclick="ADM.delRep(\'' + esc(r.id) + '\')">🗑️ সরান</button></div></article>';
    });
    return h;
  }
  function commUI() {
    if (repErr) return '<p class="hub-empty">' + esc(repErr) + '</p>';
    var P = (window.DZ && DZ.PLAT) || {};
    var h = '<form class="hub-form" id="grF"><label>কোথায় দেখাবে</label><select id="gr_s" onchange="document.getElementById(\'gr_dw\').style.display=this.value===\'dept\'?\'block\':\'none\'"><option value="college">পুরো কলেজের জন্য (হোমে কমিউনিটি সেকশন)</option><option value="dept">নির্দিষ্ট বিভাগের জন্য</option></select>' +
      '<div id="gr_dw" style="display:none"><label>বিভাগ</label>' + dsel('gr_d') + '</div>' +
      '<label>ধরন</label><select id="gr_p">' + Object.keys(P).map(function (k) { return '<option value="' + k + '">' + esc(P[k][0]) + '</option>'; }).join('') + '</select>' +
      '<label>নাম *</label><input id="gr_t" maxlength="90" required placeholder="যেমন: রাজেন্দ্র কলেজ অফিসিয়াল পেজ">' +
      '<label>ছোট বর্ণনা</label><input id="gr_x" maxlength="150"><label>লিংক (https://…) *</label><input id="gr_u" required placeholder="https://facebook.com/…">' +
      '<label>ক্রম (ছোট আগে)</label><input id="gr_o" type="number" value="0"><button type="submit" class="hub-btn">যোগ করুন</button></form>' +
      '<div class="hub-sub" style="margin-top:14px">মোট: <b>' + bn(GR.length) + '</b> লিংক</div>';
    GR.forEach(function (g) {
      h += '<article class="hub-card"><h4>' + esc(g.title) + '</h4><p><small>' + esc((P[g.platform] || [g.platform])[0]) + ' · ' + (g.scope === 'dept' ? esc((typeof DEPT !== 'undefined' && DEPT[g.dept]) || g.dept) : 'পুরো কলেজ') + '</small></p><div class="hub-tools"><a class="hub-btn2" href="' + esc(g.url) + '" target="_blank" rel="noopener">🔗 খুলুন</a><button class="hub-btn2" onclick="ADM.delGr(\'' + esc(g.id) + '\')">🗑️ মুছুন</button></div></article>';
    });
    return h;
  }
  function saveRep(e) {
    e.preventDefault();
    HUBDB.addRep({ dept: v('rp_d'), email: v('rp_e'), name: v('rp_n') }).then(function () { toast('প্রতিনিধি বানানো হয়েছে ✅'); return loadRG(); }).then(draw).catch(function (er) { toast('হয়নি: ' + er.message); });
  }
  function saveGr(e) {
    e.preventDefault();
    var sc = v('gr_s'), u = v('gr_u');
    if (!/^https:\/\/[^\s"'<>]+$/i.test(u)) return toast('লিংক https:// দিয়ে শুরু হতে হবে');
    HUBDB.addGroup({ scope: sc, dept: sc === 'dept' ? v('gr_d') : null, platform: v('gr_p'), title: v('gr_t'), description: v('gr_x') || null, url: u, sort: parseInt(v('gr_o'), 10) || 0 })
      .then(function () { toast('লিংক যোগ হয়েছে ✅'); return loadRG(); }).then(draw).catch(function (er) { toast('হয়নি: ' + er.message); });
  }

  function head() {
    return '<div class="hub-tabs">' +
      '<button class="' + (tab === 'notice' ? 'on' : '') + '" onclick="ADM.tab(\'notice\')">\uD83D\uDCE2 \u09A8\u09CB\u099F\u09BF\u09B6</button>' +
      '<button class="' + (tab === 'routine' ? 'on' : '') + '" onclick="ADM.tab(\'routine\')">\uD83D\uDCC5 \u09B0\u09C1\u099F\u09BF\u09A8</button>' +
      '<button class="' + (tab === 'resource' ? 'on' : '') + '" onclick="ADM.tab(\'resource\')">\uD83D\uDCDA \u09B0\u09BF\u09B8\u09CB\u09B0\u09CD\u09B8</button>' +
      '<button class="' + (tab === 'rep' ? 'on' : '') + '" onclick="ADM.tab(\'rep\')">🎓 প্রতিনিধি</button>' +
      '<button class="' + (tab === 'comm' ? 'on' : '') + '" onclick="ADM.tab(\'comm\')">💬 কমিউনিটি</button>' +
      '<button class="' + (tab === 'camp' ? 'on' : '') + '" onclick="ADM.tab(\'camp\')">📣 ক্যাম্পেইন</button>' +
      '</div>';
  }
  var tab = 'notice';

  function noticeUI() {
    var h = '<div class="hub-sub">\u09AE\u09CB\u099F: <b>' + bn(N.length) + '</b> \u09A8\u09CB\u099F\u09BF\u09B6</div>';
    N.forEach(function (n) {
      h += '<article class="hub-card"><h4>' + esc(n.t) + '</h4><p><small>' + esc(n.d) + ' \u00B7 ' + esc(n.c || '') + (n.dept ? ' \u00B7 ' + esc(n.dept) : '') + '</small></p>' +
        '<div class="hub-tools"><button class="hub-btn2" onclick="ADM.delN(\'' + n.id + '\')">\uD83D\uDDD1\uFE0F \u09AE\u09C1\u099B\u09C1\u09A8</button></div></article>';
    });
    return h || '<p class="hub-empty">\u0995\u09CB\u09A8\u09CB \u09A8\u09CB\u099F\u09BF\u09B6 \u09A8\u09C7\u0987</p>';
  }
  function routineUI() {
    var h = '<div class="hub-sub">\u09AE\u09CB\u099F: <b>' + bn(R.length) + '</b> \u09B0\u09C1\u099F\u09BF\u09A8</div>';
    R.forEach(function (r) {
      h += '<article class="hub-card"><h4>' + esc(r.sub) + '</h4><p><small>' + esc(r.k) + ' \u00B7 ' + esc(r.d || '') + (r.st ? ' \u00B7 ' + esc(r.st) : '') + (r.room ? ' \u00B7 ' + esc(r.room) : '') + '</small></p>' +
        '<div class="hub-tools"><button class="hub-btn2" onclick="ADM.delR(\'' + r.id + '\')">\uD83D\uDDD1\uFE0F \u09AE\u09C1\u099B\u09C1\u09A8</button></div></article>';
    });
    return h || '<p class="hub-empty">\u0995\u09CB\u09A8\u09CB \u09B0\u09C1\u099F\u09BF\u09A8 \u09A8\u09C7\u0987</p>';
  }
  function resourceUI() {
    var h = '<div class="hub-sub">\u09AE\u09CB\u099F: <b>' + bn(RE.length) + '</b> \u09B0\u09BF\u09B8\u09CB\u09B0\u09CD\u09B8</div>';
    RE.forEach(function (r) {
      h += '<article class="hub-card"><h4>' + esc(r.t) + '</h4><p><small>' + esc(r.yr || '') + ' \u00B7 ' + esc(r.type || '') + '</small></p>' +
        '<div class="hub-tools"><a class="hub-btn2" href="' + esc(r.u) + '" target="_blank" rel="noopener">\uD83D\uDD17 \u09B2\u09BF\u0982\u0995</a>' +
        '<button class="hub-btn2" onclick="ADM.delRe(\'' + r.id + '\')">\uD83D\uDDD1\uFE0F \u09AE\u09C1\u099B\u09C1\u09A8</button></div></article>';
    });
    return h || '<p class="hub-empty">\u0995\u09CB\u09A8\u09CB \u09B0\u09BF\u09B8\u09CB\u09B0\u09CD\u09B8 \u09A8\u09C7\u0987</p>';
  }

  /* ---------- Campaigns / ads ---------- */
  function today() { return HUBDB.today(); }
  function state(c) {
    if (!c.active) return 'বন্ধ';
    if (c.starts_on && c.starts_on > today()) return 'অপেক্ষায় (' + c.starts_on + ' থেকে)';
    if (c.ends_on && c.ends_on < today()) return 'মেয়াদ শেষ';
    return 'চলছে';
  }
  function campUI() {
    if (campErr) return '<p class="hub-empty">' + esc(campErr) + '</p>';
    var h = '<form class="hub-form" id="campF">' +
      '<label>কোথায় দেখাবে</label><select id="cp_place"><option value="slider">উপরের ফটো স্লাইডার</option><option value="banner">মাঝের ব্যানার</option></select>' +
      '<label>শিরোনাম *</label><input id="cp_title" maxlength="90" required>' +
      '<label>ছোট লেখা</label><input id="cp_sub" maxlength="140">' +
      '<label>ছবি (চওড়া ছবি ভালো দেখায়)</label><input id="cp_img" type="file" accept="image/*">' +
      '<label>লিংক (https://… বা tel:01…)</label><input id="cp_link" placeholder="https://">' +
      '<div class="hub-row2"><div><label>বাটনের লেখা</label><input id="cp_btn" maxlength="30" placeholder="বিস্তারিত"></div><div><label>ক্রম (ছোট আগে)</label><input id="cp_sort" type="number" step="1" value="0"></div></div>' +
      '<div class="hub-row2"><div><label>শুরু</label><input id="cp_from" type="date"></div><div><label>শেষ</label><input id="cp_to" type="date"></div></div>' +
      '<label style="display:flex;gap:8px;align-items:center"><input id="cp_ad" type="checkbox" style="width:auto">টাকা নেওয়া বিজ্ঞাপন ("বিজ্ঞাপন" লেখা দেখাবে)</label>' +
      '<button type="submit" class="hub-btn" id="cp_save">প্রকাশ করুন</button></form>' +
      '<div class="hub-sub" style="margin-top:14px">মোট: <b>' + bn(C.length) + '</b> ক্যাম্পেইন</div>';
    C.forEach(function (c) {
      h += '<article class="hub-card"><h4>' + esc(c.title) + '</h4><p><small>' + (c.placement === 'banner' ? 'ব্যানার' : 'স্লাইডার') + ' · ' + esc(state(c)) + (c.ends_on ? ' · শেষ ' + esc(c.ends_on) : '') + (c.is_ad ? ' · বিজ্ঞাপন' : '') + '</small></p>' +
        (c.image_url ? '<img src="' + esc(c.image_url) + '" alt="" style="width:100%;max-height:120px;object-fit:cover;border-radius:10px;margin-top:8px">' : '') +
        '<div class="hub-tools" style="margin:10px 0 0"><button class="hub-btn2" onclick="ADM.onC(\'' + esc(c.id) + '\',' + (c.active ? 'false' : 'true') + ')">' + (c.active ? '⏸ বন্ধ করুন' : '▶ চালু করুন') + '</button>' +
        '<button class="hub-btn2" onclick="ADM.delC(\'' + esc(c.id) + '\')">🗑️ মুছুন</button></div></article>';
    });
    return h;
  }
  /* phone-er boro chobi upload-er age choto kora */
  function shrink(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var k = Math.min(1, 1280 / im.naturalWidth, 1280 / im.naturalHeight), c = document.createElement('canvas');
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u);
        c.toBlob(function (b) { b ? res(b) : rej(new Error('ছবি প্রসেস হয়নি')); }, 'image/jpeg', .84);
      };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('ছবিটি খোলা যায়নি')); };
      im.src = u;
    });
  }
  function refreshC() { return loadC().then(function () { draw(); if (window.hubAds) hubAds(); }); }
  function saveC(e) {
    e.preventDefault();
    var title = v('cp_title'), link = v('cp_link'), from = v('cp_from'), to = v('cp_to');
    if (!title) { toast('শিরোনাম দিন'); return; }
    if (link && !/^((https?:\/\/|tel:|mailto:)[^\s"'<>]+|(tuition\.html|mess\.html|marketplace\/|#cover)[\w\-.\/#?=&%]*)$/i.test(link)) { toast('লিংকটি https:// দিয়ে শুরু করুন'); return; }
    if (from && to && to < from) { toast('শেষের তারিখ শুরুর আগে হতে পারে না'); return; }
    var b = document.getElementById('cp_save'), file = document.getElementById('cp_img').files[0];
    b.disabled = true; b.textContent = 'আপলোড হচ্ছে…';
    var row = { placement: v('cp_place'), title: title, subtitle: v('cp_sub') || null, link_url: link || null, button_text: v('cp_btn') || (link ? 'বিস্তারিত' : null),
      sort: parseInt(v('cp_sort'), 10) || 0, starts_on: from || null, ends_on: to || null, is_ad: document.getElementById('cp_ad').checked };
    (file ? shrink(file).then(HUBDB.uploadCampaignImage) : Promise.resolve(null))
      .then(function (url) { row.image_url = url; return HUBDB.addCampaign(row); })
      .then(function () { toast('✅ প্রকাশিত হয়েছে'); return refreshC(); })
      .catch(function (er) { b.disabled = false; b.textContent = 'প্রকাশ করুন'; toast('সেভ হয়নি: ' + er.message); });
  }

  function draw() {
    var w = document.getElementById('adw'); if (!w) return;
    if (!window.HUBDB || !HUBDB.user()) {
      w.innerHTML = '<p class="hub-sub" style="margin:10px 0">\u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u09AA\u09CD\u09AF\u09BE\u09A8\u09C7\u09B2 \u09A2\u09C1\u0995\u09A4\u09C7 \u0986\u0997\u09C7 \u09B2\u0997\u0987\u09A8 \u0995\u09B0\u09C1\u09A8\u0964</p>' +
        '<button class="hub-btn" style="max-width:360px" onclick="HubAuth.open()">\uD83D\uDD11 \u09B2\u0997\u0987\u09A8</button>';
      return;
    }
    if (!admin) {
      w.innerHTML = '<p class="hub-empty">\u0986\u09AA\u09A8\u09BE\u09B0 \u0985\u09CD\u09AF\u09BE\u09A1\u09AE\u09BF\u09A8 \u0985\u09A8\u09C1\u09AE\u09A4\u09BF \u09A8\u09C7\u0987\u0964 \u09AE\u09BE\u09B2\u09BF\u0995\u09C7\u09B0 \u09B8\u09BE\u09A5\u09C7 \u09AF\u09CB\u0997\u09BE\u09AF\u09CB\u0997 \u0995\u09B0\u09C1\u09A8\u0964</p>';
      return;
    }
    var h = head();
    if (busy) { w.innerHTML = h + '<p class="hub-empty">\u09B2\u09CB\u09A1 \u09B9\u099A\u09CD\u099B\u09C7\u2026</p>'; return; }
    h += tab === 'notice' ? noticeUI() : tab === 'routine' ? routineUI() : tab === 'camp' ? campUI() : tab === 'rep' ? repUI() : tab === 'comm' ? commUI() : resourceUI();
    w.innerHTML = h;
    var f = document.getElementById('campF'); if (f) f.onsubmit = saveC;
    f = document.getElementById('repF'); if (f) f.onsubmit = saveRep;
    f = document.getElementById('grF'); if (f) f.onsubmit = saveGr;
  }

  window.ADM = {
    tab: function (t) { tab = t; draw(); },
    delRep: function (id) { if (!confirm('প্রতিনিধি সরাবেন?')) return; HUBDB.delRep(id).then(loadRG).then(draw).catch(function (e) { toast('হয়নি: ' + e.message); }); },
    delGr: function (id) { if (!confirm('মুছে ফেলবেন?')) return; HUBDB.delGroup(id).then(loadRG).then(draw).catch(function (e) { toast('হয়নি: ' + e.message); }); },
    onC: function (id, on) { HUBDB.setCampaign(id, { active: on }).then(refreshC).catch(function (e) { toast('হয়নি: ' + e.message); }); },
    delC: function (id) { if (!confirm('মুছে ফেলবেন?')) return; HUBDB.delCampaign(id).then(function () { toast('মুছে ফেলা হয়েছে'); return refreshC(); }).catch(function (e) { toast('হয়নি: ' + e.message); }); },
    delN: function (id) { if (!confirm('\u09AE\u09C1\u099B\u09C7 \u09AB\u09C7\u09B2\u09AC\u09C7\u09A8?')) return; HUBDB.delNotice(id).then(function () { toast('\u09AE\u09C1\u099B\u09C7 \u09AB\u09C7\u09B2\u09BE \u09B9\u09DF\u09C7\u099B\u09C7'); load(); }); },
    delR: function (id) { if (!confirm('\u09AE\u09C1\u099B\u09C7 \u09AB\u09C7\u09B2\u09AC\u09C7\u09A8?')) return; HUBDB.delRoutine(id).then(function () { toast('\u09AE\u09C1\u099B\u09C7 \u09AB\u09C7\u09B2\u09BE \u09B9\u09DF\u09C7\u099B\u09C7'); load(); }); },
    delRe: function (id) { if (!confirm('\u09AE\u09C1\u099B\u09C7 \u09AB\u09C7\u09B2\u09AC\u09C7\u09A8?')) return; HUBDB.delResource(id).then(function () { toast('\u09AE\u09C1\u099B\u09C7 \u09AB\u09C7\u09B2\u09BE \u09B9\u09DF\u09C7\u099B\u09C7'); load(); }); }
  };

  /* View + auth sync */
  if (window.VW) VW.admin = ['\u2699\uFE0F Admin Panel', '<div id="adw"></div>', function () { check(); }];
  if (window.HubAuth) window.HubAuth.onChange(function () { admin = false; check(); });
  else var iv = setInterval(function () { if (window.HubAuth) { clearInterval(iv); window.HubAuth.onChange(function () { admin = false; check(); }); } }, 400);
})();
