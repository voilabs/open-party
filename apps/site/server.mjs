// The site's server. Pages that never change are HTML built ahead of time and kept in memory; the ones with live data
// (download, pricing, privacy, terms) are rendered here on each request, so the browser asks the API for nothing and search
// engines read the real prices. There is one build per language (tools/build.sh); every page has one address, and
// the language comes from ?lang= (the address search engines get), the OPENPARTY_LOCALE cookie, or the browser.
import { createServer } from 'node:http';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ORIGIN = (process.env.SITE_URL || 'http://openparty.localhost:8080').trim().replace(/\/$/, '');
const LANGS = ['en', 'tr'];
const LIVE = ['/download', '/pricing', '/privacy', '/terms'];
const MOVED = { '/faq': '/how-it-works', '/gizlilik': '/privacy', '/kosullar': '/terms' };
const TYPES = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.ico': 'image/x-icon', '.sh': 'text/plain; charset=utf-8' };

const pages = { en: new Map(), tr: new Map() }, files = new Map(), render = {};
for (const lang of LANGS) {
  const dir = fileURLToPath(new URL(`./dist/${lang}/client/`, import.meta.url));
  for (const name of readdirSync(dir, { recursive: true })) {
    const path = join(dir, String(name));
    if (!statSync(path).isFile()) continue;
    const url = `/${relative(dir, path).split(sep).join('/')}`;
    if (url.endsWith('.html')) pages[lang].set(url === '/index.html' ? '/' : url.slice(0, -5), readFileSync(path, 'utf8').replaceAll('__ORIGIN__', ORIGIN));
    else files.set(url, readFileSync(path));
  }
  render[lang] = (await import(`./dist/${lang}/server/entry.mjs`)).handler;
}

const listed = [...pages.en.keys()].filter((p) => p !== '/404').concat(LIVE).sort();
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${listed.flatMap((p) => {
  const en = `${ORIGIN}${p}`, tr = `${en}?lang=tr`;
  const twins = `<xhtml:link rel="alternate" hreflang="en" href="${en}"/><xhtml:link rel="alternate" hreflang="tr" href="${tr}"/><xhtml:link rel="alternate" hreflang="x-default" href="${en}"/>`;
  return [en, tr].map((u) => `<url><loc>${u}</loc>${twins}</url>`);
}).join('\n')}\n</urlset>\n`;
const robots = `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`;

// Template sources for Dokploy, with your domain already filled in: /dokploy/<domain> for everything, /dokploy/<domain>/<part>
// for one part. Dokploy asks for the list and then the files under it. The files come from scripts/site-files.ts.
const PARTS = {
  full: ['Open Party', 'Open one browser together with your friends: same page, same sound, and anyone can take the mouse.'],
  app: ['Open Party: app', 'Only the app people use. The API runs somewhere else, under the same domain.'],
  web: ['Open Party: app and site', 'The app and the public pages. The API runs somewhere else, under the same domain.'],
  api: ['Open Party: API', 'Accounts, rooms and the database. The app and the streaming servers run somewhere else.'],
  node: ['Open Party: streaming server', 'The browsers and the picture. Adds room to an API you already have.'],
  turn: ['Open Party: TURN', 'The relay for picture and voice.'],
};
const own = (name) => readFileSync(fileURLToPath(new URL(`./dokploy/${name}`, import.meta.url)), 'utf8');
const dokploy = Object.fromEntries(Object.entries(PARTS).map(([part, [name, description]]) => {
  const id = part === 'full' ? 'open-party' : `open-party-${part}`;
  return [part, { [`blueprints/${id}/docker-compose.yml`]: own(`${part}/docker-compose.yml`), [`blueprints/${id}/template.toml`]: own(`${part}/template.toml`), [`blueprints/${id}/logo.svg`]: files.get('/favicon.svg'),
    'meta.json': JSON.stringify([{ id, name, description, version: 'latest', logo: 'logo.svg', tags: ['media', 'chat', 'streaming'],
      links: { github: 'https://github.com/clqu/open-party', website: 'https://openparty.me', docs: 'https://openparty.me/developers' } }]) }];
}));
const HOST = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
/** What a /dokploy address stands for: a file, or nothing in particular when a person opens the link itself. */
const dokployAt = (pathname) => {
  const rest = pathname.split('/').slice(2).filter(Boolean);
  const domain = rest[0] !== 'meta.json' && HOST.test(rest[0]?.toLowerCase() ?? '') ? rest.shift().toLowerCase() : 'example.com';
  const part = Object.hasOwn(PARTS, rest[0] ?? '') ? rest.shift() : 'full', name = rest.join('/');
  if (!name) return { link: true };
  return Object.hasOwn(dokploy[part], name) ? { name, body: name.endsWith('.toml') ? dokploy[part][name].replace('__DOMAIN__', domain) : dokploy[part][name] } : {};
};

const languageOf = (req, query) => {
  const asked = query.get('lang'); if (LANGS.includes(asked)) return asked;
  const cookie = /(?:^|;\s*)OPENPARTY_LOCALE=(tr|en)/.exec(req.headers.cookie ?? '')?.[1]; if (cookie) return cookie;
  return /^tr/i.test(req.headers['accept-language'] ?? '') ? 'tr' : 'en';
};

const server = createServer(async (req, res) => {
  const send = (status, type, body, cache = 'no-cache', more = {}) => {
    res.writeHead(status, { 'content-type': type, 'content-length': Buffer.byteLength(body), 'cache-control': cache, ...more });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'text/plain', 'Method not allowed', 'no-store', { allow: 'GET, HEAD' });
    const { pathname, searchParams } = new URL(req.url, 'http://site');
    const file = files.get(pathname);
    if (file) return send(200, TYPES[extname(pathname)] ?? 'application/octet-stream', file, pathname.startsWith('/_astro/') ? 'public, max-age=31536000, immutable' : pathname === '/install.sh' ? 'no-cache' : 'public, max-age=86400');
    if (pathname === '/dokploy' || pathname.startsWith('/dokploy/')) {
      const { link, name, body } = dokployAt(pathname);
      if (link) return send(302, 'text/plain', '', 'no-cache', { location: '/developers#dokploy' });
      return body ? send(200, TYPES[extname(name)] ?? 'text/plain; charset=utf-8', body) : send(404, 'text/plain', 'Not found');
    }
    if (pathname === '/robots.txt') return send(200, 'text/plain; charset=utf-8', robots, 'public, max-age=3600');
    if (pathname === '/sitemap.xml') return send(200, 'application/xml; charset=utf-8', sitemap, 'public, max-age=3600');
    if (Object.hasOwn(MOVED, pathname)) return send(301, 'text/plain', '', 'public, max-age=3600', { location: MOVED[pathname] });
    const lang = languageOf(req, searchParams), vary = { vary: 'Cookie, Accept-Language', 'content-language': lang };
    if (LIVE.includes(pathname)) {
      for (const [k, v] of Object.entries(vary)) res.setHeader(k, v);
      res.setHeader('cache-control', 'no-cache');
      req.url = pathname;
      return await render[lang](req, res);
    }
    const page = pathname === '/404' ? undefined : pages[lang].get(pathname);
    return page ? send(200, 'text/html; charset=utf-8', page, 'no-cache', vary) : send(404, 'text/html; charset=utf-8', pages[lang].get('/404'), 'no-cache', vary);
  } catch (e) {
    console.error(e);
    if (res.headersSent) res.destroy(); else send(500, 'text/plain', 'Something went wrong', 'no-store');
  }
});
server.listen(Number(process.env.PORT) || 8080, () => console.log(`site: ${listed.length} pages in ${LANGS.length} languages for ${ORIGIN}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { server.close(() => process.exit(0)); server.closeIdleConnections(); setTimeout(() => process.exit(0), 3000).unref(); });
