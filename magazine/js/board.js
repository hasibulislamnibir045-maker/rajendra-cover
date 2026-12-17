/* RAJENDRA MAGAZINE :: leaderboard page, awards page, Hall of Fame */
(function () {
  var MG = window.MG;
  var STAT = { upcoming: 'শীঘ্রই', nominations_open: 'মনোনয়ন চলছে', voting: 'ভোটিং চলছে', judging: 'বিচার চলছে', closed: 'সমাপ্ত', announced: 'ফল ঘোষিত' };

  MG.route('leaderboard', function (ctx) {
    MG.meta({ title: 'Weekly Leaderboard', desc: 'প্রতি সপ্তাহের Most Loved, Most Read ও Most Appreciated লেখা ও লেখক' });
    var wk = ctx.query.get('week') || null;
    return Promise.all([
      MG.rpc('mg_leaderboard', { p_week: wk }).catch(function () { return []; }),
      MG.sb.from('magazine_weekly_archive').select('week_start,week_end').order('week_start', { ascending: false }).limit(52).then(function (r) { return r.data || []; }).catch(function () { return []; })
    ]).then(function (d) {
      if (!ctx.alive()) return;
      var rows = d[0], arch = d[1];
      var root = MG.view('<div class="mg-wrap mg-narrow"><div class="mg-sec-h"><h2>🏆 Weekly Leaderboard</h2></div>' +
        '<p class="mg-help">প্রতি সপ্তাহ (শনি–শুক্র) শেষে সম্পাদনা পর্ষদ যাচাই করে ফল প্রকাশ করে। সন্দেহজনক লাভ ও ভিউ গণনা থেকে বাদ দেওয়া হয়।</p>' +
        (arch.length ? '<div class="mg-tools"><label for="wsel" class="mg-help">সপ্তাহ:</label><select class="mg-in" id="wsel">' + arch.map(function (a) { return '<option value="' + a.week_start + '"' + (rows[0] && rows[0].week_start === a.week_start ? ' selected' : '') + '>' + MG.date(a.week_start) + ' – ' + MG.date(a.week_end) + '</option>'; }).join('') + '</select></div>' : '') +
        MG.lbBox(rows, { more: false }) + '</div>');
      MG.lbBind(root, rows, 'loved');
      var s = root.querySelector('#wsel'); if (s) s.onchange = function () { MG.go('/magazine/leaderboard?week=' + s.value); };
    });
  });

  MG.route('awards', function (ctx) {
    MG.meta({ title: 'Annual Literary Awards' });
    return MG.sb.from('magazine_awards').select('id,year,title,status,nomination_deadline,voting_deadline,ceremony_at,ceremony_venue,ceremony_note').neq('status', 'upcoming').order('year', { ascending: false }).limit(1).then(MG.ok).then(function (r) {
      var aw = (r || [])[0];
      if (!aw) { MG.view('<div class="mg-wrap mg-narrow"><div class="mg-sec-h"><h2>🏆 Annual Literary Awards</h2></div>' + MG.empty('পুরস্কারের ঘোষণা শীঘ্রই আসছে।') + '</div>'); return; }
      return Promise.all([
        MG.sb.from('magazine_award_categories').select('id,code,name_bn,name_en,kind,description').eq('award_id', aw.id).eq('is_active', true).order('sort_order').then(MG.ok),
        MG.rpc('mg_hall_of_fame').catch(function () { return []; })
      ]).then(function (d) {
        if (!ctx.alive()) return;
        var cats = d[0] || [], win = (d[1] || []).filter(function (x) { return x.year === aw.year; });
        function dl(label, v) { return v ? '<div><b>' + label + '</b><br>' + MG.dateTime(v) + '</div>' : ''; }
        MG.view('<div class="mg-wrap mg-narrow"><div class="mg-awb" style="margin-bottom:16px"><div class="mg-trophy">🏆</div><div><h3>' + MG.esc(aw.title) + '</h3><p>' + MG.esc(STAT[aw.status] || aw.status) + '</p></div></div>' +
          '<div class="mg-card" style="display:flex;gap:22px;flex-wrap:wrap;margin-bottom:14px">' + dl('মনোনয়নের শেষ', aw.nomination_deadline) + dl('ভোটিং শেষ', aw.voting_deadline) + dl('অনুষ্ঠান', aw.ceremony_at) + (aw.ceremony_venue ? '<div><b>স্থান</b><br>' + MG.esc(aw.ceremony_venue) + '</div>' : '') + '</div>' + (aw.ceremony_note ? '<p>' + MG.esc(aw.ceremony_note) + '</p>' : '') +
          '<div class="mg-sec-h"><h2>৮টি বিভাগ</h2></div><div class="mg-hof">' + cats.map(function (c) {
            var ws = win.filter(function (x) { return x.category_code === c.code; });
            return '<div class="mg-hof-c"><h4>' + MG.esc(c.name_bn) + '<br><small class="mg-help">' + MG.esc(c.name_en) + ' · ' + (c.kind === 'people' ? "পাঠকের ভোট (লাভ)" : c.kind === 'jury' ? 'জুরির সিদ্ধান্ত' : 'জুরি + পাঠক') + '</small></h4>' +
              (ws.length ? ws.map(function (x) { return '<div class="mg-lbr"><span class="rk r' + x.rank + '">' + x.rank + '</span>' + MG.avatar({ display_name: x.author_name, photo_path: x.photo_path }, 34) + '<a class="nm" href="/magazine/writer/' + encodeURIComponent(x.author_slug) + '" data-link>' + MG.esc(x.author_name) + '<small>' + MG.esc(x.writing_title || x.citation || '') + '</small></a></div>'; }).join('') : '<p class="mg-help">ফল এখনো ঘোষণা হয়নি।</p>') + '</div>';
          }).join('') + '</div><p style="text-align:center;margin-top:16px"><a class="mg-btn ghost" href="/magazine/hall-of-fame" data-link>🏛 Hall of Fame</a></p></div>');
      });
    });
  });

  MG.route('hall-of-fame', function (ctx) {
    MG.meta({ title: 'Hall of Fame', desc: 'Rajendra Magazine-এর পুরস্কারপ্রাপ্ত লেখকদের সম্মানের তালিকা' });
    return MG.rpc('mg_hall_of_fame').then(function (rows) {
      if (!ctx.alive()) return; rows = rows || [];
      if (!rows.length) { MG.view('<div class="mg-wrap mg-narrow"><div class="mg-sec-h"><h2>🏛 Hall of Fame</h2></div>' + MG.empty('প্রথম পুরস্কার ঘোষণার পর এখানে বিজয়ীদের নাম উঠবে।') + '</div>'); return; }
      var by = {}, years = []; rows.forEach(function (r) { if (!by[r.year]) { by[r.year] = []; years.push(r.year); } by[r.year].push(r); });
      MG.view('<div class="mg-wrap"><div class="mg-sec-h"><h2>🏛 Hall of Fame</h2></div>' + years.map(function (y) {
        var cats = {}, order = []; by[y].forEach(function (r) { if (!cats[r.category_code]) { cats[r.category_code] = []; order.push(r.category_code); } cats[r.category_code].push(r); });
        return '<div class="mg-yr">' + y + '</div><div class="mg-hof">' + order.map(function (k) {
          var l = cats[k]; return '<div class="mg-hof-c"><h4>' + MG.esc(l[0].category_bn) + '<br><small class="mg-help">' + MG.esc(l[0].category_en) + '</small></h4>' + l.map(function (x) {
            return '<a class="mg-lbr" href="/magazine/writer/' + encodeURIComponent(x.author_slug) + '" data-link><span class="rk r' + x.rank + '">' + x.rank + '</span>' + MG.avatar({ display_name: x.author_name, photo_path: x.photo_path }, 38) + '<span class="nm">' + MG.esc(x.author_name) + '<small>' + MG.esc(x.citation || x.writing_title || x.department || '') + '</small></span></a>';
          }).join('') + '</div>';
        }).join('') + '</div>';
      }).join('') + '</div>');
    });
  });
})();
