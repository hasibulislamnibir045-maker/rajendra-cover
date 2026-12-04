/* ============================================================
   SPORTS ZONE :: newspaper-style match report PDF (football + cricket)
   Built in the browser with jsPDF from the real recorded data only.
   (jsPDF's built-in font is Latin-only — non-Latin characters are replaced.)
   ============================================================ */
(function () {
  var SZ = window.SZ, q = function (p) { return p.then(SZ.ok); };
  var lat = function (s) { return String(s == null ? '' : s).replace(/[^\x20-\x7E -ÿ]/g, '?'); };
  var rgb = function (h) { h = h.replace('#', ''); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; };
  var C = { g: rgb('#063B3B'), n: rgb('#062A35'), o: rgb('#FF9D19'), cr: rgb('#F4F1E8'), ink: rgb('#10292c'), sl: rgb('#6b7a7b') };

  function buildDoc(D) {
    var J = window.jspdf && window.jspdf.jsPDF; if (!J) throw new Error('PDF লাইব্রেরি লোড হয়নি — ইন্টারনেট চেক করুন');
    var m = D.m, t = D.t, fb = t.sport === 'football', doc = new J({ unit: 'mm', format: 'a4' }), W = 210, M = 14, y = 0;
    var T = function (id) { return lat(SZ.tname(id)); }, P = function (id) { return lat((D.pm[id] || {}).name || '-'); };
    var page = function () { doc.addPage(); y = 16; };
    var need = function (h) { if (y + h > 284) page(); };
    var txt = function (s, x, yy, o) { doc.text(lat(s), x, yy, o); };
    var band = function (label) { need(14); y += 3; doc.setFillColor.apply(doc, C.g); doc.rect(M, y, W - 2 * M, 7, 'F'); doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); txt(label.toUpperCase(), M + 3, y + 5); doc.setTextColor.apply(doc, C.ink); y += 11; };

    /* masthead */
    doc.setFillColor.apply(doc, C.n); doc.rect(0, 0, W, 34, 'F'); doc.setFillColor.apply(doc, C.o); doc.rect(0, 34, W, 2, 'F');
    doc.setTextColor(255); doc.setFont('times', 'bold'); doc.setFontSize(24); txt('RAJENDRA COLLEGE SPORTS ZONE', W / 2, 16, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor.apply(doc, C.o); txt('OFFICIAL MATCH REPORT  |  Every Match. Every Moment. One Sports Platform.', W / 2, 24, { align: 'center' });
    doc.setTextColor(255); doc.setFontSize(8.5); txt((t.name || '') + '  |  ' + (SZ.STAGE[m.stage] || '') + '  |  ' + SZ.fmt(m.scheduled_at) + (m.venue ? '  |  ' + m.venue : ''), W / 2, 30, { align: 'center' });
    y = 46; doc.setTextColor.apply(doc, C.ink);

    /* headline */
    var res = lat(SZ.resultText(m, t)); doc.setFont('times', 'bold'); doc.setFontSize(21);
    var hl = doc.splitTextToSize(res.toUpperCase(), W - 2 * M); doc.text(hl, W / 2, y, { align: 'center' }); y += hl.length * 9 + 1;
    doc.setDrawColor.apply(doc, C.o); doc.setLineWidth(.7); doc.line(M, y, W - M, y); y += 8;
    /* scoreline */
    doc.setFontSize(15); doc.setFont('helvetica', 'bold');
    if (fb) {
      txt(T(m.home_team_id), M + 2, y, { maxWidth: 70 }); txt(T(m.away_team_id), W - M - 2, y, { align: 'right', maxWidth: 70 });
      doc.setFontSize(34); doc.setTextColor.apply(doc, C.g); txt(m.home_score + '  -  ' + m.away_score, W / 2, y + 2, { align: 'center' }); doc.setTextColor.apply(doc, C.ink); y += 8;
      var s = m.state || {}; if (s.pen_home || s.pen_away) { doc.setFontSize(10); doc.setFont('helvetica', 'normal'); txt('Penalties: ' + s.pen_home + ' - ' + s.pen_away, W / 2, y, { align: 'center' }); y += 6; }
    } else {
      D.inn.filter(function (i) { return !i.is_super_over; }).forEach(function (i) {
        doc.setFontSize(13); txt(T(i.batting_team_id), M + 2, y); txt(i.runs + '/' + i.wickets + '  (' + SZ.overs(i.legal_balls) + ' ov)', W - M - 2, y, { align: 'right' }); y += 7;
      });
      var so = D.inn.filter(function (i) { return i.is_super_over; }); if (so.length) { doc.setFontSize(9); doc.setFont('helvetica', 'normal'); txt('Super Over: ' + so.map(function (i) { return T(i.batting_team_id) + ' ' + i.runs + '/' + i.wickets; }).join('  vs  '), M + 2, y); y += 6; }
    }
    y += 4;
    if (m.motm_player_id) { doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setFillColor(255, 243, 214); doc.rect(M, y - 4.5, W - 2 * M, 8, 'F'); txt('MAN OF THE MATCH:  ' + P(m.motm_player_id), M + 3, y + .5); y += 9; }

    if (fb) {
      var evs = D.ev.filter(function (e) { return !e.voided && e.type !== 'period'; });
      var rows = evs.filter(function (e) { return ['goal', 'pen_goal', 'own_goal', 'yellow', 'red', 'sub'].indexOf(e.type) >= 0; });
      band('Match Timeline');
      doc.setFontSize(9); doc.setFont('helvetica', 'normal');
      if (!rows.length) { txt('No goals, cards or substitutions were recorded.', M + 2, y); y += 6; }
      rows.forEach(function (e) {
        need(6); var lab = { goal: 'GOAL', pen_goal: 'GOAL (pen)', own_goal: 'OWN GOAL', yellow: 'Yellow card', red: 'RED CARD', sub: 'Substitution' }[e.type];
        doc.setFont('helvetica', 'bold'); txt((e.minute || 0) + "'", M + 2, y); doc.setFont('helvetica', 'normal');
        txt(lab + ' - ' + T(e.team_id) + (e.player_id ? ': ' + P(e.player_id) : '') + (e.type === 'sub' && e.player2_id ? '  (on: ' + P(e.player2_id) + ')' : ''), M + 14, y); y += 5.5;
      });
      var pe = evs.filter(function (e) { return e.type === 'pso_goal' || e.type === 'pso_miss'; });
      if (pe.length) { band('Penalty Shootout'); doc.setFontSize(9); pe.forEach(function (e, i) { need(5.5); txt((i + 1) + '.  ' + T(e.team_id) + (e.player_id ? ' - ' + P(e.player_id) : '') + ' - ' + (e.type === 'pso_goal' ? 'SCORED' : 'MISSED'), M + 2, y); y += 5.5; }); }
      /* stats only if the scorer actually recorded them */
      var cnt = function (k, tid) { return evs.filter(function (e) { return e.type === k && e.team_id === tid; }).length; };
      var sk = [['shot', 'Shots'], ['sot', 'Shots on target'], ['corner', 'Corners'], ['foul', 'Fouls'], ['yellow', 'Yellow cards'], ['red', 'Red cards']].filter(function (k) { return cnt(k[0], m.home_team_id) + cnt(k[0], m.away_team_id) > 0 && (['yellow', 'red'].indexOf(k[0]) >= 0 || true); });
      if (sk.length) { band('Match Statistics'); doc.setFontSize(9.5); sk.forEach(function (k) { need(6); doc.setFont('helvetica', 'bold'); txt(String(cnt(k[0], m.home_team_id)), M + 20, y, { align: 'center' }); txt(String(cnt(k[0], m.away_team_id)), W - M - 20, y, { align: 'center' }); doc.setFont('helvetica', 'normal'); txt(k[1], W / 2, y, { align: 'center' }); y += 6; }); }
      /* line-ups */
      var lu = D.lu; if (lu.length) {
        band('Line-ups'); var colw = (W - 2 * M) / 2, top = y, ys = [y, y];
        [m.home_team_id, m.away_team_id].forEach(function (tid, ci) {
          var yy = top, x = M + ci * colw + 2; doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text(T(tid), x, yy); yy += 5;
          var rs = lu.filter(function (z) { return z.team_id === tid; }).sort(function (a, b) { return (b.is_starter - a.is_starter) || ((a.slot || 0) - (b.slot || 0)); });
          doc.setFontSize(8.5); rs.forEach(function (z) { if (yy > 284) return; doc.setFont('helvetica', z.is_starter ? 'normal' : 'italic'); doc.text(lat((z.shirt_no != null ? z.shirt_no + '. ' : '') + P(z.player_id) + (z.is_captain ? ' (C)' : '') + (z.pos ? '  ' + z.pos : '') + (z.is_starter ? '' : '  [sub]')), x, yy); yy += 4.4; });
          ys[ci] = yy;
        }); y = Math.max(ys[0], ys[1]) + 2;
      }
    } else {
      D.inn.forEach(function (i) {
        var bl = D.balls.filter(function (b) { return b.innings_id === i.id; }), st = SZ.ck.stats(i, bl, D.players);
        band(T(i.batting_team_id) + (i.is_super_over ? ' (Super Over)' : ' - Innings ' + i.innings_no) + '   ' + i.runs + '/' + i.wickets + ' (' + SZ.overs(i.legal_balls) + ' ov)');
        doc.setFontSize(8.5); doc.setFont('helvetica', 'bold'); var cx = [M + 2, M + 62, M + 128, M + 140, M + 152, M + 164, M + 176];
        ['Batter', 'Dismissal', 'R', 'B', '4s', '6s', 'SR'].forEach(function (h, k) { txt(h, cx[k], y); }); y += 4.5; doc.setFont('helvetica', 'normal');
        st.bat.forEach(function (b) { need(5); txt(P(b.id), cx[0], y, { maxWidth: 58 }); txt(b.out || 'not out', cx[1], y, { maxWidth: 64 }); doc.setFont('helvetica', 'bold'); txt(String(b.r), cx[2], y); doc.setFont('helvetica', 'normal'); txt(String(b.b), cx[3], y); txt(String(b.f), cx[4], y); txt(String(b.s), cx[5], y); txt(b.b ? (b.r * 100 / b.b).toFixed(1) : '-', cx[6], y); y += 4.8; });
        var ex = i.extras || {}; need(6); txt('Extras: ' + ((ex.wd || 0) + (ex.nb || 0) + (ex.b || 0) + (ex.lb || 0)) + '  (wd ' + (ex.wd || 0) + ', nb ' + (ex.nb || 0) + ', b ' + (ex.b || 0) + ', lb ' + (ex.lb || 0) + ')', M + 2, y); y += 6;
        if (st.fow.length) { need(8); doc.setFont('helvetica', 'bold'); txt('Fall of wickets', M + 2, y); doc.setFont('helvetica', 'normal'); y += 4.5; var fl = doc.splitTextToSize(st.fow.map(function (f) { return f.n + '-' + f.runs + ' (' + f.who + ', ' + f.over + ')'; }).join(',  '), W - 2 * M - 4); need(fl.length * 4.5); doc.text(fl.map(lat), M + 2, y); y += fl.length * 4.5 + 2; }
        need(10); doc.setFont('helvetica', 'bold'); var bx = [M + 2, M + 80, M + 100, M + 120, M + 140, M + 160]; ['Bowler', 'O', 'M', 'R', 'W', 'Econ'].forEach(function (h, k) { txt(h, bx[k], y); }); y += 4.5; doc.setFont('helvetica', 'normal');
        st.bowl.forEach(function (b) { need(5); txt(P(b.id), bx[0], y); txt(SZ.overs(b.lb), bx[1], y); txt(String(b.m), bx[2], y); txt(String(b.r), bx[3], y); doc.setFont('helvetica', 'bold'); txt(String(b.w), bx[4], y); doc.setFont('helvetica', 'normal'); txt(b.lb ? (b.r * 6 / b.lb).toFixed(2) : '-', bx[5], y); y += 4.8; });
        y += 3;
      });
    }
    /* footer on every page */
    var n = doc.getNumberOfPages(); for (var p = 1; p <= n; p++) { doc.setPage(p); doc.setDrawColor.apply(doc, C.o); doc.setLineWidth(.4); doc.line(M, 289, W - M, 289); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor.apply(doc, C.sl); txt('Rajendra College Sports Zone - generated ' + new Date().toLocaleString('en-GB') + ' - scores entered by official scorers; not an FIFA/ICC feed.', M, 293); txt(p + '/' + n, W - M, 293, { align: 'right' }); }
    return doc;
  }

  SZ.reportPDF = function (mid, opt) {
    opt = opt || {};
    return Promise.all([
      q(SZ.sb.from('matches').select('*').eq('id', mid).single()), q(SZ.sb.from('match_events').select('*').eq('match_id', mid).order('seq')),
      q(SZ.sb.from('cricket_innings').select('*').eq('match_id', mid).order('innings_no')), q(SZ.sb.from('cricket_ball_events').select('*').eq('match_id', mid).order('seq')), q(SZ.sb.from('match_lineups').select('*').eq('match_id', mid))
    ]).then(function (r) {
      var m = r[0]; if (m.status !== 'finished' && m.status !== 'no_result') throw new Error('ম্যাচ শেষ হওয়ার পর রিপোর্ট বানানো যাবে');
      return q(SZ.sb.from('sports_players').select('*').in('team_id', [m.home_team_id, m.away_team_id].filter(Boolean))).then(function (pl) {
        var pm = {}; pl.forEach(function (p) { pm[p.id] = p; });
        var D = { m: m, t: SZ.tour(m.tournament_id) || { name: '', sport: 'football' }, ev: r[1], inn: r[2], balls: r[3], lu: r[4], players: pl, pm: pm };
        var doc = buildDoc(D);
        if (opt.download || (!opt.upload && !opt.blob)) doc.save('match-report-' + (SZ.slug(SZ.tname(m.home_team_id) + '-vs-' + SZ.tname(m.away_team_id)) || mid) + '.pdf');
        if (!opt.upload) return doc;
        var path = 'reports/' + m.tournament_id + '/' + m.id + '.pdf';
        return SZ.sb.storage.from('sports').upload(path, doc.output('blob'), { contentType: 'application/pdf', upsert: true }).then(function (u) {
          if (u.error) throw u.error; var url = SZ.sb.storage.from('sports').getPublicUrl(path).data.publicUrl + '?v=' + Date.now();
          return q(SZ.sb.from('match_reports').upsert({ match_id: m.id, tournament_id: m.tournament_id, stage: m.stage, pdf_url: url, verified: false, verified_by: null }, { onConflict: 'match_id' })).then(function () { return doc; });
        });
      });
    });
  };
})();
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('[data-pdf]'); if (!a) return;
  e.preventDefault(); if (a.getAttribute('data-busy')) return; a.setAttribute('data-busy', '1');
  window.SZ.reportPDF(a.getAttribute('data-pdf'), { download: true }).catch(window.SZ.fail).then(function () { a.removeAttribute('data-busy'); });
});
