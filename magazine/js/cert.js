/* RAJENDRA MAGAZINE :: certificates (canvas render → PNG / PDF) + public verification */
(function () {
  var MG = window.MG;
  var W = 1600, H = 1130;

  function wrap(ctx, text, x, y, maxW, lh) {
    var words = String(text).split(/\s+/), line = '', yy = y;
    words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, yy); line = w; yy += lh; } else line = t; });
    ctx.fillText(line, x, yy); return yy;
  }

  /* cert: {code,title,kind,issued_at,meta}, author: display name */
  MG.certCanvas = function (cert, author) {
    var tpl = MG.setting('certificate_template', {}) || {};
    var dark = tpl.dark || '#0F3D3E', acc = tpl.accent || '#E8832A';
    var fam = "'Playfair Display','SolaimanBN',Georgia,serif", body = "'Lora','SolaimanBN',Georgia,serif";
    var fonts = ['700 40px "Playfair Display"', '400 30px "Lora"', '400 30px SolaimanBN'];
    return Promise.all(fonts.map(function (f) { return document.fonts && document.fonts.load ? document.fonts.load(f, 'আবক Ab') : null; })).catch(function () {}).then(function () {
      var c = document.createElement('canvas'); c.width = W; c.height = H; c.className = 'mg-cv';
      var x = c.getContext('2d');
      x.fillStyle = '#fbf6ee'; x.fillRect(0, 0, W, H);
      x.strokeStyle = dark; x.lineWidth = 18; x.strokeRect(36, 36, W - 72, H - 72);
      x.strokeStyle = acc; x.lineWidth = 4; x.strokeRect(68, 68, W - 136, H - 136);
      x.fillStyle = dark; x.fillRect(36, 36, W - 72, 150);
      x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '700 58px ' + fam; x.fillText((tpl.org || 'Rajendra Magazine').toUpperCase(), W / 2, 120);
      x.fillStyle = acc; x.font = 'italic 28px ' + fam; x.fillText('Every Voice Has a Story.', W / 2, 166);
      x.fillStyle = dark; x.font = '700 76px ' + fam; x.fillText(tpl.heading || 'Certificate of Appreciation', W / 2, 320);
      x.fillStyle = acc; x.fillRect(W / 2 - 120, 350, 240, 5);
      x.fillStyle = '#4a5a5a'; x.font = 'italic 32px ' + body; x.fillText(tpl.line || 'is proudly awarded to', W / 2, 430);
      var nm = String(author || ''), size = 96; x.fillStyle = dark;
      do { x.font = '700 ' + size + 'px ' + fam; size -= 4; } while (x.measureText(nm).width > W - 300 && size > 40);
      x.fillText(nm, W / 2, 560);
      x.strokeStyle = acc; x.lineWidth = 2; x.beginPath(); x.moveTo(260, 590); x.lineTo(W - 260, 590); x.stroke();
      x.fillStyle = '#2a3b3b'; x.font = '34px ' + body; wrap(x, 'in recognition of: ' + cert.title, W / 2, 670, W - 360, 50);
      var sub = cert.meta && (cert.meta.note || cert.meta.week || cert.meta.year) ? [cert.meta.note, cert.meta.week && ('Week of ' + cert.meta.week), cert.meta.year && ('Year ' + cert.meta.year)].filter(Boolean).join(' · ') : '';
      if (sub) { x.fillStyle = '#6a7a7a'; x.font = 'italic 28px ' + body; x.fillText(sub, W / 2, 790); }
      // seal
      x.beginPath(); x.arc(W / 2, 880, 70, 0, 7); x.fillStyle = acc; x.fill(); x.lineWidth = 6; x.strokeStyle = '#fff'; x.stroke();
      x.fillStyle = '#fff'; x.font = '700 22px ' + fam; x.fillText('RAJENDRA', W / 2, 875); x.fillText('MAGAZINE', W / 2, 903);
      // signatures
      x.fillStyle = dark; x.font = '26px ' + body; x.strokeStyle = dark; x.lineWidth = 2;
      [[360, tpl.signatory1 || 'Editor'], [W - 360, tpl.signatory2 || 'Principal']].forEach(function (s) { x.beginPath(); x.moveTo(s[0] - 190, 960); x.lineTo(s[0] + 190, 960); x.stroke(); x.fillText(s[1], s[0], 1000); });
      x.fillStyle = '#6a7a7a'; x.font = '22px ' + body; x.textAlign = 'left'; x.fillText('Issued: ' + MG.date(cert.issued_at), 110, 1062);
      x.textAlign = 'right'; x.fillText('Verify: ' + location.origin + '/magazine/verify/' + cert.code, W - 110, 1062);
      x.textAlign = 'center'; x.fillStyle = dark; x.font = '20px ' + body; x.fillText((tpl.college || '') + ' · Code ' + cert.code, W / 2, 1062);
      return c;
    });
  };

  function save(name, blob) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }
  function fname(cert) { return ('Certificate-' + cert.code).replace(/[^A-Za-z0-9._-]/g, ''); }

  MG.certView = function (cert, author) {
    MG.certCanvas(cert, author).then(function (cv) {
      var m = MG.modal('<h3 class="mg-mh">' + MG.esc(cert.title) + '</h3><div id="cv-host"></div><div class="mg-mact"><button type="button" class="mg-btn ghost" id="c-png">PNG ডাউনলোড</button><button type="button" class="mg-btn primary" id="c-pdf">PDF ডাউনলোড</button></div>', { wide: true, noFocus: true });
      m.el.querySelector('#cv-host').appendChild(cv);
      m.el.querySelector('#c-png').onclick = function () { cv.toBlob(function (b) { save(fname(cert) + '.png', b); }, 'image/png'); };
      m.el.querySelector('#c-pdf').onclick = function () {
        var btn = this; btn.disabled = true;
        MG.loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js').then(function () {
          var pdf = new window.jspdf.jsPDF({ orientation: 'landscape', unit: 'px', format: [W, H], compress: true });
          pdf.addImage(cv.toDataURL('image/jpeg', .92), 'JPEG', 0, 0, W, H); save(fname(cert) + '.pdf', pdf.output('blob'));
        }).catch(MG.fail).then(function () { btn.disabled = false; });
      };
    });
  };

  MG.route('verify/:code', function (ctx) {
    MG.meta({ title: 'Verify certificate' });
    return MG.rpc('mg_verify_certificate', { p_code: ctx.params.code }).then(function (r) {
      if (!ctx.alive()) return;
      MG.view('<div class="mg-wrap mg-narrow"><div class="mg-card" style="text-align:center">' + (r && r.valid ?
        '<div style="font-size:48px">✅</div><h1 style="font-family:var(--f-disp);color:var(--ok);margin:4px 0">সার্টিফিকেটটি বৈধ</h1><p><b>' + MG.esc(r.author) + '</b> কে<br>“' + MG.esc(r.title) + '”<br><small class="mg-help">ইস্যু: ' + MG.date(r.issued_at) + '</small></p>' :
        '<div style="font-size:48px">❌</div><h1 style="font-family:var(--f-disp);color:var(--danger);margin:4px 0">কোড মেলেনি</h1><p>এই কোডে কোনো সার্টিফিকেট পাওয়া যায়নি।</p>') + '<p class="mg-help">Code: ' + MG.esc(ctx.params.code) + '</p></div></div>');
    });
  });
})();
