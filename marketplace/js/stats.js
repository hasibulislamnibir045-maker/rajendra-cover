/* Campus Hut · Analytics hisab (DOM chara; Node e test kora jay)
   Niyom: shudhu 'completed' order bikroy. Cancelled bad. Ek order ekbar-i gona hoy. */
(function (root) {
  const num = v => Number(v) || 0;
  const qty = i => i.qty == null ? 1 : num(i.qty);
  const unique = orders => [...new Map((orders || []).map(o => [o.id, o])).values()];
  const completed = orders => unique(orders).filter(o => o.status === 'completed');
  const value = o => (o.order_items || []).reduce((t, i) => t + num(i.price) * qty(i), 0);
  const total = orders => completed(orders).reduce((t, o) => t + value(o), 0);
  const saleDate = o => new Date(o.completed_at || o.created_at);

  /* range: today | 7d | 30d | 12m. Bucket-gulo purono theke notun. */
  function buckets(range, now) {
    now = now || new Date();
    const y = now.getFullYear(), m = now.getMonth(), d = now.getDate(), out = [];
    if (range === 'today') for (let h = 0; h < 24; h += 3) out.push({ from: new Date(y, m, d, h), to: new Date(y, m, d, h + 3) });
    else if (range === '12m') for (let k = 11; k >= 0; k--) out.push({ from: new Date(y, m - k, 1), to: new Date(y, m - k + 1, 1) });
    else for (let k = (range === '30d' ? 29 : 6); k >= 0; k--) out.push({ from: new Date(y, m, d - k), to: new Date(y, m, d - k + 1) });
    return out;
  }
  function series(list, range, dateOf, valueOf, now) {
    const b = buckets(range, now).map(x => Object.assign(x, { value: 0, count: 0 }));
    for (const item of list) {
      const t = dateOf(item), s = b.find(x => t >= x.from && t < x.to);
      if (s) { s.value += valueOf(item); s.count++; }
    }
    return b;
  }
  const salesSeries = (orders, range, now) => series(completed(orders), range, saleDate, value, now);
  const orderSeries = (orders, range, now) => series(unique(orders), range, o => new Date(o.created_at), () => 1, now);

  function statusCounts(orders) {
    const c = { new: 0, accepted: 0, completed: 0, cancelled: 0 };
    for (const o of unique(orders)) {
      const s = o.status === 'processing' || o.status === 'ready' ? 'accepted' : o.status;
      if (s in c) c[s]++;
    }
    return c;
  }
  /* product id -> {qty, value}; shudhu completed */
  function productSales(orders) {
    const m = new Map();
    for (const o of completed(orders)) for (const i of o.order_items || []) {
      const key = i.product_id || i.title, r = m.get(key) || { id: i.product_id, title: i.title, qty: 0, value: 0 };
      r.qty += qty(i); r.value += num(i.price) * qty(i); m.set(key, r);
    }
    return m;
  }
  function group(rows, keyOf, valueOf) {
    const m = new Map();
    for (const r of rows) { const k = keyOf(r); m.set(k, (m.get(k) || 0) + valueOf(r)); }
    return [...m].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
  }
  function categorySales(orders, products, other) {
    const cat = new Map(products.map(p => [p.id, p.category]));
    return group([...productSales(orders).values()], r => cat.get(r.id) || other, r => r.value);
  }
  /* Lav: shudhu je item-er kena dam jana ache. saleCosts = bikrir somoyer dam, costs = ekhonkar dam */
  function profit(orders, costs, saleCosts) {
    const r = { profit: 0, known: 0, items: 0 };
    for (const o of completed(orders)) for (const i of o.order_items || []) {
      r.items++;
      let c = saleCosts.get(o.id + '|' + i.product_id);
      if (c == null) c = costs.get(i.product_id);
      if (c == null) continue;
      r.known++; r.profit += (num(i.price) - num(c)) * qty(i);
    }
    return r;
  }
  /* Order chara 'বিক্রি হয়েছে' mark kora ponno: alada dekhano hoy, bikroymulle jog hoy na */
  function outsideSales(orders, products) {
    const sold = productSales(orders);
    return products.filter(p => p.status === 'sold' && !sold.has(p.id));
  }
  function buyers(orders) {
    const m = new Map();
    for (const o of unique(orders)) {
      if (o.status === 'cancelled') continue;
      const r = m.get(o.buyer_id) || { id: o.buyer_id, name: o.buyer_name, mobile: '', address: '', orders: 0, bought: 0, value: 0, last: '' };
      r.orders++;
      if (o.status !== 'new') { r.mobile = o.buyer_mobile || r.mobile; r.address = o.address || r.address; }
      if (o.status === 'completed') { r.bought++; r.value += value(o); }
      if (String(o.created_at) > r.last) { r.last = String(o.created_at); r.name = o.buyer_name || r.name; }
      m.set(o.buyer_id, r);
    }
    return [...m.values()].sort((a, b) => b.value - a.value || b.orders - a.orders);
  }
  const api = { unique, completed, value, total, saleDate, buckets, series, salesSeries, orderSeries, statusCounts, productSales, group, categorySales, profit, outsideSales, buyers };
  if (typeof module !== 'undefined') module.exports = api; else root.Stats = api;
})(this);
