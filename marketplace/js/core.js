/* Campus Hut · Core: bhasha, helper, Supabase, shared data. Sob page eta age load kore. */
const $ = i => document.getElementById(i);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
let lang = store.get('ch_lang', 'bn');
const L = (bn, en) => lang === 'en' ? en : bn;
const num = n => Number(n || 0).toLocaleString(lang === 'en' ? 'en-IN' : 'bn-BD', { maximumFractionDigits: 1 });
const tk = n => (Number(n) < 0 ? '−' : '') + '৳' + num(Math.abs(Number(n || 0)));
const day = d => d ? new Date(d).toLocaleDateString(lang === 'en' ? 'en-GB' : 'bn-BD', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const DEPTS = ['English', 'Bangla', 'History', 'Islamic History and Culture', 'Islamic Studies', 'Philosophy', 'Political Science', 'Economics', 'Sociology', 'Social Work', 'Psychology', 'Geography and Environment', 'Management', 'Accounting', 'Marketing', 'Finance and Banking', 'Physics', 'Chemistry', 'Mathematics', 'Botany', 'Zoology', 'Statistics'];
const opt = (list, v) => list.map(d => `<option ${d === v ? 'selected' : ''}>${esc(d)}</option>`).join('');
const stLabel = s => ({ new: L('অপেক্ষমাণ', 'Pending'), accepted: L('নিশ্চিত', 'Confirmed'), processing: L('প্রস্তুত হচ্ছে', 'Processing'), ready: L('প্রস্তুত', 'Ready'), completed: L('সম্পন্ন', 'Completed'), cancelled: L('বাতিল', 'Cancelled') }[s] || s);
const pill = (cls, text) => `<span class="st ${cls}">${esc(text)}</span>`;

const PATHS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', store: '<path d="M4 9l1-5h14l1 5M4 9a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 6 0 2.5 2.5 0 0 0 5 0M5 12v8h14v-8M10 20v-4h4v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>', back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
  heart: '<path d="M12 20s-8-4.9-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6.1-8 11-8 11z"/>', grid: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>', cal: '<path d="M4 5h16v16H4zM4 10h16M8 3v4M16 3v4"/>', file: '<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 13h6M9 17h6"/>'
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;

/* ---------- toast + modal (cv.js / calendar.js openM ar toast use kore) ---------- */
function toast(m) { const t = document.createElement('div'); t.className = 'tg'; t.setAttribute('role', 'status'); t.textContent = m; document.body.appendChild(t); setTimeout(() => t.remove(), 3500); }
function openM(h) { $('mb').innerHTML = `<button class="x" data-act="close" aria-label="${L('বন্ধ', 'Close')}">✕</button>` + h; $('md').hidden = false; $('mb').scrollTop = 0; }
function closeM() { $('md').hidden = true; $('mb').innerHTML = ''; }
function dialog(html) {
  return new Promise(done => {
    const w = document.createElement('div'); w.className = 'bm-m top'; w.innerHTML = `<form class="bm-box sm">${html}</form>`; document.body.appendChild(w);
    const f = w.firstChild, end = v => { w.remove(); done(v); };
    f.onsubmit = e => { e.preventDefault(); end(f.elements.v ? f.elements.v.value.trim() : true); };
    f.querySelector('[data-no]').onclick = () => end(null);
  });
}
const ask = (msg, yes, bad) => dialog(`<h2>${L('নিশ্চিত করুন', 'Please confirm')}</h2><p class="muted">${esc(msg)}</p><div class="row"><button type="button" class="btn gh" data-no>${L('না, থাক', 'Cancel')}</button><button class="btn ${bad ? 'bad' : ''}">${esc(yes || L('হ্যাঁ', 'Yes'))}</button></div>`);
const askText = (title, value = '', type = 'text', required = true) => dialog(`<h2>${esc(title)}</h2><input name="v" type="${type}" ${type === 'number' ? 'min="0" step="any"' : 'maxlength="300"'} value="${esc(value)}" ${required ? 'required' : ''}><div class="row"><button type="button" class="btn gh" data-no>${L('বাতিল', 'Cancel')}</button><button class="btn">${L('ঠিক আছে', 'OK')}</button></div>`);

/* ---------- action delegation: data-act="নাম" data-id="..." ---------- */
const ACT = { close: () => closeM() };
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || !ACT[b.dataset.act]) return;
  e.preventDefault(); ACT[b.dataset.act](b.dataset.id, b);
});

/* ---------- Supabase ---------- */
let sb = null, me = null, prof = null, READY = false;
const configured = () => window.SUPABASE_URL && !/YOUR_/.test(window.SUPABASE_URL) && typeof supabase !== 'undefined';
const imgUrl = (p, bucket = 'book-images') => sb.storage.from(bucket).getPublicUrl(p).data.publicUrl;
const shrink = (file, max = 900, q = .75) => new Promise((ok, no) => {
  const i = new Image(), u = URL.createObjectURL(file);
  i.onload = () => { const k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(ok, 'image/jpeg', q); };
  i.onerror = () => no(new Error(L('ছবিটি পড়া যায়নি, অন্য ছবি দিন', 'Could not read that image')));
  i.src = u;
});
/* Supabase ek bare 1000 row dey, tai page kore sob ana */
async function fetchAll(make) {
  let out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await make().range(from, from + 999);
    if (error) throw error;
    out = out.concat(data || []);
    if (!data || data.length < 1000) return out;
  }
}
async function loadProfile() { prof = null; if (me) { const { data } = await sb.from('profiles').select('*').eq('id', me.id).maybeSingle(); prof = data; } }
async function connect() {
  sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const { data } = await sb.auth.getSession(); me = data.session?.user || null;
  await loadProfile();
  const r = await sb.rpc('ch_ready'); READY = !r.error && r.data === 1;
}
/* write helper: error hole toast, thik hole true */
async function run(query, okMsg) {
  const { error } = await query;
  if (error) { toast(error.message); return false; }
  if (okMsg) toast(okMsg);
  return true;
}
