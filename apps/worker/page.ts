// The address of the page a room has open right now, read from the browser's own session file: nothing is added to the browser and
// nothing is kept. Up to fifteen seconds old with Firefox, which writes its file that often.
import { readdirSync, readFileSync } from 'node:fs';

/** An LZ4 block (Firefox's .jsonlz4 after its 8 byte name and the size). */
function lz4(src: Buffer, size: number) {
  const out = Buffer.alloc(size); let i = 0, o = 0;
  const more = (n: number) => { if (n === 15) for (let b = 255; b === 255;) { b = src[i++] ?? 0; n += b; } return n; };
  while (i < src.length) {
    const token = src[i++], lit = more(token >> 4); src.copy(out, o, i, i + lit); i += lit; o += lit; if (i >= src.length) break;
    const back = src.readUInt16LE(i); i += 2; const end = o + more(token & 15) + 4; if (!back || back > o || end > size) throw new Error('bad lz4');
    for (; o < end; o++) out[o] = out[o - back];
  }
  return out.subarray(0, o);
}
function firefox(profile: string) {
  const f = readFileSync(`${profile}/sessionstore-backups/recovery.jsonlz4`), size = f.readUInt32LE(8); if (size > 64_000_000) return '';
  const j = JSON.parse(lz4(f.subarray(12), size).toString()), w = j.windows?.[(j.selectedWindow || 1) - 1] ?? j.windows?.[0], t = w?.tabs?.[(w.selected || 1) - 1];
  return t?.entries?.[(t.index || t.entries.length) - 1]?.url ?? '';
}
/** Chromium's session log: one command after another (size, kind, content), the last word on each tab wins. */
function chromium(profile: string) {
  const at = `${profile}/Default/Sessions`, name = readdirSync(at).filter((n) => /^Session_\d+$/.test(n)).sort().pop(); if (!name) return '';
  const f = readFileSync(`${at}/${name}`), tabs = new Map<number, { place: number; on: number; urls: Map<number, string> }>(); let chosen = 0;
  const tab = (id: number) => { let t = tabs.get(id); if (!t) tabs.set(id, t = { place: 0, on: 0, urls: new Map() }); return t; };
  for (let i = 8; i + 3 <= f.length;) {
    const n = f.readUInt16LE(i), kind = f[i + 2], c = f.subarray(i + 3, i + 2 + n); i += 2 + n; if (!n || c.length < n - 1) break;
    if (kind === 6 && c.length >= 16) { const len = c.readInt32LE(12); if (len >= 0 && 16 + len <= c.length) tab(c.readInt32LE(4)).urls.set(c.readInt32LE(8), c.toString('utf8', 16, 16 + len)); }
    else if (c.length < 8) { if (kind === 16 && c.length >= 4) tabs.delete(c.readInt32LE(0)); }
    else if (kind === 2) tab(c.readInt32LE(0)).place = c.readInt32LE(4);
    else if (kind === 7) tab(c.readInt32LE(0)).on = c.readInt32LE(4);
    else if (kind === 8) chosen = c.readInt32LE(4);
    else if (kind === 16) tabs.delete(c.readInt32LE(0));
  }
  const open = [...tabs.values()], t = open.find((x) => x.place === chosen) ?? open[0]; return t?.urls.get(t.on) ?? '';
}
function ours(profile: string) { const j = JSON.parse(readFileSync(`${profile}/tabs.json`, 'utf8')), t = j.tabs?.[j.on] ?? j.tabs?.[0]; return t?.entries?.[t.index]?.url ?? ''; }
/** '' on a new tab, or when the browser has not written anything yet. */
export function pageOf(kind: string, profile: string): string {
  try { const u = String(kind === 'party' ? ours(profile) : kind === 'firefox' ? firefox(profile) : chromium(profile)); return /^https?:\/\//i.test(u) ? u.slice(0, 2000) : ''; } catch { return ''; }
}
