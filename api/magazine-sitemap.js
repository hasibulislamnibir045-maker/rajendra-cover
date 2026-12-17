// /magazine/sitemap.xml — published stories and writers (public data only).
const { rest, esc, origin } = require('./_mg');

module.exports = async (req, res) => {
  const base = origin(req);
  try {
    const [ws, as] = await Promise.all([
      rest('magazine_writings?status=eq.published&select=slug,published_at&order=published_at.desc&limit=5000'),
      rest('magazine_authors?writings_count=gt.0&is_blocked=eq.false&select=slug&limit=2000')
    ]);
    const u = (loc, last) => `<url><loc>${esc(base + loc)}</loc>${last ? `<lastmod>${new Date(last).toISOString().slice(0, 10)}</lastmod>` : ''}</url>`;
    const xml = '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      ['/magazine/', '/magazine/explore', '/magazine/leaderboard', '/magazine/awards', '/magazine/hall-of-fame', '/magazine/writers'].map((p) => u(p)).join('') +
      ws.map((w) => u('/magazine/story/' + encodeURIComponent(w.slug), w.published_at)).join('') +
      as.map((a) => u('/magazine/writer/' + encodeURIComponent(a.slug))).join('') + '</urlset>';
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    res.status(200).send(xml);
  } catch (e) { res.status(502).send('sitemap unavailable'); }
};
