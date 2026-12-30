// Room WebSocket hub: authenticated (session cookie) and authorised (room membership checked against
// the database) before upgrade. Relays WebRTC signalling to the streaming engine, gates input on the
// control permission, and fans room events out across replicas over Redis pub/sub.
import type { Server, ServerWebSocket } from 'bun';
import { and, eq, desc, isNull } from 'drizzle-orm';
import { db, schema } from './db';
import { env } from './env';
import { withReplies } from './chat';
import { cleanMedia, dropMedia } from './media';
import { getUser } from './auth';
import { roomAccess, addMember, type Access } from './access';
import { redis, sub } from './redis';
import { forgetSettings, getSettings, has, type Feature } from './settings';
import { forgetPlan, hasRole, ownerLimits, roomHas } from './plans';
import { ensureSession, keepTz, getSession, publish, feed, readFeed, touch, viewerBeat, viewerGone, SessionError, recover, roomView } from './sessions';
import { toStreamer, setStreamHandler } from './streamlink';
import { resolveInput } from './netguard';
import { allow, bucket } from './ratelimit';
import { nightOf } from './nights';
import { iceServers } from './turn';
import { hasAccepted } from './legal';
import { mustVerify } from './mail';
import { logAdmin, reviewable } from './admin';
import { WHERE, WHERE_TTL } from './friends';
import { homeOf } from './desktop';
import { cleanSignal, inVoice, relayOnly, relayOnlySdp, voiceBeat, voiceFace, voiceJoin, voiceLeave, voiceList, voicePublish, voiceStale, voiceState, voiceView } from './voice';

type U = { id: string; name: string; image: string | null; username?: string | null; role?: string };
export type SockData = { review?: boolean; leaseUntil?: number; tz?: string; busyAt?: number; presAt?: number; presChecked?: number; id: string; user: U; roomId: string; acc: Access; peer?: string; gen?: number; mode?: 'webrtc' | 'ws'; input: () => boolean; cursor: () => boolean; color: string };
type WS = ServerWebSocket<SockData>;

const byRoom = new Map<string, Set<WS>>();
const byPeer = new Map<string, WS>();
const byId = new Map<string, WS>();
const COLORS = ['#4F97C8', '#E5484D', '#3E63DD', '#F76B15', '#8E4EC6', '#FFC53D', '#30A46C', '#D6409F'];
const send = (ws: WS, m: object) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
const local = (room: string) => byRoom.get(room) ?? new Set<WS>();
const fallbackCount = (room: string) => [...local(room)].filter((w) => w.data.mode === 'ws').length;
const PRES = (room: string) => `ow:presence:${room}`;
// "Hazır mıyız?" check: one per room, in Redis so every replica sees the same answers.
const READY = (room: string) => `ow:ready:${room}`;
const READY_ANSWER = `local v = redis.call('get', KEYS[1]) if not v then return nil end local st = cjson.decode(v)
if st.id ~= ARGV[1] or st.countdownAt ~= cjson.null and st.countdownAt or tonumber(ARGV[5]) > st.deadline then return nil end
local member = false for _, p in ipairs(st.participants) do if p.id == ARGV[2] then member = true end end if not member then return nil end
st.answers[ARGV[2]] = ARGV[3]
local all = true for _, p in ipairs(st.participants) do if st.answers[p.id] ~= 'ready' then all = false end end
if all then st.countdownAt = tonumber(ARGV[4]) end
local out = cjson.encode(st) redis.call('set', KEYS[1], out, 'KEEPTTL') return out`;
const publishReady = (room: string, st: any) => publish(room, { t: 'ready-state', state: st });

export async function upgrade(req: Request, srv: Server<SockData>, roomId: string) {
  const user = await getUser(req.headers);
  if (!user) return new Response('unauthorized', { status: 401 });
  const origin = req.headers.get('origin'); const pub = env.publicUrl;
  if (origin && origin !== pub) return new Response('bad origin', { status: 403 });  // cross-site WebSocket hijacking
  if (await mustVerify(user)) return new Response('verify', { status: 403 });
  if (!(await hasAccepted(user.id))) return new Response('terms', { status: 403 });
  if (!(await allow(`ws:${user.id}`, 30, 60))) return new Response('slow down', { status: 429 });
  if (user.role !== 'admin' && !(await hasRole(user.id))) return new Response('no role', { status: 403 });
  // An admin looking into a reported room: no membership, no presence, nothing sent but what watching needs.
  if (new URL(req.url).searchParams.get('review') === '1') {
    if (user.role !== 'admin') return new Response('forbidden', { status: 403 });
    const room = await reviewable(roomId); if (!room) return new Response('not found', { status: 404 });
    // One log line per admin and room every 10 minutes, not one per reconnect.
    // Unrecorded, no look: if the log cannot be written the review does not open (and the next try writes it again).
    if (await redis.set(`ow:reviewlog:${roomId}:${user.id}`, '1', 'EX', 600, 'NX')) try { await logAdmin(user.id, 'room.review', roomId); } catch (e) { console.error('[admin log]', (e as Error).message); await redis.del(`ow:reviewlog:${roomId}:${user.id}`); return new Response('log unavailable', { status: 503 }); }
    const acc: Access = { room, member: null, isOwner: false, isMod: false, canControl: false, isAdmin: true };
    const data: SockData = { id: crypto.randomUUID(), review: true, user: { id: user.id, name: user.name, image: user.image ?? null, username: (user as any).username, role: user.role }, roomId, acc,
      input: bucket(0, 0), cursor: bucket(0, 0), color: '#888888' };
    return srv.upgrade(req, { data }) ? undefined : new Response('upgrade failed', { status: 400 });
  }
  let acc = await roomAccess(roomId, user.id, user.role === 'admin');
  if (!acc) return new Response('not found', { status: 404 });
  if (!acc.member && !acc.isOwner) {
    // Public rooms without a password can be joined directly; everything else needs an invite or the join endpoint.
    if (acc.room.visibility !== 'public' || acc.room.passwordHash) return new Response('forbidden', { status: 403 });
    try {  // re-checked on the locked row: a concurrent switch to private / password-protected wins
      await addMember(acc.room, user.id, undefined, async (cur) => { if (cur.visibility !== 'public' || cur.passwordHash) throw new Error('forbidden'); });
    } catch (e) { return new Response(String((e as Error).message), { status: 403 }); }
    const again = await roomAccess(roomId, user.id); if (!again) return new Response('not found', { status: 404 }); acc = again;
  }
  const id = crypto.randomUUID(), tz = new URL(req.url).searchParams.get('tz')?.slice(0, 64) || undefined;  // checked by the worker
  const data: SockData = { id, tz, user: { id: user.id, name: user.name, image: user.image ?? null, username: (user as any).username, role: user.role }, roomId, acc,
    input: bucket(400, 800), cursor: bucket(25, 25), color: COLORS[parseInt(user.id.replace(/\W/g, '').slice(-4), 36) % COLORS.length] };
  return srv.upgrade(req, { data }) ? undefined : new Response('upgrade failed', { status: 400 });
}

/** Messages that belong to a feature the admin can switch off. Ending something that is already running stays possible. */
const NEEDS: Record<string, Feature> = { chat: 'chat', 'chat-pin': 'chat', 'chat-del': 'chat', react: 'reactions', 'q-add': 'queue', 'q-vote': 'queue', 'q-play': 'queue', 'poll-create': 'polls', 'poll-vote': 'polls', 'wheel-spin': 'polls', 'break-start': 'breaks', 'break-extend': 'breaks', 'ping-point': 'pointer', copy: 'clipboard', paste: 'clipboard', 'vc-join': 'voice', 'vc-state': 'voice', 'vc-signal': 'voice' };
type QItem = { id: string; url: string; by: string; byName: string; votes: string[]; at: number };
const QK = (room: string) => `ow:queue:${room}`;
async function readQueue(room: string): Promise<QItem[]> { return JSON.parse((await redis.get(QK(room))) || '[]'); }
async function saveQueue(room: string, q: QItem[]) {
  q.sort((a, b) => b.votes.length - a.votes.length || a.at - b.at);
  await redis.set(QK(room), JSON.stringify(q), 'EX', 86400); await publish(room, { t: 'queue', items: q });
}
const SOUNDS = ['clap', 'drums', 'horn', 'trombone', 'ding', 'boing', 'crickets', 'suspense'];
const REACTIONS = ['👍', '😂', '❤️', '🔥', '😮', '👏', '🎉', '😢'];
// Returns {holder, previous}. Redis is the only record of who drove last, so a handoff is noticed on every replica.
// KEYS[2] remembers the last driver beyond the lease, so a lease that simply lapsed still triggers a release on handoff.
const LEASE = "local h = redis.call('get', KEYS[1]) if (not h) or h == ARGV[1] or ARGV[3] == '1' then local p = redis.call('get', KEYS[2]) or '' redis.call('set', KEYS[1], ARGV[1], 'PX', ARGV[2]) redis.call('set', KEYS[2], ARGV[1], 'EX', 86400) return {ARGV[1], p} end return {h, h}";
// Cleanup when a driver leaves or loses permission: the live lease AND the last-driver marker count, because a key held
// down without further input outlives the 2.5 s lease. ARGV[1] is "user|socket" (one tab) or "user|" (every tab).
const FORGET = "local hit = 0 for _, k in ipairs(KEYS) do local h = redis.call('get', k) if h and string.sub(h, 1, #ARGV[1]) == ARGV[1] then redis.call('del', k) hit = 1 end end return hit";
async function forgetDriver(room: string, prefix: string) {
  if (!(await redis.eval(FORGET, 2, `ow:drv:${room}`, `ow:drvlast:${room}`, prefix))) return;
  const s = await getSession(room); if (!s) return;
  // Nobody steers any more: the pointer leaves the picture (park). When the seat went to someone else it stays for them.
  const seat = await redis.get(`ow:hold:${room}`);
  toStreamer(s.worker, room, { op: 'release', park: !seat || seat === prefix.split('|')[0] });
}
const DROP = "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0";
/** Take (or keep) the driver lease; lifts the previous driver's held keys on handoff. False = someone else drives. */
async function takeLease(ws: WS, worker?: string) {
  const { roomId, user, acc } = ws.data;
  // The lease is per socket (user|socket): two tabs of one user are two drivers, and closing one never drops the other's keys.
  const me = `${user.id}|${ws.data.id}`;
  const [got, prev] = await redis.eval(LEASE, 2, `ow:drv:${roomId}`, `ow:drvlast:${roomId}`, me, '2500', '1') as [string, string];
  if (got !== me) { if (Date.now() - (ws.data.busyAt || 0) > 3000) { ws.data.busyAt = Date.now(); send(ws, { t: 'busy', id: got.split('|')[0] }); } return false; }
  if (prev && prev !== me && worker) toStreamer(worker, roomId, { op: 'release' });
  return true;
}
/** Queue edits are read-modify-write: serialize them per room so concurrent votes and removals don't overwrite each other. */
// Polls: one per room. Votes are stored per user but only counts are ever broadcast.
type Poll = { id: string; q: string; opts: string[]; by: string; byName: string; deadline: number; closed: boolean; votes: Record<string, number> };
const PK = (room: string) => `ow:poll:${room}`;
const readPoll = async (room: string): Promise<Poll | null> => JSON.parse((await redis.get(PK(room))) || 'null');
const pollView = (p: Poll | null) => p && { by: p.by, id: p.id, q: p.q, opts: p.opts, byName: p.byName, deadline: p.deadline, closed: p.closed || Date.now() >= p.deadline,
  counts: p.opts.map((_, i) => Object.values(p.votes).filter((v) => v === i).length), total: Object.keys(p.votes).length };
async function savePoll(room: string, p: Poll) { await redis.set(PK(room), JSON.stringify(p), 'PX', Math.max(1000, p.deadline - Date.now()) + 60_000); await publish(room, { t: 'poll', now: Date.now(), poll: pollView(p) }); }
// Wheel: a moderator spins, the server draws the result (never a client), and every screen plays the same spin landing on it.
type Wheel = { id: string; opts: string[]; by: string; byName: string; at: number; dur: number; result: number };
const WK = (room: string) => `ow:wheel:${room}`;
const WHEEL_MS = 5500;
async function withQueue<T>(room: string, fn: () => Promise<T>, name = 'q'): Promise<T | undefined> {
  const k = `ow:${name}lock:${room}`, t = crypto.randomUUID();
  for (let i = 0; i < 120; i++) { if (await redis.set(k, t, 'PX', 3000, 'NX')) { try { return await fn(); } finally { await redis.eval(DROP, 1, k, t); } } await Bun.sleep(25); }
  console.warn(`[queue] lock busy for ${room}, dropped an edit`);
}
const drivers = new Map<string, { id: string; at: number }>();
/** Keep the shared member list in step with a permission change: each replica rewrites the entries of its own sockets. */
// Field-level presence update inside Redis, so a heartbeat and a permission change never overwrite each other.
const PRES_PATCH = "local v = redis.call('hget', KEYS[1], ARGV[1]) if not v then return 0 end local p = cjson.decode(v) for k, x in pairs(cjson.decode(ARGV[2])) do p[k] = x end redis.call('hset', KEYS[1], ARGV[1], cjson.encode(p)) return 1";
const presPatch = (room: string, sock: string, patch: object) => redis.eval(PRES_PATCH, 1, PRES(room), sock, JSON.stringify(patch)) as Promise<number>;
const presEntry = (w: WS) => JSON.stringify({ id: w.data.user.id, name: w.data.user.name, image: w.data.user.image, username: w.data.user.username, color: w.data.color,
  role: w.data.acc.isOwner ? 'owner' : w.data.acc.isMod ? 'moderator' : 'member', canControl: w.data.acc.canControl, rtt: (w.data as any).rtt ?? null, at: Date.now() });
async function patchPresence(room: string, socks: Iterable<WS>, userId: string, patch: Record<string, unknown>) {
  let n = 0;
  for (const w of socks) if (w.data.user.id === userId) n += await presPatch(room, w.data.id, patch);
  if (n) await presence(room);
}
async function liveTabs(room: string, userId: string) {
  return Object.values(await redis.hgetall(PRES(room))).filter((v) => { const p = JSON.parse(v); return p.id === userId && Date.now() - (p.at || 0) < 60_000; }).length;
}
async function presence(room: string) {
  const all = await redis.hgetall(PRES(room));
  const seen = new Map<string, any>();
  // Entries carry a heartbeat: sockets of a replica that died without closing them age out instead of lingering forever.
  const stale: string[] = [];
  for (const [k, v] of Object.entries(all)) { const p = JSON.parse(v); if (Date.now() - (p.at || 0) > 60_000) { stale.push(k); continue; } delete p.at; seen.set(p.id, p); }
  // Delete only entries that are still stale right now: a heartbeat that landed after our snapshot keeps its entry.
  if (stale.length) await redis.eval("local cut = tonumber(ARGV[1]) for _, f in ipairs(ARGV) do if _ > 1 then local v = redis.call('hget', KEYS[1], f) if v and (tonumber(cjson.decode(v).at) or 0) < cut then redis.call('hdel', KEYS[1], f) end end end return 0", 1, PRES(room), String(Date.now() - 60_000), ...stale);
  await publish(room, { t: 'presence', members: [...seen.values()] });
}

async function beginStream(ws: WS) {
  // Negotiations can overlap (mode switch, reconnect): each continuation checks it is still the latest one for a live socket.
  const gen = ws.data.gen = (ws.data.gen || 0) + 1; const stale = () => ws.data.gen !== gen || !local(ws.data.roomId).has(ws);
  const s = await getSession(ws.data.roomId); if (!s || stale()) return;
  if (ws.data.peer) { toStreamer(s.worker, ws.data.roomId, { op: 'remove', peer: ws.data.peer }); byPeer.delete(ws.data.peer); }
  if (ws.data.mode === 'ws') {
    // A late joiner missed the pipeline's 'ready': give it the codec before any frame so it decodes the right format.
    const st = await redis.hgetall(`ow:stats:${ws.data.roomId}`); if (stale()) return; if (st.codec) send(ws, { t: 'stream', codec: st.codec, width: +st.width, height: +st.height });
    ws.data.peer = undefined; toStreamer(s.worker, ws.data.roomId, { op: 'fallback', n: fallbackCount(ws.data.roomId) }); return; }
  toStreamer(s.worker, ws.data.roomId, { op: 'fallback', n: fallbackCount(ws.data.roomId) });  // this socket may have just left WS mode
  const peer = `${ws.data.id}.${crypto.randomUUID()}`;
  ws.data.peer = peer; byPeer.set(peer, ws);
  toStreamer(s.worker, ws.data.roomId, { op: 'add', peer });
}

async function startOrJoin(ws: WS) {
  // Only the owner and moderators start the browser; everyone else waits for one of them (or joins a running one).
  if (!ws.data.acc.isMod && !(await getSession(ws.data.roomId))) return send(ws, { t: 'session', state: 'error', code: 'waiting', reason: 'server.the_room_owner_or_a' });
  send(ws, { t: 'session', state: 'starting' });
  if (ws.data.tz && !(await getSession(ws.data.roomId))) await keepTz(ws.data.roomId, ws.data.tz).catch(() => {});
  try { await ensureSession(ws.data.roomId, ws.data.user.id); send(ws, { t: 'session', state: 'running' }); }
  catch (e) { send(ws, { t: 'session', state: 'error', code: e instanceof SessionError ? e.code : 'error', reason: (e as Error).message }); }
}

/** Start a ready check in a room on behalf of byId (a moderator, or the one who scheduled it). */
async function startReady(roomId: string, byId: string, byName: string) {
  // Who must answer: everyone present right now (one entry per user, however many tabs). Late joiners are not waited for.
  const people = new Map<string, any>();
  for (const v of Object.values(await redis.hgetall(PRES(roomId)))) { const p = JSON.parse(v); if (Date.now() - (p.at || 0) < 60_000) people.set(p.id, { id: p.id, name: p.name, image: p.image }); }
  const st = { id: crypto.randomUUID(), by: byId, byName: byName, deadline: Date.now() + 30_000, participants: [...people.values()], answers: { [byId]: 'ready' } as Record<string, string>, countdownAt: null as number | null };
  if (st.participants.length <= 1) st.countdownAt = Date.now() + 1500;  // alone in the room: nobody to wait for
  await redis.set(READY(roomId), JSON.stringify(st), 'PX', 60_000);
  touch(roomId);  // a group getting ready is activity: don't let the idle timer close the browser mid-check
  await publishReady(roomId, st);
}

/** Tear down this socket's part of the stream (shared by members and review sockets). */
async function closeStream(ws: WS) {
  const { roomId } = ws.data;
  ws.data.gen = (ws.data.gen || 0) + 1;  // any negotiation still in flight is void
  if (ws.data.peer) byPeer.delete(ws.data.peer);  // local map is cleaned even when the session is already gone
  const s = await getSession(roomId);
  if (s && ws.data.peer) toStreamer(s.worker, roomId, { op: 'remove', peer: ws.data.peer });
  if (s && ws.data.mode === 'ws') toStreamer(s.worker, roomId, { op: 'fallback', n: fallbackCount(roomId) });
}

/** Welcome for an admin reviewing a reported room. Not a viewer, not in the member list, no join or leave line in the feed,
 *  and it never starts the browser: it sees the room as it is. */
async function openReview(ws: WS) {
  const { roomId, user, acc } = ws.data; const r = acc.room;
  const msgs = await db.select({ id: schema.roomMessages.id, cid: schema.roomMessages.cid, replyToId: schema.roomMessages.replyToId, body: schema.roomMessages.body, media: schema.roomMessages.media, deletedAt: schema.roomMessages.deletedAt, createdAt: schema.roomMessages.createdAt, userId: schema.roomMessages.userId, name: schema.user.name, image: schema.user.image })
    .from(schema.roomMessages).leftJoin(schema.user, eq(schema.user.id, schema.roomMessages.userId)).where(eq(schema.roomMessages.roomId, roomId)).orderBy(desc(schema.roomMessages.createdAt), desc(schema.roomMessages.id)).limit(100);
  const people = new Map<string, any>();
  for (const v of Object.values(await redis.hgetall(PRES(roomId)))) { const p = JSON.parse(v); if (Date.now() - (p.at || 0) < 60_000) { delete p.at; people.set(p.id, p); } }
  send(ws, { t: 'welcome', review: true, now: Date.now(), you: { id: user.id, name: user.name, isOwner: false, isMod: false, canControl: false },
    room: { id: r.id, name: r.name, visibility: r.visibility, ...roomView(r, await getSettings(), await ownerLimits(r.ownerId)), ownerId: r.ownerId }, members: [...people.values()],
    messages: await withReplies(msgs.reverse()), ice: await iceServers(user.id), title: await redis.get(`ow:title:${roomId}`) });
  { const held: string[] = (ws.data as any).pend ?? []; delete (ws.data as any).pend; for (const o of held) if (ws.readyState === 1) ws.send(o); }
  if (!byId.has(ws.data.id)) return;
  send(ws, { t: 'session', state: (await getSession(roomId)) ? 'running' : 'idle' });
}

export const websocket = {
  maxPayloadLength: 128 * 1024,
  idleTimeout: 60,
  async open(ws: WS) {
    const { roomId, user, acc } = ws.data;
    (ws.data as any).pend = [] as string[];  // room events held until the welcome snapshot is out, so an older snapshot can't overwrite them
    byId.set(ws.data.id, ws);
    if (!byRoom.has(roomId)) byRoom.set(roomId, new Set());
    byRoom.get(roomId)!.add(ws);
    if (ws.data.review) return openReview(ws);
    await viewerBeat(roomId, ws.data.id);
    if (!byId.has(ws.data.id)) return;  // left while we were setting up
    // Control is one explicit seat (ow:hold:<room>), handed out by a moderator clicking an avatar. Nobody drives by default.
    acc.canControl = (await redis.get(`ow:hold:${roomId}`)) === user.id;
    await redis.hset(PRES(roomId), ws.data.id, JSON.stringify({ id: user.id, name: user.name, image: user.image, username: user.username, color: ws.data.color,
      role: acc.isOwner ? 'owner' : acc.member?.role ?? 'member', canControl: acc.canControl, at: Date.now() }));
    await redis.expire(PRES(roomId), 86400);
    const msgs = await db.select({ id: schema.roomMessages.id, cid: schema.roomMessages.cid, replyToId: schema.roomMessages.replyToId, body: schema.roomMessages.body, media: schema.roomMessages.media, deletedAt: schema.roomMessages.deletedAt, createdAt: schema.roomMessages.createdAt, userId: schema.roomMessages.userId, name: schema.user.name, image: schema.user.image })
      .from(schema.roomMessages).leftJoin(schema.user, eq(schema.user.id, schema.roomMessages.userId)).where(eq(schema.roomMessages.roomId, roomId)).orderBy(desc(schema.roomMessages.createdAt), desc(schema.roomMessages.id)).limit(50);
    const r = acc.room;
    { const welcome: Record<string, unknown> = { t: 'welcome', you: { ...user, color: ws.data.color, isOwner: acc.isOwner, isMod: acc.isMod, canControl: acc.canControl },
      room: { id: r.id, name: r.name, visibility: r.visibility, ...roomView(r, await getSettings(), await ownerLimits(r.ownerId)), hasPassword: !!r.passwordHash, ownerId: r.ownerId },
      holder: await redis.get(`ow:hold:${roomId}`), ready: JSON.parse((await redis.get(READY(roomId))) || 'null'), pin: JSON.parse((await redis.get(`ow:cpin:${roomId}`)) || 'null'), brk: JSON.parse((await redis.get(`ow:break:${roomId}`)) || 'null'), poll: await (async () => { const p = await readPoll(roomId); return p && { ...pollView(p), mine: p.votes[user.id] ?? null }; })(), wheel: JSON.parse((await redis.get(WK(roomId))) || 'null'),
      messages: await withReplies(msgs.reverse()), sid: ws.data.id, vc: await voiceView(roomId), home: await homeOf(roomId), night: await nightOf(roomId), ice: await iceServers(user.id), queue: await readQueue(roomId), feed: await readFeed(roomId), transfer: await (async () => { const o = JSON.parse((await redis.get(`ow:xfer:${roomId}`)) || 'null'); if (!o) return null; const ttl = await redis.pttl(`ow:xfer:${roomId}`); return { ...o, until: Date.now() + Math.max(0, ttl) }; })(), expiry: await (async () => { const w = await redis.get(`ow:warned:${roomId}`); if (!w) return null; const [kind, at] = w.split(':'); return +at > Date.now() ? { kind, at: +at } : null; })() };
      welcome.now = Date.now(); send(ws, welcome); }
    { const held: string[] = (ws.data as any).pend ?? []; delete (ws.data as any).pend; for (const o of held) if (ws.readyState === 1) ws.send(o); }  // stamped right before sending: read latency must not look like clock skew
    // Joined = first live presence entry of this user (fresh entries only, so a crashed replica's leftovers don't count),
    // and only if they had really left (or are new here): a reload is not a join.
    if ((await liveTabs(roomId, user.id)) === 1 && (await redis.del(`ow:left:${roomId}:${user.id}`) || !(await redis.exists(`ow:seen:${roomId}:${user.id}`)))) feed(roomId, 'join', { name: user.name }).catch(() => {});
    await redis.set(`ow:seen:${roomId}:${user.id}`, '1', 'EX', 86400); await redis.set(WHERE(user.id), roomId, 'EX', WHERE_TTL);  // friends see where you are
    await presence(roomId);
    if (byId.has(ws.data.id)) startOrJoin(ws);  // never start a browser for a socket that is already gone
  },
  async close(ws: WS) {
    const { roomId } = ws.data;
    byId.delete(ws.data.id); local(roomId).delete(ws); if (!local(roomId).size) byRoom.delete(roomId);
    if (ws.data.review) return closeStream(ws);
    await viewerGone(roomId, ws.data.id); await redis.hdel(PRES(roomId), ws.data.id); await voiceLeave(roomId, ws.data.id);
    await closeStream(ws);
    // Never leave a key or button stuck down — but only when the one leaving was driving.
    await forgetDriver(roomId, `${ws.data.user.id}|${ws.data.id}`);
    if ((await liveTabs(roomId, ws.data.user.id)) === 0) {
      { const k = WHERE(ws.data.user.id); if ((await redis.get(k)) === roomId) await redis.del(k); }
      // A reload is not a departure: log "left" only if they are still gone a few seconds later. The token makes sure that
      // of several quick disconnects only the latest timer may write it.
      const u = ws.data.user, tok = crypto.randomUUID(), tk = `ow:leavetok:${roomId}:${u.id}`;
      await redis.set(tk, tok, 'EX', 60);
      setTimeout(async () => {
        if ((await redis.get(tk)) !== tok || (await liveTabs(roomId, u.id)) > 0) return;
        await redis.del(tk); await redis.set(`ow:left:${roomId}:${u.id}`, '1', 'EX', 86400); feed(roomId, 'leave', { name: u.name }).catch(() => {});
      }, 8000);
    }
    await presence(roomId);
  },
  async message(ws: WS, raw: string | Buffer) {
    let m: any; try { m = JSON.parse(String(raw)); } catch { return; }
    if (!m || typeof m.t !== 'string') return;
    const { roomId, acc, user } = ws.data;
    const s = await getSession(roomId);
    const st = (op: object) => s && toStreamer(s.worker, roomId, op);
    // A review socket only watches: it negotiates the picture and nothing else (no chat, input, reactions, votes or stats).
    if (ws.data.review) {
      if (m.t === 'ping') return send(ws, { t: 'pong', ts: m.ts });
      if (m.t === 'hello') { if (!byId.has(ws.data.id)) return; ws.data.mode = m.mode === 'ws' ? 'ws' : 'webrtc'; if (s) beginStream(ws); else send(ws, { t: 'session', state: 'idle' }); return; }
      if (!['answer', 'ice', 'keyframe'].includes(m.t)) return;
    }
    const need = Object.hasOwn(NEEDS, m.t) ? NEEDS[m.t] : null;
    if (need && !(await roomHas(ws.data.acc.room.ownerId, need))) { if (!['ping-point', 'copy'].includes(m.t)) send(ws, { t: 'error', error: 'server.this_feature_is_turned_off' }); return; }
    switch (m.t) {
      case 'ping': if (!byId.has(ws.data.id)) return; viewerBeat(roomId, ws.data.id); if ((ws.data as any).vc) void voiceBeat(roomId, ws.data.id).catch(() => {}); redis.set(WHERE(ws.data.user.id), roomId, 'EX', WHERE_TTL).catch(() => {});
        { const rtt = Math.round(Number(m.rtt)); if (rtt > 0 && rtt < 10_000) (ws.data as any).rtt = rtt; }  // this tab's own round trip, shown on its card
        const d = ws.data as any, rttMoved = d.rtt && (d.rttSent === undefined || Math.abs(d.rttSent - d.rtt) > 25);
        if (Date.now() - (ws.data.presAt || 0) > 20_000 || rttMoved) { ws.data.presAt = Date.now(); const v = await redis.hget(PRES(roomId), ws.data.id); if (!byId.has(ws.data.id)) return; /* closed while we waited: no ghost presence */ const lost = !v || Date.now() - (JSON.parse(v).at || 0) > 60_000;
          // Pruned while we were away (sleep, network blip)? Recreate the entry from this socket's current access.
          if (!(await presPatch(roomId, ws.data.id, { at: Date.now(), rtt: d.rtt ?? null })) && byId.has(ws.data.id)) await redis.hset(PRES(roomId), ws.data.id, presEntry(ws)); if (lost || rttMoved) { d.rttSent = d.rtt; presence(roomId); } }
        if (!ws.data.presChecked || Date.now() - ws.data.presChecked > 30_000) { ws.data.presChecked = Date.now(); const all = await redis.hgetall(PRES(roomId)); if (Object.values(all).some((v) => Date.now() - (JSON.parse(v).at || 0) > 60_000)) presence(roomId); if (await voiceStale(roomId)) void voicePublish(roomId); } send(ws, { t: 'pong', ts: m.ts }); return;
      case 'hello': if (!byId.has(ws.data.id)) return; ws.data.mode = m.mode === 'ws' ? 'ws' : 'webrtc'; if (s) beginStream(ws); else startOrJoin(ws); return;
      // Signalling belongs to one negotiation: a late answer/candidate from a superseded one must never reach the new peer.
      case 'answer': if (ws.data.peer && m.negotiationId === ws.data.peer && byPeer.get(ws.data.peer) === ws && typeof m.sdp === 'string' && m.sdp.length < 20000) st({ op: 'answer', peer: ws.data.peer, sdp: m.sdp }); return;
      case 'ice': if (ws.data.peer && m.negotiationId === ws.data.peer && byPeer.get(ws.data.peer) === ws && Number.isInteger(m.mline) && m.mline >= 0 && m.mline < 16 && typeof m.candidate === 'string' && m.candidate.length < 1000) st({ op: 'ice', peer: ws.data.peer, mline: Number(m.mline) | 0, candidate: m.candidate }); return;
      case 'keyframe': st({ op: 'keyframe' }); return;
      case 'cursor':
        if (!ws.data.cursor()) return;
        publish(roomId, { t: 'cursor', id: user.id, name: user.name, color: ws.data.color, x: +m.x || 0, y: +m.y || 0, except: ws.data.id });
        return;
      // ---- voice and camera: who is in the call, and the signalling between two of its members (voice.ts) ----
      case 'vc-join': {
        if (!(await allow(`vcj:${user.id}`, 15, 60))) return send(ws, { t: 'vc-no', error: 'server.slow_down_a_little' });
        await voiceJoin(roomId, { sid: ws.data.id, id: user.id, name: user.name, image: user.image, color: ws.data.color, mic: !!m.mic, cam: !!m.cam });
        if (!byId.has(ws.data.id)) return void voiceLeave(roomId, ws.data.id);  // closed while joining
        (ws.data as any).vc = true; void touch(roomId);
        return send(ws, { t: 'vc-in', sid: ws.data.id, ice: await iceServers(user.id), peers: await voiceView(roomId) });  // fresh TURN credentials: the welcome's may be hours old
      }
      case 'vc-leave': (ws.data as any).vc = false; return void voiceLeave(roomId, ws.data.id);
      case 'vc-state': if (await allow(`vcs:${user.id}`, 60, 20)) await voiceState(roomId, ws.data.id, { mic: !!m.mic, cam: !!m.cam }); return;
      case 'vc-signal': {
        const to = typeof m.to === 'string' ? m.to : '', x = cleanSignal(m); if (!x || !to || to === ws.data.id) return;
        if (!(await allow(`vcx:${ws.data.id}`, 1200, 60)) || !(await inVoice(roomId, ws.data.id, to))) return;
        return void publish(roomId, { t: 'vc-signal', to, from: ws.data.id, ...x });
      }
      case 'vc-mute': {  // a moderator turns someone's microphone off; they can turn it on again
        if (!acc.isMod) return; const p = (await voiceList(roomId)).find((x) => x.id === m.id); if (!p) return;
        await publish(roomId, { t: 'vc-muted', to: p.sid, by: user.name }); return void voiceState(roomId, p.sid, { mic: false });
      }
      // ---- shared watch queue: links members suggest and vote on. Redis only (24 h), gone with the room. ----
      case 'q-add': {
        if (!(await allow(`q:${user.id}`, 10, 60))) return send(ws, { t: 'error', error: 'server.youre_adding_too_fast' });
        const url = resolveInput(String(m.text ?? '').slice(0, 2000)); if (!url) return send(ws, { t: 'error', error: 'server.this_address_cant_be_added' });
        return void withQueue(roomId, async () => {
          const q = await readQueue(roomId); if (q.length >= 50) return send(ws, { t: 'error', error: 'server.the_queue_is_full_50' }); if (q.some((x) => x.url === url)) return send(ws, { t: 'error', error: 'server.this_address_is_already_in' });
          q.push({ id: crypto.randomUUID().slice(0, 8), url, by: user.id, byName: user.name, votes: [user.id], at: Date.now() });
          await saveQueue(roomId, q);
        });
      }
      case 'q-vote': return void withQueue(roomId, async () => { const q = await readQueue(roomId); const it = q.find((x) => x.id === m.id); if (!it) return; it.votes = it.votes.includes(user.id) ? it.votes.filter((v) => v !== user.id) : [...it.votes, user.id]; await saveQueue(roomId, q); });
      case 'q-remove': return void withQueue(roomId, async () => { const q = await readQueue(roomId); const it = q.find((x) => x.id === m.id); if (!it || (it.by !== user.id && !acc.isMod)) return; await saveQueue(roomId, q.filter((x) => x !== it));
        // Keep the item (votes, original time) for a few seconds so the remover alone can undo; the token is single-use.
        const token = crypto.randomUUID(); await redis.set(`ow:qundo:${roomId}:${user.id}:${token}`, JSON.stringify({ it, by: user.id }), 'EX', 6); send(ws, { t: 'q-removed', token }); });
      case 'q-undo': return void withQueue(roomId, async () => {
        const raw = await redis.getdel(`ow:qundo:${roomId}:${user.id}:${String(m.token ?? '').slice(0, 64)}`); if (!raw) return send(ws, { t: 'error', error: 'server.its_too_late_to_undo' });
        const { it, by } = JSON.parse(raw) as { it: QItem; by: string }; if (by !== user.id) return;
        const q = await readQueue(roomId); if (q.some((x) => x.id === it.id || x.url === it.url)) return send(ws, { t: 'error', error: 'server.this_address_was_already_added' }); if (q.length >= 50) return send(ws, { t: 'error', error: 'server.the_queue_is_full_50' });
        q.push(it); await saveQueue(roomId, q); });
      case 'q-play': {
        if (!s || !acc.canControl) return send(ws, { t: 'denied' });
        // Navigating is driving: take the lease inside the queue lock, right before navigating.
        return void withQueue(roomId, async () => {
          const q = await readQueue(roomId); const it = q.find((x) => x.id === m.id); if (!it) return;
          if (!(await takeLease(ws, s.worker))) return;
          toStreamer(s.worker, roomId, { op: 'go', url: it.url }); touch(roomId);
          publish(roomId, { t: 'q-played', name: user.name, url: it.url }); feed(roomId, 'q-played', { name: user.name, text: (() => { try { return new URL(it.url).hostname; } catch { return ''; } })() });
          await saveQueue(roomId, q.filter((x) => x !== it));
        });
      }
      // Anyone in the room can say "still here" and push back the idle timeout.
      case 'keepalive': if (s && (await allow(`ka:${roomId}`, 2, 30))) { await touch(roomId, true); await redis.del(`ow:warned:${roomId}`); publish(roomId, { t: 'expiry', kind: null, only: 'idle' }); } return;
      case 'ping-point': {
        // "Look here": a ring at a point of the page, for everyone. Ephemeral, no control needed.
        const x = Number(m.x), y = Number(m.y); if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1) || !ws.data.cursor() || !acc.room.pointer) return;
        if (!(await allow(`ping:${user.id}`, 5, 5))) return;
        publish(roomId, { t: 'ping-point', id: user.id, name: user.name, color: ws.data.color, x, y });
        return;
      }
      case 'ready-start': {
        if (!ws.data.acc.isMod || !(await allow(`ready:${roomId}`, 3, 60))) return;
        await startReady(roomId, user.id, user.name);
        return;
      }
      case 'ready-answer': {
        const a = m.a === 'ready' ? 'ready' : 'wait';
        // Atomic read-modify-write (several replicas may answer at once); exactly one answer completes the check.
        const out = await redis.eval(READY_ANSWER, 1, READY(roomId), String(m.id ?? ''), user.id, a, String(Date.now() + 1500), String(Date.now())) as string | null;
        if (out) { touch(roomId); await publishReady(roomId, JSON.parse(out)); }
        return;
      }
      case 'ready-remind': {
        const cur = JSON.parse((await redis.get(READY(roomId))) || 'null');
        if (!cur || cur.id !== m.id || cur.countdownAt || cur.deadline - Date.now() < 8000 || cur.deadline - Date.now() > 20_000 || !cur.participants.some((p: any) => !cur.answers[p.id]) || (!ws.data.acc.isMod && cur.by !== user.id)) return;
        // One reminder per check, whichever replica or moderator clicks first.
        if (!(await redis.set(`ow:ready-remind:${cur.id}`, '1', 'PX', 60_000, 'NX'))) return;
        const waiting = cur.participants.filter((p: any) => !cur.answers[p.id]).map((p: any) => p.id);
        await publish(roomId, { t: 'ready-remind', id: cur.id, to: waiting });
        return;
      }
      case 'ready-cancel': {
        const cur = JSON.parse((await redis.get(READY(roomId))) || 'null');
        if (!cur || cur.id !== m.id || (!ws.data.acc.isMod && cur.by !== user.id)) return;
        // Compare-and-delete: a newer check started meanwhile must survive.
        if (!(await redis.eval("local v = redis.call('get', KEYS[1]) if v and cjson.decode(v).id == ARGV[1] then return redis.call('del', KEYS[1]) end return 0", 1, READY(roomId), String(m.id)))) return; await publish(roomId, { t: 'ready-state', state: null });
        return;
      }
      case 'sound': {
        // A short sound everyone hears, made in each browser: only its name travels. Few at a time, per person and per room.
        const s = String(m.s ?? ''); if (!SOUNDS.includes(s) || !ws.data.cursor() || !(await roomHas(acc.room.ownerId, 'sounds'))) return;
        if (!(await allow(`sound:${user.id}`, 3, 12)) || !(await allow(`sound:r:${roomId}`, 6, 10))) return send(ws, { t: 'sound-no' });
        publish(roomId, { t: 'sound', id: user.id, name: user.name, s, x: Math.random() });
        return;
      }
      case 'react': {
        // Ephemeral: broadcast only, never stored.
        const e = String(m.e ?? ''); if (!REACTIONS.includes(e) || !ws.data.cursor()) return;
        if (!(await allow(`react:${user.id}`, 6, 4))) return;
        publish(roomId, { t: 'react', id: user.id, name: user.name, e, x: Math.random() });
        return;
      }
      case 'hand': {
        // Moderators seat someone (or themselves) at the controls, or clear the seat with to=null. One holder at a time.
        if (!acc.isMod) return send(ws, { t: 'error', error: 'server.only_the_room_owner_and_2' });
        const to = typeof m.to === 'string' && m.to.length <= 64 ? m.to : null;
        const prev = await redis.get(`ow:hold:${roomId}`); if (prev === to) return;
        if (to) await redis.set(`ow:hold:${roomId}`, to, 'EX', 86400); else await redis.del(`ow:hold:${roomId}`);
        st({ op: 'release', park: !to });
        publish(roomId, { t: 'holder', id: to, prev, by: user.id }); return;
      }
      case 'release-control': {
        // The holder gives the seat up. It does not come back by itself: a moderator has to hand it out again.
        if (!(await redis.eval(DROP, 1, `ow:hold:${roomId}`, user.id))) return;
        st({ op: 'release', park: true });  // lifts held keys; the pointer leaves the picture
        publish(roomId, { t: 'holder', id: null, prev: user.id, by: user.id }); return;
      }
      case 'control-request': {
        // A viewer asks for the mouse; moderators get a prompt and grant it with the member permission.
        if (acc.canControl || !(await allow(`ctlreq:${roomId}:${user.id}`, 1, 15))) return;
        publish(roomId, { t: 'control-request', id: user.id, name: user.name, image: user.image });
        return;
      }
      case 'break-start': {  // shared intermission countdown: display only, playback and control untouched
        if (!acc.isMod) return send(ws, { t: 'error', error: 'server.only_moderators_can_start_a_2' });
        const mins = Number.isInteger(m.mins) && m.mins >= 1 && m.mins <= 30 ? m.mins : 5; const b = { id: crypto.randomUUID().slice(0, 8), by: user.name, byId: user.id, autoReady: !!m.autoReady, startedAt: Date.now(), deadline: Date.now() + mins * 60_000 };
        if (!(await redis.set(`ow:break:${roomId}`, JSON.stringify(b), 'PX', mins * 60_000, 'NX'))) return send(ws, { t: 'error', error: 'server.theres_already_a_break' });
        if (b.autoReady) await redis.set(`ow:break:by:${roomId}|${b.id}`, `${user.id}|${user.name}`, 'PX', 31 * 60_000);
        if (b.autoReady) await redis.zadd(BREAK_DUE, b.deadline, `${roomId}|${b.id}`);
        feed(roomId, 'break', { name: user.name, text: `${mins} dk` }); return void publish(roomId, { t: 'break', brk: b, now: Date.now() });
      }
      case 'break-cancel': {
        if (!acc.isMod) return; const ok = await redis.eval("local v = redis.call('get', KEYS[1]) if v and cjson.decode(v).id == ARGV[1] then return redis.call('del', KEYS[1]) end return 0", 1, `ow:break:${roomId}`, String(m.id ?? ''));
        if (ok) redis.zrem(BREAK_DUE, `${roomId}|${String(m.id)}`); if (ok) publish(roomId, { t: 'break', brk: null, cancelledBy: user.name, now: Date.now() }); return;
      }
      case 'break-extend': {  // +2 min, atomically, only the running break, capped at 30 min total
        if (!acc.isMod) return;
        const r = await redis.eval(`local v = redis.call('get', KEYS[1]) if not v then return 0 end local b = cjson.decode(v)
          if b.id ~= ARGV[1] then return 0 end local now = tonumber(ARGV[2]) if b.deadline <= now then return 0 end
          local nd = b.deadline + 120000 if nd - b.startedAt > 1800000 then return -1 end
          b.deadline = nd b.extendedBy = ARGV[3] local out = cjson.encode(b) redis.call('set', KEYS[1], out, 'PX', nd - now) return out`, 1, `ow:break:${roomId}`, String(m.id ?? ''), String(Date.now()), user.name) as string | number;
        if (r === -1) return send(ws, { t: 'error', error: 'server.a_break_can_last_up' });
        if (!r) return send(ws, { t: 'error', error: 'server.the_break_is_already_over' });
        { const nb = JSON.parse(String(r)); if (nb.autoReady) await redis.zadd(BREAK_DUE, 'XX', nb.deadline, `${roomId}|${nb.id}`); }
        feed(roomId, 'break-ext', { name: user.name, text: 'room.2_min' }); return void publish(roomId, { t: 'break', brk: JSON.parse(String(r)), now: Date.now(), extended: true });
      }
      case 'poll-create': {
        if (!acc.isMod) return send(ws, { t: 'error', error: 'server.only_moderators_can_start_a' });
        const q = String(m.q ?? '').trim().slice(0, 120); const raw = (Array.isArray(m.opts) ? m.opts : []).map((o: unknown) => String(o ?? '').trim().slice(0, 60)).filter(Boolean) as string[];
        const seen = new Set<string>(); const opts = raw.filter((o) => { const k = o.toLocaleLowerCase('tr'); if (seen.has(k)) return false; seen.add(k); return true; });  // same folding as the dialog
        const mins = [1, 3, 5].includes(m.mins) ? m.mins : 1;
        if (!q || opts.length < 2 || opts.length > 5) return send(ws, { t: 'error', error: 'server.you_need_a_question_and' });
        return void withQueue(roomId, async () => { const cur = await readPoll(roomId); if (cur && !cur.closed && Date.now() < cur.deadline) return send(ws, { t: 'error', error: 'server.theres_already_an_open_poll' });
          const p: Poll = { id: crypto.randomUUID().slice(0, 8), q, opts, by: user.id, byName: user.name, deadline: Date.now() + mins * 60_000, closed: false, votes: {} };
          await savePoll(roomId, p); feed(roomId, 'poll', { name: user.name, text: q });
          setTimeout(() => void withQueue(roomId, async () => { const x = await readPoll(roomId); if (x?.id === p.id && !x.closed) { x.closed = true; await savePoll(roomId, x); } }, 'poll'), mins * 60_000 + 200); }, 'poll');
      }
      case 'poll-vote': return void withQueue(roomId, async () => {
        const p = await readPoll(roomId); if (!p || p.id !== m.id || p.closed || Date.now() >= p.deadline) return send(ws, { t: 'error', error: 'server.the_poll_is_closed' });
        if (!Number.isInteger(m.choice) || m.choice < 0 || m.choice >= p.opts.length) return;
        p.votes[user.id] = m.choice; await savePoll(roomId, p); for (const w of byId.values()) if (w.data.roomId === roomId && w.data.user.id === user.id) send(w, { t: 'poll-mine', id: p.id, choice: m.choice }); }, 'poll');
      case 'poll-close': return void withQueue(roomId, async () => {
        const p = await readPoll(roomId); if (!p || p.id !== m.id || (!acc.isMod && p.by !== user.id)) return; if (!p.closed) { p.closed = true; p.deadline = Math.min(p.deadline, Date.now()); await savePoll(roomId, p); } }, 'poll');
      case 'wheel-spin': {
        if (!acc.isMod) return send(ws, { t: 'error', error: 'server.only_moderators_can_spin_the' });
        const seen = new Set<string>(); const opts = (Array.isArray(m.opts) ? m.opts : []).map((o: unknown) => String(o ?? '').trim().slice(0, 40)).filter((o: string) => { const k = o.toLocaleLowerCase('tr'); if (!o || seen.has(k)) return false; seen.add(k); return true; }) as string[];
        if (opts.length < 2 || opts.length > 12) return send(ws, { t: 'error', error: 'server.2_12_different_options_are' });
        return void withQueue(roomId, async () => {
          const cur: Wheel | null = JSON.parse((await redis.get(WK(roomId))) || 'null'); if (cur && Date.now() < cur.at + cur.dur) return send(ws, { t: 'error', error: 'server.the_wheel_is_already_spinning' });
          const w: Wheel = { id: crypto.randomUUID().slice(0, 8), opts, by: user.id, byName: user.name, at: Date.now(), dur: WHEEL_MS, result: crypto.getRandomValues(new Uint32Array(1))[0] % opts.length };
          await redis.set(WK(roomId), JSON.stringify(w), 'PX', WHEEL_MS + 60_000); await publish(roomId, { t: 'wheel', now: Date.now(), wheel: w });
          setTimeout(() => void feed(roomId, 'wheel', { name: user.name, text: opts[w.result] }), WHEEL_MS); }, 'wheel');
      }
      case 'chat-pin': {  // one pinned message per room, set by moderators; a snapshot so it survives history trimming, optionally for a while
        if (!acc.isMod) return send(ws, { t: 'error', error: 'server.only_moderators_can_pin' });
        if (m.id === null) { await redis.del(`ow:cpin:${roomId}`); return void publish(roomId, { t: 'chat-pin', pin: null }); }
        if (typeof m.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(m.id)) return;
        const [p] = await db.select({ id: schema.roomMessages.id, body: schema.roomMessages.body, media: schema.roomMessages.media, createdAt: schema.roomMessages.createdAt, userId: schema.roomMessages.userId, name: schema.user.name, image: schema.user.image })
          .from(schema.roomMessages).innerJoin(schema.user, eq(schema.user.id, schema.roomMessages.userId))
          .where(and(eq(schema.roomMessages.id, m.id), eq(schema.roomMessages.roomId, roomId), isNull(schema.roomMessages.deletedAt))).limit(1);
        if (!p) return send(ws, { t: 'error', error: 'server.message_not_found' });
        const ttl = [60, 300, 1800, 3600].includes(Number(m.ttl)) ? Number(m.ttl) : 0;
        const pin = { ...p, by: user.name, at: Date.now(), until: ttl ? Date.now() + ttl * 1000 : null };
        await (ttl ? redis.set(`ow:cpin:${roomId}`, JSON.stringify(pin), 'EX', ttl) : redis.set(`ow:cpin:${roomId}`, JSON.stringify(pin)));
        return void publish(roomId, { t: 'chat-pin', pin });
      }
      case 'chat-del': {  // the writer or a moderator; the row stays as a tombstone so replies and the scroll position keep their place
        if (typeof m.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(m.id)) return;
        const [row] = await db.select({ userId: schema.roomMessages.userId, media: schema.roomMessages.media }).from(schema.roomMessages)
          .where(and(eq(schema.roomMessages.id, m.id), eq(schema.roomMessages.roomId, roomId), isNull(schema.roomMessages.deletedAt))).limit(1);
        if (!row) return;
        if (row.userId !== user.id && !acc.isMod) return send(ws, { t: 'error', error: 'server.you_cant_delete_this_message' });
        await db.update(schema.roomMessages).set({ body: '', media: null, deletedAt: new Date() }).where(eq(schema.roomMessages.id, m.id));
        dropMedia(row.media);
        const pin = JSON.parse((await redis.get(`ow:cpin:${roomId}`)) || 'null');
        if (pin?.id === m.id) { await redis.del(`ow:cpin:${roomId}`); publish(roomId, { t: 'chat-pin', pin: null }); }
        return void publish(roomId, { t: 'chat-del', id: m.id, by: row.userId === user.id ? null : user.name });
      }
      case 'chat': {
        const body = String(m.body ?? '').trim().slice(0, 1000);
        const cid = typeof m.cid === 'string' ? m.cid.slice(0, 64) : undefined;  // sender's optimistic id, echoed back
        const media = m.media ? await cleanMedia(m.media) : null;
        if (m.media && !media) return cid && send(ws, { t: 'chat-reject', cid, reason: 'server.couldnt_send_the_image' });
        if (!body && !media) return cid && send(ws, { t: 'chat-reject', cid, reason: 'server.empty_message' });
        if (!(await allow(`chat:${user.id}`, 8, 10))) return cid && send(ws, { t: 'chat-reject', cid, reason: 'server.youre_writing_too_fast' });
        // Same cid again (retry after a lost ack): no second row, and only the sender hears back (with the stored text).
        let replyToId: string | null = null;  // only a message of this same room can be quoted
        if (typeof m.replyTo === 'string' && /^[0-9a-f-]{36}$/i.test(m.replyTo)) {
          const [p] = await db.select({ id: schema.roomMessages.id }).from(schema.roomMessages).where(and(eq(schema.roomMessages.id, m.replyTo), eq(schema.roomMessages.roomId, roomId))).limit(1);
          if (!p) return cid && send(ws, { t: 'chat-reject', cid, reason: 'server.the_message_youre_replying_to' });
          replyToId = p.id;
        }
        const [row] = await db.insert(schema.roomMessages).values({ roomId, userId: user.id, body, media, cid, replyToId }).onConflictDoNothing().returning();
        if (!row) {
          const [old] = cid ? await db.select().from(schema.roomMessages).where(and(eq(schema.roomMessages.roomId, roomId), eq(schema.roomMessages.userId, user.id), eq(schema.roomMessages.cid, cid))).limit(1) : [];
          if (old) send(ws, { t: 'chat-ack', cid, id: old.id });
          return;
        }
        const [msg] = await withReplies([{ id: row.id, cid, replyToId: row.replyToId, body: row.body, media: row.media, deletedAt: null, createdAt: row.createdAt, userId: user.id, name: user.name, image: user.image }]);
        publish(roomId, { t: 'chat', msg });
        return;
      }
      case 'stats': {
        const k = `ow:stats:${roomId}`; const n = (x: any, max: number) => Math.max(0, Math.min(max, Number(x) || 0));
        const rtt = n(m.rtt, 10000), fps = n(m.fps, 120), kbps = n(m.kbps, 100000), loss = n(m.loss, 1);
        const prev = await redis.hgetall(k); const a = (p: string | undefined, v: number) => (p ? +p * 0.8 + v * 0.2 : v);
        await redis.hset(k, { rtt: a(prev.rtt, rtt), fps: a(prev.fps, fps), kbps: a(prev.kbps, kbps), loss: a(prev.loss, loss), at: Date.now() });
        await redis.expire(k, 3600);
        // Adaptive bitrate (AIMD), at most every 3 s per room: back off on loss or high RTT, probe up when clean.
        if (ws.data.mode !== 'ws' && (await redis.set(`ow:abr:lock:${roomId}`, '1', 'EX', 3, 'NX'))) {
          const cur = Number(await redis.get(`ow:abr:${roomId}`)) || 3000;  // not what a viewer measured: a still page sends next to nothing, and starting there kept the picture blurred for a minute
          const next = loss > 0.05 || rtt > 400 ? cur * 0.7 : loss < 0.01 && rtt < 200 ? cur * 1.08 + 100 : cur;
          await redis.set(`ow:abr:${roomId}`, String(Math.round(next)), 'EX', 3600);
          st({ op: 'bitrate', kbps: Math.round(next) });
        }
        return;
      }
    }
    // Everything below drives the browser: needs a session and the control permission.
    if (!s || !acc.canControl) { if (['input', 'nav', 'go', 'paste', 'copy', 'text'].includes(m.t)) send(ws, { t: 'denied' }); return; }
    // One driver at a time: input takes a short lease; others with the permission wait until it lapses
    // (2.5 s without input). Moderators can always take over.
    if (!(await takeLease(ws, s?.worker))) return;
    touch(roomId);
    // Tell the room who is driving: whoever sent input last. Re-announced at most every 1.5 s, so clients can age it out.
    const d = drivers.get(roomId), now = Date.now();
    if (!d || d.id !== ws.data.user.id || now - d.at > 1500) { drivers.set(roomId, { id: ws.data.user.id, at: now }); publish(roomId, { t: 'driver', id: ws.data.user.id }); }
    switch (m.t) {
      case 'input':
        if (!ws.data.input()) return;
        if (m.kind === 'mouse' && ['move', 'down', 'up', 'wheel'].includes(m.type))
          // rel: how far the mouse moved in pixels of the remote screen (a locked mouse), instead of where it is.
          st({ op: 'mouse', type: m.type, ...(m.rel === true ? { rel: true, rx: Math.max(-2000, Math.min(2000, m.rx | 0)), ry: Math.max(-2000, Math.min(2000, m.ry | 0)) } : {}), x: +m.x || 0, y: +m.y || 0, button: Math.min(2, Math.max(0, m.button | 0)), dx: Math.max(-2000, Math.min(2000, +m.dx || 0)), dy: Math.max(-2000, Math.min(2000, +m.dy || 0)) });
        else if (m.kind === 'key' && typeof m.key === 'string' && m.key.length <= 16 && m.key !== 'Meta' && m.key !== 'OS') st({ op: 'key', key: m.key, down: !!m.down });
        return;
      case 'nav': if (['back', 'forward', 'reload', 'newtab', 'closetab', 'nexttab', 'prevtab', 'home', 'stop'].includes(m.action)) st({ op: 'nav', action: m.action }); return;
      case 'go': { const url = resolveInput(m.text); if (url) st({ op: 'go', url }); else send(ws, { t: 'error', error: 'server.this_address_is_blocked' }); return; }
      case 'text': if (await allow(`text:${user.id}`, 600, 60)) st({ op: 'text', text: String(m.text ?? '').slice(0, 4096) }); return;
      case 'paste': if (await allow(`clip:${user.id}`, 20, 60)) st({ op: 'paste', text: String(m.text ?? '').slice(0, 65536) }); return;
      case 'copy': if (await allow(`clip:${user.id}`, 20, 60)) st({ op: 'copy', req: ws.data.id }); return;
    }
  },
};

// Every 10 s: keep this replica's viewers alive in Redis (the sweeper ends sessions nobody watches).
setInterval(() => { for (const w of byId.values()) if (!w.data.review) viewerBeat(w.data.roomId, w.data.id); }, 10_000);

// Breaks that asked for it end in a ready check. Any replica may sweep; ZREM decides which one owns each entry.
const BREAK_DUE = 'ow:break:due';
setInterval(async () => {
  try {
    for (const k of await redis.zrangebyscore(BREAK_DUE, 0, Date.now(), 'LIMIT', 0, 20)) {
      if (!(await redis.zrem(BREAK_DUE, k))) continue;  // another replica took it
      const [room, id] = k.split('|'); const cur = JSON.parse((await redis.get(`ow:break:${room}`)) || 'null');
      if (cur && cur.id !== id) continue;  // a newer break started meanwhile
      if (cur) { await redis.zadd(BREAK_DUE, cur.deadline, k); continue; }  // key not expired yet (clock edge): try again
      if (await redis.exists(READY(room))) continue;  // a ready check is already running
      const live = Object.values(await redis.hgetall(PRES(room))).some((v) => Date.now() - (JSON.parse(v).at || 0) < 60_000);
      if (!live) continue;
      const by = await redis.get(`ow:break:by:${room}|${id}`); const [byIdv, ...nm] = (by ?? '|Mola').split('|');
      await startReady(room, byIdv, nm.join('|') || 'Mola');
    }
  } catch (e) { console.warn('[hub] break sweep failed', e); }
}, 2000);

// Settings changed in the admin panel: every open room gets the new rules at once.
sub.subscribe('ow:settings', 'ow:plan', 'ow:verify');
// A confirmed address is required from now on: whoever has none leaves the rooms (the app shows them what to do).
sub.on('message', (ch) => { if (ch !== 'ow:verify') return;
  (async () => { const { forgetMail } = await import('./mail'); forgetMail(); for (const w of [...byId.values()]) if (await mustVerify(w.data.user)) { send(w, { t: 'verify' }); w.close(4006, 'verify'); } })().catch((e) => console.warn('[hub] verify', (e as Error).message)); });
sub.on('message', (ch, uid) => { if (ch === 'ow:plan') forgetPlan(uid); });  // the replica that changed it publishes the new room view itself
sub.on('message', (ch) => {
  if (ch !== 'ow:settings') return; forgetSettings();
  (async () => { const set = await getSettings(); for (const [id, socks] of byRoom) { const [r] = await db.select().from(schema.rooms).where(eq(schema.rooms.id, id)); if (r) { const v = roomView(r, set, await ownerLimits(r.ownerId, set)); for (const w of socks) send(w, { t: 'room', room: v }); } } })().catch((e) => console.warn('[hub] settings', (e as Error).message));
});

// Room events from any replica.
sub.psubscribe('ow:room:*');
sub.on('pmessage', (_p, ch, raw) => {
  const room = ch.slice('ow:room:'.length); const socks = byRoom.get(room); if (!socks) return;
  const m = JSON.parse(raw);
  // Between two members of the call: only the one it is for gets it.
  if (m.t === 'vc-signal' || m.t === 'vc-muted') { const w = byId.get(m.to); if (w && w.data.roomId === room && !w.data.review) send(w, m); return; }
  // The last open report was resolved: every review socket of this room closes. Members never see this event.
  if (m.t === 'review-end') { for (const w of [...socks]) if (w.data.review) { send(w, { t: 'session', state: 'ended', reason: 'review closed' }); w.close(4005, 'review closed'); } return; }
  if (m.t === 'kick') redis.eval(DROP, 1, `ow:hold:${room}`, m.userId).then((hit) => hit && publish(room, { t: 'holder', id: null, prev: m.userId })).catch(() => {});
  if (m.t === 'room' && typeof m.room?.pointer === 'boolean') for (const w of socks) w.data.acc.room.pointer = m.room.pointer;
  // Made private: an admin's extra rights end with the public room. Reconnecting gives them what any member has, or nothing.
  if (m.t === 'room' && m.room?.visibility === 'private') for (const w of [...socks]) if (w.data.acc.isAdmin) w.close(w.data.review ? 4005 : 1012, 'access changed');
  if (m.t === 'kick') { for (const w of socks) if (w.data.user.id === m.userId && !w.data.review) { send(w, { t: 'kicked' }); w.close(4003, 'kicked'); } return; }
  if (m.t === 'owner') for (const w of socks) {
    if (w.data.review) continue;
    // Ownership moved: refresh the in-memory access of both parties on every socket.
    if (w.data.user.id === m.ownerId) { Object.assign(w.data.acc, { isOwner: true, isMod: true }); send(w, { t: 'you', canControl: w.data.acc.canControl, isMod: true, isOwner: true }); }
    else if (w.data.user.id === m.from) { Object.assign(w.data.acc, { isOwner: false, isMod: true }); send(w, { t: 'you', canControl: w.data.acc.canControl, isMod: true, isOwner: false }); }
    w.data.acc.room.ownerId = m.ownerId;
  }
  if (m.t === 'owner') { patchPresence(room, socks, m.ownerId, { role: 'owner' }); patchPresence(room, socks, m.from, { role: 'moderator' }); }
  if (m.t === 'perm') {
    // The whole effective permission travels: a demoted moderator loses takeover rights on this socket right away.
    for (const w of socks) if (w.data.user.id === m.userId && !w.data.review) {
      if (typeof m.isMod === 'boolean') w.data.acc.isMod = m.isMod;
      if (typeof m.isMod === 'boolean') send(w, { t: 'you', canControl: w.data.acc.canControl, isMod: m.isMod, quiet: true });
    }
    if (typeof m.isMod === 'boolean') patchPresence(room, socks, m.userId, { role: m.isMod ? 'moderator' : 'member' });
  }
  if (m.t === 'face') {   // a new picture: what these sockets say from now on, and the lists of who is here and in the call
    const mine = [...socks].filter((w) => w.data.user.id === m.id); for (const w of mine) w.data.user.image = m.image;
    const seen = mine.filter((w) => !w.data.review);
    if (seen.length) { patchPresence(room, seen, m.id, { image: m.image }).catch(() => {}); voiceFace(room, seen.map((w) => w.data.id), m.image).catch(() => {}); }
  }
  if (m.t === 'holder') {
    // The seat moved: only the new holder may drive; the previous one's held keys are lifted at once.
    for (const w of socks) { if (w.data.review) continue; const has = w.data.user.id === m.id; if (w.data.acc.canControl !== has) { w.data.acc.canControl = has; send(w, { t: 'you', canControl: has }); } }
    if (m.prev) { forgetDriver(room, `${m.prev}|`); patchPresence(room, socks, m.prev, { canControl: false }); }
    if (m.id) patchPresence(room, socks, m.id, { canControl: true });
  }
  if (m.t === 'room-ended') { redis.del(QK(room)); for (const w of socks) { send(w, { t: 'session', state: 'ended', reason: 'room ended' }); w.close(4004, 'ended'); } return; }
  const out = JSON.stringify(m);
  for (const w of socks) if (w.data.id !== m.except && w.readyState === 1) { const p = (w.data as any).pend as string[] | undefined; if (p) { if (p.length < 500) p.push(out); } else w.send(out); }
});

// Streaming engine → this replica's sockets.
setStreamHandler({
  json(m) {
    if (m.peer) { const w = byPeer.get(m.peer); if (!w) return; if (m.op === 'offer') send(w, { t: 'offer', negotiationId: m.peer, sdp: relayOnlySdp(String(m.sdp)) }); else if (m.op === 'ice') { const candidate = m.candidate ? relayOnly(String(m.candidate)) : ''; if (candidate !== null) send(w, { t: 'ice', negotiationId: m.peer, mline: m.mline, candidate }); }  // viewers never learn the streaming server's own address
      else if (m.op === 'state') send(w, { t: 'peer', state: m.state }); return; }
    const socks = local(m.room);
    // Sound playing in the browser (a video, music) is activity: the idle warning must not interrupt a film.
    if (m.op === 'audible') { void touch(m.room); return; }
    if (m.op === 'clipboard') { const w = byId.get(m.req); if (w) send(w, { t: 'clipboard', text: m.text }); return; }
    // The stream cannot run any more (display or audio of the browser gone): bring the whole room back once.
    if (m.op === 'error' && /repeatedly|display missing/.test(m.error || '')) redis.set(`ow:lock:recover:${m.room}`, '1', 'EX', 30, 'NX').then((ok) => ok && recover(m.room, 'stream failed'));
    if (m.op === 'ready') redis.hset(`ow:stats:${m.room}`, { encoder: m.encoder, width: m.width, height: m.height, codec: m.codec });
    if (m.op === 'ready' && Number(m.kbps) > 0) redis.set(`ow:abr:${m.room}`, String(Math.round(Number(m.kbps))), 'EX', 3600);  // a new pipeline starts at its own rate
    if (m.op === 'ready') for (const w of socks) if (w.data.mode) beginStream(w);
    const map: Record<string, object> = { title: { t: 'title', title: m.title }, restart: { t: 'restart' }, error: { t: 'stream-error', error: m.error }, bitrate: { t: 'bitrate', kbps: m.kbps }, ready: { t: 'stream', codec: m.codec, width: m.width, height: m.height, fps: m.fps, encoder: m.encoder } };
    const out = map[m.op]; if (!out) return;
    if (m.op === 'title') redis.set(`ow:title:${m.room}`, m.title, 'EX', 3600);
    // The bitrate the encoder really took (it stays under its ceiling): the next probe starts from here, not from a wish.
    if (m.op === 'bitrate' && Number(m.kbps) > 0) redis.set(`ow:abr:${m.room}`, String(Math.round(Number(m.kbps))), 'EX', 3600);
    for (const w of socks) send(w, out);
  },
  async reconnected(worker) {
    for (const [room, socks] of byRoom) { const s = await getSession(room); if (s?.worker !== worker) continue; for (const w of socks) if (w.data.mode) { send(w, { t: 'restart' }); beginStream(w); } }
  },
  bin(room, frame) { for (const w of local(room)) if (w.data.mode === 'ws' && w.readyState === 1 && w.getBufferedAmount() < 4_000_000) w.send(frame); },
});
