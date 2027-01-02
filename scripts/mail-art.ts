// Draws the pictures of the "Party" emails: one scene for each template, from the app's own characters, and the logo of the footer.
// Mail programs show no SVG, so they are PNGs at twice their size, kept in the repo: apps/server/src/mail-art/.
//   bun scripts/mail-art.ts   (needs Chrome or Edge; set CHROME to its path when it isn't found)
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = resolve(import.meta.dir, '..'), OUT = join(ROOT, 'apps/server/src/mail-art'), INK = '#1b2430';
const chrome = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p));
if (!chrome) { console.error('No Chrome found; set CHROME to its path'); process.exit(1); }

/** A character without its round background, standing behind the lower edge. s: its size, 1 = 128 px. */
const who = (n: number, x: number, y: number, s: number, turn = 0) => `<g transform="translate(${x} ${y}) scale(${s}) rotate(${turn} 64 128)">${readFileSync(join(ROOT, `apps/web/public/avatars/${n}.svg`), 'utf8').replace(/^[\s\S]*?opacity="\.12"\/>/, '').replace(/<\/g><\/svg>\s*$/, '')}</g>`;
const at = (x: number, y: number, turn: number, inner: string, s = 1) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})">${inner}</g>`;
const dot = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const bit = (x: number, y: number, turn: number, c: string) => `<rect x="-7" y="-3" width="14" height="6" rx="3" fill="${c}" transform="translate(${x} ${y}) rotate(${turn})"/>`;
// Things are drawn around their own middle.
const envelope = (flap: string) => `<rect x="-62" y="-42" width="124" height="84" rx="14" fill="#fff"/><path d="M-56 -36 L-8 6 q8 7 16 0 L56 -36" fill="none" stroke="${flap}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
const check = dot(0, 0, 22, '#22c55e') + '<path d="M-9 1 l6 7 12 -14" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>';
const key = `<g fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"><circle cx="-38" cy="0" r="24"/><path d="M-13 0 H62 M38 0 V20 M60 0 V24"/></g>`;
const lock = `<path d="M-22 -8 V-28 a22 22 0 0 1 44 0 V-8" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><rect x="-38" y="-12" width="76" height="60" rx="16" fill="#fff"/>${dot(0, 12, 7.5, INK)}<rect x="-3.5" y="14" width="7" height="17" rx="3.5" fill="${INK}"/>`;
const popcorn = `${[[-22, -34], [-6, -44], [12, -42], [26, -32], [-12, -28], [6, -30], [18, -24]].map(([x, y], i) => dot(x, y, 13, i % 2 ? '#fff' : '#fff3cf')).join('')}<path d="M-36 -24 H36 L26 46 H-26 Z" fill="#fff"/><path d="M-22 -24 H-8 L-6 46 H-17 Z M8 -24 H22 L17 46 H6 Z" fill="#f472b6"/>`;
const screen = `<rect x="-118" y="-58" width="236" height="122" rx="16" fill="${INK}"/><rect x="-108" y="-48" width="216" height="102" rx="9" fill="#4F97C8"/><circle cx="0" cy="0" r="25" fill="#fff"/><path d="M-7 -12 L13 0 L-7 12 Z" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
const server = `${[-34, 2].map((y, i) => `<rect x="-56" y="${y}" width="112" height="32" rx="10" fill="#fff"/>${dot(-38, y + 16, 5, i ? '#22c55e' : '#ef4444')}<rect x="-24" y="${y + 13}" width="62" height="6" rx="3" fill="#e3e6ea"/>`).join('')}`;
const warn = `<path d="M0 -24 L26 20 H-26 Z" fill="#fbbf24" stroke="#fbbf24" stroke-width="14" stroke-linejoin="round"/><path d="M0 -10 V5" stroke="${INK}" stroke-width="6.5" stroke-linecap="round"/>${dot(0, 16, 3.8, INK)}`;
const plane = `<path d="M-52 -4 L56 -40 L14 42 L-4 12 Z" fill="#fff"/><path d="M-4 12 L56 -40 L-16 4 Z" fill="#d5e3ee"/><path d="M-4 12 L-6 36 L6 27 Z" fill="#b9cddd"/>`;

const scenes: Record<string, [string, string]> = {
  verify: ['#cfe6f6', who(1, 92, 56, 1.35, -3) + at(360, 96, 8, envelope('#4F97C8')) + at(420, 132, 0, check) + bit(276, 48, 30, '#f472b6') + bit(470, 58, -35, '#fbbf24') + bit(66, 62, -20, '#fff') + dot(494, 132, 6, '#4ade80') + dot(300, 150, 5, '#fff')],
  reset: ['#fff1c9', who(3, 320, 56, 1.35, 3) + at(190, 98, -16, key.replace('#fff', '#f59e0b'), 1.15) + dot(84, 60, 6, '#4ade80') + bit(286, 50, 35, '#f472b6') + bit(104, 152, -25, '#4F97C8') + dot(502, 72, 7, '#fff') + bit(516, 138, 60, '#a78bfa')],
  changeEmail: ['#d7f7e2', at(122, 106, -8, envelope('#a7b4bd'), .86) + who(4, 200, 50, 1.25) + at(438, 92, 8, envelope('#22a559'), 1) + at(494, 130, 0, check, .9) + `<path d="M176 42 Q280 4 372 38" fill="none" stroke="#22a559" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 13"/><path d="M360 24 L376 39 L356 47" fill="none" stroke="#22a559" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` + dot(52, 50, 6, '#fbbf24')],
  twoFactor: ['#fde0ea', who(2, 80, 54, 1.35, -2) + at(330, 92, -6, lock, 1.1) + `<g transform="translate(396 84)"><rect width="112" height="44" rx="22" fill="#fff"/>${[24, 45, 66, 87].map((x, i) => dot(x, 22, 6.5, i < 3 ? INK : '#f472b6')).join('')}</g>` + bit(58, 66, 40, '#fbbf24') + bit(270, 46, -30, '#a78bfa') + bit(446, 48, 20, '#4F97C8') + dot(500, 158, 6, '#fff')],
  night: ['#e8e0fd', at(280, 82, 0, screen, 1.12) + who(1, 84, 108, .92, -4) + who(2, 184, 118, .86, 2) + who(3, 278, 112, .9, -2) + who(4, 372, 110, .9, 3) + at(68, 150, -8, popcorn, .8) + bit(112, 44, 30, '#f472b6') + bit(452, 40, -30, '#fbbf24') + dot(500, 92, 7, '#fff') + bit(516, 150, 60, '#4F97C8') + dot(54, 72, 6, '#4ade80')],
  alert: ['#fde7d8', who(5, 104, 48, 1.3, -3) + at(376, 106, 4, server, 1.3) + at(446, 60, 6, warn, .95) + bit(278, 56, 30, '#fff') + dot(76, 84, 6, '#fbbf24') + bit(84, 152, -30, '#f472b6') + dot(508, 146, 6, '#a78bfa')],
  test: ['#cfe6f6', who(3, 76, 56, 1.35, -4) + at(408, 76, -4, plane, 1.15) + '<path d="M236 148 Q300 168 318 128 T346 96" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 13"/>' + bit(276, 52, 30, '#f472b6') + bit(496, 138, -35, '#4ade80') + dot(60, 70, 6, '#fff')],
};
mkdirSync(OUT, { recursive: true }); const tmp = mkdtempSync(join(tmpdir(), 'mail-art-'));
const draw = async (name: string, w: number, h: number, svg: string) => {
  const page = join(tmp, `${name}.html`); writeFileSync(page, `<!doctype html><style>*{margin:0}body{overflow:hidden;background:transparent}svg,img{display:block}</style>${svg}`);
  await Bun.spawn([chrome!, '--headless=new', '--hide-scrollbars', '--mute-audio', '--default-background-color=00000000', `--user-data-dir=${join(tmp, name)}`, '--force-device-scale-factor=2', `--window-size=${w},${h}`, `--screenshot=${join(OUT, `${name}.png`)}`, pathToFileURL(page).href], { stdout: 'ignore', stderr: 'ignore' }).exited;
  console.log(name, Bun.file(join(OUT, `${name}.png`)).size);
};
for (const [n, [bg, inner]] of Object.entries(scenes)) await draw(n, 560, 200, `<svg width="560" height="200" viewBox="0 0 560 200"><rect width="560" height="200" fill="${bg}"/>${dot(46, 20, 74, 'rgba(255,255,255,.28)')}${dot(532, 196, 92, 'rgba(255,255,255,.28)')}${inner}</svg>`);
await draw('logo', 40, 40, `<img width="40" height="40" style="border-radius:11px" src="${pathToFileURL(join(ROOT, 'apps/web/public/icons/512.png')).href}">`);
try { rmSync(tmp, { recursive: true, force: true }); } catch { /* Chrome may still hold it */ }
