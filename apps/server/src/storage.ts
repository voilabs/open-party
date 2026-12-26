// Where uploaded pictures (avatars, chat pictures) are kept: this server's disk, an S3-compatible bucket (AWS S3, Cloudflare
// R2, MinIO, Backblaze B2…) or Vercel Blob. Chosen in the admin panel; the keys are stored sealed (seal.ts) and never leave
// the server. Pictures keep the same address whatever the store (/api/avatars/<file>, /api/chat-media/<file>): the server
// serves a file from its disk, or sends the browser on to the store. So nothing in the database changes when the store does,
// and pictures uploaded before a switch stay where they were and keep working.
import { msg } from './langs';
import { S3Client } from 'bun';
import { del as blobDel, head as blobHead, list as blobList, put as blobPut } from '@vercel/blob';
import { mkdirSync, readdirSync, statSync, unlinkSync, existsSync } from 'node:fs';
import { inArray, eq } from 'drizzle-orm';
import { db, schema } from './db';
import { open, seal } from './seal';
import { onForget } from './settings';

export type Kind = 'avatars' | 'chat';
const DIR: Record<Kind, string> = { avatars: '/data/uploads/avatars', chat: '/data/uploads/chat' };
const TYPE: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' };
const typeOf = (name: string) => TYPE[name.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream';

export type Driver = 'local' | 's3' | 'vercel';
const K = { driver: 'storage.driver', endpoint: 'storage.s3.endpoint', region: 'storage.s3.region', bucket: 'storage.s3.bucket', accessKeyId: 'storage.s3.accessKeyId',
  secretAccessKey: 'storage.s3.secretAccessKey', publicUrl: 'storage.s3.publicUrl', prefix: 'storage.prefix', blobToken: 'storage.vercel.token', blobBase: 'storage.vercel.base' } as const;
type Field = keyof typeof K; const SECRET = new Set<Field>(['secretAccessKey', 'blobToken']);
export type StorageCfg = { driver: Driver; endpoint: string; region: string; bucket: string; accessKeyId: string; secretAccessKey: string; publicUrl: string; prefix: string; blobToken: string; blobBase: string };

let cache: { at: number; v: StorageCfg } | null = null; onForget(() => { cache = null; s3c = null; });
export async function storageCfg(): Promise<StorageCfg> {
  if (cache && Date.now() - cache.at < 10_000) return cache.v;
  const rows = await db.select().from(schema.systemSettings).where(inArray(schema.systemSettings.key, Object.values(K)));
  const m = new Map(rows.map((r) => [r.key, r.value]));
  const get = (f: Field) => { const v = m.get(K[f]); if (typeof v !== 'string') return ''; if (!SECRET.has(f)) return v; try { return open(v); } catch { console.error('[storage] a stored key cannot be decrypted (DATA_KEY changed?)'); return ''; } };
  const d = get('driver');
  const v: StorageCfg = { driver: d === 's3' || d === 'vercel' ? d : 'local', endpoint: get('endpoint'), region: get('region'), bucket: get('bucket'), accessKeyId: get('accessKeyId'),
    secretAccessKey: get('secretAccessKey'), publicUrl: get('publicUrl').replace(/\/+$/, ''), prefix: get('prefix').replace(/^\/+|\/+$/g, ''), blobToken: get('blobToken'), blobBase: get('blobBase').replace(/\/+$/, '') };
  cache = { at: Date.now(), v }; return v;
}
const keyOf = (c: StorageCfg, kind: Kind, name: string) => `${c.prefix ? `${c.prefix}/` : ''}${kind}/${name}`;

let s3c: { id: string; c: S3Client } | null = null;
function s3(c: StorageCfg) {
  const id = [c.endpoint, c.region, c.bucket, c.accessKeyId, c.secretAccessKey].join('|');
  if (!s3c || s3c.id !== id) s3c = { id, c: new S3Client({ endpoint: c.endpoint || undefined, region: c.region || undefined, bucket: c.bucket, accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey }) };
  return s3c.c;
}

/** Keep a new picture. */
export async function save(kind: Kind, name: string, bytes: Uint8Array) {
  const c = await storageCfg(), type = typeOf(name);
  if (c.driver === 's3') { await s3(c).write(keyOf(c, kind, name), bytes, { type }); return; }
  if (c.driver === 'vercel') {
    const r = await blobPut(keyOf(c, kind, name), Buffer.from(bytes), { access: 'public', token: c.blobToken, contentType: type, addRandomSuffix: false, cacheControlMaxAge: 31_536_000 });
    if (!c.blobBase) await rememberBase(r.url, keyOf(c, kind, name)); return;
  }
  if (!existsSync(DIR[kind])) mkdirSync(DIR[kind], { recursive: true }); await Bun.write(`${DIR[kind]}/${name}`, bytes);
}
/** The store's public address, learnt from its first upload (Vercel Blob gives each store its own host). */
async function rememberBase(url: string, key: string) {
  const base = url.endsWith(`/${key}`) ? url.slice(0, -key.length - 1) : new URL(url).origin;
  await db.insert(schema.systemSettings).values({ key: K.blobBase, value: base, updatedBy: null as any }).onConflictDoUpdate({ target: schema.systemSettings.key, set: { value: base, updatedAt: new Date() } });
  cache = null;
}

/** Remove a picture wherever it is (this disk, or the store). Never throws: a leftover file is swept later. */
export async function remove(kind: Kind, name: string) {
  try { unlinkSync(`${DIR[kind]}/${name}`); } catch {}
  const c = await storageCfg();
  try {
    if (c.driver === 's3') await s3(c).delete(keyOf(c, kind, name));
    else if (c.driver === 'vercel') await blobDel(c.blobBase ? `${c.blobBase}/${keyOf(c, kind, name)}` : keyOf(c, kind, name), { token: c.blobToken });
  } catch (e) { console.warn('[storage] delete failed', kind, name, (e as Error).message); }
}

/** How to serve a picture: the file from this disk, or an address in the store to send the browser to. */
export async function locate(kind: Kind, name: string): Promise<{ file: ReturnType<typeof Bun.file> } | { url: string } | null> {
  const f = Bun.file(`${DIR[kind]}/${name}`); if (await f.exists()) return { file: f };
  const c = await storageCfg(), key = keyOf(c, kind, name);
  if (c.driver === 's3') return { url: c.publicUrl ? `${c.publicUrl}/${key}` : s3(c).presign(key, { expiresIn: 3600 }) };
  if (c.driver === 'vercel') {
    if (c.blobBase) return { url: `${c.blobBase}/${key}` };
    try { const h = await blobHead(key, { token: c.blobToken }); await rememberBase(h.url, key); return { url: h.url }; } catch { return null; }
  }
  return null;
}

/** Whether a picture exists (a chat message may only point at one that does). */
export async function exists(kind: Kind, name: string) {
  if (existsSync(`${DIR[kind]}/${name}`)) return true;
  const c = await storageCfg(), key = keyOf(c, kind, name);
  try {
    if (c.driver === 's3') return await s3(c).exists(key);
    if (c.driver === 'vercel') { await blobHead(c.blobBase ? `${c.blobBase}/${key}` : key, { token: c.blobToken }); return true; }
  } catch { return false; }
  return false;
}

/** Every picture of a kind with when it was written, on this disk and in the store, for the sweeps of unused files. */
export async function listAll(kind: Kind): Promise<{ name: string; at: number }[]> {
  const out: { name: string; at: number }[] = [];
  try { for (const f of readdirSync(DIR[kind])) { try { out.push({ name: f, at: statSync(`${DIR[kind]}/${f}`).mtimeMs }); } catch {} } } catch {}
  const c = await storageCfg(), pre = keyOf(c, kind, '');
  try {
    if (c.driver === 's3') { let token: string | undefined;
      do { const r = await s3(c).list({ prefix: pre, continuationToken: token, maxKeys: 1000 });
        for (const o of r.contents ?? []) out.push({ name: o.key.slice(pre.length), at: o.lastModified ? +new Date(o.lastModified) : Date.now() });
        token = r.isTruncated ? r.nextContinuationToken : undefined; } while (token); }
    else if (c.driver === 'vercel') { let cursor: string | undefined;
      do { const r = await blobList({ prefix: pre, cursor, limit: 1000, token: c.blobToken });
        for (const b of r.blobs) out.push({ name: b.pathname.slice(pre.length), at: +new Date(b.uploadedAt) });
        cursor = r.hasMore ? r.cursor : undefined; } while (cursor); }
  } catch (e) { console.warn('[storage] list failed', kind, (e as Error).message); }
  return out;
}

// ---------- admin panel ----------
export type StoragePatch = Partial<Record<Exclude<Field, 'blobBase'>, string | null>>;
/** What the panel sees: everything but the secrets, which only say whether they are set and their last four characters. */
export async function storageAdmin() {
  const c = await storageCfg(); const tail = (v: string) => (v ? `••••${v.slice(-4)}` : '');
  return { driver: c.driver, endpoint: c.endpoint, region: c.region, bucket: c.bucket, accessKeyId: c.accessKeyId, publicUrl: c.publicUrl, prefix: c.prefix,
    secretAccessKey: { set: !!c.secretAccessKey, hint: tail(c.secretAccessKey) }, blobToken: { set: !!c.blobToken, hint: tail(c.blobToken) }, blobBase: c.blobBase,
    local: (['avatars', 'chat'] as Kind[]).reduce((n, k) => { try { return n + readdirSync(DIR[k]).length; } catch { return n; } }, 0) };
}
const VALID: Partial<Record<Field, RegExp>> = { driver: /^(local|s3|vercel)$/, endpoint: /^https?:\/\/[^\s]{3,300}$/, region: /^[a-z0-9-]{2,40}$/i, bucket: /^[a-z0-9][a-z0-9.\-_]{1,62}$/i,
  accessKeyId: /^\S{4,200}$/, secretAccessKey: /^\S{8,300}$/, publicUrl: /^https:\/\/[^\s]{3,300}$/, prefix: /^[a-z0-9/_-]{0,60}$/i, blobToken: /^vercel_blob_rw_[A-Za-z0-9_]{10,200}$/ };
const SAY: Partial<Record<Field, string>> = { driver: 'server.storage_bad_driver', endpoint: 'server.storage_bad_endpoint', region: 'server.storage_bad_region', bucket: 'server.storage_bad_bucket', accessKeyId: 'server.storage_bad_access_key',
  secretAccessKey: 'server.storage_bad_secret', publicUrl: 'server.storage_bad_public_url', prefix: 'server.storage_bad_prefix', blobToken: 'server.storage_bad_blob_token' };
export class StorageError extends Error { constructor(public status: number, msg: string) { super(msg); } }
/** Save what the panel sent; null or empty removes a value. A new Vercel token forgets the store address learnt before. */
export async function setStorage(p: StoragePatch, by: string) {
  const todo = Object.entries(p).filter(([k]) => k in K && k !== 'blobBase') as [Field, string | null][];
  for (const [k, v] of todo) if (v && !VALID[k]?.test(v.trim())) throw new StorageError(400, SAY[k] ?? 'server.invalid_value');
  if (todo.some(([k]) => k === 'blobToken')) todo.push(['blobBase', null]);
  await db.transaction(async (tx) => { for (const [k, v] of todo) {
    if (!v?.trim()) { await tx.delete(schema.systemSettings).where(eq(schema.systemSettings.key, K[k])); continue; }
    const value = SECRET.has(k) ? seal(v.trim()) : v.trim();
    await tx.insert(schema.systemSettings).values({ key: K[k], value, updatedBy: by }).onConflictDoUpdate({ target: schema.systemSettings.key, set: { value, updatedAt: new Date(), updatedBy: by } });
  } });
  const { redis } = await import('./redis'); cache = null; s3c = null; await redis.publish('ow:settings', '1');
  return todo.map(([k]) => k);
}
/** Try the chosen store the way uploads use it: write a small file, read it back through its address, delete it. One line per step. */
export async function testStorage() {
  const c = await storageCfg(); const steps: { key: string; ok: boolean; text: string }[] = [];
  if (c.driver === 'local') return [{ key: 'local', ok: true, text: 'server.storage_local' }];
  if (c.driver === 's3' && (!c.bucket || !c.accessKeyId || !c.secretAccessKey)) return [{ key: 'cfg', ok: false, text: 'server.storage_s3_needs' }];
  if (c.driver === 'vercel' && !c.blobToken) return [{ key: 'cfg', ok: false, text: 'server.storage_vercel_needs' }];
  const name = `test-${crypto.randomUUID()}.png`, png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='), (ch) => ch.charCodeAt(0));
  try { await save('chat', name, png); steps.push({ key: 'write', ok: true, text: 'server.storage_written' }); }
  catch (e) { return [{ key: 'write', ok: false, text: msg('server.storage_write_failed', (e as Error).message.slice(0, 200)) }]; }
  try { const l = await locate('chat', name); const url = l && 'url' in l ? l.url : null;
    const r = url ? await fetch(url, { signal: AbortSignal.timeout(10_000) }) : null;
    steps.push(r?.ok ? { key: 'read', ok: true, text: c.driver === 's3' && !c.publicUrl ? 'server.storage_read_signed' : 'server.storage_read_public' }
      : { key: 'read', ok: false, text: msg(c.driver === 's3' && c.publicUrl ? 'server.storage_read_failed_public' : 'server.storage_read_failed', r ? ` (${r.status})` : '') }); }
  catch (e) { steps.push({ key: 'read', ok: false, text: msg('server.storage_read_error', (e as Error).message.slice(0, 200)) }); }
  try { await remove('chat', name); steps.push({ key: 'delete', ok: true, text: 'server.storage_deleted' }); } catch (e) { steps.push({ key: 'delete', ok: false, text: msg('server.storage_delete_failed', (e as Error).message.slice(0, 200)) }); }
  return steps;
}
