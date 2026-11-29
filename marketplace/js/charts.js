/* Campus Hut · Chart (library chara): bar, line, donut, rank list + tooltip + table view */
const Charts = (() => {
  const PAL = ['#2a78d6', '#1baf7a', '#eda100', '#008300', '#4a3aa7'], OTHER = '#8a8580';
  const niceMax = v => { if (v <= 2) return 2; const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 4, 6, 8, 10].map(k => k * p).find(k => k >= v); };
  const table = (data, fmt) => `<details class="tbl"><summary>${L('টেবিল দেখুন', 'View table')}</summary><table>${data.map(d => `<tr><td>${esc(d.full || d.label)}</td><td>${fmt(d.value)}</td></tr>`).join('')}</table></details>`;
  const empty = () => `<p class="ch-empty">${L('এখনো কোনো ডেটা নেই', 'No data yet')}</p>`;
  const tip = (d, fmt) => `data-tip="${esc((d.full || d.label) + ': ' + fmt(d.value))}"`;
  function frame(data, fmt, plot) {
    const max = niceMax(Math.max(0, ...data.map(d => d.value))), step = Math.ceil(data.length / 6);
    return `<div class="ch"><div class="ch-y"><span>${fmt(max)}</span><span>${fmt(max / 2)}</span><span>${fmt(0)}</span></div>
     <div class="ch-main"><div class="ch-plot">${plot(max)}</div>
     <div class="ch-x">${data.map((d, i) => `<span>${(data.length - 1 - i) % step ? '' : `<em>${esc(d.label)}</em>`}</span>`).join('')}</div></div></div>${table(data, fmt)}`;
  }
  function bar(data, fmt = num) {
    if (!data.some(d => d.value)) return empty();
    return frame(data, fmt, max => `<div class="ch-bars">${data.map(d => `<div class="ch-col" tabindex="0" ${tip(d, fmt)}><i style="height:${d.value ? Math.max(2, d.value / max * 100) : 0}%"></i></div>`).join('')}</div>`);
  }
  function line(data, fmt = num) {
    if (!data.some(d => d.value)) return empty();
    const n = data.length, x = i => (i + .5) / n * 100;
    return frame(data, fmt, max => `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${data.map((d, i) => x(i) + ',' + (100 - d.value / max * 100)).join(' ')}"/></svg>
     <div class="ch-bars">${data.map(d => `<div class="ch-col pt" tabindex="0" ${tip(d, fmt)}><b style="bottom:${d.value / max * 100}%"></b></div>`).join('')}</div>`);
  }
  function donut(rows, fmt = num) {
    let data = rows.filter(d => d.value > 0).sort((a, b) => b.value - a.value);
    if (!data.length) return empty();
    if (data.length > 6) data = data.slice(0, 5).concat({ label: L('অন্যান্য ক্যাটাগরি', 'All others'), value: data.slice(5).reduce((t, d) => t + d.value, 0), rest: true });
    else if (data.length === 6) data[5] = Object.assign({}, data[5], { rest: true });
    const sum = data.reduce((t, d) => t + d.value, 0), color = (d, i) => d.rest ? OTHER : PAL[i];
    let at = 25;
    const arcs = data.map((d, i) => { const p = d.value / sum * 100, gap = data.length > 1 ? .8 : 0;
      const s = `<circle r="15.915" cx="21" cy="21" stroke="${color(d, i)}" stroke-dasharray="${Math.max(.2, p - gap)} ${100 - Math.max(.2, p - gap)}" stroke-dashoffset="${at}" ${tip(d, fmt)}/>`; at -= p; return s; }).join('');
    return `<div class="dn"><svg viewBox="0 0 42 42" role="img">${arcs}</svg><ul>${data.map((d, i) => `<li><i style="background:${color(d, i)}"></i><span>${esc(d.label)}</span><b>${fmt(d.value)} · ${num(Math.round(d.value / sum * 100))}%</b></li>`).join('')}</ul></div>`;
  }
  function rank(rows, fmt = num) {
    if (!rows.length) return empty();
    const max = Math.max(1, ...rows.map(r => r.value));
    return `<ol class="rank">${rows.map(r => `<li>${r.href ? `<a href="${esc(r.href)}">${esc(r.label)}</a>` : `<span>${esc(r.label)}</span>`}<b>${fmt(r.value)}</b><i style="width:${r.value / max * 100}%;${r.color ? 'background:' + r.color : ''}"></i></li>`).join('')}</ol>`;
  }
  if (typeof document !== 'undefined') {
    let box;
    const hide = () => box && (box.hidden = true);
    const show = e => {
      const t = e.target.closest && e.target.closest('[data-tip]'); if (!t) return hide();
      if (!box) { box = document.createElement('div'); box.className = 'ch-tip'; document.body.appendChild(box); }
      box.textContent = t.dataset.tip; box.hidden = false;
      const r = t.getBoundingClientRect(), w = box.offsetWidth;
      box.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
      box.style.top = Math.max(8, (e.clientY || r.top) - 44) + 'px';
    };
    ['pointerover', 'pointerdown', 'focusin'].forEach(n => document.addEventListener(n, show));
    addEventListener('scroll', hide, true); addEventListener('hashchange', hide);
  }
  return { bar, line, donut, rank };
})();
