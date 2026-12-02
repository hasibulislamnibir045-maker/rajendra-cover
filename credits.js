/* ===== ফুটার: ডেভেলপার (কোণায় ছোট বাটন) + কৃতজ্ঞতা/ক্রেডিট =====
   নতুন কাউকে ক্রেডিট দিতে নিচের CREDITS তালিকায় একটি লাইন যোগ করুন:
   { name:'নাম / পেজের নাম', note:'ছোট লেখা (কী সাহায্য করেছেন)', img:'credits/ছবি.jpg', url:'https://facebook.com/…' }
   ছবি না দিলে নামের প্রথম অক্ষর দেখাবে। তালিকা ফাঁকা থাকলে কৃতজ্ঞতা অংশটি দেখাবে না। */
(function () {
  var CREDITS = [
    { name: 'Rajendrian Short Stories', note: 'Special Thanks & Info Credit', img: 'Rajendrian.jpg', url: 'https://www.facebook.com/RajendrianShortStories1.0' }, 
  ];
  var el = document.getElementById('dev'); if (!el || typeof DEV === 'undefined') return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function safe(u) { return /^https?:\/\//i.test(u || '') ? u : ''; }
  function face(c, cls) {
    var i = c.img ? '<img alt="" loading="lazy" src="' + esc(c.img) + '" onerror="this.replaceWith(Object.assign(document.createElement(\'b\'),{textContent:\'' + esc((c.name || '?').charAt(0)) + '\'}))">' : '<b>' + esc((c.name || '?').charAt(0)) + '</b>';
    return '<span class="' + cls + '">' + i + '</span>';
  }
  var h = '';
  if (CREDITS.length) {
    h += '<div class="ft-th"><h4>💙 কৃতজ্ঞতা</h4><div class="ft-cr">' + CREDITS.map(function (c) {
      var u = safe(c.url), tag = u ? 'a' : 'div';
      return '<' + tag + ' class="ft-c"' + (u ? ' href="' + esc(u) + '" target="_blank" rel="noopener"' : '') + '>' + face(c, 'ft-i') + '<span><b>' + esc(c.name) + '</b>' + (c.note ? '<small>' + esc(c.note) + '</small>' : '') + '</span></' + tag + '>';
    }).join('') + '</div></div>';
  }
  h += '<div class="ft-row"><span class="ft-cp">© ' + new Date().getFullYear() + ' রাজেন্দ্র স্টুডেন্ট হাব</span>' +
    '<div class="ft-dv"><button type="button" class="ft-db" id="ftd" aria-expanded="false">' + face({ img: DEV.img, name: DEV.name }, 'ft-i s') + '<span><small>ডেভেলপার</small><b>' + esc(DEV.name) + '</b></span><em>▴</em></button>' +
    '<div class="ft-pop" id="ftp" hidden><b>' + esc(DEV.name) + '</b><span>' + esc(DEV.dept) + '</span><span>' + esc(DEV.college) + '</span><div><a href="https://wa.me/' + esc(DEV.whatsapp) + '" target="_blank" rel="noopener">WhatsApp</a><a href="' + esc(DEV.facebook) + '" target="_blank" rel="noopener">Facebook</a><a href="mailto:' + esc(DEV.email) + '">Gmail</a></div></div></div></div>';
  el.innerHTML = h; el.classList.add('ft');
  var b = document.getElementById('ftd'), p = document.getElementById('ftp');
  b.onclick = function (e) { e.stopPropagation(); p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); };
  document.addEventListener('click', function (e) { if (!p.hidden && !p.contains(e.target)) { p.hidden = true; b.setAttribute('aria-expanded', 'false'); } });
})();
