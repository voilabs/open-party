// Chat and room names are stored encrypted (AES-256-GCM), so a copy of the database or a backup says nothing about what went on in a room.
// The key never touches the database: it is derived from DATA_KEY, or from BETTER_AUTH_SECRET when that is not set.
// Whoever controls the running server holds the key too; docs/SECURITY.md and the privacy page say so.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
import { customType } from 'drizzle-orm/pg-core';

export const MARK = 'enc1:';
let key: Buffer | undefined;
const k = () => { if (key) return key; const s = process.env.DATA_KEY || process.env.BETTER_AUTH_SECRET; if (!s) throw new Error('BETTER_AUTH_SECRET is required'); return (key = Buffer.from(hkdfSync('sha256', s, '', 'open-party room data v1', 32))); };

export function seal(text: string) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', k(), iv); const body = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return MARK + Buffer.concat([iv, c.getAuthTag(), body]).toString('base64');
}
/** Throws when the key is wrong or the value was altered. */
export function open(v: string) {
  if (!v.startsWith(MARK)) return v;  // written before encryption; sealRooms() converts these at start
  const b = Buffer.from(v.slice(MARK.length), 'base64'), d = createDecipheriv('aes-256-gcm', k(), b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
let warned = false;
/** A text column that is encrypted on the way in and readable on the way out. It cannot be searched or sorted in SQL. */
export const sealed = customType<{ data: string; driverData: string }>({ dataType: () => 'text', toDriver: seal,
  fromDriver: (v) => { try { return open(v); } catch { if (!warned) { warned = true; console.error('[seal] stored text cannot be decrypted: DATA_KEY or BETTER_AUTH_SECRET has changed'); } return '🔒'; } } });

/** Search text the way people type it: case does not matter, and neither do the Turkish dotted and dotless i. */
export const fold = (s: string) => s.replace(/[İI]/g, 'i').toLowerCase().replace(/ı/g, 'i');
