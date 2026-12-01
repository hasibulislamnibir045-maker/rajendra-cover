/* ===== Photo Resizer :: chakrir abedoner chobi / signature / passport size =====
   Sob kaj phone-ei hoy, kono chobi upload hoy na. */
(function () {
  var DPI = 300;
  var PRE = {
    job: { n: 'চাকরির ছবি', d: '300×300 px · ≤100 KB', w: 300, h: 300, kb: 100 },
    sign: { n: 'স্বাক্ষর', d: '300×80 px · ≤60 KB', w: 300, h: 80, kb: 60 },
    pass: { n: 'পাসপোর্ট / স্ট্যাম্প', d: 'প্রিন্ট শিটসহ' },
    custom: { n: 'নিজের মাপ', d: 'px, cm ও KB' },
    kb: { n: 'শুধু KB কমান', d: 'মাপ ঠিক রেখে ছোট ফাইল' }
  };
  var PASS = [['35×45 মিমি (পাসপোর্ট)', 35, 45], ['45×55 মিমি (বড় পাসপোর্ট)', 45, 55], ['20×25 মিমি (স্ট্যাম্প)', 20, 25]];
  var S, timer = 0, job = 0;

  function reset() {
    S = { mode: 'job', img: null, name: '', z: 1, cx: 0, cy: 0, pass: 0, cw: 600, ch: 600, unit: 'px', kb: { job: 100, sign: 60, custom: 200, kb: 100 }, out: null, url: '' };
  }
  function q(id) { return document.getElementById(id); }
  function mm(v) { return Math.round(v / 25.4 * DPI); }
  function target() {
    if (S.mode === 'pass') return { w: mm(PASS[S.pass][1]), h: mm(PASS[S.pass][2]), kb: 0 };
    if (S.mode === 'custom') {
      var k = S.unit === 'cm' ? DPI / 2.54 : 1;
      return { w: clampDim(S.cw * k), h: clampDim(S.ch * k), kb: +S.kb.custom || 0 };
    }
    if (S.mode === 'kb') return { w: 0, h: 0, kb: +S.kb.kb || 100 };
    return { w: PRE[S.mode].w, h: PRE[S.mode].h, kb: +S.kb[S.mode] || PRE[S.mode].kb };
  }
  function clampDim(v) { return Math.max(20, Math.min(4000, Math.round(+v || 0) || 20)); }

  /* ---------- Crop stage ---------- */
  function stageSize() {
    var t = target(), box = q('rzStageBox');
    var maxW = Math.min(300, (box && box.clientWidth) || 300), maxH = 250;
    var r = t.w / t.h, w = maxW, h = w / r;
    if (h > maxH) { h = maxH; w = h * r; }
    return { w: Math.max(40, Math.round(w)), h: Math.max(20, Math.round(h)) };
  }
  function scales(sw, sh) {
    var iw = S.img.naturalWidth, ih = S.img.naturalHeight;
    return { cover: Math.max(sw / iw, sh / ih), contain: Math.min(sw / iw, sh / ih) };
  }
  /* chobi kothay boshbe (stage pixel e) */
  function place(sw, sh) {
    var iw = S.img.naturalWidth, ih = S.img.naturalHeight, c = scales(sw, sh), s = c.cover * S.z, dw = iw * s, dh = ih * s;
    var hx = sw / 2 / s, hy = sh / 2 / s;
    S.cx = dw <= sw ? iw / 2 : Math.max(hx, Math.min(iw - hx, S.cx));
    S.cy = dh <= sh ? ih / 2 : Math.max(hy, Math.min(ih - hy, S.cy));
    return { x: sw / 2 - S.cx * s, y: sh / 2 - S.cy * s, w: dw, h: dh, s: s };
  }
  function paintStage() {
    var cv = q('rzStage'); if (!cv || !S.img || S.mode === 'kb') return;
    var z = stageSize(), dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.style.width = z.w + 'px'; cv.style.height = z.h + 'px';
    cv.width = Math.round(z.w * dpr); cv.height = Math.round(z.h * dpr);
    var g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#fff'; g.fillRect(0, 0, z.w, z.h);
    var p = place(z.w, z.h); g.imageSmoothingQuality = 'high';
    g.drawImage(S.img, p.x, p.y, p.w, p.h);
  }

  /* ---------- Output ---------- */
  function canvasOf(w, h) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high';
    return c;
  }
  /* boro chobi ek dhape choto korle jhapsha hoy, tai ordhek ordhek kore namano */
  function shrunk(img, scale) {
    var src = img, w = img.naturalWidth, h = img.naturalHeight;
    while (scale < .5 && w > 2 && h > 2) {
      var c = canvasOf(Math.round(w / 2), Math.round(h / 2));
      c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
      src = c; w = c.width; h = c.height; scale *= 2;
    }
    return { src: src, k: w / img.naturalWidth };
  }
  function render(w, h) {
    var z = stageSize(), p = place(z.w, z.h), kx = w / z.w, ky = h / z.h;
    var sm = shrunk(S.img, p.s * Math.max(kx, ky));
    var c = canvasOf(w, h);
    c.getContext('2d').drawImage(sm.src, p.x * kx, p.y * ky, p.w * kx, p.h * ky);
    return c;
  }
  function blobOf(c, quality) {
    return new Promise(function (res, rej) { c.toBlob(function (b) { b ? res(b) : rej(new Error('blob')); }, 'image/jpeg', quality); });
  }
  /* maxKB er moddhe sobcheye bhalo quality */
  function fit(c, maxKB, minQ) {
    var max = maxKB * 1024;
    return blobOf(c, .95).then(function (b) {
      if (!maxKB || b.size <= max) return { b: b, ok: true };
      var lo = minQ, hi = .95, best = null, n = 0;
      function step() {
        if (n++ >= 8) {
          if (best) return { b: best, ok: true };
          return blobOf(c, minQ).then(function (x) { return { b: x, ok: x.size <= max }; });
        }
        var m = (lo + hi) / 2;
        return blobOf(c, m).then(function (x) { if (x.size <= max) { best = x; lo = m; } else hi = m; return step(); });
      }
      return step();
    });
  }
  /* JPG header-e 300 DPI likhe dei, jate print thik mape ashe */
  function dpi(blob) {
    return blob.arrayBuffer().then(function (a) {
      var u = new Uint8Array(a);
      if (u[2] === 0xFF && u[3] === 0xE0 && u[6] === 0x4A && u[7] === 0x46) {
        u[13] = 1; u[14] = DPI >> 8; u[15] = DPI & 255; u[16] = DPI >> 8; u[17] = DPI & 255;
      }
      return new Blob([u], { type: 'image/jpeg' });
    });
  }
  function make() {
    var t = target();
    if (S.mode !== 'kb') {
      var c = render(t.w, t.h);
      return fit(c, t.kb, .15).then(function (r) { return dpi(r.b).then(function (b) { return { blob: b, w: t.w, h: t.h, ok: r.ok }; }); });
    }
    var iw = S.img.naturalWidth, ih = S.img.naturalHeight, scale = Math.min(1, 2400 / Math.max(iw, ih));
    function attempt() {
      var w = Math.max(1, Math.round(iw * scale)), h = Math.max(1, Math.round(ih * scale));
      var c = canvasOf(w, h), sm = shrunk(S.img, scale);
      c.getContext('2d').drawImage(sm.src, 0, 0, w, h);
      return fit(c, t.kb, .55).then(function (r) {
        if (!r.ok && Math.max(w, h) > 200) { scale *= .85; return attempt(); }
        return { blob: r.b, w: w, h: h, ok: r.ok };
      });
    }
    return attempt();
  }
  function schedule() {
    clearTimeout(timer);
    var id = ++job; S.out = null;
    if (q('rzGet')) q('rzGet').disabled = true;
    if (q('rzSheet')) q('rzSheet').disabled = true;
    if (!S.img) return;
    q('rzInfo').textContent = 'হিসাব হচ্ছে…';
    timer = setTimeout(function () {
      make().then(function (r) {
        if (id !== job || !q('rzInfo')) return;
        S.out = r;
        var kb = r.blob.size / 1024, t = target();
        q('rzInfo').innerHTML = '<span>' + r.w + '×' + r.h + ' px</span><span>' + (kb < 10 ? kb.toFixed(1) : Math.round(kb)) + ' KB ' + (r.ok ? '✓' : '') + '</span>';
        q('rzInfo').classList.toggle('bad', !r.ok);
        q('rzWarn').textContent = !r.ok ? '⚠️ এই মাপে ' + t.kb + ' KB-এর মধ্যে নামানো গেল না। KB বাড়ান বা মাপ ছোট করুন।'
          : (S.mode !== 'kb' && Math.min(S.img.naturalWidth, S.img.naturalHeight) < Math.min(r.w, r.h) ? '⚠️ আসল ছবিটি ছোট, তাই ফল ঝাপসা হতে পারে।' : '');
        if (S.url) URL.revokeObjectURL(S.url);
        S.url = URL.createObjectURL(r.blob);
        q('rzPrev').src = S.url; q('rzPrev').hidden = false;
        q('rzGet').disabled = false;
        if (q('rzSheet')) q('rzSheet').disabled = false;
      }).catch(function () { if (q('rzInfo')) q('rzInfo').textContent = 'ছবিটি প্রসেস করা যায়নি। অন্য ছবি দিন।'; });
    }, 220);
  }
  function save(blob, name) {
    var a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 5000);
  }
  /* ek page-e onek gulo chobi (print korar jonno) */
  function sheet() {
    if (!S.out) return;
    var paper = q('rzPaper').value === 'a4' ? [2480, 3508] : [1200, 1800];
    var w = S.out.w, h = S.out.h, gap = 22, m = 24;
    var opt = [paper, [paper[1], paper[0]]].map(function (p) {
      var cols = Math.floor((p[0] - 2 * m + gap) / (w + gap)), rows = Math.floor((p[1] - 2 * m + gap) / (h + gap));
      return { W: p[0], H: p[1], c: cols, r: rows, n: cols * rows };
    }).sort(function (a, b) { return b.n - a.n; })[0];
    var pic = render(w, h), c = canvasOf(opt.W, opt.H), g = c.getContext('2d');
    var ox = Math.round((opt.W - (opt.c * w + (opt.c - 1) * gap)) / 2), oy = Math.round((opt.H - (opt.r * h + (opt.r - 1) * gap)) / 2);
    g.strokeStyle = '#9aa5a0'; g.lineWidth = 2;
    for (var y = 0; y < opt.r; y++) for (var x = 0; x < opt.c; x++) {
      var px = ox + x * (w + gap), py = oy + y * (h + gap);
      g.drawImage(pic, px, py); g.strokeRect(px - 1, py - 1, w + 2, h + 2);
    }
    blobOf(c, .94).then(dpi).then(function (b) { save(b, 'print_sheet_' + opt.n + '_photos.jpg'); q('rzWarn').textContent = '✅ ' + bn(opt.n) + 'টি ছবির প্রিন্ট শিট নেমেছে। প্রিন্টের সময় "Actual size / 100%" বেছে নিন।'; });
  }

  /* ---------- UI ---------- */
  function opts() {
    var h = '';
    if (S.mode === 'job' || S.mode === 'sign') h = '<div class="rz-row"><div><label>সর্বোচ্চ KB</label><input id="rzKb" type="number" min="5" value="' + S.kb[S.mode] + '"></div></div><p class="rz-note">সাধারণত Teletalk আবেদনে এই মাপ লাগে। আবেদনের আগে সার্কুলারে মাপটা মিলিয়ে নিন।</p>';
    if (S.mode === 'pass') h = '<div class="rz-row"><div><label>ছবির মাপ</label><select id="rzPass">' + PASS.map(function (p, i) { return '<option value="' + i + '"' + (i === S.pass ? ' selected' : '') + '>' + p[0] + '</option>'; }).join('') + '</select></div></div>';
    if (S.mode === 'custom') h = '<div class="rz-row"><div><label>প্রস্থ</label><input id="rzW" type="number" min="1" step="any" value="' + S.cw + '"></div><div><label>উচ্চতা</label><input id="rzH" type="number" min="1" step="any" value="' + S.ch + '"></div><div><label>একক</label><select id="rzU"><option value="px"' + (S.unit === 'px' ? ' selected' : '') + '>px</option><option value="cm"' + (S.unit === 'cm' ? ' selected' : '') + '>cm</option></select></div></div><div class="rz-row"><div><label>সর্বোচ্চ KB (০ দিলে সীমা নেই)</label><input id="rzKb" type="number" min="0" value="' + S.kb.custom + '"></div></div>';
    if (S.mode === 'kb') h = '<div class="rz-row"><div><label>সর্বোচ্চ কত KB চান?</label><input id="rzKb" type="number" min="5" value="' + S.kb.kb + '"></div></div>';
    q('rzOpts').innerHTML = h;
  }
  function layout() {
    var crop = !!S.img && S.mode !== 'kb';
    q('rzCrop').hidden = !crop;
    q('rzPick').classList.toggle('has', !!S.img);
    q('rzPickT').textContent = S.img ? 'অন্য ছবি বেছে নিন' : (S.mode === 'sign' ? 'স্বাক্ষরের ছবি বেছে নিন' : 'ছবি বেছে নিন');
    q('rzOut').hidden = !S.img;
    q('rzSheetBox').hidden = !(S.img && S.mode === 'pass');
    if (crop) {
      var z = stageSize(), c = scales(z.w, z.h), r = q('rzZoom');
      r.min = Math.min(1, c.contain / c.cover); r.max = 6; r.value = S.z;
      paintStage();
    }
  }
  function recentre() { if (S.img) { S.z = 1; S.cx = S.img.naturalWidth / 2; S.cy = S.img.naturalHeight / 2; } }
  function pick(file) {
    if (!file) return;
    var u = URL.createObjectURL(file), im = new Image();
    im.onload = function () { URL.revokeObjectURL(u); if (!q('rzOpts')) return; S.img = im; S.name = file.name.replace(/\.[^.]+$/, '').replace(/[^\w\-]+/g, '_').slice(0, 40); recentre(); layout(); schedule(); };
    im.onerror = function () { URL.revokeObjectURL(u); alert('এই ফাইলটি খোলা গেল না। JPG বা PNG ছবি দিন।'); };
    im.src = u;
  }
  function gestures(cv) {
    var pts = {}, start = null;
    function list() { return Object.keys(pts).map(function (k) { return pts[k]; }); }
    function dist(a) { return Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); }
    cv.addEventListener('pointerdown', function (e) {
      if (cv.setPointerCapture) try { cv.setPointerCapture(e.pointerId); } catch (x) {}
      pts[e.pointerId] = { x: e.clientX, y: e.clientY };
      var a = list(); if (a.length === 2) start = { d: dist(a), z: S.z };
    });
    cv.addEventListener('pointermove', function (e) {
      var p = pts[e.pointerId]; if (!p || !S.img) return;
      var dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
      var a = list(), z = stageSize(), s = scales(z.w, z.h).cover * S.z;
      if (a.length >= 2 && start && start.d) { var r = q('rzZoom'); S.z = Math.max(+r.min, Math.min(6, start.z * dist(a) / start.d)); r.value = S.z; }
      else { S.cx -= dx / s; S.cy -= dy / s; }
      paintStage(); schedule();
    });
    ['pointerup', 'pointercancel'].forEach(function (ev) { cv.addEventListener(ev, function (e) { delete pts[e.pointerId]; start = null; }); });
  }
  function mount() {
    reset();
    var w = q('rzw');
    w.innerHTML = '<div class="rz-pre">' + Object.keys(PRE).map(function (k) { return '<button type="button" data-m="' + k + '" class="' + (k === S.mode ? 'on' : '') + '"><b>' + PRE[k].n + '</b><small>' + PRE[k].d + '</small></button>'; }).join('') + '</div>' +
      '<div id="rzOpts"></div>' +
      '<label class="rz-pick" id="rzPick"><span id="rzPickT"></span><input type="file" id="rzFile" accept="image/*"></label>' +
      '<div id="rzCrop" hidden><div class="rz-stage" id="rzStageBox"><canvas id="rzStage"></canvas></div><input type="range" id="rzZoom" step="0.01" aria-label="ছবি বড়-ছোট"><p class="rz-note center">ছবি টেনে বসান, নিচের দাগ টেনে বড়-ছোট করুন</p></div>' +
      '<div id="rzOut" hidden><div class="rz-info" id="rzInfo"></div><p class="rz-note" id="rzWarn"></p><img id="rzPrev" class="rz-prev" alt="তৈরি হওয়া ছবি" hidden>' +
      '<button type="button" class="btn pr" id="rzGet" disabled>⬇ JPG ডাউনলোড করুন</button></div>' +
      '<div id="rzSheetBox" hidden><div class="rz-row"><div><label>প্রিন্ট কাগজ</label><select id="rzPaper"><option value="4r">4×6 ইঞ্চি ফটো পেপার</option><option value="a4">A4</option></select></div></div><button type="button" class="btn gh" id="rzSheet" disabled>🖨 প্রিন্ট শিট ডাউনলোড</button></div>' +
      '<p class="rz-note center">🔒 ছবি আপনার ফোনেই থাকে, কোথাও আপলোড হয় না</p>';
    opts(); layout();
    w.querySelector('.rz-pre').onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      S.mode = b.dataset.m;
      [].forEach.call(this.children, function (x) { x.classList.toggle('on', x === b); });
      recentre(); opts(); layout(); q('rzWarn').textContent = ''; schedule();
    };
    q('rzOpts').addEventListener('input', function (e) {
      var t = e.target;
      if (t.id === 'rzKb') S.kb[S.mode] = t.value;
      else if (t.id === 'rzW') S.cw = t.value;
      else if (t.id === 'rzH') S.ch = t.value;
      else if (t.id === 'rzU') { var k = DPI / 2.54, to = t.value; if (to !== S.unit) { S.cw = to === 'cm' ? +(S.cw / k).toFixed(2) : Math.round(S.cw * k); S.ch = to === 'cm' ? +(S.ch / k).toFixed(2) : Math.round(S.ch * k); S.unit = to; opts(); } }
      else if (t.id === 'rzPass') S.pass = +t.value;
      else return;
      layout(); schedule();
    });
    q('rzFile').onchange = function () { pick(this.files[0]); this.value = ''; };
    q('rzZoom').oninput = function () { S.z = +this.value; paintStage(); schedule(); };
    q('rzGet').onclick = function () { if (S.out) save(S.out.blob, (S.mode === 'sign' ? 'signature' : S.name || 'photo') + '_' + S.out.w + 'x' + S.out.h + '.jpg'); };
    q('rzSheet').onclick = sheet;
    gestures(q('rzStage'));
  }

  VW.resize = ['ফটো রিসাইজার', '<div id="rzw" class="rz"></div>', mount];
})();
