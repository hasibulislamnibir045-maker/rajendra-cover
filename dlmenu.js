/* ===== Shared download menu: PDF, PNG, JPG, WebP, Word (.docx) =====
   pages = array of canvases (A4 pages). Cover = 1 page, CV = 2 pages. */
(function () {
  var FM = [['pdf', '📄', 'PDF', 'প্রিন্টের জন্য সেরা'], ['png', '🖼️', 'PNG', 'ছবি, সবচেয়ে ক্লিয়ার'], ['jpg', '🖼️', 'JPG', 'ছোট সাইজের ছবি'], ['webp', '🖼️', 'WebP', 'আরও ছোট ছবি'], ['docx', '📝', 'Word (.docx)', 'ডক ফাইল']];
  function load(src) {
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = function () { no(new Error('load ' + src)); }; document.head.appendChild(s); });
  }
  function white(c) { var o = document.createElement('canvas'); o.width = c.width; o.height = c.height; var x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, o.width, o.height); x.drawImage(c, 0, 0); return o; }
  function stitch(pages) {
    if (pages.length === 1) return white(pages[0]);
    var w = pages[0].width, h = 0; pages.forEach(function (p) { h += p.height; });
    var o = document.createElement('canvas'); o.width = w; o.height = h; var x = o.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    var y = 0; pages.forEach(function (p) { x.drawImage(p, 0, y); y += p.height; }); return o;
  }
  function blob(c, type, q) { return new Promise(function (r) { c.toBlob(r, type, q); }); }
  function save(b, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 8000);
  }
  function u8(dataUrl) { var s = atob(dataUrl.split(',')[1]), a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }

  async function docx(pages) {
    if (!window.JSZip) await load('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');
    var z = new JSZip(), W = 7495000, H = 10600000, body = '', rels = '';
    pages.forEach(function (p, i) {
      var n = i + 1;
      z.file('word/media/p' + n + '.jpg', u8(white(p).toDataURL('image/jpeg', 0.95)));
      rels += '<Relationship Id="rI' + n + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/p' + n + '.jpg"/>';
      body += '<w:p><w:pPr>' + (i ? '<w:pageBreakBefore/>' : '') + '<w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="atLeast"/><w:jc w:val="center"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr><w:r><w:rPr><w:sz w:val="2"/></w:rPr><w:drawing>' +
        '<wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + W + '" cy="' + H + '"/><wp:docPr id="' + n + '" name="Page ' + n + '"/>' +
        '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
        '<pic:nvPicPr><pic:cNvPr id="' + n + '" name="p' + n + '.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rI' + n + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
        '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + W + '" cy="' + H + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
    });
    z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels + '</Relationships>');
    z.file('word/document.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>' + body +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="0" w:right="0" w:bottom="0" w:left="0" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>');
    return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  async function pdf(pages) {
    var P = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    pages.forEach(function (p, i) { if (i) P.addPage(); P.addImage(white(p).toDataURL('image/jpeg', 0.97), 'JPEG', 0, 0, 210, 297); });
    return P.output('blob');
  }
  /* pages: array of canvases, base: file name without extension */
  async function exp(kind, pages, base) {
    if (kind === 'pdf') return save(await pdf(pages), base + '.pdf');
    if (kind === 'docx') return save(await docx(pages), base + '.docx');
    var c = stitch(pages), T = { png: ['image/png'], jpg: ['image/jpeg', 0.95], webp: ['image/webp', 0.92] }[kind];
    save(await blob(c, T[0], T[1]), base + '.' + kind);
  }
  /* dropdown: btn is the trigger, run(kind) does the work */
  function attach(btn, run) {
    if (!btn || btn._dl) return; btn._dl = 1;
    var w = document.createElement('span'); btn.parentNode.insertBefore(w, btn); w.appendChild(btn);
    var pop = document.createElement('div'); pop.className = 'dl-pop'; pop.hidden = true;
    pop.innerHTML = FM.map(function (f) { return '<button type="button" data-k="' + f[0] + '"><i>' + f[1] + '</i><span><b>' + f[2] + '</b><small>' + f[3] + '</small></span></button>'; }).join('');
    w.classList.add('dlw'); w.appendChild(pop);
    btn.addEventListener('click', function (e) { e.stopPropagation(); pop.hidden = !pop.hidden; });
    pop.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; pop.hidden = true; run(b.dataset.k); });
    document.addEventListener('click', function (e) { if (!w.contains(e.target)) pop.hidden = true; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') pop.hidden = true; });
  }
  window.DL = { attach: attach, export: exp };
})();
