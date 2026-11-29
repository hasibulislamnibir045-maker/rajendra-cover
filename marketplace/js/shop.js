/* Campus Hut · Bikreta o account: Sell, My Shop, Orders, Profile */

/* ---------- Category onujayi form ---------- */
const BOOK = [['author', 'লেখক', 'Author'], ['department', 'বিভাগ', 'Department'], ['subject', 'বিষয়', 'Subject'], ['semester', 'বর্ষ/সেমিস্টার', 'Year/Semester']];
const FIELD_SETS = [
  [/বই|book|নোট|note|সাজেশন/i, BOOK],
  [/ইলেকট্র|electr|মোবাইল|mobile|কম্পিউটার|computer|ল্যাপটপ|গ্যাজেট|gadget/i, [['brand', 'ব্র্যান্ড', 'Brand'], ['model', 'মডেল', 'Model'], ['used_for', 'কতদিন ব্যবহার', 'Used for'], ['warranty', 'ওয়ারেন্টি', 'Warranty']]],
  [/পোশাক|কাপড়|cloth|fashion|ফ্যাশন|জুতা|shoe/i, [['size', 'সাইজ', 'Size'], ['color', 'রং', 'Colour'], ['brand', 'ব্র্যান্ড', 'Brand']]],
  [/আসবাব|ফার্নিচার|furniture/i, [['material', 'উপাদান', 'Material'], ['size', 'মাপ', 'Dimensions'], ['used_for', 'কতদিন ব্যবহার', 'Used for']]],
  [/সাইকেল|cycle|বাইক|bike/i, [['brand', 'ব্র্যান্ড', 'Brand'], ['model', 'মডেল', 'Model'], ['used_for', 'কতদিন ব্যবহার', 'Used for']]]
];
const fieldsFor = cat => (FIELD_SETS.find(([re]) => re.test(cat || '')) || [0, [['brand', 'ব্র্যান্ড (ঐচ্ছিক)', 'Brand (optional)']]])[1];
function attrLabel(key) { for (const [, set] of FIELD_SETS) { const f = set.find(x => x[0] === key); if (f) return L(f[1], f[2]); } return key === 'brand' ? L('ব্র্যান্ড', 'Brand') : key; }
const COLS = ['author', 'department', 'subject', 'semester'];
const waLink = (n, t) => 'https://wa.me/' + String(n).replace(/\D/g, '').replace(/^0/, '880') + '?text=' + encodeURIComponent(t);

PAGES.sell = async (id, _p, no) => {
  if (!me) return signIn();
  if (blocked()) return view(`<p class="bm-note">${L('আপনার অ্যাকাউন্ট ব্লক করা আছে।', 'Your account is blocked.')}</p>`);
  const p = id ? product(id) : null;
  if (id && (!p || p.seller_id !== me.id)) return view(`<p class="bm-note">${L('এই পণ্যটি এডিট করা যাবে না।', 'You cannot edit this product.')}</p>`);
  let cost = '';
  if (p && READY) { const { data } = await sb.from('ch_product_costs').select('cost').eq('product_id', p.id).maybeSingle(); cost = data?.cost ?? ''; }
  if (no !== drawNo) return;
  const v = p || {}, cats = DB.cats.map(c => c.name);
  if (v.category && !cats.includes(v.category)) cats.unshift(v.category);
  const inp = (i, label, val, attr = '') => `<div><label for="${i}">${label}</label><input id="${i}" value="${esc(val)}" ${attr}></div>`;
  view(`<div class="sec"><h1>${p ? L('পণ্য এডিট করুন', 'Edit product') : L('পণ্য বিক্রি করুন', 'Sell a product')}</h1></div><form id="sf" class="panel">
   <label for="cat">${L('ক্যাটাগরি', 'Category')}</label><select id="cat" required>${opt(cats, v.category)}</select>
   ${inp('t', L('পণ্যের নাম', 'Product name'), v.title, 'required maxlength="120"')}
   <div class="row" id="dyn"></div>
   <label for="c">${L('অবস্থা', 'Condition')}</label><select id="c"><option value="used">${L('পুরোনো (Second Hand)', 'Used')}</option><option value="new" ${v.condition === 'new' ? 'selected' : ''}>${L('নতুন (Brand New)', 'Brand new')}</option></select>
   <div class="row">${inp('pr', L('বিক্রয় মূল্য (৳)', 'Selling price (৳)'), v.price, 'type="number" min="0" required')}${inp('op', L('আসল দাম (৳, ঐচ্ছিক)', 'Original price (৳)'), v.original_price, 'type="number" min="0"')}</div>
   ${READY ? inp('cost', L('কেনা দাম (৳, ঐচ্ছিক) · শুধু আপনি দেখবেন, লাভের হিসাবের জন্য', 'Cost price (৳, optional) · private, used for profit'), cost, 'type="number" min="0"') : ''}
   <label for="im">${L('ছবি (সর্বোচ্চ ৪টি)', 'Photos (up to 4)')}${p ? L(' · নতুন ছবি দিলে আগেরগুলো বদলে যাবে', ' · new photos replace the old ones') : ''}</label><input id="im" type="file" accept="image/*" multiple><div class="pv" id="pv"></div>
   <label for="ds">${L('বিবরণ', 'Description')}</label><textarea id="ds" maxlength="2000">${esc(v.description)}</textarea>
   <div class="row">${inp('sn', L('বিক্রেতার নাম', 'Seller name'), v.seller_name || prof?.full_name, 'required')}${inp('ct', L('যোগাযোগ নম্বর', 'Contact number'), v.contact || prof?.mobile, 'type="tel" required')}</div>
   <button class="btn" id="go">${p ? L('আপডেট করুন', 'Update') : L('পণ্য তুলুন', 'Submit')}</button></form>`);
  const values = Object.assign({ department: prof?.department }, v.attrs, Object.fromEntries(COLS.filter(k => v[k]).map(k => [k, v[k]])));
  const dyn = () => $('dyn').innerHTML = fieldsFor($('cat').value).filter(([k]) => READY || COLS.includes(k)).map(([k, bn, en]) => `<div><label>${L(bn, en)}</label>${k === 'department' ? `<select data-k="${k}">${opt(DEPTS, values[k])}</select>` : `<input data-k="${k}" value="${esc(values[k])}" maxlength="80">`}</div>`).join('');
  $('cat').onchange = dyn; $('dyn').oninput = e => values[e.target.dataset.k] = e.target.value; dyn();
  $('im').onchange = e => { $('pv').innerHTML = [...e.target.files].slice(0, 4).map(f => `<img src="${URL.createObjectURL(f)}" alt="">`).join(''); };
  $('sf').onsubmit = async e => {
    e.preventDefault(); const b = $('go'), label = b.textContent; b.disabled = true; b.textContent = L('অপেক্ষা করুন…', 'Please wait…');
    const uploaded = [];
    try {
      const row = { category: $('cat').value, title: $('t').value.trim(), condition: $('c').value, price: $('pr').value, original_price: $('op').value || null, description: $('ds').value, seller_name: $('sn').value, contact: $('ct').value, author: '', department: '', subject: '', semester: '' };
      const attrs = {};
      $('dyn').querySelectorAll('[data-k]').forEach(el => { const k = el.dataset.k, val = el.value.trim(); if (COLS.includes(k)) row[k] = val; else if (val) attrs[k] = val; });
      if (READY) row.attrs = attrs;
      for (const f of [...$('im').files].slice(0, 4)) {
        const path = `${me.id}/${Date.now()}-${uploaded.length}.jpg`, { error } = await sb.storage.from('book-images').upload(path, await shrink(f), { contentType: 'image/jpeg' });
        if (error) throw error; uploaded.push(path);
      }
      if (uploaded.length) row.images = uploaded; else if (!p) row.images = [];
      const costValue = READY ? $('cost').value : '';
      let pid = p?.id;
      if (p) { const r = await sb.from('products').update(row).eq('id', p.id); if (r.error) throw r.error; if (uploaded.length && p.images?.length) sb.storage.from('book-images').remove(p.images); }
      else { const q = sb.from('products').insert({ ...row, seller_id: me.id }), r = costValue !== '' ? await q.select('id').single() : await q; if (r.error) throw r.error; pid = r.data?.id; }
      uploaded.length = 0;
      if (READY && pid) {
        if (costValue !== '') await run(sb.from('ch_product_costs').upsert({ product_id: pid, seller_id: me.id, cost: costValue }));
        else if (p && cost !== '') await run(sb.from('ch_product_costs').delete().eq('product_id', pid));
      }
      await loadProducts();
      location.hash = '#/shop?tab=products';
      if (p) toast(L('আপডেট হয়েছে', 'Updated')); else setTimeout(() => pendingScreen(row.title), 50);
    } catch (er) { if (uploaded.length) sb.storage.from('book-images').remove(uploaded); toast(er.message); b.disabled = false; b.textContent = label; }
  };
};
function pendingScreen(title) {
  const s = DB.settings;
  openM(`<h2>✅ ${L('পোস্ট জমা হয়েছে', 'Listing submitted')}</h2><p>${L('অ্যাডমিন যাচাই করে অনুমোদন দিলে সাইটে দেখা যাবে।', 'It appears on the site after an admin approves it.')} ${s.pub_approval_text ? L('সময় লাগে: ', 'Usual wait: ') + esc(s.pub_approval_text) : ''}</p>
   ${s.pub_whatsapp ? `<a class="btn" href="${esc(waLink(s.pub_whatsapp, 'আসসালামু আলাইকুম, আমি "' + title + '" পোস্ট করেছি। অনুমোদনের অনুরোধ।'))}" target="_blank" rel="noopener">💬 ${L('WhatsApp-এ অ্যাডমিনকে জানান', 'Message the admin on WhatsApp')}</a>` : ''}<button class="btn gh" data-act="close">${L('ঠিক আছে', 'OK')}</button>`);
}

/* ---------- Order ---------- */
const ordersOf = filter => fetchAll(() => sb.from('orders').select('*,order_items(*)').or(filter).order('created_at', { ascending: false }).order('id'));
ACT.order = id => {
  if (!need() || blocked()) return;
  const p = product(id);
  openM(`<h2>${L('অর্ডার করুন', 'Place order')}</h2><p>${esc(p.title)} · <b>${tk(p.price)}</b></p><form id="of"><label>${L('আপনার নাম', 'Your name')}</label><input id="on" value="${esc(prof?.full_name)}" required>
   <label>${L('মোবাইল নম্বর', 'Mobile number')}</label><input id="om" type="tel" value="${esc(prof?.mobile)}" required><label>${L('ঠিকানা (ফরিদপুর) বা কোথায় দেখা করবেন', 'Address in Faridpur or meeting point')}</label><input id="oa" required>
   <label>${L('নোট (ঐচ্ছিক)', 'Note (optional)')}</label><textarea id="oo"></textarea><button class="btn" id="ob">${L('অর্ডার পাঠান', 'Send order')}</button></form>`);
  $('of').onsubmit = async e => {
    e.preventDefault(); const b = $('ob'); b.disabled = true;
    const ok = await run(sb.rpc('place_order', { p_product: p.id, p_name: $('on').value, p_mobile: $('om').value, p_delivery: 'cod', p_address: $('oa').value, p_note: $('oo').value }), L('অর্ডার পাঠানো হয়েছে', 'Order sent'));
    if (!ok) return b.disabled = false;
    closeM(); await loadProducts(); location.hash === '#/orders' ? draw() : location.hash = '#/orders';
  };
};
function orderCard(o, selling, reviewed) {
  const s = o.status, btn = (act, text, extra = '') => `<button data-act="${act}" data-id="${esc(o.id)}" ${extra}>${text}</button>`, a = [];
  if (selling && s === 'new') a.push(btn('status', '✅ ' + L('নিশ্চিত করুন', 'Confirm'), 'data-s="accepted"'), btn('status', '❌ ' + L('বাতিল', 'Cancel'), 'data-s="cancelled" class="dl"'));
  if (selling && ['accepted', 'processing', 'ready'].includes(s)) a.push(btn('status', '📦 ' + L('লেনদেন সম্পন্ন', 'Mark completed'), 'data-s="completed"'));
  if (!selling && s === 'new') a.push(btn('status', '❌ ' + L('অর্ডার বাতিল', 'Cancel order'), 'data-s="cancelled" class="dl"'));
  if (!['new', 'cancelled'].includes(s)) a.push(btn('contacts', '📞 ' + L('যোগাযোগ', 'Contact')));
  if (!selling && s === 'completed' && READY) for (const i of o.order_items || []) {
    const r = reviewed.get(o.id + '|' + i.product_id);
    a.push(`<button data-act="review" data-id="${esc(o.id)}" data-p="${esc(i.product_id)}" data-r="${r?.rating || ''}" data-c="${esc(r?.comment || '')}">★ ${r ? L('রিভিউ বদলান', 'Edit review') : L('রিভিউ দিন', 'Write review')}</button>`);
  }
  return `<div class="od"><div class="od-h"><b>${(o.order_items || []).map(i => esc(i.title)).join(', ')}</b>${pill(s, stLabel(s))}</div><div class="od-m"><b>${tk(Stats.value(o))}</b> · ${day(o.created_at)}${selling ? ' · ' + L('ক্রেতা: ', 'Buyer: ') + esc(o.buyer_name) : ''}</div>
   ${o.address ? `<small>${L('ঠিকানা: ', 'Address: ')}${esc(o.address)}</small>` : ''}${o.note ? `<small>${L('নোট: ', 'Note: ')}${esc(o.note)}</small>` : ''}<div class="acts">${a.join('')}</div></div>`;
}
ACT.status = async (id, el) => {
  const s = el.dataset.s, msg = { accepted: L('নিশ্চিত করবেন? এরপর দুজনের নম্বর দুজনকে দেখানো হবে।', 'Confirm this order? Both numbers will be shared.'), cancelled: L('অর্ডারটি বাতিল করবেন?', 'Cancel this order?'), completed: L('টাকা ও পণ্য বুঝিয়ে দেওয়া হয়েছে? পণ্যটি "বিক্রি হয়েছে" হয়ে যাবে।', 'Payment and product handed over? The product will be marked sold.') }[s];
  if (!await ask(msg, null, s === 'cancelled')) return;
  if (!await run(sb.rpc('set_order_status', { p_id: id, p_status: s }), L('আপডেট হয়েছে', 'Updated'))) return;
  await loadProducts(); draw();
};
ACT.contacts = async id => {
  const { data, error } = await sb.rpc('order_contacts', { p_order: id }); if (error) return toast(error.message);
  openM(`<h2>${L('যোগাযোগ', 'Contacts')}</h2>` + data.map(c => `<div class="od"><small>${c.who === 'seller' ? L('বিক্রেতা', 'Seller') : L('ক্রেতা', 'Buyer')}</small><br><b>${esc(c.name)}</b> · ${esc(c.mobile)}<a class="btn" href="tel:${esc(c.mobile)}">📞 ${L('কল করুন', 'Call')}</a></div>`).join(''));
};
ACT.review = (id, el) => {
  const d = el.dataset;
  openM(`<h2>${L('রিভিউ দিন', 'Write a review')}</h2><form id="rf"><label>${L('রেটিং', 'Rating')}</label><select id="rr">${[5, 4, 3, 2, 1].map(n => `<option value="${n}" ${+d.r === n ? 'selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select><label>${L('মন্তব্য (ঐচ্ছিক)', 'Comment (optional)')}</label><textarea id="rc" maxlength="500">${esc(d.c)}</textarea><button class="btn">${L('জমা দিন', 'Submit')}</button></form>`);
  $('rf').onsubmit = async e => {
    e.preventDefault();
    if (!await run(sb.rpc('ch_review', { p_order: id, p_product: d.p, p_rating: +$('rr').value, p_comment: $('rc').value.trim() }), L('রিভিউ জমা হয়েছে', 'Review saved'))) return;
    closeM(); const r = await sb.rpc('ch_ratings'); DB.ratings = r.data || []; draw();
  };
};
const chips = (items, cur, href) => `<div class="bm-tabs">${items.map(([k, t, n]) => `<a href="${href(k)}" class="${k === cur ? 'on' : ''}">${t}${n != null ? ` <small>${num(n)}</small>` : ''}</a>`).join('')}</div>`;
function orderList(orders, selling, reviewed, st, href) {
  const c = Stats.statusCounts(orders), list = st ? orders.filter(o => (['processing', 'ready'].includes(o.status) ? 'accepted' : o.status) === st) : orders;
  return chips([['', L('সব', 'All'), orders.length], ...['new', 'accepted', 'completed', 'cancelled'].map(s => [s, stLabel(s), c[s]])], st, href) +
    (list.map(o => orderCard(o, selling, reviewed)).join('') || `<p class="bm-note">${L('কোনো অর্ডার নেই।', 'No orders.')}</p>`);
}
PAGES.orders = async (_a, params, no) => {
  if (!me) return signIn();
  const tab = params.get('tab') === 'sell' ? 'sell' : 'buy', st = params.get('st') || '';
  view(`<p class="bm-note">${L('লোড হচ্ছে…', 'Loading…')}</p>`);
  const all = await ordersOf(`buyer_id.eq.${me.id},seller_id.eq.${me.id}`), reviewed = new Map();
  if (READY) { const { data } = await sb.from('ch_reviews').select('*').eq('buyer_id', me.id); (data || []).forEach(r => reviewed.set(r.order_id + '|' + r.product_id, r)); }
  if (no !== drawNo) return;
  const mine = all.filter(o => (tab === 'sell' ? o.seller_id : o.buyer_id) === me.id);
  view(`<div class="sec"><h1>${L('আমার অর্ডার', 'My orders')}</h1></div><div class="seg"><a href="#/orders?tab=buy" class="${tab === 'buy' ? 'on' : ''}">${L('আমি যা কিনছি', 'Buying')}</a><a href="#/orders?tab=sell" class="${tab === 'sell' ? 'on' : ''}">${L('আমার দোকানে আসা', 'Selling')}</a></div>
   ${orderList(mine, tab === 'sell', reviewed, st, s => `#/orders?tab=${tab}${s ? '&st=' + s : ''}`)}`);
};

/* ---------- My Shop ---------- */
const stat = (label, value, hint) => `<div class="stat"><small>${label}</small><b>${value}</b>${hint ? `<span>${hint}</span>` : ''}</div>`;
const chartBox = (title, body, extra = '') => `<div class="panel"><div class="sec"><h2>${title}</h2>${extra}</div>${body}</div>`;
const RANGES = () => [['today', L('আজ', 'Today')], ['7d', L('৭ দিন', '7 days')], ['30d', L('৩০ দিন', '30 days')], ['12m', L('১২ মাস', '12 months')]];
const bucketLabel = (b, range) => {
  const loc = lang === 'en' ? 'en-GB' : 'bn-BD';
  return range === 'today' ? num(b.from.getHours()) + L('টা', ':00') : b.from.toLocaleDateString(loc, range === '12m' ? { month: 'short' } : { day: 'numeric', month: 'short' });
};
const labelled = (series, range, key = 'value') => series.map(b => ({ label: bucketLabel(b, range), full: bucketLabel(b, range) + (range === '12m' ? ' ' + num(b.from.getFullYear()).replace(/[,٬]/g, '') : ''), value: b[key] }));
const STATUS_COLORS = { new: '#fab219', accepted: '#2a78d6', completed: '#0ca30c', cancelled: '#d03b3b' };
const statusChart = orders => { const c = Stats.statusCounts(orders); return Charts.rank(Object.keys(c).map(s => ({ label: stLabel(s), value: c[s], color: STATUS_COLORS[s] }))); };

function productState(p) {
  if (p.archived_at) return ['archived', L('আর্কাইভ করা', 'Archived'), 'cancelled'];
  if (p.is_hidden) return ['hidden', L('Admin লুকিয়েছেন', 'Hidden by admin') + (p.hidden_reason ? ': ' + p.hidden_reason : ''), 'cancelled'];
  if (p.approval === 'pending') return ['pending', L('অনুমোদনের অপেক্ষায়', 'Awaiting approval'), 'new'];
  if (p.approval === 'rejected') return ['rejected', L('বাতিল', 'Rejected') + (p.reject_reason ? ': ' + p.reject_reason : ''), 'cancelled'];
  if (p.status === 'sold') return ['sold', L('বিক্রি হয়েছে', 'Sold'), 'completed'];
  return ['live', L('বিক্রির জন্য আছে', 'Available'), 'accepted'];
}

PAGES.shop = async (_a, params, no) => {
  if (!me) return signIn();
  const tab = params.get('tab') || 'overview', range = params.get('range') || '7d';
  view(`<p class="bm-note">${L('লোড হচ্ছে…', 'Loading…')}</p>`);
  const orders = await ordersOf(`seller_id.eq.${me.id}`), costs = new Map(), saleCosts = new Map(), views = new Map();
  let shop = null;
  if (READY) {
    const [c, s, v, sh] = await Promise.all([fetchAll(() => sb.from('ch_product_costs').select('*').eq('seller_id', me.id).order('product_id')), fetchAll(() => sb.from('ch_sale_costs').select('*').eq('seller_id', me.id).order('order_id').order('product_id')),
      fetchAll(() => sb.from('ch_views').select('*,products!inner(seller_id)').eq('products.seller_id', me.id).order('product_id').order('day')), sb.from('ch_shops').select('*').eq('user_id', me.id).maybeSingle()]);
    c.forEach(r => costs.set(r.product_id, r.cost)); s.forEach(r => saleCosts.set(r.order_id + '|' + r.product_id, r.cost));
    v.forEach(r => views.set(r.product_id, (views.get(r.product_id) || 0) + r.n)); shop = sh.data;
  }
  if (no !== drawNo) return;
  const all = DB.products.filter(p => p.seller_id === me.id), mine = all.filter(p => !p.archived_at), count = k => mine.filter(p => productState(p)[0] === k).length;
  const name = shop?.name || (prof?.full_name ? prof.full_name + L('-এর দোকান', "'s shop") : L('আমার দোকান', 'My shop'));
  const sales = Stats.productSales(orders), pending = Stats.statusCounts(orders).new;
  const link = (id, label) => ({ label, href: '#/p/' + id });
  let body = '';
  if (tab === 'overview') {
    const pr = Stats.profit(orders, costs, saleCosts), outside = Stats.outsideSales(orders, mine);
    const series = labelled(Stats.salesSeries(orders, range), range), rangeTotal = series.reduce((t, d) => t + d.value, 0);
    const best = [...sales.values()].sort((a, b) => b.qty - a.qty).slice(0, 5).map(r => ({ ...link(r.id, r.title), value: r.qty }));
    const seen = all.filter(p => views.get(p.id)).sort((a, b) => views.get(b.id) - views.get(a.id)).slice(0, 5).map(p => ({ ...link(p.id, p.title), value: views.get(p.id) }));
    const unsold = mine.filter(p => productState(p)[0] === 'live' && !sales.has(p.id));
    body = `<div class="stats">${stat(L('মোট পণ্য', 'Products'), num(mine.length))}${stat(L('বিক্রির জন্য আছে', 'Available'), num(count('live')))}${stat(L('বিক্রি হয়েছে', 'Sold'), num(count('sold')))}${stat(L('মোট অর্ডার', 'Orders'), num(orders.length))}${stat(L('অপেক্ষমাণ অর্ডার', 'Pending orders'), num(pending))}${stat(L('মোট বিক্রির পরিমাণ', 'Total sales'), tk(Stats.total(orders)), L('শুধু সম্পন্ন অর্ডার', 'Completed orders only'))}
     ${READY ? stat(L('প্রকৃত লাভ', 'Profit'), pr.known ? tk(pr.profit) : '—', pr.known ? `${num(pr.items)}${L('টির মধ্যে ', ' sold items, ')}${num(pr.known)}${L('টির কেনা দাম জানা', ' with a cost price')}` : L('পণ্যে কেনা দাম দিলে হিসাব হবে', 'Add cost prices to see this')) : ''}</div>
     ${outside.length ? `<p class="hint">${num(outside.length)}${L('টি পণ্য অর্ডার ছাড়া "বিক্রি হয়েছে" চিহ্নিত। এগুলো বিক্রির পরিমাণে যোগ হয়নি।', ' product(s) marked sold without an order. They are not counted in sales.')}</p>` : ''}
     ${chartBox(L('বিক্রির গ্রাফ', 'Sales'), `<p class="big-n">${tk(rangeTotal)}</p>` + (range === '30d' || range === '12m' ? Charts.line(series, tk) : Charts.bar(series, tk)), chips(RANGES(), range, r => `#/shop?tab=overview&range=${r}`))}
     <div class="two">${chartBox(L('অর্ডারের অবস্থা', 'Order status'), statusChart(orders))}${chartBox(L('ক্যাটাগরিভিত্তিক বিক্রি', 'Sales by category'), Charts.donut(Stats.categorySales(orders, all, L('অন্যান্য', 'Other')), tk))}
     ${chartBox(L('সবচেয়ে বেশি বিক্রি (সংখ্যা)', 'Best sellers (units)'), Charts.rank(best))}${chartBox(L('সবচেয়ে বেশি দেখা (জনপ্রিয়)', 'Most viewed'), READY ? Charts.rank(seen) : notReady())}</div>
     ${chartBox(L('এখনো বিক্রি হয়নি', 'Not sold yet'), unsold.length ? `<ul class="plain">${unsold.slice(0, 10).map(p => `<li><a href="#/p/${esc(p.id)}">${esc(p.title)}</a><span>${tk(p.price)} · ${num(views.get(p.id) || 0)} ${L('ভিউ', 'views')}</span></li>`).join('')}</ul>` : `<p class="ch-empty">${L('সব চালু পণ্যের অন্তত একটি বিক্রি আছে, অথবা চালু পণ্য নেই।', 'Nothing waiting for a first sale.')}</p>`)}`;
  } else if (tab === 'products') {
    const f = params.get('f') || '', list = f ? all.filter(p => productState(p)[0] === f) : mine;
    body = chips([['', L('সব', 'All'), mine.length], ['live', L('চালু', 'Live'), count('live')], ['pending', L('অপেক্ষায়', 'Pending'), count('pending')], ['sold', L('বিক্রি', 'Sold'), count('sold')], ['rejected', L('বাতিল', 'Rejected'), count('rejected')], ...(READY ? [['archived', L('আর্কাইভ', 'Archived'), all.length - mine.length]] : [])], f, k => `#/shop?tab=products${k ? '&f=' + k : ''}`) +
      (list.map(p => { const [k, text, cls] = productState(p), b = (a, t, c = '') => `<button data-act="${a}" data-id="${esc(p.id)}" class="${c}">${t}</button>`;
        return `<div class="mine">${p.images?.[0] ? `<img src="${esc(imgUrl(p.images[0]))}" alt="">` : '<div class="ph"></div>'}<div><a href="#/p/${esc(p.id)}"><b>${esc(p.title)}</b></a><div>${tk(p.price)} ${pill(cls, text)}</div><small>${READY ? `${num(views.get(p.id) || 0)} ${L('ভিউ', 'views')} · ${L('কেনা দাম', 'Cost')}: ${costs.has(p.id) ? tk(costs.get(p.id)) : '—'}` : esc(p.category)}</small>
         <div class="acts">${k === 'archived' ? b('restore', '↩ ' + L('ফিরিয়ে আনুন', 'Restore')) : `${p.status === 'available' ? `<a href="#/sell/${esc(p.id)}">✏️ ${L('এডিট', 'Edit')}</a>${b('sold', '✅ ' + L('বিক্রি হয়েছে', 'Mark sold'))}` : ''}${READY ? b('cost', '৳ ' + L('কেনা দাম', 'Cost')) : ''}${READY ? b('archive', '🗄 ' + L('আর্কাইভ', 'Archive'), 'dl') : b('remove', '🗑 ' + L('মুছুন', 'Delete'), 'dl')}`}</div></div></div>`; }).join('') || `<p class="bm-note">${L('এখানে কোনো পণ্য নেই।', 'No products here.')}</p>`);
  } else if (tab === 'orders') {
    body = orderList(orders, true, new Map(), params.get('st') || '', s => `#/shop?tab=orders${s ? '&st=' + s : ''}`);
  } else if (tab === 'customers') {
    body = Stats.buyers(orders).map(b => `<div class="od"><div class="od-h"><b>${esc(b.name)}</b><b>${tk(b.value)}</b></div><div class="od-m">${num(b.orders)}${L('টি অর্ডার', ' orders')} · ${num(b.bought)}${L('টি সম্পন্ন', ' completed')} · ${L('সর্বশেষ', 'Last')}: ${day(b.last)}</div>${b.mobile ? `<small>📞 <a href="tel:${esc(b.mobile)}">${esc(b.mobile)}</a> · ${esc(b.address)}</small>` : `<small>${L('অর্ডার নিশ্চিত করলে নম্বর দেখা যাবে', 'Number appears after you confirm an order')}</small>`}</div>`).join('') || `<p class="bm-note">${L('এখনো কোনো ক্রেতা নেই।', 'No customers yet.')}</p>`;
  } else if (tab === 'history') {
    const done = Stats.completed(orders).sort((a, b) => Stats.saleDate(b) - Stats.saleDate(a));
    body = `<div class="stats">${stat(L('সম্পন্ন অর্ডার', 'Completed orders'), num(done.length))}${stat(L('মোট বিক্রির পরিমাণ', 'Total sales'), tk(Stats.total(orders)))}</div>` +
      (done.map(o => `<div class="od"><div class="od-h"><b>${o.order_items.map(i => esc(i.title)).join(', ')}</b><b>${tk(Stats.value(o))}</b></div><div class="od-m">${day(Stats.saleDate(o))} · ${esc(o.buyer_name)}</div></div>`).join('') || `<p class="bm-note">${L('এখনো কোনো বিক্রি সম্পন্ন হয়নি।', 'No completed sales yet.')}</p>`);
  } else if (tab === 'settings') {
    body = READY ? `<form id="shf" class="panel"><label>${L('দোকানের নাম', 'Shop name')}</label><input id="shn" value="${esc(shop?.name || name)}" maxlength="60" required><label>${L('দোকান সম্পর্কে', 'About the shop')}</label><textarea id="shb" maxlength="300">${esc(shop?.bio)}</textarea><button class="btn">${L('সেভ করুন', 'Save')}</button></form><a class="btn gh" href="#/seller/${esc(me.id)}">${L('ক্রেতারা যেভাবে দেখে', 'View public shop')}</a>` : notReady();
  }
  view(`<div class="shop"><i>🏪</i><div><h1>${esc(name)}</h1><small>${esc(prof?.department || '')}</small></div><a class="btn sm" href="#/sell">＋ ${L('নতুন পণ্য', 'Add product')}</a></div>
   ${chips([['overview', L('ড্যাশবোর্ড', 'Dashboard')], ['products', L('পণ্য', 'Products')], ['orders', L('অর্ডার', 'Orders'), pending || null], ['customers', L('ক্রেতা', 'Customers')], ['history', L('বিক্রির ইতিহাস', 'Sales history')], ['settings', L('দোকান সেটিং', 'Shop profile')]], tab, k => '#/shop?tab=' + k)}${body}`);
  const f = $('shf');
  if (f) f.onsubmit = async e => { e.preventDefault(); if (await run(sb.from('ch_shops').upsert({ user_id: me.id, name: $('shn').value.trim(), bio: $('shb').value.trim(), updated_at: new Date().toISOString() }), L('সেভ হয়েছে', 'Saved'))) draw(); };
};
const after = async ok => { if (ok) { await loadProducts(); draw(); } };
ACT.sold = async id => { if (await ask(L(`«${product(id).title}» বিক্রি হয়েছে চিহ্নিত করবেন? সাইটে এর অর্ডার থাকলে "অর্ডার" ট্যাব থেকে সম্পন্ন করুন, নইলে বিক্রির হিসাবে আসবে না।`, `Mark “${product(id).title}” as sold? If it has an order here, complete that order instead, or it will not count in sales.`))) after(await run(sb.from('products').update({ status: 'sold' }).eq('id', id), L('বিক্রি হয়েছে হিসেবে চিহ্নিত', 'Marked as sold'))); };
ACT.archive = async id => { if (await ask(L('পণ্যটি সাইট থেকে সরাবেন? ইতিহাস থাকবে এবং পরে ফিরিয়ে আনা যাবে।', 'Remove from the site? History is kept and you can restore it.'), null, true)) after(await run(sb.from('products').update({ archived_at: new Date().toISOString() }).eq('id', id), L('আর্কাইভ হয়েছে', 'Archived'))); };
ACT.restore = async id => after(await run(sb.from('products').update({ archived_at: null }).eq('id', id), L('ফিরিয়ে আনা হয়েছে', 'Restored')));
ACT.remove = async id => {
  const p = product(id); if (!await ask(L(`«${p.title}» স্থায়ীভাবে মুছবেন?`, `Permanently delete “${p.title}”?`), null, true)) return;
  const ok = await run(sb.rpc('delete_product', { p_id: id }), L('মুছে ফেলা হয়েছে', 'Deleted'));
  if (ok && p.images?.length) sb.storage.from('book-images').remove(p.images);
  after(ok);
};
ACT.cost = async id => {
  const { data } = await sb.from('ch_product_costs').select('cost').eq('product_id', id).maybeSingle();
  const v = await askText(L('কেনা দাম (৳)', 'Cost price (৳)'), data?.cost ?? '', 'number');
  if (v !== null) after(await run(sb.from('ch_product_costs').upsert({ product_id: id, seller_id: me.id, cost: v }), L('সেভ হয়েছে', 'Saved')));
};

/* ---------- Profile ---------- */
PAGES.profile = async (_a, _p, no) => {
  if (!me) return signIn();
  if (!prof) await loadProfile();
  const orders = await ordersOf(`buyer_id.eq.${me.id},seller_id.eq.${me.id}`);
  if (no !== drawNo) return;
  const nm = prof?.full_name || L('ইউজার', 'User'), m = (icon, text, href, extra = '') => `<a class="mn" href="${href}" ${extra}><span>${ic(icon)}</span>${text}<em>›</em></a>`;
  view(`<div class="pf panel"><div class="av">${esc(nm.trim().charAt(0).toUpperCase())}</div><h1>${esc(nm)}</h1><small>${esc(me.email)}</small><div class="chips">${[prof?.department, prof?.session && L('সেশন ', 'Session ') + prof.session, prof?.role === 'admin' && 'Admin'].filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('')}</div></div>
   ${prof?.is_blocked ? `<p class="bm-note bad-t">${L('আপনার অ্যাকাউন্ট ব্লক করা আছে।', 'Your account is blocked.')}</p>` : ''}
   <div class="stats">${stat(L('আমার পণ্য', 'My products'), num(DB.products.filter(p => p.seller_id === me.id && !p.archived_at).length))}${stat(L('আমার কেনা', 'My purchases'), num(orders.filter(o => o.buyer_id === me.id && o.status === 'completed').length))}${stat(L('নতুন অর্ডার', 'New orders'), num(orders.filter(o => o.seller_id === me.id && o.status === 'new').length))}</div>
   ${m('store', L('আমার দোকান', 'My shop'), '#/shop')}${m('list', L('আমার অর্ডার', 'My orders'), '#/orders')}${m('heart', L('পছন্দের তালিকা', 'Wishlist'), '#/wishlist')}${m('cal', L('ক্যালেন্ডার', 'Calendar'), '#', 'data-act="cal"')}${m('file', 'CV Generator', '#', 'data-act="cv"')}${prof?.role === 'admin' ? m('gear', L('অ্যাডমিন ড্যাশবোর্ড', 'Admin dashboard'), 'admin.html') : ''}${m('back', L('হাবে ফিরুন', 'Back to Hub'), '../')}
   <form id="pff" class="panel"><h2>${L('প্রোফাইল এডিট', 'Edit profile')}</h2><label>${L('নাম', 'Name')}</label><input id="n" value="${esc(prof?.full_name)}" required><label>${L('বিভাগ', 'Department')}</label><select id="d">${opt(DEPTS, prof?.department)}</select>
   <div class="row"><div><label>${L('সেশন', 'Session')}</label><input id="s" value="${esc(prof?.session)}"></div><div><label>${L('মোবাইল', 'Mobile')}</label><input id="m" type="tel" value="${esc(prof?.mobile)}" required></div></div><button class="btn">${L('সেভ করুন', 'Save')}</button></form>
   <button class="btn gh" data-act="logout">${L('লগআউট', 'Log out')}</button>`);
  $('pff').onsubmit = async e => { e.preventDefault(); if (await run(sb.from('profiles').update({ full_name: $('n').value, department: $('d').value, session: $('s').value, mobile: $('m').value }).eq('id', me.id), L('সেভ হয়েছে', 'Saved'))) { await loadProfile(); draw(); } };
};
ACT.logout = async () => { await sb.auth.signOut(); toast(L('লগআউট হয়েছে', 'Logged out')); location.hash = '#/'; };

boot();
