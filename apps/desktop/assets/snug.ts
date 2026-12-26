// Headings on the site are set 2% tighter, which GPUI cannot ask for: this writes the same letters with narrower steps as a family of
// their own, "DM Snug". `bun apps/desktop/assets/snug.ts` after replacing the DM Sans files. (DM Sans, SIL OFL; no reserved name.)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
for (const w of ['SemiBold', 'Bold']) {
  const b = readFileSync(join(import.meta.dir, 'fonts', `DMSans-${w}.ttf`)); const at: Record<string, [number, number, number]> = {};
  for (let i = 0; i < b.readUInt16BE(4); i++) { const r = 12 + i * 16; at[b.toString('latin1', r, r + 4)] = [r, b.readUInt32BE(r + 8), b.readUInt32BE(r + 12)]; }
  const n = b.readUInt16BE(at.hhea[1] + 34), step = Math.round(b.readUInt16BE(at.head[1] + 18) * 0.02);
  for (let i = 0; i < n; i++) { const p = at.hmtx[1] + i * 4, a = b.readUInt16BE(p); if (a > step) b.writeUInt16BE(a - step, p); }
  // Names of the same length, so nothing moves: UTF-16 and plain.
  const [, from, len] = at.name; for (const [a, z] of [['DM Sans', 'DM Snug'], ['DMSans', 'DMSnug']]) for (const enc of ['utf16le', 'latin1'] as const) {
    const f = Buffer.from(a, enc), t = Buffer.from(z, enc); if (enc === 'utf16le') { f.swap16(); t.swap16(); }
    for (let p = b.indexOf(f, from); p >= 0 && p < from + len; p = b.indexOf(f, p + 1)) t.copy(b, p); }
  for (const t of ['hmtx', 'name']) { const [r, p, l] = at[t]; let s = 0; for (let i = 0; i < l; i += 4) s = (s + (i + 4 <= l ? b.readUInt32BE(p + i) : Buffer.concat([b.subarray(p + i, p + l), Buffer.alloc(4)]).readUInt32BE(0))) >>> 0; b.writeUInt32BE(s, r + 4); }
  writeFileSync(join(import.meta.dir, 'fonts', `DMSnug-${w}.ttf`), b); console.log(w, n, step);
}
