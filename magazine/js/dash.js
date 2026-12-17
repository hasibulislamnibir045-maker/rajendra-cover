/* RAJENDRA MAGAZINE :: "My Magazine" dashboard (writings, notifications, achievements, profile) */
(function () {
  var MG = window.MG;
  var STATUS = { draft: 'খসড়া', submitted: 'জমা দেওয়া', under_review: 'পর্যালোচনায়', approved: 'অনুমোদিত', published: 'প্রকাশিত', rejected: 'প্রত্যাখ্যাত', archived: 'আর্কাইভ' };
  MG.statusLabel = function (s) { return STATUS[s] || s; };

  MG.route('me', function (ctx) {
    if (!MG.uid()) {
      MG.meta({ title: 'My Magazine' });
      MG.view('<div class="mg-wrap mg-narrow">' + MG.empty('আপনার ড্যাশবোর্ড দেখতে লগইন করুন।', '<button class="mg-btn primary" id="lg">লগইন</button>') + '</div>');
      MG.$('#lg').onclick = MG.login; MG.authHook = function () { MG.render(); }; return;
    }
    MG.meta({ title: 'My Magazine' });
    var tab = ctx.query.get('tab') || 'writings';
    return MG.ensureAuthor().then(function (a) {
      if (!ctx.alive()) return;
      var T = [['writings', '📝 আমার লেখা'], ['notifications', '🔔 নোটিফিকেশন' + (MG.unread ? ' (' + MG.unread + ')' : '')], ['achievements', '🏅 অর্জন'], ['profile', '👤 প্রোফাইল']];
      var root = MG.view('<div class="mg-wrap"><section class="mg-prof">' + MG.avatar(a, 72) + '<div style="flex:1"><h1>' + MG.esc(a.display_name) + '</h1><p>' + MG.esc([a.department, a.session].filter(Boolean).join(' · ') || 'Reader') + '</p></div><a class="mg-btn primary" href="/magazine/write" data-link>✍️ নতুন লেখা</a></section>' +
        '<div class="mg-tabs" style="margin-top:14px" role="tablist">' + T.map(function (t) { return '<a role="tab" class="' + (t[0] === tab ? 'on' : '') + '" href="/magazine/me?tab=' + t[0] + '" data-link>' + t[1] + '</a>'; }).join('') + '</div><div id="pane"><div class="mg-load" style="padding:30px"><i class="mg-spin"></i></div></div></div>');
      var pane = root.querySelector('#pane');
      var f = { writings: writings, notifications: notifs, achievements: achievements, profile: profile }[tab] || writings;
      return f(pane, a, ctx);
    });
  });

  function writings(pane, a, ctx) {
    return MG.sb.from('magazine_writings').select('id,slug,title,status,reject_reason,updated_at,published_at,views_count,loves_count,comments_count').eq('author_id', a.id).order('updated_at', { ascending: false }).limit(100).then(MG.ok).then(function (rows) {
      if (!ctx.alive()) return;
      if (!rows.length) { pane.innerHTML = MG.empty('আপনি এখনো কিছু লেখেননি। আপনার গল্পটি শুরু করুন!', '<a class="mg-btn primary" href="/magazine/write" data-link>লেখা শুরু করুন</a>'); return; }
      pane.innerHTML = rows.map(function (w) {
        var can = w.status === 'draft' || w.status === 'rejected';
        return '<div class="mg-my"><div class="tx"><h4>' + MG.esc(w.title) + '</h4><span class="mg-st ' + w.status + '">' + STATUS[w.status] + '</span> <small>আপডেট ' + MG.ago(w.updated_at) + (w.status === 'published' ? ' · ❤ ' + w.loves_count + ' · 👁 ' + w.views_count + ' · 💬 ' + w.comments_count : '') + '</small>' + (w.reject_reason ? '<div class="mg-note" style="margin:6px 0 0">কারণ: ' + MG.esc(w.reject_reason) + '</div>' : '') + '</div><div class="ac">' +
          (can ? '<a class="mg-btn ghost xs" href="/magazine/write/' + w.id + '" data-link>সম্পাদনা</a><button class="mg-btn primary xs" data-sub="' + w.id + '">জমা দিন</button><button class="mg-btn ghost xs" data-del="' + w.id + '">মুছুন</button>' : '') +
          (w.status === 'submitted' ? '<button class="mg-btn ghost xs" data-wd="' + w.id + '">প্রত্যাহার</button>' : '') +
          '<a class="mg-btn ghost xs" href="/magazine/story/' + encodeURIComponent(w.slug) + '" data-link>' + (w.status === 'published' ? 'দেখুন' : 'প্রিভিউ') + '</a></div></div>';
      }).join('');
      function act(attr, msg, ok, danger) {
        MG.$$('[' + attr + ']', pane).forEach(function (b) {
          b.onclick = function () {
            var id = b.getAttribute(attr);
            MG.confirm(msg, ok, danger).then(function (y) { if (!y) return; b.disabled = true; var p = attr === 'data-sub' ? MG.rpc('mg_submit_writing', { p_id: id }) : attr === 'data-wd' ? MG.rpc('mg_withdraw_writing', { p_id: id }) : MG.rpc('mg_delete_draft', { p_id: id }); p.then(function () { MG.toast('সম্পন্ন হয়েছে'); MG.render(); }).catch(function (e) { MG.fail(e); b.disabled = false; }); });
          };
        });
      }
      act('data-sub', 'লেখাটি পর্যালোচনার জন্য জমা দেবেন? জমার পর সম্পাদনা করা যাবে না।', 'জমা দিন');
      act('data-wd', 'জমা দেওয়া লেখাটি খসড়ায় ফিরিয়ে নেবেন?', 'ফিরিয়ে নিন');
      act('data-del', 'খসড়াটি স্থায়ীভাবে মুছে ফেলবেন?', 'মুছুন', true);
    });
  }

  function notifs(pane, a, ctx) {
    return MG.sb.from('magazine_notifications').select('id,type,title,body,link,is_read,created_at').order('created_at', { ascending: false }).limit(60).then(MG.ok).then(function (rows) {
      if (!ctx.alive()) return;
      var un = rows.filter(function (n) { return !n.is_read; });
      pane.innerHTML = (un.length ? '<div style="text-align:right;margin-bottom:8px"><button class="mg-btn ghost xs" id="allread">সবগুলো পড়া হয়েছে</button></div>' : '') +
        (rows.length ? rows.map(function (n) { return '<div class="mg-notif' + (n.is_read ? '' : ' un') + '"><div style="flex:1"><b>' + MG.esc(n.title) + '</b>' + (n.body ? '<div style="font-size:13.5px">' + MG.esc(n.body) + '</div>' : '') + '<small>' + MG.ago(n.created_at) + '</small></div>' + (n.link && n.link.indexOf('/magazine/') === 0 ? '<a class="mg-btn ghost xs" href="' + MG.esc(n.link) + '" data-link data-nid="' + n.id + '">খুলুন</a>' : '') + '</div>'; }).join('') : MG.empty('কোনো নোটিফিকেশন নেই।'));
      function read(ids) { if (!ids.length) return Promise.resolve(); return MG.sb.from('magazine_notifications').update({ is_read: true }).in('id', ids).then(function (r) { if (!r.error) { MG.unread = Math.max(0, MG.unread - ids.length); } }); }
      var ar = pane.querySelector('#allread'); if (ar) ar.onclick = function () { read(un.map(function (n) { return n.id; })).then(function () { MG.render(); MG.toast('হয়ে গেছে'); }); };
      MG.$$('[data-nid]', pane).forEach(function (l) { l.addEventListener('click', function () { read([l.getAttribute('data-nid')]); }); });
    });
  }

  function achievements(pane, a, ctx) {
    return MG.rpc('mg_my_achievements').then(function (d) {
      if (!ctx.alive()) return; d = d || {};
      var b = d.badges || [], c = d.certificates || [], aw = d.awards || [];
      if (!b.length && !c.length && !aw.length) { pane.innerHTML = MG.empty('এখনো কোনো ব্যাজ বা সার্টিফিকেট নেই। লিখতে থাকুন — প্রথম ব্যাজটি আপনার জন্য অপেক্ষা করছে!'); return; }
      pane.innerHTML = (aw.length ? '<section class="mg-sec"><h3 class="mg-mh">🏆 পুরস্কার</h3><div class="mg-badges">' + aw.map(function (x) { return '<span class="mg-badge" style="--c:#b8860b">' + x.year + ' · ' + MG.esc(x.category_bn || x.category_en) + '</span>'; }).join('') + '</div></section>' : '') +
        (b.length ? '<section class="mg-sec"><h3 class="mg-mh">🏅 ব্যাজ</h3><div class="mg-badges">' + b.map(MG.badge).join('') + '</div></section>' : '') +
        (c.length ? '<section class="mg-sec"><h3 class="mg-mh">📜 সার্টিফিকেট</h3><div class="mg-certs">' + c.map(function (x, i) { return '<div class="mg-cert-i"><div class="tx"><b>' + MG.esc(x.title) + '</b><br><small class="mg-help">' + MG.date(x.issued_at) + ' · কোড ' + MG.esc(x.code) + '</small></div><button class="mg-btn primary xs" data-c="' + i + '">দেখুন / ডাউনলোড</button></div>'; }).join('') + '</div></section>' : '');
      MG.$$('[data-c]', pane).forEach(function (btn) { btn.onclick = function () { MG.certView(c[+btn.getAttribute('data-c')], a.display_name); }; });
    });
  }

  function profile(pane, a) {
    pane.innerHTML = '<form class="mg-form mg-card" id="pf" novalidate style="max-width:560px"><div style="display:flex;align-items:center;gap:14px">' + '<span id="pf-av">' + MG.avatar(a, 72) + '</span><label class="mg-btn ghost sm" style="cursor:pointer">ছবি বদলান<input type="file" id="pf-file" accept="image/jpeg,image/png,image/webp" hidden></label></div>' +
      '<div class="mg-f"><label for="pf-n">নাম *</label><input id="pf-n" name="display_name" maxlength="80" value="' + MG.esc(a.display_name) + '"></div><div class="mg-grid2"><div class="mg-f"><label for="pf-d">বিভাগ</label><input id="pf-d" name="department" maxlength="80" value="' + MG.esc(a.department || '') + '"></div><div class="mg-f"><label for="pf-s">সেশন</label><input id="pf-s" name="session" maxlength="30" value="' + MG.esc(a.session || '') + '"></div></div>' +
      '<div class="mg-f"><label for="pf-b">সংক্ষিপ্ত পরিচিতি (সর্বোচ্চ ৬০০ অক্ষর)</label><textarea id="pf-b" name="bio" maxlength="600" rows="4">' + MG.esc(a.bio || '') + '</textarea></div><div class="mg-err" hidden></div><button class="mg-btn primary" type="submit">সংরক্ষণ করুন</button></form>';
    var f = pane.querySelector('#pf'), photo = a.photo_path;
    pane.querySelector('#pf-file').onchange = function () {
      var file = this.files[0]; if (!file) return;
      MG.resizeImage(file, 400, 400, .85, true).then(function (o) { var p = MG.uid() + '/avatar-' + Date.now() + '.' + o.ext; return MG.upload('magazine-avatars', p, o); }).then(function (p) { photo = p; pane.querySelector('#pf-av').innerHTML = MG.avatar({ display_name: a.display_name, photo_path: p }, 72); MG.toast('ছবি আপলোড হয়েছে — সংরক্ষণ চাপুন'); }).catch(MG.fail);
    };
    f.onsubmit = function (e) {
      e.preventDefault(); var er = f.querySelector('.mg-err'), n = f.display_name.value.trim();
      if (!n) { er.textContent = 'নাম দিন'; er.hidden = false; return; }
      MG.sb.from('magazine_authors').update({ display_name: n, department: f.department.value.trim() || null, session: f.session.value.trim() || null, bio: f.bio.value.trim() || null, photo_path: photo || null }).eq('user_id', MG.uid()).select().maybeSingle().then(MG.ok).then(function (r) {
        if (!r) throw new Error('সংরক্ষণ হয়নি'); MG.authorRow = r; MG.toast('প্রোফাইল সংরক্ষিত হয়েছে'); MG.cache.clear(); er.hidden = true;
      }).catch(function (x) { er.textContent = MG.err(x); er.hidden = false; });
    };
  }
})();
