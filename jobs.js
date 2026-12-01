/* ===== Sorkari chakrir official link =====
   Niyom: shudhu .gov.bd, .mil.bd, teletalk.com.bd ba Bangladesh Bank (bb.org.bd) domain.
   Onno kono "jobs" site ekhane jog korben na (nokol site ache). */
(function () {
  var G = [['all', 'সব'], ['bcs', 'বিসিএস'], ['teach', 'শিক্ষক'], ['bank', 'ব্যাংক'], ['def', 'প্রতিরক্ষা'], ['police', 'পুলিশ'], ['law', 'বিচার বিভাগ']];
  var L = [
    ['all', 'Teletalk Alljobs', 'অনেক সরকারি দপ্তরের চাকরি ও আবেদন', 'https://alljobs.teletalk.com.bd/'],
    ['bcs', 'সরকারি কর্ম কমিশন (BPSC)', 'বিসিএস ও নন-ক্যাডার বিজ্ঞপ্তি', 'https://bpsc.gov.bd/'],
    ['bcs', 'BPSC অনলাইন আবেদন', 'কমিশনের Teletalk আবেদন পোর্টাল', 'https://bpsc.teletalk.com.bd/'],
    ['teach', 'NTRCA', 'বেসরকারি শিক্ষক নিবন্ধন ও নিয়োগ', 'https://ntrca.gov.bd/'],
    ['teach', 'প্রাথমিক শিক্ষা অধিদপ্তর', 'প্রাথমিক শিক্ষক নিয়োগের নোটিশ', 'https://dpe.gov.bd/pages/notices'],
    ['bank', 'বাংলাদেশ ব্যাংক e-Recruitment', 'ব্যাংকার্স সিলেকশন কমিটির আবেদন', 'https://erecruitment.bb.org.bd/'],
    ['def', 'বাংলাদেশ সেনাবাহিনী', 'অফিসিয়াল ভর্তি পোর্টাল', 'https://join.army.mil.bd/'],
    ['def', 'বাংলাদেশ নৌবাহিনী', 'অফিসিয়াল ভর্তি পোর্টাল', 'https://joinnavy.navy.mil.bd/'],
    ['def', 'বাংলাদেশ বিমান বাহিনী', 'অফিসিয়াল ভর্তি পোর্টাল', 'https://joinairforce.baf.mil.bd/'],
    ['police', 'বাংলাদেশ পুলিশ', 'নিয়োগ সংক্রান্ত তথ্য', 'https://www.police.gov.bd/en/recruitment_information'],
    ['law', 'জুডিশিয়াল সার্ভিস কমিশন', 'সহকারী জজ নিয়োগ', 'https://bjsc.gov.bd/']
  ];
  var cur = 'all';
  function draw() {
    var w = document.getElementById('jbw'); if (!w) return;
    w.innerHTML = '<div class="jb-tabs">' + G.map(function (g) { return '<button type="button" data-g="' + g[0] + '" class="' + (g[0] === cur ? 'on' : '') + '">' + g[1] + '</button>'; }).join('') + '</div>' +
      '<div class="h-list">' + L.filter(function (x) { return cur === 'all' || x[0] === cur; }).map(function (x) {
        var host = x[3].split('/')[2];
        return '<a class="h-li" href="' + x[3] + '" target="_blank" rel="noopener"><span>' + hIcon('brief') + '</span><div><b>' + x[1] + '</b><small>' + x[2] + '</small><code>' + host + '</code></div>' + hIcon('right') + '</a>';
      }).join('') + '</div>' +
      '<p class="rz-note">⚠️ শুধু সরকারি ও অফিসিয়াল ওয়েবসাইটের লিংক। আবেদনের আগে ব্রাউজারের ঠিকানাটা মিলিয়ে নিন, আর চাকরির নামে কাউকে টাকা পাঠানোর আগে মূল বিজ্ঞপ্তি দেখুন।</p>';
    w.querySelector('.jb-tabs').onclick = function (e) { var b = e.target.closest('button'); if (b) { cur = b.dataset.g; draw(); } };
  }
  window.jobsOpen = function (g) { cur = g || 'all'; openV('jobs'); };
  VW.jobs = ['সরকারি চাকরি', '<div id="jbw"></div>', draw];
})();
