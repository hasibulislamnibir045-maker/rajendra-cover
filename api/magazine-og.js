// Link-preview / crawler HTML for /magazine/story/:slug (routed here only for known bot user-agents).
// Real visitors get the normal SPA from /magazine/index.html.
const { SB, rest, esc, origin } = require('./_mg');

module.exports = async (req, res) => {
  const slug = String((req.query && req.query.slug) || '');
  const base = origin(req);
  const canonical = `${base}/magazine/story/${encodeURIComponent(slug)}`;
  try {
    if (!slug || slug.length > 200) throw new Error('bad slug');
    const rows = await rest(`magazine_writings?slug=eq.${encodeURIComponent(slug)}&status=eq.published&select=title,excerpt,cover_path,published_at,language,content_text,author:magazine_authors(display_name)&limit=1`);
    const w = rows[0];
    if (!w) throw new Error('not found');
    const desc = (w.excerpt || (w.content_text || '').slice(0, 200) || w.title).replace(/\s+/g, ' ').trim();
    const img = w.cover_path ? (/^https?:/.test(w.cover_path) ? w.cover_path : `${SB}/storage/v1/object/public/magazine-covers/${w.cover_path.split('/').map(encodeURIComponent).join('/')}`) : `${base}/logo.png`;
    const author = w.author && w.author.display_name || 'Rajendra Magazine';
    const ld = JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article', headline: w.title, author: { '@type': 'Person', name: author }, datePublished: w.published_at, image: img, description: desc, publisher: { '@type': 'Organization', name: 'Rajendra Magazine' }, mainEntityOfPage: canonical }).replace(/</g, '\\u003c');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400');
    res.status(200).send(`<!doctype html><html lang="${w.language === 'en' ? 'en' : 'bn'}"><head><meta charset="utf-8"><title>${esc(w.title)} · Rajendra Magazine</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="article"><meta property="og:site_name" content="Rajendra Magazine"><meta property="og:title" content="${esc(w.title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(canonical)}"><meta property="og:image" content="${esc(img)}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(w.title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(img)}">
<script type="application/ld+json">${ld}</script></head><body><article><h1>${esc(w.title)}</h1><p>by ${esc(author)}</p><p>${esc(desc)}</p><p><a href="${esc(canonical)}">Read on Rajendra Magazine</a></p></article></body></html>`);
  } catch (e) {
    // Unknown/unpublished story: serve the normal app shell so the SPA shows its own 404.
    res.setHeader('Cache-Control', 'public, s-maxage=60');
    res.redirect(302, `${base}/magazine/`);
  }
};
