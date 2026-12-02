/* ===== CV template 5: Simple Clean (1 page) =====
   Notun template add korte: ekta CVT.xxx = function(S){...} lekhun, tarpor
   (window.CVT_META = window.CVT_META || []).push({id:'xxx', name:'Nam', pages:1 ba 2, color:'#hex'}); — cv.js nije-i list-e dekhabe. */
(function () {
  window.CVT = window.CVT || {};
  function E(s) { return esc(s == null ? '' : s); }
  function T(s) { return s == null ? '' : String(s).trim(); }
  function rows(a) { return (a || []).filter(function (r) { return r && r.some(function (x) { return T(x); }); }); }
  function mix(h, t) {
    var n = parseInt(String(h || '#0f766e').slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    function m(x) { return Math.round(x + (255 - x) * t); }
    return 'rgb(' + m(r) + ',' + m(g) + ',' + m(b) + ')';
  }
  CVT.simple = function (S) {
    var c = S.color || '#0f766e', lt = mix(c, .9), lt2 = mix(c, .75);
    var css = '<style>'
      + '.smp{width:794px;background:#fff;color:#1f2933;font-family:Inter,SolaimanBN,"Noto Serif Bengali",sans-serif;line-height:1.4}'
      + '.smp .cvpin{width:794px;height:1123px;box-sizing:border-box;overflow:hidden;position:relative;font-size:15px}'
      + '.smp .top{background:' + c + ';color:#fff;padding:1.9em 2.3em 1.5em;display:flex;align-items:center;gap:1.4em}'
      + '.smp .ph{width:6.6em;height:6.6em;border-radius:50%;overflow:hidden;border:.22em solid #fff;flex:none;background:' + lt + '}'
      + '.smp .ph img{width:100%;height:100%;object-fit:cover;display:block}'
      + '.smp .nm{font-size:2.15em;font-weight:700;line-height:1.12;letter-spacing:.01em}'
      + '.smp .tt{font-size:1.05em;opacity:.92;margin-top:.25em}'
      + '.smp .bd{display:flex;align-items:flex-start}'
      + '.smp .sd{width:15.6em;flex:none;background:' + lt + ';padding:1.3em 1.2em;box-sizing:border-box;min-height:calc(1123px - 10.4em)}'
      + '.smp .mn{flex:1;min-width:0;padding:1.3em 2em 1.2em 1.7em}'
      + '.smp h4{margin:0 0 .45em;font-size:.95em;letter-spacing:.09em;text-transform:uppercase;color:' + c + ';border-bottom:.13em solid ' + lt2 + ';padding-bottom:.2em}'
      + '.smp .sec{margin-bottom:1.05em}'
      + '.smp .kv{font-size:.88em;margin:.28em 0;overflow-wrap:anywhere}.smp .kv b{display:block;font-size:.8em;text-transform:uppercase;letter-spacing:.06em;color:#6b7785;font-weight:600}'
      + '.smp ul{margin:0;padding-left:1.1em}.smp li{margin:.18em 0;font-size:.92em}'
      + '.smp .it{margin-bottom:.65em}.smp .it b{font-size:.98em}.smp .it small{display:block;color:#5b6773;font-size:.86em}'
      + '.smp .it .pd{float:right;font-size:.82em;font-weight:700;color:' + c + ';margin-left:.6em}'
      + '.smp p{margin:0;font-size:.92em;text-align:justify}'
      + '.smp .rf{display:grid;grid-template-columns:1fr 1fr;gap:.6em}.smp .rf div{font-size:.84em;background:' + lt + ';border-radius:.5em;padding:.45em .6em}'
      + '</style>';
    function kv(l, v) { return T(v) ? '<div class="kv"><b>' + l + '</b>' + E(v) + '</div>' : ''; }
    function sec(t, b) { return T(b) ? '<div class="sec"><h4>' + t + '</h4>' + b + '</div>' : ''; }
    function ul(a, f) { var r = rows(a); return r.length ? '<ul>' + r.map(function (x) { return '<li>' + E(f ? f(x) : x[0]) + '</li>'; }).join('') + '</ul>' : ''; }
    var ph = '<div class="ph">' + (T(S.photo) ? '<img src="' + S.photo + '" alt="">' : '') + '</div>';
    var top = '<div class="top">' + ph + '<div><div class="nm">' + E(S.name || 'Your Name') + '</div>' + (T(S.title) ? '<div class="tt">' + E(S.title) + '</div>' : '') + '</div></div>';
    var contact = kv('Mobile', S.mobile) + kv('Email', S.email) + kv('Present address', S.pres) + kv('Permanent address', S.perm) + kv('LinkedIn', S.linkedin) + kv('Website', S.web);
    var personal = kv("Father's name", S.father) + kv("Mother's name", S.mother) + kv('Date of birth', S.dob) + kv('Gender', S.gender) + kv('Marital status', S.marital) + kv('Religion', S.religion) + kv('Nationality', S.nationality) + kv('NID', S.nid)
      + rows(S.pi).map(function (r) { return kv(E(r[0]), r[1]); }).join('');
    var lng = ul(S.lng, function (r) { return r[0] + (T(r[1]) ? ' — ' + r[1] : ''); });
    var side = '<div class="sd">' + sec('Contact', contact) + sec('Personal', personal) + sec('Skills', ul(S.skl)) + sec('Languages', lng) + sec('Qualities', ul(S.qlt)) + '</div>';
    var edu = rows(S.edu).map(function (r) { return '<div class="it"><span class="pd">' + E(r[2]) + '</span><b>' + E(r[0]) + '</b><small>' + E(r[1]) + (T(r[3]) ? ' · ' + E(r[3]) : '') + '</small></div>'; }).join('');
    var exp = rows(S.exp).map(function (r) { return '<div class="it"><span class="pd">' + E(r[2]) + '</span><b>' + E(r[0]) + '</b><small>' + E(r[1]) + '</small></div>'; }).join('');
    var trn = rows(S.trn).map(function (r) { return '<div class="it"><b>' + E(r[0]) + '</b><small>' + E(r[1]) + '</small></div>'; }).join('');
    var ext = rows(S.extra).map(function (r) { var ls = T(r[1]).split('\n').filter(T).map(function (x) { return '<li>' + E(x) + '</li>'; }).join(''); return sec(E(r[0] || 'Details'), ls ? '<ul>' + ls + '</ul>' : ''); }).join('');
    var refs = rows(S.ref).map(function (r) { return '<div><b>' + E(r[0]) + '</b>' + [r[1], r[2], r[3], r[4] ? 'Mobile: ' + r[4] : ''].filter(T).map(function (x) { return '<br>' + E(x); }).join('') + '</div>'; }).join('');
    var dec = (T(S.decl) || T(S.date) || T(S.place)) ? (T(S.decl) ? '<p>' + E(S.decl) + '</p>' : '') + '<div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:1.6em;font-size:.85em"><span>' + (T(S.date) ? 'Date: ' + E(S.date) : '') + (T(S.place) ? ' &nbsp; Place: ' + E(S.place) : '') + '</span><span style="border-top:1.5px dotted #333;padding-top:.2em;min-width:10em;text-align:center"><b>' + E(S.name) + '</b></span></div>' : '';
    var main = '<div class="mn">' + sec('Objective', T(S.about) ? '<p>' + E(S.about) + '</p>' : '') + sec('Education', edu) + sec('Experience', exp) + sec('Training / Certificate', trn) + ext + sec('Reference', refs ? '<div class="rf">' + refs + '</div>' : '') + sec('Declaration', dec) + '</div>';
    return '<div class="smp">' + css + '<div class="cvpin">' + top + '<div class="bd">' + side + main + '</div></div></div>';
  };
  (window.CVT_META = window.CVT_META || []).push({ id: 'simple', name: 'Simple Clean', pages: 1, color: '#0f766e' });
})();
