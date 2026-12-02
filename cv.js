/* ===== CV Generator (2 templates, photo, add-more rows, multi-page PDF) ===== */
(function () {
  var KEY = 'rsh_cv2';
  var TPLS = [{ id: 'classic', name: 'Classic Resume', pages: 2, color: '#3a6bc4' }, { id: 'timeline', name: 'Timeline Modern', pages: 2, color: '#0e7c66' }];
  (window.CVT_META || []).forEach(function (m) { if (!TPLS.some(function (t) { return t.id === m.id; })) TPLS.push(m); });
  var COLORS = {}; TPLS.forEach(function (t) { COLORS[t.id] = t.color; });
  function meta() { return TPLS.filter(function (t) { return t.id === S.tpl; })[0] || TPLS[0]; }
  var PAL = ['#3a6bc4', '#0e7c66', '#0f766e', '#b4510a', '#6a3fe0', '#c0283f', '#1d2f55', '#374151'];
  var view = 'all', OPEN = { per: 1, edu: 1 };
  var LISTS = {
    edu: ['Education', '🎓', ['Degree', 'Institution', 'Passing year', 'Result'], '+ Education যোগ করুন'],
    exp: ['Experience', '💼', ['Position', 'Organization', 'Period (2023 – Present)'], '+ Experience যোগ করুন'],
    skl: ['Skills', '💻', ['Skill'], '+ Skill যোগ করুন'],
    trn: ['Training / Certificate', '🏅', ['Training / Certificate', 'Institute / Year'], '+ Training যোগ করুন'],
    qlt: ['Personal Qualities', '⭐', ['Quality'], '+ Quality যোগ করুন'],
    lng: ['Languages', '🗣', ['Language', 'Level'], '+ Language যোগ করুন'],
    ref: ['Reference', '📎', ['Name', 'Designation', 'Department', 'Institution', 'Mobile'], '+ Reference যোগ করুন'],
    pi: ['Extra Personal Info', '👤', ['Label (Religion, Nationality...)', 'Value'], '+ Info যোগ করুন'],
    extra: ['Extra Sections', '📌', ['Section title', 'Details (প্রতি লাইনে একটি)'], '+ নতুন Section যোগ করুন']
  };
  var ORDER = ['edu', 'exp', 'skl', 'trn', 'qlt', 'lng', 'pi', 'ref', 'extra'];
  var PF = [['name', 'Full name'], ['title', 'Title / Tagline'], ['father', "Father's name"], ['mother', "Mother's name"],
    ['dob', 'Date of birth'], ['gender', 'Gender'], ['marital', 'Marital status'], ['religion', 'Religion'], ['nationality', 'Nationality'], ['nid', 'National ID'], ['mobile', 'Mobile'], ['email', 'Email'], ['pres', 'Present address'], ['perm', 'Permanent address'],
    ['linkedin', 'LinkedIn'], ['web', 'Website']];

  function today() { var d = new Date(); return d.getDate() + ' ' + MEN[d.getMonth()] + ' ' + d.getFullYear(); }
  function blank(n) { var a = []; for (var i = 0; i < n; i++) a.push(new Array(0)); return a; }
  function row(k) { return new Array(LISTS[k][2].length).fill(''); }
  function fresh() {
    var s = { v: 2, tpl: 'classic', color: COLORS.classic, photo: '', subtitle: '', about: '', place: '', date: today(),
      decl: 'I hereby declare that all the information provided above is true and correct to the best of my knowledge and belief.' };
    PF.forEach(function (f) { if (s[f[0]] == null) s[f[0]] = ''; });
    var n = { edu: 3, exp: 2, skl: 4, trn: 2, qlt: 4, lng: 2, pi: 1, ref: 1, extra: 0 };
    ORDER.forEach(function (k) { s[k] = []; for (var i = 0; i < n[k]; i++) s[k].push(row(k)); });
    return s;
  }
  var S = (function () { var o = ld(KEY, null); return o && o.tpl ? o : fresh(); })();
  if (!COLORS[S.tpl]) { S.tpl = 'classic'; S.color = COLORS.classic; }
  ORDER.forEach(function (k) { if (!S[k]) S[k] = []; });
  PF.forEach(function (f) { if (S[f[0]] == null) S[f[0]] = ''; });
  if (!S.v) { if (S.subtitle === 'For Government Job Application') S.subtitle = ''; S.v = 2; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  var PH = { name: 'Md. Rahim Uddin', title: 'Student, English Honours', father: "Father's name", mother: "Mother's name", dob: '01 January 2002', gender: 'Male / Female', marital: 'Single', religion: 'Islam', nationality: 'Bangladeshi', nid: '১০ বা ১৭ ডিজিট', mobile: '01XXXXXXXXX', email: 'you@mail.com', pres: 'গ্রাম, থানা, জেলা', perm: 'গ্রাম, থানা, জেলা', linkedin: 'linkedin.com/in/...', web: 'yoursite.com' };
  function fld(l, k, type) { return '<div><label>' + l + '</label><input data-f="' + k + '" type="' + (type || 'text') + '" placeholder="' + esc(PH[k] || '') + '" value="' + esc(S[k] || '') + '"></div>'; }
  function acc(k, ico, title, body, count) {
    return '<details class="cvs" data-k="' + k + '"' + (OPEN[k] ? ' open' : '') + '><summary><i>' + ico + '</i><b>' + title + '</b>' + (count != null ? '<em>' + count + '</em>' : '') + '</summary><div class="cvs-b">' + body + '</div></details>';
  }
  function listBody(k) {
    var L = LISTS[k], h = '';
    S[k].forEach(function (r, i) {
      h += '<div class="rowbox"><button class="rm" type="button" data-rm="' + k + ',' + i + '" aria-label="মুছুন">✕</button>';
      if (k === 'extra') h += '<input data-l="extra" data-i="' + i + '" data-c="0" placeholder="' + L[2][0] + '" value="' + esc(r[0]) + '"><textarea data-l="extra" data-i="' + i + '" data-c="1" placeholder="' + L[2][1] + '">' + esc(r[1]) + '</textarea>';
      else {
        h += '<div class="' + (L[2].length > 2 ? 'r3' : L[2].length > 1 ? 'r2' : '') + '">';
        L[2].forEach(function (p, c) { h += '<input data-l="' + k + '" data-i="' + i + '" data-c="' + c + '" placeholder="' + p + '" value="' + esc(r[c] || '') + '">'; });
        h += '</div>';
      }
      h += '</div>';
    });
    return h + '<button class="addb" type="button" data-add="' + k + '">' + L[3] + '</button>';
  }
  function pickerUI() {
    return '<div class="cvt-row">' + TPLS.map(function (t, i) {
      return '<button type="button" data-tpl="' + t.id + '" class="' + (S.tpl === t.id ? 'on' : '') + '"><span>' + (i + 1) + '</span><b>' + t.name + '</b><small>' + (t.pages > 1 ? t.pages + ' পেজ' : '১ পেজ') + '</small></button>';
    }).join('') + '</div><div class="cvc-row"><small>রং</small>' + PAL.map(function (c) { return '<button type="button" data-col="' + c + '" class="' + (S.color === c ? 'on' : '') + '" style="background:' + c + '" aria-label="' + c + '"></button>'; }).join('') +
      '<input type="color" data-f="color" value="' + S.color + '" aria-label="নিজের রং"></div>';
  }
  function tabsUI() {
    var n = meta().pages;
    if (n < 2) return '<div class="cvx-tabs"><span>এই টেমপ্লেট ১ পেজের</span></div>';
    var T = [['all', 'দুটো পেজ'], [0, 'পেজ ১'], [1, 'পেজ ২']];
    return '<div class="cvx-tabs">' + T.map(function (t) { return '<button type="button" data-view="' + t[0] + '" class="' + (view === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
  }
  function formUI() {
    var h = '<div class="cvs-note">তথ্য দিন, উপরে সাথে সাথে প্রিভিউ বদলাবে। তথ্য শুধু আপনার ফোনে সেভ থাকে।</div>';
    h += acc('per', '👤', 'ব্যক্তিগত তথ্য', '<div class="photo-row"><label class="pbtn">📷 ছবি দিন<input type="file" id="cvph" accept="image/*" hidden></label>' + (S.photo ? '<img class="pth" src="' + S.photo + '" alt=""><button type="button" class="addb sm" data-nophoto="1">ছবি সরান</button>' : '<small>পাসপোর্ট সাইজ ছবি ভালো</small>') + '</div><div class="r2">' + PF.map(function (f) { return fld(f[1], f[0]); }).join('') + '</div>');
    h += acc('abt', '🎯', 'Objective', '<textarea data-f="about" placeholder="নিজের সম্পর্কে ২-৩ লাইন">' + esc(S.about) + '</textarea>');
    ORDER.forEach(function (k) { h += acc(k, LISTS[k][1], LISTS[k][0], listBody(k), S[k].filter(function (r) { return r.some(function (x) { return String(x || '').trim(); }); }).length || null); });
    h += acc('dec', '✍', 'Declaration', '<textarea data-f="decl">' + esc(S.decl) + '</textarea><div class="r2">' + fld('Place', 'place') + fld('Date', 'date') + '</div>');
    return h;
  }
  function layout() {
    document.getElementById('cvtop').innerHTML = '<button class="cvb pr" id="cvdlb" type="button">⬇ ডাউনলোড ▾</button><button class="cvb" data-sample="1" type="button">নমুনা তথ্য</button><button class="cvb" data-clear="1" type="button">সব মুছুন</button>';
    document.getElementById('cvtabs').innerHTML = tabsUI();
    document.getElementById('cvpick').innerHTML = pickerUI();
    document.getElementById('cvform').innerHTML = formUI();
    DL.attach(document.getElementById('cvdlb'), run);
  }
  function prev() {
    var v = document.getElementById('cvv'), w = document.getElementById('cvw'); if (!v) return;
    var m = meta(), z = Math.min(1, (w.clientWidth || 794) / 794), one = m.pages < 2 || view === 'all', PHt = 1123;
    v.style.cssText = 'width:794px'; v.innerHTML = CVT[S.tpl](S);
    if (window.cvFit) cvFit(v);
    v.style.cssText = 'width:794px;zoom:' + z + ';margin-top:' + (one ? 0 : -view * PHt) + 'px';
    w.style.height = Math.round((one ? m.pages : 1) * PHt * z) + 'px';
    save();
  }
  function build() { layout(); prev(); }

  function shrink(file, cb) {
    var r = new FileReader();
    r.onload = function () {
      var im = new Image();
      im.onload = function () {
        var m = 520, k = Math.min(1, m / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        cb(c.toDataURL('image/jpeg', 0.88));
      };
      im.src = r.result;
    };
    r.readAsDataURL(file);
  }

  async function run(kind) {
    var btn = document.getElementById('cvdlb'), old = btn.innerHTML; btn.disabled = true; btn.textContent = 'তৈরি হচ্ছে...';
    var h = document.createElement('div');
    h.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;background:#fff';
    h.innerHTML = CVT[S.tpl](S); document.body.appendChild(h);
    try {
      await banglaFonts(document);
      await document.fonts.ready;
      await Promise.all([].slice.call(h.querySelectorAll('img')).map(function (i) { return i.complete ? 1 : new Promise(function (r) { i.onload = i.onerror = r; }); }));
      if (window.cvFit) cvFit(h);
      var PHt = 1123, pages = meta().pages;
      var cv = await html2canvas(h.firstChild, { scale: 2, backgroundColor: '#ffffff', useCORS: true, width: 794, height: pages * PHt, windowWidth: 794 });
      var list = [], sh = PHt * 2;
      for (var p = 0; p < pages; p++) {
        var sl = document.createElement('canvas'); sl.width = cv.width; sl.height = sh;
        var x = sl.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, sl.width, sh); x.drawImage(cv, 0, p * sh, cv.width, sh, 0, 0, cv.width, sh);
        list.push(sl);
      }
      await DL.export(kind, list, 'CV_' + (S.name || 'Student').replace(/[^\w\-]+/g, '_'));
    } catch (e) { alert('CV download hocche na, abar try koro.'); console.error(e); }
    h.remove(); btn.disabled = false; btn.innerHTML = old;
  }

  var SAMPLE = function () {
    var s = fresh();
    Object.assign(s, { name: 'Rahim Uddin', title: 'Professional. Dedicated. Results-Driven.', father: 'Md. Abdul Karim', mother: 'Mrs. Rahima Begum', dob: '01 January 2002', nid: '1234567890123',
      mobile: '01712-345678', email: 'rahim@email.com', pres: 'Faridpur Sadar, Faridpur', perm: 'Village: Demo, Post: Faridpur', about: 'A dedicated and enthusiastic student seeking an opportunity to contribute my skills and grow with the organization.' });
    s.edu = [['BA (Hons) in English', 'Govt. Rajendra College, Faridpur', 'Running', ''], ['HSC', 'Faridpur Govt. College', '2024', 'GPA 5.00'], ['SSC', 'Faridpur Zilla School', '2022', 'GPA 5.00']];
    s.exp = [['Part-time Web Developer', 'Freelance', '2024 – Present']];
    s.skl = [['MS Office (Word, Excel, PowerPoint)'], ['Web Design'], ['Graphic Design (Canva)'], ['Communication']];
    s.trn = [['NSDA Level 3 Computer Operation', 'Nagarkanda TTC, 2025']];
    s.qlt = [['Honest'], ['Hardworking'], ['Quick Learner'], ['Team Player']];
    s.lng = [['Bangla', 'Native'], ['English', 'Fluent']];
    return s;
  };

  VW.cv = ['CV মেকার',
    '<div class="cvx"><div class="cvx-r"><div class="cvx-top" id="cvtop"></div><div id="cvtabs"></div><div class="cvprev" id="cvw"><div id="cvv"></div></div><div id="cvpick"></div></div><div class="cvx-l cvf" id="cvform"></div></div>',
    function () {
      build();
      var f = document.getElementById('cvform'), r = document.querySelector('.cvx-r');
      f.addEventListener('toggle', function (e) { var k = e.target.dataset && e.target.dataset.k; if (k) OPEN[k] = e.target.open ? 1 : 0; }, true);
      f.addEventListener('input', function (e) {
        var t = e.target;
        if (t.dataset.f) S[t.dataset.f] = t.value;
        else if (t.dataset.l) S[t.dataset.l][+t.dataset.i][+t.dataset.c] = t.value;
        else return;
        prev();
      });
      f.addEventListener('change', function (e) {
        if (e.target.id === 'cvph' && e.target.files[0]) shrink(e.target.files[0], function (u) { S.photo = u; build(); });
      });
      r.addEventListener('input', function (e) { var t = e.target; if (t.dataset.f === 'color') { S.color = t.value; prev(); } });
      function act(e) {
        var b = e.target.closest('button'); if (!b) return;
        var d = b.dataset;
        if (d.tpl) { var old = S.color; if (PAL.indexOf(old) < 0 || old === COLORS[S.tpl]) S.color = COLORS[d.tpl]; S.tpl = d.tpl; view = 'all'; build(); }
        else if (d.col) { S.color = d.col; layout(); prev(); }
        else if (d.view != null) { view = d.view === 'all' ? 'all' : +d.view; document.getElementById('cvtabs').innerHTML = tabsUI(); prev(); }
        else if (d.add) { S[d.add].push(row(d.add)); OPEN[d.add] = 1; build(); }
        else if (d.rm) { var p = d.rm.split(','); S[p[0]].splice(+p[1], 1); build(); }
        else if (d.nophoto) { S.photo = ''; build(); }
        else if (d.sample) { if (confirm('নমুনা তথ্য বসালে আগের তথ্য মুছে যাবে। ঠিক আছে?')) { var ph = S.photo, tp = S.tpl, co = S.color; S = SAMPLE(); S.photo = ph; S.tpl = tp; S.color = co; build(); } }
        else if (d.clear) { if (confirm('সব মুছে নতুন করে শুরু করবেন?')) { var t2 = S.tpl, c2 = S.color; S = fresh(); S.tpl = t2; S.color = c2; build(); } }
      }
      f.addEventListener('click', act); r.addEventListener('click', act);
    }];
})();
