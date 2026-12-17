/* RAJENDRA MAGAZINE :: Teachers' Jury Board */
(function () {
  var MG = window.MG;
  var CRIT = [['creativity', 'p_creativity', 'সৃজনশীলতা (Creativity)', 20], ['language_score', 'p_language', 'ভাষা (Language)', 20], ['originality', 'p_originality', 'মৌলিকতা (Originality)', 25], ['literary_quality', 'p_literary', 'সাহিত্যমান (Literary Quality)', 25], ['presentation', 'p_presentation', 'উপস্থাপনা (Presentation)', 10]];

  MG.route('jury', function (ctx) {
    MG.meta({ title: 'Jury Board' });
    if (!MG.uid()) { MG.view('<div class="mg-wrap mg-narrow">' + MG.empty('জুরি বোর্ডে ঢুকতে লগইন করুন।', '<button class="mg-btn primary" id="lg">লগইন</button>') + '</div>'); MG.$('#lg').onclick = MG.login; MG.authHook = function () { MG.render(); }; return; }
    if (!MG.isJury() && !MG.isAdmin()) { MG.view('<div class="mg-wrap mg-narrow">' + MG.empty('এই পাতা শুধু জুরি সদস্যদের জন্য।') + '</div>'); return; }
    var filter = ctx.query.get('f') || 'todo';
    return Promise.all([
      MG.sb.from('magazine_writings').select('id,slug,title,status,published_at,submitted_at,category_id,language,author:magazine_authors!inner(display_name)').in('status', ['submitted', 'under_review', 'approved', 'published']).order('submitted_at', { ascending: false, nullsFirst: false }).limit(150).then(MG.ok),
      MG.jury ? MG.sb.from('magazine_jury_evaluations').select('writing_id,total,status,creativity,language_score,originality,literary_quality,presentation,private_comment').eq('jury_id', MG.jury.id).then(MG.ok) : Promise.resolve([]),
      MG.sb.from('magazine_awards').select('id,year,title,status').in('status', ['nominations_open', 'voting', 'judging']).order('year', { ascending: false }).limit(1).then(MG.ok).then(function (r) {
        var aw = (r || [])[0]; if (!aw) return { aw: null, cats: [] };
        return MG.sb.from('magazine_award_categories').select('id,name_bn,name_en').eq('award_id', aw.id).eq('is_active', true).order('sort_order').then(MG.ok).then(function (c) { return { aw: aw, cats: c || [] }; });
      })
    ]).then(function (d) {
      if (!ctx.alive()) return;
      var ws = d[0], ev = {}, A = d[2]; d[1].forEach(function (e) { ev[e.writing_id] = e; });
      var list = ws.filter(function (w) { var e = ev[w.id]; return filter === 'all' ? true : filter === 'done' ? e && e.status === 'submitted' : !(e && e.status === 'submitted'); });
      var root = MG.view('<div class="mg-wrap"><div class="mg-sec-h"><h2>⚖️ Jury Board</h2></div>' + (MG.jury ? '' : '<div class="mg-note">আপনি অ্যাডমিন হিসেবে দেখছেন — স্কোর দিতে জুরি সদস্য হতে হবে।</div>') + (A.aw ? '<div class="mg-note">চলমান পুরস্কার: <b>' + MG.esc(A.aw.title) + '</b></div>' : '<div class="mg-note">এখন কোনো পুরস্কারের মনোনয়ন চালু নেই। অ্যাডমিন একটি পুরস্কার তৈরি ও চালু করলে মনোনয়ন দেওয়া যাবে।</div>') +
        '<div class="mg-tabs">' + [['todo', 'বাকি'], ['done', 'সম্পন্ন'], ['all', 'সব']].map(function (t) { return '<a class="' + (t[0] === filter ? 'on' : '') + '" href="/magazine/jury?f=' + t[0] + '" data-link>' + t[1] + '</a>'; }).join('') + '</div>' +
        (list.length ? '<div class="mg-tw"><table class="mg-t"><thead><tr><th>লেখা</th><th>লেখক</th><th>অবস্থা</th><th>আমার স্কোর</th><th></th></tr></thead><tbody>' + list.map(function (w) {
          var e = ev[w.id]; return '<tr><td class="w"><a href="/magazine/story/' + encodeURIComponent(w.slug) + '" data-link><b>' + MG.esc(w.title) + '</b></a></td><td>' + MG.esc(w.author.display_name) + '</td><td><span class="mg-st ' + w.status + '">' + MG.statusLabel(w.status) + '</span></td><td>' + (e ? e.total + '/100 <small class="mg-help">' + (e.status === 'submitted' ? '(জমা)' : '(খসড়া)') + '</small>' : '—') + '</td><td class="ac">' + (MG.jury ? '<button class="mg-btn primary xs" data-ev="' + w.id + '">' + (e ? 'স্কোর বদলান' : 'স্কোর দিন') + '</button>' : '') + (w.status === 'published' && A.aw ? '<button class="mg-btn ghost xs" data-nm="' + w.id + '">মনোনয়ন</button>' : '') + '</td></tr>';
        }).join('') + '</tbody></table></div>' : MG.empty('এই তালিকায় কোনো লেখা নেই।')) + '</div>');
      MG.$$('[data-ev]', root).forEach(function (b) { b.onclick = function () { evalDialog(ws.filter(function (w) { return w.id === b.getAttribute('data-ev'); })[0], ev[b.getAttribute('data-ev')]); }; });
      MG.$$('[data-nm]', root).forEach(function (b) { b.onclick = function () { nomDialog(ws.filter(function (w) { return w.id === b.getAttribute('data-nm'); })[0], A.cats); }; });
    });
  });

  function evalDialog(w, e) {
    e = e || {};
    var m = MG.modal('<h3 class="mg-mh">স্কোর: ' + MG.esc(w.title) + '</h3><form class="mg-form" novalidate><div class="mg-score">' + CRIT.map(function (c) { return '<label>' + c[2] + ' <span><input class="mg-in" type="number" inputmode="numeric" min="0" max="' + c[3] + '" step="1" name="' + c[0] + '" value="' + (e[c[0]] == null ? 0 : e[c[0]]) + '"> / ' + c[3] + '</span></label>'; }).join('') + '</div><div class="mg-total" id="tot">0 / 100</div><div class="mg-f"><label for="pc">ব্যক্তিগত মন্তব্য (শুধু জুরি ও অ্যাডমিন দেখবে)</label><textarea id="pc" name="comment" maxlength="2000" rows="3">' + MG.esc(e.private_comment || '') + '</textarea></div><div class="mg-err" hidden></div><div class="mg-mact"><button type="button" class="mg-btn ghost" data-s="0">খসড়া রাখুন</button><button type="button" class="mg-btn primary" data-s="1">চূড়ান্ত জমা</button></div></form>', { wide: false });
    var f = m.el.querySelector('form'), er = f.querySelector('.mg-err');
    function tot() { var t = 0; CRIT.forEach(function (c) { t += Math.max(0, Math.min(c[3], +f[c[0]].value || 0)); }); f.querySelector('#tot').textContent = t + ' / 100'; }
    tot(); f.addEventListener('input', tot);
    MG.$$('[data-s]', f).forEach(function (b) {
      b.onclick = function () {
        var args = { p_writing: w.id, p_comment: f.comment.value.trim() || null, p_submit: b.getAttribute('data-s') === '1' };
        for (var i = 0; i < CRIT.length; i++) { var c = CRIT[i], v = f[c[0]].value.trim(); if (v === '' || isNaN(+v) || +v < 0 || +v > c[3] || Math.floor(+v) !== +v) { er.textContent = c[2] + ' ০–' + c[3] + ' এর মধ্যে পূর্ণসংখ্যা দিন'; er.hidden = false; return; } args[c[1]] = +v; }
        b.disabled = true;
        MG.rpc('mg_jury_save_eval', args).then(function () { m.close(); MG.toast('স্কোর সংরক্ষিত হয়েছে'); MG.render(); }).catch(function (x) { er.textContent = MG.err(x); er.hidden = false; b.disabled = false; });
      };
    });
  }

  function nomDialog(w, cats) {
    if (!cats.length) return MG.toast('কোনো ক্যাটাগরি নেই', true);
    MG.ask('মনোনয়ন: ' + w.title, [{ name: 'cat', label: 'পুরস্কার বিভাগ', type: 'select', options: cats.map(function (c) { return [c.id, c.name_bn + ' (' + c.name_en + ')']; }), required: true }, { name: 'action', label: 'সিদ্ধান্ত', type: 'select', options: [['nominate', 'মনোনীত করুন'], ['shortlist', 'শর্টলিস্ট করুন'], ['reject', 'বাদ দিন']], required: true }, { name: 'note', label: 'ব্যক্তিগত নোট (ঐচ্ছিক)', type: 'textarea', max: 500 }], 'নিশ্চিত').then(function (v) {
      if (!v) return;
      MG.rpc('mg_jury_set_nomination', { p_writing: w.id, p_category: v.cat, p_action: v.action, p_note: v.note || null }).then(function () { MG.toast('সংরক্ষিত হয়েছে'); }).catch(MG.fail);
    });
  }
})();
