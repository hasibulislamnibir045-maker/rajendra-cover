/* Campus Hut · Admin Business Dashboard */
let A = { users: [], products: [], orders: [], reports: [], reviews: [] }, CATS = [], tab = 'overview', filter = {}, limit = 50, drawNo = 0;
const P = {};
const TABS = () => [['overview', '📊 ' + L('অ্যানালিটিক্স', 'Analytics')], ['approvals', '📋 ' + L('অনুমোদন', 'Approvals')], ['products', '🛍️ ' + L('পণ্য', 'Products')], ['orders', '🧾 ' + L('অর্ডার', 'Orders')], ['users', '👥 ' + L('ইউজার', 'Users')], ['sellers', '🏪 ' + L('বিক্রেতা', 'Sellers')], ['reports', '⚑ ' + L('রিপোর্ট', 'Reports')], ['categories', '🏷️ ' + L('ক্যাটাগরি', 'Categories')], ['banners', '🖼️ ' + L('ব্যানার', 'Banners')], ['settings', '⚙️ ' + L('সেটিং', 'Settings')]];
let featured = new Set();

async function load() {
  const c = await sb.from('categories').select('*').order('sort'); CATS = c.data || [];
  if (READY) {
    const [d, f] = await Promise.all([sb.rpc('ch_admin_data'), sb.from('ch_featured').select('product_id')]);
    if (d.error) throw d.error;
    A = d.data; featured = new Set((f.data || []).map(x => x.product_id));
  } else {
    const [users, products, orders, reports] = await Promise.all([fetchAll(() => sb.from('profiles').select('*').order('id')), fetchAll(() => sb.from('products').select('*').order('id')),
      fetchAll(() => sb.from('orders').select('*,order_items(*)').order('id')), fetchAll(() => sb.from('reports').select('*').order('product_id')).catch(() => [])]);
    A = { users, products, orders, reports, reviews: [] };
  }
  const newest = (a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''));
  Object.values(A).forEach(list => list.sort(newest));
}
async function refresh(ok) { if (ok === false) return; try { await load(); } catch (e) { toast(e.message); } show(); }
const act = async (query, msg) => refresh(await run(query, msg || L('হয়েছে', 'Done')));
const none = t => `<p class="bm-note">${t}</p>`;
const userName = id => A.users.find(u => u.id === id)?.full_name || '—';
const prod = id => A.products.find(p => String(p.id) === String(id));
const stat = (label, value, hint) => `<div class="stat"><small>${label}</small><b>${value}</b>${hint ? `<span>${hint}</span>` : ''}</div>`;
const box = (title, body, extra = '') => `<div class="panel"><div class="sec"><h2>${title}</h2>${extra}</div>${body}</div>`;
const btn = (a, id, text, cls = '', data = '') => `<button type="button" data-act="${a}" data-id="${esc(id)}" class="${cls}" ${data}>${text}</button>`;
const more = list => list.length > limit ? `<button class="btn gh" data-act="more">${L('আরও দেখুন', 'Load more')} (${num(list.length - limit)})</button>` : '';
const searchBar = (options = []) => `<div class="bar"><input id="fq" type="search" placeholder="${L('খুঁজুন…', 'Search…')}" value="${esc(filter.q || '')}">${options.length ? `<select id="fs">${options.map(([k, t]) => `<option value="${k}" ${filter.s === k ? 'selected' : ''}>${t}</option>`).join('')}</select>` : ''}</div>`;
const match = (...parts) => !filter.q || parts.join(' ').toLowerCase().includes(filter.q.toLowerCase());
const RANGES = () => [['7d', L('৭ দিন', '7 days')], ['30d', L('৩০ দিন', '30 days')], ['12m', L('১২ মাস', '12 months')]];
const bucketLabel = (b, r) => b.from.toLocaleDateString(lang === 'en' ? 'en-GB' : 'bn-BD', r === '12m' ? { month: 'short' } : { day: 'numeric', month: 'short' });
const labelled = (s, r, key) => s.map(b => ({ label: bucketLabel(b, r), value: b[key] }));
const marketSellers = () => [...new Set(A.products.filter(p => !p.archived_at && p.kind !== 'shop' && p.kind !== 'rokomari' && p.seller_id).map(p => p.seller_id))];
const liveProduct = p => p.approval === 'approved' && !p.is_hidden && !p.archived_at && p.status === 'available';

/* ---------- Analytics ---------- */
P.overview = () => {
  const r = filter.r || '30d', products = A.products.filter(p => !p.archived_at), done = Stats.completed(A.orders), other = L('অন্যান্য', 'Other');
  const cat = new Map(A.products.map(p => [p.id, p.category]));
  const popular = Stats.group([...Stats.productSales(A.orders).values()], x => cat.get(x.id) || other, x => x.qty).slice(0, 6);
  const active = Stats.group(done, o => o.seller_id, () => 1).slice(0, 6).map(x => ({ label: userName(x.label), value: x.value, href: './#/seller/' + x.label }));
  const joined = A.users.filter(u => u.created_at);
  const users = Stats.series(joined, '12m', u => new Date(u.created_at), () => 1), base = joined.filter(u => new Date(u.created_at) < users[0].from).length;
  let soFar = base; const growth = users.map(b => { const prev = soFar; soFar += b.count; return { label: bucketLabel(b, '12m'), full: bucketLabel(b, '12m') + (prev ? ` (+${num(Math.round(b.count / prev * 100))}%)` : ''), value: b.count }; });
  return `<div class="stats">${stat(L('মোট শিক্ষার্থী', 'Total users'), num(A.users.length))}${stat(L('মোট বিক্রেতা', 'Total sellers'), num(marketSellers().length))}${stat(L('মোট পণ্য', 'Total products'), num(products.length))}${stat(L('মোট অর্ডার', 'Total orders'), num(A.orders.length))}
   ${stat(L('মোট বিক্রয়মূল্য', 'Sales volume'), tk(Stats.total(A.orders)), L('শুধু সম্পন্ন অর্ডার', 'Completed orders only'))}${stat(L('অনুমোদনের অপেক্ষায়', 'Pending listings'), num(products.filter(p => p.approval === 'pending').length))}${stat(L('বিক্রি হওয়া পণ্য', 'Sold products'), num(products.filter(p => p.status === 'sold').length))}${stat(L('সক্রিয় দোকান', 'Active shops'), num(new Set(products.filter(liveProduct).map(p => p.seller_id)).size), L('অন্তত একটি পণ্য চালু', 'At least one live product'))}</div>
   <div class="bm-tabs">${RANGES().map(([k, t]) => btn('range', k, t, k === r ? 'on' : '')).join('')}</div>
   <div class="two">${box(L('অর্ডার', 'Orders'), Charts.bar(labelled(Stats.orderSeries(A.orders, r), r, 'count')))}${box(L('বিক্রির প্রবণতা (৳)', 'Sales trend (৳)'), Charts.line(labelled(Stats.salesSeries(A.orders, r), r, 'value'), tk))}
   ${box(L('ক্যাটাগরিভিত্তিক পণ্য', 'Products by category'), Charts.donut(Stats.group(products, p => p.category || other, () => 1)))}${box(L('নতুন ব্যবহারকারী (মাসিক)', 'New users per month'), joined.length ? Charts.bar(growth) : none(L('ডেটাবেস আপডেটের পর দেখা যাবে।', 'Available after the database update.')))}
   ${box(L('জনপ্রিয় ক্যাটাগরি (বিক্রি সংখ্যা)', 'Top categories (units sold)'), Charts.rank(popular))}${box(L('সক্রিয় বিক্রেতা (সম্পন্ন অর্ডার)', 'Most active sellers (completed orders)'), Charts.rank(active))}</div>`;
};

/* ---------- Products ---------- */
const row = (p, extra = '', actions = '') => `<div class="mine">${p.images?.[0] ? `<img src="${esc(imgUrl(p.images[0]))}" alt="">` : '<div class="ph"></div>'}<div><a href="./#/p/${esc(p.id)}"><b>${esc(p.title)}</b></a><div>${tk(p.price)}</div><small>${esc(p.category || '')} · ${esc(p.seller_name || '')} · ${day(p.created_at)}</small>${extra}<div class="acts">${actions}</div></div></div>`;
P.approvals = () => A.products.filter(p => p.approval === 'pending' && !p.archived_at).reverse().map(p => row(p, `<p>${esc((p.description || '').slice(0, 200))}</p>`, btn('approve', p.id, '✅ ' + L('অনুমোদন', 'Approve')) + btn('reject', p.id, '❌ ' + L('বাতিল', 'Reject'), 'dl'))).join('') || none(L('কোনো পোস্ট অপেক্ষায় নেই।', 'Nothing waiting for approval.'));
P.products = () => {
  const s = filter.s || '', list = A.products.filter(p => p.approval === 'approved' && match(p.title, p.category, p.seller_name) && (!s || (s === 'archived' ? p.archived_at : s === 'hidden' ? p.is_hidden : s === 'sold' ? p.status === 'sold' : s === 'featured' ? featured.has(p.id) : liveProduct(p))));
  return `<button class="btn" data-act="newProduct">＋ ${L('নতুন পণ্য (শপ / রকমারি)', 'New shop / Rokomari product')}</button>` + searchBar([['', L('সব', 'All')], ['live', L('চালু', 'Live')], ['featured', L('বাছাই করা', 'Featured')], ['sold', L('বিক্রি', 'Sold')], ['hidden', L('লুকানো', 'Hidden')], ['archived', L('আর্কাইভ', 'Archived')]]) +
    `<div id="list">${list.slice(0, limit).map(p => row(p, `<div>${pill(p.is_hidden || p.archived_at ? 'cancelled' : p.status === 'sold' ? 'completed' : 'accepted', p.archived_at ? L('আর্কাইভ', 'Archived') : p.is_hidden ? L('লুকানো', 'Hidden') : p.status === 'sold' ? L('বিক্রি', 'Sold') : L('চালু', 'Live'))} <small>${esc(p.kind || '')} · ${L('স্টক', 'Stock')}: ${p.stock ?? '∞'}</small></div>`,
      (READY ? btn('feature', p.id, featured.has(p.id) ? '★ ' + L('বাছাই থেকে সরান', 'Unfeature') : '☆ ' + L('বাছাই করুন', 'Feature')) : '') + btn('hide', p.id, p.is_hidden ? '👁 ' + L('দেখান', 'Unhide') : '🙈 ' + L('লুকান', 'Hide')) + btn('del', p.id, '🗑 ' + L('মুছুন', 'Delete'), 'dl'))).join('') || none(L('কিছু পাওয়া যায়নি।', 'Nothing found.'))}${more(list)}</div>`;
};
ACT.approve = id => act(sb.from('products').update({ approval: 'approved', reject_reason: null }).eq('id', id), L('অনুমোদিত', 'Approved'));
ACT.reject = async id => { const r = await askText(L('বাতিলের কারণ (ছাত্র দেখবে)', 'Reason (the student will see it)')); if (r) act(sb.from('products').update({ approval: 'rejected', reject_reason: r }).eq('id', id)); };
ACT.hide = id => act(sb.rpc('admin_hide_product', { p_id: id, p_hide: !prod(id).is_hidden, p_reason: prod(id).is_hidden ? null : 'Admin' }));
ACT.feature = id => act(featured.has(id) ? sb.from('ch_featured').delete().eq('product_id', id) : sb.from('ch_featured').insert({ product_id: id }));
ACT.del = async id => { if (await ask(L('স্থায়ীভাবে মুছবেন? এটি ফেরানো যাবে না।', 'Delete permanently? This cannot be undone.'), null, true)) act(sb.rpc('delete_product', { p_id: id }), L('মুছে গেছে', 'Deleted')); };
ACT.newProduct = () => {
  const f = (i, text, attr) => `<div><label>${text}</label><input id="${i}" ${attr}></div>`;
  openM(`<h2>${L('নতুন পণ্য', 'New product')}</h2><form id="pff"><label>${L('ধরন', 'Type')}</label><select id="k"><option value="shop">${L('শপ পণ্য', 'Shop product')}</option><option value="rokomari">রকমারি (affiliate)</option></select>
   ${f('t', L('পণ্যের নাম', 'Name'), 'required')}<label>${L('ক্যাটাগরি', 'Category')}</label><select id="c">${opt(CATS.map(c => c.name))}</select>
   <div class="row">${f('p', L('দাম (৳)', 'Price (৳)'), 'type="number" min="0" required')}${f('o', L('আগের দাম (৳)', 'Old price (৳)'), 'type="number" min="0"')}</div>
   <div class="row">${f('s', L('স্টক (খালি = সীমাহীন)', 'Stock (blank = unlimited)'), 'type="number" min="0"')}${f('d', L('ডেলিভারি চার্জ (৳)', 'Delivery charge (৳)'), 'type="number" min="0" value="0"')}</div>
   <label><input id="f" type="checkbox"> ${L('ফ্রি ডেলিভারি', 'Free delivery')}</label>${f('a', L('রকমারি লিংক (শুধু রকমারির জন্য)', 'Rokomari link'), 'type="url" placeholder="https://"')}
   <label>${L('ছবি (সর্বোচ্চ ৪টি)', 'Photos (up to 4)')}</label><input id="im" type="file" accept="image/*" multiple><label>${L('বিবরণ', 'Description')}</label><textarea id="ds"></textarea><button class="btn" id="pb">${L('যোগ করুন', 'Add')}</button></form>`);
  $('pff').onsubmit = async e => {
    e.preventDefault(); $('pb').disabled = true;
    try {
      const images = [];
      for (const file of [...$('im').files].slice(0, 4)) { const path = `${me.id}/${Date.now()}-${images.length}.jpg`, { error } = await sb.storage.from('book-images').upload(path, await shrink(file), { contentType: 'image/jpeg' }); if (error) throw error; images.push(path); }
      const free = $('f').checked;
      const { error } = await sb.from('products').insert({ seller_id: me.id, seller_name: 'Campus Hut', kind: $('k').value, title: $('t').value, category: $('c').value, price: $('p').value, original_price: $('o').value || null, stock: $('s').value === '' ? null : +$('s').value, free_delivery: free, delivery_charge: free ? 0 : +$('d').value || 0, affiliate_url: $('a').value || null, description: $('ds').value, condition: 'new', approval: 'approved', images });
      if (error) throw error;
      closeM(); toast(L('পণ্য যোগ হয়েছে', 'Product added')); refresh();
    } catch (er) { toast(er.message); $('pb').disabled = false; }
  };
};

/* ---------- Orders ---------- */
P.orders = () => {
  const list = A.orders.filter(o => (!filter.s || o.status === filter.s) && match(o.buyer_name, o.buyer_mobile, userName(o.seller_id), ...(o.order_items || []).map(i => i.title)));
  return searchBar([['', L('সব অবস্থা', 'All statuses')], ...['new', 'accepted', 'completed', 'cancelled'].map(s => [s, stLabel(s)])]) + `<div id="list">${list.slice(0, limit).map(o => `<div class="od"><div class="od-h"><b>${(o.order_items || []).map(i => esc(i.title)).join(', ')}</b>${pill(o.status, stLabel(o.status))}</div><div class="od-m"><b>${tk(Stats.value(o))}</b> · ${day(o.created_at)} · ${L('বিক্রেতা: ', 'Seller: ')}${esc(userName(o.seller_id))}</div><small>${esc(o.buyer_name)} · ${esc(o.buyer_mobile)} · ${esc(o.address || '')}</small>
   <div class="acts">${o.status === 'new' ? btn('os', o.id, '✅ ' + L('নিশ্চিত', 'Confirm'), '', 'data-s="accepted"') + btn('os', o.id, '❌ ' + L('বাতিল', 'Cancel'), 'dl', 'data-s="cancelled"') : o.status === 'accepted' ? btn('os', o.id, '📦 ' + L('সম্পন্ন', 'Complete'), '', 'data-s="completed"') : ''}</div></div>`).join('') || none(L('কোনো অর্ডার নেই।', 'No orders.'))}${more(list)}</div>`;
};
ACT.os = async (id, el) => { if (await ask(L('অর্ডারের অবস্থা বদলাবেন: ', 'Change order status to: ') + stLabel(el.dataset.s) + '?')) act(sb.rpc('set_order_status', { p_id: id, p_status: el.dataset.s })); };

/* ---------- Users + Sellers ---------- */
const blockBtn = u => !READY || u.role === 'admin' ? '' : btn('block', u.id, u.is_blocked ? L('ব্লক তুলুন', 'Unblock') : L('ব্লক করুন', 'Block'), u.is_blocked ? '' : 'dl');
P.users = () => {
  const list = A.users.filter(u => match(u.full_name, u.department, u.mobile, u.email) && (!filter.s || (filter.s === 'blocked' ? u.is_blocked : u.role === 'admin')));
  return searchBar([['', L('সবাই', 'Everyone')], ['blocked', L('ব্লক করা', 'Blocked')], ['admin', 'Admin']]) + `<div id="list">${list.slice(0, limit).map(u => `<div class="od"><div class="od-h"><b>${esc(u.full_name || '—')}</b>${u.is_blocked ? pill('cancelled', L('ব্লক', 'Blocked')) : u.role === 'admin' ? pill('completed', 'Admin') : ''}</div><small>${[u.department, u.session, u.mobile, u.email, u.created_at && day(u.created_at)].filter(Boolean).map(esc).join(' · ')}</small><div class="acts">${blockBtn(u)}</div></div>`).join('') || none(L('কাউকে পাওয়া যায়নি।', 'No users found.'))}${more(list)}</div>`;
};
P.sellers = () => {
  const done = Stats.completed(A.orders);
  const list = marketSellers().map(id => { const u = A.users.find(x => x.id === id) || { id }, mine = A.products.filter(p => p.seller_id === id && !p.archived_at), sales = done.filter(o => o.seller_id === id), rv = A.reviews.filter(r => r.seller_id === id);
    return { u, total: mine.length, live: mine.filter(liveProduct).length, sales: sales.length, value: Stats.total(sales), avg: rv.length ? rv.reduce((t, r) => t + r.rating, 0) / rv.length : null }; })
    .filter(s => match(s.u.full_name, s.u.department, s.u.mobile)).sort((a, b) => b.sales - a.sales || b.total - a.total);
  return searchBar() + `<div id="list">${list.slice(0, limit).map(s => `<div class="od"><div class="od-h"><b>${esc(s.u.full_name || '—')}</b><b>${tk(s.value)}</b></div><div class="od-m">${num(s.total)}${L('টি পণ্য', ' products')} · ${num(s.live)}${L('টি চালু', ' live')} · ${num(s.sales)}${L('টি বিক্রি', ' sales')}${s.avg ? ' · ★ ' + num(s.avg) : ''}</div><small>${esc(s.u.department || '')} ${esc(s.u.mobile || '')}</small><div class="acts"><a href="./#/seller/${esc(s.u.id)}">${L('দোকান দেখুন', 'View shop')}</a>${s.u.full_name !== undefined ? blockBtn(s.u) : ''}</div></div>`).join('') || none(L('কোনো বিক্রেতা নেই।', 'No sellers.'))}${more(list)}</div>`;
};
ACT.block = async id => {
  const u = A.users.find(x => x.id === id);
  if (await ask((u.is_blocked ? L('ব্লক তুলবেন: ', 'Unblock ') : L('ব্লক করবেন: ', 'Block ')) + (u.full_name || '') + '?', null, !u.is_blocked)) act(sb.rpc('ch_admin_set_blocked', { p_user: id, p_blocked: !u.is_blocked }));
};

/* ---------- Reports + Reviews ---------- */
P.reports = () => {
  const open = A.reports.filter(r => !r.resolved_at), closed = A.reports.length - open.length;
  return box(L('খোলা অভিযোগ', 'Open complaints') + ` (${num(open.length)})`, open.map(r => { const p = prod(r.product_id); return `<div class="od"><b>${p ? `<a href="./#/p/${esc(p.id)}">${esc(p.title)}</a>` : L('পণ্যটি আর নেই', 'Product removed')}</b><p>${esc(r.reason)}</p><small>${L('রিপোর্ট করেছেন: ', 'By: ')}${esc(userName(r.reporter_id))} ${day(r.created_at)}</small><div class="acts">${p && !p.is_hidden ? btn('hide', p.id, '🙈 ' + L('পণ্য লুকান', 'Hide product'), 'dl') : ''}${READY ? btn('resolve', r.id, '✔ ' + L('সমাধান হয়েছে', 'Resolve')) : ''}</div></div>`; }).join('') || none(L('কোনো খোলা অভিযোগ নেই।', 'No open complaints.'))) +
    (closed ? `<p class="hint">${num(closed)}${L('টি অভিযোগ সমাধান হয়েছে।', ' resolved.')}</p>` : '') +
    (READY ? box(L('সাম্প্রতিক রিভিউ', 'Recent reviews'), A.reviews.slice(0, 30).map(r => `<div class="od"><b>${esc(r.buyer_name || '')}</b> <span class="stars">${'★'.repeat(r.rating)}</span><p>${esc(r.comment || '')}</p><small>${esc(prod(r.product_id)?.title || '')}</small><div class="acts">${btn('delReview', r.id, '🗑 ' + L('মুছুন', 'Delete'), 'dl')}</div></div>`).join('') || none(L('এখনো রিভিউ নেই।', 'No reviews yet.'))) : '');
};
ACT.resolve = id => act(sb.rpc('ch_admin_resolve_report', { p_id: String(id) }));
ACT.delReview = async id => { if (await ask(L('রিভিউটি মুছবেন?', 'Delete this review?'), null, true)) act(sb.rpc('ch_admin_delete_review', { p_id: id })); };

/* ---------- Categories ---------- */
P.categories = () => `<form id="cform" class="panel"><div class="row"><div><label>${L('নতুন ক্যাটাগরি', 'New category')}</label><input id="cn" required></div><div><label>${L('আইকন (ইমোজি)', 'Icon (emoji)')}</label><input id="ci" placeholder="📦" maxlength="4"></div></div><button class="btn">${L('যোগ করুন', 'Add')}</button></form>` +
  CATS.map((c, i) => `<div class="od"><div class="od-h"><b>${esc(c.icon)} ${esc(c.name)}</b>${pill(c.active ? 'accepted' : 'cancelled', c.active ? L('চালু', 'On') : L('বন্ধ', 'Off'))}</div><small>${num(A.products.filter(p => p.category === c.name).length)}${L('টি পণ্য', ' products')}</small><div class="acts">${i ? btn('up', c.id, '↑') : ''}${btn('rename', c.id, '✏️ ' + L('নাম', 'Rename'))}${btn('icon', c.id, L('আইকন', 'Icon'))}${btn('toggleCat', c.id, c.active ? L('বন্ধ করুন', 'Turn off') : L('চালু করুন', 'Turn on'))}</div></div>`).join('');
const catById = id => CATS.find(c => String(c.id) === String(id));
ACT.toggleCat = id => act(sb.from('categories').update({ active: !catById(id).active }).eq('id', id));
ACT.rename = async id => {
  const c = catById(id), name = await askText(L('ক্যাটাগরির নতুন নাম', 'New category name'), c.name);
  if (!name || name === c.name) return;
  if (!await run(sb.from('categories').update({ name }).eq('id', id))) return;
  act(sb.from('products').update({ category: name }).eq('category', c.name));
};
ACT.icon = async id => { const icon = await askText(L('আইকন (ইমোজি)', 'Icon (emoji)'), catById(id).icon); if (icon) act(sb.from('categories').update({ icon }).eq('id', id)); };
ACT.up = async id => {
  const order = CATS.slice(), i = order.findIndex(c => String(c.id) === String(id));
  [order[i - 1], order[i]] = [order[i], order[i - 1]];
  for (let k = 0; k < order.length; k++) if (order[k].sort !== k + 1 && !await run(sb.from('categories').update({ sort: k + 1 }).eq('id', order[k].id))) break;
  refresh();
};

/* ---------- Banners ---------- */
let BANNERS = [];
P.banners = async () => {
  const { data } = await sb.from('banners').select('*').order('position').order('sort'); BANNERS = data || [];
  const where = { top: L('উপরে', 'Top'), mid: L('মাঝে', 'Middle'), bottom: L('নিচে', 'Bottom') };
  return `<form id="bform" class="panel"><label>${L('ব্যানার ছবি (১২০০×৫২৫ ভালো)', 'Banner image (1200×525)')}</label><input id="bf" type="file" accept="image/*" required><label>${L('কোথায় দেখাবে', 'Position')}</label><select id="bp"><option value="top">${where.top}</option><option value="mid">${where.mid}</option><option value="bottom">${where.bottom}</option></select><label>${L('লিংক (ঐচ্ছিক, https://...)', 'Link (optional)')}</label><input id="bl" type="url"><label>${L('ক্রম', 'Order')}</label><input id="bs" type="number" value="1" min="1"><button class="btn">${L('যোগ করুন', 'Add')}</button></form>` +
    BANNERS.map(b => `<div class="od">${pill(b.active ? 'accepted' : 'cancelled', where[b.position] || b.position)}<img class="pv2" src="${esc(imgUrl(b.image, 'banners'))}" alt=""><div class="acts">${btn('toggleBanner', b.id, b.active ? L('বন্ধ', 'Turn off') : L('চালু', 'Turn on'))}${btn('delBanner', b.id, '🗑 ' + L('মুছুন', 'Delete'), 'dl')}</div></div>`).join('');
};
const bannerById = id => BANNERS.find(b => String(b.id) === String(id));
ACT.toggleBanner = id => act(sb.from('banners').update({ active: !bannerById(id).active }).eq('id', id));
ACT.delBanner = async id => { const b = bannerById(id); if (!await ask(L('মুছবেন?', 'Delete?'), null, true)) return; await sb.storage.from('banners').remove([b.image]); act(sb.from('banners').delete().eq('id', id), L('মুছে গেছে', 'Deleted')); };

/* ---------- Settings ---------- */
const SETTINGS = () => [['pub_notice', L('হোমপেজের ঘোষণা (খালি রাখলে দেখাবে না)', 'Home page announcement')], ['pub_whatsapp', L('অ্যাডমিনের WhatsApp নম্বর', 'Admin WhatsApp number')], ['pub_approval_text', L('অনুমোদনের সময় (লেখা)', 'Approval time text')], ['pub_bkash', 'bKash'], ['pub_nagad', 'Nagad'], ['pub_rocket', 'Rocket']];
P.settings = async () => {
  const [{ data }, { data: words }] = await Promise.all([sb.from('app_settings').select('*').like('key', 'pub_%'), sb.from('restricted_words').select('word').order('word')]), m = Object.fromEntries((data || []).map(r => [r.key, r.value]));
  return `<form id="sform" class="panel">${SETTINGS().map(([k, t]) => `<label>${t}</label><input data-k="${k}" value="${esc(m[k] || '')}">`).join('')}<button class="btn">${L('সেভ করুন', 'Save')}</button></form>
   <form id="wform" class="panel"><label>${L('নিষিদ্ধ শব্দ (পোস্টে থাকলে আটকাবে)', 'Blocked word')}</label><input id="rw" required><button class="btn">${L('যোগ করুন', 'Add')}</button></form><div class="acts">${(words || []).map(x => btn('delWord', x.word, esc(x.word) + ' ✕')).join('')}</div>`;
};
ACT.delWord = w => act(sb.from('restricted_words').delete().eq('word', w));
const FORMS = {
  cform: () => act(sb.from('categories').insert({ name: $('cn').value.trim(), icon: $('ci').value || '📦', sort: CATS.length + 1 }), L('যোগ হয়েছে', 'Added')),
  bform: async () => { const path = Date.now() + '.jpg'; try { const { error } = await sb.storage.from('banners').upload(path, await shrink($('bf').files[0], 1600, .8), { contentType: 'image/jpeg' }); if (error) throw error; } catch (e) { return toast(e.message); } act(sb.from('banners').insert({ image: path, link: $('bl').value || null, position: $('bp').value, sort: +$('bs').value || 1 }), L('ব্যানার যোগ হয়েছে', 'Banner added')); },
  sform: () => act(sb.from('app_settings').upsert([...document.querySelectorAll('[data-k]')].map(i => ({ key: i.dataset.k, value: i.value }))), L('সেভ হয়েছে', 'Saved')),
  wform: () => act(sb.from('restricted_words').insert({ word: $('rw').value.trim() }), L('যোগ হয়েছে', 'Added'))
};
document.addEventListener('submit', e => { if (FORMS[e.target.id]) { e.preventDefault(); FORMS[e.target.id](); } });

/* ---------- Shell ---------- */
ACT.tab = id => { location.hash = id; };
ACT.range = id => { filter.r = id; show(); };
ACT.more = () => { limit += 50; show(); };
ACT.lang = () => { lang = lang === 'bn' ? 'en' : 'bn'; store.set('ch_lang', lang); document.documentElement.lang = lang; shell(); };
ACT.logout = async () => { await sb.auth.signOut(); location.reload(); };
async function show() {
  const no = ++drawNo; if (!$('pane')) return;
  document.querySelectorAll('.a-nav button').forEach(b => b.classList.toggle('on', b.dataset.id === tab));
  const pending = A.products.filter(p => p.approval === 'pending' && !p.archived_at).length, c = document.querySelector('.a-nav [data-id="approvals"]');
  if (c && pending) c.dataset.badge = num(pending); else if (c) delete c.dataset.badge;
  try {
    const html = await P[tab](); if (no !== drawNo) return;
    $('pane').innerHTML = html;
  } catch (e) { console.error(e); $('pane').innerHTML = none(esc(e.message)); return; }
  const q = $('fq'), s = $('fs');
  const again = () => { const holder = document.createElement('div'); holder.innerHTML = P[tab](); $('list').innerHTML = holder.querySelector('#list').innerHTML; };
  if (q) q.oninput = () => { filter.q = q.value; limit = 50; again(); };
  if (s) s.onchange = () => { filter.s = s.value; limit = 50; again(); };
}
function shell() {
  $('app').innerHTML = (READY ? '' : `<p class="bm-note warn">⚠️ ${L('ডেটাবেস আপডেট বাকি: Supabase SQL Editor-এ supabase/migrations/0003_campus_hut_marketplace.sql চালান। তার আগে ব্লক, বাছাই, রিভিউ ও কিছু গ্রাফ বন্ধ থাকবে।', 'Database update pending: run supabase/migrations/0003_campus_hut_marketplace.sql in the Supabase SQL Editor. Some features stay off until then.')}</p>`) +
    `<div class="a-wrap"><nav class="a-nav">${TABS().map(([k, t]) => btn('tab', k, t)).join('')}${btn('lang', '', 'বাংলা / English')}${btn('logout', '', L('লগআউট', 'Log out'))}</nav><div id="pane"></div></div>`;
  show();
}
function loginForm() {
  $('app').innerHTML = `<form id="lf" class="panel login"><h2>${L('অ্যাডমিন লগইন', 'Admin login')}</h2><label>${L('ইমেইল', 'Email')}</label><input id="e" type="email" required><label>${L('পাসওয়ার্ড', 'Password')}</label><input id="pw" type="password" required><button class="btn">${L('লগইন', 'Log in')}</button></form>`;
  $('lf').onsubmit = async e => { e.preventDefault(); if (await run(sb.auth.signInWithPassword({ email: $('e').value, password: $('pw').value }))) init(); };
}
async function init() {
  if (!configured()) return $('app').innerHTML = none('Supabase লোড হয়নি। js/config.js ও ইন্টারনেট দেখুন।');
  try {
    await connect();
    if (!me) return loginForm();
    if (prof?.role !== 'admin') return $('app').innerHTML = none(L('এই অ্যাকাউন্ট অ্যাডমিন নয়। অ্যাডমিন ইমেইল দিয়ে লগইন করুন।', 'This account is not an admin.')) + `<button class="btn gh" data-act="logout">${L('লগআউট', 'Log out')}</button>`;
    $('app').innerHTML = none(L('লোড হচ্ছে…', 'Loading…'));
    await load();
  } catch (e) { console.error(e); return $('app').innerHTML = none(esc(e.message)); }
  const fromHash = () => { const h = location.hash.slice(1); tab = P[h] ? h : 'overview'; filter = {}; limit = 50; };
  addEventListener('hashchange', () => { fromHash(); closeM(); show(); scrollTo(0, 0); });
  fromHash(); shell();
}
init();
