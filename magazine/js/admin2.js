/* RAJENDRA MAGAZINE :: admin panel part 2 — analytics, leaderboard, badges, certificates, jury, awards, reports, settings */
(function () {
  var MG = window.MG, A = MG.admin, S = A.S, head = A.head;

  /* ---------- 9. views analytics ---------- */
  S.views = function (pane, ctx) {
    var days = +ctx.query.get('d') || 30;
    return Promise.all([MG.rpc('mg_admin_timeseries', { p_days: days }), MG.rpc('mg_admin_top_writings', { p_days: days, p_by: 'views', p_limit: 10 })]).then(function (d) {
      var tot = d[0].reduce(function (a, r) { a.v += +r.views; a.u += +r.unique_readers; return a; }, { v: 0, u: 0 });
      pane.innerHTML = head('👁 Views Analytics') + '<div class="mg-tabs">' + [7, 30, 90].map(function (n) { return '<a class="' + (n === days ? 'on' : '') + '" href="/magazine/admin?s=views&d=' + n + '" data-link>' + n + ' দিন</a>'; }).join('') + '</div>' + A.kpis([['মোট বৈধ ভিউ', MG.num(tot.v)], ['ইউনিক পাঠক (দৈনিক যোগফল)', MG.num(tot.u)]]) +
        '<div class="mg-card"><b>দৈনিক ভিউ</b>' + A.bars(d[0], 'views') + '<div class="mg-legend"><span><i style="background:var(--teal-4)"></i>বৈধ ভিউ</span></div></div><div class="mg-sec"><b>সবচেয়ে বেশি পঠিত</b>' + A.table([['লেখা', function (r) { return '<a href="/magazine/story/' + MG.esc(r.slug) + '" data-link>' + MG.esc(r.title) + '</a>'; }, 'w'], ['লেখক', function (r) { return MG.esc(r.author_name); }], ['ভিউ', function (r) { return r.n; }]], d[1], 'ডেটা নেই') + '</div>' +
        '<p class="mg-help">ভিউ শুধু সার্ভার (Edge Function) গণনা করে: বট বাদ, একই পাঠক দিনে একবার, রেট-লিমিট ও সন্দেহজনক ট্রাফিক চিহ্নিত।</p>';
    });
  };

  /* ---------- 10. love analytics ---------- */
  S.loves = function (pane) {
    return Promise.all([MG.rpc('mg_admin_love_analytics', { p_days: 14 }), MG.rpc('mg_admin_top_writings', { p_days: 30, p_by: 'loves', p_limit: 10 }), MG.rpc('mg_admin_timeseries', { p_days: 30 })]).then(function (d) {
      var a = d[0];
      pane.innerHTML = head('❤️ Love Analytics') + A.kpis([['বৈধ লাভ (১৪ দিন)', a.valid], ['অবৈধ/বাতিল', a.invalid]]) + '<div class="mg-card"><b>দৈনিক লাভ (৩০ দিন)</b>' + A.bars(d[2], 'loves', 'o') + '</div>' +
        '<div class="mg-sec"><b>সবচেয়ে প্রিয় লেখা (৩০ দিন)</b>' + A.table([['লেখা', function (r) { return '<a href="/magazine/story/' + MG.esc(r.slug) + '" data-link>' + MG.esc(r.title) + '</a>'; }, 'w'], ['লেখক', function (r) { return MG.esc(r.author_name); }], ['লাভ', function (r) { return r.n; }]], d[1], 'ডেটা নেই') + '</div>' +
        '<div class="mg-sec"><b>সবচেয়ে বেশি লাভদাতা (সন্দেহজনক হলে লাভ বাতিল করুন)</b>' + A.table([['ব্যবহারকারী', function (r) { return MG.esc(r.name); }], ['লাভ', function (r) { return r.n; }], ['কতজন লেখকের', function (r) { return r.authors; }], ['', function (r) { return '<button class="mg-btn danger xs" data-iv="' + r.user_id + '">লাভ বাতিল</button>'; }]], a.top_lovers, 'কিছু নেই') + '</div>' +
        '<div class="mg-sec"><b>একজনকে কেন্দ্র করে লাভ (সম্ভাব্য সমন্বিত)</b>' + A.table([['লাভদাতা', function (r) { return MG.esc(r.name); }], ['লেখক', function (r) { return MG.esc(r.author); }], ['লাভ', function (r) { return r.n; }]], a.concentrated, 'কিছু নেই') + '</div>';
      A.act(pane, 'data-iv', function (u) { MG.confirm('এই ব্যবহারকারীর গত ৩০ দিনের সব লাভ বাতিল করবেন? কাউন্টার ও লিডারবোর্ড থেকে বাদ যাবে।', 'বাতিল করুন', true).then(function (y) { if (y) A.run(MG.rpc('mg_admin_invalidate_loves', { p_user: u, p_days: 30 }), 'লাভ বাতিল হয়েছে'); }); });
    });
  };

  /* ---------- 11. bot detection ---------- */
  S.bots = function (pane) {
    return Promise.all([MG.rpc('mg_admin_bot_summary', { p_days: 7 }), MG.rpc('mg_admin_timeseries', { p_days: 14 })]).then(function (d) {
      var b = d[0];
      pane.innerHTML = head('🤖 Bot & Suspicious Traffic (৭ দিন)') + A.kpis([['বৈধ ভিউ', b.total_valid], ['চিহ্নিত/বাদ', b.total_flagged]]) + '<div class="mg-card"><b>দৈনিক চিহ্নিত ভিউ</b>' + A.bars(d[1], 'flagged', 'b') + '</div>' +
        '<div class="mg-sec"><b>কারণ অনুযায়ী</b>' + A.table([['কারণ', function (r) { return MG.esc(r.reason); }], ['সংখ্যা', function (r) { return r.n; }]], b.by_reason, 'কোনো সন্দেহজনক ভিউ নেই 🎉') + '</div><div class="mg-sec"><b>সবচেয়ে সক্রিয় চিহ্নিত নেটওয়ার্ক (হ্যাশ)</b>' + A.table([['আইডি', function (r) { return '<code>' + MG.esc(r.ip) + '</code>'; }], ['সংখ্যা', function (r) { return r.n; }], ['সর্বশেষ', function (r) { return MG.ago(r.last); }]], b.top_ips, 'কিছু নেই') + '</div><p class="mg-help">কাঁচা IP কখনো সংরক্ষণ হয় না — শুধু লবণযুক্ত হ্যাশ।</p>';
    });
  };

  /* ---------- 12. weekly leaderboard ---------- */
  S.leaderboard = function (pane, ctx) {
    var base = new Date(); // list the last 8 completed Saturday-starting weeks (Dhaka)
    var dh = new Date(base.getTime() + 6 * 3600e3), dow = (dh.getUTCDay() + 1) % 7; // days since Saturday
    var cur = new Date(Date.UTC(dh.getUTCFullYear(), dh.getUTCMonth(), dh.getUTCDate() - dow)), weeks = [];
    for (var i = 1; i <= 8; i++) weeks.push(new Date(cur.getTime() - i * 7 * 864e5).toISOString().slice(0, 10));
    var wk = ctx.query.get('w') || weeks[0];
    return MG.sb.from('magazine_weekly_results').select('id,metric,rank,score,excluded,status,author:magazine_authors(display_name),writing:magazine_writings(title)').eq('week_start', wk).order('metric').order('rank').then(MG.ok).then(function (rows) {
      var drafts = rows.filter(function (r) { return r.status === 'draft'; }).length, pubd = rows.length - drafts;
      pane.innerHTML = head('🏆 Weekly Leaderboard') + '<div class="mg-tools"><select class="mg-in" id="w">' + weeks.map(function (w) { return '<option value="' + w + '"' + (w === wk ? ' selected' : '') + '>' + MG.date(w) + ' (শনিবার শুরু)</option>'; }).join('') + '</select>' +
        (pubd ? '<span class="mg-st published">প্রকাশিত</span>' : '<button class="mg-btn dark sm" id="comp">ফল গণনা (Compute)</button>' + (drafts ? '<button class="mg-btn primary sm" id="pub">প্রকাশ করুন</button>' : '')) + '</div>' +
        '<p class="mg-help">গণনা স্বয়ংক্রিয়ভাবে শুক্রবার রাতে হয় (pg_cron থাকলে)। এখানে ড্রাফট যাচাই করে সন্দেহজনক এন্ট্রি বাদ দিন, তারপর প্রকাশ করুন। প্রকাশের পর ফল স্থায়ী আর্কাইভে যায়, শীর্ষ ৩ জন সার্টিফিকেট ও ব্যাজ পায়।</p>' +
        A.table([['মেট্রিক', function (r) { return r.metric; }], ['#', function (r) { return r.rank; }], ['লেখক', function (r) { return MG.esc(r.author.display_name); }], ['লেখা', function (r) { return MG.esc(r.writing ? r.writing.title : '—'); }, 'w'], ['স্কোর', function (r) { return r.score; }], ['বাদ', function (r) { return r.excluded ? '<span class="mg-st rejected">' + r.excluded + '</span>' : '0'; }], ['', function (r) { return r.status === 'draft' ? '<button class="mg-btn ghost xs" data-rm="' + r.id + '">বাদ দিন</button>' : '✅'; }]], rows, 'এই সপ্তাহের কোনো ফল নেই — "ফল গণনা" চাপুন।');
      pane.querySelector('#w').onchange = function () { MG.go('/magazine/admin?s=leaderboard&w=' + this.value); };
      var c = pane.querySelector('#comp'); if (c) c.onclick = function () { c.disabled = true; A.run(MG.rpc('mg_compute_weekly', { p_week_start: wk }), 'গণনা সম্পন্ন'); };
      var p = pane.querySelector('#pub'); if (p) p.onclick = function () { MG.confirm('ফল প্রকাশ করবেন? প্রকাশের পর বদলানো যাবে না।', 'প্রকাশ করুন').then(function (y) { if (y) A.run(MG.rpc('mg_publish_weekly', { p_week_start: wk }), '🏆 ফল প্রকাশিত হয়েছে'); }); };
      A.act(pane, 'data-rm', function (id) { MG.confirm('এই এন্ট্রি তালিকা থেকে বাদ দেবেন?', 'বাদ দিন', true).then(function (y) { if (y) A.run(MG.rpc('mg_admin_remove_result', { p_id: id })); }); });
    });
  };

  /* ---------- 13. badges ---------- */
  S.badges = function (pane) {
    return MG.sb.from('magazine_badges').select('*').order('sort_order').then(MG.ok).then(function (rows) {
      var F = function (b) { b = b || {}; return [{ name: 'code', label: 'কোড (a-z0-9_)', value: b.code, required: true, max: 40 }, { name: 'name_bn', label: 'বাংলা নাম', value: b.name_bn, required: true }, { name: 'name_en', label: 'English name', value: b.name_en, required: true }, { name: 'description', label: 'বিবরণ', value: b.description, type: 'textarea', rows: 2 }, { name: 'icon', label: 'আইকন (emoji)', value: b.icon, max: 4 }, { name: 'color', label: 'রঙ (#RRGGBB)', value: b.color || '#0F3D3E', max: 7 }, { name: 'is_active', label: 'সক্রিয়', type: 'checkbox', text: 'সক্রিয়', value: b.is_active !== false }]; };
      function clean(v, edit) { if (!/^[a-z0-9_]{2,40}$/.test(v.code)) throw new Error('কোড সঠিক নয়'); if (!/^#[0-9A-Fa-f]{6}$/.test(v.color)) throw new Error('রঙ #RRGGBB হতে হবে'); v.icon = v.icon || null; v.description = v.description || null; if (!edit) v.kind = 'manual'; return v; }
      pane.innerHTML = head('🏅 Badges', '<button class="mg-btn primary sm" id="add">+ নতুন ব্যাজ</button>') + A.table([['', function (b) { return MG.badge(b); }], ['কোড', function (b) { return b.code; }], ['ধরন', function (b) { return b.kind; }], ['সক্রিয়', function (b) { return b.is_active ? '✅' : '—'; }], ['', function (b) { return '<button class="mg-btn ghost xs" data-e="' + b.id + '">সম্পাদনা</button>'; }]], rows) + '<p class="mg-help">auto ব্যাজ (new_author, loved_writer, rising_star, weekly_champion, annual_winner) স্বয়ংক্রিয়; manual ব্যাজ "Author Management → ব্যাজ" থেকে দিন। নিয়মের সংখ্যা Settings-এ।</p>';
      pane.querySelector('#add').onclick = function () { MG.ask('নতুন ব্যাজ', F(), 'যোগ করুন').then(function (v) { if (!v) return; try { clean(v); } catch (e) { return MG.fail(e); } A.run(MG.sb.from('magazine_badges').insert(v).then(MG.ok)); }); };
      A.act(pane, 'data-e', function (id) { var b = rows.filter(function (x) { return x.id === id; })[0]; MG.ask('ব্যাজ সম্পাদনা', F(b)).then(function (v) { if (!v) return; try { clean(v, true); } catch (e) { return MG.fail(e); } A.run(MG.sb.from('magazine_badges').update(v).eq('id', id).then(MG.ok)); }); });
    });
  };

  /* ---------- 14. certificate studio ---------- */
  S.certs = function (pane) {
    var T = MG.setting('certificate_template', {}) || {};
    return Promise.all([MG.sb.from('magazine_certificates').select('id,code,title,kind,meta,issued_at,author:magazine_authors(display_name)').order('issued_at', { ascending: false }).limit(60).then(MG.ok), A.authors('')]).then(function (d) {
      pane.innerHTML = head('📜 Certificate Studio', '<button class="mg-btn primary sm" id="iss">+ সার্টিফিকেট ইস্যু</button>') +
        '<form class="mg-card mg-form" id="tf"><b>টেমপ্লেট</b><div class="mg-grid2">' + [['heading', 'শিরোনাম'], ['org', 'প্রতিষ্ঠান'], ['college', 'কলেজ'], ['line', 'লাইন'], ['signatory1', 'স্বাক্ষর ১'], ['signatory2', 'স্বাক্ষর ২'], ['accent', 'অ্যাকসেন্ট রঙ'], ['dark', 'ডার্ক রঙ']].map(function (f) { return '<div class="mg-f"><label>' + f[1] + '</label><input name="' + f[0] + '" maxlength="80" value="' + MG.esc(T[f[0]] || '') + '"></div>'; }).join('') + '</div><div style="display:flex;gap:8px"><button type="button" class="mg-btn ghost" id="pv">প্রিভিউ</button><button class="mg-btn primary">সংরক্ষণ</button></div></form><div id="pvh" style="margin:12px 0"></div>' +
        A.table([['কোড', function (c) { return c.code; }], ['প্রাপক', function (c) { return MG.esc(c.author.display_name); }], ['শিরোনাম', function (c) { return MG.esc(c.title); }, 'w'], ['ধরন', function (c) { return c.kind; }], ['তারিখ', function (c) { return MG.date(c.issued_at); }], ['', function (c, i) { return '<button class="mg-btn ghost xs" data-v="' + i + '">দেখুন</button>'; }]], d[0], 'এখনো কোনো সার্টিফিকেট ইস্যু হয়নি।');
      var f = pane.querySelector('#tf');
      function tpl() { var o = {}; Array.prototype.forEach.call(f.elements, function (e) { if (e.name) o[e.name] = e.value.trim(); }); ['accent', 'dark'].forEach(function (k) { if (!/^#[0-9A-Fa-f]{6}$/.test(o[k])) throw new Error('রঙ #RRGGBB হতে হবে'); }); return o; }
      pane.querySelector('#pv').onclick = function () { try { MG.settings.certificate_template = tpl(); } catch (e) { return MG.fail(e); } MG.certCanvas({ code: 'PREVIEW000', title: 'Sample Achievement', issued_at: new Date(), meta: {} }, 'Sample Name').then(function (cv) { var h = pane.querySelector('#pvh'); h.innerHTML = ''; h.appendChild(cv); }); };
      f.onsubmit = function (e) { e.preventDefault(); try { var o = tpl(); A.setSetting('certificate_template', o).then(function () { MG.settings.certificate_template = o; MG.toast('সংরক্ষিত'); }).catch(MG.fail); } catch (x) { MG.fail(x); } };
      A.act(pane, 'data-v', function (i) { MG.certView(d[0][+i], d[0][+i].author.display_name); });
      pane.querySelector('#iss').onclick = function () {
        MG.ask('সার্টিফিকেট ইস্যু', [{ name: 'a', label: 'লেখক', type: 'select', options: d[1].map(function (a) { return [a.id, a.display_name + (a.department ? ' — ' + a.department : '')]; }), required: true }, { name: 'title', label: 'কীসের জন্য (শিরোনাম)', required: true, max: 160 }, { name: 'kind', label: 'ধরন', type: 'select', options: [['custom', 'Custom'], ['participation', 'Participation'], ['jury', 'Jury'], ['weekly', 'Weekly'], ['award', 'Award']] }, { name: 'note', label: 'নোট (সার্টিফিকেটে ছাপা হবে, ঐচ্ছিক)', max: 120 }], 'ইস্যু করুন').then(function (v) {
          if (!v) return; if (v.title.length < 3) return MG.toast('শিরোনাম কমপক্ষে ৩ অক্ষর', true);
          A.run(MG.rpc('mg_admin_issue_certificate', { p_author: v.a, p_title: v.title, p_kind: v.kind, p_writing: null, p_meta: v.note ? { note: v.note } : {} }), 'ইস্যু হয়েছে');
        });
      };
    });
  };

  /* ---------- 15. jury management ---------- */
  S.jury = function (pane) {
    return MG.sb.from('magazine_jury_members').select('*').order('created_at').then(MG.ok).then(function (rows) {
      pane.innerHTML = head('⚖️ Jury Management', '<button class="mg-btn primary sm" id="add">+ জুরি সদস্য</button>') + A.table([['নাম', function (j) { return '<b>' + MG.esc(j.display_name) + '</b>'; }], ['পদবি', function (j) { return MG.esc(j.designation || ''); }], ['বিভাগ', function (j) { return MG.esc(j.department || ''); }], ['সক্রিয়', function (j) { return j.is_active ? '✅' : '—'; }], ['', function (j) { return '<div class="ac"><button class="mg-btn ghost xs" data-t="' + j.id + '|' + (j.is_active ? 0 : 1) + '">' + (j.is_active ? 'নিষ্ক্রিয়' : 'সক্রিয়') + '</button><button class="mg-btn ghost xs" data-x="' + j.id + '">সরান</button></div>'; }]], rows, 'এখনো কোনো জুরি সদস্য নেই।') + '<p class="mg-help">শিক্ষক আগে Hub-এ রেজিস্টার করে থাকতে হবে — তার ইমেইল দিয়ে খুঁজে যোগ করুন।</p>';
      pane.querySelector('#add').onclick = function () {
        MG.ask('জুরি সদস্য যোগ করুন', [{ name: 'email', label: 'ইমেইল (Hub অ্যাকাউন্টের)', type: 'email', required: true }, { name: 'designation', label: 'পদবি', max: 80, placeholder: 'Assistant Professor' }, { name: 'department', label: 'বিভাগ', max: 80 }], 'খুঁজে যোগ করুন').then(function (v) {
          if (!v) return;
          MG.rpc('mg_admin_find_user', { p_email: v.email }).then(function (r) {
            var u = (r || [])[0]; if (!u) throw new Error('এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি');
            return MG.sb.from('magazine_jury_members').insert({ user_id: u.id, display_name: u.full_name || v.email.split('@')[0], designation: v.designation || null, department: v.department || null, added_by: MG.uid() }).then(MG.ok);
          }).then(function () { MG.toast('জুরি সদস্য যোগ হয়েছে'); MG.render(); }).catch(function (x) { MG.toast(/duplicate|unique/i.test(x.message || '') ? 'ইনি আগেই জুরি সদস্য' : MG.err(x), true); });
        });
      };
      A.act(pane, 'data-t', function (v) { var p = v.split('|'); A.run(MG.sb.from('magazine_jury_members').update({ is_active: p[1] === '1' }).eq('id', p[0]).then(MG.ok)); });
      A.act(pane, 'data-x', function (id) { MG.confirm('জুরি সদস্যকে সরাবেন? তার দেওয়া স্কোরও মুছে যাবে।', 'সরান', true).then(function (y) { if (y) A.run(MG.sb.from('magazine_jury_members').delete().eq('id', id).then(MG.ok)); }); });
    });
  };

  /* ---------- 16. nominations ---------- */
  S.nominations = function (pane) {
    return Promise.all([
      MG.sb.from('magazine_nominations').select('id,status,source,private_note,created_at,category:magazine_award_categories(name_bn,award:magazine_awards(year)),author:magazine_authors(display_name),writing:magazine_writings(title)').order('created_at', { ascending: false }).limit(150).then(MG.ok),
      MG.sb.from('magazine_award_categories').select('id,name_bn,award:magazine_awards(year,status)').order('sort_order').then(MG.ok),
      MG.sb.from('magazine_writings').select('id,title').eq('status', 'published').order('published_at', { ascending: false }).limit(150).then(MG.ok)
    ]).then(function (d) {
      var open = d[1].filter(function (c) { return c.award && ['nominations_open', 'voting', 'judging'].indexOf(c.award.status) >= 0; });
      pane.innerHTML = head('🎯 Nominations', open.length ? '<button class="mg-btn primary sm" id="add">+ মনোনয়ন</button>' : '') + (open.length ? '' : '<div class="mg-note">মনোনয়ন যোগ করতে "Annual Awards" থেকে পুরস্কারের অবস্থা nominations_open করুন।</div>') +
        A.table([['বছর', function (n) { return n.category && n.category.award ? n.category.award.year : ''; }], ['বিভাগ', function (n) { return MG.esc(n.category ? n.category.name_bn : ''); }], ['লেখক', function (n) { return MG.esc(n.author.display_name); }], ['লেখা', function (n) { return MG.esc(n.writing ? n.writing.title : '—'); }, 'w'], ['অবস্থা', function (n) { return '<span class="mg-st">' + n.status + '</span>'; }], ['নোট (ব্যক্তিগত)', function (n) { return MG.esc(n.private_note || ''); }, 'w'], ['', function (n) { return '<div class="ac"><button class="mg-btn ghost xs" data-s="' + n.id + '|shortlisted">Shortlist</button><button class="mg-btn ghost xs" data-s="' + n.id + '|rejected">বাদ</button><button class="mg-btn ghost xs" data-x="' + n.id + '">মুছুন</button></div>'; }]], d[0], 'এখনো কোনো মনোনয়ন নেই।');
      var add = pane.querySelector('#add');
      if (add) add.onclick = function () { MG.ask('মনোনয়ন যোগ', [{ name: 'c', label: 'বিভাগ', type: 'select', options: open.map(function (c) { return [c.id, c.award.year + ' — ' + c.name_bn]; }), required: true }, { name: 'w', label: 'লেখা', type: 'select', options: d[2].map(function (w) { return [w.id, w.title]; }), required: true }, { name: 'n', label: 'নোট', max: 300 }], 'যোগ করুন').then(function (v) { if (v) A.run(MG.rpc('mg_jury_set_nomination', { p_writing: v.w, p_category: v.c, p_action: 'nominate', p_note: v.n || null }), 'মনোনীত হয়েছে'); }); };
      A.act(pane, 'data-s', function (v) { var p = v.split('|'); A.run(MG.sb.from('magazine_nominations').update({ status: p[1] }).eq('id', p[0]).then(MG.ok)); });
      A.act(pane, 'data-x', function (id) { MG.confirm('মনোনয়ন মুছবেন?', 'মুছুন', true).then(function (y) { if (y) A.run(MG.sb.from('magazine_nominations').delete().eq('id', id).then(MG.ok)); }); });
    });
  };

  /* ---------- 17. annual awards ---------- */
  var ASTAT = ['upcoming', 'nominations_open', 'voting', 'judging', 'closed', 'announced'];
  S.awards = function (pane, ctx) {
    return MG.sb.from('magazine_awards').select('*').order('year', { ascending: false }).then(MG.ok).then(function (aws) {
      var sel = ctx.query.get('a') || (aws[0] && aws[0].id), aw = aws.filter(function (x) { return x.id === sel; })[0];
      pane.innerHTML = head('🥇 Annual Awards', '<button class="mg-btn primary sm" id="add">+ নতুন বছর</button>') + (aws.length ? '<div class="mg-tools"><select class="mg-in" id="as">' + aws.map(function (a) { return '<option value="' + a.id + '"' + (a.id === sel ? ' selected' : '') + '>' + a.year + ' — ' + MG.esc(a.title) + '</option>'; }).join('') + '</select></div>' : MG.empty('এখনো কোনো পুরস্কার তৈরি হয়নি। "নতুন বছর" দিয়ে ৮টি বিভাগসহ তৈরি করুন।')) + '<div id="aw"></div>';
      pane.querySelector('#add').onclick = function () {
        MG.ask('নতুন বার্ষিক পুরস্কার', [{ name: 'year', label: 'সাল', type: 'number', value: new Date().getFullYear(), min: 2020, required: true }, { name: 'title', label: 'শিরোনাম', value: 'Rajendra Literary Awards', max: 100 }, { name: 'nd', label: 'মনোনয়নের শেষ সময়', type: 'datetime-local' }, { name: 'vd', label: 'ভোটিং শেষ', type: 'datetime-local' }, { name: 'cd', label: 'অনুষ্ঠানের সময়', type: 'datetime-local' }], 'তৈরি করুন').then(function (v) {
          if (!v) return; function iso(x) { return x ? new Date(x).toISOString() : null; }
          A.run(MG.rpc('mg_admin_create_award', { p_year: v.year, p_title: v.title + ' ' + v.year, p_nomination_deadline: iso(v.nd), p_voting_deadline: iso(v.vd), p_ceremony_at: iso(v.cd) }), 'পুরস্কার তৈরি হয়েছে');
        });
      };
      if (!aw) return;
      pane.querySelector('#as').onchange = function () { MG.go('/magazine/admin?s=awards&a=' + this.value); };
      return MG.rpc('mg_award_standings', { p_award: aw.id }).then(function (st) {
        return MG.sb.from('magazine_award_winners').select('id,rank,is_published,citation,award_category_id,nomination_id,author:magazine_authors(display_name)').in('award_category_id', st.map(function (x) { return x.category_id; }).filter(function (v, i, a) { return a.indexOf(v) === i; })).then(MG.ok).then(function (wins) { return [st, wins]; });
      }).then(function (r) {
        var st = r[0], wins = r[1], host = pane.querySelector('#aw'), pubd = wins.some(function (w) { return w.is_published; });
        host.innerHTML = '<div class="mg-card"><div class="mg-tools"><label class="mg-help">অবস্থা</label><select class="mg-in" id="stt">' + ASTAT.map(function (s) { return '<option' + (s === aw.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select><button class="mg-btn ghost sm" id="dt">সময়সূচি</button><button class="mg-btn primary sm" id="pw"' + (wins.length ? '' : ' disabled') + '>বিজয়ীদের প্রকাশ</button></div><p class="mg-help">People\'s Choice = পাঠকের বৈধ লাভ (লেখকের নিজের বাদ); Jury = জুরির স্কোরের গড়। দুটি আলাদা।</p></div>' +
          A.table([['বিভাগ', function (x) { return x.category_code; }], ['লেখক', function (x) { return MG.esc(x.author_name); }], ['লেখা', function (x) { return MG.esc(x.writing_title || '—'); }, 'w'], ['People', function (x) { return x.people_score; }], ['Jury avg', function (x) { return x.jury_avg == null ? '—' : x.jury_avg + ' (' + x.jury_count + ')'; }], ['', function (x) { var w = wins.filter(function (y) { return y.nomination_id === x.nomination_id; })[0]; return w ? '<span class="mg-st published">#' + w.rank + (w.is_published ? ' প্রকাশিত' : ' ড্রাফট') + '</span>' : '<button class="mg-btn dark xs" data-w="' + x.category_id + '|' + x.nomination_id + '">বিজয়ী করুন</button>'; }]], st, 'কোনো মনোনয়ন নেই — Nominations থেকে যোগ করুন।');
        host.querySelector('#stt').onchange = function () { A.run(MG.sb.from('magazine_awards').update({ status: this.value }).eq('id', aw.id).then(MG.ok), 'অবস্থা বদলেছে'); };
        host.querySelector('#dt').onclick = function () {
          function loc(x) { return x ? new Date(new Date(x).getTime() - new Date(x).getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : ''; }
          MG.ask('সময়সূচি', [{ name: 'nd', label: 'মনোনয়নের শেষ', type: 'datetime-local', value: loc(aw.nomination_deadline) }, { name: 'vd', label: 'ভোটিং শেষ', type: 'datetime-local', value: loc(aw.voting_deadline) }, { name: 'cd', label: 'অনুষ্ঠান', type: 'datetime-local', value: loc(aw.ceremony_at) }, { name: 'cv', label: 'স্থান', value: aw.ceremony_venue, max: 120 }, { name: 'cn', label: 'নোট', type: 'textarea', value: aw.ceremony_note, rows: 2, max: 400 }]).then(function (v) { if (!v) return; function iso(x) { return x ? new Date(x).toISOString() : null; } A.run(MG.sb.from('magazine_awards').update({ nomination_deadline: iso(v.nd), voting_deadline: iso(v.vd), ceremony_at: iso(v.cd), ceremony_venue: v.cv || null, ceremony_note: v.cn || null }).eq('id', aw.id).then(MG.ok)); });
        };
        host.querySelector('#pw').onclick = function () { MG.confirm('বিজয়ীদের প্রকাশ করবেন? সার্টিফিকেট ও ব্যাজ যাবে, পুরস্কারের অবস্থা "announced" হবে।', 'প্রকাশ করুন').then(function (y) { if (y) A.run(MG.rpc('mg_admin_publish_winners', { p_award: aw.id }), '🏆 বিজয়ীদের প্রকাশ করা হয়েছে'); }); };
        A.act(host, 'data-w', function (v) { var p = v.split('|'); MG.ask('বিজয়ী নির্বাচন', [{ name: 'rank', label: 'স্থান', type: 'select', options: [[1, '১ম (বিজয়ী)'], [2, '২য়'], [3, '৩য়']] }, { name: 'cit', label: 'প্রশস্তি (citation)', type: 'textarea', rows: 2, max: 300 }]).then(function (x) { if (x) A.run(MG.rpc('mg_admin_set_winner', { p_category: p[0], p_nomination: p[1], p_rank: +x.rank, p_citation: x.cit || null }), 'বিজয়ী ঠিক হয়েছে (প্রকাশ বাকি)'); }); });
        if (pubd) host.insertAdjacentHTML('afterbegin', '<div class="mg-note">কিছু ফল ইতিমধ্যে প্রকাশিত।</div>');
      });
    });
  };

  /* ---------- 18. hall of fame ---------- */
  S.hof = function (pane) {
    return MG.sb.from('magazine_award_winners').select('id,rank,is_published,citation,announced_at,author:magazine_authors(display_name),category:magazine_award_categories(name_bn,award:magazine_awards(year))').order('created_at', { ascending: false }).then(MG.ok).then(function (rows) {
      pane.innerHTML = head('🏛 Hall of Fame') + '<p class="mg-help">প্রকাশিত বিজয়ীরা স্বয়ংক্রিয়ভাবে <a href="/magazine/hall-of-fame" data-link>পাবলিক Hall of Fame</a>-এ থাকে। ড্রাফট বিজয়ী এখান থেকে সরানো যায়।</p>' + A.table([['বছর', function (w) { return w.category.award.year; }], ['বিভাগ', function (w) { return MG.esc(w.category.name_bn); }], ['#', function (w) { return w.rank; }], ['লেখক', function (w) { return MG.esc(w.author.display_name); }], ['প্রশস্তি', function (w) { return MG.esc(w.citation || ''); }, 'w'], ['অবস্থা', function (w) { return w.is_published ? '<span class="mg-st published">প্রকাশিত</span>' : '<span class="mg-st draft">ড্রাফট</span>'; }], ['', function (w) { return w.is_published ? '' : '<button class="mg-btn ghost xs" data-x="' + w.id + '">সরান</button>'; }]], rows, 'এখনো কোনো বিজয়ী নেই।');
      A.act(pane, 'data-x', function (id) { A.run(MG.sb.from('magazine_award_winners').delete().eq('id', id).eq('is_published', false).then(MG.ok)); });
    });
  };

  /* ---------- 19. reports + CSV export ---------- */
  S.reports = function (pane, ctx) {
    var st = ctx.query.get('st') || 'open';
    var q = MG.sb.from('magazine_reports').select('id,target_type,target_id,reason,details,status,created_at').order('created_at', { ascending: false }).limit(100); if (st !== 'all') q = q.eq('status', st);
    return q.then(MG.ok).then(function (rows) {
      pane.innerHTML = head('🚩 Reports & Export') + '<div class="mg-card"><b>CSV এক্সপোর্ট</b><div class="mg-tools" style="margin-top:8px"><button class="mg-btn dark sm" data-ex="writings">লেখার পরিসংখ্যান</button><button class="mg-btn dark sm" data-ex="authors">লেখক তালিকা</button><button class="mg-btn dark sm" data-ex="weekly">লিডারবোর্ড ফল</button></div></div>' +
        '<div class="mg-tabs" style="margin-top:14px">' + ['open', 'resolved', 'dismissed', 'all'].map(function (s) { return '<a class="' + (s === st ? 'on' : '') + '" href="/magazine/admin?s=reports&st=' + s + '" data-link>' + s + '</a>'; }).join('') + '</div>' +
        A.table([['ধরন', function (r) { return r.target_type; }], ['কারণ', function (r) { return MG.esc(r.reason); }], ['বিস্তারিত', function (r) { return MG.esc(r.details || ''); }, 'w'], ['অবস্থা', function (r) { return r.status; }], ['তারিখ', function (r) { return MG.ago(r.created_at); }], ['', function (r) { return '<div class="ac"><button class="mg-btn ghost xs" data-go="' + r.target_type + '|' + r.target_id + '">দেখুন</button>' + (r.status === 'open' ? '<button class="mg-btn dark xs" data-r="' + r.id + '|resolved">সমাধান</button><button class="mg-btn ghost xs" data-r="' + r.id + '|dismissed">খারিজ</button>' : '') + '</div>'; }]], rows, 'কোনো রিপোর্ট নেই।');
      A.act(pane, 'data-r', function (v) { var p = v.split('|'); A.run(MG.sb.from('magazine_reports').update({ status: p[1], resolved_by: MG.uid(), resolved_at: new Date().toISOString() }).eq('id', p[0]).then(MG.ok)); });
      A.act(pane, 'data-go', function (v) {
        var p = v.split('|');
        if (p[0] === 'writing') return MG.sb.from('magazine_writings').select('slug').eq('id', p[1]).maybeSingle().then(MG.ok).then(function (w) { if (w) MG.go('/magazine/story/' + w.slug); else MG.toast('লেখাটি আর নেই', true); }).catch(MG.fail);
        if (p[0] === 'comment') return MG.go('/magazine/admin?s=comments&st=all');
        if (p[0] === 'author') return MG.go('/magazine/admin?s=authors'); MG.toast('এই ধরনের লিংক নেই');
      });
      A.act(pane, 'data-ex', function (k) {
        var p = k === 'writings' ? MG.sb.from('magazine_writings').select('title,status,language,published_at,views_count,unique_readers,loves_count,comments_count,compliments_count,author:magazine_authors(display_name)').order('published_at', { ascending: false, nullsFirst: false }).limit(5000).then(MG.ok).then(function (r) { return r.map(function (x) { var a = x.author; delete x.author; x.author = a && a.display_name; return x; }); })
          : k === 'authors' ? A.authors('').then(function (r) { return r.map(function (x) { return { name: x.display_name, department: x.department, session: x.session, kind: x.kind, blocked: x.is_blocked, writings: x.writings_count, views: x.total_views, loves: x.total_loves, comments: x.total_comments, compliments: x.total_compliments }; }); })
            : MG.sb.from('magazine_weekly_results').select('week_start,metric,rank,score,excluded,status,author:magazine_authors(display_name)').order('week_start', { ascending: false }).limit(5000).then(MG.ok).then(function (r) { return r.map(function (x) { return { week_start: x.week_start, metric: x.metric, rank: x.rank, score: x.score, excluded: x.excluded, status: x.status, author: x.author && x.author.display_name }; }); });
        p.then(function (rows) { A.csv('magazine-' + k + '-' + new Date().toISOString().slice(0, 10) + '.csv', rows); }).catch(MG.fail);
      });
    });
  };

  /* ---------- 20. settings ---------- */
  S.settings = function (pane) {
    var site = MG.setting('site', {}) || {}, mod = MG.setting('moderation', {}) || {}, br = MG.setting('badge_rules', {}) || {}, lb = MG.setting('leaderboard', {}) || {};
    function n(name, label, v, min, max) { return '<div class="mg-f"><label>' + label + '</label><input type="number" name="' + name + '" value="' + MG.esc(v) + '" min="' + min + '" max="' + max + '"></div>'; }
    pane.innerHTML = head('⚙️ Settings') + '<form class="mg-card mg-form" id="sf" novalidate><div class="mg-f"><label>ট্যাগলাইন</label><input name="tagline" maxlength="80" value="' + MG.esc(site.tagline || 'Every Voice Has a Story.') + '"></div><div class="mg-grid2">' + n('latest_page_size', 'Latest Stories প্রতি পেজে', site.latest_page_size || 12, 4, 30) + n('featured_limit', 'Featured সংখ্যা', site.featured_limit || 4, 1, 12) + n('trending_days', 'Trending দিন', site.trending_days || 7, 1, 30) + n('writers_limit', 'Writers to Discover সংখ্যা', site.writers_limit || 6, 3, 12) + '</div>' +
      '<div class="mg-grid2"><div class="mg-f"><label>মন্তব্য মডারেশন</label><select name="mc"><option value="guests_pending"' + (mod.comments !== 'all_pending' ? ' selected' : '') + '>অতিথি → অনুমোদন লাগবে</option><option value="all_pending"' + (mod.comments === 'all_pending' ? ' selected' : '') + '>সবার → অনুমোদন লাগবে</option></select></div><div class="mg-f"><label>প্রশংসা মডারেশন</label><select name="mp"><option value="guests_pending"' + (mod.compliments !== 'all_pending' ? ' selected' : '') + '>অতিথি → অনুমোদন লাগবে</option><option value="all_pending"' + (mod.compliments === 'all_pending' ? ' selected' : '') + '>সবার → অনুমোদন লাগবে</option></select></div>' + n('ml', 'মন্তব্যে সর্বোচ্চ লিংক', mod.max_links_per_comment == null ? 1 : mod.max_links_per_comment, 0, 5) + '</div>' +
      '<div class="mg-grid2">' + n('lw', 'Loved Writer ব্যাজ: মোট লাভ', br.loved_writer_loves || 50, 1, 100000) + n('rs', 'Rising Star: ১৪ দিনে ভিউ', br.rising_star_views14 || 100, 1, 100000) + n('bl', 'সন্দেহজনক bulk-লাভ সীমা (সাপ্তাহিক)', lb.bulk_lover_threshold || 40, 5, 1000) + '</div><div class="mg-err" hidden></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="mg-btn primary">সংরক্ষণ</button><button type="button" class="mg-btn ghost" id="rc">সব কাউন্টার পুনর্গণনা</button></div></form>';
    var f = pane.querySelector('#sf');
    f.onsubmit = function (e) {
      e.preventDefault(); var er = f.querySelector('.mg-err');
      var vals = ['latest_page_size', 'featured_limit', 'trending_days', 'writers_limit', 'ml', 'lw', 'rs', 'bl'].every(function (k) { var el = f.elements[k], v = +el.value; return Number.isInteger(v) && v >= +el.min && v <= +el.max; });
      if (!vals) { er.textContent = 'সংখ্যাগুলো অনুমোদিত সীমার মধ্যে দিন'; er.hidden = false; return; } er.hidden = true;
      var tag = f.tagline.value.trim() || 'Every Voice Has a Story.';
      Promise.all([
        A.setSetting('site', { tagline: tag, latest_page_size: +f.latest_page_size.value, featured_limit: +f.featured_limit.value, trending_days: +f.trending_days.value, writers_limit: +f.writers_limit.value }),
        A.setSetting('moderation', { comments: f.mc.value, compliments: f.mp.value, max_links_per_comment: +f.ml.value }),
        A.setSetting('badge_rules', { loved_writer_loves: +f.lw.value, rising_star_views14: +f.rs.value }),
        A.setSetting('leaderboard', { bulk_lover_threshold: +f.bl.value })
      ]).then(function () { MG.toast('সংরক্ষিত হয়েছে'); }).catch(MG.fail);
    };
    pane.querySelector('#rc').onclick = function () { MG.confirm('সব লেখা ও লেখকের কাউন্টার ডেটা থেকে নতুন করে গণনা করবেন?', 'গণনা করুন').then(function (y) { if (y) MG.rpc('mg_admin_recount_all').then(function (c) { MG.toast(c + 'টি লেখা পুনর্গণনা হয়েছে'); }).catch(MG.fail); }); };
  };
})();
