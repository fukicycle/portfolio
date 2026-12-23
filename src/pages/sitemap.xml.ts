import type { APIRoute } from 'astro';

/** Search Console に登録済みのアドレス（/portfolio/sitemap.xml）を変えないため、自分で書き出す */
export const GET: APIRoute = ({ site }) => {
  const root = new URL('/portfolio/', site).href;
  const today = new Date().toISOString().slice(0, 10);
  const alt = `<xhtml:link rel="alternate" hreflang="ja" href="${root}"/><xhtml:link rel="alternate" hreflang="en" href="${root}en/"/>`;
  const urls = [root, `${root}en/`].map((u) => `<url><loc>${u}</loc><lastmod>${today}</lastmod>${alt}</url>`).join('');
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls}</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
