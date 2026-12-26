import { and, eq, count, sql } from 'drizzle-orm';
import { db, schema } from './db';
import { ownerLimits } from './plans';

export type Room = typeof schema.rooms.$inferSelect;
export type Member = typeof schema.roomMembers.$inferSelect;
export type Access = { room: Room; member: Member | null; isOwner: boolean; isMod: boolean; canControl: boolean; isAdmin: boolean };

/** Admins get extra rights in public rooms only. In a private room an admin is an ordinary user: no invite, no access.
 *  They can still end it (DELETE /rooms/:id), which reveals nothing about it. */

export async function roomAccess(roomId: string, userId: string, admin = false): Promise<Access | null> {
  if (!/^[0-9a-f-]{36}$/i.test(roomId)) return null;
  const [room] = await db.select().from(schema.rooms).where(eq(schema.rooms.id, roomId));
  if (!room || room.endedAt) return null;
  const isAdmin = admin && room.visibility === 'public';
  const [member] = await db.select().from(schema.roomMembers).where(and(eq(schema.roomMembers.roomId, roomId), eq(schema.roomMembers.userId, userId)));
  if (member?.banned && !isAdmin) return null;
  const isOwner = room.ownerId === userId;
  const isMod = isOwner || member?.role === 'moderator' || isAdmin;
  return { room, member: member ?? null, isOwner, isMod, canControl: isMod || !!member?.canControl, isAdmin };
}

export async function memberCount(roomId: string) {
  const [r] = await db.select({ n: count() }).from(schema.roomMembers).where(and(eq(schema.roomMembers.roomId, roomId), eq(schema.roomMembers.banned, false)));
  return r.n;
}

/** Adds the user to the room if allowed (capacity, ban). Returns the member row. */
/** Adds the user to the room if allowed (capacity, ban, invite uses). One transaction with the room row (and invite row)
 *  locked, so concurrent joins can neither overfill the room nor overuse a single-use invite. */
export async function addMember(room: Room, userId: string, inviteId?: string, check?: (cur: Room) => Promise<void>) {
  return db.transaction(async (tx) => {
    // Re-read the room under the lock: capacity, defaults or an ended room may have changed since the caller loaded it.
    const [cur] = await tx.select().from(schema.rooms).where(eq(schema.rooms.id, room.id)).for('update');
    if (!cur || cur.endedAt) throw new Error('server.room_not_found'); room = cur;
    const [existing] = await tx.select().from(schema.roomMembers).where(and(eq(schema.roomMembers.roomId, room.id), eq(schema.roomMembers.userId, userId)));
    if (existing) { if (existing.banned) throw new Error('server.you_were_removed_from_this'); return existing; }
    if (check) await check(room);  // caller's rules (visibility, password) against the locked, current row
    if (inviteId) {
      const r = await tx.execute(sql`update room_invites set uses = uses + 1 where id = ${inviteId} and revoked = false and (max_uses is null or uses < max_uses) and (expires_at is null or expires_at > now()) returning id`);
      if (!(r as any).length && !(r as any).rows?.length) throw new Error('server.the_invite_is_invalid_or');
    }
    const [{ n }] = await tx.select({ n: count() }).from(schema.roomMembers).where(and(eq(schema.roomMembers.roomId, room.id), eq(schema.roomMembers.banned, false)));
    // The owner's plan caps the room too: a room made under premium keeps its setting, but fills at the free limit after a downgrade.
    if (n >= Math.min(room.maxMembers, (await ownerLimits(room.ownerId)).maxMembers)) throw new Error('server.the_room_is_full');
    const [m] = await tx.insert(schema.roomMembers).values({ roomId: room.id, userId, role: room.ownerId === userId ? 'owner' : 'member', canControl: room.ownerId === userId || room.defaultCanControl }).returning();
    return m;
  });
}
