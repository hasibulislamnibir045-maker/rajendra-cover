/* ============================================================
   SPORTS ZONE :: live event animations (cricket + football)
   window.SZFX.play(hostEl, kind, {who, n})   kind: run four six wicket wide noball
                                                      goal pen_goal own_goal yellow red corner sub pso_goal pso_miss
   window.SZFX.pop(el, '+4')                  score number bounce + floating text
   window.SZFX.ballKind(ballRow) / eventKind(eventRow)  map DB rows -> kind
   Self-contained (injects its own CSS) so the main-site popup can reuse it.
   ============================================================ */
(function () {
  if (window.SZFX) return;
  var css = '' +
    '.fx-host{position:relative;overflow:hidden}' +
    '.fx-l{position:absolute;inset:0;z-index:30;pointer-events:none;display:flex;align-items:center;justify-content:center;overflow:hidden;border-radius:inherit}' +
    '.fx-l::before{content:"";position:absolute;inset:0;opacity:0;animation:fxflash 1.9s ease-out}' +
    '.fx-four::before{background:radial-gradient(circle,#22c55e99,transparent 70%)}' +
    '.fx-six::before{background:radial-gradient(circle,#a855f7aa,transparent 70%)}' +
    '.fx-wicket::before{background:radial-gradient(circle,#ef4444bb,transparent 72%)}' +
    '.fx-goal::before,.fx-pen_goal::before,.fx-pso_goal::before{background:radial-gradient(circle,#facc15aa,transparent 70%)}' +
    '.fx-red::before{background:radial-gradient(circle,#ef4444aa,transparent 72%)}' +
    '.fx-yellow::before{background:radial-gradient(circle,#facc1588,transparent 72%)}' +
    '@keyframes fxflash{0%{opacity:0}12%{opacity:1}100%{opacity:0}}' +
    '.fx-b{position:relative;z-index:2;text-align:center;font-weight:900;letter-spacing:.04em;color:#fff;text-shadow:0 3px 14px rgba(0,0,0,.55);animation:fxban 2.1s cubic-bezier(.2,1.4,.4,1) both}' +
    '.fx-b big{display:block;font-size:34px;line-height:1.05}.fx-b small{display:block;font-size:12.5px;font-weight:700;letter-spacing:.02em;margin-top:3px;opacity:.95}' +
    '@keyframes fxban{0%{transform:scale(.2);opacity:0}16%{transform:scale(1.18);opacity:1}28%{transform:scale(1)}82%{transform:scale(1);opacity:1}100%{transform:scale(.9) translateY(-8px);opacity:0}}' +
    /* bat swing + ball */
    '.fx-bat{position:absolute;z-index:3;font-size:64px;left:50%;top:50%;margin:-44px 0 0 -30px;transform-origin:80% 90%;animation:fxbat 1.05s cubic-bezier(.3,.7,.2,1) both;filter:drop-shadow(0 6px 8px rgba(0,0,0,.4))}' +
    '@keyframes fxbat{0%{transform:translate(70px,18px) rotate(-120deg);opacity:0}18%{opacity:1}55%{transform:translate(-10px,0) rotate(38deg)}100%{transform:translate(-50px,-10px) rotate(70deg);opacity:0}}' +
    '.fx-ball{position:absolute;z-index:3;font-size:26px;left:50%;top:56%;margin:-13px 0 0 -13px;animation:fxball4 1.2s .42s ease-out both}' +
    '.fx-six .fx-ball{animation-name:fxball6;animation-duration:1.5s}' +
    '@keyframes fxball4{0%{transform:translate(0,0) scale(1);opacity:0}8%{opacity:1}100%{transform:translate(-170px,34px) scale(.7) rotate(-540deg);opacity:0}}' +
    '@keyframes fxball6{0%{transform:translate(0,0) scale(1);opacity:0}8%{opacity:1}60%{transform:translate(120px,-150px) scale(1.7) rotate(360deg);opacity:1}100%{transform:translate(190px,-250px) scale(.4) rotate(540deg);opacity:0}}' +
    /* stumps */
    '.fx-stp{position:absolute;z-index:3;font-size:52px;left:50%;top:48%;margin:-30px 0 0 -26px;animation:fxstp 1.5s .2s ease-out both}' +
    '@keyframes fxstp{0%{transform:scale(.3) rotate(0);opacity:0}15%{transform:scale(1.2) rotate(-8deg);opacity:1}30%{transform:rotate(8deg)}50%{transform:rotate(-6deg)}100%{transform:translateY(40px) rotate(70deg);opacity:0}}' +
    /* football */
    '.fx-fb{position:absolute;z-index:3;font-size:58px;left:50%;top:0;margin-left:-30px;animation:fxdrop 1.6s cubic-bezier(.3,.8,.4,1) both}' +
    '@keyframes fxdrop{0%{transform:translateY(-90px) scale(.6);opacity:0}30%{transform:translateY(calc(50% + 40px)) scale(1);opacity:1}42%{transform:translateY(calc(50% + 2px))}54%{transform:translateY(calc(50% + 34px))}64%{transform:translateY(calc(50% + 14px))}100%{transform:translateY(calc(50% + 30px)) rotate(360deg);opacity:0}}' +
    '.fx-card{position:absolute;z-index:3;width:46px;height:64px;left:50%;top:50%;margin:-62px 0 0 -23px;border-radius:7px;box-shadow:0 8px 20px rgba(0,0,0,.45);animation:fxcard 1.9s ease-out both}' +
    '.fx-yellow .fx-card{background:#facc15}.fx-red .fx-card{background:#ef4444}' +
    '@keyframes fxcard{0%{transform:translateY(60px) rotateY(180deg) scale(.4);opacity:0}22%{transform:translateY(0) rotateY(0) scale(1.15);opacity:1}34%{transform:scale(1)}85%{opacity:1}100%{transform:translateY(-30px) scale(.9);opacity:0}}' +
    '.fx-flag{position:absolute;z-index:3;font-size:50px;left:50%;top:50%;margin:-60px 0 0 -26px;transform-origin:20% 100%;animation:fxflag 1.9s ease-out both}' +
    '@keyframes fxflag{0%{transform:scale(.3);opacity:0}20%{transform:scale(1.1) rotate(-12deg);opacity:1}40%{transform:rotate(12deg)}60%{transform:rotate(-10deg)}80%{transform:rotate(8deg);opacity:1}100%{opacity:0}}' +
    '.fx-sw{position:absolute;z-index:3;font-size:42px;left:50%;top:50%;margin:-56px 0 0 -22px;animation:fxsw 1.9s ease-out both}' +
    '@keyframes fxsw{0%{transform:rotate(0) scale(.3);opacity:0}25%{transform:rotate(200deg) scale(1.1);opacity:1}60%{transform:rotate(360deg)}100%{transform:rotate(380deg);opacity:0}}' +
    /* confetti */
    '.fx-p{position:absolute;left:50%;top:48%;width:8px;height:12px;border-radius:2px;opacity:0;animation:fxp 1.5s .15s cubic-bezier(.1,.7,.3,1) both}' +
    '@keyframes fxp{0%{transform:translate(0,0) rotate(0);opacity:1}100%{transform:translate(var(--x),var(--y)) rotate(var(--r));opacity:0}}' +
    /* host shake + score pop + floating +n */
    '.fx-shake{animation:fxshake .55s}@keyframes fxshake{20%{transform:translateX(-6px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(3px)}}' +
    '.fx-pop{display:inline-block;animation:fxpop .75s cubic-bezier(.2,1.6,.4,1)}@keyframes fxpop{0%{transform:scale(1)}30%{transform:scale(1.45);text-shadow:0 0 18px currentColor}100%{transform:scale(1)}}' +
    '.fx-up{position:absolute;z-index:31;font-weight:900;font-size:20px;color:#fbbf24;pointer-events:none;text-shadow:0 2px 6px rgba(0,0,0,.5);animation:fxup 1.3s ease-out both}' +
    '@keyframes fxup{0%{transform:translateY(8px) scale(.6);opacity:0}25%{opacity:1}100%{transform:translateY(-34px) scale(1.2);opacity:0}}' +
    '@media (prefers-reduced-motion:reduce){.fx-bat,.fx-ball,.fx-fb,.fx-stp,.fx-p,.fx-sw,.fx-flag{display:none}.fx-b{animation-duration:1.6s}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var K = {
    four: { t: 'FOUR!', e: 'bat', c: '#4ade80' }, six: { t: 'SIX!', e: 'bat', c: '#c084fc' },
    wicket: { t: 'WICKET!', e: 'stp', c: '#f87171' }, wide: { t: 'WIDE', e: '', c: '#fcd34d', s: 1 }, noball: { t: 'NO BALL', e: '', c: '#fcd34d', s: 1 },
    run: { t: '', e: '' },
    goal: { t: 'GOAL!', e: 'fb', c: '#fde047', conf: 1 }, pen_goal: { t: 'PENALTY GOAL!', e: 'fb', c: '#fde047', conf: 1 }, own_goal: { t: 'OWN GOAL', e: 'fb', c: '#fca5a5' },
    yellow: { t: 'YELLOW CARD', e: 'card', c: '#fde047' }, red: { t: 'RED CARD', e: 'card', c: '#fca5a5' },
    corner: { t: 'CORNER', e: 'flag', c: '#fff' }, sub: { t: 'SUBSTITUTION', e: 'sw', c: '#fff' },
    pso_goal: { t: 'SCORED!', e: 'fb', c: '#86efac', conf: 1 }, pso_miss: { t: 'MISSED', e: 'x', c: '#fca5a5' }
  };
  var COLS = ['#facc15', '#22c55e', '#38bdf8', '#f472b6', '#fb923c', '#fff'];
  var queue = new WeakMap();

  function build(kind, o) {
    var k = K[kind]; if (!k) return null; o = o || {};
    var l = document.createElement('div'); l.className = 'fx-l fx-' + kind; var h = '';
    if (k.e === 'bat') h += '<span class="fx-bat">🏏</span><span class="fx-ball">🔴</span>';
    if (k.e === 'stp') h += '<span class="fx-stp">☝️</span>';
    if (k.e === 'fb') h += '<span class="fx-fb">⚽</span>';
    if (k.e === 'card') h += '<span class="fx-card"></span>';
    if (k.e === 'flag') h += '<span class="fx-flag">🚩</span>';
    if (k.e === 'sw') h += '<span class="fx-sw">🔁</span>';
    if (k.e === 'x') h += '<span class="fx-sw" style="animation:none;opacity:1;font-size:46px">❌</span>';
    if (kind === 'six' || k.conf) for (var i = 0; i < 18; i++) { var a = Math.random() * 6.283, d = 70 + Math.random() * 120; h += '<i class="fx-p" style="background:' + COLS[i % COLS.length] + ';--x:' + Math.round(Math.cos(a) * d) + 'px;--y:' + Math.round(Math.sin(a) * d - 30) + 'px;--r:' + Math.round(Math.random() * 720 - 360) + 'deg"></i>'; }
    var sub = o.who ? String(o.who).replace(/[<>&]/g, '') : '';
    h += '<div class="fx-b" style="color:' + (k.c || '#fff') + '"><big>' + k.t + '</big>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
    l.innerHTML = h; return l;
  }
  function run(host, kind, o) {
    if (!host || !K[kind] || kind === 'run') return;
    host.classList.add('fx-host');
    var l = build(kind, o); if (!l) return;
    if (kind === 'wicket') { host.classList.remove('fx-shake'); void host.offsetWidth; host.classList.add('fx-shake'); setTimeout(function () { host.classList.remove('fx-shake'); }, 600); }
    host.appendChild(l); setTimeout(function () { if (l.parentNode) l.parentNode.removeChild(l); }, 2300);
  }
  window.SZFX = {
    play: function (host, kind, o) {
      if (!host) return; var q = queue.get(host) || { t: 0 }; var now = Date.now(), at = Math.max(now, q.t), wait = at - now;
      q.t = at + 1500; queue.set(host, q);
      if (wait <= 0) run(host, kind, o); else setTimeout(function () { run(host, kind, o); }, wait);
    },
    pop: function (el, txt) {
      if (!el) return; el.classList.remove('fx-pop'); void el.offsetWidth; el.classList.add('fx-pop');
      if (txt && el.parentNode) {
        var p = el.offsetParent || el.parentNode, f = document.createElement('span'); f.className = 'fx-up'; f.textContent = txt;
        f.style.left = (el.offsetLeft + el.offsetWidth / 2 - 14) + 'px'; f.style.top = (el.offsetTop - 6) + 'px'; p.appendChild(f); setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 1400);
      }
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
