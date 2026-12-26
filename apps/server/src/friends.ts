// Friends: requests, the list with what each friend is doing, and knocking on a private room a friend is in.
import { and, count, eq, inArray, or } from 'drizzle-orm';
import { db, schema } from './db';
import { redis } from './redis';
import { publish } from './sessions';

export class FriendError extends Error { constructor(public status: number, msg: string) { super(msg); } }

/** Which room a user's open tab is in. Set by the hub on join and on its heartbeat, so a crashed replica's value runs out. */
export const WHERE = (u: string) => `ow:where:${u}`;
export const WHERE_TTL = 90;
const KNOCK = (room: string, u: string) => `ow:knock:${room}:${u}`;
const KNOCK_RES = (room: string, u: string) => `ow:knockres:${room}:${u}`;
const KNOCK_TTL = 120;

export type Activity = { roomId: string; name: string | null; visibility: 'public' | 'private'; live: boolean; hasPassword: boolean;
  /** what the viewer can do: open (already a member), join (public), knock (private, a friend is inside), none (banned) */
  action: 'open' | 'join' | 'knock' | 'none' };
type Person = { id: string; name: string; username: string | null; image: string | null };

const people = (ids: string[]) => ids.length ? db.select({ id: schema.user.id, name: schema.user.name, username: schema.user.displayUsername, image: schema.user.image })
  .from(schema.user).where(inArray(schema.user.id, ids)) : Promise.resolve([] as Person[]);

/** What each of `ids` is doing, as `viewer` may see it: a private room's name stays hidden unless the viewer is in it. */
export async function activityOf(viewer: string, ids: string[]) {
  const out = new Map<string, Activity>(); if (!ids.length) return out;
  const where = await redis.mget(...ids.map(WHERE)); const roomIds = [...new Set(where.filter((x): x is string => !!x))]; if (!roomIds.length) return out;
  const rooms = await db.select({ id: schema.rooms.id, name: schema.rooms.name, visibility: schema.rooms.visibility, endedAt: schema.rooms.endedAt, passwordHash: schema.rooms.passwordHash })
    .from(schema.rooms).where(inArray(schema.rooms.id, roomIds));
  const mine = await db.select({ roomId: schema.roomMembers.roomId, banned: schema.roomMembers.banned }).from(schema.roomMembers)
    .where(and(eq(schema.roomMembers.userId, viewer), inArray(schema.roomMembers.roomId, roomIds)));
  const live = await Promise.all(roomIds.map((r) => redis.exists(`ow:sess:${r}`)));
  const byId = new Map(rooms.filter((r) => !r.endedAt).map((r) => [r.id, r])), mem = new Map(mine.map((m) => [m.roomId, m.banned])), on = new Map(roomIds.map((r, i) => [r, !!live[i]]));
  ids.forEach((id, i) => { const r = where[i] && byId.get(where[i]!); if (!r) return; const m = mem.get(r.id);
    const action = m === true ? 'none' : m === false ? 'open' : r.visibility === 'public' ? 'join' : 'knock';
    out.set(id, { roomId: r.id, name: action === 'open' || r.visibility === 'public' ? r.name : null, visibility: r.visibility, live: on.get(r.id) ?? false, hasPassword: !!r.passwordHash && action === 'join', action }); });
  return out;
}

/** 'friends' | 'outgoing' (you asked) | 'incoming' (they asked) | 'none' */
export async function relation(me: string, other: string) {
  const rows = await db.select().from(schema.friendships).where(or(and(eq(schema.friendships.userId, me), eq(schema.friendships.friendId, other)), and(eq(schema.friendships.userId, other), eq(schema.friendships.friendId, me))));
  const out = rows.find((r) => r.userId === me), inc = rows.find((r) => r.userId === other);
  return out?.status === 'accepted' ? 'friends' : out ? 'outgoing' : inc ? 'incoming' : 'none';
}
export const areFriends = async (a: string, b: string) => (await relation(a, b)) === 'friends';

export async function friendsOf(me: string) {
  const out = await db.select().from(schema.friendships).where(eq(schema.friendships.userId, me));
  const inc = await db.select().from(schema.friendships).where(and(eq(schema.friendships.friendId, me), eq(schema.friendships.status, 'pending')));
  const ids = [...new Set([...out.map((r) => r.friendId), ...inc.map((r) => r.userId)])]; const ps = new Map((await people(ids)).map((p) => [p.id, p]));
  const friendIds = out.filter((r) => r.status === 'accepted').map((r) => r.friendId); const act = await activityOf(me, friendIds);
  const pick = (id: string) => ps.get(id);
  return {
    friends: friendIds.map((id) => pick(id) && { ...pick(id)!, activity: act.get(id) ?? null }).filter(Boolean)
      .sort((a: any, b: any) => +!!b.activity - +!!a.activity || a.name.localeCompare(b.name)),
    incoming: inc.map((r) => pick(r.userId) && { ...pick(r.userId)!, at: r.createdAt }).filter(Boolean),
    outgoing: out.filter((r) => r.status === 'pending').map((r) => pick(r.friendId) && { ...pick(r.friendId)!, at: r.createdAt }).filter(Boolean),
  };
}

/** Sends a request, or accepts theirs if they already asked. Returns the new relation. */
export async function befriend(me: string, other: string) {
  if (me === other) throw new FriendError(400, 'server.you_cant_add_yourself_as');
  const [u] = await db.select({ id: schema.user.id, banned: schema.user.banned }).from(schema.user).where(eq(schema.user.id, other)); if (!u || u.banned) throw new FriendError(404, 'server.user_not_found');
  const rel = await relation(me, other); if (rel === 'friends' || rel === 'outgoing') return rel;
  if (rel === 'incoming') return db.transaction(async (tx) => {
    await tx.update(schema.friendships).set({ status: 'accepted' }).where(and(eq(schema.friendships.userId, other), eq(schema.friendships.friendId, me)));
    await tx.insert(schema.friendships).values({ userId: me, friendId: other, status: 'accepted' }).onConflictDoUpdate({ target: [schema.friendships.userId, schema.friendships.friendId], set: { status: 'accepted' } });
    return 'friends' as const; });
  const [{ n }] = await db.select({ n: count() }).from(schema.friendships).where(and(eq(schema.friendships.userId, me), eq(schema.friendships.status, 'pending')));
  if (n >= 100) throw new FriendError(429, 'server.you_have_too_many_pending');
  await db.insert(schema.friendships).values({ userId: me, friendId: other }).onConflictDoNothing(); return 'outgoing' as const;
}
/** Unfriend, decline or cancel: whatever is between the two goes. */
export const unfriend = (me: string, other: string) => db.delete(schema.friendships).where(or(and(eq(schema.friendships.userId, me), eq(schema.friendships.friendId, other)), and(eq(schema.friendships.userId, other), eq(schema.friendships.friendId, me))));

// ---------- Knocking ----------
/** A friend of someone inside a private room asks to come in; the room's moderators see it and decide. */
export async function knock(room: string, me: { id: string; name: string; image: string | null }) {
  const ids = (await db.select({ id: schema.friendships.friendId }).from(schema.friendships).where(and(eq(schema.friendships.userId, me.id), eq(schema.friendships.status, 'accepted')))).map((r) => r.id);
  const where = ids.length ? await redis.mget(...ids.map(WHERE)) : [];
  if (!where.includes(room)) throw new FriendError(403, 'server.you_have_no_friends_in');
  await redis.del(KNOCK_RES(room, me.id));
  const fresh = await redis.set(KNOCK(room, me.id), JSON.stringify({ id: me.id, name: me.name, image: me.image, at: Date.now() }), 'EX', KNOCK_TTL, 'NX');
  if (fresh) await publish(room, { t: 'knock', user: { id: me.id, name: me.name, image: me.image } });
  return { state: 'waiting' as const };
}
export async function knockState(room: string, me: string) {
  const res = await redis.get(KNOCK_RES(room, me)); if (res) return { state: res as 'accepted' | 'denied' };
  return { state: (await redis.exists(KNOCK(room, me))) ? 'waiting' as const : 'expired' as const };
}
export async function cancelKnock(room: string, me: string) { if (await redis.del(KNOCK(room, me))) await publish(room, { t: 'knock-done', uid: me }); }
export async function knocks(room: string) {
  const keys: string[] = []; let cur = '0'; do { const [c, k] = await redis.scan(cur, 'MATCH', KNOCK(room, '*'), 'COUNT', 200); cur = c; keys.push(...k); } while (cur !== '0');
  const vals = keys.length ? await redis.mget(...keys) : []; return vals.filter(Boolean).map((v) => JSON.parse(v!)).sort((a, b) => a.at - b.at);
}
/** Takes the knock out of the queue; true if it was still there. The caller adds the member before calling `answered`. */
export const takeKnock = async (room: string, uid: string) => (await redis.del(KNOCK(room, uid))) > 0;
export async function answered(room: string, uid: string, ok: boolean) {
  await redis.set(KNOCK_RES(room, uid), ok ? 'accepted' : 'denied', 'EX', KNOCK_TTL); await publish(room, { t: 'knock-done', uid });
}
