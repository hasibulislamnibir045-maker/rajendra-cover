/* ============================================================
   SPORTS ZONE :: live event scenes (cricket + football)
   SZFX.play(hostEl, kind, {who})  kind: four six wicket wide noball | goal pen_goal own_goal yellow red corner sub pso_goal pso_miss
   SZFX.pop(el, '+4')              score bounce + floating +runs
   SZFX.ballKind(ball) / SZFX.eventKind(ev)   DB row -> kind
   Each event plays a short "scene": dim backdrop + rotating light rays + SVG artwork + styled title.
   Self-contained (injects CSS) so the main-site popup can reuse it.
   ============================================================ */
(function () {
  if (window.SZFX) return;
  var css = '' +
    '.fx-host{position:relative;overflow:hidden}' +
    '.fx-l{position:absolute;inset:0;z-index:30;pointer-events:none;overflow:hidden;border-radius:inherit;container-type:inline-size;display:flex;align-items:center;justify-content:center;animation:fxl 2.5s ease both}' +
    '@keyframes fxl{0%{opacity:0}8%{opacity:1}86%{opacity:1}100%{opacity:0}}' +
    '.fx-bg{position:absolute;inset:0;background:radial-gradient(circle at 50% 55%,var(--c1) -30%,rgba(2,10,14,.9) 78%)}' +
    '.fx-bg::before{content:"";position:absolute;left:50%;top:50%;width:260%;aspect-ratio:1;margin:-130% 0 0 -130%;background:repeating-conic-gradient(from 0deg,var(--c2) 0 7deg,transparent 7deg 18deg);opacity:.32;-webkit-mask:radial-gradient(circle,#000 5%,transparent 55%);mask:radial-gradient(circle,#000 5%,transparent 55%);animation:fxspin 7s linear infinite}' +
    '@keyframes fxspin{to{transform:rotate(360deg)}}' +
    '.fx-art{position:absolute;inset:6% 4% 22%;width:92%;height:72%;overflow:visible}' +
    '.fx-t{position:relative;z-index:3;margin-top:34%;text-align:center;animation:fxt 2.5s cubic-bezier(.2,1.5,.35,1) both}' +
    '@keyframes fxt{0%{transform:scale(.1) rotate(-8deg);opacity:0}14%{transform:scale(1.25) rotate(-3deg);opacity:1}24%{transform:scale(1) rotate(-3deg)}88%{transform:scale(1) rotate(-3deg);opacity:1}100%{transform:scale(1.1) rotate(-3deg);opacity:0}}' +
    '.fx-t big{display:block;font-size:clamp(30px,15cqw,64px);font-weight:900;font-style:italic;letter-spacing:.03em;line-height:1;color:#fff;background:linear-gradient(180deg,#fff 10%,var(--c3) 90%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;-webkit-text-stroke:1.2px rgba(0,0,0,.45);filter:drop-shadow(0 3px 0 rgba(0,0,0,.55)) drop-shadow(0 0 14px var(--c2))}' +
    '.fx-t small{display:inline-block;margin-top:5px;font-size:clamp(10px,3.6cqw,13px);font-weight:800;letter-spacing:.04em;color:#fff;background:rgba(0,0,0,.55);border:1px solid var(--c2);border-radius:99px;padding:2px 10px;text-transform:uppercase}' +
    '@container (max-width:230px){.fx-art{display:none}.fx-t{margin-top:0}.fx-t big{font-size:24px}}' +
    /* artwork animations */
    '.fx-a{transform-box:fill-box;transform-origin:center}' +
    '.fx-ball6{animation:fxb6 1.5s .1s cubic-bezier(.3,.6,.4,1) both}@keyframes fxb6{0%{transform:translate(-80px,70px) scale(.5);opacity:0}12%{opacity:1}55%{transform:translate(20px,-30px) scale(1.5)}100%{transform:translate(95px,-80px) scale(.35);opacity:0}}' +
    '.fx-ghost{animation:fxb6 1.5s var(--d) cubic-bezier(.3,.6,.4,1) both;opacity:.0}.fx-ghost{filter:blur(1px)}' +
    '.fx-fw{transform-origin:center;transform-box:fill-box;animation:fxfw 1.1s var(--d) ease-out both;opacity:0}@keyframes fxfw{0%{transform:scale(.1);opacity:1}100%{transform:scale(1.6);opacity:0}}' +
    '.fx-ball4{animation:fxb4 1.2s .15s cubic-bezier(.2,.7,.3,1) both}@keyframes fxb4{0%{transform:translate(-130px,0) rotate(0);opacity:0}15%{opacity:1}100%{transform:translate(120px,0) rotate(900deg);opacity:0}}' +
    '.fx-sl{animation:fxsl 1s var(--d) ease-out both;transform-box:fill-box;transform-origin:right}@keyframes fxsl{0%{transform:scaleX(0);opacity:.9}60%{opacity:.8}100%{transform:scaleX(1) translateX(60px);opacity:0}}' +
    '.fx-rope{stroke-dasharray:4 5;animation:fxdash 1.2s linear infinite}@keyframes fxdash{to{stroke-dashoffset:-18}}' +
    '.fx-st{animation:fxst 1.6s .35s ease-out both;transform-box:fill-box;transform-origin:50% 100%}@keyframes fxst{0%{transform:none}18%{transform:rotate(var(--r)) translateX(var(--x))}100%{transform:rotate(calc(var(--r)*3)) translate(calc(var(--x)*4),30px);opacity:0}}' +
    '.fx-bail{animation:fxbail 1.4s .35s ease-out both}@keyframes fxbail{0%{transform:none}100%{transform:translate(var(--x),-60px) rotate(var(--r));opacity:0}}' +
    '.fx-ballw{animation:fxbw .45s .05s ease-in both}@keyframes fxbw{0%{transform:translate(120px,-20px) scale(.5);opacity:0}30%{opacity:1}100%{transform:translate(8px,0) scale(1)}}' +
    '.fx-net{animation:fxnet 1.4s .5s ease-out both;transform-box:fill-box;transform-origin:50% 0}@keyframes fxnet{0%{transform:none}20%{transform:scale(1.07,1.16)}40%{transform:scale(.97,.95)}60%{transform:scale(1.03,1.06)}100%{transform:none}}' +
    '.fx-gball{animation:fxgb 1s .1s cubic-bezier(.3,.7,.4,1) both}@keyframes fxgb{0%{transform:translate(0,95px) scale(1.7);opacity:0}15%{opacity:1}65%{transform:translate(0,12px) scale(.8)}100%{transform:translate(0,22px) scale(.78) rotate(200deg)}}' +
    '.fx-miss{animation:fxms 1.2s .1s ease-out both}@keyframes fxms{0%{transform:translate(0,95px) scale(1.7);opacity:0}25%{opacity:1}55%{transform:translate(-38px,8px) scale(.8)}100%{transform:translate(-120px,-40px) scale(.5) rotate(-300deg);opacity:0}}' +
    '.fx-pop2{animation:fxpp .5s .3s cubic-bezier(.2,1.8,.4,1) both;transform-box:fill-box;transform-origin:center;opacity:0}@keyframes fxpp{0%{transform:scale(0);opacity:0}100%{transform:scale(1);opacity:1}}' +
    '.fx-flip{position:absolute;z-index:2;left:50%;top:30%;width:19cqw;max-width:96px;aspect-ratio:3/4;margin:-12cqw 0 0 -9.5cqw;border-radius:9px;box-shadow:0 14px 34px rgba(0,0,0,.6),inset 0 0 0 3px rgba(255,255,255,.35);animation:fxcard 2.2s ease-out both}' +
    '.fx-flip::after{content:"";position:absolute;inset:0;border-radius:9px;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.65) 48%,transparent 62%);animation:fxsh 1.1s .7s ease-out both}@keyframes fxsh{0%{transform:translateX(-120%)}100%{transform:translateX(120%)}}' +
    '@keyframes fxcard{0%{transform:translateY(80px) rotateY(180deg) scale(.3);opacity:0}22%{transform:translateY(0) rotateY(0) scale(1.18);opacity:1}34%{transform:scale(1)}100%{transform:scale(1)}}' +
    '.fx-flash{position:absolute;width:10px;height:10px;border-radius:50%;background:#fff;box-shadow:0 0 16px 6px #fff;opacity:0;animation:fxfl .5s var(--d) ease-out both}@keyframes fxfl{0%{opacity:0;transform:scale(.2)}20%{opacity:1;transform:scale(1.4)}100%{opacity:0;transform:scale(.4)}}' +
    '.fx-flag{animation:fxfg 1.6s .1s ease-in-out both;transform-box:fill-box;transform-origin:0 50%}@keyframes fxfg{0%{transform:scaleX(.1) skewY(0)}20%{transform:scaleX(1) skewY(-10deg)}40%{transform:scaleX(.85) skewY(8deg)}60%{transform:scaleX(1) skewY(-8deg)}80%{transform:scaleX(.9) skewY(6deg)}100%{transform:scaleX(1) skewY(0)}}' +
    '.fx-up2{animation:fxu2 1.6s .1s ease-in-out both}.fx-dn2{animation:fxd2 1.6s .1s ease-in-out both}@keyframes fxu2{0%{transform:translate(-40px,60px);opacity:0}25%{opacity:1}100%{transform:translate(-22px,-20px)}}@keyframes fxd2{0%{transform:translate(40px,-60px);opacity:0}25%{opacity:1}100%{transform:translate(22px,20px)}}' +
    '.fx-p{position:absolute;left:50%;top:42%;width:8px;height:12px;border-radius:2px;opacity:0;animation:fxp 1.8s .2s cubic-bezier(.1,.7,.3,1) both}@keyframes fxp{0%{transform:translate(0,0) rotate(0);opacity:1}100%{transform:translate(var(--x),var(--y)) rotate(var(--r));opacity:0}}' +
    '.fx-shake{animation:fxshake .6s}@keyframes fxshake{15%{transform:translateX(-7px)}35%{transform:translateX(7px)}55%{transform:translateX(-5px)}75%{transform:translateX(3px)}}' +
    '.fx-pop{display:inline-block;animation:fxpop .75s cubic-bezier(.2,1.6,.4,1)}@keyframes fxpop{0%{transform:scale(1)}30%{transform:scale(1.45);text-shadow:0 0 18px currentColor}100%{transform:scale(1)}}' +
    '.fx-up{position:absolute;z-index:31;font-weight:900;font-size:20px;color:#fbbf24;pointer-events:none;text-shadow:0 2px 6px rgba(0,0,0,.5);animation:fxup 1.3s ease-out both}@keyframes fxup{0%{transform:translateY(8px) scale(.6);opacity:0}25%{opacity:1}100%{transform:translateY(-34px) scale(1.2);opacity:0}}' +
    '@media (prefers-reduced-motion:reduce){.fx-bg::before,.fx-art *{animation:none!important}.fx-art{opacity:.9}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var ball = function (cls, extra) { return '<g class="fx-a ' + cls + '" ' + (extra || '') + '><circle r="11" fill="#d32f2f" stroke="#7f1313" stroke-width="1.5"/><path d="M-9 -4 Q0 -9 9 -4 M-9 4 Q0 9 9 4" fill="none" stroke="#fff" stroke-width="1.3" stroke-dasharray="2 2"/></g>'; };
  var sball = function (cls, x) { return '<g class="fx-a ' + cls + '" ' + (x || '') + '><circle r="12" fill="#fff" stroke="#222" stroke-width="1.5"/><path d="M0 -5 L5 -1 L3 5 L-3 5 L-5 -1Z" fill="#222"/><path d="M0 -12 V-5 M12 -2 L5 -1 M7 10 L3 5 M-7 10 L-3 5 M-12 -2 L-5 -1" stroke="#222" stroke-width="1.2"/></g>'; };
  var svg = function (inner) { return '<svg class="fx-art" viewBox="0 0 200 110" preserveAspectRatio="xMidYMid meet">' + inner + '</svg>'; };
  var spark = function (x, y, d, c) { var l = ''; for (var i = 0; i < 10; i++) { var a = i * 36 * Math.PI / 180; l += '<line x1="' + (Math.cos(a) * 4).toFixed(1) + '" y1="' + (Math.sin(a) * 4).toFixed(1) + '" x2="' + (Math.cos(a) * 17).toFixed(1) + '" y2="' + (Math.sin(a) * 17).toFixed(1) + '"/>'; } return '<g transform="translate(' + x + ' ' + y + ')"><g class="fx-fw" style="--d:' + d + 's" stroke="' + c + '" stroke-width="2.4" stroke-linecap="round">' + l + '</g></g>'; };
  var goalArt = function (miss) {
    var grid = ''; for (var i = 0; i <= 12; i++) grid += '<line x1="' + (45 + i * 9.2) + '" y1="18" x2="' + (45 + i * 9.2) + '" y2="78"/>'; for (var j = 0; j <= 6; j++) grid += '<line x1="45" y1="' + (18 + j * 10) + '" x2="155" y2="' + (18 + j * 10) + '"/>';
    return svg('<g class="fx-net" stroke="rgba(255,255,255,.55)" stroke-width="1">' + grid + '</g><path d="M45 80 V18 H155 V80" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>' + (miss ? '<g transform="translate(100 24)">' + sball('fx-miss') + '</g><text x="100" y="64" text-anchor="middle" font-size="40" class="fx-a fx-pop2">❌</text>' : '<g transform="translate(100 24)">' + sball('fx-gball') + '</g>') + '<path d="M20 88 H180" stroke="#8bd18b" stroke-width="3" stroke-dasharray="3 5"/>');
  };
  var ART = {
    six: function () { return svg('<path d="M10 100 Q100 -40 190 12" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="2" stroke-dasharray="3 5"/><g transform="translate(70 70)">' + ball('fx-ghost', 'style="--d:.0s"') + '</g><g transform="translate(95 60)">' + ball('fx-ball6') + '</g>' + spark(48, 28, .5, '#fde047') + spark(150, 24, .7, '#f472b6') + spark(100, 12, .9, '#67e8f9') + spark(170, 62, 1.0, '#fde047') + spark(30, 64, 1.1, '#a78bfa')); },
    four: function () { return svg('<ellipse cx="100" cy="86" rx="92" ry="20" fill="rgba(0,0,0,.25)"/><ellipse class="fx-rope" cx="100" cy="86" rx="92" ry="20" fill="none" stroke="#fff" stroke-width="2.5"/><g transform="translate(100 84)">' + ball('fx-ball4') + '</g><g stroke="#a7f3d0" stroke-width="3" stroke-linecap="round"><line class="fx-sl" style="--d:.2s" x1="30" y1="76" x2="90" y2="76"/><line class="fx-sl" style="--d:.3s" x1="20" y1="84" x2="95" y2="84"/><line class="fx-sl" style="--d:.4s" x1="35" y1="92" x2="88" y2="92"/></g>'); },
    wicket: function () { return svg('<g transform="translate(0 4)"><rect class="fx-st" style="--r:-12deg;--x:-6px" x="80" y="26" width="7" height="62" rx="2" fill="#f3e2a9" stroke="#8a6d1a"/><rect class="fx-st" style="--r:4deg;--x:0px" x="96.5" y="26" width="7" height="62" rx="2" fill="#f3e2a9" stroke="#8a6d1a"/><rect class="fx-st" style="--r:14deg;--x:7px" x="113" y="26" width="7" height="62" rx="2" fill="#f3e2a9" stroke="#8a6d1a"/><rect class="fx-bail" style="--x:-30px;--r:-200deg" x="82" y="21" width="15" height="4" rx="1.5" fill="#e11d48"/><rect class="fx-bail" style="--x:34px;--r:240deg" x="104" y="21" width="15" height="4" rx="1.5" fill="#e11d48"/></g><g transform="translate(100 56)">' + ball('fx-ballw') + '</g>' + spark(100, 50, .45, '#fca5a5')); },
    wide: function () { return svg('<g stroke="#fde68a" stroke-width="5" stroke-linecap="round"><line class="fx-sl" style="--d:.1s" x1="20" y1="44" x2="85" y2="44"/><line class="fx-sl" style="--d:.2s" x1="180" y1="44" x2="115" y2="44"/></g><text x="100" y="58" text-anchor="middle" font-size="46" class="fx-a fx-pop2">↔️</text>'); },
    goal: function () { return goalArt(false); }, pso_goal: function () { return goalArt(false); }, pso_miss: function () { return goalArt(true); },
    corner: function () { return svg('<path d="M30 100 A60 60 0 0 1 90 40" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="4 5"/><line x1="30" y1="100" x2="30" y2="14" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path class="fx-flag" d="M32 14 L92 30 L32 48Z" fill="#fbbf24" stroke="#92400e" stroke-width="2"/><g transform="translate(130 86)">' + sball('fx-ball4') + '</g>'); },
    sub: function () { return svg('<g class="fx-a fx-up2"><path d="M100 14 L128 52 H110 V92 H90 V52 H72Z" fill="#22c55e" stroke="#065f2c" stroke-width="3"/></g><g class="fx-a fx-dn2"><path d="M100 96 L72 58 H90 V18 H110 V58 H128Z" fill="#ef4444" stroke="#7f1d1d" stroke-width="3"/></g>'); }
  };
  var K = {
    four: { t: 'FOUR', c1: '#15803d', c2: '#34d399', c3: '#86efac', art: 'four' }, six: { t: 'SIX', c1: '#6d28d9', c2: '#f5b301', c3: '#fde047', art: 'six', conf: 1 },
    wicket: { t: 'OUT!', c1: '#b91c1c', c2: '#f87171', c3: '#fecaca', art: 'wicket' },
    wide: { t: 'WIDE', c1: '#b45309', c2: '#fbbf24', c3: '#fde68a', art: 'wide' }, noball: { t: 'NO BALL', c1: '#b45309', c2: '#fbbf24', c3: '#fde68a', art: 'wide' },
    goal: { t: 'GOAL!', c1: '#0f6b3a', c2: '#facc15', c3: '#fde047', art: 'goal', conf: 1 }, pen_goal: { t: 'PENALTY GOAL', c1: '#0f6b3a', c2: '#facc15', c3: '#fde047', art: 'goal', conf: 1 }, own_goal: { t: 'OWN GOAL', c1: '#7c2d12', c2: '#fb923c', c3: '#fed7aa', art: 'goal' },
    pso_goal: { t: 'SCORED!', c1: '#0f6b3a', c2: '#86efac', c3: '#bbf7d0', art: 'pso_goal', conf: 1 }, pso_miss: { t: 'MISSED', c1: '#7f1d1d', c2: '#f87171', c3: '#fecaca', art: 'pso_miss' },
    yellow: { t: 'YELLOW CARD', c1: '#a16207', c2: '#facc15', c3: '#fef08a', card: '#facc15', flash: 1 }, red: { t: 'RED CARD', c1: '#991b1b', c2: '#f87171', c3: '#fecaca', card: '#ef4444', flash: 1 },
    corner: { t: 'CORNER', c1: '#075985', c2: '#38bdf8', c3: '#bae6fd', art: 'corner' }, sub: { t: 'SUBSTITUTION', c1: '#0f766e', c2: '#5eead4', c3: '#ccfbf1', art: 'sub' }
  };
  var COLS = ['#facc15', '#22c55e', '#38bdf8', '#f472b6', '#fb923c', '#fff'];
  var queue = new WeakMap(), esc = function (s) { return String(s || '').replace(/[<>&"]/g, ''); };

  function build(kind, o) {
    var k = K[kind]; if (!k) return null; o = o || {};
    var l = document.createElement('div'); l.className = 'fx-l fx-' + kind; l.style.cssText = '--c1:' + k.c1 + ';--c2:' + k.c2 + ';--c3:' + k.c3;
    var h = '<div class="fx-bg"></div>';
    if (k.art) h += ART[k.art]();
    if (k.card) { h += '<span class="fx-flip" style="background:' + k.card + '"></span>'; if (k.flash) for (var f = 0; f < 6; f++) h += '<i class="fx-flash" style="left:' + (8 + Math.round(Math.random() * 84)) + '%;top:' + (8 + Math.round(Math.random() * 50)) + '%;--d:' + (0.2 + f * 0.28).toFixed(2) + 's"></i>'; }
    if (k.conf) for (var i = 0; i < 22; i++) { var a = Math.random() * 6.283, d = 60 + Math.random() * 150; h += '<i class="fx-p" style="background:' + COLS[i % COLS.length] + ';--x:' + Math.round(Math.cos(a) * d) + 'px;--y:' + Math.round(Math.sin(a) * d - 20) + 'px;--r:' + Math.round(Math.random() * 720 - 360) + 'deg"></i>'; }
    h += '<div class="fx-t"><big>' + k.t + '</big>' + (o.who ? '<small>' + esc(o.who) + '</small>' : '') + '</div>';
    l.innerHTML = h; return l;
  }
  function run(host, kind, o) {
    if (!host || !K[kind]) return; host.classList.add('fx-host');
    var l = build(kind, o); if (!l) return;
    if (kind === 'wicket') { host.classList.remove('fx-shake'); void host.offsetWidth; host.classList.add('fx-shake'); setTimeout(function () { host.classList.remove('fx-shake'); }, 650); }
    host.appendChild(l); setTimeout(function () { if (l.parentNode) l.parentNode.removeChild(l); }, 2600);
  }
  window.SZFX = {
    play: function (host, kind, o) {
      if (!host) return; var q = queue.get(host) || { t: 0 }, now = Date.now(), at = Math.max(now, q.t), wait = at - now;
      q.t = at + 2300; queue.set(host, q);
      if (wait <= 0) run(host, kind, o); else setTimeout(function () { run(host, kind, o); }, wait);
    },
    pop: function (el, txt) {
      if (!el) return; el.classList.remove('fx-pop'); void el.offsetWidth; el.classList.add('fx-pop');
      if (txt && el.parentNode) { var p = el.offsetParent || el.parentNode, f = document.createElement('span'); f.className = 'fx-up'; f.textContent = txt; f.style.left = (el.offsetLeft + el.offsetWidth / 2 - 14) + 'px'; f.style.top = (el.offsetTop - 6) + 'px'; p.appendChild(f); setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 1400); }
    },
    ballKind: function (b) {
      if (!b) return null; if (b.wicket_type && b.wicket_type !== 'retired') return 'wicket';
      if (b.extra_type === 'wd') return 'wide'; if (b.extra_type === 'nb') return b.runs_bat >= 6 ? 'six' : (b.runs_bat === 4 ? 'four' : 'noball');
      if (!b.extra_type && b.runs_bat === 6) return 'six'; if (!b.extra_type && b.runs_bat === 4) return 'four';
      return (b.runs_bat + (b.extra_runs || 0)) > 0 ? 'run' : null;
    },
    eventKind: function (e) { return e && !e.voided && K[e.type] && e.type !== 'run' ? e.type : null; }
  };
})();
