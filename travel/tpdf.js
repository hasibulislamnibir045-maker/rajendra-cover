/* Premium branded PDFs: passport, visa, bus ticket, certificate (jsPDF + QR + SVG stamps) */
(function () {
  var NAVY = [16, 42, 67], GOLD = [198, 161, 91], BURG = [90, 20, 36], CREAM = [246, 243, 236], GREEN = [31, 93, 80];
  var P = TR.pdf = {};
  var JS = function () { var J = window.jspdf && window.jspdf.jsPDF; if (!J) throw new Error('PDF লাইব্রেরি লোড হয়নি'); return J; };
  var blobData = function (b) { return new Promise(function (res) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.readAsDataURL(b); }); };
  var imgData = function (url) { if (!url) return Promise.resolve(null); return fetch(url).then(function (r) { return r.blob(); }).then(blobData).catch(function () { return null; }); };
  var svgPng = function (svg, px) { return new Promise(function (res) { var i = new Image(); i.onload = function () { var c = document.createElement('canvas'); c.width = c.height = px || 420; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); res(c.toDataURL('image/png')); }; i.onerror = function () { res(null); }; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg ', '<svg width="420" height="420" ')); }); };
  var txtImg = function (text, px, weight, color) { var c = document.createElement('canvas'), g = c.getContext('2d'); g.font = weight + ' ' + px + 'px "Hind Siliguri","Noto Sans Bengali",Inter,sans-serif'; var w = Math.ceil(g.measureText(text).width) + 4; c.width = w; c.height = Math.ceil(px * 1.5); g = c.getContext('2d'); g.font = weight + ' ' + px + 'px "Hind Siliguri","Noto Sans Bengali",Inter,sans-serif'; g.fillStyle = color || '#102A43'; g.textBaseline = 'middle'; g.fillText(text, 2, c.height / 2); return { url: c.toDataURL('image/png'), w: w, h: c.height }; };
  var rgb = function (a) { return 'rgb(' + a.join(',') + ')'; };
  /* write text; non-latin text is drawn as an image so Bangla names work */
  var put = function (d, text, x, y, o) {
    o = o || {}; text = String(text == null ? '' : text); var size = o.size || 11;
    if (/[^\x00-\x7F]/.test(text)) { var im = txtImg(text, size * 4, o.bold ? '700' : '400', rgb(o.color || NAVY)), w = im.w / 4 * 0.3528, h = im.h / 4 * 0.3528; var ax = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x; d.addImage(im.url, 'PNG', ax, y - h * 0.72, w, h); return; }
    d.setFont(o.font || 'helvetica', o.bold ? 'bold' : 'normal'); d.setFontSize(size); d.setTextColor.apply(d, o.color || NAVY); d.text(text, x, y, { align: o.align || 'left' });
  };
  var frame = function (d, w, h, col) { d.setDrawColor.apply(d, col || GOLD); d.setLineWidth(1.2); d.rect(6, 6, w - 12, h - 12); d.setLineWidth(0.3); d.rect(9, 9, w - 18, h - 18); };
  var qrPng = function (tok) { return TR.qr(TR.verifyUrl(tok), 360); };
  var save = function (d, name) { d.save(name); return Promise.resolve(); };
  var dateTxt = function (x) { return TR.fmt(x, { day: 'numeric', month: 'long', year: 'numeric' }); };
  var disclaimer = function (d, w, h) { put(d, 'Fictional, entertainment-themed Rajendra College Campus Travel document. Not an official government document.', w / 2, h - 12, { size: 6.5, align: 'center', color: [120, 130, 140] }); };

  P.passport = function (p, hist, tm, destOf) {
    var J = JS(), d = new J({ unit: 'mm', format: 'a5' }), W = 148, H = 210, dept = (TR.dept(p.department_id) || {}).name || '';
    return Promise.all([imgData(p.photo_url)].concat((hist || []).map(function (h) { var ds = destOf(h.destination_id) || {}; return svgPng(TR.stamp(h.stamp, ds, { date: TR.fmt(h.visited_on, { day: 'numeric', month: 'short', year: 'numeric' }), sub: (TR.emb((tm[h.tour_id] || {}).embassy_id) || {}).name }), 420); }))).then(function (imgs) {
      d.setFillColor.apply(d, BURG); d.rect(0, 0, W, H, 'F'); frame(d, W, H); d.setDrawColor.apply(d, GOLD); d.circle(W / 2, 80, 26);
      put(d, 'RAJENDRA COLLEGE', W / 2, 45, { size: 12, bold: true, color: GOLD, align: 'center', font: 'times' }); put(d, 'CAMPUS', W / 2, 125, { size: 24, bold: true, color: GOLD, align: 'center', font: 'times' }); put(d, 'PASSPORT', W / 2, 137, { size: 24, bold: true, color: GOLD, align: 'center', font: 'times' });
      put(d, 'Every Journey Deserves a Stamp', W / 2, 165, { size: 9, color: [231, 207, 155], align: 'center', font: 'times' }); put(d, 'N', W / 2, 86, { size: 30, bold: true, color: GOLD, align: 'center', font: 'times' });
      d.addPage(); d.setFillColor.apply(d, CREAM); d.rect(0, 0, W, H, 'F'); frame(d, W, H);
      put(d, 'RAJENDRA COLLEGE', 16, 20, { size: 11, bold: true, color: BURG, font: 'times' }); put(d, 'CAMPUS PASSPORT', W - 16, 20, { size: 11, bold: true, color: BURG, align: 'right', font: 'times' });
      if (imgs[0]) d.addImage(imgs[0], 'JPEG', 16, 30, 38, 50); else { d.setDrawColor.apply(d, GOLD); d.rect(16, 30, 38, 50); }
      var row = function (k, v, y) { put(d, k, 62, y, { size: 7, color: [138, 115, 56] }); put(d, v, 62, y + 5.5, { size: 12, bold: true }); };
      row('NAME', p.full_name, 34); row('DEPARTMENT', dept, 48); row('SESSION / ROLL', p.session + ' / ' + p.roll, 62); row('ISSUED', dateTxt(p.issued_at), 76);
      put(d, p.passport_no || '', 16, 100, { size: 20, bold: true, color: BURG, font: 'courier' }); put(d, 'VERIFIED', 16, 108, { size: 9, bold: true, color: GREEN });
      d.addImage(qrPng(p.qr_token), 'PNG', W / 2 - 24, 116, 48, 48); put(d, 'Permanent passport QR', W / 2, 170, { size: 8, align: 'center', color: [120, 130, 140] });
      disclaimer(d, W, H);
      d.addPage(); d.setFillColor.apply(d, CREAM); d.rect(0, 0, W, H, 'F'); frame(d, W, H); put(d, 'DESTINATION STAMPS', W / 2, 22, { size: 13, bold: true, color: BURG, align: 'center', font: 'times' });
      if (!hist.length) put(d, 'No stamps yet — your journeys will appear here.', W / 2, 50, { size: 10, align: 'center', color: [120, 130, 140] });
      hist.forEach(function (h, i) { var col = i % 3, rw = Math.floor(i / 3) % 4, x = 14 + col * 41, y = 32 + rw * 42; if (i && i % 12 === 0) { d.addPage(); d.setFillColor.apply(d, CREAM); d.rect(0, 0, W, H, 'F'); frame(d, W, H); } if (imgs[i + 1]) d.addImage(imgs[i + 1], 'PNG', x, y, 38, 38); });
      d.addPage(); d.setFillColor.apply(d, CREAM); d.rect(0, 0, W, H, 'F'); frame(d, W, H); put(d, 'TRAVEL HISTORY', W / 2, 22, { size: 13, bold: true, color: BURG, align: 'center', font: 'times' });
      hist.slice(0, 14).forEach(function (h, i) { var t = tm[h.tour_id] || {}, ds = destOf(h.destination_id) || {}, y = 36 + i * 11; put(d, (ds.name || '') + ' — ' + (t.title || ''), 16, y, { size: 9.5, bold: true }); put(d, dateTxt(h.visited_on) + ' · ' + h.cert_no, 16, y + 4.5, { size: 7.5, color: [120, 130, 140] }); });
      if (!hist.length) put(d, 'No completed journeys yet.', W / 2, 50, { size: 10, align: 'center', color: [120, 130, 140] }); disclaimer(d, W, H);
      return save(d, 'Campus-Passport-' + (p.passport_no || '') + '.pdf');
    });
  };
  P.visa = function (p, v, t, e, dest) {
    var J = JS(), d = new J({ unit: 'mm', format: 'a5', orientation: 'landscape' }), W = 210, H = 148;
    d.setFillColor.apply(d, CREAM); d.rect(0, 0, W, H, 'F'); frame(d, W, H, NAVY); d.setFillColor.apply(d, NAVY); d.rect(9, 9, W - 18, 22, 'F');
    put(d, (e && e.name) || 'EMBASSY', 16, 22, { size: 14, bold: true, color: GOLD, font: 'times' }); put(d, 'TOUR VISA', W - 16, 22, { size: 14, bold: true, color: [255, 255, 255], align: 'right', font: 'times' }); put(d, 'RAJENDRA COLLEGE', 16, 28, { size: 7, color: [200, 210, 225] });
    var row = function (k, val, x, y) { put(d, k, x, y, { size: 7, color: [138, 115, 56] }); put(d, val, x, y + 5.5, { size: 11.5, bold: true }); };
    row('HOLDER', p.full_name, 16, 44); row('PASSPORT NO', p.passport_no || '', 16, 60); row('TOUR', t.title, 16, 76); row('DESTINATION', (dest && dest.name) || '—', 16, 92);
    row('VISA NO', v.visa_no, 100, 44); row('VALID FROM', dateTxt(v.valid_from), 100, 60); row('VALID UNTIL', dateTxt(v.valid_to), 100, 76); row('ISSUED', dateTxt(v.issued_at), 100, 92);
    d.addImage(qrPng(v.qr_token), 'PNG', W - 56, 100, 38, 38); put(d, 'Visa approval does not by itself confirm participation.', 16, 124, { size: 8, color: [120, 130, 140] }); put(d, 'Payment verification and ticket confirmation are separate steps.', 16, 129, { size: 8, color: [120, 130, 140] }); disclaimer(d, W, H);
    return save(d, 'Visa-' + v.visa_no + '.pdf');
  };
  P.ticket = function (p, k, seat, bus, t, e, dest) {
    var J = JS(), d = new J({ unit: 'mm', format: 'a5', orientation: 'landscape' }), W = 210, H = 148;
    d.setFillColor.apply(d, [255, 255, 255]); d.rect(0, 0, W, H, 'F'); frame(d, W, H, GREEN); d.setFillColor.apply(d, GREEN); d.rect(9, 9, W - 18, 22, 'F');
    put(d, 'BUS TICKET', 16, 23, { size: 15, bold: true, color: [255, 255, 255], font: 'times' }); put(d, (e && e.name) || '', W - 16, 23, { size: 10, bold: true, color: [226, 199, 143], align: 'right' });
    var row = function (kk, val, x, y) { put(d, kk, x, y, { size: 7, color: [100, 110, 120] }); put(d, val, x, y + 5.5, { size: 11.5, bold: true }); };
    row('PASSENGER', p.full_name, 16, 42); row('PASSPORT NO', p.passport_no || '', 16, 57); row('TOUR', t.title, 16, 72); row('DESTINATION', (dest && dest.name) || '—', 16, 87);
    row('BUS', (bus.name || '') + ' ' + (bus.bus_no || ''), 100, 42); row('SEAT', seat ? seat.seat_no : '—', 100, 57); row('REPORTING', (t.dep_location || '—') + ' · ' + (t.report_time || '').slice(0, 5), 100, 72); row('TOUR DATE', dateTxt(t.dep_date), 100, 87);
    put(d, k.ticket_no + '  ·  ' + String(k.status).toUpperCase(), 16, 112, { size: 11, bold: true, color: GREEN, font: 'courier' }); d.addImage(qrPng(k.qr_token), 'PNG', W - 56, 100, 38, 38); disclaimer(d, W, H);
    return save(d, 'Ticket-' + k.ticket_no + '.pdf');
  };
  P.certificate = function (p, h, t, e, dest) {
    var J = JS(), d = new J({ unit: 'mm', format: 'a4', orientation: 'landscape' }), W = 297, H = 210;
    return svgPng(TR.stamp(h.stamp, dest || {}, { date: TR.fmt(h.visited_on, { day: 'numeric', month: 'short', year: 'numeric' }), sub: (e && e.name) || '' }), 420).then(function (st) {
      d.setFillColor.apply(d, CREAM); d.rect(0, 0, W, H, 'F'); frame(d, W, H, NAVY); d.setDrawColor.apply(d, GOLD); d.setLineWidth(0.6); d.rect(14, 14, W - 28, H - 28);
      put(d, 'RAJENDRA CAMPUS TRAVEL', W / 2, 38, { size: 13, bold: true, color: GOLD, align: 'center' }); put(d, 'Certificate of Travel', W / 2, 62, { size: 34, bold: true, align: 'center', font: 'times' });
      put(d, 'This certifies that', W / 2, 82, { size: 12, align: 'center', color: [100, 110, 120] }); put(d, p.full_name, W / 2, 100, { size: 26, bold: true, color: BURG, align: 'center', font: 'times' });
      put(d, 'successfully completed the department tour', W / 2, 116, { size: 12, align: 'center', color: [100, 110, 120] }); put(d, t.title + (dest ? ' — ' + dest.name : ''), W / 2, 130, { size: 17, bold: true, align: 'center' });
      put(d, ((e && e.name) || '') + ' · ' + dateTxt(h.visited_on), W / 2, 142, { size: 11, align: 'center', color: [100, 110, 120] });
      if (st) d.addImage(st, 'PNG', 28, 140, 44, 44); d.addImage(qrPng(h.qr_token), 'PNG', W - 70, 144, 36, 36); put(d, h.cert_no, W - 52, 184, { size: 8, align: 'center', font: 'courier', color: [100, 110, 120] }); disclaimer(d, W, H);
      return save(d, 'Certificate-' + h.cert_no + '.pdf');
    });
  };
})();
