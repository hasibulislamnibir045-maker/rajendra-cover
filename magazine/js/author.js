/* RAJENDRA MAGAZINE :: public author profile */
(function () {
  var MG = window.MG, I = MG.icons;
  MG.route('writer/:slug', function (ctx) {
    return MG.sb.from('magazine_authors').select('id,slug,display_name,department,session,bio,photo_path,kind,writings_count,total_views,total_loves,total_comments,total_compliments,is_blocked').eq('slug', ctx.params.slug).maybeSingle().then(MG.ok).then(function (a) {
      if (!ctx.alive()) return;
      if (!a || a.is_blocked) return MG.page404();
      MG.meta({ title: a.display_name, desc: a.bio || (a.display_name + ' — Rajendra Magazine writer'), image: a.photo_path ? MG.avatarUrl(a.photo_path) : null, type: 'profile' });
      return MG.rpc('mg_author_public_achievements', { p_author: a.id }).catch(function () { return {}; }).then(function (ach) {
        if (!ctx.alive()) return;
        ach = ach || {};
        var root = MG.view('<div class="mg-wrap"><section class="mg-prof">' + MG.avatar(a, 96) + '<div style="flex:1;min-width:200px"><h1>' + MG.esc(a.display_name) + '</h1><p>' + MG.esc([a.department, a.session].filter(Boolean).join(' · ') || a.kind) + '</p>' + (a.bio ? '<p style="max-width:560px">' + MG.esc(a.bio) + '</p>' : '') + '</div></section>' +
          '<div class="mg-kpi"><div><b>' + a.writings_count + '</b><span>লেখা</span></div><div><b>' + MG.num(a.total_views) + '</b><span>পঠিত</span></div><div><b>' + MG.num(a.total_loves) + '</b><span>লাভ</span></div><div><b>' + MG.num(a.total_compliments) + '</b><span>প্রশংসা</span></div></div>' +
          ((ach.badges && ach.badges.length) || (ach.awards && ach.awards.length) ? '<section class="mg-sec"><div class="mg-sec-h"><h2>🏅 অর্জন</h2></div><div class="mg-badges">' + (ach.awards || []).map(function (x) { return '<span class="mg-badge" style="--c:#b8860b">🏆 ' + x.year + ' · ' + MG.esc(x.category_bn || x.category_en) + (x.rank > 1 ? ' (#' + x.rank + ')' : '') + '</span>'; }).join('') + (ach.badges || []).map(MG.badge).join('') + '</div></section>' : '') +
          ((ach.certificates && ach.certificates.length) ? '<section class="mg-sec"><div class="mg-sec-h"><h2>📜 সার্টিফিকেট</h2></div><div class="mg-certs">' + ach.certificates.map(function (c) { return '<div class="mg-cert-i"><div class="tx"><b>' + MG.esc(c.title) + '</b><br><small class="mg-help">' + MG.date(c.issued_at) + '</small></div><a class="mg-btn ghost xs" href="/magazine/verify/' + MG.esc(c.code) + '" data-link>যাচাই</a></div>'; }).join('') + '</div></section>' : '') +
          '<section class="mg-sec"><div class="mg-sec-h"><h2>📚 লেখাসমূহ</h2></div><div id="list"></div></section></div>');
        MG.pagedList(root.querySelector('#list'), function (off, n) { return MG.stories({ author: a.id, offset: off, limit: n }); }, 12, MG.cardRow, 'এই লেখকের এখনো কোনো প্রকাশিত লেখা নেই।');
      });
    });
  });
})();
