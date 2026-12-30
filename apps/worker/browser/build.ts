// Puts the browser together while the image is built: bun build.ts <newtab dir> <fit.js>. The advert lists are fetched and packed
// here, so a room starts with them ready and never asks for them.
import { ElectronBlocker } from '@ghostery/adblocker-electron';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
const [newtab, fit] = process.argv.slice(2), dir = import.meta.dir;
writeFileSync(`${dir}/page.js`, readFileSync(`${dir}/page.js`, 'utf8').replace('executeJavaScript(FIT)', () => `executeJavaScript(${JSON.stringify(readFileSync(fit, 'utf8'))})`));
cpSync(newtab, `${dir}/newtab`, { recursive: true });
// The shared new tab page, in this browser's own colours.
writeFileSync(`${dir}/newtab/newtab.html`, readFileSync(`${dir}/newtab/newtab.html`, 'utf8').replace('</head>', '<link rel="stylesheet" href="dark.css">\n</head>').replace("img-src 'self'", "img-src 'self'; font-src 'self'"));
cpSync(`${dir}/pages/dark.css`, `${dir}/newtab/dark.css`); for (const f of ['kit.css', 'dm-sans.woff2', 'dm-sans-ext.woff2']) cpSync(`${dir}/pages/${f}`, `${dir}/newtab/${f}`);
const blocker = await ElectronBlocker.fromPrebuiltAdsAndTracking(fetch), bytes = blocker.serialize();
if (bytes.length < 500_000) throw new Error('the advert lists look empty');
writeFileSync(`${dir}/blocker.bin`, bytes); console.log(`advert lists: ${(bytes.length / 1048576).toFixed(1)} MB`);
