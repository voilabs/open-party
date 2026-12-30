// The desktop app (apps/desktop): linking it to an account, and lending the owner's own internet connection to their room.
// The app is signed in like a browser: a session of its own, listed with the others and ended like them. Beside it, it holds a
// token for the tunnel that opens nothing but /api/desktop/*, tied to that session: when the session ends, so does the token.
import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { ServerWebSocket } from 'bun';
import { db, schema } from './db';
import { env } from './env';
import { redis } from './redis';
import { allow } from './ratelimit';
import { roomAccess } from './access';
import { roomHas } from './plans';
import { hasAccepted } from './legal';
import { mustVerify } from './mail';
import { getSession, publish } from './sessions';
import { getWorker, torOnly } from './workers';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

// ---------- linking ----------
// The app shows a code, the person confirms it on the site where they are signed in, the app collects its token.
// The secret stays in the app, so a code seen over a shoulder is worth nothing.
const LINK = (code: string) => `ow:dlink:${code}`, LINK_TTL = 600;
/** `full`: the app also asks to be signed in; apps from before 0.2 only link for the tunnel. */
type Link = { secret: string; device: string; full?: boolean; user?: string };
const nameOf = (device: string) => device.replace(/[^\p{L}\p{N} ._()'-]/gu, '').trim().slice(0, 40) || 'Open Party';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const tidy = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');
const pretty = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;

export async function startLink(device: string, full = false) {
  const code = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(''), secret = randomBytes(32).toString('base64url');
  await redis.set(LINK(code), JSON.stringify({ secret: sha(secret), device: nameOf(device), full } satisfies Link), 'EX', LINK_TTL);
  return { code: pretty(code), secret, url: `${env.publicUrl}/link?code=${pretty(code)}`, expiresIn: LINK_TTL };
}
const readLink = async (code: string): Promise<Link | null> => JSON.parse((await redis.get(LINK(tidy(code)))) || 'null');
/** What the confirm page shows. */
export async function linkInfo(code: string) { const l = await readLink(code); return l && !l.user ? { device: l.device, code: pretty(tidy(code)), full: !!l.full } : null; }
export async function approveLink(code: string, userId: string) {
  // One step in Redis: a code is confirmed once, by one account.
  return (await redis.eval(`local v = redis.call('get', KEYS[1]) if not v then return 0 end local l = cjson.decode(v) if l.user then return 0 end
    l.user = ARGV[1] redis.call('set', KEYS[1], cjson.encode(l), 'KEEPTTL') return 1`, 1, LINK(tidy(code)), userId)) === 1;
}
/** null = unknown or expired, 'wait' = not confirmed yet. */
export async function collectToken(code: string, secret: string, req: Headers): Promise<null | 'wait' | { token: string; cookie?: string }> {
  const l = await readLink(code); if (!l || l.secret !== sha(secret)) return null;
  if (!l.user) return 'wait';
  if (!(await redis.del(LINK(tidy(code))))) return null;  // collected already
  if (!l.full) return { token: await addDevice(l.user, l.device) };
  const [u] = await db.select({ banned: schema.user.banned }).from(schema.user).where(eq(schema.user.id, l.user)); if (!u || u.banned) return null;
  const ctx = await (await import('./auth')).auth.$context;
  const s = await ctx.internalAdapter.createSession(l.user, false, { userAgent: req.get('user-agent')?.slice(0, 200) ?? '', ipAddress: req.get('x-real-ip') ?? '' });
  // The same signed cookie a browser gets when it signs in.
  const signed = `${s.token}.${createHmac('sha256', ctx.secret).update(s.token).digest('base64')}`;
  return { token: await addDevice(l.user, l.device, s.id), cookie: `${ctx.authCookies.sessionToken.name}=${encodeURIComponent(signed)}` };
}
async function addDevice(userId: string, name: string, sessionId: string | null = null) {
  const token = `opd_${randomBytes(32).toString('base64url')}`;
  if (sessionId) await db.delete(schema.desktopDevices).where(eq(schema.desktopDevices.sessionId, sessionId));  // one token per sign-in
  await db.insert(schema.desktopDevices).values({ userId, name, tokenHash: sha(token), sessionId });
  return token;
}
/** An app that signed in with a password gets its tunnel token here, tied to the session it asks with. */
export const deviceToken = async (userId: string, sessionId: string, device: string) => ({ token: await addDevice(userId, nameOf(device), sessionId) });

// ---------- the linked app ----------
export type Device = { id: string; user: { id: string; name: string; image: string | null } };
export async function deviceOf(headers: Headers): Promise<Device | null> {
  const t = headers.get('authorization')?.match(/^Bearer (opd_[\w-]{43})$/)?.[1]; if (!t) return null;
  const [d] = await db.select({ id: schema.desktopDevices.id, seen: schema.desktopDevices.lastSeenAt, uid: schema.user.id, name: schema.user.name, image: schema.user.image, banned: schema.user.banned })
    .from(schema.desktopDevices).innerJoin(schema.user, eq(schema.user.id, schema.desktopDevices.userId)).where(eq(schema.desktopDevices.tokenHash, sha(t)));
  if (!d || d.banned) return null;
  if (Date.now() - +d.seen > 60_000) await db.update(schema.desktopDevices).set({ lastSeenAt: new Date() }).where(eq(schema.desktopDevices.id, d.id));
  return { id: d.id, user: { id: d.uid, name: d.name, image: d.image } };
}
export const devicesOf = (uid: string) => db.select({ id: schema.desktopDevices.id, name: schema.desktopDevices.name, createdAt: schema.desktopDevices.createdAt, lastSeenAt: schema.desktopDevices.lastSeenAt })
  .from(schema.desktopDevices).where(eq(schema.desktopDevices.userId, uid)).orderBy(desc(schema.desktopDevices.lastSeenAt));
/** Removing the app ends its session too, through the auth library: it keeps a copy of every session in Redis. */
export async function dropDevice(uid: string, id: string) {
  const [d] = await db.delete(schema.desktopDevices).where(and(eq(schema.desktopDevices.userId, uid), eq(schema.desktopDevices.id, id))).returning({ session: schema.desktopDevices.sessionId });
  if (!d?.session) return;
  const [s] = await db.select({ token: schema.session.token }).from(schema.session).where(eq(schema.session.id, d.session));
  if (s) await (await (await import('./auth')).auth.$context).internalAdapter.deleteSession(s.token);
}
/** A new password signs the apps out too. */
export const dropDevices = (uid: string) => db.delete(schema.desktopDevices).where(eq(schema.desktopDevices.userId, uid));

export async function desktopRooms(uid: string) {
  const mine = await db.select().from(schema.rooms).where(and(eq(schema.rooms.ownerId, uid), isNull(schema.rooms.endedAt))).orderBy(desc(schema.rooms.updatedAt)).limit(50);
  return Promise.all(mine.map(async (r) => { const s = await getSession(r.id);
    return { id: r.id, name: r.name, visibility: r.visibility, live: !!s, viewers: s ? await redis.zcard(`ow:viewers:${r.id}`) : 0, url: `${env.publicUrl}/r/${r.id}` }; }));
}

// ---------- the tunnel ----------
// app  ⇄  this server  ⇄  the room's worker. This server only passes the messages on (worker/relay.ts says what they are);
// what is inside is the sites' own encryption, and neither addresses nor content are logged.
const HOME = (room: string) => `ow:home:${room}`, HOME_TTL = 30;
export type Home = { id: string; name: string; since: number };
/** Whose connection the room's browser uses, for everyone in the room. */
export async function homeOf(room: string): Promise<Home | null> { const h = JSON.parse((await redis.get(HOME(room))) || 'null'); return h && { id: h.id, name: h.name, since: h.since }; }
/** Taken back from the site: the tunnel sees within two seconds that the entry is no longer its own. */
export async function stopHome(room: string) { if (await redis.del(HOME(room))) await publish(room, { t: 'home', home: null }); }

export type TunnelSock = { tunnel: { key: string; room: string; device: Device; worker?: WebSocket; timer?: ReturnType<typeof setInterval>; linking?: boolean; on?: boolean; said?: string; ticks: number; over?: boolean } };
type WS = ServerWebSocket<TunnelSock>;

/** Why this room may not use this account's connection right now, or null. */
async function refusal(room: string, uid: string): Promise<string | null> {
  const a = await roomAccess(room, uid); if (!a?.isOwner) return 'not_owner';
  if (a.room.visibility !== 'private') return 'public_room';  // strangers would be browsing from this person's address
  if (!(await roomHas(uid, 'homenet'))) return 'off';
  if (torOnly((await getSession(room))?.browser)) return 'tor_browser';  // it goes out through Tor whatever is lent
  return null;
}
export async function upgradeTunnel(req: Request, srv: { upgrade(r: Request, o: { data: TunnelSock }): boolean }) {
  if (req.headers.get('origin')) return new Response('bad origin', { status: 403 });  // the app sends none: no web page may open this
  const device = await deviceOf(req.headers); if (!device) return new Response('unauthorized', { status: 401 });
  if (!(await allow(`tunnel:${device.user.id}`, 30, 60))) return new Response('slow down', { status: 429 });
  if (await mustVerify(device.user)) return new Response('verify', { status: 403 });
  if (!(await hasAccepted(device.user.id))) return new Response('terms', { status: 403 });
  const room = new URL(req.url).searchParams.get('room') ?? '';
  const no = await refusal(room, device.user.id); if (no) return new Response(no, { status: 403 });
  return srv.upgrade(req, { data: { tunnel: { key: crypto.randomUUID(), room, device, ticks: 0 } } }) ? undefined : new Response('upgrade failed', { status: 400 });
}
const say = (ws: WS, state: 'waiting' | 'on') => { if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'state', state })); };
/** Closing codes the app knows: 4001 ended for good (the reason says why), anything else means try again. */
const finish = (ws: WS, why: string) => { ws.data.tunnel.over = true; ws.close(4001, why); };

/** Connects the running browser's worker; until there is one the app waits. */
async function linkWorker(ws: WS) {
  const T = ws.data.tunnel; if (T.worker || T.linking || T.over) return; T.linking = true;
  try {
    const s = await getSession(T.room), w = s && await getWorker(s.worker); if (!w) return;
    const up = new WebSocket(`${w.browserUrl.replace(/^http/, 'ws')}/sessions/${T.room}/tunnel`, { headers: { 'x-worker-secret': process.env.WORKER_SECRET || '' } } as any);
    up.binaryType = 'arraybuffer';
    const ok = await new Promise<boolean>((r) => { const t = setTimeout(() => r(false), 5000); up.onopen = () => { clearTimeout(t); r(true); }; up.onerror = up.onclose = () => { clearTimeout(t); r(false); }; });
    if (!ok || ws.readyState !== 1 || T.over) return void up.close(4000, 'over');
    T.worker = up; T.on = true;
    up.onmessage = (e) => { if (typeof e.data !== 'string' && ws.readyState === 1 && ws.send(new Uint8Array(e.data)) === 0) ws.close(1013, 'overflow'); };
    // The browser stopped, or its server went away: every stream is gone, so the app starts over with the next one.
    up.onclose = () => { if (T.worker !== up) return; T.worker = undefined; T.on = false; say(ws, 'waiting'); };
    say(ws, 'on');
  } finally { T.linking = false; }
}
const KEEP = `if redis.call('get', KEYS[1]) == ARGV[1] then redis.call('expire', KEYS[1], ${HOME_TTL}) return 1 end return 0`;
const RELEASE = `if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0`;
const entry = (T: TunnelSock['tunnel'], since: number) => JSON.stringify({ key: T.key, id: T.device.user.id, name: T.device.user.name, since });

export const tunnelHandlers = {
  async open(ws: WS) {
    const T = ws.data.tunnel, mine = entry(T, Date.now()); T.said = mine;
    await redis.set(HOME(T.room), mine, 'EX', HOME_TTL);  // the newest one wins; an older tunnel notices and ends
    if (ws.readyState !== 1) return void redis.eval(RELEASE, 1, HOME(T.room), mine);
    await publish(T.room, { t: 'home', home: await homeOf(T.room) });
    say(ws, 'waiting'); void linkWorker(ws).catch(() => {});
    T.timer = setInterval(async () => { try {
      if ((await redis.eval(KEEP, 1, HOME(T.room), mine)) !== 1) return finish(ws, (await refusal(T.room, T.device.user.id)) ?? 'stopped');
      if (++T.ticks % 5 === 0) {
        const no = await refusal(T.room, T.device.user.id); if (no) return finish(ws, no);
        const [d] = await db.select({ banned: schema.user.banned }).from(schema.desktopDevices).innerJoin(schema.user, eq(schema.user.id, schema.desktopDevices.userId)).where(eq(schema.desktopDevices.id, T.device.id));
        if (!d || d.banned) return finish(ws, 'signed_out');
        say(ws, T.on ? 'on' : 'waiting');  // also tells the app that the line is alive
      }
      await linkWorker(ws);
    } catch (e) { console.warn('[tunnel]', (e as Error).message); } }, 2000);
  },
  message(ws: WS, m: string | Buffer) {
    const T = ws.data.tunnel;
    if (typeof m === 'string') { if (m === 'bye') { T.over = true; ws.close(1000, 'bye'); } return; }
    if (T.worker?.readyState === WebSocket.OPEN) T.worker.send(m);
  },
  async close(ws: WS) {
    const T = ws.data.tunnel; clearInterval(T.timer);
    // Taken back on purpose: the room returns to Tor at once. Dropped: the worker holds everything for a moment first.
    const up = T.worker; T.worker = undefined;
    if (T.over && up?.readyState === WebSocket.OPEN) { up.send('bye'); setTimeout(() => up.close(4000, 'closed'), 1000); }  // the worker closes; a close right behind the word would swallow it
    else up?.close(T.over ? 4000 : 4002, 'closed');
    if (T.said && (await redis.eval(RELEASE, 1, HOME(T.room), T.said)) === 1) await publish(T.room, { t: 'home', home: null });
  },
};
