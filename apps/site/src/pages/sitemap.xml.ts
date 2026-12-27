import type { APIRoute } from 'astro';
import { CATS } from '../data/cats';
import { addressOf, ORIGIN } from '../lib/address';
import { languages } from '../lib/i18n';
const PAGES = ['/', '/developers', '/download', '/features', ...CATS.map((c) => `/features/${c.id}`), '/how-it-works', '/pricing', '/privacy', '/setup', '/terms'];
export const GET: APIRoute = () => {
  const all = languages();
  const urls = PAGES.flatMap((p) => {
    const twins = [...all.map((l) => [l.short, addressOf(p, l)]), ['x-default', `${ORIGIN()}${p}`]].map(([l, u]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${u}"/>`).join('');
    return all.map((l) => `<url><loc>${addressOf(p, l)}</loc>${twins}</url>`);
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`,
    { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
};
