// Session Manager: one browser per room, state in Redis, lifecycle limits enforced by a single
// sweeper (Redis lock), crash recovery onto another worker, profile cleanup by the worker on stop.
import { roomOpened } from './push';
import { msg } from './langs';
import { eq, and, isNull, inArray, sql, lt, gt } from 'drizzle-orm';
import { account, levelOf, markWarned, periodOf, raiseAllowance, runningRoomsOf } from './usage';
import { db, schema } from './db';
import { redis } from './redis';
import { featuresOf, getSettings, lockedKeys, locksOf, type Settings } from './settings';
import { allRoles, forgetPlan, limitsFor, ownerLimits, planOf, snapQ, type Limits, type Plan, type Role } from './plans';
import { pickWorker, getWorker, workerApi, health, freshHealth, onWorkerCrash, listWorkers, torOnly, type Browser } from './workers';

export type Sess = { room: string; worker: string; display: number; bgen?: string; dbId: string; startedBy: string; startedAt: number; lastActive: number; status: 'starting' | 'running'; browser?: Browser };
const K = (room: string) => `ow:sess:${room}`;
const VIEWERS = (room: string) => `ow:viewers:${room}`;
/** Time zone of whoever last opened the room's browser: it runs on their clock, also after a crash or a move. */
const TZ = (room: string) => `ow:tz:${room}`;
export const keepTz = (room: string, tz: string) => redis.set(TZ(room), tz, 'EX', 30 * 86400);
const USER = (uid: string) => `ow:usess:${uid}`;
export const ROOM_CH = (room: string) => `ow:room:${room}`;

export async function getSession(room: string): Promise<Sess | null> { const v = await redis.get(K(room)); return v ? JSON.parse(v) : null; }
const save = (s: Sess) => redis.set(K(s.room), JSON.stringify(s));
export const publish = (room: string, m: object) => redis.publish(ROOM_CH(room), JSON.stringify(m));
/** Room activity feed: who joined, permissions, ownership, queue plays, session lifecycle. Never URLs typed, keystrokes or
 *  clipboard. Last 100 events, Redis only, gone after 24 h. */
export type FeedEv = { k: string; at: number; name?: string; text?: string };
export async function feed(room: string, k: string, extra: Omit<FeedEv, 'k' | 'at'> = {}) {
  const ev: FeedEv = { k, at: Date.now(), ...extra }; const key = `ow:feed:${room}`;
  await redis.multi().lpush(key, JSON.stringify(ev)).ltrim(key, 0, 99).expire(key, 86400).exec();
  await publish(room, { t: 'feed', ev });
}
// Events older than 24 h are dropped on read: the key's TTL slides with activity, the retention promise does not.
export async function readFeed(room: string): Promise<FeedEv[]> { const cut = Date.now() - 86_400_000; return (await redis.lrange(`ow:feed:${room}`, 0, 99)).map((x) => JSON.parse(x) as FeedEv).filter((e) => e.at > cut); }

/** The room's stream values after everything that limits them: a fixed value wins outright (only the owner's highest value
 *  still caps it), otherwise the owner's values cap what the room asked for. All of them are the owner's own settings (lim.s,
 *  the panel's values with the owner's roles applied); `_st` is kept for the callers' shape. */
function effective(room: typeof schema.rooms.$inferSelect, _st: Settings, lim: Limits) {
  const st = lim.s, L = locksOf(st), r = { ...room, ...L }, mobile = r.viewport === 'mobile';
  return { codec: r.codec, viewport: r.viewport, quality: Math.min(L.quality ?? snapQ(room.quality, lim.maxQuality), st.maxQuality), fps: Math.min(L.fps ?? Math.min(room.fps, lim.maxFps), st.maxFps),
    viewW: mobile ? 412 : r.viewW, viewH: mobile ? 915 : r.viewH };
}
/** The room's stream settings and what it may do, as clients see them. `plan` says what the owner's plan allows. */
export function roomView(room: typeof schema.rooms.$inferSelect, st: Settings, lim: Limits) {
  const e = effective(room, st, lim); st = lim.s;
  return { quality: e.quality, height: Math.min(e.quality, e.viewH), fps: e.fps, codec: e.codec, viewport: e.viewport, viewW: e.viewW, viewH: e.viewH, locked: lockedKeys(st), pointer: room.pointer, features: room.pointer ? featuresOf(st, lim.blocked) : { ...featuresOf(st, lim.blocked), pointer: false },
    maxMembers: Math.min(room.maxMembers, lim.maxMembers), plan: { name: lim.plan, maxQuality: lim.maxQuality, maxFps: lim.maxFps, maxMembers: lim.maxMembers, role: lim.roles[0] ?? null } };
}
export function streamCfg(room: typeof schema.rooms.$inferSelect, display: number, st: Settings, lim: Limits) {
  const e = effective(room, st, lim);
  // A desktop viewport taller than the stream is drawn at the stream's own size (same shape): Firefox paints and the
  // streamer captures fewer pixels instead of a 1080p window shrunk to 720p. Pages lay out at that width.
  const big = e.viewport !== 'mobile' && e.viewH > e.quality, viewW = big ? Math.round((e.viewW * e.quality) / e.viewH / 2) * 2 : e.viewW, viewH = big ? e.quality : e.viewH;
  return { display, codec: e.codec, height: e.quality, fps: e.fps, viewW, viewH };
}

/** Stream limits or fixed values changed in the panel: restart the picture where the result is different. */
export async function restreamAll(before: Settings, after: Settings, onlyOwner?: string, planBefore?: Plan | null, onlyRoom?: string, rolesBefore?: Role[]) {
  const roles = await allRoles();
  const q = db.select({ room: schema.rooms }).from(schema.browserSessions).innerJoin(schema.rooms, eq(schema.rooms.id, schema.browserSessions.roomId));
  for (const { room } of await q.where(onlyOwner ? and(eq(schema.browserSessions.status, 'running'), eq(schema.rooms.ownerId, onlyOwner)) : eq(schema.browserSessions.status, 'running'))) {
    if (onlyRoom && room.id !== onlyRoom) continue;
    const now = await planOf(room.ownerId), was = planBefore === undefined ? now : planBefore;
    const s = await getSession(room.id); if (!s) continue;
    // `was` null: what the room had is not known (a grace period ran out), so the picture is sent again to be safe.
    const a = was && streamCfg(room, s.display, before, limitsFor(was, before, rolesBefore ?? roles)), b = streamCfg(room, s.display, after, limitsFor(now, after, roles)); if (JSON.stringify(a) === JSON.stringify(b)) continue;
    const w = await getWorker(s.worker); if (w) await workerApi.startStream(w, room.id, b).catch((e) => console.warn('[settings] restream failed', room.id, (e as Error).message));
  }
}
/** The TURN settings changed: every open room's stream gets them for its next viewers. */
export async function turnChanged() {
  for (const { room } of await db.select({ room: schema.browserSessions.roomId }).from(schema.browserSessions).where(eq(schema.browserSessions.status, 'running'))) {
    const s = await getSession(room), w = s && (await getWorker(s.worker)); if (w) await workerApi.tellTurn(w, room).catch((e) => console.warn('[turn] not told', room, (e as Error).message));
  }
}
/** An account's plan changed (payment, cancellation, admin): its rooms get the new limits now, on every replica. */
export async function planChanged(uid: string, was: Plan | null, onlyRoom?: string) {
  forgetPlan(uid); await redis.publish('ow:plan', uid);
  await raiseAllowance(uid).catch((e) => console.warn('[usage] allowance', uid, (e as Error).message));  // an upgrade adds hours now; a downgrade waits for next month
  const st = await getSettings(); const lim = limitsFor(await planOf(uid), st, await allRoles());
  for (const room of await db.select().from(schema.rooms).where(and(eq(schema.rooms.ownerId, uid), isNull(schema.rooms.endedAt))))
    await publish(room.id, { t: 'room', room: { ...roomView(room, st, lim), name: room.name, visibility: room.visibility, hasPassword: !!room.passwordHash } }).catch(() => {});
  await restreamAll(st, st, uid, was, onlyRoom);
}

export class SessionError extends Error { constructor(public code: string, msg: string) { super(msg); } }

/** Returns the room's running session, starting one if needed. Safe under concurrency (lock per room). */
export async function ensureSession(roomId: string, userId: string, exclude?: string): Promise<Sess> {
  const cur = await getSession(roomId);
  const ch = cur && (await health(cur.worker));
  if (cur && ch && ch.sessions.some((x) => x.room === roomId)) return cur;
  const tok = await lockRoom(roomId);
  if (!tok) {
    // Someone else is starting or stopping this room: wait for them, then look again (once).
    for (let i = 0; i < 90; i++) { await Bun.sleep(500); if (!(await redis.exists(LOCK(roomId)))) break; }
    const s = await getSession(roomId); if (s) return s;
    if (!exclude && !(await redis.exists(LOCK(roomId)))) return ensureSession(roomId, userId, '__retry__');
    throw new SessionError('busy', 'server.the_session_is_starting_try');
  }
  try {
    if (await getSession(roomId)) { const again = await getSession(roomId); if (again && ((await health(again.worker))?.sessions.some((x) => x.room === roomId) || (await freshHealth(again.worker))?.sessions.some((x) => x.room === roomId))) return again; }
    { const c = await getSession(roomId); if (c) await endSession(roomId, 'worker lost', true, true); }
    const [room] = await db.select().from(schema.rooms).where(eq(schema.rooms.id, roomId));
    if (!room || room.endedAt) throw new SessionError('gone', 'server.this_room_has_ended');
    const st = await getSettings(); const lim = await ownerLimits(room.ownerId, st);
    if (!lim.s.browsersEnabled) throw new SessionError('paused', 'common.new_browsers_are_paused_for');
    // Reserve the owner's session slot atomically now (check + add in one step), not after the slow worker start:
    // two rooms starting at once can no longer both pass the limit. Released below if the start fails.
    if (!(await reserveSlot(room.ownerId, roomId, lim.maxBrowsers))) throw new SessionError('limit', LIMIT_MSG);
    const owner = room.ownerId; try {
    const phase = (p: 'worker' | 'browser' | 'stream') => publish(roomId, { t: 'session', state: 'starting', phase: p, since: Date.now() }).catch(() => {});
    await phase('worker');
    const home = !!(await (await import('./desktop')).homeOf(roomId));  // the owner lends a connection: Tor has no part in this room
    const w = await pickWorker(exclude === '__retry__' ? undefined : exclude, lim.s.regionChoice ? room.region : null, lim.roleIds, !home);  // a region only while the owner may still choose one
    if (!w) {
      // Tell "Tor is down" apart from "every worker is full": the first needs patience, the second the operator.
      const hs = await Promise.all((await listWorkers()).filter((x) => x.enabled).map(async (x) => { const h = await health(x.id); return h && { ok: h.ok, tor: torOnly(x.browser) ? h.torUp : h.tor }; }));
      if (!home && hs.some((h) => h?.ok) && !hs.some((h) => h?.ok && h.tor)) throw new SessionError('tor', 'server.the_shared_browser_isnt_online');
      throw new SessionError('capacity', 'server.no_free_browser_right_now');
    }
    // The owner's browser time and open browsers, checked and claimed in one transaction (see reserveBrowser).
    const dbId = await reserveBrowser(roomId, userId, room.ownerId, w.id, lim.maxBrowsers);
    const startFailed = () => db.update(schema.browserSessions).set({ status: 'ended', endedAt: new Date(), endReason: 'start failed' }).where(and(eq(schema.browserSessions.id, dbId), eq(schema.browserSessions.status, 'starting'))).catch(() => {});
    try {
    await phase('browser');
    // The browser opens at the room's viewport size, so the first frames are not a smaller window on a black screen.
    const view = streamCfg(room, 0, st, lim);
    const { display, gen: bgen } = await workerApi.startBrowser(w, roomId, await redis.getdel(`ow:resume:${roomId}`), { w: view.viewW, h: view.viewH }, view.fps, home, await redis.get(TZ(roomId)));
    await phase('stream');
    try {
      await workerApi.startStream(w, roomId, streamCfg(room, display, st, lim)).catch((e) => { throw new SessionError('stream', msg('server.stream_failed', (e as Error).message)); });
      // 'running' only once real video frames flow: a pipeline that is up but silent is not a session.
      const until = Date.now() + 20_000; let ok = false;
      while (Date.now() < until) { const h = await workerApi.streamHealth(w, roomId).catch(() => null); if (h?.frames > 0 && h.state === 'healthy') { ok = true; break; } if (h?.state === 'failed') break; await Bun.sleep(300); }
      if (!ok) { await workerApi.stopStream(w, roomId); throw new SessionError('stream', 'room.couldnt_start_the_stream'); }
    }
    catch (e) { await workerApi.stopStream(w, roomId); await workerApi.stopBrowser(w, roomId); throw e; }  // never leave an orphan pipeline
    let s: Sess;
    try {  // persistence failed: nothing must keep running unrecorded. Browser time counts from here, when the picture is there.
      await db.update(schema.browserSessions).set({ status: 'running', accountedUntil: new Date() }).where(eq(schema.browserSessions.id, dbId));
      s = { room: roomId, worker: w.id, display, bgen, dbId, startedBy: room.ownerId, startedAt: Date.now(), lastActive: Date.now(), status: 'running', browser: w.browser as Browser };
      await save(s);
    } catch (e) { await redis.del(K(roomId)).catch(() => {}); await db.update(schema.browserSessions).set({ status: 'ended', endedAt: new Date(), endReason: 'start failed', accountedUntil: null }).where(eq(schema.browserSessions.id, dbId)).catch(() => {});
      await workerApi.stopStream(w, roomId); await workerApi.stopBrowser(w, roomId); throw e; }
    // From here the session exists: a failed notification is not a failed start (and must not release the quota slot).
    await publish(roomId, { t: 'session', state: 'running' }).catch(() => {}); feed(roomId, 'started').catch(() => {});
    if (!exclude || exclude === '__retry__') roomOpened(room, userId).catch((e) => console.warn('[push]', (e as Error).message));  // not when a crashed browser comes back
    return s;
    } catch (e) { await startFailed(); throw e; }  // a start that never produced a picture is not counted
    } catch (e) { await redis.srem(USER(owner), roomId); throw e; }
  } finally { await unlockRoom(roomId, tok); }
}

/** Taking over a room whose browser runs: it will count against the new owner, so they need a free browser under their own
 *  plan and time left this month. Returns their limits (the caller claims the Redis slot with maxBrowsers). */
export async function takeoverLimits(uid: string) {
  const lim = await ownerLimits(uid), p = await periodOf(uid);
  if (p.usedSeconds >= p.allowanceSeconds) throw new SessionError('quota', 'server.your_browser_time_for_this');
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.browserSessions).where(and(eq(schema.browserSessions.ownerId, uid), inArray(schema.browserSessions.status, ['starting', 'running'])));
  if (n >= lim.maxBrowsers) throw new SessionError('limit', 'server.youve_reached_your_browser_limit');
  return lim;
}

const LIMIT_MSG = 'server.the_room_owner_has_reached';
/** Check the owner's month and open browsers and claim a 'starting' row, all under a lock on the owner's month row: two starts
 *  from two tabs at once cannot both pass. The row counts as open from here; its time counts only once it is 'running'. */
async function reserveBrowser(roomId: string, startedBy: string, ownerId: string, workerId: string, maxBrowsers: number) {
  return db.transaction(async (tx) => {
    const p = await periodOf(ownerId, tx, true);
    if (p.usedSeconds >= p.allowanceSeconds) throw new SessionError('quota', 'server.the_room_owners_browser_time');
    const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(schema.browserSessions).where(and(eq(schema.browserSessions.ownerId, ownerId), inArray(schema.browserSessions.status, ['starting', 'running'])));
    if (n >= maxBrowsers) throw new SessionError('limit', LIMIT_MSG);
    const [row] = await tx.insert(schema.browserSessions).values({ roomId, startedBy, ownerId, workerId, status: 'starting' }).returning({ id: schema.browserSessions.id });
    return row.id;
  });
}

// Token-owned room lock: start and stop never overlap, and only the holder can release it.
const LOCK = (room: string) => `ow:lock:room:${room}`;
const renewers = new Map<string, ReturnType<typeof setInterval>>();
/** Lock with a heartbeat: a slow start (Tor bootstrap, busy worker) keeps the lock instead of letting another request in. */
async function lockRoom(room: string) {
  const t = crypto.randomUUID(); if (!(await redis.set(LOCK(room), t, 'PX', 30000, 'NX'))) return null;
  renewers.set(t, setInterval(() => redis.eval("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('pexpire', KEYS[1], 30000) end return 0", 1, LOCK(room), t).catch(() => {}), 10000));
  return t;
}
async function unlockRoom(room: string, t: string) { clearInterval(renewers.get(t)); renewers.delete(t); await redis.eval("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end", 1, LOCK(room), t); }

/** Run fn holding the room's lifecycle lock, so it cannot interleave with a browser start or stop (used by ownership transfer). */
export async function withRoomLock<T>(roomId: string, fn: () => Promise<T>): Promise<T> {
  let tok: string | null = null; for (let i = 0; i < 90 && !(tok = await lockRoom(roomId)); i++) await Bun.sleep(500);
  if (!tok) throw new Error('server.the_room_is_busy_try');
  try { return await fn(); } finally { await unlockRoom(roomId, tok); }
}
export async function endSession(roomId: string, reason: string, crashed = false, held = false, dbId?: string, still?: () => Promise<boolean>) {
  let tok: string | null = null;
  if (!held) { for (let i = 0; i < 90 && !(tok = await lockRoom(roomId)); i++) await Bun.sleep(500); if (!tok) { console.warn(`[sessions] could not lock ${roomId} to end it (${reason}); the sweeper will retry`); return 'busy' as const; } }
  try { if (still && !(await still())) return 'gone' as const; return (await endLocked(roomId, reason, crashed, dbId)) ? 'ended' as const : 'gone' as const; } finally { if (tok) await unlockRoom(roomId, tok); }
}
async function endLocked(roomId: string, reason: string, crashed: boolean, dbId?: string) {
  const s = await getSession(roomId); if (!s || (dbId && s.dbId !== dbId)) return false;  // checked under the lock: never end a replacement
  await account(s.dbId).catch((e) => console.warn('[usage] final count failed', roomId, (e as Error).message));  // the last minute too
  await redis.del(K(roomId), `ow:title:${roomId}`); await redis.srem(USER(s.startedBy), roomId);
  const w = await getWorker(s.worker);
  // Idle close: keep the open tabs for an hour so the next start picks up where the room left off. Only this short-lived
  // Redis key holds them (no database, no disk); it is deleted on use, on room end, and expires on its own.
  if (w && reason === 'idle') { const f = await workerApi.resumeFile(w, roomId); if (f && f.length < 4_000_000) await redis.set(`ow:resume:${roomId}`, f, 'EX', 3600); }
  if (reason === 'room ended') await redis.del(`ow:resume:${roomId}`);
  if (w) await Promise.all([workerApi.stopStream(w, roomId), workerApi.stopBrowser(w, roomId)]);
  const m = await redis.hgetall(`ow:stats:${roomId}`);
  await db.update(schema.browserSessions).set({ status: crashed ? 'crashed' : 'ended', endReason: reason, endedAt: new Date(),
    avgRttMs: m.rtt ? +m.rtt : null, avgFps: m.fps ? +m.fps : null, avgKbps: m.kbps ? +m.kbps : null, encoder: m.encoder || null })
    .where(eq(schema.browserSessions.id, s.dbId));
  await redis.del(`ow:stats:${roomId}`, `ow:active:${roomId}`, `ow:warned:${roomId}`);
  await publish(roomId, { t: 'session', state: crashed ? 'recovering' : 'ended', reason }); feed(roomId, crashed ? 'crashed' : 'ended', { text: reason }).catch(() => {});
  return true;
}

const RESERVE = "if redis.call('sismember', KEYS[1], ARGV[1]) == 1 then return 1 end if redis.call('scard', KEYS[1]) >= tonumber(ARGV[2]) then return 0 end redis.call('sadd', KEYS[1], ARGV[1]) return 1";
/** Claim one of the user's concurrent-session slots for this room, atomically. */
export async function reserveSlot(userId: string, roomId: string, max: number) { return !!(await redis.eval(RESERVE, 1, USER(userId), roomId, String(max))); }
export async function releaseSlot(userId: string, roomId: string) { await redis.srem(USER(userId), roomId); }
/** Per-account lock for operations that change what an account owns (room creation, ownership transfer). */
export async function withAccountLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const k = `ow:acct:${userId}`, t = crypto.randomUUID(); let got = false;
  for (let i = 0; i < 100 && !(got = !!(await redis.set(k, t, 'PX', 30000, 'NX'))); i++) await Bun.sleep(100);
  if (!got) throw new Error('server.something_else_is_running_on');
  const renew = setInterval(() => redis.eval("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('pexpire', KEYS[1], 30000) end return 0", 1, k, t).catch(() => {}), 10000);
  try { return await fn(); } finally { clearInterval(renew); await redis.eval("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0", 1, k, t); }
}
/** Ownership moved: a running session now counts against the new owner's concurrent-session limit, not the old one's. */
export async function moveSessionOwner(roomId: string, from: string, to: string) {
  // Browser time: the old owner's share is counted and closed now, and a new row starts for the new owner. Called under the
  // room lock, so the session cannot end or be replaced meanwhile.
  const cur = await getSession(roomId); let dbId: string | null = null;
  if (cur) {
    await account(cur.dbId);
    dbId = await db.transaction(async (tx) => {
      const [old] = await tx.update(schema.browserSessions).set({ status: 'ended', endedAt: new Date(), endReason: 'ownership transferred' }).where(and(eq(schema.browserSessions.id, cur.dbId), eq(schema.browserSessions.status, 'running'))).returning();
      if (!old) return null;
      const [row] = await tx.insert(schema.browserSessions).values({ roomId, startedBy: old.startedBy, ownerId: to, workerId: old.workerId, status: 'running', accountedUntil: new Date(), encoder: old.encoder }).returning({ id: schema.browserSessions.id });
      return row.id;
    });
  }
  // One atomic step on the live record: a session that ended meanwhile is not brought back, and the quota sets move with it.
  await redis.eval(`local v = redis.call('get', KEYS[1]) if not v then return 0 end
    local s = cjson.decode(v) s.startedBy = ARGV[2] if ARGV[3] ~= '' then s.dbId = ARGV[3] end redis.call('set', KEYS[1], cjson.encode(s), 'KEEPTTL')
    redis.call('srem', KEYS[2], ARGV[1]) redis.call('sadd', KEYS[3], ARGV[1]) return 1`, 3, K(roomId), USER(from), USER(to), roomId, to, dbId ?? '');
}
export async function sessionsOf(userId: string) { return redis.scard(USER(userId)); }
export async function touch(roomId: string, force = false) {
  // Activity lives in its own key: rewriting the session record here could bring back a session that was just ended.
  const k = `ow:touch:${roomId}`; if (force || (await redis.set(k, '1', 'EX', 5, 'NX'))) await redis.set(`ow:active:${roomId}`, String(Date.now()), 'EX', 86400);
}
export async function viewerBeat(roomId: string, sockId: string) { await redis.zadd(VIEWERS(roomId), Date.now(), sockId); }
export async function viewerGone(roomId: string, sockId: string) { await redis.zrem(VIEWERS(roomId), sockId); }
export async function viewerCount(roomId: string) { await redis.zremrangebyscore(VIEWERS(roomId), 0, Date.now() - 30_000); return redis.zcard(VIEWERS(roomId)); }

/** Replace a broken session. One recovery per room at a time, and only of the session that was observed broken (dbId):
 *  a late duplicate (crash callback + sweeper) must never tear down the replacement. */
export async function recover(roomId: string, why: string, dbId?: string) {
  const tok = crypto.randomUUID(); if (!(await redis.set(`ow:recover:${roomId}`, tok, 'PX', 30000, 'NX'))) return 'busy' as const;  // another recovery is running: callers may retry
  const release = () => redis.eval("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0", 1, `ow:recover:${roomId}`, tok).catch(() => {});
  try {
    const s = await getSession(roomId); if (!s || (dbId && s.dbId !== dbId)) { await release(); return; }
    // Only restart what *we* ended: 'gone' means someone (an admin, the owner) stopped it meanwhile; 'busy' means retry later.
    const r = await endSession(roomId, why, true, false, s.dbId); if (r !== 'ended') { await release(); return r; }
    await freshHealth(s.worker).catch(() => null);  // occupancy just dropped: don't let a stale "full" snapshot refuse the restart
    if ((await viewerCount(roomId)) === 0) { await release(); return; }
    // The restart runs in the background (the sweeper must not wait on a 20 s frame gate); the lock lasts until it settles.
    ensureSession(roomId, s.startedBy, s.worker).catch((e) => publish(roomId, { t: 'session', state: 'ended', reason: String(e.message) })).finally(release);
  } catch (e) { await release(); throw e; }
}

export function startSweeper() {
  onWorkerCrash(async (room, gen) => { const s = await getSession(room); if (!s || (gen && s.bgen && s.bgen !== gen)) return; if ((await recover(room, 'browser crashed', s.dbId)) === 'busy') throw new Error('room busy, retry'); });  // the report names the browser that died: a replacement is never ended by it  // bind to the session alive *now*: a later replacement is never ended by this event
  const sweep = async () => {
    if (!(await redis.set('ow:lock:sweeper', '1', 'PX', 9000, 'NX'))) return;
    const st = await getSettings(); const now = Date.now();
    // Reconcile quota slots: a slot whose room has no session and is not mid-start (room lock free) leaked from a crash.
    for await (const keys of redis.scanStream({ match: 'ow:usess:*', count: 100 })) for (const uk of keys as string[]) {
      for (const room of await redis.smembers(uk)) await redis.eval("if redis.call('exists', KEYS[2]) == 0 and redis.call('exists', KEYS[3]) == 0 then return redis.call('srem', KEYS[1], ARGV[1]) end return 0", 3, uk, K(room), LOCK(room), room);
    }
    const known = new Set<string>();
    for await (const keys of redis.scanStream({ match: 'ow:sess:*', count: 100 })) for (const k of keys as string[]) {
      const s: Sess | null = JSON.parse((await redis.get(k)) || 'null'); if (!s) continue;
      let h = await health(s.worker);
      // Cached health is up to 5 s old: a just-started session may not be in it yet. Confirm with a live probe before acting.
      if (!h || !h.sessions.some((x) => x.room === s.room)) h = await freshHealth(s.worker);
      if (!h) { await recover(s.room, 'worker unhealthy', s.dbId); continue; }
      known.add(`${s.worker}/${s.room}`);
      if (!h.sessions.some((x) => x.room === s.room)) { await recover(s.room, 'browser gone', s.dbId); continue; }
      // A pipeline the streamer gave up on (restart budget spent, display lost) will not come back by itself.
      const sr = h.stream?.rooms?.find((x: any) => x.room === s.room);
      if (sr?.state === 'failed') { await recover(s.room, 'stream failed', s.dbId); continue; }
      // Browser fine but the streaming engine unreachable: three sweeps in a row (~30 s) before replacing the session.
      if (!h.stream) { if ((await redis.incr(`ow:sfail:${s.room}`)) >= 3) { await redis.del(`ow:sfail:${s.room}`); await recover(s.room, 'stream unreachable', s.dbId); continue; } await redis.expire(`ow:sfail:${s.room}`, 120); }
      else await redis.del(`ow:sfail:${s.room}`);
      // Streaming engine restarted and lost the room: give it the pipeline back, the browser keeps running.
      if (h.stream && !h.stream.rooms.some((x: any) => x.room === s.room)) {
        const [room] = await db.select().from(schema.rooms).where(eq(schema.rooms.id, s.room)); const w = await getWorker(s.worker);
        if (room && w) await workerApi.startStream(w, s.room, streamCfg(room, s.display, st, await ownerLimits(room.ownerId, st))).catch(() => {});
      }
      // How long a browser may stay open is the room owner's (their roles may change it or make it unlimited).
      const ol = (await ownerLimits(s.startedBy, st)).s;
      if (now - s.startedAt > ol.maxMin * 60_000) { await endSession(s.room, 'max duration', false, false, s.dbId); continue; }
      const active = Math.max(s.lastActive, Number((await redis.get(`ow:active:${s.room}`)) || 0));
      if (now - active > ol.idleMin * 60_000) { await endSession(s.room, 'idle', false, false, s.dbId, async () => { const c = await getSession(s.room); return !!c && Date.now() - Math.max(c.lastActive, Number((await redis.get(`ow:active:${s.room}`)) || 0)) > ol.idleMin * 60_000; }); continue; }
      // Warn two minutes ahead, so whoever is watching can keep the browser alive (idle) or at least knows (max).
      const idleAt = active + ol.idleMin * 60_000, maxAt = s.startedAt + ol.maxMin * 60_000;
      // The earliest deadline wins: never offer "keep going" when the hard limit comes first.
      const cands = [idleAt - now < 120_000 && { kind: 'idle', at: idleAt }, maxAt - now < 300_000 && { kind: 'max', at: maxAt }].filter(Boolean) as { kind: string; at: number }[];
      // Ties go to the hard limit: "keep going" must never be offered for a deadline that cannot move.
      const warn = cands.sort((x, y) => x.at - y.at || (x.kind === 'max' ? -1 : 1))[0] ?? null;
      const wk = `ow:warned:${s.room}`;
      const had = await redis.get(wk);
      if (!warn && had?.startsWith('idle:')) { await redis.del(wk); await publish(s.room, { t: 'expiry', kind: null, only: 'idle' }); }
      if (warn && had !== `${warn.kind}:${warn.at}`) { await redis.set(wk, `${warn.kind}:${warn.at}`, 'EX', 900); await publish(s.room, { t: 'expiry', ...warn }); }
      if ((await viewerCount(s.room)) === 0) {
        const since = Number((await redis.get(`ow:empty:${s.room}`)) || 0);
        if (!since) await redis.set(`ow:empty:${s.room}`, String(now), 'EX', 3600);
        else if (now - since > ol.reconnectGraceSec * 1000) { await redis.del(`ow:empty:${s.room}`); await endSession(s.room, 'no viewers', false, false, s.dbId, async () => (await viewerCount(s.room)) === 0); }
      } else await redis.del(`ow:empty:${s.room}`);
    }
    // Orphans: browsers a worker runs that the control plane has no record of (e.g. Redis lost its state).
    // They may hold someone's logged-in tabs, so they are destroyed, never reused. Skip rooms being started right now.
    // Two worker records can point at the same machine (one box serving two regions): a browser any of them owns is not an orphan.
    const all = await listWorkers();
    const twins = (w: (typeof all)[number]) => all.filter((o) => o.browserUrl === w.browserUrl).map((o) => o.id);
    const seen = new Set<string>();
    for (const w of all) {
      if (seen.has(w.browserUrl)) continue; seen.add(w.browserUrl);
      const h = await health(w.id); if (!h) continue;
      const ids = twins(w);
      for (const x of h.sessions) if (!ids.some((id) => known.has(`${id}/${x.room}`)) && !(await redis.exists(`ow:lock:room:${x.room}`)) && !ids.includes((await getSession(x.room))?.worker ?? '')) {
        console.log(`[sweeper] orphan browser ${x.room} on ${w.id}: stopping`); await Promise.all([workerApi.stopStream(w, x.room), workerApi.stopBrowser(w, x.room)]); await publish(x.room, { t: 'session', state: 'ended', reason: 'session lost' });
      }
    }
    // Last in the sweep: a browser it closes is not in this sweep's (older) health snapshot, so it is never taken for an orphan.
    if (await redis.set('ow:lock:usage', '1', 'PX', 58_000, 'NX')) await usageTick().catch((e) => console.warn('[usage]', (e as Error).message));
  };
  // A database or Redis hiccup skips one round; it must not take the whole server down.
  setInterval(() => sweep().catch((e) => console.error('[sweeper]', (e as Error).message)), 10_000);
}

/** Once a minute: count browser time, warn rooms whose owner runs low, close browsers whose owner has none left (the room stays).
 *  Overshoot is at most this minute. A 'starting' row older than two minutes whose room is not being started leaked from a crash. */
async function usageTick() {
  for (const c of await account()) {
    const level = levelOf(c.usedSeconds, c.allowanceSeconds), rooms = await runningRoomsOf(c.userId);
    if (level > c.warned && (await markWarned(c.userId, level)))
      for (const room of rooms) await publish(room, { t: 'usage', level, left: Math.max(0, c.allowanceSeconds - c.usedSeconds), allowance: c.allowanceSeconds, resetsAt: +c.endsAt }).catch(() => {});
    if (level === 4) for (const room of rooms) { console.log(`[usage] ${c.userId} has no browser time left: closing ${room}`); await endSession(room, 'quota'); }
  }
  // A failed payment's grace period ran out: nothing else announces it, so the owner's open rooms get the free limits now.
  // Once per failure (the key carries when it started), and only for accounts that still have rooms open.
  const st = await getSettings();
  for (const r of await db.select({ uid: schema.userPlans.userId, since: schema.userPlans.pastDueSince }).from(schema.userPlans)
    .where(and(eq(schema.userPlans.status, 'past_due'), lt(schema.userPlans.pastDueSince, new Date(Date.now() - st.pastDueGraceDays * 86_400_000)))))
    if (r.since && (await redis.set(`ow:graceover:${r.uid}:${+r.since}`, '1', 'EX', 40 * 86400, 'NX'))) await planChanged(r.uid, null).catch((e) => console.warn('[usage] grace over', r.uid, (e as Error).message));
  // A role given until a date ran out in the last minutes: the holder's open rooms get their remaining roles' values now.
  for (const r of await db.select({ uid: schema.userRoles.userId, role: schema.userRoles.roleId, at: schema.userRoles.expiresAt }).from(schema.userRoles).where(and(lt(schema.userRoles.expiresAt, new Date()), gt(schema.userRoles.expiresAt, new Date(Date.now() - 300_000)))))
    if (await redis.set(`ow:roleover:${r.uid}:${r.role}:${+r.at!}`, '1', 'EX', 3600, 'NX')) { await planChanged(r.uid, null).catch((e) => console.warn('[roles] expired', r.uid, (e as Error).message)); await (await import('./roles')).syncAdmin(r.uid).catch(() => {}); }
  for (const r of await db.select({ id: schema.browserSessions.id, room: schema.browserSessions.roomId }).from(schema.browserSessions).where(and(eq(schema.browserSessions.status, 'starting'), lt(schema.browserSessions.startedAt, new Date(Date.now() - 120_000)))))
    if (!(await redis.exists(LOCK(r.room)))) await db.update(schema.browserSessions).set({ status: 'ended', endedAt: new Date(), endReason: 'start lost' }).where(and(eq(schema.browserSessions.id, r.id), eq(schema.browserSessions.status, 'starting')));
}

/** After a restart of the whole stack, rows still marked running belong to no browser any more. */
export async function reconcileOnBoot() {
  const rows = await db.select().from(schema.browserSessions).where(and(inArray(schema.browserSessions.status, ['running', 'starting']), isNull(schema.browserSessions.endedAt)));
  for (const r of rows) if (!(await getSession(r.roomId))) await db.update(schema.browserSessions).set({ status: 'ended', endReason: 'stack restart', endedAt: new Date() }).where(eq(schema.browserSessions.id, r.id));
}
