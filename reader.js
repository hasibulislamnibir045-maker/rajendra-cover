/* ===== RD :: বই পড়ার রিডার (PDF.js) =====
   - Supabase/সরাসরি PDF লিংক: নিজস্ব রিডার (জুম, ডে/সেপিয়া/নাইট, পেজে যান, শেষ পড়া পেজ মনে রাখে)
   - Google Drive লিংক: Drive-এর প্রিভিউ আমাদের রিডার-বারের ভেতরে
   - অন্য লিংক: নতুন ট্যাবে খোলে */
(function () {
  var JS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var WK = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function bn(n) { return String(n).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[+d]; }); }
  function jget(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h).toString(36); }
  function driveId(u) { var m = String(u).match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{10,})/); return m && m[1]; }
  function kind(u) {
    u = String(u || '');
    if (driveId(u)) return 'drive';
    if (/\.pdf([?#]|$)/i.test(u) || /\/storage\/v1\/object\/public\/resources\//.test(u)) return 'pdf';
    return '';
  }
  var lib = null;
  function loadLib() {
    if (window.pdfjsLib) { pdfjsLib.GlobalWorkerOptions.workerSrc = WK; return Promise.resolve(); }
    if (lib) return lib;
    lib = new Promise(function (ok, no) { var s = document.createElement('script'); s.src = JS; s.onload = function () { pdfjsLib.GlobalWorkerOptions.workerSrc = WK; ok(); }; s.onerror = function () { lib = null; no(new Error('রিডার লোড হয়নি')); }; document.head.appendChild(s); });
    return lib;
  }

  var root = null;
  function close() { if (root) { root.remove(); root = null; document.body.classList.remove('rd-on'); document.removeEventListener('keydown', onKey); } }
  function onKey(e) { if (e.key === 'Escape') close(); }

  function open(item) {
    var u = String(item.u || ''), k = kind(u);
    if (!k) { window.open(u, '_blank', 'noopener'); return false; }
    close();
    var th = jget('rsh_rd_th', 'day'), zoom = 1, key = 'rsh_rd_' + hash(u), doc = null, pages = [], cur = 1, total = 0;
    root = document.createElement('div'); root.className = 'rd'; root.dataset.th = th;
    root.innerHTML = '<div class="rd-bar"><button type="button" data-a="x" aria-label="বন্ধ">✕</button><b>' + esc(item.t) + '</b><span class="rd-pg"></span>' +
      (k === 'pdf' ? '<button type="button" data-a="z-" aria-label="ছোট">−</button><button type="button" data-a="z+" aria-label="বড়">＋</button>' : '') +
      '<button type="button" data-a="th" aria-label="থিম">◐</button><button type="button" data-a="fs" aria-label="ফুলস্ক্রিন">⛶</button>' +
      '<a href="' + esc(u) + '" target="_blank" rel="noopener" aria-label="মূল লিংক">↗</a></div><div class="rd-prog"><i></i></div>' +
      '<div class="rd-body" id="rdb"><p class="rd-msg">বই লোড হচ্ছে…</p></div>' +
      (k === 'pdf' ? '<div class="rd-foot"><button type="button" data-a="pv">‹</button><input id="rdj" type="number" min="1" aria-label="পেজ নম্বর"><span class="rd-tot"></span><button type="button" data-a="nx">›</button></div>' : '');
    document.body.appendChild(root); document.body.classList.add('rd-on'); document.addEventListener('keydown', onKey);
    var body = root.querySelector('#rdb');

    root.onclick = function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return; var a = b.dataset.a;
      if (a === 'x') close();
      else if (a === 'th') { th = th === 'day' ? 'sepia' : th === 'sepia' ? 'night' : 'day'; root.dataset.th = th; jset('rsh_rd_th', th); }
      else if (a === 'fs') { var d = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen().catch(function () {}); }
      else if (a === 'z+' || a === 'z-') { zoom = Math.max(.6, Math.min(3, zoom + (a === 'z+' ? .25 : -.25))); relayout(); }
      else if (a === 'pv') go(cur - 1); else if (a === 'nx') go(cur + 1);
    };

    if (k === 'drive') {
      body.innerHTML = '<iframe class="rd-if" src="https://drive.google.com/file/d/' + driveId(u) + '/preview" allow="autoplay" referrerpolicy="no-referrer"></iframe>';
      return true;
    }

    function setCur(n) {
      cur = Math.max(1, Math.min(total, n));
      root.querySelector('.rd-pg').textContent = bn(cur) + ' / ' + bn(total);
      var j = root.querySelector('#rdj'); if (j && document.activeElement !== j) j.value = cur;
      root.querySelector('.rd-prog i').style.width = (total ? cur / total * 100 : 0) + '%';
      jset(key, cur);
    }
    function go(n) { n = Math.max(1, Math.min(total, n)); var el = pages[n - 1]; if (el) body.scrollTo({ top: el.el.offsetTop - 6, behavior: 'auto' }); setCur(n); }
    function sizeFor(vp) { var w = Math.max(240, body.clientWidth - 16) * zoom; return { w: w, h: w * vp.height / vp.width }; }
    var io = null, base = null;
    function render(p) {
      if (p.busy || p.done) return; p.busy = 1;
      doc.getPage(p.n).then(function (pg) {
        var vp1 = pg.getViewport({ scale: 1 }), s = Math.max(240, body.clientWidth - 16) * zoom / vp1.width, r = Math.min(window.devicePixelRatio || 1, 2);
        var vp = pg.getViewport({ scale: s * r }), c = document.createElement('canvas');
        c.width = Math.floor(vp.width); c.height = Math.floor(vp.height); c.style.width = (vp.width / r) + 'px'; c.style.height = (vp.height / r) + 'px';
        return pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise.then(function () {
          p.el.innerHTML = ''; p.el.style.width = c.style.width; p.el.style.height = c.style.height; p.el.appendChild(c); p.done = 1; p.busy = 0;
        });
      }).catch(function () { p.busy = 0; });
    }
    function relayout() {
      var keep = cur; pages.forEach(function (p) { p.done = 0; p.busy = 0; var sz = sizeFor(base); p.el.style.width = sz.w + 'px'; p.el.style.height = sz.h + 'px'; p.el.innerHTML = ''; });
      go(keep);
      pages.forEach(function (p) { io.unobserve(p.el); io.observe(p.el); });
    }
    loadLib().then(function () { return pdfjsLib.getDocument({ url: u }).promise; }).then(function (d) {
      doc = d; total = d.numPages; return d.getPage(1);
    }).then(function (pg) {
      base = pg.getViewport({ scale: 1 }); body.innerHTML = ''; var sz = sizeFor(base);
      io = new IntersectionObserver(function (en) { en.forEach(function (x) { if (x.isIntersecting) render(x.target._p); }); }, { root: body, rootMargin: '900px 0px' });
      for (var i = 1; i <= total; i++) {
        var el = document.createElement('div'); el.className = 'rd-page'; el.style.width = sz.w + 'px'; el.style.height = sz.h + 'px'; el.innerHTML = '<span>' + bn(i) + '</span>';
        var p = { n: i, el: el }; el._p = p; pages.push(p); body.appendChild(el); io.observe(el);
      }
      root.querySelector('.rd-tot').textContent = '/ ' + bn(total);
      var t = 0; body.addEventListener('scroll', function () {
        if (t) return; t = setTimeout(function () {
          t = 0; var mid = body.scrollTop + body.clientHeight * .35, n = 1;
          for (var i = 0; i < pages.length; i++) { if (pages[i].el.offsetTop <= mid) n = i + 1; else break; }
          if (n !== cur) setCur(n);
        }, 80);
      });
      var j = root.querySelector('#rdj'); j.onchange = function () { go(+j.value || 1); };
      var last = jget(key, 1); setCur(1); if (last > 1) setTimeout(function () { go(last); }, 50);
    }).catch(function (e) {
      body.innerHTML = '<div class="rd-msg">এই বই এখানে খোলা গেল না।<br><small>' + esc(e.message || '') + '</small><br><a class="rd-ext" href="' + esc(u) + '" target="_blank" rel="noopener">মূল লিংকে খুলুন ↗</a></div>';
    });
    return true;
  }
  window.RD = { open: open, close: close, kind: kind, resume: function (u) { return jget('rsh_rd_' + hash(String(u || '')), 1); } };
})();
