/* ===== LIB :: কেন্দ্রীয় লাইব্রেরি =====
   সব বিভাগের বই এক জায়গায়, কে যুক্ত করেছেন তার নামসহ। লগইন করা যে কেউ লিংক দিয়ে বই যুক্ত করতে পারেন;
   প্রতিনিধি/অ্যাডমিন সরাসরি PDF আপলোড করতে পারেন। */
(function () {
  if (!window.DZ || !window.VW) return;
  var Z = DZ, esc = Z.esc, bn = Z.bn;
  var S = { q: '', type: '', dept: '', items: [], loaded: false, last: 0 };
  var TYPES = ['বই', 'নোট', 'সিলেবাস', 'প্রশ্নপত্র', 'সাজেশন', 'অন্যান্য'];

  function myName() { var m = window.stuMe && window.stuMe(); return (m && m.n) || (window.HubAuth && HubAuth.profile() && HubAuth.profile().full_name) || ''; }
  function dn(d) { return d ? Z.dname(d) : 'সবার জন্য'; }
  function date(s) { if (!s) return ''; var d = new Date(s); return isNaN(d) ? '' : bn(d.getDate()) + '/' + bn(d.getMonth() + 1) + '/' + bn(d.getFullYear()); }
  function find(id) { for (var i = 0; i < S.items.length; i++) if (String(S.items[i].id) === String(id)) return S.items[i]; }

  function load() {
    var c = Z.jget('rsh_lib', null); if (c && !S.items.length) { S.items = c; }
    return Z.rest('resources?select=*&order=created_at.desc&limit=1000').then(function (rows) {
      S.items = (rows || []).map(Z.norm); S.loaded = true; Z.jset('rsh_lib', S.items.slice(0, 300)); draw();
    }).catch(function () { S.loaded = true; draw(); });
  }
  function reload() { if (document.getElementById('lbw')) load(); else { Z.jset('rsh_lib', null); S.items = []; } }

  function filtered() {
    var q = S.q.trim().toLowerCase();
    return S.items.filter(function (x) {
      return (!S.type || x.type === S.type) && (!S.dept || (S.dept === '_all' ? !x.dept : x.dept === S.dept)) &&
        (!q || (x.t + ' ' + x.a + ' ' + x.by + ' ' + x.type + ' ' + x.yr + ' ' + dn(x.dept)).toLowerCase().indexOf(q) >= 0);
    });
  }
  function shelf(list, cls) { return '<div class="lb-shelf ' + (cls || '') + '">' + list.map(function (x) { return Z.bookHTML(x, 1); }).join('') + '</div>'; }

  function draw() {
    var w = document.getElementById('lbw'); if (!w) return;
    var all = S.items, mine = Z.myDept(), people = {}; all.forEach(function (x) { if (x.by) people[x.by] = 1; });
    var depts = {}; all.forEach(function (x) { depts[x.dept || ''] = 1; });
    var h = '<div class="lb-hero"><div><h2>📚 লাইব্রেরি</h2><p>সব বিভাগের বই, নোট ও প্রশ্ন — এক জায়গায়</p></div><div class="lb-st"><span><b>' + bn(all.length) + '</b>বই</span><span><b>' + bn(Object.keys(depts).length) + '</b>বিভাগ</span><span><b>' + bn(Object.keys(people).length) + '</b>দাতা</span></div></div>';
    h += '<div class="lb-bar"><input id="lbq" type="search" placeholder="🔍 বই, লেখক বা যুক্তকারীর নাম…" value="' + esc(S.q) + '"><button type="button" class="lb-add" id="lba">➕ বই যুক্ত করুন</button></div>';
    h += '<div class="lb-chips"><select id="lbd" aria-label="বিভাগ"><option value="">সব বিভাগ</option><option value="_all"' + (S.dept === '_all' ? ' selected' : '') + '>সবার জন্য</option>' + Z.depts().map(function (d) { return '<option value="' + esc(d) + '"' + (S.dept === d ? ' selected' : '') + '>' + esc(Z.dname(d)) + '</option>'; }).join('') + '</select>' +
      '<button type="button" data-t=""' + (!S.type ? ' class="on"' : '') + '>সব</button>' + TYPES.map(function (t) { return '<button type="button" data-t="' + t + '"' + (S.type === t ? ' class="on"' : '') + '>' + t + '</button>'; }).join('') + (mine ? '<button type="button" data-m="1">🎓 আমার বিভাগ</button>' : '') + '</div>';
    var last = Z.jget('rsh_rd_last', null);
    if (last && last.u && !S.q && !S.type && !S.dept) h += '<button type="button" class="lb-resume" id="lbr"><span>📖</span><div><b>পড়া চালিয়ে যান</b><small>' + esc(last.t) + ' · পেজ ' + bn(window.RD ? RD.resume(last.u) : 1) + '</small></div><em>›</em></button>';
    if (!S.loaded && !all.length) h += '<p class="lb-empty">লোড হচ্ছে…</p>';
    else if (!all.length) h += '<div class="lb-empty">এখনো কোনো বই নেই।<br>প্রথম বইটি আপনিই যুক্ত করুন! 🙌</div>';
    else if (S.q || S.type || S.dept) {
      var f = filtered();
      h += '<div class="lb-sec"><h3>ফলাফল <small>' + bn(f.length) + ' টি</small></h3></div>' + (f.length ? shelf(f, 'wrap') : '<p class="lb-empty">কিছু পাওয়া যায়নি।</p>');
    } else {
      h += '<div class="lb-sec"><h3>🆕 সদ্য যুক্ত</h3></div>' + shelf(all.slice(0, 14));
      var by = {}; all.forEach(function (x) { (by[x.dept || ''] = by[x.dept || ''] || []).push(x); });
      Object.keys(by).sort(function (a, b) { return (a === mine ? -1 : b === mine ? 1 : by[b].length - by[a].length); }).forEach(function (d) {
        h += '<div class="lb-sec"><h3>' + (d === mine ? '🎓 ' : '') + esc(dn(d)) + ' <small>' + bn(by[d].length) + ' টি</small></h3>' + (by[d].length > 8 ? '<button type="button" class="lb-more" data-d="' + esc(d || '_all') + '">সব দেখুন ›</button>' : '') + '</div>' + shelf(by[d].slice(0, 12));
      });
    }
    var keep = document.activeElement && document.activeElement.id === 'lbq', pos = keep ? document.activeElement.selectionStart : 0;
    w.innerHTML = h;
    if (keep) { var q = document.getElementById('lbq'); q.focus(); try { q.setSelectionRange(pos, pos); } catch (e) {} }
  }

  function bind(w) {
    w.addEventListener('input', function (e) { if (e.target.id === 'lbq') { S.q = e.target.value; draw(); } });
    w.addEventListener('change', function (e) { if (e.target.id === 'lbd') { S.dept = e.target.value; draw(); } });
    w.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return;
      if (t.id === 'lba') return addForm();
      if (t.id === 'lbr') { var l = Z.jget('rsh_rd_last', null); if (l) RD.open(l); return; }
      if (t.classList.contains('bs-book')) return sheet(find(t.dataset.id));
      if (t.dataset.t != null && t.parentNode.className === 'lb-chips') { S.type = t.dataset.t; draw(); }
      else if (t.dataset.m) { S.dept = Z.myDept(); draw(); }
      else if (t.dataset.d) { S.dept = t.dataset.d; draw(); }
    });
  }

  /* ---------- modal helpers ---------- */
  var md = null;
  function modal(html, cls) {
    closeModal(); md = document.createElement('div'); md.className = 'lb-md'; md.innerHTML = '<div class="lb-card ' + (cls || '') + '" role="dialog">' + html + '</div>';
    md.addEventListener('mousedown', function (e) { if (e.target === md) closeModal(); });
    document.body.appendChild(md); return md.firstChild;
  }
  function closeModal() { if (md) { md.remove(); md = null; } }

  /* ---------- বইয়ের বিবরণ ---------- */
  function sheet(x) {
    if (!x) return;
    var k = window.RD ? RD.kind(x.u) : '', saved = Z.savedHas(x.id), can = Z.can(x);
    var c = modal('<button type="button" class="lb-x" data-a="x" aria-label="বন্ধ">✕</button><div class="lb-bk"><div class="lb-cv" style="--x:' + Z.COL[Z.hash(x.t || '') % Z.COL.length][0] + ';--y:' + Z.COL[Z.hash(x.t || '') % Z.COL.length][1] + '"><i>' + (Z.TICO[x.type] || '📎') + '</i><small>' + esc(x.type) + '</small></div><div class="lb-in"><h3>' + esc(x.t) + '</h3>' +
      (x.a ? '<p>✍️ ' + esc(x.a) + '</p>' : '') + '<p>🏛️ ' + esc(dn(x.dept)) + (x.yr ? ' · ' + esc(x.yr) : '') + '</p>' +
      '<p class="lb-by">👤 যুক্ত করেছেন: <b>' + esc(x.by || 'প্রতিনিধি / অ্যাডমিন') + '</b>' + (x.at ? ' · ' + date(x.at) : '') + '</p></div></div>' +
      '<div class="lb-acts"><button type="button" class="lb-pri" data-a="read">' + (k ? '📖 পড়ুন' : '🔗 খুলুন') + '</button><button type="button" data-a="save">' + (saved ? '✓ আমার শেলফে আছে — সরান' : '➕ আমার শেলফে রাখুন') + '</button><a href="' + esc(x.u) + '" target="_blank" rel="noopener">↗ মূল লিংক</a>' + (can ? '<button type="button" class="lb-del" data-a="del">🗑 মুছুন</button>' : '') + '</div>');
    c.onclick = function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return; var a = b.dataset.a;
      if (a === 'x') closeModal();
      else if (a === 'read') { Z.jset('rsh_rd_last', { t: x.t, u: x.u }); closeModal(); RD.open(x); draw(); }
      else if (a === 'save') { Z.toggleSave(x); setTimeout(function () { closeModal(); sheet(x); }, 400); }
      else if (a === 'del') { if (!confirm('বইটি মুছে ফেলবেন?')) return; HUBDB.delResource(x.id).then(function () { return HUBDB.delResourceFile(x.u); }).then(function () { Z.toast('মুছে ফেলা হয়েছে'); closeModal(); reload(); }, function () { Z.toast('মুছতে পারেননি — অনুমতি নেই'); }); }
    };
  }

  /* ---------- বই যুক্ত করুন ---------- */
  function addForm() {
    if (!(window.HubAuth && HubAuth.user())) { Z.toast('বই যুক্ত করতে আগে লগইন করুন'); HubAuth.open(); return; }
    var md0 = Z.myDept();
    var c = modal('<button type="button" class="lb-x" data-a="x" aria-label="বন্ধ">✕</button><h3>➕ লাইব্রেরিতে বই যুক্ত করুন</h3><p class="lb-hint">আপনার নামসহ বইটি সবাই দেখতে পাবে। অনেক ধন্যবাদ! 💙</p>' +
      '<div class="lb-g"><label>ধরন<select id="lft">' + TYPES.map(function (t) { return '<option>' + t + '</option>'; }).join('') + '</select></label><label>বিভাগ<select id="lfd"><option value="">সবার জন্য</option>' + Z.depts().map(function (d) { return '<option value="' + esc(d) + '"' + (d === md0 ? ' selected' : '') + '>' + esc(Z.dname(d)) + '</option>'; }).join('') + '</select></label></div>' +
      '<label>বইয়ের নাম<input id="lfn" maxlength="140" placeholder="যেমন: Hamlet — সহায়ক নোট"></label><div class="lb-g"><label>লেখক (ঐচ্ছিক)<input id="lfa"></label><label>বর্ষ (ঐচ্ছিক)<input id="lfy" placeholder="১ম বর্ষ"></label></div>' +
      '<label>বইয়ের লিংক (Google Drive বা অন্য https লিংক)<input id="lfu" type="url" placeholder="https://drive.google.com/file/d/…"></label>' +
      '<button type="button" class="lb-dev" data-a="dev">📱 ডিভাইস থেকে ফাইল বেছে নিন</button><input type="file" id="lff" accept="application/pdf,.pdf" hidden><p class="lb-fn" id="lffn"></p>' +
      '<div class="lb-acts"><button type="button" class="lb-pri" data-a="ok">✅ যুক্ত করুন</button></div><p class="lb-err" id="lfe"></p>');
    var file = null;
    function err(m) { c.querySelector('#lfe').textContent = m || ''; }
    c.querySelector('#lff').onchange = function () { file = this.files[0] || null; c.querySelector('#lffn').textContent = file ? '📄 ' + file.name : ''; };
    c.onclick = function (e) {
      var b = e.target.closest('[data-a]'); if (!b) return; var a = b.dataset.a;
      if (a === 'x') return closeModal();
      if (a === 'dev') { if (Z.canUpload(c.querySelector('#lfd').value)) c.querySelector('#lff').click(); else hostingNote(); return; }
      if (a === 'ok') {
        var t = c.querySelector('#lfn').value.trim(), u = c.querySelector('#lfu').value.trim(), d = c.querySelector('#lfd').value;
        if (t.length < 2) return err('বইয়ের নাম লিখুন');
        if (!file && !/^https:\/\/\S+$/i.test(u)) return err('একটি https লিংক দিন (যেমন Google Drive লিংক)');
        b.disabled = true; err('');
        var step = file ? HUBDB.uploadResourceFile(file, d).then(function (url) { return url; }) : Promise.resolve(u);
        step.then(function (url) {
          return HUBDB.addResource({ t: t, dept: d, yr: c.querySelector('#lfy').value.trim(), type: c.querySelector('#lft').value, u: url, a: c.querySelector('#lfa').value.trim(), by: myName() });
        }).then(function () { Z.toast('বই যুক্ত হয়েছে ✅'); closeModal(); S.loaded = false; load(); if (Z.loadItems) Z.loadItems(); }, function (er) { b.disabled = false; err('যুক্ত করা যায়নি: ' + ((er && er.message) || 'অনুমতি নেই — মাইগ্রেশন 0007 চালানো হয়েছে কি?')); });
      }
    };
  }
  function hostingNote() {
    var c = modal('<div class="lb-note"><div class="lb-em">🙏</div><h3>দুঃখিত!</h3><p>আমাদের হোস্টিং সার্ভিসটি অনেক ব্যয়বহুল, আর একক উদ্যোগে সরাসরি আপলোডের সুবিধা চালু রাখা এখন সম্ভব হচ্ছে না — এজন্য আমরা আন্তরিকভাবে দুঃখিত।</p>' +
      '<p>আপনি বইটি <b>নিজের Google Drive-এ আপলোড</b> করে "<b>Anyone with the link</b>" দিয়ে শেয়ার করুন, তারপর লিংকটি এখানে পেস্ট করুন। আপনার নামসহ বইটি লাইব্রেরিতে যুক্ত হয়ে যাবে।</p><p class="lb-th">আপনার সহযোগিতার জন্য অসংখ্য ধন্যবাদ 💙</p>' +
      '<div class="lb-acts"><a class="lb-pri" href="https://drive.google.com/drive/my-drive" target="_blank" rel="noopener">Google Drive খুলুন</a><button type="button" data-a="x">বুঝেছি</button></div></div>', 'sm');
    c.onclick = function (e) { if (e.target.closest('[data-a=x]')) { closeModal(); } };
  }

  VW.lib = ['লাইব্রেরি', '<div id="lbw"></div>', function () { var w = document.getElementById('lbw'); if (!w.dataset.b) { w.dataset.b = 1; bind(w); } S.q = ''; if (window.__lbPre) { S.dept = window.__lbPre.d || ''; S.q = window.__lbPre.q || ''; window.__lbPre = null; } else S.dept = ''; S.type = ''; draw(); load(); }];
  window.libOpen = function (term, dept) { window.__lbPre = { q: term || '', d: dept || '' }; openV('lib'); };
  window.LIB = { sheet: sheet, reload: reload, myName: myName, add: addForm };
})();
