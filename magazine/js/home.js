/* RAJENDRA MAGAZINE :: home, explore, category, search, writers, join */
(function () {
  var MG = window.MG, I = MG.icons;

  /* ---------- leaderboard box (also used on /leaderboard) ---------- */
  var METRICS = [['loved', '❤️ Most Loved'], ['read', '👁 Most Read'], ['appreciated', '🌟 Most Appreciated']];
  var UNIT = { loved: 'loves', read: 'reads', appreciated: 'points' };
  MG.lbBox = function (rows, opt) {
    opt = opt || {};
    if (!rows || !rows.length) return '<div class="mg-lb"><h2>🏆 Weekly Leaderboard</h2>' + MG.empty('এই সপ্তাহের লিডারবোর্ড এখনো প্রকাশিত হয়নি।') + '</div>';
    var wk = rows[0], tab = opt.tab || 'loved';
    var h = '<div class="mg-lb"><h2>🏆 Weekly Leaderboard</h2><p class="mg-help" style="margin:-6px 0 10px">' + MG.date(wk.week_start) + ' – ' + MG.date(wk.week_end) + '</p><div class="mg-tabs" role="tablist">' +
      METRICS.map(function (m) { return '<button type="button" role="tab" data-t="' + m[0] + '" class="' + (m[0] === tab ? 'on' : '') + '">' + m[1] + '</button>'; }).join('') + '</div><div data-rows></div>' +
      (opt.more === false ? '' : '<div style="text-align:center;margin-top:10px"><a class="mg-all" href="/magazine/leaderboard" data-link>পুরো লিডারবোর্ড দেখুন →</a></div>') + '</div>';
    return h;
  };
  MG.lbBind = function (root, rows, tab) {
    var box = root.querySelector('[data-rows]'); if (!box) return;
    function show(t) {
      var list = rows.filter(function (r) { return r.metric === t; });
      box.innerHTML = list.length ? list.map(function (r) {
        return '<a class="mg-lbr" href="/magazine/writer/' + encodeURIComponent(r.author_slug) + '" data-link><span class="rk r' + r.rank + '">' + r.rank + '</span>' + MG.avatar({ display_name: r.author_name, photo_path: r.photo_path }, 34) +
          '<span class="nm">' + MG.esc(r.author_name) + '<small>' + MG.esc(r.writing_title || r.department || '') + '</small></span><span class="sc">' + (t === 'loved' ? I.heart : '') + MG.num(r.score) + '</span></a>';
      }).join('') : '<p class="mg-help" style="padding:10px">এই তালিকায় কেউ নেই।</p>';
      MG.$$('[data-t]', root).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-t') === t); b.setAttribute('aria-selected', b.getAttribute('data-t') === t); });
    }
    MG.$$('[data-t]', root).forEach(function (b) { b.onclick = function () { show(b.getAttribute('data-t')); }; });
    show(tab || 'loved');
  };

  /* ---------- hero ---------- */
  function hero(banners) {
    var tag = (MG.setting('site', {}) || {}).tagline || 'Every Voice Has a Story.';
    var slides = ['<div class="mg-slide"><div><div class="rw">Govt. Rajendra College · Faridpur</div><h1>RAJENDRA<em>MAGAZINE</em></h1><p class="tag">' + MG.esc(tag) + '</p><p class="sub">কবিতা, গল্প, প্রবন্ধ আর ক্যাম্পাসের নানা রঙের গল্প — সবই তোমাদের কলমে।</p><a class="mg-btn primary" href="/magazine/write" data-link>✍️ লিখুন</a> <a class="mg-btn ghost" style="border-color:rgba(255,255,255,.55);color:#fff" href="/magazine/explore" data-link>পড়ুন</a></div></div>'];
    banners.forEach(function (b) {
      var s = '<div class="mg-slide' + (b.image_path ? ' img' : '') + '"' + (b.image_path ? ' style="background-image:url(\'' + MG.esc(MG.publicUrl('magazine-banners', b.image_path)) + '\')"' : '') + '><div>' +
        (b.title ? '<h1 style="font-size:clamp(26px,5vw,44px)">' + MG.esc(b.title) + '</h1>' : '') + (b.subtitle ? '<p class="sub">' + MG.esc(b.subtitle) + '</p>' : '') +
        (b.link && /^(\/|https?:)/.test(b.link) ? '<a class="mg-btn primary" href="' + MG.esc(b.link) + '"' + (b.link.indexOf('/magazine/') === 0 ? ' data-link' : '') + '>' + MG.esc(b.cta || 'আরও জানুন') + '</a>' : '') + '</div></div>';
      slides.push(s);
    });
    var multi = slides.length > 1;
    return '<section class="mg-hero" aria-roledescription="carousel" aria-label="Highlights"><div class="mg-hero-track" data-track>' + slides.join('') + '</div>' +
      (multi ? '<button type="button" class="mg-hero-arr l" data-prev aria-label="Previous">‹</button><button type="button" class="mg-hero-arr r" data-next aria-label="Next">›</button><div class="mg-hero-nav">' + slides.map(function (_, i) { return '<button type="button" data-i="' + i + '" aria-label="Slide ' + (i + 1) + '"' + (i ? '' : ' class="on"') + '></button>'; }).join('') + '</div>' : '') + '</section>';
  }
  function heroBind(root) {
    var track = root.querySelector('[data-track]'); if (!track) return;
    var n = track.children.length, i = 0, tm;
    function go(k) { i = (k + n) % n; track.style.transform = 'translateX(-' + i * 100 + '%)'; MG.$$('.mg-hero-nav button', root).forEach(function (b, j) { b.classList.toggle('on', j === i); }); }
    if (n < 2) return;
    function play() { clearInterval(tm); tm = setInterval(function () { if (!document.hidden) go(i + 1); }, 6500); }
    root.querySelector('[data-prev]').onclick = function () { go(i - 1); play(); };
    root.querySelector('[data-next]').onclick = function () { go(i + 1); play(); };
    MG.$$('.mg-hero-nav button', root).forEach(function (b) { b.onclick = function () { go(+b.getAttribute('data-i')); play(); }; });
    var sx = null; track.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    track.addEventListener('touchend', function (e) { if (sx == null) return; var d = e.changedTouches[0].clientX - sx; if (Math.abs(d) > 45) { go(i + (d < 0 ? 1 : -1)); play(); } sx = null; });
    play(); MG.onLeave(function () { clearInterval(tm); });
  }

  function secHead(title, link, linkText) { return '<div class="mg-sec-h"><h2>' + title + '</h2>' + (link ? '<a class="mg-all" href="' + link + '" data-link>' + (linkText || 'সব দেখুন') + ' →</a>' : '') + '</div>'; }

  /* ---------- home ---------- */
  MG.route('', function (ctx) {
    MG.meta({});
    var site = MG.setting('site', {}) || {};
    var layout = (MG.setting('home_layout', []) || []).filter(function (s) { return s.visible !== false; }).sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    var banners = (MG.setting('home_banners', []) || []).filter(function (b) { return b && b.active !== false; });
    var size = site.latest_page_size || 12;
    var P = {
      featured: MG.stories({ featured: true, limit: site.featured_limit || 4 }).then(function (r) { return r.rows; }).catch(function () { return []; }),
      trending: MG.rpc('mg_trending', { p_days: site.trending_days || 7, p_limit: 6 }).catch(function () { return []; }),
      lb: MG.rpc('mg_leaderboard').catch(function () { return []; }),
      writers: MG.rpc('mg_writers_to_discover', { p_limit: site.writers_limit || 6 }).catch(function () { return []; }),
      award: MG.sb.from('magazine_awards').select('id,year,title,status,ceremony_at,voting_deadline').neq('status', 'upcoming').order('year', { ascending: false }).limit(1).then(function (r) { return (r.data || [])[0] || null; }).catch(function () { return null; })
    };
    return Promise.all([P.featured, P.trending, P.lb, P.writers, P.award]).then(function (d) {
      if (!ctx.alive()) return;
      var featured = d[0], trending = d[1], lb = d[2], writers = d[3], award = d[4], html = '';
      var S = {
        hero: function () { return hero(banners); },
        categories: function () { return MG.catStrip(); },
        featured: function () {
          if (!featured.length) return '';
          return '<section class="mg-wrap mg-sec">' + secHead('⭐ Featured Stories', '/magazine/explore') + '<div class="mg-grid f">' + featured.map(MG.cardFeat).join('') + '</div></section>';
        },
        trending: function () {
          if (!trending.length) return '';
          return '<section class="mg-wrap mg-sec">' + secHead('🔥 Trending This Week') + '<div class="mg-grid f t">' + trending.map(function (w) { w.author_photo = null; return MG.cardTrend(w); }).join('') + '</div></section>';
        },
        latest: function () { return '<section class="mg-wrap mg-sec">' + secHead('📰 Latest Stories', '/magazine/explore') + '<div id="latest"></div></section>'; },
        leaderboard: function () { return '<section class="mg-wrap mg-sec" id="lbsec">' + MG.lbBox(lb) + '</section>'; },
        writers: function () {
          if (!writers.length) return '';
          return '<section class="mg-wrap mg-sec">' + secHead('✍️ Writers to Discover', '/magazine/writers') + '<div class="mg-wr">' + writers.map(function (a) {
            return '<a href="/magazine/writer/' + encodeURIComponent(a.slug) + '" data-link>' + MG.avatar(a, 56) + '<b>' + MG.esc(a.display_name) + '</b><small>' + MG.esc(a.department || '') + ' · ' + a.writings_count + ' লেখা</small></a>';
          }).join('') + '</div></section>';
        },
        awards: function () {
          if (!award) return '';
          return '<section class="mg-wrap mg-sec"><div class="mg-awb"><div class="mg-trophy" aria-hidden="true">🏆</div><div><h3>' + MG.esc(award.title) + '</h3><p>Celebrating the voices that moved us.</p><a class="mg-btn primary sm" href="/magazine/awards" data-link>বিস্তারিত দেখুন</a></div></div></section>';
        }
      };
      // Home: leaderboard + latest sit side by side on desktop, per spec the order stays as configured
      layout.forEach(function (s) { if (S[s.key]) html += S[s.key](); });
      var root = MG.view(html);
      heroBind(root);
      var lbs = root.querySelector('#lbsec'); if (lbs) MG.lbBind(lbs, lb, 'loved');
      var l = root.querySelector('#latest');
      if (l) MG.pagedList(l, function (off, n) { return MG.stories({ offset: off, limit: n }); }, size, MG.cardRow, 'এখনো কোনো লেখা প্রকাশিত হয়নি। প্রথম লেখাটি আপনারই হোক!');
    });
  });

  /* ---------- explore / category ---------- */
  function explore(ctx, slug) {
    var cat = slug ? MG.cat(slug) : null;
    if (slug && !cat) return MG.page404();
    MG.meta({ title: cat ? cat.name_bn || cat.name_en : 'সব লেখা', desc: cat ? (cat.name_en + ' stories — Rajendra Magazine') : null });
    var q = ctx.query, order = q.get('sort') || 'new', lang = q.get('lang') || '';
    var root = MG.view('<div class="mg-wrap">' + secHead((cat ? MG.esc(cat.icon || '') + ' ' + MG.esc(cat.name_bn || cat.name_en) : '📚 সব লেখা')) + MG.catStrip(cat && cat.slug).replace('class="mg-cats"', 'class="mg-cats" style="margin:0 0 14px;padding:0"') +
      '<div class="mg-tools"><select class="mg-in" id="f-sort" aria-label="Sort"><option value="new">নতুন আগে</option><option value="loved">সবচেয়ে প্রিয়</option><option value="read">সবচেয়ে বেশি পঠিত</option></select><select class="mg-in" id="f-lang" aria-label="Language"><option value="">সব ভাষা</option><option value="bn">বাংলা</option><option value="en">English</option></select></div><div id="list"></div></div>');
    MG.$('#f-sort').value = order; MG.$('#f-lang').value = lang;
    function reload() {
      var o = MG.$('#f-sort').value, lg = MG.$('#f-lang').value;
      var sp = new URLSearchParams(); if (o !== 'new') sp.set('sort', o); if (lg) sp.set('lang', lg);
      history.replaceState({}, '', location.pathname + (sp.toString() ? '?' + sp : ''));
      MG.pagedList(MG.$('#list'), function (off, n) { return MG.stories({ cat: cat && cat.id, order: o, lang: lg, offset: off, limit: n }); }, 12, MG.cardRow, 'এই তালিকায় এখনো কোনো লেখা নেই।');
    }
    MG.$('#f-sort').onchange = reload; MG.$('#f-lang').onchange = reload;
    reload();
  }
  MG.route('explore', function (ctx) { return explore(ctx, null); });
  MG.route('c/:slug', function (ctx) { return explore(ctx, ctx.params.slug); });

  /* ---------- search ---------- */
  MG.route('search', function (ctx) {
    var q = (ctx.query.get('q') || '').trim();
    MG.meta({ title: q ? 'Search: ' + q : 'Search' });
    MG.view('<div class="mg-wrap">' + secHead('🔎 অনুসন্ধান') + '<form class="mg-tools" id="sf"><input class="mg-in" style="flex:1" name="q" value="' + MG.esc(q) + '" placeholder="লেখা, লেখক বা বিষয়…" minlength="2" required><button class="mg-btn primary">খুঁজুন</button></form><div id="list"></div></div>');
    MG.$('#sf').onsubmit = function (e) { e.preventDefault(); var v = this.q.value.trim(); if (v.length < 2) return MG.toast('কমপক্ষে ২ অক্ষর লিখুন', true); MG.go('/magazine/search?q=' + encodeURIComponent(v)); };
    var qi = MG.$('#q'); if (qi) qi.value = q;
    if (q.length < 2) { MG.$('#list').innerHTML = MG.empty('কমপক্ষে ২ অক্ষর লিখে খুঁজুন।'); return; }
    MG.pagedList(MG.$('#list'), function (off, n) { return MG.rpc('mg_search', { p_q: q, p_limit: n, p_offset: off }); }, 12, MG.cardRow, '"' + q + '" এর জন্য কিছু পাওয়া যায়নি।');
  });

  /* ---------- writers directory ---------- */
  MG.route('writers', function (ctx) {
    MG.meta({ title: 'Writers', desc: 'Rajendra Magazine-এর লেখকরা' });
    return MG.sb.from('magazine_authors').select('id,slug,display_name,department,photo_path,writings_count,total_loves').gt('writings_count', 0).eq('is_blocked', false).order('total_loves', { ascending: false }).limit(60).then(MG.ok).then(function (rows) {
      if (!ctx.alive()) return;
      MG.view('<div class="mg-wrap">' + secHead('✍️ আমাদের লেখকরা') + (rows && rows.length ? '<div class="mg-wr" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">' + rows.map(function (a) {
        return '<a href="/magazine/writer/' + encodeURIComponent(a.slug) + '" data-link>' + MG.avatar(a, 60) + '<b>' + MG.esc(a.display_name) + '</b><small>' + MG.esc(a.department || '') + '</small><small>' + a.writings_count + ' লেখা · ❤ ' + MG.num(a.total_loves) + '</small></a>';
      }).join('') + '</div>' : MG.empty('এখনো কোনো লেখক নেই।')) + '</div>');
    });
  });

  /* ---------- join (guest reader / member) ---------- */
  MG.route('join', function (ctx) {
    MG.meta({ title: 'Join' });
    function draw() {
      if (MG.uid()) {
        return MG.ensureAuthor().then(function () { MG.go('/magazine/me', true); }).catch(MG.fail);
      }
      var root = MG.view('<div class="mg-wrap mg-narrow"><div class="mg-card" style="text-align:center"><h1 style="font-family:var(--f-disp);color:var(--teal);margin:0 0 6px">Rajendra Magazine-এ যোগ দিন</h1><p>একটি অ্যাকাউন্টেই Student Hub, Campus Hut আর Magazine — সব। লগইন করলে আপনি <b>লাভ</b> দিতে, <b>লিখতে</b> এবং <b>সম্মাননা</b> পেতে পারবেন। পড়া, মন্তব্য ও প্রশংসা পাঠানোর জন্য লগইন লাগে না।</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:14px"><button type="button" class="mg-btn primary" id="j-go">লগইন / রেজিস্টার</button><a class="mg-btn ghost" href="/magazine/explore" data-link>শুধু পড়ব</a></div></div></div>');
      root.querySelector('#j-go').onclick = function () { MG.login(); };
    }
    MG.authHook = draw; draw();
  });
})();
