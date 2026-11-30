/* =============================================================
   tuition-app.js — Tuition Hub: রাউটিং, হেডার, পাবলিক পেজ ও ফর্ম
   লাগে: hubdb.js, tuition-core.js, tuition-data.js, tuition-dash.js
   ============================================================= */
(function () {
  'use strict';
  var T = window.TN, D = window.TuitionData, H = window.HUBDB;
  if (!T || !D || !H) { console.error('tuition-app: দরকারি script load হয়নি'); return; }
  var $ = T.$, esc = T.esc, bn = T.bn, ic = T.ic;

  var CATEGORIES = ['বাসায় টিউশন', 'অনলাইন টিউশন', 'কোচিং সেন্টারে পড়ানোর জন্য', 'গৃহ শিক্ষক / অভিভাবকের',
    'বিশেষ যত্ন / দুর্বল শিক্ষার্থীর', 'কম্পিউটার / প্রোগ্রামিং'];

  /* ctx: এখনকার ব্যবহারকারী */
  var ctx = { user: null, admin: false, tutor: null, saved: {}, applied: {}, ready: false };
  var ctxPromise = null;
  var postCache = {};
  var seq = 0; /* পুরনো রিকোয়েস্টের ফল নতুন পেজে বসা আটকায় */

  function quiet(p, fallback) { return Promise.resolve(p).catch(function (e) { console.warn(e); return fallback; }); }

  async function loadContext() {
    var user = await quiet(Promise.resolve().then(H.session), null);
    var c = { user: user, admin: false, tutor: null, saved: {}, applied: {}, ready: await D.ready() };
    if (user) {
      var r = await Promise.all([quiet(H.isAdmin(), false), quiet(D.myTutor(user.id), null), quiet(D.savedIds(user.id), {})]);
      c.admin = r[0]; c.tutor = r[1]; c.saved = r[2];
      var apps = await quiet(D.myApplications(c.tutor), []);
      apps.forEach(function (a) { if (a.post && a.post.id) c.applied[a.post.id] = a.status; });
    }
    Object.assign(ctx, c);
    return ctx;
  }
  function refreshContext() { ctxPromise = loadContext(); return ctxPromise; }

  /* =========================================================
     হেডার: লগইন / নোটিফিকেশন / প্রোফাইল
     ========================================================= */
  function renderHeader() {
    var el = $('headerActions');
    if (!ctx.user) {
      el.innerHTML = '<button type="button" class="btn btn--primary btn--sm" data-act="login">লগইন</button>';
      return;
    }
    var name = (ctx.tutor && ctx.tutor.full_name) || (ctx.user.user_metadata && ctx.user.user_metadata.full_name) || ctx.user.email;
    el.innerHTML =
      '<button type="button" class="iconbtn bell" data-act="notifications" aria-label="নোটিফিকেশন">' + ic('bell') + '<b id="bellDot" hidden></b></button>' +
      '<button type="button" class="avabtn" data-act="menu" aria-label="আমার অ্যাকাউন্ট">' + T.avatar(name, ctx.tutor && ctx.tutor.photoUrl) + '</button>';
    quiet(D.notifications(ctx.user.id), []).then(function (ns) {
      var n = ns.filter(function (x) { return !x.is_read; }).length, dot = $('bellDot');
      if (dot && n) { dot.hidden = false; dot.textContent = n > 9 ? '৯+' : bn(n); }
    });
  }
  async function openNotifications() {
    var s = T.sheet('নোটিফিকেশন', '<div class="stack">' + T.skeleton('job', 2) + '</div>');
    var body = s.querySelector('.sheet__body');
    try {
      var ns = await D.notifications(ctx.user.id);
      body.innerHTML = ns.length ? '<ul class="notifs">' + ns.map(function (n) {
        var link = /^#[a-z\/-]*$/.test(n.link || '') ? n.link : '#dashboard';
        return '<li><a href="' + link + '" data-close class="' + (n.is_read ? '' : 'is-new') + '"><b>' + esc(n.title) + '</b><span>' + esc(n.body) + '</span><small>' + T.timeAgo(n.created_at) + '</small></a></li>';
      }).join('') + '</ul>' : T.empty('bell', 'কোনো নোটিফিকেশন নেই');
      await D.markAllRead(ctx.user.id);
      var dot = $('bellDot'); if (dot) dot.hidden = true;
    } catch (e) { body.innerHTML = T.empty('alert', 'নোটিফিকেশন আনা যায়নি', e.message); }
  }
  function openMenu() {
    var items = [['#dashboard', 'grid', 'ড্যাশবোর্ড'], ['#dashboard/profile', 'user', 'আমার টিউটর প্রোফাইল'],
      ['#dashboard/saved', 'heart', 'সেভ করা পোস্ট'], ['#post', 'plus', 'নতুন টিউশন পোস্ট']];
    if (ctx.admin) items.push(['#dashboard/admin', 'shield', 'অ্যাডমিন প্যানেল']);
    T.sheet('আমার অ্যাকাউন্ট', '<p class="muted">' + esc(ctx.user.email || '') + '</p><nav class="menu">' +
      items.map(function (i) { return '<a href="' + i[0] + '" data-close>' + ic(i[1]) + i[2] + '</a>'; }).join('') +
      '<button type="button" data-act="logout">' + ic('logout') + 'লগআউট</button></nav>');
  }

  function openLogin(mode) {
    mode = mode || 'in';
    var up = mode === 'up';
    var s = T.sheet(up ? 'নতুন অ্যাকাউন্ট' : 'লগইন',
      '<div class="seg"><button type="button" data-mode="in" class="' + (up ? '' : 'is-on') + '">লগইন</button><button type="button" data-mode="up" class="' + (up ? 'is-on' : '') + '">রেজিস্টার</button></div>' +
      '<form class="form" id="authForm">' +
        (up ? '<label>নাম<input id="auName" required autocomplete="name"></label>' : '') +
        '<label>ইমেইল<input id="auEmail" type="email" required autocomplete="email"></label>' +
        '<label>পাসওয়ার্ড<input id="auPass" type="password" required minlength="6" autocomplete="' + (up ? 'new-password' : 'current-password') + '"></label>' +
        '<button class="btn btn--primary btn--block">' + (up ? 'অ্যাকাউন্ট খুলুন' : 'লগইন করুন') + '</button><div id="auMsg" aria-live="polite"></div>' +
      '</form><p class="hint">হাবের মূল অ্যাকাউন্ট দিয়েই লগইন হবে।</p>');
    s.querySelectorAll('[data-mode]').forEach(function (b) { b.addEventListener('click', function () { openLogin(b.dataset.mode); }); });
    s.querySelector('form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var btn = e.target.querySelector('button'); btn.disabled = true;
      try {
        var email = $('auEmail').value.trim(), pass = $('auPass').value;
        if (up) await H.signUp($('auName').value.trim(), email, pass); else await H.signIn(email, pass);
        var user = await H.session();
        if (!user) { notice($('auMsg'), 'ইমেইলে পাঠানো লিংকে ক্লিক করে তারপর লগইন করুন।', 'info'); btn.disabled = false; return; }
        T.closeSheet(); T.toast('লগইন হয়েছে', 'ok');
        await refreshContext(); renderHeader(); route(true);
      } catch (err) {
        btn.disabled = false;
        var m = String(err.message || '');
        if (/invalid login/i.test(m)) m = 'ইমেইল বা পাসওয়ার্ড মিলছে না';
        else if (/already registered/i.test(m)) m = 'এই ইমেইলে আগেই অ্যাকাউন্ট আছে';
        notice($('auMsg'), m, 'bad');
      }
    });
  }
  function notice(el, msg, kind) { if (el) el.innerHTML = msg ? '<div class="note note--' + (kind || 'info') + '">' + esc(msg) + '</div>' : ''; }
  function loginGate(el, text) {
    el.innerHTML = '<div class="note note--info">' + ic('lock') + '<span>' + esc(text) + '</span><button type="button" class="btn btn--primary btn--sm" data-act="login">লগইন</button></div>';
  }

  /* =========================================================
     কার্ড রেন্ডার
     ========================================================= */
  async function renderJobs(el, rows, append, emptyHtml) {
    rows.forEach(function (p) { postCache[p.id] = p; });
    var html = rows.map(function (p) { return T.postCard(p, ctx); }).join('');
    if (append) el.insertAdjacentHTML('beforeend', html);
    else el.innerHTML = html || emptyHtml || T.empty('inbox', 'কোনো টিউশন পাওয়া যায়নি');
    var counts = await quiet(D.applicantCounts(rows.map(function (p) { return p.id; })), {});
    rows.forEach(function (p) {
      if (!counts[p.id]) return;
      var link = el.querySelector('[data-act="save"][data-id="' + CSS.escape(p.id) + '"]');
      var card = link && link.closest('.job');
      var meta = card && card.querySelector('.job__meta');
      if (meta) meta.textContent = T.timeAgo(p.created_at) + ' · ' + bn(counts[p.id]) + ' জন আবেদন করেছেন';
    });
  }

  /* =========================================================
     হোম
     ========================================================= */
  function statCard(n, label) { return '<div><b>' + bn(n) + '</b><span>' + label + '</span></div>'; }
  async function viewHome(token) {
    var jobs = $('homeJobs'), tut = $('homeTutors');
    if (!jobs.children.length) jobs.innerHTML = T.skeleton('job', 3);
    if (!tut.children.length) tut.innerHTML = T.skeleton('tutor', 4);
    D.stats().then(function (s) {
      var el = $('stats');
      var items = [[s.posts, 'চলমান পোস্ট'], [s.tutors, 'ভেরিফায়েড টিউটর'], [s.applications, 'মোট আবেদন'], [s.matches, 'সফল ম্যাচিং']]
        .filter(function (x) { return x[0] > 0; });
      el.hidden = !items.length;
      el.innerHTML = items.map(function (x) { return statCard(x[0], x[1]); }).join('');
    }).catch(function () { $('stats').hidden = true; });
    D.tutors({ limit: 8 }).then(function (rows) {
      if (token !== seq) return;
      tut.innerHTML = rows.length ? rows.map(function (t) { return T.tutorCard(t); }).join('')
        : T.empty('cap', 'এখনো কোনো ভেরিফায়েড টিউটর নেই', 'প্রথম ভেরিফায়েড টিউটর হতে আজই আবেদন করুন।', '<a class="btn btn--primary" href="#become-tutor">টিউটর হন</a>');
    }).catch(function (e) { if (token === seq) tut.innerHTML = T.errorBox(e); });
    D.posts({}, 0, 6).then(function (r) {
      if (token !== seq) return;
      renderJobs(jobs, r.rows, false, T.empty('inbox', 'এখনো কোনো পোস্ট নেই', 'প্রথম পোস্টটি আপনিই দিন।', '<a class="btn btn--primary" href="#post">পোস্ট করুন</a>'));
    }).catch(function (e) { if (token === seq) jobs.innerHTML = T.errorBox(e); });
  }

  /* =========================================================
     টিউশন খুঁজুন
     ========================================================= */
  var finder = { category: '', offset: 0, size: 9, run: 0 };
  function finderFilters() {
    return {
      q: $('fQ').value, category: finder.category, classLevel: $('fClass').value, subject: $('fSubject').value,
      area: $('fArea').value, minSalary: $('fSalary').value, verifiedOnly: $('fVerified').checked, sort: $('fSort').value
    };
  }
  function renderCatTabs() {
    $('fCats').innerHTML = [''].concat(CATEGORIES).map(function (c) {
      return '<button type="button" data-fcat="' + esc(c) + '" class="' + (finder.category === c ? 'is-on' : '') + '">' + esc(c || 'সব') + '</button>';
    }).join('');
    T.centerTab($('fCats'));
  }
  async function loadFinder(append) {
    var run = ++finder.run, grid = $('fResults'), more = $('fMore');
    if (!append) { finder.offset = 0; grid.innerHTML = T.skeleton('job', 3); $('fCount').textContent = 'খোঁজা হচ্ছে…'; more.hidden = true; }
    else more.disabled = true;
    try {
      var r = await D.posts(finderFilters(), finder.offset, finder.size);
      if (run !== finder.run) return;
      finder.offset += r.rows.length;
      $('fCount').textContent = bn(r.total) + ' টি টিউশন';
      more.hidden = finder.offset >= r.total || !r.rows.length;
      more.disabled = false;
      await renderJobs(grid, r.rows, append, T.empty('search', 'কিছু পাওয়া যায়নি', 'ফিল্টার কমিয়ে বা অন্য শব্দে খুঁজে দেখুন।'));
    } catch (e) {
      if (run !== finder.run) return;
      more.disabled = false;
      if (append) T.toast('আরও আনা যায়নি', 'bad');
      else { $('fCount').textContent = ''; grid.innerHTML = T.errorBox(e); }
    }
  }

  /* =========================================================
     টিউটর ডিরেক্টরি
     ========================================================= */
  var dir = { offset: 0, size: 12, run: 0 };
  async function loadTutors(append) {
    var run = ++dir.run, grid = $('tResults'), more = $('tMore');
    if (!append) { dir.offset = 0; if (!grid.querySelector('.pcard')) grid.innerHTML = T.skeleton('tutor', 4); more.hidden = true; }
    else more.disabled = true;
    try {
      var rows = await D.tutors({ search: $('tQ').value, offset: dir.offset, limit: dir.size });
      if (run !== dir.run) return;
      var html = rows.map(function (t) { return T.tutorCard(t); }).join('');
      if (append) grid.insertAdjacentHTML('beforeend', html);
      else grid.innerHTML = html || T.empty('users', $('tQ').value ? 'এই নামে বা বিষয়ে কাউকে পাওয়া যায়নি' : 'এখনো কোনো ভেরিফায়েড টিউটর নেই',
        '', '<a class="btn btn--primary" href="#become-tutor">টিউটর হন</a>');
      dir.offset += rows.length;
      $('tCount').textContent = dir.offset ? bn(dir.offset) + (rows.length === dir.size ? '+' : '') + ' জন টিউটর' : '';
      more.hidden = rows.length < dir.size;
      more.disabled = false;
    } catch (e) {
      if (run !== dir.run) return;
      more.disabled = false;
      if (append) T.toast('আরও আনা যায়নি', 'bad'); else grid.innerHTML = T.errorBox(e);
    }
  }

  /* =========================================================
     টিউটর প্রোফাইল (Facebook-স্টাইল)
     ========================================================= */
  function profileHTML(t, own) {
    var verified = t.verified !== false;
    var subjects = T.list(t.subjects), areas = T.list(t.areas);
    var meta = [T.years(t.experience), Number(t.matches) > 0 ? bn(t.matches) + ' টি সফল টিউশন' : '', areas[0] || ''].filter(Boolean);
    var hash = '#tutor/' + encodeURIComponent(t.id);
    var intro =
      T.row('cap', t.institution ? 'পড়াশোনা: <b>' + esc(t.institution) + '</b>' : '') +
      T.row('book', t.department ? 'বিভাগ: <b>' + esc(t.department) + '</b>' : '') +
      T.row('brief', T.years(t.experience) ? '<b>' + T.years(t.experience) + '</b>' : '') +
      T.row('monitor', t.teaching_mode ? 'পড়ান: <b>' + esc(t.teaching_mode) + '</b>' : '') +
      T.row('pin', areas.length ? 'এলাকা: <b>' + esc(areas.join(', ')) + '</b>' : '') +
      T.row('taka', t.expected_salary ? 'প্রত্যাশিত বেতন: <b>' + esc(t.expected_salary) + '</b>' : '') +
      T.row('shield', verified && t.verified_at ? 'ভেরিফায়েড: <b>' + T.monthYear(t.verified_at) + '</b>' : '') +
      T.row('cal', t.created_at ? 'যোগ দিয়েছেন <b>' + T.monthYear(t.created_at) + '</b>' : '');
    return '<article class="profile">' +
      '<div class="profile__top panel">' +
        '<div class="profile__cover c' + T.hue(t.full_name) + '"><a class="profile__back" href="#tutors" aria-label="ফিরে যান">' + ic('back') + '</a></div>' +
        '<div class="profile__head">' +
          '<button type="button" class="profile__ava" ' + (t.photoUrl ? 'data-act="photo" data-src="' + esc(t.photoUrl) + '" aria-label="ছবি বড় করে দেখুন"' : 'tabindex="-1" aria-hidden="true"') + '>' + T.avatar(t.full_name, t.photoUrl) + '</button>' +
          '<div class="profile__id">' +
            '<h1>' + esc(t.full_name) + (verified ? ' ' + T.badge('lg') : '') + '</h1>' +
            (t.department ? '<p class="profile__sub">' + esc(T.department(t.department)) + '</p>' : '') +
            (t.institution ? '<p class="profile__inst">' + esc(t.institution) + '</p>' : '') +
            (meta.length ? '<p class="muted">' + meta.map(esc).join(' · ') + '</p>' : '') +
            (verified ? '<p class="profile__vline">' + ic('shield') + 'অ্যাডমিন-ভেরিফায়েড টিউটর</p>' : '') +
          '</div>' +
          '<div class="profile__btns">' +
            (own ? '<a class="btn btn--primary" href="#become-tutor">' + ic('edit') + 'প্রোফাইল সম্পাদনা</a>'
              : '<a class="btn btn--primary" href="#post">' + ic('plus') + 'টিউশন পোস্ট করুন</a>') +
            (verified ? '<button type="button" class="btn btn--soft" data-act="share" data-hash="' + hash + '" data-title="' + esc(t.full_name) + '">' + ic('share') + 'শেয়ার</button>' : '') +
            (own ? '' : '<button type="button" class="btn btn--soft btn--icon" data-act="report" data-type="tutor" data-id="' + esc(t.id) + '" aria-label="রিপোর্ট করুন">' + ic('flag') + '</button>') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="profile__grid">' +
        '<section class="panel"><h2>পরিচিতি</h2><ul class="info info--intro">' + intro + '</ul></section>' +
        '<div class="stack">' +
          (t.bio ? '<section class="panel"><h2>আমার সম্পর্কে</h2><p class="pre">' + esc(t.bio) + '</p></section>' : '') +
          (subjects.length ? '<section class="panel"><h2>যেসব বিষয় পড়ান</h2>' + T.chips(subjects) + '</section>' : '') +
          (T.list(t.class_levels).length ? '<section class="panel"><h2>যেসব ক্লাস পড়ান</h2>' + T.chips(t.class_levels) + '</section>' : '') +
          '<div class="note note--info">' + ic('lock') + '<span>টিউটরের মোবাইল নম্বর প্রাইভেট। টিউশন পোস্ট করলে টিউটর আবেদন করবেন, অ্যাডমিন যোগাযোগ করিয়ে দেবেন।</span></div>' +
        '</div>' +
      '</div></article>';
  }
  function badLink(e) { return /invalid input syntax/i.test((e && e.message) || ''); }
  async function viewTutor(id, token) {
    var root = $('pageRoot');
    root.innerHTML = T.skeleton('tutor', 1);
    try {
      var rows = await D.tutors({ id: id });
      var t = rows[0];
      var own = ctx.tutor && ctx.tutor.id === id;
      if (!t && own) { /* নিজের অযাচাইকৃত প্রোফাইল আগে থেকে দেখা */
        t = Object.assign({}, ctx.tutor, { verified: ctx.tutor.verification_status === 'verified' && !ctx.tutor.suspended });
      }
      if (token !== seq) return;
      if (!t) { root.innerHTML = T.empty('user', 'প্রোফাইল পাওয়া যায়নি', 'প্রোফাইলটি ভেরিফায়েড নয় বা সরিয়ে ফেলা হয়েছে।', '<a class="btn btn--primary" href="#tutors">সব টিউটর</a>'); return; }
      document.title = t.full_name + ' — Tuition Hub';
      root.innerHTML = profileHTML(t, own);
    } catch (e) {
      if (token !== seq) return;
      root.innerHTML = badLink(e) ? T.empty('user', 'প্রোফাইল পাওয়া যায়নি', '', '<a class="btn btn--primary" href="#tutors">সব টিউটর</a>') : T.errorBox(e);
    }
  }

  /* =========================================================
     পোস্টের বিস্তারিত
     ========================================================= */
  async function viewJob(id, token) {
    var root = $('pageRoot');
    root.innerHTML = T.skeleton('job', 1);
    try {
      var p = await D.post(id);
      if (token !== seq) return;
      if (!p) { root.innerHTML = T.empty('inbox', 'পোস্টটি পাওয়া যায়নি', 'এটি বন্ধ বা সরিয়ে ফেলা হয়েছে।', '<a class="btn btn--primary" href="#finder">অন্য টিউশন দেখুন</a>'); return; }
      postCache[p.id] = p;
      var own = ctx.user && p.created_by === ctx.user.id;
      var rows =
        T.row('cap', p.class_level ? 'ক্লাস: <b>' + esc(p.class_level) + '</b>' : '') +
        T.row('book', p.subjects ? 'বিষয়: <b>' + esc(p.subjects) + '</b>' : '') +
        T.row('monitor', p.medium ? 'মাধ্যম: <b>' + esc(p.medium) + '</b>' : '') +
        T.row('cal', p.days ? 'সপ্তাহে: <b>' + esc(p.days) + '</b>' : '') +
        T.row('pin', p.area ? 'এলাকা: <b>' + esc(p.area) + '</b>' : '') +
        T.row('home', p.address ? 'ঠিকানা: <b>' + esc(p.address) + '</b>' : '') +
        T.row('clock', 'পোস্ট হয়েছে: <b>' + T.date(p.created_at) + '</b>');
      var saved = !!ctx.saved[p.id];
      root.innerHTML = '<article class="detail">' +
        '<a class="backlink" href="#finder">' + ic('back') + 'সব টিউশন</a>' +
        '<div class="panel detail__card ' + T.catStyle(p.category).color + '">' +
          '<div class="tags"><span class="tag tag--cat">' + ic(T.catStyle(p.category).icon) + esc(p.category || 'টিউশন') + '</span>' +
            (p.verified_only ? '<span class="tag tag--v">' + T.badge('xs') + 'শুধু ভেরিফায়েড</span>' : '') +
            (p.status !== 'approved' ? T.status('post', p.status) : '') + '</div>' +
          '<h1>' + esc(p.title) + '</h1>' +
          '<p class="job__pay"><b>' + T.money(p.salary) + '</b>' + (Number(p.salary) > 0 ? '<span>/ মাস</span>' : '') + '</p>' +
          '<ul class="info info--intro">' + rows + '</ul>' +
          (p.description ? '<h2>বিস্তারিত</h2><p class="pre">' + esc(p.description) + '</p>' : '') +
          '<div class="detail__btns">' + T.applyButton(p, ctx) +
            '<button type="button" class="btn btn--soft btn--sm save' + (saved ? ' is-on' : '') + '" data-act="save" data-id="' + esc(p.id) + '" aria-pressed="' + saved + '">' + ic('heart') + 'সেভ</button>' +
            '<button type="button" class="btn btn--soft btn--sm" data-act="share" data-hash="#job/' + esc(p.id) + '" data-title="' + esc(p.title) + '">' + ic('share') + 'শেয়ার</button>' +
            (ctx.admin || own ? '<button type="button" class="btn btn--soft btn--sm" data-act="contact" data-id="' + esc(p.id) + '">' + ic('phone') + 'কন্টাক্ট</button>' : '') +
            (own ? '' : '<button type="button" class="btn btn--soft btn--sm" data-act="report" data-type="post" data-id="' + esc(p.id) + '">' + ic('flag') + 'রিপোর্ট</button>') +
          '</div>' +
        '</div></article>';
    } catch (e) {
      if (token !== seq) return;
      root.innerHTML = badLink(e) ? T.empty('inbox', 'পোস্টটি পাওয়া যায়নি', '', '<a class="btn btn--primary" href="#finder">অন্য টিউশন দেখুন</a>') : T.errorBox(e);
    }
  }

  /* =========================================================
     পোস্ট ফর্ম (নতুন + সম্পাদনা)
     ========================================================= */
  var editingPost = null;
  function setError(input, bad) { var l = input.closest('label'); if (l) l.classList.toggle('has-error', bad); return !bad; }
  function validPhone(v) { return /^(?:\+?88)?01\d{9}$/.test(String(v).replace(/[\s-]/g, '').replace(/[০-৯]/g, function (d) { return '০১২৩৪৫৬৭৮৯'.indexOf(d); })); }
  function enPhone(v) { return String(v).replace(/[০-৯]/g, function (d) { return '০১২৩৪৫৬৭৮৯'.indexOf(d); }).replace(/[\s-]/g, ''); }

  async function viewPost(id, token) {
    var form = $('postForm'), gate = $('postGate');
    gate.innerHTML = '';
    form.hidden = false;
    $('postResult').innerHTML = '';
    form.querySelectorAll('.has-error').forEach(function (l) { l.classList.remove('has-error'); });
    $('postHeading').textContent = id ? 'পোস্ট সম্পাদনা' : 'টিউটর চাই — পোস্ট করুন';
    $('postSubmit').textContent = id ? 'পরিবর্তন জমা দিন' : 'পোস্ট করুন';
    if (editingPost || id) form.reset();
    editingPost = null;
    if (!ctx.user) { loginGate(gate, 'পোস্ট করতে আগে লগইন করুন।'); form.hidden = !!id; return; }
    if (!id) return;
    form.hidden = true;
    gate.innerHTML = T.skeleton('job', 1);
    try {
      var r = await Promise.all([D.post(id), quiet(D.contact(id), null)]);
      if (token !== seq) return;
      var p = r[0];
      if (!p || p.created_by !== ctx.user.id) { gate.innerHTML = T.empty('lock', 'এই পোস্ট সম্পাদনা করা যাবে না'); return; }
      editingPost = id;
      var map = { pTitle: p.title, pCategory: p.category, pClass: p.class_level, pSubjects: p.subjects, pSalary: p.salary == null ? '' : Number(p.salary),
        pDays: p.days, pMedium: p.medium, pArea: p.area, pAddress: p.address, pContact: r[1] && r[1].contact, pDescription: p.description };
      Object.keys(map).forEach(function (k) {
        var el = $(k), v = map[k] == null ? '' : String(map[k]);
        if (el.tagName === 'SELECT' && v && !Array.prototype.some.call(el.options, function (o) { return o.value === v; })) el.add(new Option(v, v));
        if (v || el.tagName !== 'SELECT') el.value = v;
      });
      $('pVerified').checked = !!p.verified_only;
      gate.innerHTML = '<div class="note note--warn">' + ic('alert') + '<span>তথ্য বদলালে পোস্টটি আবার অ্যাডমিন অনুমোদনে যাবে।</span></div>';
      form.hidden = false;
    } catch (e) { if (token === seq) gate.innerHTML = T.errorBox(e); }
  }
  async function submitPost(e) {
    e.preventDefault();
    var ok = true;
    ok = setError($('pTitle'), $('pTitle').value.trim().length < 10) && ok;
    ok = setError($('pCategory'), !$('pCategory').value) && ok;
    ok = setError($('pSubjects'), !$('pSubjects').value.trim()) && ok;
    ok = setError($('pSalary'), !(+$('pSalary').value > 0)) && ok;
    ok = setError($('pContact'), !validPhone($('pContact').value)) && ok;
    if (!ok) {
      notice($('postResult'), 'লাল চিহ্নিত ঘরগুলো ঠিক করুন।', 'bad');
      var first = document.querySelector('#postForm .has-error'); if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    if (!ctx.user) { openLogin(); return; }
    var btn = $('postSubmit'), label = btn.textContent;
    btn.disabled = true; btn.textContent = 'জমা হচ্ছে…';
    try {
      await D.savePost({
        title: $('pTitle').value.trim(), category: $('pCategory').value, classLevel: $('pClass').value.trim(),
        subjects: $('pSubjects').value.trim(), medium: $('pMedium').value, area: $('pArea').value.trim(), days: $('pDays').value,
        salary: +$('pSalary').value, verifiedOnly: $('pVerified').checked, description: $('pDescription').value.trim(),
        address: $('pAddress').value.trim(), contact: enPhone($('pContact').value)
      }, editingPost, ctx.user.id);
      var edited = !!editingPost;
      T.toast(edited ? 'পরিবর্তন জমা হয়েছে' : 'পোস্ট জমা হয়েছে — অনুমোদনের অপেক্ষায়', 'ok');
      $('postForm').reset(); editingPost = null;
      location.hash = '#dashboard/posts';
    } catch (err) {
      notice($('postResult'), 'জমা দেওয়া যায়নি: ' + (err.message || 'অজানা সমস্যা'), 'bad');
    }
    btn.disabled = false; btn.textContent = label;
  }

  /* =========================================================
     টিউটর ফর্ম (রেজিস্ট্রেশন + সম্পাদনা + ছবি)
     ========================================================= */
  var photoBlob = null, photoLocal = '', docFile = null, guestDraft = false;
  var TUTOR_FIELDS = { tuName: 'full_name', tuPhone: 'phone', tuInstitution: 'institution', tuDepartment: 'department', tuExperience: 'experience',
    tuMode: 'teaching_mode', tuSubjects: 'subjects', tuClasses: 'class_levels', tuSalary: 'expected_salary', tuAreas: 'areas', tuBio: 'bio' };

  function formTutor() {
    var t = { id: ctx.tutor && ctx.tutor.id };
    Object.keys(TUTOR_FIELDS).forEach(function (k) { t[TUTOR_FIELDS[k]] = $(k).value.trim(); });
    t.photoUrl = photoLocal || (ctx.tutor && ctx.tutor.photoUrl) || '';
    t.verified = !!ctx.tutor && ctx.tutor.verification_status === 'verified' && !ctx.tutor.suspended;
    return t;
  }
  function paintPreview() {
    var t = formTutor();
    $('cardPreview').innerHTML = T.tutorCard(t, { preview: true });
    $('photoPreview').innerHTML = T.avatar(t.full_name || '?', t.photoUrl, 'ava--xl');
  }
  function clearPhoto() { if (photoLocal) URL.revokeObjectURL(photoLocal); photoLocal = ''; photoBlob = null; }

  function viewTutorForm() {
    var form = $('tutorForm'), gate = $('tutorGate'), t = ctx.tutor;
    gate.innerHTML = ''; $('tutorResult').innerHTML = '';
    var keep = guestDraft && !t; /* লগইনের আগে লেখা তথ্য রেখে দিই */
    if (ctx.user) guestDraft = false;
    if (!keep) { form.reset(); clearPhoto(); docFile = null; }
    form.querySelectorAll('.has-error').forEach(function (l) { l.classList.remove('has-error'); });
    if (t) {
      Object.keys(TUTOR_FIELDS).forEach(function (k) {
        var el = $(k), v = t[TUTOR_FIELDS[k]];
        v = v == null ? '' : (k === 'tuExperience' ? String(Number(v) || '') : String(v));
        if (el.tagName === 'SELECT' && v && !Array.prototype.some.call(el.options, function (o) { return o.value === v; })) el.add(new Option(v, v));
        el.value = v;
      });
    } else if (!$('tuName').value && ctx.user && ctx.user.user_metadata) $('tuName').value = ctx.user.user_metadata.full_name || '';
    $('tutorHeading').textContent = t ? 'আমার টিউটর প্রোফাইল' : 'টিউটর হিসেবে যুক্ত হন';
    $('tutorSubmit').textContent = !t ? 'যাচাইয়ের জন্য জমা দিন' : t.verification_status === 'rejected' ? 'আবার যাচাইয়ের জন্য জমা দিন' : 'পরিবর্তন সেভ করুন';
    $('docTitle').textContent = t && t.document_path ? 'নতুন ডকুমেন্ট (ঐচ্ছিক)' : t ? 'পরিচয়পত্র / শিক্ষাগত ডকুমেন্ট' : 'পরিচয়পত্র / শিক্ষাগত ডকুমেন্ট *';
    $('docName').textContent = docFile ? docFile.name : 'PDF, JPG বা PNG — সর্বোচ্চ ৫MB। শুধু অ্যাডমিন দেখবে।';
    /* ডাটাবেস আপডেটের আগে নতুন ঘরগুলো বন্ধ */
    $('photoPick').hidden = !ctx.ready;
    form.querySelectorAll('label.x').forEach(function (l) { l.hidden = !ctx.ready; });
    if (!ctx.user) loginGate(gate, 'টিউটর হিসেবে যুক্ত হতে আগে লগইন করুন।');
    else if (t && t.suspended) gate.innerHTML = '<div class="note note--bad">' + ic('alert') + '<span>আপনার প্রোফাইল স্থগিত আছে। অ্যাডমিনের সাথে যোগাযোগ করুন।</span></div>';
    else if (t && t.verification_status === 'verified') gate.innerHTML = '<div class="note note--info">' + T.badge() + '<span>আপনি ভেরিফায়েড টিউটর। নাম বা প্রতিষ্ঠান বদলালে আবার যাচাই হবে।</span></div>';
    else if (t && t.verification_status === 'rejected') gate.innerHTML = '<div class="note note--bad">' + ic('alert') + '<span>আগের আবেদন গৃহীত হয়নি। তথ্য ও ডকুমেন্ট ঠিক করে আবার জমা দিন।</span></div>';
    else if (t) gate.innerHTML = '<div class="note note--warn">' + ic('clock') + '<span>আপনার প্রোফাইল যাচাইয়ের অপেক্ষায় আছে।</span></div>';
    paintPreview();
  }

  /* ছবি মাঝখান থেকে বর্গাকার করে ছোট করা (আপলোড দ্রুত হয়, location data মুছে যায়) */
  function squarePhoto(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var side = Math.min(img.naturalWidth, img.naturalHeight), out = Math.min(640, side);
        var c = document.createElement('canvas'); c.width = c.height = out;
        var g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, out, out);
        g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, out, out);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error('ছবি পড়া যায়নি')); }, 'image/jpeg', 0.86);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('এই ছবিটি পড়া যাচ্ছে না — JPG বা PNG দিন')); };
      img.src = url;
    });
  }
  async function submitTutor(e) {
    e.preventDefault();
    var ok = true;
    ok = setError($('tuName'), !$('tuName').value.trim()) && ok;
    ok = setError($('tuPhone'), !validPhone($('tuPhone').value)) && ok;
    ok = setError($('tuInstitution'), !$('tuInstitution').value.trim()) && ok;
    ok = setError($('tuSubjects'), !$('tuSubjects').value.trim()) && ok;
    var needDoc = !ctx.tutor || (ctx.tutor.verification_status === 'rejected' && !ctx.tutor.document_path);
    ok = setError($('tuDoc'), needDoc && !docFile) && ok;
    if (!ok) {
      notice($('tutorResult'), 'লাল চিহ্নিত ঘরগুলো ঠিক করুন।', 'bad');
      var first = document.querySelector('#tutorForm .has-error'); if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    if (!ctx.user) { openLogin(); return; }
    var t = ctx.tutor;
    if (t && t.verification_status === 'verified' &&
        ($('tuName').value.trim() !== t.full_name || $('tuInstitution').value.trim() !== (t.institution || ''))) {
      T.confirmSheet('আবার যাচাই হবে', 'নাম বা প্রতিষ্ঠান বদলালে অ্যাডমিন আবার যাচাই না করা পর্যন্ত নীল ব্যাজ থাকবে না।', 'তবু সেভ করুন', sendTutor);
      return;
    }
    sendTutor();
  }
  async function sendTutor() {
    var btn = $('tutorSubmit'), label = btn.textContent;
    btn.disabled = true; btn.textContent = 'জমা হচ্ছে…';
    try {
      var v = formTutor();
      v.phone = enPhone(v.phone);
      var wasNew = !ctx.tutor;
      await D.saveTutor(ctx.user.id, v, photoBlob, docFile);
      await refreshContext(); renderHeader();
      T.toast(wasNew ? 'জমা হয়েছে — যাচাইয়ের অপেক্ষায়' : 'প্রোফাইল সেভ হয়েছে', 'ok');
      location.hash = '#dashboard/profile';
    } catch (err) {
      notice($('tutorResult'), 'সেভ করা যায়নি: ' + (err.message || 'অজানা সমস্যা'), 'bad');
    }
    btn.disabled = false; btn.textContent = label;
  }
  function initTutorForm() {
    $('tutorForm').addEventListener('input', function (e) {
      if (!ctx.user) guestDraft = true;
      if (e.target.type !== 'file') { setError(e.target, false); paintPreview(); }
    });
    $('tutorForm').addEventListener('submit', submitTutor);
    $('tuPhoto').addEventListener('change', async function (e) {
      var f = e.target.files[0];
      if (!f) return;
      if (f.size > 12 * 1024 * 1024) { T.toast('ছবি খুব বড় (সর্বোচ্চ ১২MB)', 'bad'); return; }
      try {
        var blob = await squarePhoto(f);
        clearPhoto(); photoBlob = blob; photoLocal = URL.createObjectURL(blob); paintPreview();
      } catch (err) { T.toast(err.message, 'bad'); }
    });
    $('tuDoc').addEventListener('change', function (e) {
      var f = e.target.files[0] || null;
      if (f && (f.size > 5 * 1024 * 1024 || !/^(application\/pdf|image\/(jpeg|png))$/.test(f.type))) {
        T.toast('PDF, JPG বা PNG দিন — সর্বোচ্চ ৫MB', 'bad'); e.target.value = ''; f = null;
      }
      docFile = f;
      $('docName').textContent = f ? f.name : 'PDF, JPG বা PNG — সর্বোচ্চ ৫MB। শুধু অ্যাডমিন দেখবে।';
      if (f) setError($('tuDoc'), false);
    });
  }

  /* =========================================================
     অ্যাকশন: আবেদন, সেভ, রিপোর্ট, কন্টাক্ট
     ========================================================= */
  function openApply(id, btn) {
    if (!ctx.user) { openLogin(); return; }
    var p = postCache[id] || {};
    var t = ctx.tutor;
    if (!t) {
      T.sheet('টিউটর প্রোফাইল লাগবে', '<p class="muted">আবেদন করার আগে আপনার টিউটর প্রোফাইল তৈরি করুন।</p><a class="btn btn--primary btn--block" href="#become-tutor" data-close>প্রোফাইল তৈরি করুন</a>');
      return;
    }
    if (t.suspended) { T.toast('আপনার টিউটর প্রোফাইল স্থগিত আছে', 'bad'); return; }
    if (p.verified_only && t.verification_status !== 'verified') {
      T.sheet('শুধু ভেরিফায়েড টিউটর', '<p class="muted">এই পোস্টে শুধু নীল ব্যাজওয়ালা টিউটর আবেদন করতে পারেন। আপনার প্রোফাইল ভেরিফায়েড হলে আবেদন করুন।</p><a class="btn btn--primary btn--block" href="#dashboard/profile" data-close>আমার প্রোফাইল দেখুন</a>');
      return;
    }
    var s = T.sheet('আবেদন করুন', '<p><b>' + esc(p.title || '') + '</b></p><form class="form"><label>ছোট বার্তা (ঐচ্ছিক)<textarea maxlength="500" placeholder="কেন আপনি উপযুক্ত — সংক্ষেপে লিখুন"></textarea></label><button class="btn btn--primary btn--block">আবেদন পাঠান</button><div aria-live="polite"></div></form>');
    s.querySelector('form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var send = e.target.querySelector('button'); send.disabled = true;
      try {
        await D.apply(id, t.id, e.target.querySelector('textarea').value.trim());
        ctx.applied[id] = 'pending';
        document.querySelectorAll('[data-act="apply"][data-id="' + CSS.escape(id) + '"]').forEach(function (b) { b.outerHTML = T.applyButton(p, ctx); });
        T.closeSheet(); T.toast('আবেদন পাঠানো হয়েছে', 'ok'); renderHeader();
      } catch (err) { send.disabled = false; notice(e.target.querySelector('div'), err.message || 'আবেদন করা যায়নি', 'bad'); }
    });
  }
  async function toggleSave(id, btn) {
    if (!ctx.user) { openLogin(); return; }
    var on = !ctx.saved[id];
    function paint(v) {
      ctx.saved[id] = v;
      document.querySelectorAll('[data-act="save"][data-id="' + CSS.escape(id) + '"]').forEach(function (b) {
        b.classList.toggle('is-on', v); b.setAttribute('aria-pressed', v);
      });
    }
    paint(on);
    try { await D.setSaved(ctx.user.id, id, on); T.toast(on ? 'সেভ হয়েছে' : 'সেভ থেকে সরানো হয়েছে', 'ok'); }
    catch (e) { paint(!on); T.toast('সেভ করা যায়নি', 'bad'); }
  }
  function openReport(type, id) {
    if (!ctx.user) { openLogin(); return; }
    var s = T.sheet('রিপোর্ট করুন', '<form class="form"><label>কারণ<select><option>ভুল বা মিথ্যা তথ্য</option><option>প্রতারণার সন্দেহ</option><option>অশালীন আচরণ বা লেখা</option><option>অন্যান্য</option></select></label><label>বিস্তারিত (ঐচ্ছিক)<textarea maxlength="800"></textarea></label><button class="btn btn--primary btn--block">রিপোর্ট পাঠান</button><div aria-live="polite"></div></form>');
    s.querySelector('form').addEventListener('submit', async function (e) {
      e.preventDefault();
      var send = e.target.querySelector('button'); send.disabled = true;
      try {
        await D.report(ctx.user.id, type, id, e.target.querySelector('select').value, e.target.querySelector('textarea').value.trim());
        T.closeSheet(); T.toast('রিপোর্ট অ্যাডমিনের কাছে গেছে', 'ok');
      } catch (err) { send.disabled = false; notice(e.target.querySelector('div'), 'পাঠানো যায়নি: ' + err.message, 'bad'); }
    });
  }
  async function openContact(id) {
    var s = T.sheet('কন্টাক্ট', '<p class="muted">আনা হচ্ছে…</p>');
    var body = s.querySelector('.sheet__body');
    try {
      var c = await D.contact(id);
      body.innerHTML = c ? '<p><b>' + esc(c.title) + '</b></p><ul class="info info--intro">' +
        T.row('phone', c.contact ? '<a href="tel:' + esc(c.contact) + '"><b>' + esc(c.contact) + '</b></a>' : 'নম্বর দেওয়া নেই') +
        T.row('home', esc(c.address)) + '</ul><p class="hint">নম্বরটি প্রাইভেট — শুধু অ্যাডমিন ও পোস্টদাতা দেখতে পান।</p>'
        : T.empty('lock', 'কন্টাক্ট দেখার অনুমতি নেই');
    } catch (e) { body.innerHTML = T.empty('alert', 'আনা যায়নি', e.message); }
  }

  /* =========================================================
     রাউটার
     ========================================================= */
  var current = '';
  async function route(force) {
    var raw = location.hash.replace(/^#/, '') || 'home';
    var parts = raw.split('/'), name = parts[0], arg = parts[1] ? decodeURIComponent(parts[1]) : '';
    if (name === 'find') name = 'finder';
    if (name === 'tutor' && !arg) name = 'tutors';
    if (name === 'job' && !arg) name = 'finder';
    var view = name === 'tutor' || name === 'job' ? 'page' : name;
    if (name === 'page' || !$('view-' + view)) { view = name = 'home'; }
    var token = ++seq;
    T.closeSheet();
    document.querySelectorAll('.view').forEach(function (v) { v.classList.toggle('is-active', v.id === 'view-' + view); });
    var navKey = name === 'tutor' ? 'tutors' : name === 'job' ? 'finder' : name;
    document.querySelectorAll('[data-nav]').forEach(function (a) {
      var on = a.dataset.nav === navKey;
      a.classList.toggle('is-on', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (current !== raw && !force) window.scrollTo(0, 0);
    current = raw;
    document.title = 'Tuition Hub — রাজেন্দ্র কলেজ, ফরিদপুর';
    if (view === 'dashboard') $('dashRoot').innerHTML = T.skeleton('job', 2);
    if (view === 'page') $('pageRoot').innerHTML = T.skeleton(name === 'job' ? 'job' : 'tutor', 1);
    await ctxPromise;
    if (token !== seq) return;
    if (name === 'home') viewHome(token);
    else if (name === 'finder') { renderCatTabs(); loadFinder(false); }
    else if (name === 'tutors') loadTutors(false);
    else if (name === 'tutor') viewTutor(arg, token);
    else if (name === 'job') viewJob(arg, token);
    else if (name === 'post') viewPost(arg, token);
    else if (name === 'become-tutor') viewTutorForm();
    else if (name === 'dashboard') window.TuitionDash.render(arg || 'overview', ctx, function () { return token === seq; });
  }

  /* =========================================================
     শুরু
     ========================================================= */
  function init() {
    T.paintIcons();
    $('year').textContent = bn(new Date().getFullYear());
    $('tBadge').innerHTML = T.badge('lg');
    $('pCategory').insertAdjacentHTML('beforeend', CATEGORIES.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join(''));
    $('tChips').innerHTML = ['', 'গণিত', 'ইংরেজি', 'পদার্থবিজ্ঞান', 'রসায়ন', 'জীববিজ্ঞান', 'বাংলা', 'ICT', 'হিসাববিজ্ঞান'].map(function (s) {
      return '<button type="button" data-tchip="' + s + '" class="' + (s ? '' : 'is-on') + '">' + (s || 'সব') + '</button>';
    }).join('');

    $('heroSearch').addEventListener('submit', function (e) {
      e.preventDefault();
      resetFinder(); $('fQ').value = $('heroQ').value.trim();
      location.hash = '#finder';
    });
    function resetFinder() { $('filters').reset(); $('fQ').value = ''; finder.category = ''; $('fSort').value = 'newest'; }
    $('homeCats').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]');
      if (!b) return;
      resetFinder(); finder.category = b.dataset.cat; location.hash = '#finder';
    });
    $('fCats').addEventListener('click', function (e) {
      var b = e.target.closest('[data-fcat]');
      if (!b) return;
      finder.category = b.dataset.fcat; renderCatTabs(); loadFinder(false);
    });
    var timer = null;
    function later(fn) { clearTimeout(timer); timer = setTimeout(fn, 350); }
    $('fQ').addEventListener('input', function () { later(function () { loadFinder(false); }); });
    $('finderSearch').addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(timer); loadFinder(false); });
    function showFilters(v) { $('filters').hidden = !v; $('fToggle').setAttribute('aria-expanded', v); }
    $('fToggle').addEventListener('click', function () { showFilters($('filters').hidden); });
    $('filters').addEventListener('submit', function (e) { e.preventDefault(); showFilters(false); loadFinder(false); });
    $('fReset').addEventListener('click', function () { resetFinder(); renderCatTabs(); showFilters(false); loadFinder(false); });
    $('fSort').addEventListener('change', function () { loadFinder(false); });
    $('fMore').addEventListener('click', function () { loadFinder(true); });

    $('tutorSearch').addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(timer); loadTutors(false); });
    $('tQ').addEventListener('input', function () {
      $('tChips').querySelectorAll('button').forEach(function (b) { b.classList.toggle('is-on', b.dataset.tchip === $('tQ').value); });
      later(function () { loadTutors(false); });
    });
    $('tChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-tchip]');
      if (!b) return;
      $('tQ').value = b.dataset.tchip;
      $('tChips').querySelectorAll('button').forEach(function (x) { x.classList.toggle('is-on', x === b); });
      loadTutors(false);
    });
    $('tMore').addEventListener('click', function () { loadTutors(true); });

    $('postForm').addEventListener('submit', submitPost);
    $('postForm').addEventListener('input', function (e) { setError(e.target, false); });
    initTutorForm();

    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var act = b.dataset.act, id = b.dataset.id;
      if (act === 'login') openLogin();
      else if (act === 'notifications') openNotifications();
      else if (act === 'menu') openMenu();
      else if (act === 'logout') H.signOut().then(async function () { T.closeSheet(); $('postForm').reset(); $('tutorForm').reset(); guestDraft = false; clearPhoto(); docFile = null; await refreshContext(); renderHeader(); T.toast('লগআউট হয়েছে'); location.hash = '#home'; route(true); });
      else if (act === 'apply') openApply(id, b);
      else if (act === 'save') toggleSave(id, b);
      else if (act === 'share') T.share(b.dataset.title, b.dataset.hash);
      else if (act === 'report') openReport(b.dataset.type, id);
      else if (act === 'contact') openContact(id);
      else if (act === 'photo') T.sheet('প্রোফাইল ছবি', '<img class="bigphoto" src="' + esc(b.dataset.src) + '" alt="প্রোফাইল ছবি">');
      else if (act === 'retry') route(true);
    });

    refreshContext().then(renderHeader);
    window.addEventListener('hashchange', function () { route(false); });
    route(false);
  }

  window.TuitionApp = { refresh: async function () { await refreshContext(); renderHeader(); }, openContact: openContact };
  init();
})();
