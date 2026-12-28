// TURN: where viewers' and streaming servers' media meets. The addresses and the shared secret are set in the admin panel (the secret
// stored sealed, seal.ts), each falling back to .env. Credentials are TURN REST ones (coturn use-auth-secret): short-lived,
// HMAC-SHA1 of "expiry:user". The client is told to use relay only, so it never offers or learns a host/srflx candidate.
import { createHmac } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { db, schema } from './db';
import { env } from './env';
import { redis } from './redis';
import { open, seal } from './seal';
import { onForget } from './settings';

const S = schema.systemSettings;
const K = { urls: 'turn.urls', streamerUrls: 'turn.streamerUrls', secret: 'turn.secret' } as const;
type Field = keyof typeof K;
type Panel = { urls: string[]; streamerUrls: string[]; secret: string };
const split = (v: string) => [...new Set(v.split(/[\s,]+/).filter(Boolean))];

let cache: { at: number; v: Panel } | null = null;
onForget(() => { cache = null; });
/** What the panel holds; empty where .env applies. */
async function panel(): Promise<Panel> {
  if (cache && Date.now() - cache.at < 10_000) return cache.v;
  const rows = await db.select().from(S).where(inArray(S.key, Object.values(K))), m = new Map(rows.map((r) => [r.key, String(r.value ?? '')]));
  let secret = ''; try { secret = m.get(K.secret) ? open(m.get(K.secret)!) : ''; } catch { console.error('[turn] the stored TURN secret cannot be decrypted (DATA_KEY changed?)'); }
  const v = { urls: split(m.get(K.urls) ?? ''), streamerUrls: split(m.get(K.streamerUrls) ?? ''), secret }; cache = { at: Date.now(), v }; return v;
}
/** What is in force: the panel's values over .env's. */
export async function turnCfg() { const p = await panel(); return { urls: p.urls.length ? p.urls : env.turnUrls, streamerUrls: p.streamerUrls, secret: p.secret || env.turnSecret }; }

export async function iceServers(userId: string) {
  const c = await turnCfg(); if (!c.secret || !c.urls.length) return { iceServers: [], iceTransportPolicy: 'relay' };
  const username = `${Math.floor(Date.now() / 1000) + 6 * 3600}:${userId.slice(0, 8)}`;
  const credential = createHmac('sha1', c.secret).update(username).digest('base64');
  return { iceServers: [{ urls: c.urls, username, credential }], iceTransportPolicy: 'relay' };
}
/** For a streaming server: only what the panel sets. The rest it has in its own settings, where its addresses may differ on purpose. */
export async function streamerTurn() {
  const p = await panel(), urls = p.streamerUrls.length ? p.streamerUrls : p.urls;
  return { ...(urls.length ? { urls } : {}), ...(p.secret ? { secret: p.secret } : {}) };
}

// ---------- the panel (Süper Admin only) ----------
export class TurnError extends Error { constructor(public status: number, msg: string) { super(msg); } }
export async function turnAdmin() {
  const p = await panel(), c = await turnCfg();
  return { urls: p.urls, streamerUrls: p.streamerUrls, secret: { set: !!p.secret }, env: { urls: env.turnUrls, secret: !!env.turnSecret }, ready: !!c.secret && c.urls.length > 0 };
}
const URL_RE = /^turns?:([a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?|\[[0-9a-f:.]+\])(:([1-9]\d{0,4}))?(\?transport=(udp|tcp))?$/i;
// The secret travels in the server code between | signs and in coturn's command line: plain characters only.
const SECRET_RE = /^[A-Za-z0-9_\-+/=.~]{16,200}$/;
/** null or empty puts a value back to .env's. Open rooms learn the new values at once; their picture does not stop. */
export async function setTurn(p: Partial<Record<Field, string | null>>, by: string) {
  const todo: [Field, string][] = [];
  for (const k of Object.keys(K) as Field[]) { if (!(k in p)) continue; const v = (p[k] ?? '').trim();
    if (k === 'secret') { if (v && !SECRET_RE.test(v)) throw new TurnError(400, 'server.turn_bad_secret'); todo.push([k, v && seal(v)]); continue; }
    const urls = split(v); if (urls.length > 8 || urls.some((u) => !URL_RE.test(u) || Number(u.match(URL_RE)![4] ?? 1) > 65535)) throw new TurnError(400, 'server.turn_bad_address');
    todo.push([k, urls.join(',')]); }
  await db.transaction(async (t) => { for (const [k, value] of todo) {
    if (!value) await t.delete(S).where(eq(S.key, K[k]));
    else await t.insert(S).values({ key: K[k], value, updatedBy: by }).onConflictDoUpdate({ target: S.key, set: { value, updatedAt: new Date(), updatedBy: by } });
  } });
  cache = null; await redis.publish('ow:settings', '1');
}
/** What a new machine needs to join this site: `openparty code` in install.sh prints the same. A TURN server gets no streaming secret. */
export async function serverCode(kind: 'node' | 'turn') {
  const c = await turnCfg(); if (!c.secret) throw new TurnError(409, 'server.turn_no_secret');
  const urls = c.streamerUrls.length ? c.streamerUrls : c.urls; if (kind === 'node' && !urls.length) throw new TurnError(409, 'server.turn_no_address');
  return Buffer.from(['op1', kind === 'node' ? env.workerSecret : '', c.secret, urls.join(','), env.cookieDomain].join('|')).toString('base64');
}
