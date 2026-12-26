// Web Push: "Ada opened the room" and film night reminders on a phone or computer, also while the app is closed. Written against
// RFC 8291 (encryption) and RFC 8292 (who is sending), with no third-party package. The push service (Google, Mozilla, Apple or
// Microsoft, whichever made the browser) carries the message but cannot read it: only that browser has the key.
import { createCipheriv, createECDH, createHmac, createPrivateKey, generateKeyPairSync, hkdfSync, randomBytes, sign } from 'node:crypto';
import { and, desc, eq, inArray, ne, notInArray } from 'drizzle-orm';
import { db, schema } from './db';
import { env } from './env';
import { redis } from './redis';
import { open, seal } from './seal';

const P = schema.pushSubscriptions;
export type Kind = 'rooms' | 'nights';
type Text = { title: string; body: string };
type Msg = { tr: Text; en: Text; path: string; tag: string };
const b64 = (b: Uint8Array | Buffer) => Buffer.from(b).toString('base64url');

/** The addresses come from browsers, so only real push services are ever called. */
const SERVICES = [/^fcm\.googleapis\.com$/, /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/, /^([a-z0-9-]+\.)*push\.apple\.com$/, /^([a-z0-9-]+\.)*notify\.windows\.com$/];
export function goodEndpoint(s: string) { try { const u = new URL(s); return u.protocol === 'https:' && !u.port && !u.username && SERVICES.some((r) => r.test(u.hostname)); } catch { return false; } }
const point = (s: string) => { const b = Buffer.from(s, 'base64url'); return b.length === 65 && b[0] === 4; };
export const goodKeys = (p256dh: string, auth: string) => point(p256dh) && Buffer.from(auth, 'base64url').length === 16;

// ---------- the server's own key: made once, kept sealed beside the settings ----------
type Jwk = { x: string; y: string; d: string };
let mine: Promise<Jwk> | undefined;
const KEY = 'push.vapid', S = schema.systemSettings;
function vapid() {
  return (mine ??= (async () => {
    const made = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' }) as unknown as Jwk;
    await db.insert(S).values({ key: KEY, value: seal(JSON.stringify({ x: made.x, y: made.y, d: made.d })) }).onConflictDoNothing();  // two servers starting at once keep the first
    const [r] = await db.select().from(S).where(eq(S.key, KEY)); return JSON.parse(open(String(r.value))) as Jwk;
  })().catch((e) => { mine = undefined; throw e; }));
}
export const publicKey = async () => { const k = await vapid(); return b64(Buffer.concat([Buffer.from([4]), Buffer.from(k.x, 'base64url'), Buffer.from(k.y, 'base64url')])); };
const passes = new Map<string, { until: number; value: string }>();
async function pass(endpoint: string) {
  const aud = new URL(endpoint).origin, now = Math.floor(Date.now() / 1000), had = passes.get(aud); if (had && had.until > now + 600) return had.value;
  const k = await vapid(); const head = b64(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))), body = b64(Buffer.from(JSON.stringify({ aud, exp: now + 12 * 3600, sub: env.publicUrl })));
  const sig = sign('sha256', Buffer.from(`${head}.${body}`), { key: createPrivateKey({ key: { kty: 'EC', crv: 'P-256', ...k }, format: 'jwk' }), dsaEncoding: 'ieee-p1363' });
  const value = `vapid t=${head}.${body}.${b64(sig)}, k=${await publicKey()}`; passes.set(aud, { until: now + 12 * 3600, value }); return value;
}

/** RFC 8291, one record. The last argument is for the test only: the RFC's example has a fixed key and salt. */
export function encrypt(text: string, p256dh: string, auth: string, fixed?: { key: Buffer; salt: Buffer }) {
  const them = Buffer.from(p256dh, 'base64url'), us = createECDH('prime256v1'); if (fixed) us.setPrivateKey(fixed.key); else us.generateKeys();
  const pub = us.getPublicKey(), salt = fixed?.salt ?? randomBytes(16); const h = (ikm: Uint8Array, s: Uint8Array, info: Uint8Array | string, n: number) => Buffer.from(hkdfSync('sha256', ikm, s, info, n));
  const ikm = h(us.computeSecret(them), Buffer.from(auth, 'base64url'), Buffer.concat([Buffer.from('WebPush: info\0'), them, pub]), 32);
  const c = createCipheriv('aes-128-gcm', h(ikm, salt, 'Content-Encoding: aes128gcm\0', 16), h(ikm, salt, 'Content-Encoding: nonce\0', 12));
  const size = Buffer.alloc(4); size.writeUInt32BE(4096);
  return Buffer.concat([salt, size, Buffer.from([pub.length]), pub, c.update(text, 'utf8'), c.update(Buffer.from([2])), c.final(), c.getAuthTag()]);
}

// ---------- devices ----------
export async function subscribe(uid: string, sid: string, v: { endpoint: string; p256dh: string; auth: string; lang: string; rooms: boolean; nights: boolean }) {
  const row = { userId: uid, sessionId: sid, p256dh: v.p256dh, auth: v.auth, lang: v.lang, rooms: v.rooms, nights: v.nights };
  await db.insert(P).values({ endpoint: v.endpoint, ...row }).onConflictDoUpdate({ target: P.endpoint, set: row });
  const keep = await db.select({ e: P.endpoint }).from(P).where(eq(P.userId, uid)).orderBy(desc(P.createdAt)).limit(10);
  await db.delete(P).where(and(eq(P.userId, uid), notInArray(P.endpoint, keep.map((x) => x.e)), ne(P.endpoint, v.endpoint)));
}
export const subscribed = async (uid: string, endpoint: string) => (await db.select({ rooms: P.rooms, nights: P.nights }).from(P).where(and(eq(P.userId, uid), eq(P.endpoint, endpoint))))[0] ?? null;
export const unsubscribe = (uid: string, endpoint: string) => db.delete(P).where(and(eq(P.userId, uid), eq(P.endpoint, endpoint)));

/** Sends to every device of these people that wants this kind; null means whatever they chose (the test message). Returns who got it. */
export async function push(people: string[], kind: Kind | null, m: Msg): Promise<Set<string>> {
  const got = new Set<string>(); if (!people.length) return got;
  const rows = await db.select().from(P).where(and(inArray(P.userId, people), kind ? eq(P[kind], true) : undefined));
  const one = async (r: (typeof rows)[number]) => {
    try {
      const t = r.lang === 'tr' ? m.tr : m.en;
      const res = await fetch(r.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000), body: encrypt(JSON.stringify({ ...t, path: m.path, tag: m.tag }), r.p256dh, r.auth),
        // Old news is worse than none: a phone that was off for an hour does not hear that a room opened.
        headers: { authorization: await pass(r.endpoint), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '3600', urgency: 'high', topic: createHmac('sha256', 'topic').update(m.tag).digest('base64url').slice(0, 32) } });
      if (res.ok) got.add(r.userId);
      else if (res.status === 404 || res.status === 410) await db.delete(P).where(eq(P.endpoint, r.endpoint));  // the browser took it back
      else console.warn('[push]', new URL(r.endpoint).hostname, res.status);
    } catch (e) { console.warn('[push]', (e as Error).message); }
  };
  for (let i = 0; i < rows.length; i += 20) await Promise.all(rows.slice(i, i + 20).map(one));
  return got;
}
const members = async (room: string) => (await db.select({ id: schema.roomMembers.userId }).from(schema.roomMembers).where(and(eq(schema.roomMembers.roomId, room), eq(schema.roomMembers.banned, false))).limit(500)).map((x) => x.id);

/** Someone started the room's browser: its members who are not there hear about it, at most once in three hours. */
export async function roomOpened(room: { id: string; name: string }, by: string) {
  const people = (await members(room.id)).filter((x) => x !== by); if (!people.length) return;
  const where = await redis.mget(...people.map((x) => `ow:where:${x}`)); const away = people.filter((_, i) => where[i] !== room.id); if (!away.length) return;
  if (!(await redis.set(`ow:push:open:${room.id}`, '1', 'EX', 3 * 3600, 'NX'))) return;
  const [who] = await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, by)); if (!who) return;
  await push(away, 'rooms', { tr: { title: room.name, body: `${who.name} odayı açtı, gel!` }, en: { title: room.name, body: `${who.name} opened the room. Come on in!` }, path: `/r/${room.id}`, tag: `room-${room.id}` });
}
/** A film night was planned or moved. The day is left to the app: only the reader's own clock knows their time zone. */
export async function nightPlanned(room: { id: string; name: string }, by: { id: string; name: string }, title: string, moved: boolean) {
  await push((await members(room.id)).filter((x) => x !== by.id), 'nights', { path: `/r/${room.id}`, tag: `night-${room.id}`,
    tr: { title, body: moved ? `${by.name} saati değiştirdi. Yeni saate uyuyor musun?` : `${by.name}, ${room.name} odasında film gecesi planladı. Geliyor musun?` },
    en: { title, body: moved ? `${by.name} changed the time. Does it still work for you?` : `${by.name} planned a film night in ${room.name}. Are you in?` } });
}
export const nightSoon = (room: { id: string; name: string }, people: string[], title: string) => push(people, 'nights', { path: `/r/${room.id}`, tag: `night-${room.id}`,
  tr: { title: `${title} bir saat sonra`, body: `${room.name} odasında görüşürüz.` }, en: { title: `${title} starts in an hour`, body: `See you in ${room.name}.` } });
export const tryOut = (uid: string) => push([uid], null, { path: '/settings/preferences', tag: 'test', tr: { title: 'Bildirimler açık', body: 'Bir arkadaşın odayı açınca böyle haber vereceğiz.' }, en: { title: 'Notifications are on', body: 'This is how you will hear when a friend opens a room.' } });
