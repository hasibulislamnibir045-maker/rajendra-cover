/* ===== CV templates 3 & 4: Classic Resume (2 page) + Timeline Modern (2 page) ===== */
(function () { window.CVT = window.CVT || {};
  function E(s) { return esc(s == null ? '' : s); }
  function T(s) { return s == null ? '' : String(s).trim(); }
  function has(r) { return !!r && r.some(function (x) { return T(x); }); }
  function rows(a) { return (a || []).filter(has); }
  function lines(t) { return T(t).split('\n').filter(function (x) { return x.trim(); }); }
  function mix(h, t) {
    var n = parseInt(String(h || '#3a6bc4').slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function m(x) { return Math.round(x + (255 - x) * t); }
    return 'rgb(' + m(r) + ',' + m(g) + ',' + m(b) + ')';
  }

  /* Prottek page-er lekha fixed A4 page-e na dhukle font choto kore fit kore dey */
  window.cvFit = function (root) {
    if (!root || !root.querySelectorAll) return;
    [].forEach.call(root.querySelectorAll('.cvpin'), function (p) {
      var fs = 15; p.style.fontSize = fs + 'px';
      while (p.scrollHeight > p.clientHeight + 1 && fs > 9) { fs -= 0.5; p.style.fontSize = fs + 'px'; }
    });
  };

  /* ================= 3) CLASSIC RESUME ================= */
  CVT.classic = function (S) {
    var c = S.color || '#3a6bc4', lt = mix(c, .7), lt2 = mix(c, .82);
    var css = '<style>'
      + '.cxr{width:794px;background:#fff;color:#111;font-family:Tinos,SolaimanBN,"Noto Serif Bengali","Times New Roman",serif;line-height:1.45}'
      + '.cxr .cvpin{width:794px;height:1123px;box-sizing:border-box;overflow:hidden;position:relative;font-size:15px;padding:64px 52px 36px}'
      + '.cxr .bar{margin:1.15em 0 .45em;padding:.38em .9em;text-align:right;color:#fff;font:700 1.12em/1.3 "DejaVu Sans Mono",Consolas,Menlo,monospace;background:linear-gradient(90deg,' + lt + ',#e3e9fb 42%,' + c + ')}'
      + '.cxr .bar:first-child{margin-top:0}'
      + '.cxr .kv{display:grid;grid-template-columns:1.5em 11em 1fr;margin:.1em 0 .1em 1.2em}'
      + '.cxr .kvb .l{font-weight:700}.cxr .bv{font-weight:700}'
      + '.cxr .dm{display:block;width:.5em;height:.5em;background:#111;transform:rotate(45deg);margin:.5em 0 0 .25em}'
      + '.cxr .ar{display:block;width:0;height:0;border-left:.65em solid #111;border-top:.33em solid transparent;border-bottom:.33em solid transparent;margin-top:.4em}'
      + '.cxr .li{display:grid;grid-template-columns:1.5em 1fr;margin:.2em 0 .2em 1.2em;text-align:justify}'
      + '.cxr .hr{position:relative;border-top:2px solid #111;margin:.7em 0 .35em}'
      + '.cxr .hr:before,.cxr .hr:after{content:"";position:absolute;top:-.36em;width:.6em;height:.6em;border-radius:50%;background:#111}'
      + '.cxr .hr:before{left:-.3em}.cxr .hr:after{right:-.3em}'
      + '.cxr .ref{display:grid;grid-template-columns:1fr 1fr;gap:1em 2em;margin:.2em .4em}'
      + '</style>';

    function bar(t) { return '<div class="bar">' + t + '</div>'; }
    function kv(k, v, b) {
      if (!T(v)) return '';
      return '<div class="kv"><i class="dm"></i><span class="l">' + E(k) + '</span><span class="' + (b ? 'bv' : '') + '">: ' + E(v).replace(/\n/g, '<br>') + '</span></div>';
    }
    function li(h) { return '<div class="li"><i class="ar"></i><span>' + h + '</span></div>'; }

    /* ---- Page 1 ---- */
    var ph = T(S.photo) ? '<div style="position:absolute;right:0;top:0;width:7.8em;height:9.6em;border:2px solid ' + c + ';border-radius:.9em;overflow:hidden"><img src="' + S.photo + '" style="width:100%;height:100%;object-fit:cover;display:block"></div>' : '';
    var nameBox = T(S.name) ? '<div style="margin:.35em 9em 0;border:2px solid #1d2f55;border-radius:.7em;background:' + lt2 + ';text-align:center;font-weight:700;font-size:1.4em;line-height:1.25;padding:.35em .5em;text-transform:uppercase">' + E(S.name) + '</div>' : '';
    var tag = T(S.title) ? '<div style="margin:.3em 9em 0;text-align:center;font-style:italic">' + E(S.title) + '</div>' : '';
    var head = '<div style="position:relative;min-height:9.8em">' + ph + '<div style="text-align:center;font-weight:700;font-size:2.1em;line-height:1.12">RESUME<br>OF</div>' + nameBox + tag + '</div>';

    var ct = '';
    if (T(S.mobile)) ct += 'Mobile: ' + E(S.mobile) + '<br>';
    if (T(S.email)) ct += 'Email: ' + E(S.email) + '<br>';
    if (T(S.linkedin)) ct += 'LinkedIn: ' + E(S.linkedin) + '<br>';
    if (T(S.web)) ct += 'Website: ' + E(S.web) + '<br>';
    if (T(S.pres)) ct += '<u>Mailing Address:</u><div style="margin-left:4.5em">' + E(S.pres) + '</div>';
    if (ct) ct = '<div style="font-style:italic;font-weight:700;margin-top:.4em">' + ct + '</div>';

    var about = T(S.about) ? bar('Career Objectives:') + '<p style="text-align:justify;margin:0">' + E(S.about) + '</p>' : '';

    var edu = rows(S.edu).map(function (r) {
      return '<div class="hr"></div>' + kv('Name of Exam', r[0], 1) + kv('Subject / Group', r[4]) + kv('Result', r[3]) + kv('Board / University', r[5]) + kv('Passing Year', r[2]) + kv('Institute', r[1]);
    }).join('');
    edu = edu ? bar('Academic Qualifications:') + edu : '';

    var exp = rows(S.exp).map(function (r) {
      return li('<b>' + E(r[0]) + '</b>' + (T(r[1]) ? ', ' + E(r[1]) : '') + (T(r[2]) ? ' <i>(' + E(r[2]) + ')</i>' : ''));
    }).join('');
    exp = exp ? bar('Experience:') + exp : '';

    var skl = rows(S.skl).map(function (r) { return li(E(r[0])); }).join('');
    skl = skl ? bar('Skills:') + skl : '';

    var p1 = head + ct + about + edu + exp + skl;

    /* ---- Page 2 ---- */
    var pd = kv('Name', S.name) + kv("Father's name", S.father) + kv("Mother's name", S.mother) + kv('Permanent Address', S.perm) + kv('Date of birth', S.dob)
      + kv('Marital Status', S.marital) + kv('Religion', S.religion) + kv('Nationality', S.nationality) + kv('Gender', S.gender) + kv('NID No', S.nid) + kv('Mobile Number', S.mobile)
      + rows(S.pi).map(function (r) { return kv(r[0], r[1]); }).join('');
    pd = pd ? bar('Personal Details:') + '<div class="kvb">' + pd + '</div>' : '';

    var trn = rows(S.trn).map(function (r) { return li('<b>' + E(r[0]) + '</b>' + (T(r[1]) ? ' (' + E(r[1]) + ')' : '')); }).join('');
    trn = trn ? bar('Training / Certificate:') + trn : '';

    var qlt = rows(S.qlt).map(function (r) { return li(E(r[0])); }).join('');
    qlt = qlt ? bar('Personal Qualities:') + qlt : '';

    var lng = rows(S.lng).map(function (r) { return kv(r[0], r[1]); }).join('');
    lng = lng ? bar('Languages:') + lng : '';

    var ext = rows(S.extra).map(function (r) {
      var ls = lines(r[1]).map(function (x) { return li(E(x)); }).join('');
      return (T(r[0]) || ls) ? bar(E(r[0] || 'Details') + ':') + ls : '';
    }).join('');

    var refs = rows(S.ref);
    var ref = refs.length ? bar('Reference:') + '<div class="ref">' + refs.map(function (r) {
      return '<div><b>' + E(r[0]) + '</b>' + (T(r[1]) ? '<br>' + E(r[1]) : '')
        + (T(r[2]) ? '<br>' + (/dep/i.test(r[2]) ? E(r[2]) : 'Department of ' + E(r[2])) : '')
        + (T(r[3]) ? '<br>' + E(r[3]) : '') + (T(r[4]) ? '<br>Mobile: ' + E(r[4]) : '') + '</div>';
    }).join('') + '</div>' : '';

    var cert = '';
    if (T(S.decl) || T(S.date) || T(S.place)) {
      cert = bar('Certification:') + (T(S.decl) ? '<p style="text-align:justify;margin:0">' + E(S.decl) + '</p>' : '')
        + '<div style="margin-top:3.6em;width:16em;border-top:2px dotted #111;padding-top:.3em"><b>' + E(S.name) + '</b></div>'
        + '<div style="margin-top:.5em;font-weight:700">' + (T(S.date) ? 'Date: ' + E(S.date) : '') + (T(S.place) ? (T(S.date) ? ' &nbsp;|&nbsp; ' : '') + 'Place: ' + E(S.place) : '') + '</div>';
    }

    var p2 = pd + trn + qlt + lng + ext + ref + cert;
    return '<div class="cxr">' + css + '<div class="cvpin">' + p1 + '</div><div class="cvpin">' + p2 + '</div></div>';
  };

  /* ================= 4) TIMELINE MODERN ================= */
  CVT.timeline = function (S) {
    var c = S.color || '#0e7c66', lt = mix(c, .88), lt2 = mix(c, .6);
    var css = '<style>'
      + '.tmr{width:794px;background:#fff;color:#1c2630;font-family:Inter,SolaimanBN,"Noto Serif Bengali",sans-serif;line-height:1.45}'
      + '.tmr .cvpin{width:794px;height:1123px;box-sizing:border-box;overflow:hidden;position:relative;font-size:15px;padding:50px 56px 36px}'
      + '.tmr .hd{text-align:center}'
      + '.tmr .ph{width:7.6em;height:7.6em;border-radius:50%;overflow:hidden;margin:0 auto .7em;border:4px solid ' + c + '}'
      + '.tmr .nm{font-size:2.3em;font-weight:700;line-height:1.15;text-transform:uppercase;letter-spacing:.03em;color:#12202b}'
      + '.tmr .tt{margin-top:.25em;font-size:1.05em;color:' + c + ';font-weight:600}'
      + '.tmr .ln{width:60%;height:2px;background:' + c + ';margin:.75em auto}'
      + '.tmr .ct{font-size:.88em;color:#44525e}'
      + '.tmr .ab{text-align:center;font-style:italic;color:#44525e;margin:.9em 1.5em 0}'
      + '.tmr .h{display:flex;align-items:center;gap:.7em;margin:1.3em 0 .7em;color:' + c + ';font-weight:700;font-size:.95em;letter-spacing:.14em;text-transform:uppercase}'
      + '.tmr .h:after{content:"";flex:1;height:1px;background:' + lt2 + '}'
      + '.tmr .h:first-child{margin-top:0}'
      + '.tmr .tl{border-left:2px solid ' + lt2 + ';margin-left:.45em;padding-left:1.4em}'
      + '.tmr .it{position:relative;margin-bottom:.85em}'
      + '.tmr .it:before{content:"";position:absolute;left:-2.05em;top:.3em;width:.7em;height:.7em;border-radius:50%;background:' + c + ';border:3px solid #fff;box-shadow:0 0 0 2px ' + c + '}'
      + '.tmr .r{display:flex;justify-content:space-between;gap:1em;align-items:baseline}'
      + '.tmr .r em{font-style:normal;font-size:.82em;font-weight:600;color:' + c + ';background:' + lt + ';padding:.1em .7em;border-radius:99px;white-space:nowrap}'
      + '.tmr .s{font-size:.88em;color:#5a6772}'
      + '.tmr .chips span{display:inline-block;margin:0 .45em .45em 0;padding:.25em .85em;border:1.5px solid ' + c + ';border-radius:99px;color:' + c + ';font-weight:600;font-size:.9em}'
      + '.tmr .chips.f span{background:' + lt + ';border-color:' + lt + ';color:#12202b}'
      + '.tmr .gr{display:grid;grid-template-columns:1fr 1fr;gap:.6em 1.4em}'
      + '.tmr .gr div{border-bottom:1px solid #e3e8ec;padding-bottom:.35em}'
      + '.tmr .gr small{display:block;font-size:.72em;letter-spacing:.1em;text-transform:uppercase;color:#7a8791}'
      + '.tmr .gr b{font-weight:600}'
      + '.tmr .rf{display:grid;grid-template-columns:1fr 1fr;gap:.8em 1.2em}'
      + '.tmr .rf div{border:1px solid ' + lt2 + ';border-left:4px solid ' + c + ';border-radius:.5em;padding:.5em .8em;font-size:.92em}'
      + '</style>';

    function sec(t, b) { return b ? '<div class="h">' + t + '</div>' + b : ''; }
    function tl(a) { return a.length ? '<div class="tl">' + a.join('') + '</div>' : ''; }

    var photo = T(S.photo) ? '<div class="ph"><img src="' + S.photo + '" style="width:100%;height:100%;object-fit:cover;display:block"></div>' : '';
    var cts = [S.mobile, S.email, S.pres, S.linkedin, S.web].filter(T).map(E).join(' &nbsp;&bull;&nbsp; ');
    var head = '<div class="hd">' + photo + (T(S.name) ? '<div class="nm">' + E(S.name) + '</div>' : '') + (T(S.title) ? '<div class="tt">' + E(S.title) + '</div>' : '')
      + ((T(S.name) || T(S.title)) ? '<div class="ln"></div>' : '') + (cts ? '<div class="ct">' + cts + '</div>' : '') + '</div>'
      + (T(S.about) ? '<div class="ab">' + E(S.about) + '</div>' : '');

    var edu = tl(rows(S.edu).map(function (r) {
      var meta = [r[4], r[5], T(r[3]) ? 'Result: ' + r[3] : ''].filter(T).map(E).join(' &bull; ');
      return '<div class="it"><div class="r"><b>' + E(r[0]) + '</b>' + (T(r[2]) ? '<em>' + E(r[2]) + '</em>' : '') + '</div>' + (T(r[1]) ? '<div>' + E(r[1]) + '</div>' : '') + (meta ? '<div class="s">' + meta + '</div>' : '') + '</div>';
    }));
    var exp = tl(rows(S.exp).map(function (r) {
      return '<div class="it"><div class="r"><b>' + E(r[0]) + '</b>' + (T(r[2]) ? '<em>' + E(r[2]) + '</em>' : '') + '</div>' + (T(r[1]) ? '<div>' + E(r[1]) + '</div>' : '') + '</div>';
    }));
    var skl = rows(S.skl).map(function (r) { return '<span>' + E(r[0]) + '</span>'; }).join('');
    skl = skl ? '<div class="chips">' + skl + '</div>' : '';

    var p1 = head + sec('Education', edu) + sec('Experience', exp) + sec('Skills', skl);

    var gl = [['Father', S.father], ['Mother', S.mother], ['Date of birth', S.dob], ['Gender', S.gender], ['Marital status', S.marital], ['Religion', S.religion], ['Nationality', S.nationality], ['NID', S.nid], ['Mobile', S.mobile]]
      .concat(rows(S.pi).map(function (r) { return [r[0], r[1]]; }));
    var pdh = gl.filter(function (x) { return T(x[1]); }).map(function (x) { return '<div><small>' + E(x[0]) + '</small><b>' + E(x[1]) + '</b></div>'; }).join('');
    if (T(S.perm)) pdh += '<div style="grid-column:1/-1"><small>Permanent address</small><b>' + E(S.perm) + '</b></div>';
    pdh = pdh ? '<div class="gr">' + pdh + '</div>' : '';

    var trn = tl(rows(S.trn).map(function (r) {
      return '<div class="it"><div class="r"><b>' + E(r[0]) + '</b></div>' + (T(r[1]) ? '<div class="s">' + E(r[1]) + '</div>' : '') + '</div>';
    }));
    var qlt = rows(S.qlt).map(function (r) { return '<span>' + E(r[0]) + '</span>'; }).join('');
    qlt = qlt ? '<div class="chips f">' + qlt + '</div>' : '';
    var lng = rows(S.lng).map(function (r) { return '<span>' + E(r[0]) + (T(r[1]) ? ' &middot; ' + E(r[1]) : '') + '</span>'; }).join('');
    lng = lng ? '<div class="chips">' + lng + '</div>' : '';
    var ext = rows(S.extra).map(function (r) {
      var ls = lines(r[1]).map(function (x) { return '<div class="it"><div>' + E(x) + '</div></div>'; });
      return sec(E(r[0] || 'Details'), tl(ls));
    }).join('');
    var refs = rows(S.ref);
    var ref = refs.length ? '<div class="rf">' + refs.map(function (r) {
      return '<div><b>' + E(r[0]) + '</b>' + [r[1], r[2], r[3], r[4]].filter(T).map(function (x) { return '<br>' + E(x); }).join('') + '</div>';
    }).join('') + '</div>' : '';
    var dec = '';
    if (T(S.decl) || T(S.date) || T(S.place)) {
      dec = (T(S.decl) ? '<p style="margin:0;font-style:italic;color:#44525e">' + E(S.decl) + '</p>' : '')
        + '<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:3em"><div style="font-size:.9em;font-weight:600">' + (T(S.date) ? 'Date: ' + E(S.date) : '') + (T(S.place) ? ' &nbsp;|&nbsp; ' + E(S.place) : '') + '</div>'
        + '<div style="width:14em;border-top:2px dotted #1c2630;text-align:center;padding-top:.3em;font-weight:600">' + E(S.name) + '</div></div>';
    }

    var p2 = sec('Personal Details', pdh) + sec('Training / Certificate', trn) + sec('Personal Qualities', qlt) + sec('Languages', lng) + ext + sec('Reference', ref) + sec('Declaration', dec);
    return '<div class="tmr">' + css + '<div class="cvpin">' + p1 + '</div><div class="cvpin">' + p2 + '</div></div>';
  };
})();
