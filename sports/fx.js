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

/* ============================================================
   FULL-SCREEN STAGE  (SZFX.stage)  — realistic scenes, any page.
   Edge-less: feathered colour wash fades into the page, no border.
   ============================================================ */
(function () {
  if (!window.SZFX || window.SZFX.stage) return;
  var css = '' +
    '.fxs{position:fixed;inset:0;z-index:2147483000;pointer-events:none;display:flex;align-items:center;justify-content:center;animation:fxsio 3.4s ease both;container-type:inline-size}' +
    '@keyframes fxsio{0%{opacity:0}9%{opacity:1}84%{opacity:1}100%{opacity:0}}' +
    '.fxs-bg{position:absolute;inset:-10%;background:radial-gradient(ellipse 70% 60% at 50% 50%,color-mix(in srgb,var(--c1) 88%,#000) 0,color-mix(in srgb,var(--c1) 62%,transparent) 42%,transparent 76%)}' +
    '.fxs-bg::before{content:"";position:absolute;left:50%;top:50%;width:170vmax;aspect-ratio:1;margin:-85vmax 0 0 -85vmax;background:repeating-conic-gradient(from 0deg,var(--c2) 0 6deg,transparent 6deg 16deg);opacity:.22;-webkit-mask:radial-gradient(circle,#000 0,transparent 38%);mask:radial-gradient(circle,#000 0,transparent 38%);animation:fxspin 9s linear infinite}' +
    '.fxs-in{position:relative;width:min(96vw,640px);display:flex;flex-direction:column;align-items:center;container-type:inline-size}' +
    '.fxs-svg{width:100%;height:auto;overflow:visible;filter:drop-shadow(0 12px 22px rgba(0,0,0,.45))}' +
    '.fxs-t{margin-top:-2%;text-align:center;animation:fxt 3.4s cubic-bezier(.2,1.5,.35,1) both}' +
    '.fxs-t big{display:block;font-size:clamp(40px,17cqw,92px);font-weight:900;font-style:italic;letter-spacing:.03em;line-height:1;background:linear-gradient(180deg,#fff 8%,var(--c3) 92%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;-webkit-text-stroke:1.5px rgba(0,0,0,.5);filter:drop-shadow(0 4px 0 rgba(0,0,0,.55)) drop-shadow(0 0 18px var(--c2))}' +
    '.fxs-t small{display:inline-block;margin-top:6px;font-size:clamp(11px,3.6cqw,16px);font-weight:800;letter-spacing:.05em;color:#fff;background:rgba(0,0,0,.55);border:1px solid var(--c2);border-radius:99px;padding:3px 12px;text-transform:uppercase}' +
    '.fxs-t em{display:block;margin-top:4px;font-style:normal;font-size:clamp(11px,3.4cqw,15px);font-weight:700;color:#fff;text-shadow:0 2px 6px #000}' +
    '.fxs-e{position:absolute;bottom:-4%;font-size:clamp(22px,7cqw,42px);opacity:0;animation:fxsem 2.6s var(--d) ease-out both;filter:drop-shadow(0 3px 4px rgba(0,0,0,.5))}' +
    '@keyframes fxsem{0%{transform:translateY(0) scale(.4) rotate(0);opacity:0}15%{opacity:1}100%{transform:translateY(var(--y)) translateX(var(--x)) scale(1.15) rotate(var(--r));opacity:0}}' +
    /* svg motion helpers: origins are in viewBox units */
    '.fxs-svg *{transform-box:view-box}' +
    '.fxs .s-a{animation-fill-mode:both;animation-timing-function:linear}' +
    /* batter swing (six) */
    '.fxs .sw6{transform-origin:138px 142px;animation:sw6 3s .0s cubic-bezier(.4,0,.2,1) both}@keyframes sw6{0%{transform:rotate(130deg)}22%{transform:rotate(150deg)}38%{transform:rotate(-8deg)}100%{transform:rotate(-168deg)}}' +
    '.fxs .sw4{transform-origin:138px 142px;animation:sw4 3s both cubic-bezier(.4,0,.2,1)}@keyframes sw4{0%{transform:rotate(120deg)}22%{transform:rotate(138deg)}38%{transform:rotate(-6deg)}100%{transform:rotate(-100deg)}}' +
    '.fxs .bat-body{animation:bbody 3s both ease-in-out;transform-origin:125px 185px}@keyframes bbody{0%,20%{transform:rotate(-4deg)}38%{transform:rotate(6deg)}100%{transform:rotate(2deg)}}' +
    '.fxs .b6{animation:b6 3s both}@keyframes b6{0%{transform:translate(250px,-40px) scale(.35);opacity:0;animation-timing-function:cubic-bezier(.5,0,.8,.6)}8%{opacity:1}36%{transform:translate(30px,0) scale(1);animation-timing-function:cubic-bezier(.2,.7,.4,1)}62%{transform:translate(120px,-135px) scale(.9)}100%{transform:translate(260px,-290px) scale(.35);opacity:.0}}' +
    '.fxs .tr6{animation:tr6 3s both}@keyframes tr6{0%,36%{opacity:0;stroke-dashoffset:260}50%{opacity:.8}100%{opacity:0;stroke-dashoffset:0}}' +
    '.fxs .b4{animation:b4 3s both}@keyframes b4{0%{transform:translate(250px,-40px) scale(.35);opacity:0;animation-timing-function:cubic-bezier(.5,0,.8,.6)}8%{opacity:1}36%{transform:translate(30px,0) scale(1);animation-timing-function:ease-out}50%{transform:translate(95px,4px) scale(.95)}56%{transform:translate(110px,-9px) scale(.95)}62%{transform:translate(135px,6px) scale(.92)}68%{transform:translate(150px,-5px) scale(.9)}100%{transform:translate(215px,8px) scale(.82)}}' +
    '.fxs .brd{animation:brd 3s both}@keyframes brd{0%,72%{filter:none;transform:none}78%{filter:brightness(2.2);transform:scale(1.08)}88%{filter:brightness(1.4);transform:scale(1)}100%{filter:none}}' +
    '.fxs .rope{stroke-dasharray:5 6;animation:fxdash 1.2s linear infinite}' +
    '.fxs .flsh{animation:flsh 3s both}@keyframes flsh{0%,36%{opacity:0;transform:scale(.2)}40%{opacity:1;transform:scale(1.3)}60%{opacity:0;transform:scale(1.8)}100%{opacity:0}}' +
    '.fxs .fw{animation:fxfw 1.4s var(--d) ease-out both;transform-origin:var(--o)}' +
    /* wicket */
    '.fxs .bw{animation:bw 3s both}@keyframes bw{0%{transform:translate(70px,-110px) scale(.25);opacity:0;animation-timing-function:cubic-bezier(.6,0,.9,.6)}10%{opacity:1}30%{transform:translate(0,0) scale(1)}34%{transform:translate(-40px,30px) scale(.9);animation-timing-function:ease-out}60%{transform:translate(-120px,70px) scale(.8) rotate(-300deg)}100%{transform:translate(-160px,60px) scale(.8);opacity:0}}' +
    '.fxs .stp{animation:stp 3s both;transform-origin:var(--ox) 215px}@keyframes stp{0%,30%{transform:none;opacity:1}38%{transform:rotate(calc(var(--r)*.6)) translate(calc(var(--x)*.4),-4px)}70%{transform:rotate(var(--r)) translate(var(--x),24px);opacity:1}100%{transform:rotate(calc(var(--r)*1.4)) translate(calc(var(--x)*1.6),40px);opacity:0}}' +
    '.fxs .bl{animation:bl 3s both}@keyframes bl{0%,30%{transform:none}100%{transform:translate(var(--x),-120px) rotate(var(--r));opacity:0}}' +
    '.fxs .dust{animation:dust 2.2s 1s ease-out both;transform-origin:var(--o)}@keyframes dust{0%{transform:scale(.2);opacity:.7}100%{transform:scale(2.4);opacity:0}}' +
    '.fxs .fg{animation:fg 3s both}@keyframes fg{0%,30%{opacity:0;transform:scale(.3)}36%{opacity:1;transform:scale(1.2)}60%,100%{opacity:0;transform:scale(2)}}' +
    '.fxs .fing{animation:fing 3s both;transform-origin:325px 150px}@keyframes fing{0%,35%{transform:rotate(-70deg);opacity:0}48%{transform:rotate(8deg);opacity:1}100%{transform:rotate(0);opacity:1}}' +
    /* umpire */
    '.fxs .ua{animation:ua 3s both}@keyframes ua{0%{transform:rotate(0)}22%{transform:rotate(var(--a))}100%{transform:rotate(var(--a))}}' +
    '.fxs .ub{animation:fxpp .5s .2s cubic-bezier(.2,1.8,.4,1) both}' +
    /* goal */
    '.fxs .gk{animation:gk 3s both;transform-origin:200px 170px}@keyframes gk{0%,24%{transform:none}52%{transform:translate(-62px,-10px) rotate(-62deg)}100%{transform:translate(-70px,-4px) rotate(-70deg)}}' +
    '.fxs .gb{animation:gb 3s both}@keyframes gb{0%{transform:translate(0,95px) scale(2.2);opacity:0;animation-timing-function:cubic-bezier(.3,.8,.5,1)}8%{opacity:1}42%{transform:translate(78px,-72px) scale(.95)}52%{transform:translate(78px,-72px) scale(.9)}64%{transform:translate(70px,-52px) scale(.86)}72%{transform:translate(66px,-60px) scale(.86)}100%{transform:translate(64px,-50px) scale(.86) rotate(260deg)}}' +
    '.fxs .gbm{animation:gbm 3s both}@keyframes gbm{0%{transform:translate(0,95px) scale(2.2);opacity:0;animation-timing-function:cubic-bezier(.3,.8,.5,1)}8%{opacity:1}40%{transform:translate(-92px,-70px) scale(.95)}48%{transform:translate(-100px,-62px) scale(.95)}100%{transform:translate(-200px,40px) scale(1.3) rotate(-420deg);opacity:0}}' +
    '.fxs .gnet{animation:gnet 3s both;transform-origin:200px 60px}@keyframes gnet{0%,40%{transform:none}46%{transform:scale(1.09,1.16)}56%{transform:scale(.97,.94)}66%{transform:scale(1.03,1.06)}100%{transform:none}}' +
    '.fxs .gpost{animation:gpost 3s both}@keyframes gpost{0%,42%{stroke:#fff}46%{stroke:#fca5a5}70%,100%{stroke:#fff}}' +
    /* referee */
    '.fxs .ra{animation:ra 3s both;transform-origin:182px 128px}@keyframes ra{0%,12%{transform:rotate(0)}28%{transform:rotate(-168deg)}100%{transform:rotate(-168deg)}}' +
    '.fxs .rc{animation:rc 3s both}@keyframes rc{0%,22%{opacity:0;transform:scale(.3)}32%{opacity:1;transform:scale(1.25)}42%,100%{opacity:1;transform:scale(1)}}' +
    '.fxs .rcs{animation:rcs 1.2s 1s ease-in-out infinite;transform-origin:182px 48px}@keyframes rcs{50%{transform:rotate(-5deg) scale(1.04)}}' +
    '.fxs .cam{animation:fxfl .5s var(--d) ease-out both}' +
    /* corner */
    '.fxs .cb{animation:cb 3s both}@keyframes cb{0%,12%{transform:translate(0,0) scale(1)}30%{transform:translate(-30px,-80px) scale(1.05);}58%{transform:translate(120px,-115px) scale(.95)}78%{transform:translate(215px,-60px) scale(.85)}100%{transform:translate(215px,-50px) scale(.8);opacity:.0}}' +
    '.fxs .cfl{transform-origin:28px 70px;animation:fxfg 2.4s ease-in-out infinite}' +
    /* sub */
    '.fxs .sbi{animation:sbi 3s both}@keyframes sbi{0%,10%{transform:translateY(40px);opacity:0}28%,100%{transform:none;opacity:1}}' +
    '.fxs .sbp{animation:sbp .9s ease-in-out infinite alternate}@keyframes sbp{to{transform:translateY(var(--y))}}' +
    '@media (prefers-reduced-motion:reduce){.fxs *{animation-duration:.01s!important}}';
  var st = document.createElement('style'); st.textContent = css + '.fxs-e,.fxs-svg text,.fxs-svg tspan{font-family:"Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif}'; document.head.appendChild(st);
  if (!document.getElementById('szfx-noto')) { var lk = document.createElement('link'); lk.id = 'szfx-noto'; lk.rel = 'stylesheet'; lk.href = 'https://fonts.googleapis.com/css2?family=Noto+Color+Emoji&display=swap'; document.head.appendChild(lk); }

  var S = function (inner) { return '<svg class="fxs-svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid meet">' + inner + '</svg>'; };
  var ballC = '<circle r="9" fill="#c62828" stroke="#6d1010" stroke-width="1.5"/><path d="M-7.5 -3.5 Q0 -8 7.5 -3.5 M-7.5 3.5 Q0 8 7.5 3.5" fill="none" stroke="#fff" stroke-width="1.2" stroke-dasharray="2 2"/><ellipse cx="-3" cy="-4" rx="3" ry="2" fill="#fff" opacity=".35"/>';
  var sball = '<circle r="11" fill="#fff" stroke="#222" stroke-width="1.5"/><path d="M0 -4.5 L4.6 -1 L2.8 4.5 L-2.8 4.5 L-4.6 -1Z" fill="#222"/><path d="M0 -11 V-4.5 M11 -2 L4.6 -1 M6 9 L2.8 4.5 M-6 9 L-2.8 4.5 M-11 -2 L-4.6 -1" stroke="#222" stroke-width="1.1"/><ellipse cx="-4" cy="-5" rx="3" ry="2" fill="#fff" opacity=".5"/>';
  var crowd = function (y, n, col) { var h = ''; for (var i = 0; i < n; i++) { var x = 8 + i * (384 / (n - 1)), r = 7 + (i * 7 % 3); h += '<circle cx="' + x.toFixed(0) + '" cy="' + (y + (i % 2) * 5) + '" r="' + r + '" fill="' + col + '"/>'; if (i % 5 === 2) h += '<circle class="cam" style="--d:' + (0.2 + (i % 7) * 0.35).toFixed(2) + 's" cx="' + x.toFixed(0) + '" cy="' + (y - 4) + '" r="2.4" fill="#fff"/>'; } return '<g opacity=".55">' + h + '</g>'; };
  var field = '<ellipse cx="200" cy="262" rx="215" ry="34" fill="#2f8f3e" opacity=".9"/><ellipse cx="200" cy="262" rx="215" ry="34" fill="none" stroke="#1d6a2b" stroke-width="2"/><rect x="170" y="238" width="60" height="48" rx="4" fill="#d9c27a" opacity=".55"/>';
  var spark = function (x, y, d, c, big) { var l = ''; for (var i = 0; i < 12; i++) { var a = i * 30 * Math.PI / 180; l += '<line x1="' + (Math.cos(a) * 5).toFixed(1) + '" y1="' + (Math.sin(a) * 5).toFixed(1) + '" x2="' + (Math.cos(a) * (big ? 30 : 20)).toFixed(1) + '" y2="' + (Math.sin(a) * (big ? 30 : 20)).toFixed(1) + '"/>'; } return '<g transform="translate(' + x + ' ' + y + ')"><g class="fw" style="--d:' + d + 's;--o:0 0" stroke="' + c + '" stroke-width="2.6" stroke-linecap="round">' + l + '</g></g>'; };

  /* batter facing right; ground y=250 */
  var batter = function (cls) {
    return '<g class="bat-body"><path d="M125 186 L106 250 M125 186 L146 250" stroke="#f1f5f9" stroke-width="11" stroke-linecap="round" fill="none"/><path d="M99 252 h16 M138 252 h18" stroke="#111" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M125 190 L131 132" stroke="#f8fafc" stroke-width="19" stroke-linecap="round"/><circle cx="134" cy="112" r="11" fill="#e0ac84"/><path d="M122 112 a12 12 0 0 1 24 -2 l-1 5 h-23z" fill="#1e3a8a"/><path d="M143 114 h8" stroke="#1e3a8a" stroke-width="3" stroke-linecap="round"/>' +
      '<g class="' + cls + '"><path d="M131 138 L138 142" stroke="#e0ac84" stroke-width="7" stroke-linecap="round"/><g><rect x="134" y="140" width="9" height="30" rx="3" fill="#7a4a1c"/><rect x="131.5" y="168" width="14" height="52" rx="4" fill="#e6c78a" stroke="#8a6a2c" stroke-width="1.3"/><rect x="133" y="172" width="11" height="3" fill="#b8860b" opacity=".6"/></g></g></g>';
  };
  var umpire = function (aL, aR) {
    var arm = function (side, a) { var sx = side * 17; return '<g class="ua" style="--a:' + a + 'deg;transform-origin:' + (200 + sx) + 'px 112px"><path d="M' + (200 + sx) + ' 112 L' + (200 + sx) + ' 168" stroke="#f8fafc" stroke-width="10" stroke-linecap="round"/><circle cx="' + (200 + sx) + '" cy="172" r="6.5" fill="#e0ac84"/></g>'; };
    return '<g><path d="M188 190 L186 262 M212 190 L214 262" stroke="#1e293b" stroke-width="12" stroke-linecap="round"/><path d="M200 108 L200 196" stroke="#f8fafc" stroke-width="34" stroke-linecap="round"/><path d="M183 118 L217 118" stroke="#cbd5e1" stroke-width="3"/><circle cx="200" cy="80" r="15" fill="#e0ac84"/><path d="M183 76 a17 14 0 0 1 34 0z" fill="#0f172a"/><path d="M181 78 h38" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/></g>' + arm(-1, aL) + arm(1, aR);
  };
  var ART = {
    six: function () { return S(crowd(285, 17, '#1e1b4b') + '<path d="M150 205 Q250 -60 420 -110" fill="none" stroke="#fde047" stroke-width="3" stroke-linecap="round" stroke-dasharray="260" class="tr6" style="stroke-dasharray:6 8"/>' + field + batter('sw6') + '<g transform="translate(168 205)"><g class="b6">' + ballC + '</g></g><g class="flsh" style="transform-origin:168px 205px"><circle cx="168" cy="205" r="26" fill="#fff" opacity=".9"/></g>' + spark(300, 70, 1.5, '#fde047', 1) + spark(240, 40, 1.8, '#f472b6') + spark(340, 110, 2.0, '#67e8f9') + spark(80, 60, 2.2, '#a78bfa') + spark(350, 40, 2.4, '#fb923c')); },
    four: function () { return S(crowd(290, 17, '#052e1a') + field + '<ellipse class="rope" cx="200" cy="258" rx="196" ry="30" fill="none" stroke="#fff" stroke-width="3"/><g class="brd" style="transform-origin:372px 238px"><rect x="346" y="224" width="46" height="26" rx="4" fill="#0f172a" stroke="#34d399" stroke-width="2"/><text x="369" y="244" text-anchor="middle" font-size="19" font-weight="900" fill="#34d399">4</text></g>' + batter('sw4') + '<g transform="translate(168 205)"><g class="b4">' + ballC + '</g></g><g stroke="#a7f3d0" stroke-width="3" stroke-linecap="round" class="flsh" style="transform-origin:200px 240px"><line x1="190" y1="232" x2="260" y2="236"/><line x1="195" y1="242" x2="290" y2="244"/><line x1="190" y1="250" x2="250" y2="252"/></g>' + spark(168, 205, .2, '#fde68a')); },
    wicket: function () {
      var st = function (x, r, dx) { return '<rect class="stp" style="--ox:' + (x + 4) + 'px;--r:' + r + 'deg;--x:' + dx + 'px" x="' + x + '" y="108" width="9" height="124" rx="3" fill="#f3e2a9" stroke="#8a6d1a" stroke-width="1.5"/>'; };
      return S(crowd(285, 17, '#450a0a') + '<ellipse cx="200" cy="236" rx="120" ry="16" fill="#3a2a10" opacity=".55"/>' + st(172, -16, -30) + st(195.5, 8, 6) + st(219, 22, 44) +
        '<rect class="bl" style="--x:-70px;--r:-260deg" x="174" y="100" width="25" height="6" rx="2" fill="#e11d48"/><rect class="bl" style="--x:80px;--r:300deg" x="201" y="100" width="25" height="6" rx="2" fill="#e11d48"/>' +
        '<g transform="translate(200 160)"><g class="bw">' + ballC + '</g></g><g class="fg" style="transform-origin:200px 160px"><circle cx="200" cy="160" r="40" fill="#fff" opacity=".85"/></g>' +
        '<ellipse class="dust" style="--o:200px 235px" cx="200" cy="235" rx="60" ry="14" fill="#c9a96a"/>' + spark(200, 150, 1.0, '#fca5a5', 1) +
        '<g class="fing"><path d="M325 190 L325 140" stroke="#f8fafc" stroke-width="14" stroke-linecap="round"/><path d="M325 140 L325 112" stroke="#e0ac84" stroke-width="8" stroke-linecap="round"/><circle cx="325" cy="214" r="18" fill="#e0ac84" opacity="0"/></g><text class="ub" x="325" y="95" text-anchor="middle" font-size="46" style="animation-delay:1.3s">☝️</text>'); },
    wide: function () { return S(crowd(285, 17, '#422006') + umpire(-90, 90) + '<text class="ub" x="70" y="140" font-size="40">↔️</text>' + '<g stroke="#fde68a" stroke-width="5" stroke-linecap="round"><line class="flsh" x1="40" y1="150" x2="110" y2="150"/><line class="flsh" x1="360" y1="150" x2="290" y2="150"/></g>'); },
    noball: function () { return S(crowd(285, 17, '#422006') + umpire(0, 90) + '<text class="ub" x="318" y="130" font-size="40">🚫</text>'); },
    goal: function (miss) {
      var net = ''; for (var i = 0; i <= 14; i++) net += '<line x1="' + (90 + i * 15) + '" y1="46" x2="' + (110 + i * 12.9) + '" y2="154"/>'; for (var j = 0; j <= 7; j++) net += '<line x1="' + (92 + j * 2) + '" y1="' + (46 + j * 15) + '" x2="' + (308 - j * 2) + '" y2="' + (46 + j * 15) + '"/>';
      var keeper = '<g class="gk"><path d="M200 168 L190 214 M200 168 L212 214" stroke="#0ea5e9" stroke-width="9" stroke-linecap="round"/><path d="M200 172 L200 122" stroke="#f59e0b" stroke-width="17" stroke-linecap="round"/><circle cx="200" cy="106" r="10" fill="#e0ac84"/><path d="M200 132 L168 112 M200 132 L232 112" stroke="#f59e0b" stroke-width="7" stroke-linecap="round"/><circle cx="165" cy="110" r="7" fill="#f8fafc"/><circle cx="235" cy="110" r="7" fill="#f8fafc"/></g>';
      return S(crowd(20, 17, '#0b1a12') + '<ellipse cx="200" cy="262" rx="220" ry="34" fill="#1f7a37" opacity=".85"/><g class="gnet" stroke="rgba(255,255,255,.55)" stroke-width="1.1">' + net + '</g><path class="gpost" d="M84 188 V44 H316 V188" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>' + keeper + '<g transform="translate(200 215)"><g class="' + (miss ? 'gbm' : 'gb') + '">' + sball + '</g></g>' + (miss ? '<text class="ub" x="200" y="150" text-anchor="middle" font-size="72" style="animation-delay:1.3s">❌</text>' : spark(280, 90, 1.4, '#fde047', 1) + spark(120, 80, 1.6, '#86efac')));
    },
    card: function (col) { var hi = col === 'red' ? '#ef4444' : '#facc15'; return S(crowd(285, 17, '#1c1917') + field + '<g><path d="M184 190 L178 258 M200 190 L206 258" stroke="#111827" stroke-width="12" stroke-linecap="round"/><path d="M190 196 L190 130" stroke="#111827" stroke-width="30" stroke-linecap="round"/><circle cx="190" cy="104" r="14" fill="#e0ac84"/><path d="M176 98 a14 12 0 0 1 28 0z" fill="#2b2118"/><path d="M174 136 L150 166" stroke="#111827" stroke-width="9" stroke-linecap="round"/><g class="ra"><path d="M182 128 L182 74" stroke="#111827" stroke-width="9" stroke-linecap="round"/><circle cx="182" cy="68" r="6" fill="#e0ac84"/></g></g>' +
      '<g class="rc"><g class="rcs"><rect x="168" y="12" width="34" height="48" rx="4" fill="' + hi + '" stroke="#fff" stroke-width="2.5"/><rect x="172" y="16" width="12" height="40" rx="3" fill="#fff" opacity=".35"/></g></g>' +
      [0, 1, 2, 3, 4, 5, 6].map(function (i) { return '<circle class="cam" style="--d:' + (0.7 + i * .3).toFixed(1) + 's" cx="' + (30 + i * 55 + (i % 2) * 14) + '" cy="' + (200 + (i % 3) * 26) + '" r="6" fill="#fff"/>'; }).join('')); },
    corner: function () { return S(crowd(285, 17, '#082f49') + '<ellipse cx="200" cy="262" rx="220" ry="34" fill="#1f7a37" opacity=".85"/><path d="M30 252 A34 34 0 0 1 64 218" stroke="#fff" stroke-width="3" fill="none"/><rect x="200" y="196" width="170" height="60" fill="none" stroke="#ffffff88" stroke-width="2"/><path d="M40 236 Q150 60 330 214" stroke="#fff" stroke-width="2.4" stroke-dasharray="4 6" fill="none" opacity=".7"/><line x1="28" y1="252" x2="28" y2="150" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path class="cfl" d="M30 150 L90 168 L30 188Z" fill="#fbbf24" stroke="#92400e" stroke-width="2.5"/><g transform="translate(46 240)"><g class="cb">' + sball + '</g></g>'); },
    sub: function () { return S(crowd(285, 17, '#042f2e') + field + '<g class="sbi"><rect x="108" y="40" width="184" height="128" rx="12" fill="#0f172a" stroke="#5eead4" stroke-width="4"/><rect x="190" y="168" width="20" height="38" fill="#475569"/><text x="150" y="86" text-anchor="middle" font-size="16" font-weight="800" fill="#4ade80">IN</text><text x="250" y="86" text-anchor="middle" font-size="16" font-weight="800" fill="#f87171">OUT</text><g class="sbp" style="--y:-6px"><path d="M150 100 L172 130 H158 V152 H142 V130 H128Z" fill="#22c55e"/></g><g class="sbp" style="--y:6px"><path d="M250 152 L228 122 H242 V100 H258 V122 H272Z" fill="#ef4444"/></g><path d="M196 110 h8 M196 130 h8" stroke="#5eead4" stroke-width="3"/></g>'); }
  };

  /* ---- v3: object-only scenes (no people): bat, ball, stumps, goal, cards, flag ---- */
  var css2 = '' +
    '.fxs .sw6{transform-origin:110px 250px;animation:sw6b 3s both cubic-bezier(.45,0,.2,1)}@keyframes sw6b{0%{transform:rotate(-64deg)}22%{transform:rotate(-84deg)}36%{transform:rotate(62deg)}100%{transform:rotate(112deg)}}' +
    '.fxs .sw4{transform-origin:110px 250px;animation:sw4b 3s both cubic-bezier(.45,0,.2,1)}@keyframes sw4b{0%{transform:rotate(-60deg)}22%{transform:rotate(-80deg)}36%{transform:rotate(60deg)}100%{transform:rotate(95deg)}}' +
    '.fxs-c{position:absolute;left:50%;top:38%;width:9px;height:14px;border-radius:2px;opacity:0;animation:fxsc 2.2s var(--d) cubic-bezier(.15,.7,.3,1) both}@keyframes fxsc{0%{transform:translate(0,0) rotate(0);opacity:1}70%{opacity:1}100%{transform:translate(var(--x),var(--y)) rotate(var(--r));opacity:0}}' +
    '.fxs .cardp{animation:cardp 3s both;transform-origin:0 0}@keyframes cardp{0%{transform:translateY(120px) rotate(-25deg) scale(.2);opacity:0}16%{transform:translateY(0) rotate(8deg) scale(1.25);opacity:1}26%{transform:rotate(-4deg) scale(1)}45%{transform:rotate(4deg)}65%{transform:rotate(-3deg)}100%{transform:rotate(0)}}' +
    '.fxs .shine{animation:fxsh 1.4s .9s ease-out both}' +
    '.fxs .wdb{animation:wdb 3s both}@keyframes wdb{0%{transform:translate(-30px,-70px) scale(.3);opacity:0}12%{opacity:1}45%{transform:translate(110px,10px) scale(1)}100%{transform:translate(200px,70px) scale(1.2);opacity:0}}' +
    '.fxs .nbp{animation:nbp 3s both;transform-origin:200px 150px}@keyframes nbp{0%{transform:scale(.1) rotate(-90deg);opacity:0}18%{transform:scale(1.2) rotate(8deg);opacity:1}28%,100%{transform:scale(1) rotate(0)}}';
  var st2 = document.createElement('style'); st2.textContent = css2; document.head.appendChild(st2);
  var bat = function (cls) { return '<g class="' + cls + '"><rect x="105.5" y="205" width="9" height="46" rx="3" fill="#1f2937"/><path d="M105.5 214 h9 M105.5 222 h9 M105.5 230 h9" stroke="#f97316" stroke-width="2"/><path d="M98 205 L102 112 Q110 100 118 112 L122 205 Z" fill="#e6c78a" stroke="#8a6a2c" stroke-width="2"/><path d="M110 112 V204" stroke="#c8a35e" stroke-width="1.5"/><rect x="100" y="150" width="20" height="30" rx="3" fill="#fff" opacity=".16"/></g>'; };
  var fieldB = field;
  ART.six = function () { return S(crowd(285, 17, '#1e1b4b') + '<path d="M200 200 Q290 20 430 -90" fill="none" stroke="#fde047" stroke-width="3" stroke-linecap="round" class="tr6" style="stroke-dasharray:6 8"/>' + fieldB + bat('sw6') + '<g transform="translate(170 200)"><g class="b6">' + ballC + '</g></g><g class="flsh" style="transform-origin:200px 200px"><circle cx="200" cy="200" r="30" fill="#fff" opacity=".9"/></g>' + spark(300, 70, 1.5, '#fde047', 1) + spark(240, 40, 1.8, '#f472b6') + spark(340, 110, 2.0, '#67e8f9') + spark(80, 60, 2.2, '#a78bfa') + spark(350, 40, 2.4, '#fb923c')); };
  ART.four = function () { return S(crowd(290, 17, '#052e1a') + fieldB + '<ellipse class="rope" cx="200" cy="258" rx="196" ry="30" fill="none" stroke="#fff" stroke-width="3"/><g class="brd" style="transform-origin:372px 238px"><rect x="346" y="224" width="46" height="26" rx="4" fill="#0f172a" stroke="#34d399" stroke-width="2"/><text x="369" y="244" text-anchor="middle" font-size="19" font-weight="900" fill="#34d399">4</text></g>' + bat('sw4') + '<g transform="translate(170 200)"><g class="b4">' + ballC + '</g></g><g stroke="#a7f3d0" stroke-width="3" stroke-linecap="round" class="flsh" style="transform-origin:200px 240px"><line x1="190" y1="232" x2="260" y2="236"/><line x1="195" y1="242" x2="290" y2="244"/><line x1="190" y1="250" x2="250" y2="252"/></g>' + spark(200, 200, .2, '#fde68a')); };
  ART.wicket = function () {
    var st = function (x, r, dx) { return '<rect class="stp" style="--ox:' + (x + 4) + 'px;--r:' + r + 'deg;--x:' + dx + 'px" x="' + x + '" y="108" width="9" height="124" rx="3" fill="#f3e2a9" stroke="#8a6d1a" stroke-width="1.5"/>'; };
    return S(crowd(285, 17, '#450a0a') + '<ellipse cx="200" cy="236" rx="120" ry="16" fill="#3a2a10" opacity=".55"/>' + st(172, -16, -30) + st(195.5, 8, 6) + st(219, 22, 44) +
      '<rect class="bl" style="--x:-70px;--r:-260deg" x="174" y="100" width="25" height="6" rx="2" fill="#e11d48"/><rect class="bl" style="--x:80px;--r:300deg" x="201" y="100" width="25" height="6" rx="2" fill="#e11d48"/>' +
      '<g transform="translate(200 160)"><g class="bw">' + ballC + '</g></g><g class="fg" style="transform-origin:200px 160px"><circle cx="200" cy="160" r="40" fill="#fff" opacity=".85"/></g>' +
      '<ellipse class="dust" style="--o:200px 235px" cx="200" cy="235" rx="60" ry="14" fill="#c9a96a"/>' + spark(200, 150, 1.0, '#fca5a5', 1) + spark(120, 120, 1.3, '#fde68a') + spark(285, 130, 1.5, '#fca5a5')); };
  ART.wide = function () { return S(crowd(285, 17, '#422006') + '<ellipse cx="200" cy="250" rx="150" ry="14" fill="#3a2a10" opacity=".5"/><g opacity=".9"><rect x="176" y="150" width="6" height="90" rx="2" fill="#f3e2a9"/><rect x="197" y="150" width="6" height="90" rx="2" fill="#f3e2a9"/><rect x="218" y="150" width="6" height="90" rx="2" fill="#f3e2a9"/></g><g stroke="#fde68a" stroke-width="4" stroke-dasharray="6 6" stroke-linecap="round"><line x1="140" y1="120" x2="140" y2="245"/><line x1="260" y1="120" x2="260" y2="245"/></g><path d="M20 130 H100 M380 130 H300" stroke="#fde68a" stroke-width="5" stroke-linecap="round" class="flsh"/><g transform="translate(120 120)"><g class="wdb">' + ballC + '</g></g><text x="200" y="100" text-anchor="middle" font-size="50" font-weight="900" fill="#fde68a" class="fxs-pp" style="animation:fxpp .5s .3s both;transform-origin:200px 90px">↔</text>'); };
  ART.noball = function () { return S(crowd(285, 17, '#422006') + '<path d="M40 232 H360" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M40 244 H360" stroke="#fff" stroke-width="2" stroke-dasharray="6 6" opacity=".6"/><g class="nbp"><circle cx="200" cy="140" r="64" fill="#7f1d1d" stroke="#fecaca" stroke-width="8"/><path d="M155 185 L245 95" stroke="#fecaca" stroke-width="9" stroke-linecap="round"/><g transform="translate(200 140)"><circle r="30" fill="none"/></g></g><g transform="translate(200 140)"><g class="wdb" style="animation-delay:.2s">' + ballC + '</g></g>'); };
  var goalBase = ART.goal;
  ART.goal = function (miss) { return goalBase(miss).replace(/<g class="gk">[\s\S]*?<\/g><g transform="translate\(200 215\)">/, '<g transform="translate(200 215)">'); };
  ART.card = function (col) { var hi = col === 'red' ? '#ef4444' : '#facc15', lo = col === 'red' ? '#b91c1c' : '#ca8a04';
    return S(crowd(285, 17, '#1c1917') + '<g transform="translate(200 135)"><g class="cardp"><rect x="-52" y="-72" width="104" height="144" rx="11" fill="' + hi + '" stroke="#fff" stroke-width="5"/><rect x="-42" y="-62" width="84" height="124" rx="6" fill="none" stroke="' + lo + '" stroke-width="3" opacity=".6"/><rect class="shine" x="-60" y="-80" width="34" height="164" fill="#fff" opacity=".4" transform="skewX(-18)"/></g></g>' +
      [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return '<circle class="cam" style="--d:' + (0.5 + i * .28).toFixed(2) + 's" cx="' + (24 + i * 44 + (i % 2) * 10) + '" cy="' + (60 + (i % 3) * 70) + '" r="6" fill="#fff"/>'; }).join('')); };
  var EM = { six: ['🔥', '🏏', '🎆', '🎉', '💥', '⭐'], four: ['🏏', '💨', '🔥', '⭐'], wicket: ['💥', '🎯', '⚡'], wide: ['↔️'], noball: ['🚫'], goal: ['⚽', '🥅', '🎉', '🔥', '⭐'], yellow: ['🟨', '📣', '⚡'], red: ['🟥', '📣', '⚡'], corner: ['🚩', '⚽'], sub: ['🔁', '👟'], pso_miss: ['❌', '💥'], pso_goal: ['⚽', '🎉'] };
  var K = {
    six: { t: 'SIX!', c1: '#4c1d95', c2: '#f5b301', c3: '#fde047', a: 'six', cf: 1 }, four: { t: 'FOUR!', c1: '#065f46', c2: '#34d399', c3: '#a7f3d0', a: 'four' },
    wicket: { t: 'OUT!', c1: '#7f1d1d', c2: '#f87171', c3: '#fecaca', a: 'wicket' }, wide: { t: 'WIDE', c1: '#78350f', c2: '#fbbf24', c3: '#fde68a', a: 'wide' }, noball: { t: 'NO BALL', c1: '#78350f', c2: '#fbbf24', c3: '#fde68a', a: 'noball' },
    goal: { t: 'GOAL!', c1: '#14532d', c2: '#facc15', c3: '#fde047', a: 'goal', em: 'goal', cf: 1 }, pen_goal: { t: 'PENALTY GOAL!', c1: '#14532d', c2: '#facc15', c3: '#fde047', a: 'goal', em: 'goal' }, own_goal: { t: 'OWN GOAL', c1: '#7c2d12', c2: '#fb923c', c3: '#fed7aa', a: 'goal', em: 'goal' },
    pso_goal: { t: 'SCORED!', c1: '#14532d', c2: '#86efac', c3: '#bbf7d0', a: 'goal' }, pso_miss: { t: 'MISSED!', c1: '#7f1d1d', c2: '#f87171', c3: '#fecaca', a: 'miss' },
    yellow: { t: 'YELLOW CARD', c1: '#854d0e', c2: '#facc15', c3: '#fef08a', a: 'yc' }, red: { t: 'RED CARD', c1: '#7f1d1d', c2: '#f87171', c3: '#fecaca', a: 'rc' },
    corner: { t: 'CORNER', c1: '#075985', c2: '#38bdf8', c3: '#bae6fd', a: 'corner' }, sub: { t: 'SUBSTITUTION', c1: '#115e59', c2: '#5eead4', c3: '#ccfbf1', a: 'sub' }
  };
  var art = function (a) { return a === 'goal' ? ART.goal(false) : a === 'miss' ? ART.goal(true) : a === 'yc' ? ART.card('yellow') : a === 'rc' ? ART.card('red') : ART[a](); };
  var esc = function (s) { return String(s || '').replace(/[<>&"]/g, ''); };
  var tq = 0;
  function show(kind, o) {
    var k = K[kind]; if (!k) return; o = o || {};
    var el = document.createElement('div'); el.className = 'fxs'; el.style.cssText = '--c1:' + k.c1 + ';--c2:' + k.c2 + ';--c3:' + k.c3;
    var em = EM[kind] || EM[k.em] || [], e = ''; for (var i = 0; i < 9 && em.length; i++) e += '<span class="fxs-e" style="left:' + (6 + Math.round(Math.random() * 86)) + '%;--d:' + (0.2 + i * .22).toFixed(2) + 's;--y:' + -(160 + Math.round(Math.random() * 260)) + 'px;--x:' + Math.round(Math.random() * 80 - 40) + 'px;--r:' + Math.round(Math.random() * 60 - 30) + 'deg">' + em[i % em.length] + '</span>';
    el.innerHTML = '<div class="fxs-bg"></div><div class="fxs-in">' + art(k.a) + '<div class="fxs-t"><big style="' + (k.t.length > 9 ? 'font-size:clamp(28px,10.5cqw,60px)' : '') + '">' + k.t + '</big>' + (o.who ? '<small>' + esc(o.who) + '</small>' : '') + (o.sub ? '<em>' + esc(o.sub) + '</em>' : '') + '</div>' + e + '</div>';
    if (k.cf) { var CO = ['#facc15', '#22c55e', '#38bdf8', '#f472b6', '#fb923c', '#fff'], cf = ''; for (var j = 0; j < 40; j++) { var an = Math.random() * 6.283, dd = 120 + Math.random() * 260; cf += '<i class="fxs-c" style="background:' + CO[j % 6] + ';--d:' + (0.9 + Math.random() * .6).toFixed(2) + 's;--x:' + Math.round(Math.cos(an) * dd) + 'px;--y:' + Math.round(Math.sin(an) * dd + 60) + 'px;--r:' + Math.round(Math.random() * 720 - 360) + 'deg"></i>'; } el.querySelector('.fxs-in').insertAdjacentHTML('beforeend', cf); }
    document.body.appendChild(el); setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 3500);
  }
  var seen = {};
  SZFX.stage = function (kind, o) {
    if (!K[kind]) return; o = o || {}; if (o.key) { if (seen[o.key]) return; seen[o.key] = 1; }
    var now = Date.now(), at = Math.max(now, tq), wait = at - now; tq = at + 3300;
    if (wait <= 0) show(kind, o); else setTimeout(function () { show(kind, o); }, wait);
  };
  SZFX.stageKinds = K;
})();
