// Starts the built site and opens every page once. A page that fails stops the build, and so does an inline script: the edge
// CSP allows scripts only from our own files, so one would silently not run. (JSON-LD blocks are not scripts and are fine.)
import { fileURLToPath } from 'node:url';

const PORT = '18099', at = `http://127.0.0.1:${PORT}`;
const site = Bun.spawn(['bun', fileURLToPath(new URL('../server.mjs', import.meta.url))], {
  env: { ...process.env, PORT, SITE_URL: at, API_INTERNAL_URL: 'http://127.0.0.1:9', RELEASES_URL: 'http://127.0.0.1:9' }, stdout: 'ignore', stderr: 'ignore' });
const bad: string[] = []; let n = 0;
try {
  let map = '';
  for (let i = 0; i < 100 && !map; i++) map = await fetch(`${at}/sitemap.xml`).then((r) => r.text()).catch(() => Bun.sleep(100).then(() => ''));
  for (const url of [...map.matchAll(/<loc>([^<]+)</g)].map((m) => m[1])) {
    const r = await fetch(url), html = await r.text(); n++;
    const fine = r.status === 200 || (r.status === 503 && url.includes('/pricing'));  // no API here, so no prices
    if (!fine || !html.includes('</html>')) bad.push(`${url}: answered ${r.status}`);
    if (/<script(?![^>]*(?:\ssrc=|application\/ld\+json))[^>]*>/.test(html)) bad.push(`${url}: inline script`);
  }
  if ((await fetch(`${at}/nothing-here`)).status !== 404) bad.push('/nothing-here: not a 404');
} finally { site.kill(); }
if (!n) bad.push('the site did not start');
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`checked ${n} pages`);
