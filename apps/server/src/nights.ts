// Film nights: a room's next planned evening. One per room; the room's moderators set it, members say whether they are coming.
// Those who said yes get one notification an hour before, or an email when no device of theirs takes notifications. The plan and its answers are deleted three hours after it started, or when the room ends.
import { and, eq, inArray, isNotNull, isNull, lt, lte, gt, or } from 'drizzle-orm';
import { db, schema } from './db';
import { env } from './env';
import { mailReady, sendTemplate } from './mail';
import { redis } from './redis';
import { publish } from './sessions';
import { nightPlanned, nightSoon } from './push';

const N = schema.roomNights, A = schema.roomNightAnswers;
export const ANSWERS = ['yes', 'maybe', 'no'] as const;
export type Answer = (typeof ANSWERS)[number];
/** How long after its start a night still shows ("started"), and how far ahead one can be planned. */
export const OVER = 3 * 3600_000, AHEAD = 90 * 86_400_000;
const REMIND = 60 * 60_000;
export type Night = { title: string; at: number; by: string | null; mail: boolean; answers: { id: string; name: string; image: string | null; a: Answer }[] };

export async function nightsOf(rooms: string[]): Promise<Map<string, Night>> {
  const out = new Map<string, Night>(); if (!rooms.length) return out;
  const rows = await db.select({ night: N, by: schema.user.name }).from(N).leftJoin(schema.user, eq(schema.user.id, N.createdBy)).where(and(inArray(N.roomId, rooms), gt(N.startsAt, new Date(Date.now() - OVER))));
  if (!rows.length) return out;
  const mail = await mailReady();
  for (const r of rows) out.set(r.night.roomId, { title: r.night.title, at: +r.night.startsAt, by: r.by, mail, answers: [] });
  // Only people still in the room: someone who left or was removed no longer counts as coming.
  const M = schema.roomMembers;
  const said = await db.select({ room: A.roomId, id: A.userId, a: A.answer, name: schema.user.name, image: schema.user.image }).from(A).innerJoin(schema.user, eq(schema.user.id, A.userId))
    .innerJoin(M, and(eq(M.roomId, A.roomId), eq(M.userId, A.userId), eq(M.banned, false))).where(inArray(A.roomId, [...out.keys()])).orderBy(A.createdAt);
  for (const s of said) out.get(s.room)!.answers.push({ id: s.id, name: s.name, image: s.image, a: s.a as Answer });
  return out;
}
export const nightOf = async (room: string) => (await nightsOf([room])).get(room) ?? null;
const tell = async (room: string, by?: string) => { const night = await nightOf(room); await publish(room, { t: 'night', night, ...(by ? { by } : {}) }); return night; };

export async function setNight(r: { id: string; name: string }, uid: string, name: string, title: string, at: Date) {
  const room = r.id;
  const reminded = +at - Date.now() < REMIND * 1.5 ? new Date() : null;  // planned at the last minute: everyone just heard about it
  const old = await db.transaction(async (tx) => {
    const [old] = await tx.select().from(N).where(eq(N.roomId, room)).for('update');
    await tx.insert(N).values({ roomId: room, title, startsAt: at, createdBy: uid, remindedAt: reminded })
      .onConflictDoUpdate({ target: N.roomId, set: { title, startsAt: at, createdBy: uid, ...(old && +old.startsAt === +at ? {} : { remindedAt: reminded }) } });
    if (old && +old.startsAt !== +at) await tx.delete(A).where(eq(A.roomId, room));  // a yes was for the old time
    await tx.insert(A).values({ roomId: room, userId: uid, answer: 'yes' }).onConflictDoNothing();
    return old;
  });
  if (!old || +old.startsAt !== +at) nightPlanned(r, { id: uid, name }, title, !!old).catch((e) => console.warn('[push]', (e as Error).message));
  return tell(room, name);
}
export async function dropNight(room: string) { await db.delete(N).where(eq(N.roomId, room)); return tell(room); }
/** null when nothing is planned. */
export async function answerNight(room: string, uid: string, a: Answer) {
  const [n] = await db.select({ at: N.startsAt }).from(N).where(and(eq(N.roomId, room), gt(N.startsAt, new Date(Date.now() - OVER)))); if (!n) return null;
  await db.insert(A).values({ roomId: room, userId: uid, answer: a }).onConflictDoUpdate({ target: [A.roomId, A.userId], set: { answer: a } });
  return tell(room);
}

async function remind() {
  if (!(await redis.set('ow:lock:nights', '1', 'PX', 55_000, 'NX'))) return;
  await db.delete(N).where(or(lt(N.startsAt, new Date(Date.now() - OVER)), inArray(N.roomId, db.select({ id: schema.rooms.id }).from(schema.rooms).where(isNotNull(schema.rooms.endedAt)))));
  // Claimed before sending: a crash half way loses some reminders, it never sends one twice.
  const due = await db.update(N).set({ remindedAt: new Date() }).where(and(isNull(N.remindedAt), lte(N.startsAt, new Date(Date.now() + REMIND)), gt(N.startsAt, new Date()))).returning();
  if (!due.length) return; const mail = await mailReady();
  for (const n of due) {
    const [room] = await db.select().from(schema.rooms).where(and(eq(schema.rooms.id, n.roomId), isNull(schema.rooms.endedAt))); if (!room) continue;
    const coming = new Set((await nightOf(n.roomId))?.answers.filter((x) => x.a === 'yes').map((x) => x.id)); if (!coming.size) continue;
    const told = await nightSoon(room, [...coming], n.title);  // a notification reached them: no email on top
    if (!mail) continue;
    const people = await db.select({ id: schema.user.id, email: schema.user.email, name: schema.user.name, ok: schema.user.emailVerified, lang: schema.userPreferences.locale }).from(schema.user)
      .leftJoin(schema.userPreferences, eq(schema.userPreferences.userId, schema.user.id)).where(inArray(schema.user.id, [...coming]));
    for (const p of people) if (p.ok && !told.has(p.id)) {
      const locale = p.lang === 'tr' ? 'tr-TR' : 'en-GB';
      await sendTemplate('night', p.email, { name: p.name, title: n.title, room: room.name, url: `${env.publicUrl}/r/${room.id}` }, locale).catch((e) => console.warn('[nights]', (e as Error).message));
    }
  }
}
export function startNights() { setInterval(() => remind().catch((e) => console.error('[nights]', (e as Error).message)), 60_000); }
