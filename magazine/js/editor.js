/* RAJENDRA MAGAZINE :: writing editor (Quill, autosave, cover + inline images, submit) */
(function () {
  var MG = window.MG;
  var Q = 'https://cdnjs.cloudflare.com/ajax/libs/quill/1.3.7/';

  function gate(ctx, fn) {
    if (!MG.uid()) {
      MG.meta({ title: 'Write' });
      MG.view('<div class="mg-wrap mg-narrow">' + MG.empty('লিখতে লগইন করুন। একই অ্যাকাউন্টে Hub-এর সব সেবা চলে।', '<button class="mg-btn primary" id="lg">লগইন / রেজিস্টার</button>') + '</div>');
      MG.$('#lg').onclick = MG.login; MG.authHook = function () { MG.render(); }; return;
    }
    return fn();
  }
  MG.route('write', function (ctx) { return gate(ctx, function () { return open(ctx, null); }); });
  MG.route('write/:id', function (ctx) { return gate(ctx, function () { return open(ctx, ctx.params.id); }); });

  function open(ctx, id) {
    MG.meta({ title: 'Write' });
    var load = id ? MG.sb.from('magazine_writings').select('id,title,category_id,content_html,excerpt,language,cover_path,department,session,status,reject_reason,author_id').eq('id', id).maybeSingle().then(MG.ok) : Promise.resolve(null);
    return Promise.all([MG.ensureAuthor(), load, MG.loadCss(Q + 'quill.snow.min.css'), MG.loadScript(Q + 'quill.min.js')]).then(function (r) {
      if (!ctx.alive()) return;
      var a = r[0], w = r[1];
      if (id && !w) return MG.page404();
      if (w && !MG.isAdmin() && (w.author_id !== a.id || ['draft', 'rejected'].indexOf(w.status) < 0)) {
        MG.view('<div class="mg-wrap mg-narrow">' + MG.empty('এই লেখাটি এখন সম্পাদনা করা যাবে না।', '<a class="mg-btn primary" href="/magazine/me" data-link>আমার লেখা</a>') + '</div>'); return;
      }
      build(ctx, a, w || { title: '', content_html: '', language: 'bn', category_id: null, excerpt: '', cover_path: null, department: a.department, session: a.session });
    });
  }

  function build(ctx, a, w) {
    var state = { id: w.id || null, cover: w.cover_path || null, dirty: false, saving: false };
    var root = MG.view('<div class="mg-wrap mg-narrow mg-ed"><div class="mg-sec-h"><h2>' + (state.id ? '✏️ লেখা সম্পাদনা' : '✍️ নতুন লেখা') + '</h2><span class="mg-help" id="saved"></span></div>' +
      (w.reject_reason ? '<div class="mg-note"><b>সম্পাদকের মন্তব্য:</b> ' + MG.esc(w.reject_reason) + '</div>' : '') +
      '<form class="mg-form" id="wf" novalidate>' +
      '<div class="mg-f"><label for="w-t">শিরোনাম *</label><input id="w-t" maxlength="200" value="' + MG.esc(w.title) + '" placeholder="লেখার শিরোনাম"></div>' +
      '<div class="mg-grid2"><div class="mg-f"><label for="w-c">ক্যাটাগরি *</label><select id="w-c"><option value="">— বাছাই করুন —</option>' + MG.cats.map(function (c) { return '<option value="' + c.id + '"' + (c.id === w.category_id ? ' selected' : '') + '>' + MG.esc(c.name_bn || c.name_en) + '</option>'; }).join('') + '</select></div>' +
      '<div class="mg-f"><label for="w-l">ভাষা</label><select id="w-l"><option value="bn">বাংলা</option><option value="en">English</option><option value="mixed">মিশ্র</option></select></div></div>' +
      '<div class="mg-f"><label>কভার ছবি (ঐচ্ছিক)</label><div class="mg-cov-up" id="cov"></div><input type="file" id="cov-f" accept="image/jpeg,image/png,image/webp" hidden></div>' +
      '<div class="mg-f"><label for="w-x">সারসংক্ষেপ (সর্বোচ্চ ৩০০ অক্ষর, ঐচ্ছিক)</label><textarea id="w-x" maxlength="300" rows="2">' + MG.esc(w.excerpt || '') + '</textarea></div>' +
      '<div class="mg-f"><label>লেখা *</label><div id="ql"></div></div><div class="mg-err" hidden id="err"></div>' +
      '<div class="mg-edbar"><a class="mg-btn ghost" href="/magazine/me" data-link>← ফিরে যান</a><span style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="mg-btn ghost" id="b-save">খসড়া সংরক্ষণ</button><button type="button" class="mg-btn primary" id="b-sub">জমা দিন</button></span></div></form></div>');
    root.querySelector('#w-l').value = w.language || 'bn';
    var quill = new Quill('#ql', { theme: 'snow', placeholder: 'এখানে লিখুন…', modules: { toolbar: { container: [[{ header: [2, 3, false] }], ['bold', 'italic', 'underline'], ['blockquote'], [{ list: 'ordered' }, { list: 'bullet' }], [{ align: [] }], ['link', 'image'], ['clean']], handlers: { image: imgHandler } } } });
    quill.root.setAttribute('lang', 'bn');
    quill.clipboard.dangerouslyPasteHTML(MG.sanitize(w.content_html || ''));
    state.dirty = false;
    function mark() { state.dirty = true; root.querySelector('#saved').textContent = 'অসংরক্ষিত পরিবর্তন…'; }
    quill.on('text-change', function (d, o, src) { if (src === 'user') mark(); });
    MG.$$('#wf input,#wf select,#wf textarea', root).forEach(function (el) { el.addEventListener('input', mark); });

    function cover() {
      var c = root.querySelector('#cov');
      c.innerHTML = state.cover ? '<img src="' + MG.esc(MG.coverUrl(state.cover)) + '" alt=""><button type="button" class="mg-btn ghost xs" id="cov-rm">সরান</button>' : '<div>🖼️ ছবি যোগ করতে ক্লিক করুন<br><small>JPG, PNG বা WebP · সর্বোচ্চ ১২ MB (অটো ছোট হবে)</small></div>';
      var rm = c.querySelector('#cov-rm'); if (rm) rm.onclick = function (e) { e.stopPropagation(); state.cover = null; mark(); cover(); };
    }
    cover();
    root.querySelector('#cov').onclick = function (e) { if (e.target.id !== 'cov-rm') root.querySelector('#cov-f').click(); };
    root.querySelector('#cov-f').onchange = function () {
      var f = this.files[0]; if (!f) return;
      MG.resizeImage(f, 1600, 1000, .82).then(function (o) { return MG.upload('magazine-covers', MG.uid() + '/cover-' + MG.uuid() + '.' + o.ext, o); }).then(function (p) { state.cover = p; mark(); cover(); }).catch(MG.fail);
    };
    function imgHandler() {
      var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/jpeg,image/png,image/webp';
      inp.onchange = function () {
        var f = inp.files[0]; if (!f) return;
        MG.resizeImage(f, 1400, 1400, .8).then(function (o) { return MG.upload('magazine-covers', MG.uid() + '/inline-' + MG.uuid() + '.' + o.ext, o); }).then(function (p) { var rg = quill.getSelection(true); quill.insertEmbed(rg.index, 'image', MG.coverUrl(p), 'user'); quill.setSelection(rg.index + 1); }).catch(MG.fail);
      }; inp.click();
    }

    function val(forSubmit) {
      var t = root.querySelector('#w-t').value.trim(), txt = quill.getText().trim(), er = root.querySelector('#err'), m = '';
      if (t.length < 3) m = 'শিরোনাম কমপক্ষে ৩ অক্ষরের হতে হবে';
      else if (forSubmit && !root.querySelector('#w-c').value) m = 'একটি ক্যাটাগরি বাছাই করুন';
      else if (forSubmit && txt.length < 50) m = 'লেখা অন্তত ৫০ অক্ষরের হতে হবে';
      er.hidden = !m; er.textContent = m; return !m;
    }
    function save(silent) {
      if (state.saving) return Promise.resolve(null);
      if (!val(false)) return Promise.reject(new Error('শিরোনাম দিন'));
      state.saving = true;
      return MG.rpc('mg_save_writing', { p_id: state.id, p_title: root.querySelector('#w-t').value.trim(), p_category: root.querySelector('#w-c').value || null, p_content_html: quill.root.innerHTML, p_excerpt: root.querySelector('#w-x').value.trim() || null, p_language: root.querySelector('#w-l').value, p_cover_path: state.cover, p_department: null, p_session: null }).then(function (r) {
        state.saving = false; state.dirty = false;
        if (!state.id) { state.id = r.id; history.replaceState({}, '', '/magazine/write/' + r.id); }
        root.querySelector('#saved').textContent = '✓ সংরক্ষিত ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
        if (!silent) MG.toast('খসড়া সংরক্ষিত হয়েছে'); return r;
      }).catch(function (e) { state.saving = false; throw e; });
    }
    root.querySelector('#b-save').onclick = function () { save().catch(MG.fail); };
    root.querySelector('#b-sub').onclick = function () {
      if (!val(true)) return;
      MG.confirm('লেখাটি পর্যালোচনার জন্য জমা দেবেন? জমার পর আর সম্পাদনা করা যাবে না।', 'জমা দিন').then(function (y) {
        if (!y) return; var b = root.querySelector('#b-sub'); b.disabled = true;
        save(true).then(function (r) { return MG.isAdmin() && r.author_id !== a.id ? r : MG.rpc('mg_submit_writing', { p_id: r.id }); }).then(function () { state.dirty = false; MG.toast('✅ লেখা জমা হয়েছে। পর্যালোচনার পর জানানো হবে।'); MG.go('/magazine/me'); }).catch(function (e) { MG.fail(e); b.disabled = false; });
      });
    };
    var auto = setInterval(function () { if (state.dirty && !state.saving && root.querySelector('#w-t').value.trim().length >= 3) save(true).catch(function () {}); }, 30000);
    function warn(e) { if (state.dirty) { e.preventDefault(); e.returnValue = ''; } }
    window.addEventListener('beforeunload', warn);
    MG.onLeave(function () { clearInterval(auto); window.removeEventListener('beforeunload', warn); });
  }
})();
