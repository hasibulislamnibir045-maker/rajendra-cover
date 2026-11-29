/* Campus Hut · Router + kreta-r page: Home, Explore, Category, Product, Seller, Wishlist */
const DB = { products: [], cats: [], settings: {}, featured: new Set(), ratings: [], views: new Map(), wish: new Set() };
const PAGES = {};
let drawNo = 0;

const isPublic = p => p.approval === 'approved' && !p.is_hidden && !p.archived_at;
const inStock = p => p.status === 'available' && (p.stock == null || p.stock > 0);
const product = id => DB.products.find(p => String(p.id) === String(id));
/* attrs user-er deya JSON: shudhu lekha man nebo */
const attrsOf = p => Object.entries(p.attrs || {}).filter(([, v]) => typeof v === 'string');
const catIcon = n => DB.cats.find(c => c.name === n)?.icon || '📦';
const condLabel = c => c === 'new' ? L('নতুন', 'New') : L('পুরোনো', 'Used');
const need = () => { if (!sb) { toast(L('সংযোগ নেই', 'Not connected')); return false; } if (!me) { authForm(); return false; } return true; };
const blocked = () => { if (prof?.is_blocked) toast(L('আপনার অ্যাকাউন্ট ব্লক করা আছে', 'Your account is blocked')); return !!prof?.is_blocked; };
function rating(filter) {
  const r = DB.ratings.filter(filter), n = r.reduce((t, x) => t + Number(x.n), 0);
  return n ? { avg: r.reduce((t, x) => t + Number(x.total), 0) / n, n } : null;
}
const stars = r => r ? `<span class="stars">★ ${num(r.avg)} <small>(${num(r.n)})</small></span>` : '';

async function loadProducts() { DB.products = await fetchAll(() => sb.from('products').select('*').order('created_at', { ascending: false }).order('id')); }
async function loadMine() {
  DB.wish = new Set();
  if (me && READY) { const { data } = await sb.from('ch_wishlist').select('product_id'); (data || []).forEach(r => DB.wish.add(String(r.product_id))); }
}
async function loadAll() {
  const [c, s] = await Promise.all([sb.from('categories').select('*').eq('active', true).order('sort'), sb.from('app_settings').select('key,value').like('key', 'pub_%'), loadProducts()]);
  DB.cats = c.data || [];
  (s.data || []).forEach(r => DB.settings[r.key] = r.value);
  if (READY) {
    const [f, r, v] = await Promise.all([sb.from('ch_featured').select('product_id'), sb.rpc('ch_ratings'), sb.rpc('ch_popular')]);
    DB.featured = new Set((f.data || []).map(x => String(x.product_id)));
    DB.ratings = r.data || [];
    DB.views = new Map((v.data || []).map(x => [String(x.product_id), Number(x.views)]));
  }
  await loadMine();
}

/* ---------- Card ---------- */
function card(p) {
  const off = p.original_price > p.price ? Math.round((1 - p.price / p.original_price) * 100) : 0, ok = inStock(p), id = String(p.id);
  const tag = !ok ? (p.status === 'sold' ? L('বিক্রি হয়ে গেছে', 'Sold') : L('স্টক শেষ', 'Out of stock')) : p.kind === 'shop' ? L('শপ', 'Shop') : p.kind === 'rokomari' ? 'রকমারি' : condLabel(p.condition);
  return `<article class="bm-c ${ok ? '' : 'off'}"><a href="#/p/${esc(id)}"><div class="im">${p.images?.[0] ? `<img loading="lazy" src="${esc(imgUrl(p.images[0]))}" alt="">` : esc(catIcon(p.category))}</div>
   <span class="bd ${ok ? '' : 'sold'}">${tag}</span>
   <div class="in"><b>${esc(p.title)}</b><small>${esc(p.category || p.author || '')}</small><div class="pr">${tk(p.price)}${off ? `<s>${tk(p.original_price)}</s><em>-${num(off)}%</em>` : ''}</div>
   <div class="meta">${stars(rating(r => String(r.product_id) === id))}${p.free_delivery ? `<span class="fd">${L('ফ্রি ডেলিভারি', 'Free delivery')}</span>` : ''}</div></div></a>
   ${READY ? `<button class="wl ${DB.wish.has(id) ? 'on' : ''}" data-act="wish" data-id="${esc(id)}" aria-pressed="${DB.wish.has(id)}" aria-label="${L('পছন্দের তালিকা', 'Wishlist')}">${ic('heart')}</button>` : ''}</article>`;
}
const grid = (list, emptyText) => list.length ? `<div class="bm-grid">${list.map(card).join('')}</div>` : `<p class="bm-note">${emptyText || L('কিছু পাওয়া যায়নি।', 'Nothing found.')}</p>`;
const section = (title, list, href) => list.length ? `<section><div class="sec"><h2>${title}</h2>${href ? `<a href="${href}">${L('সব দেখুন', 'See all')} ›</a>` : ''}</div>${grid(list)}</section>` : '';

ACT.wish = async (id, btn) => {
  if (!need()) return;
  const on = DB.wish.has(id), q = on ? sb.from('ch_wishlist').delete().eq('user_id', me.id).eq('product_id', id) : sb.from('ch_wishlist').insert({ product_id: id });
  if (!await run(q, on ? L('তালিকা থেকে সরানো হলো', 'Removed') : L('পছন্দের তালিকায় যোগ হলো', 'Saved to wishlist'))) return;
  on ? DB.wish.delete(id) : DB.wish.add(id);
  document.querySelectorAll(`.wl[data-id="${CSS.escape(id)}"]`).forEach(b => { b.classList.toggle('on', !on); b.setAttribute('aria-pressed', !on); });
  if (location.hash === '#/wishlist') draw();
};

/* ---------- Home ---------- */
PAGES.home = () => {
  const all = DB.products.filter(isPublic), av = all.filter(inStock);
  const popular = av.filter(p => DB.views.has(String(p.id))).sort((a, b) => DB.views.get(String(b.id)) - DB.views.get(String(a.id))).slice(0, 5);
  const recent = store.get('ch_recent', []).map(product).filter(p => p && isPublic(p)).slice(0, 5);
  $('cats').innerHTML = DB.cats.map(c => `<a class="ct" href="#/c/${encodeURIComponent(c.name)}"><i>${esc(c.icon)}</i><span>${esc(c.name)}</span></a>`).join('');
  $('notice').textContent = DB.settings.pub_notice || ''; $('notice').hidden = !DB.settings.pub_notice;
  $('home-body').innerHTML = section(L('বাছাই করা পণ্য', 'Featured'), av.filter(p => DB.featured.has(String(p.id))).slice(0, 10)) +
    section(L('নতুন এসেছে', 'New arrivals'), av.slice(0, 10), '#/explore') + section(L('এখন জনপ্রিয়', 'Popular now'), popular, '#/explore?sort=popular') +
    section(L('সম্প্রতি দেখেছেন', 'Recently viewed'), recent) +
    (av.length ? '' : `<p class="bm-note">${L('এখনো কোনো পণ্য নেই। প্রথম পণ্যটি আপনিই তুলুন।', 'No products yet. Be the first to sell.')}</p>`) +
    `<div class="tools"><button data-act="cal">${ic('cal')}${L('ক্যালেন্ডার', 'Calendar')}</button><button data-act="cv">${ic('file')}CV</button><a href="../">${ic('back')}${L('হাবে ফিরুন', 'Back to Hub')}</a></div>`;
};
ACT.cal = () => window.hutCal && hutCal();
ACT.cv = () => window.hutCV && hutCV();

/* ---------- Explore + Category ---------- */
function query(params) {
  const q = (params.get('q') || '').trim().toLowerCase(), cat = params.get('cat'), cond = params.get('cond'), dept = params.get('dept'),
    min = parseFloat(params.get('min')), max = parseFloat(params.get('max')), sort = params.get('sort') || 'new';
  const list = DB.products.filter(p => isPublic(p) && (!cat || p.category === cat) && (!cond || p.condition === cond) && (!dept || p.department === dept) &&
    (isNaN(min) || Number(p.price) >= min) && (isNaN(max) || Number(p.price) <= max) && (!params.get('stock') || inStock(p)) &&
    (!q || [p.title, p.author, p.subject, p.category, p.description, ...attrsOf(p).map(x => x[1])].join(' ').toLowerCase().includes(q)));
  const score = id => { const r = rating(x => String(x.product_id) === String(id)); return r ? r.avg : 0; };
  const by = { low: (a, b) => a.price - b.price, high: (a, b) => b.price - a.price, popular: (a, b) => (DB.views.get(String(b.id)) || 0) - (DB.views.get(String(a.id)) || 0), rating: (a, b) => score(b.id) - score(a.id) }[sort];
  if (by) list.sort(by);
  return list.filter(inStock).concat(list.filter(p => !inStock(p)));
}
let shown = 20;
PAGES.explore = (arg, params, _no, cat) => {
  if (cat) params.set('cat', cat);
  const v = k => esc(params.get(k) || ''), so = params.get('sort') || 'new';
  const sel = (k, first, items) => `<select name="${k}" aria-label="${first}"><option value="">${first}</option>${items.map(([val, text]) => `<option value="${esc(val)}" ${params.get(k) === val ? 'selected' : ''}>${esc(text)}</option>`).join('')}</select>`;
  const active = ['cat', 'cond', 'dept', 'min', 'max', 'stock'].filter(k => params.get(k) && !(cat && k === 'cat')).length;
  view(`<div class="sec"><h1>${cat ? esc(catIcon(cat) + ' ' + cat) : L('পণ্য খুঁজুন', 'Explore')}</h1></div>
   <details class="filters" ${active || matchMedia('(min-width:900px)').matches ? 'open' : ''}><summary>${L('ফিল্টার', 'Filters')}${active ? ` (${num(active)})` : ''}</summary><form id="ff">
   ${cat ? '' : sel('cat', L('সব ক্যাটাগরি', 'All categories'), DB.cats.map(c => [c.name, c.name]))}
   ${sel('cond', L('নতুন ও পুরোনো', 'New & used'), [['new', L('নতুন', 'New')], ['used', L('পুরোনো', 'Used')]])}
   ${sel('dept', L('সব বিভাগ', 'All departments'), DEPTS.map(d => [d, d]))}
   <input name="min" type="number" min="0" placeholder="${L('সর্বনিম্ন ৳', 'Min ৳')}" value="${v('min')}"><input name="max" type="number" min="0" placeholder="${L('সর্বোচ্চ ৳', 'Max ৳')}" value="${v('max')}">
   ${sel('stock', L('সব পণ্য', 'All items'), [['1', L('শুধু বিক্রির জন্য আছে', 'Available only')]])}
   <button class="btn">${L('প্রয়োগ করুন', 'Apply')}</button><a class="btn gh" href="${cat ? '#/c/' + encodeURIComponent(cat) : '#/explore'}">${L('মুছুন', 'Clear')}</a></form></details>
   <div class="bar"><span id="count"></span><select id="sort" aria-label="${L('সাজান', 'Sort')}">${[['new', L('নতুন আগে', 'Newest')], ['low', L('কম দাম আগে', 'Price: low to high')], ['high', L('বেশি দাম আগে', 'Price: high to low')], ['popular', L('জনপ্রিয়', 'Popular')], ['rating', L('রেটিং', 'Top rated')]].map(([k, t]) => `<option value="${k}" ${k === so ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
   <div id="res"></div>`);
  const list = query(params);
  const paint = () => { $('count').textContent = num(list.length) + L('টি পণ্য', ' items'); $('res').innerHTML = grid(list.slice(0, shown)) + (list.length > shown ? `<button class="btn gh" id="more">${L('আরও দেখুন', 'Load more')}</button>` : ''); const m = $('more'); if (m) m.onclick = () => { shown += 20; paint(); }; };
  shown = 20; paint();
  const go = p => { if (cat) p.delete('cat'); const base = cat ? '#/c/' + encodeURIComponent(cat) : '#/explore', s = p.toString(); location.hash = base + (s ? '?' + s : ''); };
  $('ff').onsubmit = e => { e.preventDefault(); const p = new URLSearchParams(); for (const [k, val] of new FormData(e.target)) if (val) p.set(k, val); for (const k of ['q', 'sort']) if (params.get(k)) p.set(k, params.get(k)); go(p); };
  $('sort').onchange = e => { const p = new URLSearchParams(params); p.set('sort', e.target.value); go(p); };
};
PAGES.c = (name, params) => PAGES.explore(null, params, null, name);

/* ---------- Product details ---------- */
PAGES.p = async (id, _p, no) => {
  const p = product(id), mine = p && me && p.seller_id === me.id;
  if (!p || (!isPublic(p) && !mine && prof?.role !== 'admin')) return view(`<p class="bm-note">${L('পণ্যটি পাওয়া যায়নি বা আর নেই।', 'This product is not available.')}</p><a class="btn" href="#/explore">${L('অন্য পণ্য দেখুন', 'Browse products')}</a>`);
  const pid = String(p.id), ok = inStock(p) && isPublic(p);
  store.set('ch_recent', [pid, ...store.get('ch_recent', []).filter(x => x !== pid)].slice(0, 12));
  if (READY && !mine) { try { if (!sessionStorage.getItem('ch_v' + pid)) { sessionStorage.setItem('ch_v' + pid, 1); sb.rpc('ch_view', { p_product: pid }).then(() => {}); } } catch (e) {} }
  const info = [[L('ক্যাটাগরি', 'Category'), p.category], [L('অবস্থা', 'Condition'), condLabel(p.condition)], [L('লেখক', 'Author'), p.author], [L('বিভাগ', 'Department'), p.department], [L('বিষয়', 'Subject'), p.subject], [L('বর্ষ/সেমিস্টার', 'Year/Semester'), p.semester],
    ...attrsOf(p).map(([k, val]) => [attrLabel(k), val]), [L('স্টক', 'Stock'), p.stock == null ? '' : num(p.stock)], [L('ডেলিভারি চার্জ', 'Delivery'), p.free_delivery ? L('ফ্রি', 'Free') : p.delivery_charge ? tk(p.delivery_charge) : ''], [L('পোস্টের তারিখ', 'Posted'), day(p.created_at)]].filter(x => x[1]);
  const buy = !ok ? `<p class="bm-note">${L('এটি এখন কেনা যাবে না।', 'Not available to buy right now.')}</p>` :
    p.kind === 'rokomari' ? (/^https?:\/\//.test(p.affiliate_url || '') ? `<a class="btn" href="${esc(p.affiliate_url)}" target="_blank" rel="noopener sponsored">${L('রকমারিতে কিনুন', 'Buy on Rokomari')}</a>` : '') :
    mine ? `<p class="bm-note">${L('এটি আপনার নিজের পোস্ট।', 'This is your own listing.')}</p><a class="btn gh" href="#/sell/${esc(pid)}">${L('এডিট করুন', 'Edit')}</a>` :
    `<button class="btn" data-act="order" data-id="${esc(pid)}">🛒 ${L('অর্ডার করুন', 'Order now')}</button><p class="hint">${L('ক্যাশ অন ডেলিভারি · ফরিদপুরের মধ্যে। বিক্রেতা নিশ্চিত করলে যোগাযোগের নম্বর পাবেন।', 'Cash on delivery within Faridpur. Contact numbers are shared after the seller confirms.')}</p>`;
  const related = DB.products.filter(x => x.id !== p.id && isPublic(x) && inStock(x) && (x.category === p.category || (p.department && x.department === p.department)))
    .sort((a, b) => (b.category === p.category) - (a.category === p.category)).slice(0, 5);
  view(`<div class="pd"><div class="gal-w"><div class="gal">${p.images?.length ? p.images.map(i => `<img src="${esc(imgUrl(i))}" alt="${esc(p.title)}">`).join('') : `<div>${esc(catIcon(p.category))}</div>`}</div>${p.images?.length > 1 ? `<p class="hint">${L('আরও ছবি দেখতে পাশে টানুন', 'Swipe for more photos')}</p>` : ''}</div>
   <div class="panel"><h1>${esc(p.title)}</h1>${stars(rating(r => String(r.product_id) === pid))}<div class="pr big">${tk(p.price)}${p.original_price > p.price ? `<s>${tk(p.original_price)}</s>` : ''}</div>${buy}
   <div class="acts">${READY ? `<button class="wl in ${DB.wish.has(pid) ? 'on' : ''}" data-act="wish" data-id="${esc(pid)}" aria-pressed="${DB.wish.has(pid)}">${ic('heart')}${L('পছন্দ', 'Save')}</button>` : ''}${!mine ? `<button data-act="report" data-id="${esc(pid)}">⚑ ${L('রিপোর্ট', 'Report')}</button>` : ''}</div>
   <a class="seller" href="#/seller/${esc(p.seller_id)}"><i>🏪</i><div><b>${esc(p.seller_name || L('বিক্রেতা', 'Seller'))}</b><small>${stars(rating(r => r.seller_id === p.seller_id)) || L('দোকান দেখুন', 'View shop')}</small></div><em>›</em></a></div></div>
   ${p.description ? `<div class="panel"><h2>${L('বিবরণ', 'Description')}</h2><p class="pre">${esc(p.description)}</p></div>` : ''}
   <div class="panel"><h2>${L('পণ্যের তথ্য', 'Details')}</h2><dl>${info.map(([k, val]) => `<dt>${esc(k)}</dt><dd>${esc(val)}</dd>`).join('')}</dl></div>
   <div id="revs"></div>${section(L('সম্পর্কিত পণ্য', 'Related products'), related)}`);
  if (READY) { const { data } = await sb.rpc('ch_public_reviews', { p_seller: p.seller_id }); if (no === drawNo) $('revs').innerHTML = reviewList((data || []).filter(r => String(r.product_id) === pid)); }
};
const reviewList = list => list.length ? `<div class="panel"><h2>${L('রিভিউ', 'Reviews')}</h2>${list.map(r => `<div class="rev"><b>${esc(r.buyer_name || L('ক্রেতা', 'Buyer'))}</b> <span class="stars">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span><small> · ${day(r.created_at)}</small>${r.comment ? `<p>${esc(r.comment)}</p>` : ''}</div>`).join('')}</div>` : '';

ACT.report = async id => {
  if (!need()) return;
  const r = await askText(L('কেন রিপোর্ট করছেন?', 'Why are you reporting this?'));
  if (r) run(sb.from('reports').insert({ product_id: id, reporter_id: me.id, reason: r }), L('রিপোর্ট পাঠানো হয়েছে', 'Report sent'));
};

/* ---------- Seller shop (public) + Wishlist ---------- */
PAGES.seller = async (id, _p, no) => {
  const list = DB.products.filter(p => p.seller_id === id && isPublic(p));
  let shop = null, reviews = [];
  if (READY) { const [a, b] = await Promise.all([sb.from('ch_shops').select('*').eq('user_id', id).maybeSingle(), sb.rpc('ch_public_reviews', { p_seller: id })]); shop = a.data; reviews = b.data || []; }
  if (no !== drawNo) return;
  const name = shop?.name || list[0]?.seller_name || L('দোকান', 'Shop');
  view(`<div class="shop"><i>🏪</i><div><h1>${esc(name)}</h1>${stars(rating(r => r.seller_id === id))}<small>${esc(shop?.bio || '')}</small></div></div>
   <p class="muted">${num(list.filter(inStock).length)}${L('টি পণ্য বিক্রির জন্য আছে', ' items available')} · ${num(list.filter(p => p.status === 'sold').length)}${L('টি বিক্রি হয়েছে', ' sold')}</p>
   ${grid(list.filter(inStock).concat(list.filter(p => !inStock(p))))}${reviewList(reviews)}`);
};
PAGES.wishlist = () => {
  if (!me) return signIn();
  if (!READY) return view(notReady());
  view(`<div class="sec"><h1>${L('পছন্দের তালিকা', 'Wishlist')}</h1></div>${grid(DB.products.filter(p => DB.wish.has(String(p.id)) && isPublic(p)), L('তালিকা খালি। পণ্যের ♡ চিহ্নে চাপুন।', 'Your wishlist is empty. Tap ♡ on a product.'))}`);
};
const notReady = () => `<p class="bm-note">${L('এই ফিচারটি চালু হতে ডেটাবেস আপডেট বাকি আছে।', 'This feature needs the database update first.')}</p>`;
const signIn = () => view(`<p class="bm-note">${L('এই পেজ দেখতে লগইন করুন।', 'Log in to see this page.')}</p><button class="btn" data-act="login">${L('লগইন / অ্যাকাউন্ট খুলুন', 'Log in / Sign up')}</button>`);

/* ---------- Auth ---------- */
function authForm(mode = 'in') {
  const up = mode === 'up';
  openM(`<h2>${up ? L('নতুন অ্যাকাউন্ট', 'Create account') : L('লগইন', 'Log in')}</h2><form id="af"><label>${L('ইমেইল', 'Email')}</label><input id="e" type="email" autocomplete="email" required>
   ${up ? `<label>${L('নাম', 'Name')}</label><input id="n" required><label>${L('বিভাগ', 'Department')}</label><select id="d">${opt(DEPTS)}</select><div class="row"><div><label>${L('সেশন', 'Session')}</label><input id="s" placeholder="2025-2026"></div><div><label>${L('মোবাইল', 'Mobile')}</label><input id="m" type="tel" required></div></div>` : ''}
   <label>${L('পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)', 'Password (min 6 characters)')}</label><input id="pw" type="password" minlength="6" autocomplete="${up ? 'new-password' : 'current-password'}" required><button class="btn">${up ? L('অ্যাকাউন্ট খুলুন', 'Sign up') : L('লগইন করুন', 'Log in')}</button></form>
   <button class="btn gh" data-act="${up ? 'login' : 'signup'}">${up ? L('আগে থেকেই অ্যাকাউন্ট আছে', 'I already have an account') : L('নতুন অ্যাকাউন্ট খুলুন', 'Create an account')}</button>`);
  $('af').onsubmit = async e => {
    e.preventDefault();
    const email = $('e').value, password = $('pw').value;
    const r = up ? await sb.auth.signUp({ email, password, options: { data: { full_name: $('n').value, department: $('d').value, session: $('s').value, mobile: $('m').value } } }) : await sb.auth.signInWithPassword({ email, password });
    if (r.error) return toast(r.error.message);
    if (up && !r.data.session) return toast(L('অ্যাকাউন্ট হয়েছে। ইমেইল যাচাই করে লগইন করুন।', 'Account created. Confirm your email, then log in.'));
    closeM(); toast(L('স্বাগতম!', 'Welcome!'));
  };
}
ACT.login = () => authForm('in');
ACT.signup = () => authForm('up');

/* ---------- Router ---------- */
function view(html) { $('view').innerHTML = html; }
function parseHash() {
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?'), [page, ...rest] = path.split('/');
  let arg = rest.join('/'); try { arg = decodeURIComponent(arg); } catch (e) {}
  return { page: page || 'home', arg, params: new URLSearchParams(qs || '') };
}
async function draw() {
  const { page, arg, params } = parseHash(), name = PAGES[page] ? page : 'home', no = ++drawNo;
  $('home').hidden = name !== 'home'; $('view').hidden = name === 'home';
  if (name !== 'home') $('view').innerHTML = '';
  document.querySelectorAll('.bm-nav a').forEach(a => a.classList.toggle('on', a.dataset.n === (name === 'c' ? 'explore' : name)));
  $('q').value = params.get('q') || '';
  try { await PAGES[name](arg, params, no); }
  catch (e) { console.error(e); if (no === drawNo) view(`<p class="bm-note">${L('লোড করা যায়নি: ', 'Could not load: ')}${esc(e.message)}</p>`); }
}
function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-bn]').forEach(n => n.textContent = n.dataset[lang]);
  $('q').placeholder = L('পণ্য, লেখক বা বিষয় খুঁজুন', 'Search products, authors, subjects');
}
ACT.lang = () => { lang = lang === 'bn' ? 'en' : 'bn'; store.set('ch_lang', lang); applyLang(); if (sb) draw(); };

async function boot() {
  applyLang();
  $('sf-search').onsubmit = e => {
    e.preventDefault(); const q = $('q').value.trim(), cur = parseHash(), p = cur.page === 'explore' ? cur.params : new URLSearchParams();
    q ? p.set('q', q) : p.delete('q'); const next = '#/explore' + (p.toString() ? '?' + p : '');
    location.hash === next ? draw() : location.hash = next; $('q').blur();
  };
  if (!configured()) { $('cfg').hidden = false; $('cfg').textContent = L('Supabase সংযোগ লোড হয়নি। ইন্টারনেট ও js/config.js দেখুন।', 'Supabase did not load. Check your connection and js/config.js.'); return; }
  try { await connect(); await loadAll(); }
  catch (e) { console.error(e); $('cfg').hidden = false; $('cfg').textContent = L('ডেটা লোড হয়নি: ', 'Data did not load: ') + e.message; return; }
  addEventListener('hashchange', () => { closeM(); draw(); scrollTo(0, 0); });
  /* token refresh-e page abar akbe na; shudhu user bodlale */
  sb.auth.onAuthStateChange((_e, s) => setTimeout(async () => {
    const next = s?.user || null; if ((next?.id || '') === (me?.id || '')) return;
    me = next; await loadProfile(); await loadProducts(); await loadMine(); draw();
  }));
  draw();
}
