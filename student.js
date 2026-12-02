/* ===== Student login + dashboard + class routine =====
   Supabase EMAIL login — ONE login for ALL features (hub-auth.js).
   Purono mobile+PIN / Apps Script login sara. */
(function () {
  var KEY = 'rsh_stu', DAT = null, tab = 'today', msg = '', busy = false, ME = null;
  var WD = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  var KL = { 'class': '📘 ক্লাস', exam: '📝 পরীক্ষা', holiday: '🏖️ ছুটি' };

  function pad(n) { return ('0' + n).slice(-2); }
  function ds(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function fmtT(t) {
    if (!t) return ''; var p = String(t).split(':'), h = +p[0], m = p[1] || '00', ap = h >= 12 ? 'PM' : 'AM';
    return bn(pad(h % 12 || 12) + ':' + m) + ' ' + ap;
  }
  function on(r, s, wd) {
    var d = String(r.d || '').slice(0, 10);
    if (r.rep === '' || r.rep == null) return d === s;
    return (!d || s >= d) && +r.rep === wd;
  }

  /* kono tarikhe ei student-er routine (calendar-o eta use kore) */
  window.stuRt = function (s) {
    if (!DAT || !DAT.rt) return [];
    var wd = new Date(s + 'T00:00:00').getDay();
    return DAT.rt.filter(function (r) { return on(r, s, wd); }).sort(function (a, b) { return String(a.st).localeCompare(String(b.st)); });
  };
  window.stuIn = function () { return !!(ME && DAT); };
  window.stuMe = function () { return DAT ? DAT.me : null; };

  /* hub-auth theke login/logout sync — ek login sob feature */
  window.stuAuthSync = function (user) {
    ME = user || null;
    if (!ME) { DAT = null; sv(KEY, null); label(); if (window.calR) calR(); if ($('stw')) draw(); return; }
    load();
  };

  function setData(j) {
    DAT = j; label();
    if (window.calR) calR();
    if (window.notiChk) notiChk();
    if ($('stw')) draw();
  }
  function label() {
    var b = $('stb'), n = DAT && DAT.me ? String(DAT.me.n || '').trim() : '', av = ''; try { av = localStorage.getItem('rsh_ava') || ''; } catch (e) {}
    if (b) { b.classList.toggle('in', !!n); b.innerHTML = n && av ? '<img alt="" src="' + esc(av.replace(/^"|"$/g, '')) + '">' : (n ? '<b>' + esc(n.charAt(0).toUpperCase()) + '</b>' : '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>'); }
  }
  function load() {
    if (!ME) return Promise.resolve();
    var P = window.HUBDB;
    if (!P) { msg = 'Supabase ekhono load hoy ni — page refresh korun'; if ($('stw')) draw(); return Promise.resolve(); }
    busy = true; msg = ''; if ($('stw')) draw();
    return Promise.all([
      P.getNotices(), P.getResources(null, null), P.getRoutines(null, null, null)
    ]).then(function (res) {
      setData({
        me: { n: (ME.user_metadata && ME.user_metadata.full_name) || (ME.email || 'Student'), email: ME.email || '' },
        nt: res[0], res: res[1], rt: res[2]
      });
    }).catch(function (e) {
      msg = e.message || 'ডেটা লোডে সমস্যা';
    }).then(function () { busy = false; if ($('stw')) draw(); });
  }

  /* ---------- UI pieces ---------- */
  function item(r) {
    var t = r.st ? fmtT(r.st) + (r.en ? ' – ' + fmtT(r.en) : '') : '';
    return '<div class="rti ' + esc(r.k) + '"><b>' + esc(r.sub) + '</b> <small>' + (KL[r.k] || '') + '</small><div>' +
      [t ? '⏰ ' + t : '', r.tch ? '👨‍🏫 ' + esc(r.tch) : '', r.room ? '🚪 ' + esc(r.room) : ''].filter(Boolean).join(' · ') + '</div></div>';
  }
  function dayLabel(i, d) { return i === 0 ? 'আজ' : i === 1 ? 'আগামীকাল' : WD[d.getDay()]; }
  function exams(n) {
    var out = [], td = new Date(new Date().toDateString());
    for (var i = 0; i < n; i++) {
      var d = new Date(td); d.setDate(d.getDate() + i);
      window.stuRt(ds(d)).forEach(function (r) { if (r.k === 'exam') out.push({ i: i, d: d, r: r }); });
    }
    return out;
  }
  function authUI() {
    var P = [['cal', 'ক্লাস রুটিন ও পরীক্ষার কাউন্টডাউন'], ['bell', 'কলেজ নোটিশ ও আপডেট'], ['id', 'তথ্য সেভ করে কভার পেজে বসান'], ['shield', 'একটাই লগইন, সাইটের সব ফিচারে']];
    return '<div class="pf-hero"><div class="pf-ava">' + ic('user') + '</div><h3>স্বাগতম!</h3><p>লগইন করে নিজের স্টুডেন্ট প্রোফাইল খুলুন</p></div>' +
      '<div class="pf-card"><div class="pf-perks">' + P.map(function (p) { return '<div><span>' + ic(p[0]) + '</span>' + p[1] + '</div>'; }).join('') + '</div>' +
      (msg ? '<div class="res" style="margin:8px 0">' + esc(msg) + '</div>' : '') +
      '<button class="pf-cta" onclick="HubAuth.open()">লগইন / নতুন অ্যাকাউন্ট</button></div>';
  }
  function ic(n) { return window.hIcon ? hIcon(n) : ''; }
  function ini(n) { var p = String(n || 'S').trim().split(/\s+/); return (p[0].charAt(0) + (p[1] ? p[1].charAt(0) : '')).toUpperCase(); }
  function prof() { var o = ld('rsh_pf', null) || {}; return { n: o.dsn, roll: o.dsr, reg: o.dsg, ses: o.dss, ph: o.dsp, dep: o.dd, prog: o.pg }; }
  function dashUI() {
    var me = DAT.me, td = new Date(new Date().toDateString()), h = '', pf = prof(), ava = ld('rsh_ava', '');
    var F = [['dep', 'বিভাগ', pf.dep], ['prog', 'প্রোগ্রাম', pf.prog], ['roll', 'রোল', pf.roll], ['reg', 'রেজিস্ট্রেশন', pf.reg], ['ses', 'সেশন', pf.ses], ['ph', 'ফোন', pf.ph]];
    var filled = F.filter(function (f) { return f[2]; }).length, pct = Math.round(filled / F.length * 100);
    var today = window.stuRt(ds(td)).filter(function (r) { return r.k === 'class'; }).length, soon = exams(30), nx = soon[0];
    var chips = [pf.dep, pf.prog, pf.ses].filter(Boolean).map(function (c) { return '<em>' + esc(c) + '</em>'; }).join('');
    h += '<div class="pf-hero"><label class="pf-ava" title="ছবি বদলান">' + (ava ? '<img alt="" src="' + esc(ava) + '">' : '<b>' + esc(ini(pf.n || me.n)) + '</b>') +
      '<span class="pf-cam">' + ic('camera') + '</span><input type="file" accept="image/*" onchange="    ava: function (inp) {       var f = inp.files && inp.files[0];       if (!f) return;        var im = new Image();       var u = URL.createObjectURL(f);        im.onload = function () {         var c = document.createElement('canvas');         var z = 200;         c.width = c.height = z;          var ctx = c.getContext('2d');         ctx.fillStyle = '#fff';         ctx.fillRect(0, 0, z, z);          // পুরো ছবি রাখে—মাঝখান থেকে crop করে না         var scale = Math.min(z / im.width, z / im.height);         var w = im.width * scale;         var h = im.height * scale;         ctx.drawImage(im, (z - w) / 2, (z - h) / 2, w, h);          URL.revokeObjectURL(u);         try { sv('rsh_ava', c.toDataURL('image/jpeg', 0.82)); } catch (e) {}         label();         draw();       };        im.src = u;     },(this)" hidden></label>' +
      '<h3>' + esc(pf.n || me.n) + '</h3><p>' + esc(me.email) + '</p>' +
      '<div class="pf-chips"><em class="ok">✔ ভেরিফাইড</em>' + (chips || '<em>Govt. Rajendra College</em>') + '</div></div>';
    h += '<div class="pf-stats"><div><b>' + bn(today) + '</b><small>আজকের ক্লাস</small></div><div><b>' + (nx ? (nx.i ? bn(nx.i) + ' দিন' : 'আজ') : '—') + '</b><small>' + (nx ? 'পরের পরীক্ষা' : 'পরীক্ষা নেই') + '</small></div><div><b>' + bn(DAT.nt.length) + '</b><small>নোটিশ</small></div></div>';
    if (nx) h += '<div class="pf-next"><span>' + ic('alarm') + '</span><div><b>' + esc(nx.r.sub) + '</b><small>' + (nx.i ? bn(nx.i) + ' দিন বাকি' : 'আজই পরীক্ষা!') + ' · ' + bn(nx.d.getDate() + ' ' + MBN[nx.d.getMonth()]) + '</small></div></div>';
    h += '<div class="pf-card bs-card"><div class="pf-ch"><b>📚 আমার বুকশেলফ</b></div><div id="pf-shelf"></div></div><div class="pf-card" id="pf-groups"></div><div id="pf-rep"></div>';
    h += '<div class="pf-card"><div class="pf-ch"><b>আমার তথ্য</b><button onclick="openV(\'dash\')">' + ic('edit') + ' সম্পাদনা</button></div>' +
      '<div class="pf-bar"><i style="width:' + pct + '%"></i></div><small class="pf-pct">প্রোফাইল ' + bn(pct) + '% সম্পূর্ণ' + (pct < 100 ? ' — সম্পাদনা করে বাকি তথ্য দিন' : '') + '</small>' +
      '<div class="pf-info">' + F.map(function (f) { return '<div><small>' + f[1] + '</small><b>' + (f[2] ? esc(f[2]) : '—') + '</b></div>'; }).join('') + '</div></div>';
    h += '<div class="pf-acts">' + [['cal', 'ক্যালেন্ডার', 'STU.cal()', '#1456d6,#4f9bff'], ['doc', 'কভার পেজ', 'STU.cover()', '#f97316,#ffb15c'], ['user', 'সিভি', "openV('cv')", '#6a3fe0,#a68aff'], ['alarm', 'রিমাইন্ডার', "openV('noti')", '#0d9d62,#46cd95'], ['id', 'তথ্য সম্পাদনা', "openV('dash')", '#e23c64,#ff7d98'], ['sync', 'রিফ্রেশ', 'STU.refresh()', '#0f93ab,#2fc4d8']].map(function (a) {
      return '<button onclick="' + a[2] + '"><span style="background:linear-gradient(135deg,' + a[3] + ')">' + ic(a[0]) + '</span>' + a[1] + '</button>'; }).join('') + '</div>';
    if (msg) h += '<div class="res" style="margin:8px 0">' + esc(msg) + '</div>';
    var T = [['today', 'রুটিন'], ['exam', 'পরীক্ষা'], ['notice', 'নোটিশ'], ['res', 'রিসোর্স']];
    h += '<div class="pf-tabs">' + T.map(function (t) { return '<button class="' + (tab === t[0] ? 'on' : '') + '" onclick="STU.tab(\'' + t[0] + '\')">' + t[1] + '</button>'; }).join('') + '</div>';
    if (tab === 'today') {
      var any = 0;
      for (var i = 0; i < 7; i++) {
        var d = new Date(td); d.setDate(d.getDate() + i); var L = window.stuRt(ds(d));
        if (!L.length) continue; any = 1;
        h += '<h3>' + dayLabel(i, d) + ' <small style="text-transform:none;color:var(--muted)">' + bn(d.getDate() + ' ' + MBN[d.getMonth()]) + '</small></h3>' + L.map(item).join('');
      }
      if (!any) h += '<p class="cal-e">আগামী ৭ দিনে আপনার ক্লাসের কোনো রুটিন নেই</p>';
    } else if (tab === 'exam') {
      var E = exams(90);
      h += E.length ? E.map(function (x) { return '<h3>' + (x.i ? bn(x.i) + ' দিন বাকি' : 'আজ') + ' <small style="text-transform:none;color:var(--muted)">' + bn(x.d.getDate() + ' ' + MBN[x.d.getMonth()] + ', ' + x.d.getFullYear()) + '</small></h3>' + item(x.r); }).join('')
        : '<p class="cal-e">আগামী ৩ মাসে কোনো পরীক্ষার রুটিন নেই</p>';
    } else if (tab === 'notice') {
      var N = DAT.nt.slice().sort(function (a, b) { return String(b.d).localeCompare(String(a.d)); });
      h += N.map(function (n) {
        return '<div class="tuc"><b>' + esc(n.t) + '</b> <small>' + esc(n.c || '') + (n.dept ? ' · ' + esc(n.dept) : '') + ' · ' + esc(n.d) + '</small><p>' + esc(n.x || '') + (n.u ? ' <a style="color:var(--gold)" target="_blank" rel="noopener" href="' + esc(n.u) + '">লিংক</a>' : '') + '</p></div>';
      }).join('') || '<p class="cal-e">কোনো নোটিশ নেই</p>';
    } else {
      h += DAT.res.map(function (r) {
        return '<div class="ex"><span><b>' + esc(r.t) + '</b><br><small style="color:var(--muted)">' + esc(r.yr) + ' · ' + esc(r.type) + '</small></span><a class="ib" style="text-decoration:none;font-size:13px" href="' + esc(r.u) + '" target="_blank" rel="noopener">খুলুন</a></div>';
      }).join('') || '<p class="cal-e">কোনো রিসোর্স এখনো যোগ হয়নি</p>';
    }
    h += '<button class="pf-out" onclick="STU.out()">বের হন</button>';
    return h;
  }
  function draw() {
    var w = $('stw'); if (!w) return;
    if (busy) { w.innerHTML = '<p class="cal-e">লোড হচ্ছে...</p>'; return; }
    w.innerHTML = (ME && DAT) ? dashUI() : authUI();
    if (ME && DAT && window.DZ) DZ.mount();
  }

  window.STU = {
    tab: function (t) { tab = t; draw(); },
    refresh: function () { load(); },
    ava: function (inp) {
      var f = inp.files && inp.files[0]; if (!f) return;
      var im = new Image(), u = URL.createObjectURL(f);
      im.onload = function () {
        var c = document.createElement('canvas'), z = 200, m = Math.min(im.width, im.height); c.width = c.height = z;
        c.getContext('2d').drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, z, z);
        URL.revokeObjectURL(u); try { sv('rsh_ava', c.toDataURL('image/jpeg', .82)); } catch (e) {} label(); draw();
      };
      im.src = u;
    },
    out: function () { if (window.HubAuth) HubAuth.signOut(); },
    cal: function () { go('home', 'calsec'); },
    cover: function () {
      /* cover page-e name auto-fill (email login system-e dept/roll nei) */
      var me = DAT.me; $('name').value = me.n; render(); go('cover');
    }
  };

  /* Notification: Study Planner + class routine-er pariksha, 3 diner moddhe */
  window.notiChk = function () {
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      var td = new Date(new Date().toDateString()), seen = {};
      var fire = function (n, t, d) { var k = t + d; if (seen[k]) return; seen[k] = 1; new Notification('📚 ' + t, { body: n ? bn(n) + ' দিন বাকি' : 'আজ পরীক্ষা!', tag: k }); };
      ld('rsh_ex', []).forEach(function (e) { var n = Math.ceil((new Date(e.d) - td) / 864e5); if (n >= 0 && n <= 3) fire(n, e.n, e.d); });
      exams(4).forEach(function (x) { fire(x.i, x.r.sub, ds(x.d)); });
    } catch (e) {}
  };

  /* header button + view */
  VW.stu = ['স্টুডেন্ট প্রোফাইল', '<div id="stw"></div>', function () { draw(); }];
  label();
  /* login sync — HubAuth load hole-i jure jabe */
  var hook = function () {
    if (window.HubAuth) { window.HubAuth.onChange(window.stuAuthSync); return true; }
    return false;
  };
  if (!hook()) { var t = setInterval(function () { if (hook()) clearInterval(t); }, 400); setTimeout(function () { clearInterval(t); }, 10000); }
})();
