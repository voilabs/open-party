// Draws the icons the web app uses into files the desktop app embeds: `bun apps/desktop/assets/make.tsx` from the repo's root, after
// the web app starts using a new icon. (Hugeicons and Phosphor, both MIT.)
import { readdirSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const web = join(import.meta.dir, '../../web'), out = join(import.meta.dir, 'icons');
const need = (m: string) => import(join(web, 'node_modules', m));
const huge = await need('@hugeicons/core-free-icons/dist/esm/index.js'), ph = await need('@phosphor-icons/react/dist/index.es.js'), { renderToStaticMarkup } = await need('react-dom/server.browser.js'), React = (await need('react/index.js')).default;
const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? files(join(d, e.name)) : /\.tsx?$/.test(e.name) ? [join(d, e.name)] : []);
const src = files(join(web, 'src')).map((f) => readFileSync(f, 'utf8')); const kebab = (s: string) => s.replace(/([a-z])([A-Z0-9])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').toLowerCase();
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true }); let n = 0; const save = (name: string, svg: string) => { writeFileSync(join(out, name + '.svg'), svg + '\n'); n++; };
const names = new Set(src.flatMap((s) => s.match(/\b[A-Z][A-Za-z0-9]+Icon\b/g) ?? []));
for (const more of ['PauseIcon', 'Maximize01Icon', 'Minimize01Icon', 'SmileIcon', 'SentIcon', 'GifIcon', 'Image02Icon', 'MinusSignIcon']) names.add(more);
for (const name of names) { const def = huge[name]; if (!Array.isArray(def)) continue;
  const attr = (o: Record<string, unknown>) => Object.entries(o).filter(([k]) => k !== 'key').map(([k, v]) => ` ${k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}="${String(v).replace('currentColor', '#000')}"`).join('');
  save(kebab(name.replace(/Icon$/, '')), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none">${def.map(([t, a]: [string, Record<string, unknown>]) => `<${t}${attr({ ...a, ...(a.stroke ? { strokeWidth: 1.7 } : {}) })}/>`).join('')}</svg>`); }
const phs = new Set(src.flatMap((s) => [...s.matchAll(/import \{([^}]+)\} from '@phosphor-icons\/react'/g)].flatMap((m) => m[1].split(',').map((x) => x.trim()).filter((x) => x && !x.startsWith('type ')))));
for (const name of phs) for (const weight of ['regular', 'fill']) if (ph[name]) save(`ph-${kebab(name)}${weight === 'fill' ? '-fill' : ''}`, renderToStaticMarkup(React.createElement(ph[name], { weight, size: 24, color: '#000' })).replace(/ width="24" height="24"/, ''));
// The marks: the birds in two parts, because each has its own colour, and the lettering.
const birds = src.find((s) => s.includes('BIRD_LEFT ='))!; const path = (k: string) => birds.match(new RegExp(`${k} = '([^']+)'`))![1];
save('bird-left', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="46 22 575 356"><path fill-rule="evenodd" d="${path('BIRD_LEFT')}"/></svg>`);
save('bird-right', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="46 22 575 356"><path d="${path('BIRD_RIGHT')}"/></svg>`);
save('bird-eye', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="46 22 575 356"><circle cx="444.8" cy="197.6" r="25.3"/></svg>`);
save('wordmark', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="108 156 1810 333"><path transform="translate(629.7 120.5) scale(.66)" fill-rule="evenodd" d="${path('WORDMARK')}"/></svg>`);
// The room's own buttons (Glyph.tsx), drawn by the component itself; the words only move, the shapes stay.
const { Glyph } = await import(join(web, 'src/room/Glyph.tsx'));
for (const g of readFileSync(join(web, 'src/room/Glyph.tsx'), 'utf8').match(/export type GlyphName = ([^;]+);/)![1].match(/\w+/g)!) save('g-' + kebab(g), renderToStaticMarkup(React.createElement(Glyph, { name: g })).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/ width="21" height="21"/, '').replaceAll('currentColor', '#000').replace(/<g fill="#000" color="#000">/, '<g fill="#000">').replace(/ aria-hidden="true"/, ''));
// The arrow of whoever has control, in two parts (its edge and its fill), and the wheel's pointer.
const arrow = 'M4.6 3.2c-.8-.3-1.6.5-1.3 1.3l5.2 15.1c.3.9 1.6.9 1.9 0l2.1-6.2 6.3-2.2c.9-.3.9-1.6 0-1.9z', tip = 'M12 21c-.5 0-.9-.3-1.1-.7L5.3 6.6C4.9 5.6 5.6 4.5 6.7 4.5h10.6c1.1 0 1.8 1.1 1.4 2.1l-5.6 13.7c-.2.4-.6.7-1.1.7z';
for (const [n, d, w] of [['hand', arrow, 3], ['tip', tip, 2]] as const) { save(n, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${d}"/></svg>`); save(n + '-edge', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${d}" stroke="#000" stroke-width="${w}" stroke-linejoin="round"/></svg>`); }
console.log(n, 'icons');
process.exit(0);
