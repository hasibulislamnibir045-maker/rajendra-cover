/* ===== Home dashboard: icons, screens (back button), hero slider, ads, bottom menu =====
   index.html-er inline script-er pore load hoy. */
(function () {
  var P = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    alarm: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M5 3 2 6M22 6l-3-3"/>',
    cap: '<path d="M22 10 12 5 2 10l10 5z"/><path d="M6 12.5V17c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5M22 10v6"/>',
    book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    brief: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    bag: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0"/>',
    calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15v3M8 18h.01M12 18h.01"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
    files: '<path d="M15 2H9a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V7z"/><path d="M3 7.6V20a2 2 0 0 0 2 2h9.8M15 2v5h5"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    id: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2.5"/><path d="M5.5 17c.6-2 2-2.8 3.500-2.800s2.900.8 3.500 2.800M15 9h3M15 13h3"/>',
    school: '<path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-5h6v5"/><circle cx="12" cy="11" r="1.5"/>',
    bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01M9 17h6M2 13v2M22 13v2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    sync: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M3 21v-5h5"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>'
  };
  function ic(n) { return '<svg class="hi" viewBox="0 0 24 24" aria-hidden="true">' + (P[n] || '') + '</svg>'; }
  window.hIcon = ic;
  function paint(root) { (root || document).querySelectorAll('i[data-ic]').forEach(function (e) { e.innerHTML = ic(e.dataset.ic); }); }
  paint();

  /* ---------- Screens + overlay views (phone-er back button kaj kore) ---------- */
  var LINK = { shop: 'marketplace/', tuition: 'tuition.html', mess: 'mess.html' };
  var cur = 'home', homeY = 0, wait = 0;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  function show(s) {
    s = s === 'cover' ? 'cover' : 'home';
    if (s === cur) return false;
    if (cur === 'home') homeY = window.scrollY;
    cur = s;
    $('scr-home').hidden = s !== 'home';
    $('scr-cover').hidden = s !== 'cover';
    document.body.dataset.screen = s;
    if (s === 'cover') { render(); fitP(); }
    spy();
    return true;
  }
  function toSection(id) {
    var e = $(id); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function hideV() {
    clearTimeout(wait);
    $('vw').style.display = 'none'; $('vwb').innerHTML = ''; document.body.style.overflow = '';
  }
  function showV(k, tries) {
    clearTimeout(wait);
    var b = $('vwb');
    if (SOON[k]) {
      var s = SOON[k];
      b.innerHTML = head(s[0]) + '<p style="color:var(--muted);font-size:13px;margin:6px 0 10px">🚧 এই ফিচারটি শীঘ্রই আসছে। এখানে থাকবে:</p><ul class="ul">' + s[1].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
    } else if (VW[k]) {
      b.innerHTML = head(VW[k][0]) + VW[k][1];
      if (VW[k][2]) VW[k][2]();
    } else {
      /* login / admin module internet theke load hote ektu somoy lage */
      tries = tries || 0;
      b.innerHTML = head('একটু অপেক্ষা করুন') + '<p class="hub-empty">' + (tries < 40 ? 'লোড হচ্ছে…' : 'লোড হয়নি। ইন্টারনেট দেখে পেজটি রিফ্রেশ করুন।') + '</p>';
      if (tries < 40) wait = setTimeout(function () { showV(k, tries + 1); }, 300);
    }
    paint(b);
    $('vw').style.display = 'block'; document.body.style.overflow = 'hidden';
    if (!tries) $('vw').scrollTop = 0;
  }

  window.openV = function (k) {
    if (k === 'cover') { go('cover'); return; }
    if (LINK[k]) { location.href = LINK[k]; return; }
    var st = history.state || {};
    if (st.v) history.replaceState({ s: st.s, v: k }, '');
    else history.pushState({ s: cur, v: k }, '');
    showV(k);
  };
  window.closeV = function () {
    if ($('vw').style.display !== 'block') return;
    hideV();
    if (history.state && history.state.v) history.back();
  };
  /* screen bodlano; anchor dile oi section-e scroll */
  window.go = function (s, anchor) {
    var st = history.state || {}, url = s === 'cover' ? '#cover' : location.pathname + location.search;
    if ($('vw').style.display === 'block') hideV();
    if (st.v) history.replaceState({ s: s, pushed: true }, '', url);
    else if (s !== cur) history.pushState({ s: s, pushed: true }, '', url);
    show(s);
    if (anchor) toSection(anchor);
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  window.leaveCover = function () {
    if (history.state && history.state.pushed) history.back(); else go('home');
  };
  window.addEventListener('popstate', function () {
    var st = history.state || { s: location.hash === '#cover' ? 'cover' : 'home' };
    if (st.v) { show(st.s); showV(st.v); return; }
    hideV();
    if (show(st.s)) window.scrollTo(0, st.s === 'cover' ? 0 : homeY);
  });

  /* ---------- Academic zone shortcuts ---------- */
  window.libOpen = function (term, dept) {
    openV('lib');
    if (!$('lq')) return;
    $('lq').value = term || ''; $('ld').value = dept || ''; libR();
  };

  /* ---------- "Ami" menu ---------- */
  VW.me = ['সেটিংস', '<div class="h-list" id="mew"></div>', function () {
    var me = window.stuMe && window.stuMe();
    var R = [
      ['user', me ? esc(me.n) : 'প্রোফাইল', me ? 'তথ্য, ক্লাস রুটিন ও আপডেট' : 'লগইন করুন বা নতুন অ্যাকাউন্ট খুলুন', "openV('stu')"],
      ['book', 'লাইব্রেরি', 'সব বিভাগের বই, নোট ও প্রশ্ন', "openV('lib')"],
      ['cap', 'Sports Zone', 'লাইভ স্কোর ও টুর্নামেন্ট', "location.href='sports/'"],
      ['bell', 'কলেজ নোটিশ', 'নোটিশ ও একাডেমিক আপডেট', "openV('notice')"],
      ['alarm', 'রিমাইন্ডার', 'পরীক্ষার আগে নোটিফিকেশন', "openV('noti')"],
      ['gear', 'অ্যাডমিন প্যানেল', 'ওয়েবসাইট পরিচালনা (অ্যাডমিন)', "openV('admin')"],
      ['sun', 'ডার্ক / লাইট মোড', 'পছন্দের রং বেছে নিন', "$('th').click()"],
      ['globe', 'ডেভেলপার ও যোগাযোগ', 'WhatsApp, Facebook, Gmail', "go('home','dev')"]
    ];
    $('mew').innerHTML = R.map(function (r) {
      return '<button class="h-li" onclick="' + r[3] + '"><span>' + ic(r[0]) + '</span><div><b>' + r[1] + '</b><small>' + r[2] + '</small></div>' + ic('right') + '</button>';
    }).join('');
  }];

  /* ---------- Hero slider + ads / campaigns ---------- */
  var SB = window.SUPABASE_URL || 'https://dcwzxozhgysxhcptataq.supabase.co';
  var SK = window.SUPABASE_ANON_KEY || 'sb_publishable_i7C5FVxKNwaBPABgdFHOIQ_HKrxz5rM';
  var BASE = [
    { img: 'bg.jpg', t: 'সরকারি রাজেন্দ্র কলেজ', s: 'পড়াশোনা আর ক্যাম্পাসের দরকারি সব এক জায়গায়', btn: 'কভার পেজ বানান', go: 'cover' },
    { img: 'bg2.jpg', pos: 'center 42%', t: 'টিউশন খুঁজছেন?', s: 'টিউটর প্রোফাইল ও টিউশন পোস্ট দেখুন', btn: 'Tuition Hub', go: 'tuition' },
    { t: 'চাকরির আবেদন করছেন?', s: 'ছবি ও স্বাক্ষর ঠিক মাপে, ঠিক KB-তে বানান', btn: 'ফটো রিসাইজার', go: 'resize', art: 'camera' }
  ];
  function safeLink(u) {
    u = String(u || '').trim();
    return /^(https?:\/\/|tel:|mailto:)[^\s"'<>]+$/i.test(u) || /^(tuition\.html|mess\.html|marketplace\/|#cover$)[\w\-\/.#?=&%]*$/.test(u) ? u : '';
  }
  function safeImg(u) { u = String(u || '').trim(); return /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : ''; }
  function today() { var d = new Date(), z = function (n) { return ('0' + n).slice(-2); }; return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); }
  function live(c) { var t = today(); return c && c.active !== false && (!c.starts_on || c.starts_on <= t) && (!c.ends_on || c.ends_on >= t); }
  function card(c, cls) {
    var link = c.go ? '' : safeLink(c.link), img = c.go !== undefined || c.local ? c.img : safeImg(c.img);
    var tag = c.go ? 'button' : link ? 'a' : 'div';
    var attr = c.go ? ' type="button" data-go="' + c.go + '"'
      : link ? ' href="' + esc(link) + '"' + (/^https?:/i.test(link) ? ' target="_blank" rel="noopener sponsored"' : '') : '';
    return '<' + tag + ' class="' + cls + (img ? '' : ' plain') + '"' + attr + '>' +
      (img ? '<img src="' + esc(img) + '" alt=""' + (c.pos ? ' style="object-position:' + c.pos + '"' : '') + ' onerror="this.parentNode.classList.add(\'plain\');this.remove()">' : '') +
      (c.art ? '<span class="h-art">' + ic(c.art) + '</span>' : '') +
      '<span class="h-cap">' + (c.ad ? '<small class="h-adtag">বিজ্ঞাপন</small>' : '') + '<b>' + esc(c.t) + '</b>' +
      (c.s ? '<span>' + esc(c.s) + '</span>' : '') + (c.btn && (c.go || link) ? '<em>' + esc(c.btn) + '</em>' : '') + '</span></' + tag + '>';
  }

  var track = $('heroTrack'), dots = $('heroDots'), touched = 0, shown = '';
  function index() { return track.clientWidth ? Math.round(track.scrollLeft / track.clientWidth) : 0; }
  function mark() { var i = index(); [].forEach.call(dots.children, function (d, j) { d.classList.toggle('on', i === j); }); }
  function slide(i, smooth) { track.scrollTo({ left: i * track.clientWidth, behavior: smooth ? 'smooth' : 'auto' }); }
  function drawAds(rows) {
    rows = (rows || []).filter(live).map(function (r) {
      return { place: r.placement, t: r.title, s: r.subtitle, img: r.image_url, link: r.link_url, btn: r.button_text, ad: r.is_ad };
    });
    var key = JSON.stringify(rows); if (key === shown) return; shown = key;
    var S = rows.filter(function (r) { return r.place === 'slider'; }).concat(BASE.map(function (b) { b.local = true; return b; }));
    track.innerHTML = S.map(function (c) { return card(c, 'h-slide'); }).join('');
    dots.innerHTML = S.map(function (_, i) { return '<button type="button" aria-label="স্লাইড ' + (i + 1) + '" data-i="' + i + '"></button>'; }).join('');
    slide(0); mark();
    var B = rows.filter(function (r) { return r.place === 'banner'; });
    $('ad1').innerHTML = B.slice(0, 1).map(function (c) { return card(c, 'h-ad'); }).join('');
    $('ad2').innerHTML = B.slice(1).map(function (c) { return card(c, 'h-ad'); }).join('');
  }
  track.addEventListener('scroll', mark, { passive: true });
  ['pointerdown', 'touchstart', 'wheel'].forEach(function (ev) { track.addEventListener(ev, function () { touched = Date.now(); }, { passive: true }); });
  dots.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { touched = Date.now(); slide(+b.dataset.i, true); } });
  $('scr-home').addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (b) openV(b.dataset.go); });
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!calm) setInterval(function () {
    var n = dots.children.length;
    if (n < 2 || cur !== 'home' || document.hidden || $('vw').style.display === 'block' || Date.now() - touched < 8000) return;
    slide((index() + 1) % n, true);
  }, 4500);
  window.addEventListener('resize', function () { slide(index()); });

  window.hubAds = function () {
    if (!window.fetch) return;
    fetch(SB + '/rest/v1/hub_campaigns?select=placement,title,subtitle,image_url,link_url,button_text,is_ad,starts_on,ends_on,active&active=eq.true&order=sort.asc,created_at.desc&limit=30', { headers: { apikey: SK } })
      .then(function (r) {
        if (r.ok) return r.json();
        if (r.status === 404) return [];   /* 0005 migration ekhono run hoyni */
        throw new Error(r.status);
      })
      .then(function (rows) { sv('rsh_ads', rows); drawAds(rows); })
      .catch(function () {});
  };

  /* ---------- Bottom menu highlight ---------- */
  var tick = 0;
  function spy() {
    var on = 'home';
    if (cur === 'cover') on = 'doc';
    else [['doc', 'sec-doc'], ['serv', 'sec-serv'], ['acad', 'sec-acad']].forEach(function (x) {
      var e = $(x[1]); if (e && window.scrollY > 80 && e.getBoundingClientRect().top < window.innerHeight * .4) on = x[0];
    });
    document.querySelectorAll('[data-nav]').forEach(function (b) { b.classList.toggle('on', b.dataset.nav === on); });
  }
  window.addEventListener('scroll', function () { if (!tick) tick = requestAnimationFrame(function () { tick = 0; spy(); }); }, { passive: true });

  /* ---------- Start ---------- */
  drawAds(ld('rsh_ads', []));
  window.hubAds();
  document.body.dataset.screen = 'home';
  var hash = location.hash;
  if (hash === '#cover') { history.replaceState({ s: 'cover' }, '', '#cover'); show('cover'); }
  else if (hash === '#calsec' || hash === '#dev') window.addEventListener('load', function () { toSection(hash.slice(1)); });
  spy();
})();
