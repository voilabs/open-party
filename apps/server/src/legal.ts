// Terms acceptance, "my data" export and retention. What is kept and for how long is described to users on the site's /privacy page
// (apps/web/src/pages/Legal.tsx) and in docs/SECURITY.md: change the three together.
import { and, eq, isNotNull, isNull, lt, or } from 'drizzle-orm';
import { db, schema } from './db';
import { redis } from './redis';

/** Bump when the terms or the privacy notice change in substance: everyone is asked again. */
export const TERMS = '2026-12-26.2';
export const KEEP = { endedRooms: 30, sessionLogs: 90, reports: 365, adminLog: 180, billingEvents: 3650 };  // days

const yes = new Set<string>();  // only positive answers are cached; acceptance is never taken back, only superseded by a new version
export async function hasAccepted(uid: string) {
  if (yes.has(uid)) return true;
  const C = schema.userConsents; const [r] = await db.select({ id: C.id }).from(C).where(and(eq(C.userId, uid), eq(C.version, TERMS))).limit(1);
  if (r) { if (yes.size > 50_000) yes.clear(); yes.add(uid); } return !!r;
}
export const accept = async (uid: string) => { await db.insert(schema.userConsents).values({ userId: uid, version: TERMS }).onConflictDoNothing(); };

/** Everything stored under this account, without secrets (password hash, session and OAuth tokens, room password hashes). */
export async function exportUser(uid: string) {
  const s = schema; const mine = <T extends { userId: any }>(t: T) => eq(t.userId, uid);
  const [[user], sessions, accounts, consents, [preferences], ownedRooms, memberships, messages, saved, invites, browserSessions, reports, [plan], desktopApps, filmNights, notifications, friends, usage] = await Promise.all([
    db.select().from(s.user).where(eq(s.user.id, uid)),
    db.select({ createdAt: s.session.createdAt, updatedAt: s.session.updatedAt, expiresAt: s.session.expiresAt, ipAddress: s.session.ipAddress, userAgent: s.session.userAgent }).from(s.session).where(mine(s.session)),
    db.select({ provider: s.account.providerId, createdAt: s.account.createdAt }).from(s.account).where(mine(s.account)),
    db.select({ version: s.userConsents.version, acceptedAt: s.userConsents.acceptedAt }).from(s.userConsents).where(mine(s.userConsents)),
    db.select().from(s.userPreferences).where(mine(s.userPreferences)),
    db.select({ id: s.rooms.id, name: s.rooms.name, visibility: s.rooms.visibility, createdAt: s.rooms.createdAt, endedAt: s.rooms.endedAt }).from(s.rooms).where(eq(s.rooms.ownerId, uid)),
    db.select({ room: s.rooms.name, roomId: s.rooms.id, role: s.roomMembers.role, canControl: s.roomMembers.canControl, banned: s.roomMembers.banned, joinedAt: s.roomMembers.joinedAt }).from(s.roomMembers).innerJoin(s.rooms, eq(s.rooms.id, s.roomMembers.roomId)).where(mine(s.roomMembers)),
    db.select({ roomId: s.roomMessages.roomId, body: s.roomMessages.body, media: s.roomMessages.media, createdAt: s.roomMessages.createdAt }).from(s.roomMessages).where(mine(s.roomMessages)).orderBy(s.roomMessages.createdAt),
    db.select({ roomId: s.savedMessages.roomId, messageId: s.savedMessages.messageId, savedAt: s.savedMessages.createdAt }).from(s.savedMessages).where(mine(s.savedMessages)),
    db.select({ roomId: s.roomInvites.roomId, createdAt: s.roomInvites.createdAt, expiresAt: s.roomInvites.expiresAt, uses: s.roomInvites.uses, revoked: s.roomInvites.revoked }).from(s.roomInvites).where(eq(s.roomInvites.createdBy, uid)),
    db.select({ roomId: s.browserSessions.roomId, startedAt: s.browserSessions.startedAt, endedAt: s.browserSessions.endedAt, endReason: s.browserSessions.endReason }).from(s.browserSessions).where(eq(s.browserSessions.startedBy, uid)),
    db.select({ roomId: s.reports.roomId, reason: s.reports.reason, detail: s.reports.detail, createdAt: s.reports.createdAt }).from(s.reports).where(eq(s.reports.reporterId, uid)),
    db.select().from(s.userPlans).where(mine(s.userPlans)),
    db.select({ computer: s.desktopDevices.name, linkedAt: s.desktopDevices.createdAt, lastSeenAt: s.desktopDevices.lastSeenAt }).from(s.desktopDevices).where(mine(s.desktopDevices)),
    db.select({ roomId: s.roomNights.roomId, title: s.roomNights.title, startsAt: s.roomNights.startsAt, answer: s.roomNightAnswers.answer }).from(s.roomNightAnswers).innerJoin(s.roomNights, eq(s.roomNights.roomId, s.roomNightAnswers.roomId)).where(mine(s.roomNightAnswers)),
    db.select({ endpoint: s.pushSubscriptions.endpoint, rooms: s.pushSubscriptions.rooms, nights: s.pushSubscriptions.nights, createdAt: s.pushSubscriptions.createdAt }).from(s.pushSubscriptions).where(mine(s.pushSubscriptions)),
    db.select().from(s.friendships).where(or(mine(s.friendships), eq(s.friendships.friendId, uid))),
    db.select({ startsAt: s.usagePeriods.startsAt, endsAt: s.usagePeriods.endsAt, usedSeconds: s.usagePeriods.usedSeconds }).from(s.usagePeriods).where(mine(s.usagePeriods)),
  ]);
  return { exportedAt: new Date(), account: user, signInMethods: accounts, sessions, acceptedTerms: consents, preferences: preferences ?? null, ownedRooms, memberships, messages, savedMessages: saved, invites, browserSessions, reports, plan: plan ?? null, desktopApps, filmNights, notifications, friends, usage };
}

/** A deleted account's rooms go with it: close their browsers and tell whoever is inside. */
export async function closeRoomsOf(uid: string) {
  const { endSession, publish } = await import('./sessions');
  const own = await db.select({ id: schema.rooms.id }).from(schema.rooms).where(and(eq(schema.rooms.ownerId, uid), isNull(schema.rooms.endedAt)));
  for (const r of own) { await db.update(schema.rooms).set({ endedAt: new Date() }).where(eq(schema.rooms.id, r.id)); await endSession(r.id, 'room ended'); await publish(r.id, { t: 'room-ended' }); }
}

export function startRetention() {
  const run = async () => {
    if (!(await redis.set('ow:lock:retention', '1', 'EX', 3600, 'NX'))) return;
    const s = schema, now = new Date(), ago = (d: number) => new Date(Date.now() - d * 86_400_000);
    await db.delete(s.session).where(lt(s.session.expiresAt, now));
    await db.delete(s.verification).where(lt(s.verification.expiresAt, now));
    await db.delete(s.roomInvites).where(or(lt(s.roomInvites.expiresAt, ago(KEEP.endedRooms)), and(eq(s.roomInvites.revoked, true), lt(s.roomInvites.createdAt, ago(KEEP.endedRooms)))));
    await db.delete(s.rooms).where(lt(s.rooms.endedAt, ago(KEEP.endedRooms)));  // memberships, invites and logs go with the room
    await db.delete(s.browserSessions).where(and(isNotNull(s.browserSessions.endedAt), lt(s.browserSessions.endedAt, ago(KEEP.sessionLogs))));
    await db.delete(s.adminLog).where(lt(s.adminLog.createdAt, ago(KEEP.adminLog)));
    await db.delete(s.reports).where(lt(s.reports.resolvedAt, ago(KEEP.reports)));
    await db.delete(s.billingEvents).where(lt(s.billingEvents.receivedAt, ago(KEEP.billingEvents)));
  };
  const safe = () => run().catch((e) => console.error('[retention]', (e as Error).message));
  setTimeout(safe, 90_000); setInterval(safe, 6 * 3600_000);
}
