/* =============================================================
   tuition-core.js — Tuition Hub: ছোট হেল্পার, আইকন, শিট, কার্ড
   ============================================================= */
window.TN = (function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function bn(n) { return String(n).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[+d]; }); }
  function money(v) {
    var n = Number(v);
    return v == null || v === '' || !isFinite(n) || n <= 0 ? 'আলোচনাসাপেক্ষ' : '৳' + bn(n.toLocaleString('en-US'));
  }
  function years(v) { var n = Number(v); return isFinite(n) && n > 0 ? bn(n) + ' বছরের অভিজ্ঞতা' : ''; }
  function list(s) {
    return String(s || '').split(/[,،;\n]/).map(function (x) { return x.trim(); }).filter(Boolean);
  }
  function date(iso) { return iso ? new Date(iso).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; }
  function monthYear(iso) { return iso ? new Date(iso).toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' }) : ''; }
  function timeAgo(iso) {
    if (!iso) return '';
    var s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
    if (s < 60) return 'এইমাত্র';
    if (s < 3600) return bn(Math.floor(s / 60)) + ' মিনিট আগে';
    if (s < 86400) return bn(Math.floor(s / 3600)) + ' ঘণ্টা আগে';
    if (s < 30 * 86400) return bn(Math.floor(s / 86400)) + ' দিন আগে';
    return date(iso);
  }

  /* ---------- icons ---------- */
  var P = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    cap: '<path d="M22 10 12 5 2 10l10 5z"/><path d="M6 12.5V17c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5M22 10v6"/>',
    book: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    brief: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
    taka: '<circle cx="12" cy="12" r="9"/><path d="M9 7.5c1.5 0 2 .8 2 2V15c0 1.5 1 2 2.2 2 1.8 0 2.8-1.500 2.8-3.200M8 11h7"/>',
    monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
    school: '<path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-5h6v5"/><circle cx="12" cy="11" r="1.5"/>',
    heart: '<path d="M19 14c1.5-1.5 3-3.200 3-5.500A5.5 5.500 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/>',
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.500 6.8 4M15.4 6.500 8.600 10.500"/>',
    flag: '<path d="M4 22V4s1-1 4-1 5 2 8 2 4-1 4-1v11s-1 1-4 1-5-2-8-2-4 1-4 1"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    right: '<path d="m9 18 6-6-6-6"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/>',
    doc: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h6"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.600-3.100 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.200 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.700c.1 1 .400 1.900.700 2.800a2 2 0 0 1-.500 2.100L8.100 9.900a16 16 0 0 0 6 6l1.300-1.300a2 2 0 0 1 2.100-.400c.900.300 1.800.600 2.800.700a2 2 0 0 1 1.700 2z"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    filter: '<path d="M22 3H2l8 9.500V19l4 2v-8.500z"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.100 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.500-6.900A2 2 0 0 0 16.800 4H7.200a2 2 0 0 0-1.700 1.100z"/>',
    alert: '<path d="m21.7 18-8-14a2 2 0 0 0-3.500 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.700-3zM12 9v4M12 17h.01"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'
  };
  function ic(n, cls) {
    return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (P[n] || '') + '</svg>';
  }
  function paintIcons(root) {
    (root || document).querySelectorAll('i[data-ic]').forEach(function (el) {
      el.outerHTML = ic(el.getAttribute('data-ic'));
    });
  }

  /* নীল ভেরিফায়েড ব্যাজ */
  function badge(size) {
    var pts = [];
    for (var i = 0; i < 20; i++) {
      var r = i % 2 ? 9.4 : 11.6, a = Math.PI * i / 10;
      pts.push((12 + r * Math.cos(a)).toFixed(2) + ',' + (12 + r * Math.sin(a)).toFixed(2));
    }
    return '<span class="vbadge' + (size ? ' vbadge--' + size : '') + '" role="img" aria-label="ভেরিফায়েড টিউটর" title="অ্যাডমিন-ভেরিফায়েড টিউটর">' +
      '<svg viewBox="0 0 24 24"><polygon points="' + pts.join(' ') + '" fill="#1877f2" stroke="#1877f2" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<path d="m7.6 12.3 3 3 5.8-6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  }

  function initial(name) {
    var n = String(name || '').replace(/^\s*(মোঃ|মো\.|মোছাঃ|মোসাঃ|মোহাম্মদ|md\.?|mst\.?|mr\.?|mrs\.?|ms\.?)\s+/i, '').trim();
    return (n || name || '?').charAt(0).toUpperCase();
  }
  function hue(seed) {
    var h = 0, s = String(seed || '');
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h % 6;
  }
  function avatar(name, url, cls) {
    return '<span class="ava c' + hue(name) + (cls ? ' ' + cls : '') + '">' + esc(initial(name)) +
      (url ? '<img src="' + esc(url) + '" alt="" loading="lazy" onerror="this.remove()">' : '') + '</span>';
  }

  /* বাছাই করা ট্যাবটি মাঝখানে আনা (ফন্ট লোড হওয়ার পরও) */
  function centerTab(box) {
    function go() {
      var on = box.querySelector('.is-on');
      if (on) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2;
    }
    go();
    if (document.fonts) document.fonts.ready.then(go);
  }

  /* ---------- toast / sheet ---------- */
  var toastTimer = null;
  function toast(msg, kind) {
    var old = document.querySelector('.toast');
    if (old) old.remove();
    clearTimeout(toastTimer);
    var t = document.createElement('div');
    t.className = 'toast' + (kind ? ' toast--' + kind : '');
    t.setAttribute('role', 'status');
    t.textContent = msg;
    document.body.appendChild(t);
    toastTimer = setTimeout(function () { t.remove(); }, 3600);
  }
  function closeSheet() {
    var s = document.querySelector('.sheet');
    if (!s) return;
    s.remove();
    document.body.classList.remove('no-scroll');
    if (s._back && s._back.focus) s._back.focus();
  }
  function sheet(title, html) {
    closeSheet();
    var s = document.createElement('div');
    s.className = 'sheet';
    s._back = document.activeElement;
    s.innerHTML = '<div class="sheet__box" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<div class="sheet__head"><h2>' + esc(title) + '</h2><button type="button" class="iconbtn" data-close aria-label="বন্ধ করুন">' + ic('x') + '</button></div>' +
      '<div class="sheet__body">' + html + '</div></div>';
    s.addEventListener('click', function (e) {
      if (e.target === s || e.target.closest('[data-close]')) closeSheet();
    });
    document.body.appendChild(s);
    document.body.classList.add('no-scroll');
    var f = s.querySelector('input,select,textarea') || s.querySelector('[data-close]');
    if (f) f.focus();
    return s;
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });

  function confirmSheet(title, text, okText, onOk) {
    var s = sheet(title, '<p class="muted">' + esc(text) + '</p><div class="btnrow">' +
      '<button type="button" class="btn btn--soft" data-close>না, থাক</button>' +
      '<button type="button" class="btn btn--danger" data-ok>' + esc(okText) + '</button></div>');
    s.querySelector('[data-ok]').addEventListener('click', function () { closeSheet(); onOk(); });
  }

  function share(title, hash) {
    var url = location.origin + location.pathname + hash;
    if (navigator.share) { navigator.share({ title: title, url: url }).catch(function () {}); return; }
    var done = function () { toast('লিংক কপি হয়েছে', 'ok'); };
    var fail = function () { sheet('লিংক', '<input readonly value="' + esc(url) + '" onfocus="this.select()">'); };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, fail); else fail();
  }

  /* ---------- blocks ---------- */
  function empty(icon, title, text, cta) {
    return '<div class="empty"><span class="empty__ic">' + ic(icon) + '</span><b>' + esc(title) + '</b>' +
      (text ? '<p>' + esc(text) + '</p>' : '') + (cta || '') + '</div>';
  }
  function errorBox(e) {
    var msg = (e && e.message) || String(e || 'অজানা সমস্যা');
    if (/fetch|network/i.test(msg)) msg = 'ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।';
    return '<div class="empty"><span class="empty__ic">' + ic('alert') + '</span><b>লোড করা যায়নি</b><p>' + esc(msg) + '</p>' +
      '<button type="button" class="btn btn--soft" data-act="retry">আবার চেষ্টা করুন</button></div>';
  }
  function skeleton(kind, n) {
    var one = kind === 'tutor'
      ? '<div class="skel skel--tutor"><i class="skel__cover"></i><i class="skel__ava"></i><i></i><i class="short"></i><i></i></div>'
      : '<div class="skel"><i class="short"></i><i class="wide"></i><i></i><i class="short"></i></div>';
    return new Array((n || 3) + 1).join(one);
  }
  function chips(items, max) {
    var a = Array.isArray(items) ? items : list(items);
    if (!a.length) return '';
    var shown = max ? a.slice(0, max) : a;
    return '<div class="chips">' + shown.map(function (x) { return '<span class="chip">' + esc(x) + '</span>'; }).join('') +
      (a.length > shown.length ? '<span class="chip chip--more">+' + bn(a.length - shown.length) + '</span>' : '') + '</div>';
  }
  function row(icon, html) { return html ? '<li>' + ic(icon) + '<span>' + html + '</span></li>' : ''; }

  /* "ইংরেজি, প্রথম বর্ষ" → "ইংরেজি বিভাগ, প্রথম বর্ষ" */
  var YEAR = /বর্ষ|সেমিস্টার|year|semester/i;
  var NOT_DEPT = /অনার্স|ডিগ্রি|মাস্টার্স|ডিপ্লোমা|এইচএসসি|বর্ষ|সেমিস্টার|ব্যাচ|ইঞ্জিনিয়ারিং|hsc|ssc|mbbs|bds|bba|mba|b\.?sc|m\.?sc|\bba\b|\bma\b|bss|mss|diploma|honou?rs|degree|masters|year|semester|batch|engineering|[0-9০-৯]/i;
  function department(s) {
    var d = String(s || '').trim();
    if (!d || /বিভাগ|ডিপার্টমেন্ট|depart|dept/i.test(d)) return d;
    var m = d.match(/^([^,،]+)[,،]\s*(.+)$/) || d.match(/^(.+?)\s+(\S+\s*(?:বর্ষ|সেমিস্টার|year|semester))$/i);
    var name = (m ? m[1] : d).trim(), rest = m ? m[2].trim() : '';
    if (NOT_DEPT.test(name) || name.split(/\s+/).length > 4 || (rest && !YEAR.test(rest))) return d;
    return name + (/[\u0980-\u09ff]/.test(name) ? ' বিভাগ' : ' Department') + (rest ? ', ' + rest : '');
  }

  /* ---------- Facebook-স্টাইল টিউটর কার্ড ---------- */
  function tutorCard(t, opts) {
    opts = opts || {};
    var verified = t.verified !== false;
    var link = '#tutor/' + encodeURIComponent(t.id || '');
    var head = list(t.subjects).slice(0, 3).join(' · ');
    var ava = avatar(t.full_name, t.photoUrl);
    return '<article class="pcard">' +
      '<div class="pcard__cover c' + hue(t.full_name) + '">' +
        (t.featured ? '<span class="pcard__feat">' + ic('star') + 'ফিচার্ড</span>' : '') + '</div>' +
      '<div class="pcard__top">' +
        (opts.preview ? '<div class="pcard__ava">' + ava + '</div>'
          : '<a class="pcard__ava" href="' + link + '" tabindex="-1" aria-hidden="true">' + ava + '</a>') +
        '<div class="pcard__id">' +
          '<h3 class="pcard__name">' + (opts.preview ? '<span>' : '<a href="' + link + '">') + esc(t.full_name || 'আপনার নাম') +
            (verified ? ' ' + badge() : '') + (opts.preview ? '</span>' : '</a>') + '</h3>' +
          '<p class="pcard__head">' + esc(head || 'বিষয়সমূহ') + '</p>' +
        '</div>' +
      '</div>' +
      '<div class="pcard__body">' +
        '<ul class="info">' +
          row('cap', esc(department(t.department))) +
          row('school', esc(t.institution)) +
          row('pin', esc(list(t.areas).join(', '))) +
        '</ul>' +
        (opts.preview ? '' : '<div class="pcard__btns"><a class="btn btn--primary" href="' + link + '">প্রোফাইল দেখুন</a>' +
          '<button type="button" class="btn btn--soft btn--icon" data-act="share" data-hash="' + link + '" data-title="' + esc(t.full_name) + '" aria-label="শেয়ার করুন">' + ic('share') + '</button></div>') +
      '</div></article>';
  }

  /* ---------- টিউশন পোস্ট কার্ড ---------- */
  function applyButton(p, ctx) {
    if (ctx.user && p.created_by === ctx.user.id) return '<a class="btn btn--soft btn--sm" href="#dashboard/posts">আপনার পোস্ট</a>';
    if (p.status && p.status !== 'approved') return '<button type="button" class="btn btn--soft btn--sm" disabled>বন্ধ</button>';
    var a = ctx.applied && ctx.applied[p.id];
    if (a && a !== 'withdrawn') return '<button type="button" class="btn btn--done btn--sm" disabled>' + ic('check') + 'আবেদন করেছেন</button>';
    return '<button type="button" class="btn btn--primary btn--sm" data-act="apply" data-id="' + esc(p.id) + '">আবেদন করুন</button>';
  }
  /* ক্যাটাগরি অনুযায়ী রঙ ও আইকন (হোমের ক্যাটাগরির সাথে মিল) */
  var CAT_STYLE = [['অনলাইন', 'c1', 'monitor'], ['কোচিং', 'c2', 'school'], ['অভিভাবক', 'c3', 'users'],
    ['দুর্বল', 'c4', 'heart'], ['কম্পিউটার', 'c5', 'code'], ['বাসায়', 'c0', 'home']];
  function catStyle(category) {
    var c = String(category || '').normalize('NFC');
    for (var i = 0; i < CAT_STYLE.length; i++) {
      if (c.indexOf(CAT_STYLE[i][0].normalize('NFC')) > -1) return { color: CAT_STYLE[i][1], icon: CAT_STYLE[i][2] };
    }
    return { color: 'c0', icon: 'book' };
  }
  function fact(icon, text) { return text ? '<li>' + ic(icon) + '<span>' + esc(text) + '</span></li>' : ''; }
  function pay(p) {
    return '<p class="job__pay"><b>' + money(p.salary) + '</b>' + (Number(p.salary) > 0 ? '<span>/ মাস</span>' : '') + '</p>';
  }
  function postCard(p, ctx, count) {
    var saved = ctx.saved && ctx.saved[p.id];
    var isNew = p.created_at && Date.now() - new Date(p.created_at).getTime() < 3 * 864e5;
    var link = '#job/' + encodeURIComponent(p.id);
    var st = catStyle(p.category);
    return '<article class="job ' + st.color + '">' +
      '<div class="job__top">' +
        '<span class="job__ic">' + ic(st.icon) + '</span>' +
        '<div class="job__hd">' +
          '<h3 class="job__title"><a href="' + link + '">' + esc(p.title) + '</a></h3>' +
          '<p class="job__cat">' + esc(p.category || 'টিউশন') + '</p>' +
        '</div>' +
        '<button type="button" class="iconbtn save' + (saved ? ' is-on' : '') + '" data-act="save" data-id="' + esc(p.id) + '" aria-pressed="' + !!saved + '" aria-label="সেভ করুন">' + ic('heart') + '</button>' +
      '</div>' +
      '<ul class="facts">' +
        (isNew ? '<li class="facts__new">নতুন</li>' : '') +
        fact('cap', p.class_level) +
        fact('book', p.subjects) +
        fact('cal', p.days ? 'সপ্তাহে ' + p.days : '') +
        fact('pin', p.area || p.address) +
        (p.verified_only ? '<li class="facts__v">' + badge('xs') + '<span>শুধু ভেরিফায়েড</span></li>' : '') +
      '</ul>' +
      '<div class="job__foot"><div class="job__sum">' + pay(p) +
        '<p class="job__meta">' + timeAgo(p.created_at) + (count > 0 ? ' · ' + bn(count) + ' জন আবেদন করেছেন' : '') + '</p>' +
      '</div>' + applyButton(p, ctx) + '</div>' +
    '</article>';
  }

  var STATUS = {
    app: { pending: ['অপেক্ষমাণ', 'warn'], shortlisted: ['শর্টলিস্টে', 'info'], accepted: ['গৃহীত', 'ok'], rejected: ['গৃহীত হয়নি', 'bad'], withdrawn: ['প্রত্যাহার', 'mute'] },
    post: { pending: ['রিভিউ চলছে', 'warn'], approved: ['প্রকাশিত', 'ok'], rejected: ['অনুমোদন হয়নি', 'bad'], filled: ['টিউটর পাওয়া গেছে', 'info'], closed: ['বন্ধ', 'mute'], expired: ['মেয়াদ শেষ', 'mute'] },
    tutor: { pending: ['যাচাই চলছে', 'warn'], verified: ['ভেরিফায়েড', 'info'], rejected: ['যাচাই হয়নি', 'bad'] }
  };
  function status(kind, s) {
    var v = STATUS[kind][s] || STATUS[kind].pending;
    return '<span class="pill pill--' + v[1] + '">' + v[0] + '</span>';
  }

  return {
    $: $, esc: esc, bn: bn, money: money, years: years, list: list, date: date, monthYear: monthYear, timeAgo: timeAgo,
    ic: ic, paintIcons: paintIcons, badge: badge, avatar: avatar, hue: hue, row: row,
    toast: toast, sheet: sheet, closeSheet: closeSheet, confirmSheet: confirmSheet, share: share,
    empty: empty, errorBox: errorBox, skeleton: skeleton, chips: chips,
    centerTab: centerTab, department: department, catStyle: catStyle, tutorCard: tutorCard, postCard: postCard, applyButton: applyButton, status: status
  };
})();
