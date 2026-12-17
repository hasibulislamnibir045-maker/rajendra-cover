/* RAJENDRA MAGAZINE :: shared card renderers + story queries */
(function () {
  var MG = window.MG;
  var I = MG.icons = {
    heart: '<svg viewBox="0 0 24 24"><path d="M12 21s-8-5.2-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 5.8-8 11-8 11z"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
    share: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
    arrow: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    flag: '<svg viewBox="0 0 24 24"><path d="M5 21V4M5 4h11l-2 4 2 4H5"/></svg>',
    grid: '<svg viewBox="0 0 24 24"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/></svg>'
  };

  var FIELDS = 'id,slug,title,excerpt,cover_path,category_id,language,reading_minutes,published_at,views_count,loves_count,comments_count,is_featured,author:magazine_authors!inner(id,slug,display_name,photo_path,is_blocked)';
  MG.FIELDS = FIELDS;

  /* normalise rows coming from table select or from RPCs (author_name etc.) */
  MG.norm = function (w) {
    if (w.author) return w;
    w.author = { id: w.author_id, slug: w.author_slug, display_name: w.author_name, photo_path: w.author_photo };
    return w;
  };

  MG.stories = function (o) {
    o = o || {};
    var q = MG.sb.from('magazine_writings').select(FIELDS, o.count ? { count: 'exact' } : undefined).eq('status', 'published').eq('author.is_blocked', false);
    if (o.cat) q = q.eq('category_id', o.cat);
    if (o.author) q = q.eq('author_id', o.author);
    if (o.featured) q = q.eq('is_featured', true);
    if (o.lang) q = q.eq('language', o.lang);
    if (o.exclude) q = q.neq('id', o.exclude);
    if (o.order === 'loved') q = q.order('loves_count', { ascending: false }).order('published_at', { ascending: false });
    else if (o.order === 'read') q = q.order('views_count', { ascending: false }).order('published_at', { ascending: false });
    else if (o.featured) q = q.order('featured_order', { ascending: true, nullsFirst: false }).order('featured_at', { ascending: false });
    else q = q.order('published_at', { ascending: false });
    var from = o.offset || 0; q = q.range(from, from + (o.limit || 12) - 1);
    return q.then(function (r) { if (r.error) throw r.error; return { rows: r.data || [], count: r.count }; });
  };

  function chip(w) { var c = MG.cat(w.category_id); return c ? '<span class="mg-chip">' + MG.esc(c.name_bn || c.name_en) + '</span>' : ''; }
  function cover(w, cls) {
    cls = cls || 'mg-cover';
    if (w.cover_path) return '<div class="' + cls + '"><img src="' + MG.esc(MG.coverUrl(w.cover_path)) + '" alt="" loading="lazy" decoding="async">' + (cls === 'mg-cover' ? chip(w) : '') + '</div>';
    var t = Array.from(String(w.title || '?'))[0];
    return '<div class="' + cls + ' ph" style="--h:' + MG.hue(w.slug || w.title) + '">' + MG.esc(t) + (cls === 'mg-cover' ? chip(w) : '') + '</div>';
  }
  function thumb(w) {
    if (w.cover_path) return '<div class="th"><img src="' + MG.esc(MG.coverUrl(w.cover_path)) + '" alt="" loading="lazy" decoding="async"></div>';
    return '<div class="th ph" style="--h:' + MG.hue(w.slug || w.title) + '">' + MG.esc(Array.from(String(w.title || '?'))[0]) + '</div>';
  }
  function stats(w) {
    return '<span class="lv">' + I.heart + MG.num(w.loves_count) + '</span><span>' + I.eye + MG.num(w.views_count) + '</span><span>' + I.chat + MG.num(w.comments_count) + '</span>';
  }
  function href(w) { return '/magazine/story/' + encodeURIComponent(w.slug); }

  MG.cardFeat = function (w) {
    MG.norm(w);
    return '<a class="mg-feat" href="' + href(w) + '" data-link>' + cover(w) +
      '<div class="mg-feat-b"><h3>' + MG.esc(w.title) + '</h3>' +
      '<div class="mg-by">' + MG.avatar(w.author, 22) + '<b>' + MG.esc(w.author.display_name) + '</b><span>· ' + MG.date(w.published_at) + '</span></div>' +
      (w.excerpt ? '<p class="mg-ex">' + MG.esc(w.excerpt) + '</p>' : '') +
      '<div class="mg-stats">' + stats(w) + '<span class="mg-go" aria-hidden="true">' + I.arrow.replace('<svg', '<svg style="width:15px;height:15px"') + '</span></div></div></a>';
  };
  MG.cardTrend = function (w) {
    MG.norm(w);
    return '<a class="mg-trend" href="' + href(w) + '" data-link>' + thumb(w) + '<div style="min-width:0"><b>' + MG.esc(w.title) + '</b><small>' + MG.esc(w.author.display_name) + '</small><small><span class="lv" style="display:inline-flex;gap:3px;align-items:center">' + I.heart.replace('<svg', '<svg style="width:13px;height:13px;fill:#d8344a;stroke:#d8344a"') + MG.num(w.loves_count) + '</span><span style="display:inline-flex;gap:3px;align-items:center">' + I.eye.replace('<svg', '<svg style="width:13px;height:13px"') + MG.num(w.views_count) + '</span></small></div></a>';
  };
  MG.cardRow = function (w) {
    MG.norm(w);
    var c = MG.cat(w.category_id);
    return '<a class="mg-row" href="' + href(w) + '" data-link>' + thumb(w) + '<div class="tx"><h3>' + MG.esc(w.title) + '</h3><div class="mg-by">' + MG.avatar(w.author, 20) + '<b>' + MG.esc(w.author.display_name) + '</b>' + (c ? '<span>· ' + MG.esc(c.name_bn || c.name_en) + '</span>' : '') + '<span>· ' + MG.ago(w.published_at) + '</span></div></div><div class="mg-stats">' + stats(w) + '</div></a>';
  };

  /* "Load more" list used by Latest / category / author pages */
  MG.pagedList = function (box, fetchPage, size, renderer, emptyMsg) {
    var offset = 0, done = false;
    box.innerHTML = '<div class="mg-rowlist" data-l></div><div class="mg-more" data-m></div>';
    var list = box.querySelector('[data-l]'), more = box.querySelector('[data-m]');
    function load() {
      var btn = more.querySelector('button'); if (btn) { btn.disabled = true; btn.textContent = 'লোড হচ্ছে…'; }
      return fetchPage(offset, size).then(function (r) {
        var rows = r.rows || r;
        list.insertAdjacentHTML('beforeend', rows.map(renderer || MG.cardRow).join(''));
        offset += rows.length; done = rows.length < size;
        if (!offset) { box.innerHTML = MG.empty(emptyMsg || 'এখনো কোনো লেখা প্রকাশিত হয়নি।'); return; }
        more.innerHTML = done ? '' : '<button type="button" class="mg-btn ghost">আরও দেখুন</button>';
        var b = more.querySelector('button'); if (b) b.onclick = load;
      }).catch(function (e) { more.innerHTML = '<button type="button" class="mg-btn ghost">আবার চেষ্টা করুন</button>'; more.querySelector('button').onclick = load; MG.fail(e); });
    }
    return load();
  };

  MG.catStrip = function (active) {
    if (!MG.cats.length) return '';
    return '<div class="mg-cats"><nav class="mg-cats-in" aria-label="Categories">' + MG.cats.map(function (c) {
      return '<a class="mg-cat' + (active === c.slug ? ' on' : '') + '" href="/magazine/c/' + encodeURIComponent(c.slug) + '" data-link><span style="font-size:24px;line-height:1" aria-hidden="true">' + MG.esc(c.icon || '✍️') + '</span>' + MG.esc(c.name_bn || c.name_en) + '</a>';
    }).join('') + '</nav></div>';
  };

  MG.badge = function (b) { return '<span class="mg-badge" style="--c:' + MG.esc(b.color || '#0F3D3E') + '" title="' + MG.esc(b.description || '') + '">' + MG.esc(b.icon || '🏅') + ' ' + MG.esc(b.name_bn || b.name_en) + (b.period_key ? ' <small style="opacity:.8">' + MG.esc(b.period_key) + '</small>' : '') + '</span>'; };
})();
