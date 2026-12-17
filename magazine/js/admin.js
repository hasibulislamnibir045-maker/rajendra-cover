/* RAJENDRA MAGAZINE :: admin panel shell + content sections
   (analytics / awards / jury sections live in admin2.js). Every write goes through
   RLS-protected admin policies or SECURITY DEFINER RPCs that re-check is_admin(). */
(function () {
  var MG = window.MG;
  var A = MG.admin = { sections: [], S: {} };
  var LIST = [
    ['overview', '📊 Overview'], ['writings', '📝 Writing Management'], ['authors', '👥 Author Management'], ['categories', '🗂 Categories'], ['featured', '⭐ Featured Stories'],
    ['layout', '🧱 Homepage Layout'], ['comments', '💬 Comments'], ['compliments', '💝 Compliments'], ['views', '👁 Views Analytics'], ['loves', '❤️ Love Analytics'],
    ['bots', '🤖 Bot Detection'], ['leaderboard', '🏆 Leaderboard'], ['badges', '🏅 Badges'], ['certs', '📜 Certificate Studio'], ['jury', '⚖️ Jury Management'],
    ['nominations', '🎯 Nominations'], ['awards', '🥇 Annual Awards'], ['hof', '🏛 Hall of Fame'], ['reports', '🚩 Reports & Export'], ['settings', '⚙️ Settings']
  ];
  A.LIST = LIST;

  /* helpers shared with admin2.js */
  A.table = function (cols, rows, empty) {
    if (!rows || !rows.length) return MG.empty(empty || 'কিছু নেই।');
    return '<div class="mg-tw"><table class="mg-t"><thead><tr>' + cols.map(function (c) { return '<th>' + c[0] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r, i) { return '<tr>' + cols.map(function (c) { return '<td' + (c[2] ? ' class="' + c[2] + '"' : '') + '>' + c[1](r, i) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  };
  A.kpis = function (items) { return '<div class="mg-kpi six">' + items.map(function (k) { return '<div><b>' + MG.esc(k[1]) + '</b><span>' + MG.esc(k[0]) + '</span></div>'; }).join('') + '</div>'; };
  A.bars = function (rows, key, cls) {
    var mx = Math.max.apply(null, rows.map(function (r) { return +r[key] || 0; }).concat([1]));
    return '<div class="mg-bar" role="img" aria-label="chart">' + rows.map(function (r) { return '<i class="' + (cls || '') + '" style="height:' + Math.max(2, Math.round((+r[key] || 0) / mx * 100)) + '%" title="' + r.day + ': ' + r[key] + '"></i>'; }).join('') + '</div>';
  };
  A.act = function (pane, attr, fn) { MG.$$('[' + attr + ']', pane).forEach(function (b) { b.onclick = function () { fn(b.getAttribute(attr), b); }; }); };
  A.run = function (p, msg) { return p.then(function (r) { MG.toast(msg || 'সম্পন্ন'); MG.cache.clear(); MG.render(); return r; }).catch(MG.fail); };
  A.setSetting = function (key, value) { return MG.sb.from('magazine_settings').upsert({ key: key, value: value, updated_by: MG.uid(), updated_at: new Date().toISOString() }).then(MG.ok).then(function () { MG.cache.clear(); }); };
  A.csv = function (name, rows) {
    if (!rows.length) return MG.toast('এক্সপোর্ট করার মতো ডেটা নেই', true);
    var keys = Object.keys(rows[0]);
    function c(v) { v = v == null ? '' : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }
    var out = '\ufeff' + keys.join(',') + '\n' + rows.map(function (r) { return keys.map(function (k) { return c(r[k]); }).join(','); }).join('\n');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([out], { type: 'text/csv;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  };
  A.authors = function (q) {
    var s = MG.sb.from('magazine_authors').select('id,slug,display_name,department,session,kind,is_blocked,writings_count,total_views,total_loves,total_comments,total_compliments,user_id').order('display_name').limit(300);
    if (q) s = s.ilike('display_name', '%' + q.replace(/[%_\\]/g, '') + '%');
    return s.then(MG.ok);
  };

  MG.route('admin', function (ctx) {
    MG.meta({ title: 'Admin' });
    if (!MG.uid()) { MG.view('<div class="mg-wrap mg-narrow">' + MG.empty('অ্যাডমিন প্যানেলে ঢুকতে লগইন করুন।', '<button class="mg-btn primary" id="lg">লগইন</button>') + '</div>'); MG.$('#lg').onclick = MG.login; MG.authHook = function () { MG.render(); }; return; }
    if (!MG.isAdmin()) { MG.view('<div class="mg-wrap mg-narrow">' + MG.empty('এই পাতা শুধু অ্যাডমিনদের জন্য।') + '</div>'); return; }
    var s = ctx.query.get('s') || 'overview', fn = A.S[s];
    if (!fn) s = 'overview', fn = A.S.overview;
    var root = MG.view('<div class="mg-wrap"><div class="mg-adm"><aside><select class="mg-in mg-side-sel" id="sel" aria-label="Section">' + LIST.map(function (l) { return '<option value="' + l[0] + '"' + (l[0] === s ? ' selected' : '') + '>' + l[1] + '</option>'; }).join('') + '</select><nav class="mg-side mg-side-list" aria-label="Admin">' + LIST.map(function (l) { return '<a href="/magazine/admin?s=' + l[0] + '" data-link class="' + (l[0] === s ? 'on' : '') + '">' + l[1] + '</a>'; }).join('') + '</nav></aside><section id="pane" aria-live="polite"><div class="mg-load"><i class="mg-spin"></i></div></section></div></div>');
    root.querySelector('#sel').onchange = function () { MG.go('/magazine/admin?s=' + this.value); };
    var pane = root.querySelector('#pane');
    return Promise.resolve(fn(pane, ctx)).catch(function (e) { console.error(e); pane.innerHTML = '<div class="mg-err">' + MG.esc(MG.err(e)) + '</div>'; });
  });

  function head(t, extra) { return '<div class="mg-sec-h"><h2>' + t + '</h2>' + (extra || '') + '</div>'; }
  A.head = head;

  /* ---------- 1. overview ---------- */
  A.S.overview = function (pane) {
    return Promise.all([MG.rpc('mg_admin_overview'), MG.rpc('mg_admin_timeseries', { p_days: 30 }), MG.rpc('mg_admin_top_writings', { p_days: 30, p_by: 'views', p_limit: 5 })]).then(function (d) {
      var o = d[0], w = o.writings || {};
      pane.innerHTML = head('📊 Overview') + A.kpis([['প্রকাশিত', w.published || 0], ['রিভিউ অপেক্ষায়', (w.submitted || 0) + (w.under_review || 0)], ['লেখক', o.authors], ['ভিউ (৭ দিন)', MG.num(o.views_7d)], ['মোট ভিউ', MG.num(o.views_total)], ['মোট লাভ', MG.num(o.loves_total)]]) +
        A.kpis([['অপেক্ষায় মন্তব্য', o.comments_pending], ['অপেক্ষায় প্রশংসা', o.compliments_pending], ['খোলা রিপোর্ট', o.reports_open], ['সন্দেহজনক ভিউ (৭দিন)', o.flagged_7d], ['জুরি সদস্য', o.jury_members], ['লিডারবোর্ড ড্রাফট', o.weekly_draft]]) +
        '<div class="mg-card"><b>গত ৩০ দিনের ভিউ</b>' + A.bars(d[1], 'views') + '</div><div class="mg-sec"><b>সেরা ৫ (ভিউ, ৩০ দিন)</b>' + A.table([['লেখা', function (r) { return '<a href="/magazine/story/' + MG.esc(r.slug) + '" data-link>' + MG.esc(r.title) + '</a>'; }, 'w'], ['লেখক', function (r) { return MG.esc(r.author_name); }], ['ভিউ', function (r) { return r.n; }]], d[2], 'এখনো ডেটা নেই') + '</div>';
    });
  };

  /* ---------- 2. writings ---------- */
  A.S.writings = function (pane, ctx) {
    var st = ctx.query.get('st') || 'submitted', qq = (ctx.query.get('q') || '').trim();
    var s = MG.sb.from('magazine_writings').select('id,slug,title,status,is_featured,created_at,submitted_at,published_at,views_count,loves_count,category_id,author:magazine_authors(display_name)').order('updated_at', { ascending: false }).limit(200);
    if (st !== 'all') s = s.eq('status', st);
    if (qq) s = s.ilike('title', '%' + qq.replace(/[%_\\]/g, '') + '%');
    return s.then(MG.ok).then(function (rows) {
      var ST = ['submitted', 'under_review', 'approved', 'published', 'rejected', 'draft', 'archived'];
      pane.innerHTML = head('📝 Writing Management') + '<form class="mg-tools" id="wf"><select class="mg-in" name="st"><option value="all">সব</option>' + ST.map(function (x) { return '<option value="' + x + '"' + (x === st ? ' selected' : '') + '>' + MG.statusLabel(x) + '</option>'; }).join('') + '</select><input class="mg-in" name="q" value="' + MG.esc(qq) + '" placeholder="শিরোনাম…"><button class="mg-btn dark sm">ফিল্টার</button></form>' +
        A.table([['শিরোনাম', function (r) { return '<a href="/magazine/story/' + MG.esc(r.slug) + '" data-link><b>' + MG.esc(r.title) + '</b></a>' + (r.is_featured ? ' ⭐' : ''); }, 'w'], ['লেখক', function (r) { return MG.esc(r.author && r.author.display_name); }], ['অবস্থা', function (r) { return '<span class="mg-st ' + r.status + '">' + MG.statusLabel(r.status) + '</span>'; }], ['👁/❤', function (r) { return r.views_count + '/' + r.loves_count; }],
          ['অ্যাকশন', function (r) {
            var b = [], s = r.status;
            if (s === 'submitted') b.push(['under_review', 'রিভিউ শুরু', 'ghost']);
            if (s === 'submitted' || s === 'under_review') b.push(['approved', 'অনুমোদন', 'dark']);
            if (s === 'approved' || s === 'archived') b.push(['published', 'প্রকাশ', 'primary']);
            if (s === 'submitted' || s === 'under_review' || s === 'approved') b.push(['rejected', 'ফেরত', 'ghost']);
            if (s === 'published' || s === 'approved' || s === 'rejected') b.push(['archived', 'আর্কাইভ', 'ghost']);
            return '<div class="ac">' + b.map(function (x) { return '<button class="mg-btn ' + x[2] + ' xs" data-st="' + r.id + '|' + x[0] + '">' + x[1] + '</button>'; }).join('') + (s === 'published' ? '<button class="mg-btn ghost xs" data-ft="' + r.id + '|' + (r.is_featured ? 0 : 1) + '">' + (r.is_featured ? 'Unfeature' : 'Feature') + '</button>' : '') + '<a class="mg-btn ghost xs" href="/magazine/write/' + r.id + '" data-link>সম্পাদনা</a><button class="mg-btn ghost xs" data-rm="' + r.id + '">মুছুন</button></div>';
          }]], rows, 'এই ফিল্টারে কোনো লেখা নেই।');
      pane.querySelector('#wf').onsubmit = function (e) { e.preventDefault(); MG.go('/magazine/admin?s=writings&st=' + this.st.value + '&q=' + encodeURIComponent(this.q.value)); };
      A.act(pane, 'data-st', function (v) {
        var p = v.split('|');
        (p[1] === 'rejected' ? MG.ask('ফেরত দেওয়ার কারণ', [{ name: 'r', label: 'কারণ (লেখক দেখতে পাবেন)', type: 'textarea', required: true, max: 500 }], 'ফেরত দিন').then(function (x) { return x && x.r; }) : Promise.resolve('')).then(function (reason) {
          if (reason === null || reason === undefined) return; A.run(MG.rpc('mg_admin_set_status', { p_id: p[0], p_status: p[1], p_reason: reason || null }), 'অবস্থা বদলেছে');
        });
      });
      A.act(pane, 'data-ft', function (v) { var p = v.split('|'); A.run(MG.rpc('mg_admin_feature', { p_id: p[0], p_featured: p[1] === '1', p_order: null }), 'হালনাগাদ হয়েছে'); });
      A.act(pane, 'data-rm', function (id) { MG.confirm('লেখাটি স্থায়ীভাবে মুছবেন? (সব মন্তব্য, লাভ ও ভিউসহ)', 'মুছুন', true).then(function (y) { if (y) A.run(MG.rpc('mg_admin_delete_writing', { p_id: id }), 'মুছে ফেলা হয়েছে'); }); });
    });
  };

  /* ---------- 3. authors ---------- */
  A.S.authors = function (pane, ctx) {
    var q = (ctx.query.get('q') || '').trim();
    return A.authors(q).then(function (rows) {
      pane.innerHTML = head('👥 Author Management') + '<form class="mg-tools" id="af"><input class="mg-in" name="q" value="' + MG.esc(q) + '" placeholder="নাম…"><button class="mg-btn dark sm">খুঁজুন</button></form>' +
        A.table([['নাম', function (r) { return '<a href="/magazine/writer/' + MG.esc(r.slug) + '" data-link><b>' + MG.esc(r.display_name) + '</b></a>' + (r.is_blocked ? ' <span class="mg-st rejected">blocked</span>' : ''); }, 'w'], ['বিভাগ', function (r) { return MG.esc(r.department || '—'); }], ['ধরন', function (r) { return r.kind; }], ['লেখা', function (r) { return r.writings_count; }], ['❤', function (r) { return r.total_loves; }],
          ['অ্যাকশন', function (r) { return '<div class="ac"><button class="mg-btn ghost xs" data-bl="' + r.id + '|' + (r.is_blocked ? 0 : 1) + '">' + (r.is_blocked ? 'Unblock' : 'Block') + '</button><button class="mg-btn ghost xs" data-kd="' + r.id + '|' + r.kind + '">ধরন</button><button class="mg-btn ghost xs" data-bd="' + r.id + '">ব্যাজ</button></div>'; }]], rows, 'কোনো লেখক নেই।');
      pane.querySelector('#af').onsubmit = function (e) { e.preventDefault(); MG.go('/magazine/admin?s=authors&q=' + encodeURIComponent(this.q.value)); };
      A.act(pane, 'data-bl', function (v) { var p = v.split('|'); MG.confirm(p[1] === '1' ? 'এই লেখককে ব্লক করবেন? তার লেখা পাবলিক থেকে লুকাবে।' : 'আনব্লক করবেন?', p[1] === '1' ? 'ব্লক' : 'আনব্লক', p[1] === '1').then(function (y) { if (y) A.run(MG.rpc('mg_admin_set_author_blocked', { p_author: p[0], p_blocked: p[1] === '1' })); }); });
      A.act(pane, 'data-kd', function (v) { var p = v.split('|'); MG.ask('লেখকের ধরন', [{ name: 'k', label: 'ধরন', type: 'select', value: p[1], options: [['student', 'Student'], ['alumni', 'Alumni'], ['teacher', 'Teacher'], ['guest', 'Guest']] }]).then(function (x) { if (x) A.run(MG.rpc('mg_admin_set_author_kind', { p_author: p[0], p_kind: x.k })); }); });
      A.act(pane, 'data-bd', function (id) { A.badgeDialog(id); });
    });
  };
  A.badgeDialog = function (authorId) {
    return Promise.all([MG.sb.from('magazine_badges').select('id,code,name_bn,name_en,kind,icon,is_active').order('sort_order').then(MG.ok), MG.sb.from('magazine_author_badges').select('id,period_key,badge:magazine_badges(name_bn,name_en,icon)').eq('author_id', authorId).then(MG.ok)]).then(function (d) {
      var manual = d[0].filter(function (b) { return b.is_active; });
      var m = MG.modal('<h3 class="mg-mh">ব্যাজ ব্যবস্থাপনা</h3><div class="mg-badges" style="margin-bottom:12px">' + (d[1].length ? d[1].map(function (x) { return '<span class="mg-badge">' + MG.esc((x.badge.icon || '🏅') + ' ' + x.badge.name_bn) + ' <button type="button" data-rm="' + x.id + '" aria-label="Remove" style="background:none;border:0;color:#fff;cursor:pointer">✕</button></span>'; }).join('') : '<span class="mg-help">কোনো ব্যাজ নেই</span>') + '</div><form class="mg-form" novalidate><div class="mg-f"><label>নতুন ব্যাজ</label><select name="b">' + manual.map(function (b) { return '<option value="' + b.id + '">' + MG.esc((b.icon || '') + ' ' + b.name_bn + ' (' + b.name_en + ')') + '</option>'; }).join('') + '</select></div><div class="mg-f"><label>নোট</label><input name="n" maxlength="200"></div><div class="mg-mact"><button class="mg-btn primary">যোগ করুন</button></div></form>');
      MG.$$('[data-rm]', m.el).forEach(function (b) { b.onclick = function () { MG.sb.from('magazine_author_badges').delete().eq('id', b.getAttribute('data-rm')).then(MG.ok).then(function () { m.close(); MG.toast('সরানো হয়েছে'); }).catch(MG.fail); }; });
      m.el.querySelector('form').onsubmit = function (e) {
        e.preventDefault(); var f = this;
        MG.sb.from('magazine_author_badges').insert({ author_id: authorId, badge_id: f.b.value, period_key: '', awarded_by: MG.uid(), note: f.n.value.trim() || null }).then(MG.ok).then(function () { m.close(); MG.toast('ব্যাজ দেওয়া হয়েছে'); }).catch(function (x) { MG.toast(/duplicate|unique/i.test(x.message || '') ? 'এই ব্যাজ আগেই দেওয়া আছে' : MG.err(x), true); });
      };
    });
  };

  /* ---------- 4. categories ---------- */
  A.S.categories = function (pane) {
    return MG.sb.from('magazine_categories').select('*').order('sort_order').then(MG.ok).then(function (rows) {
      var F = function (c) { c = c || {}; return [{ name: 'slug', label: 'Slug (a-z, 0-9, -)', value: c.slug, required: true, max: 40 }, { name: 'name_bn', label: 'বাংলা নাম', value: c.name_bn, required: true, max: 60 }, { name: 'name_en', label: 'English name', value: c.name_en, required: true, max: 60 }, { name: 'icon', label: 'আইকন (emoji)', value: c.icon, max: 4 }, { name: 'sort_order', label: 'ক্রম', type: 'number', value: c.sort_order == null ? rows.length + 1 : c.sort_order, min: 0 }, { name: 'is_active', label: 'সক্রিয়', type: 'checkbox', text: 'পাবলিকে দেখাবে', value: c.is_active !== false }]; };
      function clean(v) { if (!/^[a-z0-9-]{2,40}$/.test(v.slug)) throw new Error('Slug শুধু a-z, 0-9 ও - (২–৪০ অক্ষর)'); v.icon = v.icon || null; return v; }
      pane.innerHTML = head('🗂 Categories', '<button class="mg-btn primary sm" id="add">+ নতুন</button>') + A.table([['', function (r) { return MG.esc(r.icon || ''); }], ['বাংলা', function (r) { return MG.esc(r.name_bn); }], ['English', function (r) { return MG.esc(r.name_en); }], ['slug', function (r) { return r.slug; }], ['ক্রম', function (r) { return r.sort_order; }], ['সক্রিয়', function (r) { return r.is_active ? '✅' : '—'; }], ['', function (r) { return '<div class="ac"><button class="mg-btn ghost xs" data-e="' + r.id + '">সম্পাদনা</button><button class="mg-btn ghost xs" data-d="' + r.id + '">মুছুন</button></div>'; }]], rows);
      pane.querySelector('#add').onclick = function () { MG.ask('নতুন ক্যাটাগরি', F(), 'যোগ করুন').then(function (v) { if (!v) return; try { clean(v); } catch (e) { return MG.fail(e); } A.run(MG.sb.from('magazine_categories').insert(v).then(MG.ok), 'যোগ হয়েছে'); }); };
      A.act(pane, 'data-e', function (id) { var c = rows.filter(function (x) { return x.id === id; })[0]; MG.ask('ক্যাটাগরি সম্পাদনা', F(c)).then(function (v) { if (!v) return; try { clean(v); } catch (e) { return MG.fail(e); } A.run(MG.sb.from('magazine_categories').update(v).eq('id', id).then(MG.ok)); }); });
      A.act(pane, 'data-d', function (id) { MG.confirm('মুছবেন? এই ক্যাটাগরির লেখাগুলো ক্যাটাগরিহীন হয়ে যাবে।', 'মুছুন', true).then(function (y) { if (y) A.run(MG.sb.from('magazine_categories').delete().eq('id', id).then(MG.ok)); }); });
    });
  };

  /* ---------- 5. featured ---------- */
  A.S.featured = function (pane) {
    return Promise.all([
      MG.sb.from('magazine_writings').select('id,slug,title,featured_order,author:magazine_authors(display_name)').eq('status', 'published').eq('is_featured', true).order('featured_order', { nullsFirst: false }).then(MG.ok),
      MG.sb.from('magazine_writings').select('id,slug,title,author:magazine_authors(display_name)').eq('status', 'published').eq('is_featured', false).order('published_at', { ascending: false }).limit(40).then(MG.ok)
    ]).then(function (d) {
      var col = [['লেখা', function (r) { return '<a href="/magazine/story/' + MG.esc(r.slug) + '" data-link>' + MG.esc(r.title) + '</a>'; }, 'w'], ['লেখক', function (r) { return MG.esc(r.author.display_name); }]];
      pane.innerHTML = head('⭐ Featured Stories') + A.table(col.concat([['ক্রম', function (r) { return r.featured_order == null ? '—' : r.featured_order; }], ['', function (r) { return '<div class="ac"><button class="mg-btn ghost xs" data-o="' + r.id + '">ক্রম</button><button class="mg-btn ghost xs" data-u="' + r.id + '">সরান</button></div>'; }]]), d[0], 'কোনো ফিচার্ড লেখা নেই।') +
        '<h3 class="mg-mh" style="margin-top:22px">সাম্প্রতিক প্রকাশিত — ফিচার্ড করুন</h3>' + A.table(col.concat([['', function (r) { return '<button class="mg-btn primary xs" data-f="' + r.id + '">Feature</button>'; }]]), d[1], 'প্রকাশিত লেখা নেই।');
      A.act(pane, 'data-f', function (id) { A.run(MG.rpc('mg_admin_feature', { p_id: id, p_featured: true, p_order: d[0].length + 1 })); });
      A.act(pane, 'data-u', function (id) { A.run(MG.rpc('mg_admin_feature', { p_id: id, p_featured: false, p_order: null })); });
      A.act(pane, 'data-o', function (id) { MG.ask('ক্রম (ছোট সংখ্যা আগে)', [{ name: 'o', label: 'ক্রম', type: 'number', min: 0, required: true }]).then(function (x) { if (x) A.run(MG.rpc('mg_admin_feature', { p_id: id, p_featured: true, p_order: x.o })); }); });
    });
  };

  /* ---------- 6. homepage layout + banners ---------- */
  A.S.layout = function (pane) {
    return MG.sb.from('magazine_settings').select('key,value').in('key', ['home_layout', 'home_banners']).then(MG.ok).then(function (rows) {
      var L = [], B = []; rows.forEach(function (r) { if (r.key === 'home_layout') L = r.value; else B = r.value; });
      var NAMES = { hero: 'Hero', categories: 'Categories', featured: 'Featured Stories', trending: 'Trending This Week', latest: 'Latest Stories', leaderboard: 'Weekly Leaderboard', writers: 'Writers to Discover', awards: 'Annual Awards' };
      L.sort(function (a, b) { return a.order - b.order; });
      pane.innerHTML = head('🧱 Homepage Layout') + '<div class="mg-card"><p class="mg-help">সেকশন দেখানো/লুকানো ও ক্রম বদলান। (Categories সবসময় Hero-র ঠিক নিচে রাখাই ভালো।)</p>' + L.map(function (s, i) { return '<div class="mg-lbr"><label class="mg-chk" style="flex:1"><input type="checkbox" data-v="' + i + '"' + (s.visible !== false ? ' checked' : '') + '> ' + MG.esc(NAMES[s.key] || s.key) + '</label><button class="mg-btn ghost xs" data-up="' + i + '"' + (i ? '' : ' disabled') + '>↑</button><button class="mg-btn ghost xs" data-dn="' + i + '"' + (i < L.length - 1 ? '' : ' disabled') + '>↓</button></div>'; }).join('') + '<div style="margin-top:12px"><button class="mg-btn primary" id="sv">সংরক্ষণ</button></div></div>' +
        head('🖼 Hero Banners', '<button class="mg-btn primary sm" id="addb">+ ব্যানার</button>') + A.table([['ছবি', function (b) { return b.image_path ? '<img src="' + MG.esc(MG.publicUrl('magazine-banners', b.image_path)) + '" alt="" style="width:90px;height:50px;object-fit:cover;border-radius:6px">' : '—'; }], ['শিরোনাম', function (b) { return MG.esc(b.title || ''); }], ['লিংক', function (b) { return MG.esc(b.link || ''); }, 'w'], ['সক্রিয়', function (b) { return b.active !== false ? '✅' : '—'; }], ['', function (b, i) { return '<div class="ac"><button class="mg-btn ghost xs" data-bt="' + i + '">চালু/বন্ধ</button><button class="mg-btn ghost xs" data-br="' + i + '">মুছুন</button></div>'; }]], B, 'কোনো কাস্টম ব্যানার নেই — ডিফল্ট ব্র্যান্ড স্লাইড দেখাচ্ছে।');
      function paint() { A.S.layout(pane); }
      MG.$$('[data-v]', pane).forEach(function (c) { c.onchange = function () { L[+c.getAttribute('data-v')].visible = c.checked; }; });
      function swap(i, j) { var t = L[i].order; L[i].order = L[j].order; L[j].order = t; L.sort(function (a, b) { return a.order - b.order; }); }
      A.act(pane, 'data-up', function (i) { i = +i; L.forEach(function (s, k) { s.order = k + 1; }); swap(i, i - 1); A.setSetting('home_layout', L).then(paint).catch(MG.fail); });
      A.act(pane, 'data-dn', function (i) { i = +i; L.forEach(function (s, k) { s.order = k + 1; }); swap(i, i + 1); A.setSetting('home_layout', L).then(paint).catch(MG.fail); });
      pane.querySelector('#sv').onclick = function () { L.forEach(function (s, k) { s.order = k + 1; }); A.setSetting('home_layout', L).then(function () { MG.toast('সংরক্ষিত হয়েছে'); }).catch(MG.fail); };
      pane.querySelector('#addb').onclick = function () {
        var m = MG.modal('<h3 class="mg-mh">নতুন ব্যানার</h3><form class="mg-form" novalidate><div class="mg-f"><label>ছবি (ঐচ্ছিক, ১৬:৯ ভালো)</label><input type="file" name="img" accept="image/jpeg,image/png,image/webp"></div><div class="mg-f"><label>শিরোনাম</label><input name="title" maxlength="80"></div><div class="mg-f"><label>উপশিরোনাম</label><input name="subtitle" maxlength="160"></div><div class="mg-f"><label>লিংক (/magazine/... বা https://...)</label><input name="link" maxlength="300"></div><div class="mg-f"><label>বাটনের লেখা</label><input name="cta" maxlength="30" value="আরও জানুন"></div><div class="mg-err" hidden></div><div class="mg-mact"><button class="mg-btn primary">যোগ করুন</button></div></form>');
        m.el.querySelector('form').onsubmit = function (e) {
          e.preventDefault(); var f = this, er = f.querySelector('.mg-err'), file = f.img.files[0], link = f.link.value.trim();
          function bad(t) { er.textContent = t; er.hidden = false; }
          if (!file && !f.title.value.trim()) return bad('ছবি অথবা শিরোনাম দিন');
          if (link && !/^(\/|https:\/\/)/.test(link)) return bad('লিংক / বা https:// দিয়ে শুরু হতে হবে');
          var up = file ? MG.resizeImage(file, 1920, 1080, .82).then(function (o) { return MG.upload('magazine-banners', 'hero/' + MG.uuid() + '.' + o.ext, o); }) : Promise.resolve(null);
          up.then(function (p) { B.push({ image_path: p, title: f.title.value.trim(), subtitle: f.subtitle.value.trim(), link: link, cta: f.cta.value.trim(), active: true }); return A.setSetting('home_banners', B); }).then(function () { m.close(); MG.toast('ব্যানার যোগ হয়েছে'); paint(); }).catch(function (x) { bad(MG.err(x)); });
        };
      };
      A.act(pane, 'data-bt', function (i) { B[+i].active = B[+i].active === false; A.setSetting('home_banners', B).then(paint).catch(MG.fail); });
      A.act(pane, 'data-br', function (i) { MG.confirm('ব্যানারটি মুছবেন?', 'মুছুন', true).then(function (y) { if (!y) return; B.splice(+i, 1); A.setSetting('home_banners', B).then(paint).catch(MG.fail); }); });
    });
  };

  /* ---------- 7/8. comments + compliments moderation ---------- */
  function moderation(table, label, fields) {
    return function (pane, ctx) {
      var st = ctx.query.get('st') || 'pending';
      var s = MG.sb.from(table).select(fields + ',writing:magazine_writings(title,slug)').order('created_at', { ascending: false }).limit(150);
      if (st !== 'all') s = s.eq('status', st);
      return s.then(MG.ok).then(function (rows) {
        pane.innerHTML = head(label) + '<div class="mg-tabs">' + [['pending', 'অপেক্ষায়'], ['approved', 'অনুমোদিত'], ['hidden', 'লুকানো'], ['spam', 'Spam'], ['all', 'সব']].map(function (t) { return '<a class="' + (t[0] === st ? 'on' : '') + '" href="/magazine/admin?s=' + (table === 'magazine_comments' ? 'comments' : 'compliments') + '&st=' + t[0] + '" data-link>' + t[1] + '</a>'; }).join('') + '</div>' +
          A.table([['লেখা', function (r) { return r.writing ? '<a href="/magazine/story/' + MG.esc(r.writing.slug) + '" data-link>' + MG.esc(r.writing.title) + '</a>' : '—'; }, 'w'], ['কে', function (r) { return MG.esc(r.guest_name || 'Member') + (r.guest_name ? ' <small class="mg-help">(guest)</small>' : ''); }], [table === 'magazine_comments' ? 'মন্তব্য' : 'প্রশংসা', function (r) { return MG.esc((r.kind ? r.kind + ': ' : '') + (r.body || r.message || '')); }, 'w'], ['অবস্থা', function (r) { return '<span class="mg-st ' + r.status + '">' + r.status + '</span>'; }], ['তারিখ', function (r) { return MG.ago(r.created_at); }],
            ['', function (r) { return '<div class="ac">' + (r.status !== 'approved' ? '<button class="mg-btn dark xs" data-m="' + r.id + '|approved">অনুমোদন</button>' : '') + (r.status !== 'hidden' ? '<button class="mg-btn ghost xs" data-m="' + r.id + '|hidden">লুকান</button>' : '') + (r.status !== 'spam' ? '<button class="mg-btn ghost xs" data-m="' + r.id + '|spam">Spam</button>' : '') + '<button class="mg-btn ghost xs" data-x="' + r.id + '">মুছুন</button></div>'; }]], rows, 'এই তালিকায় কিছু নেই।');
        A.act(pane, 'data-m', function (v) { var p = v.split('|'); A.run(MG.sb.from(table).update({ status: p[1] }).eq('id', p[0]).then(MG.ok), 'হালনাগাদ হয়েছে'); });
        A.act(pane, 'data-x', function (id) { MG.confirm('স্থায়ীভাবে মুছবেন?', 'মুছুন', true).then(function (y) { if (y) A.run(MG.sb.from(table).delete().eq('id', id).then(MG.ok), 'মুছে ফেলা হয়েছে'); }); });
      });
    };
  }
  A.S.comments = moderation('magazine_comments', '💬 Comments', 'id,body,guest_name,status,created_at');
  A.S.compliments = moderation('magazine_compliments', '💝 Compliments', 'id,kind,message,guest_name,status,created_at');
})();
