// Browser time: what a room costs is the time its browser runs, written to the room owner. Counted once a minute from
// browser_sessions.accounted_until; one statement adds the time and moves the mark, so a retry can never count twice.
// Starts that never produced a picture are not counted (accounted_until stays null until frames flow).
import { and, eq, inArray, lt, sql } from 'drizzle-orm';
import { db, schema } from './db';
import { ownerLimits } from './plans';
import { getSettings } from './settings';

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
/** The UTC calendar month containing `at`. */
export function monthOf(at = new Date()) { return { start: new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth(), 1)), end: new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, 1)) }; }

/** This month's row for the account, made with its plan's allowance if it is the first of the month. Locked when `lock`. */
export async function periodOf(uid: string, tx: Tx | typeof db = db, lock = false) {
  const { start, end } = monthOf();
  await tx.insert(schema.usagePeriods).values({ userId: uid, startsAt: start, endsAt: end, allowanceSeconds: (await ownerLimits(uid)).monthlySeconds }).onConflictDoNothing();
  const q = tx.select().from(schema.usagePeriods).where(and(eq(schema.usagePeriods.userId, uid), eq(schema.usagePeriods.startsAt, start)));
  return (lock ? await q.for('update') : await q)[0];
}

/** The plan grew (upgrade, or the panel raised the hours): this month's allowance rises now. It never falls during the month,
 *  and the time already used stays, so switching plans back and forth cannot buy new hours. */
export async function raiseAllowance(uid: string) {
  const want = (await ownerLimits(uid)).monthlySeconds, { start } = monthOf();
  await periodOf(uid);
  await db.update(schema.usagePeriods).set({ allowanceSeconds: sql`greatest(${schema.usagePeriods.allowanceSeconds}, ${want})`, warned: sql`case when ${want} > ${schema.usagePeriods.allowanceSeconds} then 0 else ${schema.usagePeriods.warned} end` })
    .where(and(eq(schema.usagePeriods.userId, uid), eq(schema.usagePeriods.startsAt, start)));
}
/** After a settings change: every account with a row this month gets the higher of its allowance and its plan's. */
export async function raiseAllowances() {
  for (const r of await db.select({ uid: schema.usagePeriods.userId }).from(schema.usagePeriods).where(eq(schema.usagePeriods.startsAt, monthOf().start))) await raiseAllowance(r.uid);
}

export type Counted = { userId: string; usedSeconds: number; allowanceSeconds: number; warned: number; endsAt: Date };
/** Count running browsers up to now (all of them, or one session row) into their owners' months. */
export async function account(only?: string): Promise<Counted[]> {
  const owners = await db.selectDistinct({ id: schema.browserSessions.ownerId }).from(schema.browserSessions)
    .where(and(eq(schema.browserSessions.status, 'running'), sql`${schema.browserSessions.accountedUntil} is not null`, only ? eq(schema.browserSessions.id, only) : undefined));
  for (const o of owners) if (o.id) await periodOf(o.id);
  if (!owners.length) return [];
  const { start } = monthOf();
  const rows = await db.execute(sql`
    with cur as (select id, owner_id, accounted_until as a from browser_sessions
      where status = 'running' and accounted_until is not null and owner_id is not null ${only ? sql`and id = ${only}` : sql``} for update),
    moved as (update browser_sessions b set accounted_until = now() from cur where b.id = cur.id
      returning cur.owner_id, greatest(0, round(extract(epoch from (now()::timestamp - cur.a))))::int as secs),
    agg as (select owner_id, sum(secs)::int as secs from moved group by owner_id)
    update usage_periods p set used_seconds = p.used_seconds + agg.secs from agg where p.user_id = agg.owner_id and p.starts_at = ${start.toISOString()}::timestamp
    returning p.user_id, p.used_seconds, p.allowance_seconds, p.warned, p.ends_at`);
  return (rows as any as any[]).map((r) => ({ userId: r.user_id, usedSeconds: r.used_seconds, allowanceSeconds: r.allowance_seconds, warned: r.warned, endsAt: new Date(r.ends_at) }));
}

/** Which warning a month has reached: 1 = 80 %, 2 = 95 %, 3 = last 5 minutes, 4 = used up. */
export function levelOf(used: number, allowance: number) {
  const left = allowance - used;
  return left <= 0 ? 4 : left <= 300 ? 3 : used >= allowance * 0.95 ? 2 : used >= allowance * 0.8 ? 1 : 0;
}
/** Mark a warning as sent; true only for the caller that moved it up (each level reaches the room once). */
export async function markWarned(uid: string, level: number) {
  const r = await db.update(schema.usagePeriods).set({ warned: level }).where(and(eq(schema.usagePeriods.userId, uid), eq(schema.usagePeriods.startsAt, monthOf().start), lt(schema.usagePeriods.warned, level))).returning({ id: schema.usagePeriods.id });
  return r.length > 0;
}

/** Rooms with a running browser that count against this account. */
export async function runningRoomsOf(uid: string) {
  return (await db.select({ room: schema.browserSessions.roomId }).from(schema.browserSessions).where(and(eq(schema.browserSessions.ownerId, uid), inArray(schema.browserSessions.status, ['running'])))).map((r) => r.room);
}

/** What the account page and the admin panel show. */
export async function usageOf(uid: string) {
  const p = await periodOf(uid), lim = await ownerLimits(uid, await getSettings());
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.browserSessions).where(and(eq(schema.browserSessions.ownerId, uid), inArray(schema.browserSessions.status, ['starting', 'running'])));
  // Unlimited is stored as a very large allowance (it never falls within a month): the pages say "unlimited" instead.
  return { usedSeconds: p.usedSeconds, allowanceSeconds: p.allowanceSeconds, resetsAt: p.endsAt, browsers: n, maxBrowsers: lim.maxBrowsers,
    unlimitedTime: p.allowanceSeconds >= 1_000_000_000, unlimitedBrowsers: lim.unlimited.includes('maxSessionsPerUser') };
}
