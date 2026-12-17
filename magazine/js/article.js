/* RAJENDRA MAGAZINE :: article page (read, love, comment, compliment, share, related) */
(function () {
  var MG = window.MG, I = MG.icons;
  var KINDS = [['beautiful', '🌸 সুন্দর'], ['inspiring', '✨ অনুপ্রেরণামূলক'], ['touching', '💞 হৃদয়স্পর্শী'], ['brilliant', '💡 অসাধারণ'], ['wow', '🤩 Wow']];
  var KMAP = {}; KINDS.forEach(function (k) { KMAP[k[0]] = k[1]; });

  MG.route('story/:slug', function (ctx) {
    var slug = ctx.params.slug;
    return MG.sb.from('magazine_writings').select('id,slug,title,excerpt,content_html,cover_path,category_id,language,reading_minutes,status,reject_reason,published_at,views_count,loves_count,comments_count,compliments_count,author_id,author:magazine_authors!inner(id,user_id,slug,display_name,photo_path,bio,department,session,kind,writings_count,is_blocked)').eq('slug', slug).maybeSingle().then(MG.ok).then(function (w) {
      if (!ctx.alive()) return;
      if (!w || (w.author.is_blocked && !MG.isAdmin())) return MG.page404();
      draw(ctx, w);
    });
  });

  function draw(ctx, w) {
    var pub = w.status === 'published', a = w.author, cat = MG.cat(w.category_id);
    var mine = MG.uid() && a.user_id === MG.uid();
    var url = location.origin + '/magazine/story/' + encodeURIComponent(w.slug);
    var img = w.cover_path ? MG.coverUrl(w.cover_path) : null;
    MG.meta({ title: w.title, desc: w.excerpt || (w.title + ' — ' + a.display_name), image: img, type: 'article' });
    var ld = document.createElement('script'); ld.type = 'application/ld+json'; ld.id = 'mg-ld';
    ld.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article', headline: w.title, author: { '@type': 'Person', name: a.display_name }, datePublished: w.published_at, image: img || undefined, description: w.excerpt || undefined, inLanguage: w.language === 'en' ? 'en' : 'bn', publisher: { '@type': 'Organization', name: 'Rajendra Magazine' }, mainEntityOfPage: url }).replace(/</g, '\\u003c');
    document.head.appendChild(ld); MG.onLeave(function () { ld.remove(); });

    var fs = +MG.lsGet('mg_fs', 19) || 19;
    var notice = '';
    if (!pub) notice = '<div class="mg-note"><b>প্রিভিউ</b> — এই লেখাটি এখনো প্রকাশিত নয় (<span class="mg-st ' + w.status + '">' + w.status + '</span>)।' + (w.reject_reason ? ' কারণ: ' + MG.esc(w.reject_reason) : '') + (mine && (w.status === 'draft' || w.status === 'rejected') ? ' <a href="/magazine/write/' + w.id + '" data-link><b>সম্পাদনা করুন</b></a>' : '') + '</div>';

    var root = MG.view('<div class="mg-prog" id="prog"></div><article class="mg-art">' + notice +
      (img ? '<div class="mg-art-cover"><img src="' + MG.esc(img) + '" alt="" decoding="async"></div>' : '<div style="height:18px"></div>') +
      (cat ? '<a class="mg-chip" href="/magazine/c/' + encodeURIComponent(cat.slug) + '" data-link>' + MG.esc(cat.name_bn || cat.name_en) + '</a>' : '') +
      '<h1>' + MG.esc(w.title) + '</h1>' +
      '<div class="mg-meta"><a class="au" href="/magazine/writer/' + encodeURIComponent(a.slug) + '" data-link>' + MG.avatar(a, 40) + '<span><b>' + MG.esc(a.display_name) + '</b><small>' + MG.esc([a.department, a.session].filter(Boolean).join(' · ')) + '</small></span></a>' +
      '<span>' + MG.date(w.published_at || w.created_at, w.language) + '</span><span>' + w.reading_minutes + ' মিনিটের পড়া</span><span class="mg-stats" style="margin:0">' + '<span>' + I.eye + '<span id="s-views">' + MG.num(w.views_count) + '</span></span></span></div>' +
      '<div class="mg-read"><span>লেখার আকার</span><button type="button" id="fs-" aria-label="Smaller">A−</button><button type="button" id="fs+" aria-label="Larger">A+</button></div>' +
      '<div class="mg-prose" id="body" style="--fs:' + fs + 'px">' + MG.sanitize(w.content_html) + '</div>' +
      (pub ? '<div class="mg-eng" role="toolbar" aria-label="Engagement"><button type="button" id="b-love" aria-pressed="false">' + I.heart + '<span id="s-loves">' + MG.num(w.loves_count) + '</span></button><a class="st" href="#comments">' + I.chat + ' <span id="s-comments">' + MG.num(w.comments_count) + '</span></a><button type="button" id="b-comp">' + I.star + ' প্রশংসা <small id="s-comp">' + MG.num(w.compliments_count) + '</small></button><button type="button" id="b-share">' + I.share + ' শেয়ার</button><button type="button" id="b-report" aria-label="Report" title="রিপোর্ট">' + I.flag + '</button></div>' : '') +
      '<section class="mg-box"><div class="mg-bio">' + MG.avatar(a, 64) + '<div><h4>' + MG.esc(a.display_name) + '</h4><small class="mg-help">' + MG.esc([a.department, a.session, a.writings_count + ' লেখা'].filter(Boolean).join(' · ')) + '</small><p>' + MG.esc(a.bio || 'এই লেখকের পরিচিতি এখনো যোগ করা হয়নি।') + '</p><a class="mg-btn ghost sm" href="/magazine/writer/' + encodeURIComponent(a.slug) + '" data-link>প্রোফাইল দেখুন</a></div></div></section>' +
      (pub ? '<section class="mg-box" id="compl"><h3>💝 প্রশংসা</h3><div class="mg-cmpl" id="cmpl-list"></div></section><section class="mg-box" id="comments"><h3>💬 মন্তব্য</h3><div id="cm-form"></div><div id="cm-list"><div class="mg-load" style="padding:20px"><i class="mg-spin"></i></div></div></section>' : '') +
      '</article><section class="mg-wrap" id="related" hidden></section>');

    // links inside content are untrusted → already rel-hardened by sanitize
    var body = root.querySelector('#body');
    function setFs(d) { fs = Math.max(15, Math.min(30, fs + d)); body.style.setProperty('--fs', fs + 'px'); MG.lsSet('mg_fs', fs); }
    root.querySelector('#fs-').onclick = function () { setFs(-1); }; root.querySelector('#fs\\+').onclick = function () { setFs(1); };

    var prog = root.querySelector('#prog');
    function onScroll() { var r = body.getBoundingClientRect(), h = r.height - innerHeight * .5; prog.style.width = Math.max(0, Math.min(100, (-r.top / Math.max(h, 1)) * 100)) + '%'; }
    window.addEventListener('scroll', onScroll, { passive: true }); MG.onLeave(function () { window.removeEventListener('scroll', onScroll); });

    if (!pub) return;
    track(ctx, w); loveInit(root, w); comments(ctx, root, w); compliments(root, w); related(root, w);
    root.querySelector('#b-share').onclick = function () { share(w, url); };
    root.querySelector('#b-comp').onclick = function () { complimentDialog(w, root); };
    root.querySelector('#b-report').onclick = function () { report('writing', w.id); };
    MG.authHook = function () { loveInit(root, w); comments(ctx, root, w, true); };
  }

  /* ---------- server-side view tracking (client only *asks*; the Edge Function decides) ---------- */
  function track(ctx, w) {
    var sent = false, tm = setTimeout(fire, 8000);
    function fire() { if (sent || !ctx.alive()) return; if (document.hidden) { tm = setTimeout(fire, 3000); return; } sent = true; MG.fn('track-view', { writing_id: w.id, vid: MG.visitorId() }).catch(function () {}); }
    MG.onLeave(function () { clearTimeout(tm); });
  }

  /* ---------- love ---------- */
  function loveInit(root, w) {
    var b = root.querySelector('#b-love'); if (!b) return;
    function paint(on, n) { b.classList.toggle('loved', on); b.setAttribute('aria-pressed', on); if (n != null) root.querySelector('#s-loves').textContent = MG.num(n); }
    paint(false);
    if (MG.uid()) MG.sb.from('magazine_loves').select('id').eq('writing_id', w.id).eq('user_id', MG.uid()).maybeSingle().then(function (r) { if (r.data) paint(true); });
    b.onclick = function () {
      MG.requireLogin('লাভ দিতে লগইন করুন').then(function (ok) {
        if (!ok) return; b.disabled = true;
        MG.rpc('mg_toggle_love', { p_writing: w.id }).then(function (r) { paint(r.loved, r.count); if (r.loved) MG.toast('❤️ লাভ দেওয়া হয়েছে'); }).catch(MG.fail).then(function () { b.disabled = false; });
      });
    };
  }

  /* ---------- share ---------- */
  function share(w, url) {
    if (navigator.share) { navigator.share({ title: w.title, text: w.excerpt || w.title, url: url }).catch(function () {}); return; }
    var u = encodeURIComponent(url), t = encodeURIComponent(w.title);
    var m = MG.modal('<h3 class="mg-mh">লেখাটি শেয়ার করুন</h3><div class="mg-form"><input class="mg-in" readonly value="' + MG.esc(url) + '" id="sh-url"><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="mg-btn dark sm" id="sh-copy">লিংক কপি</button><a class="mg-btn ghost sm" target="_blank" rel="noopener" href="https://wa.me/?text=' + t + '%20' + u + '">WhatsApp</a><a class="mg-btn ghost sm" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=' + u + '">Facebook</a><a class="mg-btn ghost sm" target="_blank" rel="noopener" href="https://t.me/share/url?url=' + u + '&text=' + t + '">Telegram</a></div></div>');
    m.el.querySelector('#sh-copy').onclick = function () {
      var i = m.el.querySelector('#sh-url'); i.select();
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).catch(function () { document.execCommand('copy'); }).then(function () { MG.toast('লিংক কপি হয়েছে'); });
    };
  }

  /* ---------- report ---------- */
  function report(type, id) {
    MG.requireLogin('রিপোর্ট করতে লগইন করুন').then(function (ok) {
      if (!ok) return;
      MG.ask('রিপোর্ট করুন', [{ name: 'reason', label: 'কারণ', type: 'select', options: [['Spam', 'স্প্যাম'], ['Plagiarism', 'চুরি করা লেখা'], ['Offensive', 'আপত্তিকর ভাষা'], ['Other', 'অন্য']], required: true }, { name: 'details', label: 'বিস্তারিত (ঐচ্ছিক)', type: 'textarea', max: 1000 }], 'পাঠান').then(function (v) {
        if (!v) return;
        MG.sb.from('magazine_reports').insert({ reporter_id: MG.uid(), target_type: type, target_id: id, reason: v.reason, details: v.details || null }).then(MG.ok).then(function () { MG.toast('রিপোর্ট পাঠানো হয়েছে। ধন্যবাদ।'); }).catch(MG.fail);
      });
    });
  }

  /* ---------- compliments ---------- */
  function compliments(root, w) {
    MG.sb.from('magazine_compliments').select('id,kind,guest_name,user_id,message,created_at').eq('writing_id', w.id).eq('status', 'approved').order('created_at', { ascending: false }).limit(30).then(MG.ok).then(function (rows) {
      var box = root.querySelector('#cmpl-list'); if (!box) return;
      if (!rows.length) { box.innerHTML = '<span class="mg-help">প্রথম প্রশংসাটি আপনিই পাঠান।</span>'; return; }
      return names(rows).then(function (nm) {
        var cnt = {}; rows.forEach(function (r) { cnt[r.kind] = (cnt[r.kind] || 0) + 1; });
        box.innerHTML = Object.keys(cnt).map(function (k) { return '<span><b>' + cnt[k] + '</b> ' + MG.esc(KMAP[k] || k) + '</span>'; }).join('') +
          rows.filter(function (r) { return r.message; }).slice(0, 5).map(function (r) { return '<span style="flex-basis:100%;border-radius:12px">“' + MG.esc(r.message) + '” — <b>' + MG.esc(r.guest_name || nm[r.user_id] || 'Reader') + '</b></span>'; }).join('');
      });
    }).catch(function () {});
  }
  function complimentDialog(w, root) {
    var kind = 'beautiful';
    var guest = !MG.uid();
    var m = MG.modal('<h3 class="mg-mh">লেখককে একটি প্রশংসা পাঠান</h3><form class="mg-form" novalidate><div class="mg-kinds" role="radiogroup">' + KINDS.map(function (k) { return '<button type="button" class="mg-kind' + (k[0] === kind ? ' on' : '') + '" role="radio" data-k="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div>' +
      (guest ? '<div class="mg-f"><label for="cp-n">আপনার নাম *</label><input id="cp-n" name="name" maxlength="60" autocomplete="name"></div>' : '') +
      '<div class="mg-f"><label for="cp-m">বার্তা (ঐচ্ছিক, ৩০০ অক্ষর)</label><textarea id="cp-m" name="message" maxlength="300" rows="3"></textarea></div><input class="hp" name="hp" tabindex="-1" autocomplete="off" aria-hidden="true"><div class="mg-err" hidden></div><div class="mg-mact"><button type="submit" class="mg-btn primary">পাঠান</button></div></form>');
    var form = m.el.querySelector('form'), t0 = Date.now();
    m.el.querySelectorAll('.mg-kind').forEach(function (b) { b.onclick = function () { kind = b.getAttribute('data-k'); m.el.querySelectorAll('.mg-kind').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
    form.onsubmit = function (e) {
      e.preventDefault(); var er = form.querySelector('.mg-err'), btn = form.querySelector('[type=submit]');
      var name = guest ? form.name.value.trim() : '', msg = form.message.value.trim();
      if (guest && !name) { er.textContent = 'আপনার নাম দিন'; er.hidden = false; return; }
      if (/(https?:\/\/|www\.)/i.test(msg)) { er.textContent = 'বার্তায় লিংক দেওয়া যাবে না'; er.hidden = false; return; }
      btn.disabled = true;
      var p = guest ? MG.fn('guest-engage', { action: 'compliment', writing_id: w.id, kind: kind, message: msg, name: name, hp: form.hp.value, t: Date.now() - t0 }) : MG.rpc('mg_add_compliment', { p_writing: w.id, p_kind: kind, p_message: msg || null });
      p.then(function (r) {
        m.close(); var st = (r && r.status) || (r && r.ok ? 'pending' : (r && r.id ? r.status : 'approved'));
        MG.toast(st === 'pending' ? 'ধন্যবাদ! অনুমোদনের পর প্রশংসাটি দেখা যাবে।' : '💝 প্রশংসা পাঠানো হয়েছে');
        compliments(root, w);
      }).catch(function (x) { er.textContent = MG.err(x); er.hidden = false; btn.disabled = false; });
    };
  }

  /* ---------- comments ---------- */
  function names(rows) {
    var ids = []; rows.forEach(function (r) { if (r.user_id && ids.indexOf(r.user_id) < 0) ids.push(r.user_id); });
    if (!ids.length) return Promise.resolve({});
    return MG.sb.from('magazine_authors').select('user_id,display_name,photo_path').in('user_id', ids).then(function (r) { var o = {}; (r.data || []).forEach(function (a) { o[a.user_id] = a.display_name; }); return o; });
  }
  function comments(ctx, root, w, formOnly) {
    var fbox = root.querySelector('#cm-form'), list = root.querySelector('#cm-list'); if (!fbox) return;
    form(fbox, null, function () { comments(ctx, root, w); });
    if (formOnly) return;
    MG.sb.from('magazine_comments').select('id,parent_id,user_id,guest_name,body,status,created_at').eq('writing_id', w.id).in('status', ['approved', 'pending']).order('created_at', { ascending: true }).limit(300).then(MG.ok).then(function (rows) {
      if (!ctx.alive()) return;
      return names(rows).then(function (nm) {
        var top = rows.filter(function (r) { return !r.parent_id; });
        if (!top.length) { list.innerHTML = '<p class="mg-help">এখনো কোনো মন্তব্য নেই। প্রথম মন্তব্যটি করুন!</p>'; return; }
        function item(r, depth) {
          var who = r.guest_name || nm[r.user_id] || 'Reader';
          return '<div class="mg-cm"' + (depth ? ' style="margin-left:' + Math.min(depth, 2) * 24 + 'px"' : '') + ' data-id="' + r.id + '">' + MG.avatar({ display_name: who }, 34) + '<div class="bd"><b>' + MG.esc(who) + '</b><small>' + MG.ago(r.created_at) + '</small>' + (r.status === 'pending' ? ' <span class="mg-st pending">অনুমোদনের অপেক্ষায়</span>' : '') +
            '<p>' + MG.esc(r.body) + '</p>' + (r.status === 'approved' ? '<button class="lnk" data-reply="' + r.id + '">↩ উত্তর</button>' : '') + '<button class="lnk" data-rep="' + r.id + '">রিপোর্ট</button></div></div>' +
            rows.filter(function (c) { return c.parent_id === r.id; }).map(function (c) { return item(c, depth + 1); }).join('');
        }
        list.innerHTML = top.map(function (r) { return item(r, 0); }).join('');
        MG.$$('[data-reply]', list).forEach(function (b) {
          b.onclick = function () {
            var host = b.closest('.bd'), ex = host.querySelector('.mg-reply'); if (ex) { ex.remove(); return; }
            var d = document.createElement('div'); d.className = 'mg-reply'; host.appendChild(d);
            form(d, b.getAttribute('data-reply'), function () { comments(ctx, root, w); });
          };
        });
        MG.$$('[data-rep]', list).forEach(function (b) { b.onclick = function () { report('comment', b.getAttribute('data-rep')); }; });
      });
    }).catch(function (e) { list.innerHTML = '<p class="mg-err">মন্তব্য লোড করা যায়নি।</p>'; console.warn(e); });

    function form(host, parent, done) {
      var guest = !MG.uid(), t0 = Date.now();
      host.innerHTML = '<form class="mg-form" novalidate style="margin:8px 0">' + (guest ? '<div class="mg-f"><input class="mg-in" name="name" maxlength="60" placeholder="আপনার নাম *" aria-label="Your name" autocomplete="name"></div>' : '') +
        '<div class="mg-f"><textarea name="body" maxlength="1500" rows="' + (parent ? 2 : 3) + '" placeholder="' + (parent ? 'উত্তর লিখুন…' : 'আপনার মন্তব্য লিখুন…') + '" aria-label="Comment"></textarea></div><input class="hp" name="hp" tabindex="-1" autocomplete="off" aria-hidden="true"><div class="mg-err" hidden></div>' +
        '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap"><small class="mg-help">' + (guest ? 'অতিথির মন্তব্য অনুমোদনের পর দেখা যাবে। <a href="#" data-login><b>লগইন করুন</b></a>' : 'লগইন করা অবস্থায় মন্তব্য করছেন') + '</small><button type="submit" class="mg-btn primary sm">মন্তব্য করুন</button></div></form>';
      var lg = host.querySelector('[data-login]'); if (lg) lg.onclick = function (e) { e.preventDefault(); MG.login(); };
      var f = host.querySelector('form');
      f.onsubmit = function (e) {
        e.preventDefault(); var er = f.querySelector('.mg-err'), btn = f.querySelector('[type=submit]'), body = f.body.value.trim(), name = guest ? f.name.value.trim() : '';
        function bad(m) { er.textContent = m; er.hidden = false; }
        if (guest && !name) return bad('আপনার নাম দিন');
        if (!body) return bad('মন্তব্য লিখুন');
        if ((body.match(/https?:\/\/|www\./gi) || []).length > 1) return bad('একটির বেশি লিংক দেওয়া যাবে না');
        btn.disabled = true; er.hidden = true;
        var p = guest ? MG.fn('guest-engage', { action: 'comment', writing_id: w.id, name: name, body: body, parent_id: parent, hp: f.hp.value, t: Date.now() - t0 }) : MG.rpc('mg_add_comment', { p_writing: w.id, p_body: body, p_parent: parent });
        p.then(function (r) { var pend = guest || (r && r.status === 'pending'); MG.toast(pend ? 'ধন্যবাদ! মন্তব্য অনুমোদনের পর দেখা যাবে।' : 'মন্তব্য যোগ হয়েছে'); f.reset(); btn.disabled = false; done(); }).catch(function (x) { bad(MG.err(x)); btn.disabled = false; });
      };
    }
  }

  /* ---------- related ---------- */
  function related(root, w) {
    var box = root.querySelector('#related');
    MG.stories({ cat: w.category_id || undefined, exclude: w.id, limit: 4, order: 'loved' }).then(function (r) {
      var rows = r.rows;
      if (rows.length >= 2) return rows;
      return MG.stories({ author: w.author_id, exclude: w.id, limit: 4 }).then(function (r2) { return rows.concat(r2.rows.filter(function (x) { return !rows.some(function (y) { return y.id === x.id; }); })); });
    }).then(function (rows) {
      if (!rows.length || !box) return;
      box.hidden = false; box.innerHTML = '<div class="mg-sec-h"><h2>📖 আরও পড়ুন</h2></div><div class="mg-grid f">' + rows.slice(0, 4).map(MG.cardFeat).join('') + '</div>';
    }).catch(function () {});
  }
})();
