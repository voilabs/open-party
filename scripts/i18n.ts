// The translation keys of the whole product, in one place.
//
//   bun scripts/i18n.ts            check: every text has an English word and the seed is up to date (exit 1 if not)
//   bun scripts/i18n.ts write      rebuild the seed and the site's word files, and drop words no code uses any more
//   bun scripts/i18n.ts add <file>  put the words of a { "text": "English" } file into en.ts ({ "en": …, "tr": … } for tr.ts too), then write
//   bun scripts/i18n.ts pull <api> copy the panel's current words for the site into apps/site/src/i18n (before building the site)
//
// Keys: area.words (admin.languages.add_language, server.room_not_found); the site's are site.<path> (site.hero.l1).
// English lives in apps/web/src/i18n/en.ts, Türkçe in tr.ts. `write` puts every key into apps/server/src/i18n-seed/<locale>.json:
// on start the server gives English every key, deletes the keys that are gone (in every language) and updates English words nobody
// changed in the panel. Other languages are the admins' own; tr-TR.json can be imported in the panel.
//
// The workflow for a change: add the key and its English to en.ts (Türkçe to tr.ts), use tt('the.key') in the code, run
// `bun scripts/i18n.ts write`, deploy. A key taken out of the code disappears from every language on the next write.
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dir, '..');
const P = (...x: string[]) => join(ROOT, ...x);

function files(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) { const f = join(dir, n); if (/node_modules|\.next|dist|i18n-seed/.test(f)) continue;
    if (statSync(f).isDirectory()) files(f, out); else if (/\.(tsx?|astro|mjs)$/.test(n)) out.push(f); }
  return out;
}
const LIT = String.raw`'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|` + '`(?:[^`\\\\$]|\\\\.)*`';
const unq = (q: string) => q.slice(1, -1).replace(/\\(u\{?[0-9a-fA-F]+\}?|.)/g, (_, c: string) => c[0] === 'u' && c.length > 1 ? String.fromCodePoint(parseInt(c.replace(/[u{}]/g, ''), 16)) : c === 'n' ? '\n' : c === 't' ? '\t' : c);
const CALL = new RegExp(String.raw`\b(?:tt|say)\(\s*(` + LIT + ')', 'g');
/** A key: area.words (admin.languages.add_language). Server messages are server.… and sent to the app as they are. */
const ID = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;
const SERVER_ID = /['"`](server\.[a-z0-9_]+)['"`]/g;
const loose = new Set<string>();
const NOT_KEYS = new Set(['server.down', 'server.up']);  // notification event names (notify.ts), not texts

async function dict(path: string): Promise<Record<string, string>> { return (await import(path + '?t=' + Date.now())).default; }

/** Every key with its words, plus what is missing. */
export async function collect() {
  const en = await dict(P('apps/web/src/i18n/en.ts')), tr = await dict(P('apps/web/src/i18n/tr.ts'));
  const code = [...files(P('apps/web/src')), ...files(P('apps/server/src')), ...files(P('apps/site/src'))].filter((f) => !/[\\/]i18n[\\/](en|tr)\.ts$/.test(f));
  const asked = new Set<string>(); let all = '';
  for (const f of code) { const s = readFileSync(f, 'utf8'); all += s + '\n';
    if (f.includes(join('apps', 'web'))) for (const m of s.matchAll(CALL)) { const k = unq(m[1]); if (ID.test(k)) asked.add(k); else if (k.trim()) loose.add(`${f.slice(ROOT.length + 1)}: ${k}`); }
    for (const m of s.matchAll(SERVER_ID)) if (!NOT_KEYS.has(m[1])) asked.add(m[1]); }
  // a key stays while it is written in quotes somewhere in the code (labels the server sends, keys passed around)
  const inCode = (k: string) => all.includes(`'${k}'`) || all.includes(`"${k}"`) || all.includes('`' + k + '`');
  const keys = [...new Set([...asked, ...Object.keys(en).filter(inCode)])].sort();
  const out: Record<'en-GB' | 'tr-TR', Record<string, string>> = { 'en-GB': {}, 'tr-TR': {} }; const missing: string[] = [];
  for (const k of keys) { if (en[k] === undefined) missing.push(k); else out['en-GB'][k] = en[k]; if (tr[k] !== undefined) out['tr-TR'][k] = tr[k]; }
  // the site
  process.env.SITE_LANG = 'tr'; const { SOURCE } = await import(P('apps/site/src/lib/i18n.ts'));
  const site: Record<string, Record<string, string>> = {};
  for (const [code, base] of Object.entries(SOURCE as Record<string, unknown>)) { site[code] = {};
    const walk = (v: unknown, path: string) => { if (/^site\.features\.\d+\.0$/.test(path)) return;
      if (typeof v === 'string') { if (v.trim()) site[code][path] = v; } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}.${i}`)); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`); };
    walk(base, 'site'); Object.assign(out[code as 'en-GB'], site[code]); }
  const usedSet = new Set(keys);
  const unusedEn = Object.keys(en).filter((k) => !usedSet.has(k)), unusedTr = Object.keys(tr).filter((k) => !usedSet.has(k));
  return { out, missing, site, en, tr, unusedEn, unusedTr, long: [] as string[] };
}
const json = (o: unknown) => JSON.stringify(o, null, 2) + '\n';
const sorted = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b, 'tr')));
function quote(s: string) { return "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'"; }
function keyQuote(s: string) { return quote(s); }

const cmd = process.argv[2] ?? 'check';
if (cmd === 'add') {
  const f = JSON.parse(readFileSync(process.argv[3], 'utf8')) as Record<string, string> | { en?: Record<string, string>; tr?: Record<string, string> };
  const parts = 'en' in f || 'tr' in f ? f as { en?: Record<string, string>; tr?: Record<string, string> } : { en: f as Record<string, string> };
  for (const [name, d] of [['en', parts.en], ['tr', parts.tr]] as const) if (d) { const path = P(`apps/web/src/i18n/${name}.ts`); writeDict(path, { ...(await dict(path)), ...d }); }
  process.argv[2] = 'write';
}
const r = await collect();
const seedDir = P('apps/server/src/i18n-seed');
if (process.argv[2] === 'write') {
  for (const [code, d] of Object.entries(r.out)) writeFileSync(join(seedDir, `${code}.json`), json(sorted(d)));
  for (const [code, d] of Object.entries(r.site)) { const f = P('apps/site/src/i18n', `${code}.json`);
    const prev = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as Record<string, string> : {};
    writeFileSync(f, json(sorted(Object.fromEntries(Object.keys(d).map((k) => [k, prev[k] ?? d[k]]))))); }  // pulled panel words survive
  const en = Object.fromEntries(Object.entries(r.en).filter(([k]) => !r.unusedEn.includes(k)));
  const tr = Object.fromEntries(Object.entries(r.tr).filter(([k]) => !r.unusedTr.includes(k)));
  if (r.unusedEn.length) writeDict(P('apps/web/src/i18n/en.ts'), en); if (r.unusedTr.length) writeDict(P('apps/web/src/i18n/tr.ts'), tr);
  console.log(`seed: ${Object.keys(r.out['en-GB']).length} English, ${Object.keys(r.out['tr-TR']).length} Turkish words; removed ${r.unusedEn.length + r.unusedTr.length} unused`);
} else if (cmd === 'pull') {
  const api = (process.argv[3] ?? '').replace(/\/$/, ''); if (!api) throw new Error('usage: bun scripts/i18n.ts pull <api url>');
  for (const code of Object.keys(r.site)) { const res = await fetch(`${api}/api/oilang/translations/${code}`).then((x) => x.json()) as { success: boolean; data: Record<string, string> };
    if (!res.success) throw new Error(`could not read ${code}`);
    writeFileSync(P('apps/site/src/i18n', `${code}.json`), json(sorted(Object.fromEntries(Object.keys(r.site[code]).map((k) => [k, res.data[k] ?? r.site[code][k]]))))); }
  console.log('site words pulled from the panel');
}
if (r.missing.length) { writeFileSync(P('scripts/i18n-missing.json'), json(Object.fromEntries(r.missing.map((k) => [k, ''])))); console.log(`${r.missing.length} texts have no English: scripts/i18n-missing.json`); }
if (loose.size) { console.log(`${loose.size} tt()/say() calls use a text in place of a key:`); for (const x of [...loose].slice(0, 20)) console.log('  ' + x); }
if (cmd === 'check') {
  const stale = Object.entries(r.out).some(([code, d]) => { const f = join(seedDir, `${code}.json`); return !existsSync(f) || readFileSync(f, 'utf8') !== json(sorted(d)); });
  if (stale) console.log('the seed is out of date: run bun scripts/i18n.ts write');
  if (r.missing.length || stale || loose.size) process.exit(1); console.log('translations ok');
}

function writeDict(path: string, d: Record<string, string>) {
  const old = readFileSync(path, 'utf8'); const head = old.slice(0, old.indexOf('export default {'));
  writeFileSync(path, `${head}export default {\n${Object.entries(sorted(d)).map(([k, v]) => `  ${keyQuote(k)}: ${quote(v)},`).join("\n")}\n} as Record<string, string>;\n`);
}
