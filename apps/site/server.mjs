// The site's server. Astro renders every page on each request, in the reader's language and with the words, prices and
// downloads of the moment (src/middleware.ts), so the browser asks the API for nothing. Everything else is a file in memory.
import { createServer } from 'node:http';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { keyOf, nameOf, partsOf, templateOf } from './dokploy/build.mjs';

const ORIGIN = (process.env.SITE_URL || 'http://openparty.localhost:8080').trim().replace(/\/$/, '');
const MOVED = { '/faq': '/how-it-works', '/gizlilik': '/privacy', '/kosullar': '/terms' };
const TYPES = { '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.ico': 'image/x-icon', '.sh': 'text/plain; charset=utf-8' };

const files = new Map(), dir = fileURLToPath(new URL('./dist/client/', import.meta.url));
for (const name of readdirSync(dir, { recursive: true })) {
  const path = join(dir, String(name));
  if (statSync(path).isFile()) files.set(`/${relative(dir, path).split(sep).join('/')}`, readFileSync(path));
}
const { handler: render } = await import('./dist/server/entry.mjs');

const robots = `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`;

// Template sources for Dokploy, with your domain already filled in: /dokploy/<domain> for everything, or with the parts you
// want behind it, as in /dokploy/<domain>/app-api. Dokploy asks for the list and then the files under it.
const source = JSON.parse(readFileSync(fileURLToPath(new URL('./dokploy/source.json', import.meta.url)), 'utf8'));
const HOST = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
/** What a /dokploy address stands for: a file, or nothing in particular when a person opens the link itself. */
const dokployAt = (pathname) => {
  const rest = pathname.split('/').slice(2).filter(Boolean);
  const domain = rest[0] !== 'meta.json' && HOST.test(rest[0]?.toLowerCase() ?? '') ? rest.shift().toLowerCase() : 'example.com';
  const parts = partsOf(rest[0] && !['meta.json', 'blueprints'].includes(rest[0]) ? rest.shift() : ''), name = rest.join('/');
  if (!name) return { link: true };
  if (!parts) return {};
  const key = keyOf(parts), id = key ? `open-party-${key}` : 'open-party';
  if (name === 'meta.json') return { name, body: JSON.stringify([{ id, name: nameOf(parts), version: 'latest', logo: 'logo.svg', tags: ['media', 'chat', 'streaming'],
    description: 'Open one browser together with your friends: same page, same sound, and anyone can take the mouse.',
    links: { github: 'https://github.com/voilabs/open-party', website: 'https://openparty.me', docs: 'https://openparty.me/developers' } }]) };
  if (name === `blueprints/${id}/logo.svg`) return { name, body: files.get('/favicon.svg') };
  if (name === `blueprints/${id}/docker-compose.yml`) return { name, body: templateOf(source, parts, domain).compose };
  if (name === `blueprints/${id}/template.toml`) return { name, body: templateOf(source, parts, domain).template };
  return {};
};

const server = createServer(async (req, res) => {
  const send = (status, type, body, cache = 'no-cache', more = {}) => {
    res.writeHead(status, { 'content-type': type, 'content-length': Buffer.byteLength(body), 'cache-control': cache, ...more });
    res.end(req.method === 'HEAD' ? undefined : body);
  };
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'text/plain', 'Method not allowed', 'no-store', { allow: 'GET, HEAD' });
    const { pathname } = new URL(req.url, 'http://site');
    const file = files.get(pathname);
    if (file) return send(200, TYPES[extname(pathname)] ?? 'application/octet-stream', file, pathname.startsWith('/_astro/') ? 'public, max-age=31536000, immutable' : pathname === '/install.sh' ? 'no-cache' : 'public, max-age=86400');
    if (pathname === '/dokploy' || pathname.startsWith('/dokploy/')) {
      const { link, name, body } = dokployAt(pathname);
      if (link) return send(302, 'text/plain', '', 'no-cache', { location: '/setup' });
      return body ? send(200, TYPES[extname(name)] ?? 'text/plain; charset=utf-8', body) : send(404, 'text/plain', 'Not found');
    }
    if (pathname === '/robots.txt') return send(200, 'text/plain; charset=utf-8', robots, 'public, max-age=3600');
    if (Object.hasOwn(MOVED, pathname)) return send(301, 'text/plain', '', 'public, max-age=3600', { location: MOVED[pathname] });
    return await render(req, res);
  } catch (e) {
    console.error(e);
    if (res.headersSent) res.destroy(); else send(500, 'text/plain', 'Something went wrong', 'no-store');
  }
});
server.listen(Number(process.env.PORT) || 8080, () => console.log(`site: ready for ${ORIGIN}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { server.close(() => process.exit(0)); server.closeIdleConnections(); setTimeout(() => process.exit(0), 3000).unref(); });
