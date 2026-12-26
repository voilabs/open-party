// The edge CSP allows scripts only from our own files, so an inline one would silently not run: fail the build instead.
// (Data blocks such as JSON-LD are not scripts and are fine.)
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const pages = readdirSync(dist, { recursive: true }).map(String).filter((f) => f.endsWith('.html'));
const bad = pages.filter((f) => /<script(?![^>]*(?:\ssrc=|application\/ld\+json))[^>]*>/.test(readFileSync(join(dist, f), 'utf8')));
if (bad.length) { console.error(`inline script in: ${bad.join(', ')}`); process.exit(1); }
console.log(`checked ${pages.length} pages: no inline scripts`);
