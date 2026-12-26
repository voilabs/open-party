// Draws the app's icon: the birds of the site on their dark tile. Run `bun assets/app_icon.ts` from apps/desktop when the logo changes.
import sharp from '../../site/node_modules/sharp';
import { mkdirSync } from 'node:fs';
const paths = [...(await Bun.file('../site/public/favicon.svg').text()).matchAll(/<(?:path|circle|ellipse)\b[^>]*>/g)].map((m) => m[0].replace('class="w"', 'fill="#fff"')).join('');
/** Small sizes get bigger birds: what reads well at 256 is two dots at 16. */
const svg = (at: number) => {
  const wide = at <= 32 ? 0.88 : at <= 64 ? 0.82 : 0.74; const s = (512 * wide) / 580; const p = (512 - 580 * s) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#22303d"/><stop offset="1" stop-color="#141d26"/></linearGradient></defs><rect x="8" y="8" width="496" height="496" rx="${at <= 32 ? 104 : 116}" fill="url(#g)"/><g transform="translate(${p - 44 * s} ${p + 90 * s}) scale(${s})">${paths}</g></svg>`;
};
const png = (at: number) => sharp(Buffer.from(svg(at)), { density: Math.max(72, (72 * at) / 512 * 4) }).resize(at, at).png({ compressionLevel: 9 }).toBuffer();
const sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256]; const all = await Promise.all(sizes.map(png));
const head = Buffer.alloc(6 + 16 * sizes.length); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4); let from = head.length;
sizes.forEach((n, i) => { const o = 6 + 16 * i; head[o] = head[o + 1] = n % 256; head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6); head.writeUInt32LE(all[i].length, o + 8); head.writeUInt32LE(from, o + 12); from += all[i].length; });
mkdirSync('assets/app', { recursive: true });
await Bun.write('assets/app/icon.ico', Buffer.concat([head, ...all]));
await Bun.write('assets/app/icon.png', await png(512));
