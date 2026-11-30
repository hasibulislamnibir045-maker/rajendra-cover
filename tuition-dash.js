/* =============================================================
   tuition-dash.js — Tuition Hub ড্যাশবোর্ড
   ট্যাব: ওভারভিউ · আমার পোস্ট · আবেদন · সেভ · প্রোফাইল · অ্যাডমিন
   লাগে: tuition-core.js, tuition-data.js
   ============================================================= */
window.TuitionDash = (function () {
  'use strict';
  var T = window.TN, D = window.TuitionData;
  var $ = T.$, esc = T.esc, bn = T.bn, ic = T.ic;

  var state = { tab: 'overview', ctx: null, alive: null, apps: 'received', admin: 'tutors', data: null, bound: false };

  function quiet(p, fallback) { return Promise.resolve(p).catch(function (e) { console.warn(e); return fallback; }); }
  function body() { return $('dashBody'); }
  function btn(act, id, label, cls, icon, extra) {
    return '<button type="button" class="btn btn--sm ' + (cls || 'btn--soft') + '" data-d="' + act + '" data-id="' + esc(id) + '"' + (extra || '') + '>' +
      (icon ? ic(icon) : '') + label + '</button>';
  }
  function kpis(items) {
    return '<div class="kpis">' + items.map(function (k) {
      return '<a class="kpi" href="' + k[2] + '"><b>' + bn(k[1]) + '</b><span>' + k[0] + '</span></a>';
    }).join('') + '</div>';
  }

  /* ---------- shell ---------- */
  function shell() {
    var c = state.ctx, t = c.tutor;
    var name = (t && t.full_name) || (c.user.user_metadata && c.user.user_metadata.full_name) || c.user.email.split('@')[0];
    var tabs = [['overview', 'ওভারভিউ'], ['posts', 'আমার পোস্ট'], ['applications', 'আবেদন'], ['saved', 'সেভ করা'], ['profile', 'টিউটর প্রোফাইল']];
    if (c.admin) tabs.push(['admin', 'অ্যাডমিন']);
    return '<div class="dash">' +
      '<div class="panel me">' + T.avatar(name, t && t.photoUrl, 'ava--lg') +
        '<div><h1>' + esc(name) + (t && t.verification_status === 'verified' && !t.suspended ? ' ' + T.badge() : '') + '</h1>' +
        '<p class="muted">' + esc(c.user.email) + '</p></div></div>' +
      '<nav class="tabs" aria-label="ড্যাশবোর্ড">' + tabs.map(function (x) {
        return '<a href="#dashboard/' + x[0] + '" class="' + (state.tab === x[0] ? 'is-on' : '') + '">' + x[1] + '</a>';
      }).join('') + '</nav>' +
      '<div id="dashBody" class="stack"></div></div>';
  }

  function verifyNote(t) {
    if (!t) return '<div class="note note--info">' + ic('cap') + '<span>পড়াতে চান? টিউটর প্রোফাইল বানিয়ে নীল ব্যাজের জন্য আবেদন করুন।</span><a class="btn btn--primary btn--sm" href="#become-tutor">টিউটর হন</a></div>';
    if (t.suspended) return '<div class="note note--bad">' + ic('alert') + '<span>আপনার টিউটর প্রোফাইল স্থগিত আছে।</span></div>';
    if (t.verification_status === 'verified') return '<div class="note note--info">' + T.badge() + '<span>আপনি ভেরিফায়েড টিউটর — প্রোফাইলে নীল ব্যাজ দেখাচ্ছে।</span><a class="btn btn--soft btn--sm" href="#tutor/' + esc(t.id) + '">প্রোফাইল দেখুন</a></div>';
    if (t.verification_status === 'rejected') return '<div class="note note--bad">' + ic('alert') + '<span>ভেরিফিকেশন হয়নি। তথ্য ঠিক করে আবার জমা দিন।</span><a class="btn btn--primary btn--sm" href="#become-tutor">ঠিক করুন</a></div>';
    return '<div class="note note--warn">' + ic('clock') + '<span>আপনার প্রোফাইল যাচাইয়ের অপেক্ষায় আছে।</span></div>';
  }

  /* ---------- overview ---------- */
  async function overview() {
    var c = state.ctx;
    var r = await Promise.all([D.myPosts(c.user.id), quiet(D.receivedApplications(c.user.id), []), quiet(D.myApplications(c.tutor), [])]);
    var waiting = r[1].filter(function (a) { return a.status === 'pending'; }).length;
    return function () {
      return verifyNote(c.tutor) +
        kpis([['আমার পোস্ট', r[0].length, '#dashboard/posts'], ['প্রাপ্ত আবেদন', r[1].length, '#dashboard/applications'],
          ['পাঠানো আবেদন', r[2].length, '#dashboard/applications'], ['সেভ করা', Object.keys(c.saved).filter(function (k) { return c.saved[k]; }).length, '#dashboard/saved']]) +
        (waiting ? '<div class="note note--warn">' + ic('inbox') + '<span><b>' + bn(waiting) + ' টি আবেদন</b> আপনার সিদ্ধান্তের অপেক্ষায়।</span><a class="btn btn--primary btn--sm" href="#dashboard/applications">দেখুন</a></div>' : '') +
        '<div class="quick"><a class="panel" href="#post">' + ic('plus') + '<b>টিউশন পোস্ট করুন</b></a>' +
          '<a class="panel" href="#finder">' + ic('search') + '<b>টিউশন খুঁজুন</b></a>' +
          '<a class="panel" href="#tutors">' + ic('users') + '<b>টিউটর দেখুন</b></a></div>';
    };
  }

  /* ---------- my posts ---------- */
  async function posts() {
    var rows = await D.myPosts(state.ctx.user.id);
    var counts = await quiet(D.applicantCounts(rows.map(function (p) { return p.id; })), {});
    return function () {
      if (!rows.length) return T.empty('doc', 'কোনো পোস্ট নেই', 'প্রথম টিউশন পোস্ট করে উপযুক্ত টিউটর খুঁজে নিন।', '<a class="btn btn--primary" href="#post">টিউশন পোস্ট করুন</a>');
      return rows.map(function (p) {
        var live = p.status === 'approved' || p.status === 'pending';
        return '<article class="panel item">' +
          '<div class="item__head"><div><h3><a href="#job/' + esc(p.id) + '">' + esc(p.title) + '</a></h3>' +
            '<p class="muted">' + T.money(p.salary) + ' · ' + T.date(p.created_at) + (counts[p.id] ? ' · ' + bn(counts[p.id]) + ' জন আবেদন' : '') + '</p></div>' +
            T.status('post', p.status) + '</div>' +
          '<div class="item__btns">' +
            '<a class="btn btn--sm btn--soft" href="#post/' + esc(p.id) + '">' + ic('edit') + 'সম্পাদনা</a>' +
            (live ? btn('post-filled', p.id, 'টিউটর পেয়েছি', 'btn--soft', 'check') + btn('post-closed', p.id, 'বন্ধ করুন', 'btn--soft', 'x') : '') +
            (p.status === 'closed' || p.status === 'filled' || p.status === 'expired' ? btn('post-reopen', p.id, 'আবার চালু করুন', 'btn--soft') : '') +
            btn('post-delete', p.id, 'মুছুন', 'btn--ghostbad', 'trash') +
          '</div></article>';
      }).join('');
    };
  }

  /* ---------- applications ---------- */
  function receivedCard(a) {
    var t = a.tutor || {}, p = a.post || {};
    var name = t.full_name || 'টিউটর';
    var open = a.status === 'pending' || a.status === 'shortlisted';
    return '<article class="panel item">' +
      '<div class="who">' + T.avatar(name, t.photoUrl, 'ava--md') +
        '<div><h3>' + (t.verified ? '<a href="#tutor/' + esc(t.id) + '">' + esc(name) + ' ' + T.badge() + '</a>' : esc(name)) + '</h3>' +
        '<p class="muted">' + esc([t.institution, T.years(t.experience)].filter(Boolean).join(' · ')) + '</p></div>' +
        T.status('app', a.status) + '</div>' +
      T.chips(t.subjects, 4) +
      (a.message ? '<blockquote>' + esc(a.message) + '</blockquote>' : '') +
      '<p class="muted">পোস্ট: <a href="#job/' + esc(p.id) + '">' + esc(p.title) + '</a> · ' + T.date(a.created_at) + '</p>' +
      (open ? '<div class="item__btns">' + btn('app-accepted', a.id, 'গ্রহণ করুন', 'btn--primary', 'check') +
        (a.status === 'pending' ? btn('app-shortlisted', a.id, 'শর্টলিস্ট', 'btn--soft', 'star') : '') +
        btn('app-rejected', a.id, 'বাদ দিন', 'btn--ghostbad', 'x') + '</div>' : '') +
      (a.status === 'accepted' ? '<p class="hint">অ্যাডমিন আপনাদের যোগাযোগ করিয়ে দেবেন।</p>' : '') +
    '</article>';
  }
  function sentCard(a) {
    var p = a.post || {};
    return '<article class="panel item">' +
      '<div class="item__head"><div><h3><a href="#job/' + esc(p.id) + '">' + esc(p.title || 'টিউশন') + '</a></h3>' +
        '<p class="muted">' + T.money(p.salary) + ' · আবেদন: ' + T.date(a.created_at) + '</p></div>' + T.status('app', a.status) + '</div>' +
      (a.message ? '<blockquote>' + esc(a.message) + '</blockquote>' : '') +
      (a.status === 'accepted' ? '<p class="hint">অভিনন্দন! অ্যাডমিন যোগাযোগ করিয়ে দেবেন।</p>' : '') +
      (a.status === 'pending' || a.status === 'shortlisted' ? '<div class="item__btns">' + btn('app-withdrawn', a.id, 'আবেদন তুলে নিন', 'btn--ghostbad') + '</div>' : '') +
      (a.status === 'withdrawn' && p.status === 'approved' ? '<div class="item__btns">' + btn('app-reapply', p.id, 'আবার আবেদন করুন', 'btn--soft') + '</div>' : '') +
    '</article>';
  }
  async function applications() {
    var c = state.ctx;
    var r = await Promise.all([D.receivedApplications(c.user.id), D.myApplications(c.tutor)]);
    return function () {
      var rec = state.apps === 'received';
      var rows = rec ? r[0] : r[1];
      return '<div class="seg"><button type="button" data-d="seg-apps" data-id="received" class="' + (rec ? 'is-on' : '') + '">আমার পোস্টে এসেছে (' + bn(r[0].length) + ')</button>' +
        '<button type="button" data-d="seg-apps" data-id="sent" class="' + (rec ? '' : 'is-on') + '">আমি পাঠিয়েছি (' + bn(r[1].length) + ')</button></div>' +
        (rows.length ? rows.map(rec ? receivedCard : sentCard).join('')
          : rec ? T.empty('inbox', 'এখনো কেউ আবেদন করেননি', 'পোস্ট প্রকাশিত হলে টিউটরদের আবেদন এখানে আসবে।')
            : T.empty('inbox', 'কোনো আবেদন পাঠাননি', '', '<a class="btn btn--primary" href="#finder">টিউশন খুঁজুন</a>'));
    };
  }

  /* ---------- saved ---------- */
  async function saved() {
    var rows = await D.savedPosts(state.ctx.user.id);
    return function () {
      if (!rows.length) return T.empty('heart', 'কিছু সেভ করা নেই', 'পছন্দের পোস্টে ♡ চাপলে এখানে থাকবে।', '<a class="btn btn--primary" href="#finder">টিউশন খুঁজুন</a>');
      return '<div class="grid grid--jobs">' + rows.map(function (p) { return T.postCard(p, state.ctx); }).join('') + '</div>';
    };
  }

  /* ---------- tutor profile ---------- */
  async function profile() {
    var t = state.ctx.tutor;
    return function () {
      if (!t) return T.empty('cap', 'টিউটর প্রোফাইল নেই', 'প্রোফাইল বানালে ছবি ও তথ্যসহ আপনার কার্ড এখানে দেখা যাবে।', '<a class="btn btn--primary" href="#become-tutor">টিউটর হন</a>');
      var verified = t.verification_status === 'verified' && !t.suspended;
      return verifyNote(t) +
        '<div class="mycard">' + T.tutorCard(Object.assign({}, t, { verified: verified }), { preview: true }) +
          '<div class="stack">' +
            '<a class="btn btn--primary" href="#become-tutor">' + ic('edit') + 'প্রোফাইল ও ছবি সম্পাদনা</a>' +
            '<a class="btn btn--soft" href="#tutor/' + esc(t.id) + '">' + ic('user') + 'পূর্ণ প্রোফাইল দেখুন</a>' +
            (verified ? '<button type="button" class="btn btn--soft" data-act="share" data-hash="#tutor/' + esc(t.id) + '" data-title="' + esc(t.full_name) + '">' + ic('share') + 'প্রোফাইল শেয়ার করুন</button>' : '') +
            '<div class="panel"><h2>শুধু আপনি ও অ্যাডমিন দেখেন</h2><ul class="info info--intro">' +
              T.row('phone', 'মোবাইল: <b>' + esc(t.phone || '—') + '</b>') +
              T.row('doc', 'ডকুমেন্ট: <b>' + (t.document_path ? 'জমা আছে' : 'জমা নেই') + '</b>') + '</ul></div>' +
          '</div></div>';
    };
  }

  /* ---------- admin ---------- */
  function adminTutor(t) {
    var s = t.verification_status;
    return '<article class="panel item">' +
      '<div class="who">' +
        (t.photoUrl ? '<button type="button" class="plain" data-act="photo" data-src="' + esc(t.photoUrl) + '" aria-label="ছবি বড় করে দেখুন">' + T.avatar(t.full_name, t.photoUrl, 'ava--lg') + '</button>' : T.avatar(t.full_name, '', 'ava--lg')) +
        '<div><h3>' + esc(t.full_name) + (s === 'verified' && !t.suspended ? ' ' + T.badge() : '') + '</h3>' +
        '<p class="muted">' + esc([t.institution, t.department, T.years(t.experience)].filter(Boolean).join(' · ')) + '</p></div>' +
        (t.suspended ? '<span class="pill pill--bad">স্থগিত</span>' : T.status('tutor', s)) + '</div>' +
      T.chips(t.subjects, 6) +
      '<ul class="info">' + T.row('phone', t.phone ? '<a href="tel:' + esc(t.phone) + '">' + esc(t.phone) + '</a>' : 'নম্বর নেই') + T.row('pin', esc(t.areas)) + '</ul>' +
      (t.bio ? '<p class="pre">' + esc(t.bio) + '</p>' : '') +
      (!t.photoUrl && s === 'pending' ? '<p class="hint">ছবি দেওয়া হয়নি।</p>' : '') +
      '<div class="item__btns">' + btn('doc', t.id, 'ডকুমেন্ট দেখুন', 'btn--soft', 'doc') +
        (s !== 'verified' ? btn('tutor-verify', t.id, 'ভেরিফাই করুন', 'btn--primary', 'check') : '') +
        (s === 'pending' ? btn('tutor-reject', t.id, 'বাতিল', 'btn--ghostbad', 'x') : '') +
        (s === 'verified' ? btn('tutor-feature', t.id, t.featured ? 'ফিচার সরান' : 'ফিচার করুন', 'btn--soft', 'star') + btn('tutor-unverify', t.id, 'ব্যাজ সরান', 'btn--ghostbad', 'x') : '') +
        btn('tutor-suspend', t.id, t.suspended ? 'আবার চালু' : 'স্থগিত করুন', t.suspended ? 'btn--soft' : 'btn--ghostbad') +
      '</div></article>';
  }
  function adminPost(p) {
    return '<article class="panel item">' +
      '<div class="item__head"><div><h3><a href="#job/' + esc(p.id) + '">' + esc(p.title) + '</a></h3>' +
        '<p class="muted">' + esc([p.category, p.class_level, p.area].filter(Boolean).join(' · ')) + ' · ' + T.money(p.salary) + '</p></div></div>' +
      (p.description ? '<p class="pre">' + esc(p.description) + '</p>' : '') +
      '<div class="item__btns">' + btn('post-approved', p.id, 'অনুমোদন', 'btn--primary', 'check') + btn('post-rejected', p.id, 'বাতিল', 'btn--ghostbad', 'x') +
        '<button type="button" class="btn btn--sm btn--soft" data-act="contact" data-id="' + esc(p.id) + '">' + ic('phone') + 'কন্টাক্ট</button></div></article>';
  }
  function adminReport(r) {
    var link = r.target_type === 'tutor' ? '#tutor/' + r.target_id : r.target_type === 'post' ? '#job/' + r.target_id : '';
    return '<article class="panel item"><div class="item__head"><div><h3>' + esc(r.reason) + '</h3>' +
      '<p class="muted">' + (r.target_type === 'tutor' ? 'টিউটর' : r.target_type === 'post' ? 'পোস্ট' : 'আবেদন') + ' · ' + T.date(r.created_at) + '</p></div></div>' +
      (r.details ? '<p class="pre">' + esc(r.details) + '</p>' : '') +
      '<div class="item__btns">' + (link ? '<a class="btn btn--sm btn--soft" href="' + esc(link) + '">দেখুন</a>' : '') +
        btn('report-resolved', r.id, 'সমাধান হয়েছে', 'btn--primary', 'check') + btn('report-dismissed', r.id, 'খারিজ', 'btn--soft') + '</div></article>';
  }
  async function admin() {
    if (!state.ctx.admin) return function () { return T.empty('lock', 'অনুমতি নেই', 'এই অংশ শুধু অ্যাডমিনের জন্য।'); };
    var d = await D.adminData();
    state.data = d;
    return function () {
      var pending = d.tutors.filter(function (t) { return t.verification_status === 'pending'; });
      var others = d.tutors.filter(function (t) { return t.verification_status !== 'pending'; });
      var sections = [
        ['tutors', 'টিউটর যাচাই', pending, adminTutor, 'কোনো টিউটর অপেক্ষায় নেই'],
        ['posts', 'পোস্ট যাচাই', d.posts, adminPost, 'কোনো পোস্ট অপেক্ষায় নেই'],
        ['manage', 'সব টিউটর', others, adminTutor, 'এখনো কোনো টিউটর নেই'],
        ['reports', 'রিপোর্ট', d.reports, adminReport, 'কোনো নতুন রিপোর্ট নেই']];
      var cur = sections.filter(function (s) { return s[0] === state.admin; })[0] || sections[0];
      return (state.ctx.ready ? '' : '<div class="note note--warn">' + ic('alert') + '<span><b>ডাটাবেস আপডেট বাকি:</b> Supabase SQL Editor-এ <code>supabase/migrations/0004_tuition_profiles_security.sql</code> চালান। ততক্ষণ ছবি আপলোড ও কিছু নিরাপত্তা বন্ধ থাকবে।</span></div>') +
        '<div class="tabs tabs--sub">' + sections.map(function (s) {
          return '<button type="button" data-d="seg-admin" data-id="' + s[0] + '" class="' + (s === cur ? 'is-on' : '') + '">' + s[1] + ' <small>' + bn(s[2].length) + '</small></button>';
        }).join('') + '</div>' +
        (cur[2].length ? cur[2].map(cur[3]).join('') : T.empty('check', cur[4]));
    };
  }

  var TABS = { overview: overview, posts: posts, applications: applications, saved: saved, profile: profile, admin: admin };
  var painter = null;

  async function load() {
    var alive = state.alive, el = body();
    if (!el) return;
    try {
      var paint = await TABS[state.tab]();
      if (!alive() || !body()) return;
      painter = paint;
      body().innerHTML = paint();
    } catch (e) {
      console.error('dashboard:', e);
      if (alive() && body()) {
        var hint = /relation|does not exist|schema cache/i.test(e.message || '') ? new Error('ডাটাবেস আপডেট বাকি — 0004 SQL ফাইলটি Supabase-এ চালান।') : e;
        body().innerHTML = T.errorBox(hint);
      }
    }
  }

  /* ডাটা বদলানোর পর: context তাজা করে একই ট্যাব আবার আঁকা (স্ক্রল ঠিক থাকে) */
  async function run(button, work, done) {
    button.disabled = true;
    try { await work(); T.toast(done || 'আপডেট হয়েছে', 'ok'); }
    catch (e) { T.toast(e.message || 'করা যায়নি', 'bad'); }
    await window.TuitionApp.refresh();
    if (state.alive()) await load();
  }

  async function openDocument(id, button) {
    var t = state.data && state.data.tutors.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    var win = window.open('', '_blank'); /* পপ-আপ ব্লক এড়াতে আগে খোলা */
    if (win) win.opener = null;
    button.disabled = true;
    try {
      var url = await D.documentUrl(t);
      if (win) win.location = url;
      else T.sheet('ডকুমেন্ট', '<a class="btn btn--primary btn--block" target="_blank" rel="noopener" href="' + esc(url) + '">ডকুমেন্ট খুলুন</a>');
    } catch (e) { if (win) win.close(); T.toast(e.message || 'ডকুমেন্ট খোলা যায়নি', 'bad'); }
    button.disabled = false;
  }

  function onClick(e) {
    var b = e.target.closest('[data-d]');
    if (!b) return;
    var act = b.dataset.d, id = b.dataset.id;
    if (act === 'seg-apps') { state.apps = id; body().innerHTML = painter(); return; }
    if (act === 'seg-admin') { state.admin = id; body().innerHTML = painter(); T.centerTab(body().querySelector('.tabs')); return; }
    if (act === 'doc') { openDocument(id, b); return; }
    if (act === 'post-delete') {
      T.confirmSheet('পোস্ট মুছবেন?', 'পোস্ট ও এর সব আবেদন স্থায়ীভাবে মুছে যাবে।', 'মুছে ফেলুন', function () { run(b, function () { return D.deletePost(id); }, 'পোস্ট মুছে ফেলা হয়েছে'); });
      return;
    }
    if (act.indexOf('post-') === 0) {
      var s = act.slice(5);
      run(b, function () { return D.setPostStatus(id, s === 'reopen' ? 'pending' : s); }, s === 'reopen' ? 'আবার রিভিউতে পাঠানো হয়েছে' : null);
      return;
    }
    if (act === 'app-reapply') { run(b, function () { return D.apply(id, state.ctx.tutor.id, ''); }, 'আবেদন পাঠানো হয়েছে'); return; }
    if (act === 'app-withdrawn') {
      T.confirmSheet('আবেদন তুলে নেবেন?', 'পরে চাইলে আবার আবেদন করতে পারবেন।', 'তুলে নিন', function () { run(b, function () { return D.setApplication(id, 'withdrawn'); }); });
      return;
    }
    if (act.indexOf('app-') === 0) { run(b, function () { return D.setApplication(id, act.slice(4)); }); return; }
    if (act.indexOf('report-') === 0) { run(b, function () { return D.updateReport(id, act.slice(7)); }); return; }
    if (act.indexOf('tutor-') === 0) {
      var t = state.data.tutors.filter(function (x) { return x.id === id; })[0];
      if (!t) return;
      var patch = {
        'tutor-verify': { verification_status: 'verified' },
        'tutor-reject': { verification_status: 'rejected' },
        'tutor-unverify': { verification_status: 'pending', featured: false },
        'tutor-feature': { featured: !t.featured },
        'tutor-suspend': { suspended: !t.suspended }
      }[act];
      var go = function () { run(b, function () { return D.updateTutor(id, patch); }); };
      if (act === 'tutor-reject' || act === 'tutor-unverify' || (act === 'tutor-suspend' && !t.suspended)) {
        T.confirmSheet('নিশ্চিত করুন', t.full_name + ' — এই পরিবর্তন করবেন?', 'হ্যাঁ, করুন', go);
      } else go();
    }
  }

  function render(tab, ctx, alive) {
    var root = $('dashRoot');
    if (!state.bound) { root.addEventListener('click', onClick); state.bound = true; }
    state.ctx = ctx; state.alive = alive;
    state.tab = TABS[tab] ? tab : 'overview';
    if (!ctx.user) {
      root.innerHTML = T.empty('lock', 'ড্যাশবোর্ড দেখতে লগইন করুন', 'হাবের মূল অ্যাকাউন্ট দিয়েই ঢুকুন।', '<button type="button" class="btn btn--primary" data-act="login">লগইন / রেজিস্টার</button>');
      return;
    }
    root.innerHTML = shell();
    body().innerHTML = T.skeleton('job', 2);
    T.centerTab(root.querySelector('.tabs'));
    load();
  }

  return { render: render };
})();
