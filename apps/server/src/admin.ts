// The admin panel's data. Of a private room it only ever says that it exists, whose it is and how its stream is running,
// and which page is open while the room goes out through our own internet connection (pageOpen).
import { and, count, desc, eq, gte, ilike, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import { allRoles, planOf } from './plans';
import { db, schema as S } from './db';
import { env } from './env';
import { redis } from './redis';
import { TERMS } from './legal';
import { getSettings, operatorOf } from './settings';
import { health, listWorkers } from './workers';

const DAY = 86_400_000;
/** Who did what in the panel. Accounts are kept by id only, so a deleted person's name does not live on here. */
export async function logAdmin(adminId: string, action: string, target?: string | null, detail?: unknown) {
  // A failure reaches the caller: an admin action must not go on unrecorded. Callers log before acting where they can.
  await db.insert(S.adminLog).values({ adminId, action, target: target ?? null, detail: detail ?? null });
}
export async function readLog(before?: string) {
  const at = before ? new Date(before) : null;
  const rows = await db.select({ log: S.adminLog, admin: S.user.name }).from(S.adminLog).leftJoin(S.user, eq(S.user.id, S.adminLog.adminId))
    .where(at && !Number.isNaN(+at) ? lt(S.adminLog.createdAt, at) : undefined).orderBy(desc(S.adminLog.createdAt)).limit(51);
  const ids = [...new Set(rows.filter((x) => x.log.action.startsWith('user.') && x.log.target).map((x) => x.log.target!))];
  const names = new Map(ids.length ? (await db.select({ id: S.user.id, name: S.user.name }).from(S.user).where(inArray(S.user.id, ids))).map((u) => [u.id, u.name] as const) : []);
  return { items: rows.slice(0, 50).map(({ log, admin }) => ({ ...log, admin, targetName: log.target ? names.get(log.target) ?? null : null })), next: rows.length > 50 ? rows[49].log.createdAt.toISOString() : null };
}

const started = Date.now();
export async function overview() {
  const ago = (d: number) => new Date(Date.now() - d * DAY); const U = S.user, R = S.rooms, B = S.browserSessions;
  const n = async (t: any, where?: any) => (await db.select({ n: count() }).from(t).where(where))[0].n;
  const from = new Date(new Date().setUTCHours(0, 0, 0, 0) - 13 * DAY);
  const perDay = (t: any, col: any) => db.select({ d: sql<string>`to_char(${col}, 'YYYY-MM-DD')`, n: count() }).from(t).where(gte(col, from)).groupBy(sql`1`);
  const [users, users7, usersPrev, banned, unverified, admins, roomsPublic, roomsPrivate, sessions24h, sessionsPrev, failed7, openReports, uDays, sDays, ws, st, live] = await Promise.all([
    n(U), n(U, gte(U.createdAt, ago(7))), n(U, and(gte(U.createdAt, ago(14)), lt(U.createdAt, ago(7)))), n(U, eq(U.banned, true)), n(U, eq(U.emailVerified, false)), n(U, eq(U.role, 'admin')),
    n(R, and(isNull(R.endedAt), eq(R.visibility, 'public'))), n(R, and(isNull(R.endedAt), eq(R.visibility, 'private'))),
    n(B, gte(B.startedAt, ago(1))), n(B, and(gte(B.startedAt, ago(2)), lt(B.startedAt, ago(1)))), n(B, and(gte(B.startedAt, ago(7)), isNotNull(B.endedAt), or(eq(B.status, 'crashed'), inArray(B.endReason, ['worker lost', 'start failed'])))),
    n(S.reports, isNull(S.reports.resolvedAt)), perDay(U, U.createdAt), perDay(B, B.startedAt), listWorkers(), getSettings(), db.select({ room: B.roomId }).from(B).where(eq(B.status, 'running'))]);
  const days = Array.from({ length: 14 }, (_, i) => new Date(+from + i * DAY).toISOString().slice(0, 10));
  const fill = (r: { d: string; n: number }[]) => { const m = new Map(r.map((x) => [x.d, x.n])); return days.map((d) => ({ d, n: m.get(d) ?? 0 })); };
  const workers = await Promise.all(ws.map(async (w) => ({ id: w.id, enabled: w.enabled, maxSessions: w.maxSessions, lastSeenAt: w.lastSeenAt, health: await health(w.id) })));
  const viewers = (await Promise.all(live.map((r) => redis.zcard(`ow:viewers:${r.room}`)))).reduce((a, b) => a + b, 0); const o = operatorOf(st);
  const B2 = await import('./billing'); const [payOn, payFailed, paySandbox] = await Promise.all([B2.billingEnabled(), B2.failedEvents(), B2.polarCfg().then((c) => c.sandbox)]);
  return { users, users7, usersPrev, banned, unverified, admins, roomsPublic, roomsPrivate, sessions24h, sessionsPrev, failed7, openReports, live: live.length, viewers,
    days: { users: fill(uDays), sessions: fill(sDays) }, workers, postgres: true, redis: redis.status === 'ready', tor: workers.some((w) => w.health?.tor), upSince: started, terms: TERMS,
    setup: { mail: await (await import('./mail')).mailReady(), turn: (await (await import('./turn')).turnAdmin()).ready, https: env.publicUrl.startsWith('https://'), google: !!env.google.id, github: !!env.github.id, url: env.publicUrl },
    billing: { enabled: payOn, failed: payFailed, sandbox: paySandbox },
    missing: (['name', 'address', 'email'] as const).filter((k) => !o[k]), off: { registration: !st.registrationOpen, rooms: !st.roomCreationEnabled, browsers: !st.browsersEnabled } };
}

const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
/** Holds a role (any, or this one): given by hand and not expired, or from a subscription that still pays (same rule as planOf). */
const hasRole = (grace: number, id: string | null) => sql`(exists(select 1 from user_roles ur where ur.user_id = "user"."id" and (ur.expires_at is null or ur.expires_at > now())${id ? sql` and ur.role_id = ${id}` : sql``})
  or exists(select 1 from user_plans p join roles r on p.product_id = any(r.products) where p.user_id = "user"."id"${id ? sql` and r.id = ${id}` : sql``}
    and (p.status in ('active', 'trialing') or (p.status = 'past_due' and p.past_due_since > now() - make_interval(days => ${grace})))))`;
export async function listUsers(query: Record<string, string | undefined>) {
  const grace = (await getSettings()).pastDueGraceDays;
  const U = S.user, q = (query.q ?? '').trim().slice(0, 80), limit = 10, page = Math.min(10_000, Math.max(0, Math.floor(Number(query.page)) || 0));
  const where = and(q ? or(ilike(U.email, like(q)), ilike(U.name, like(q)), ilike(U.username, like(q))) : undefined,
    query.show === 'admins' ? eq(U.role, 'admin') : query.show === 'banned' ? eq(U.banned, true) : query.show === 'unverified' ? eq(U.emailVerified, false) : undefined,
    query.show === 'premium' || query.role ? hasRole(grace, /^[0-9a-f-]{36}$/i.test(query.role ?? '') ? query.role! : null) : undefined);
  const seen = sql<string | null>`(select max(s.updated_at) at time zone 'utc' from session s where s.user_id = "user"."id")`;
  const order = query.sort === 'name' ? [sql`lower(${U.name})`] : query.sort === 'seen' ? [sql`${seen} desc nulls last`] : query.sort === 'old' ? [sql`${U.createdAt} asc`] : [desc(U.createdAt)];
  const [[{ n }], users] = await Promise.all([db.select({ n: count() }).from(U).where(where),
    db.select({ id: U.id, name: U.name, email: U.email, username: U.username, image: U.image, role: U.role, banned: U.banned, emailVerified: U.emailVerified, createdAt: U.createdAt, seen }).from(U).where(where).orderBy(...order, U.id).limit(limit).offset(page * limit)]);
  const roles = await allRoles();
  return { users: await Promise.all(users.map(async (u) => { const mine = await planOf(u.id); return { ...u, roles: roles.filter((r) => mine.includes(r.id)).map((r) => ({ id: r.id, name: r.name, color: r.color, base: r.base, badge: r.badge })) }; })), total: n, limit };
}
/** One account. Private rooms are neither counted nor named, and IP addresses stay out of the panel. */
export async function userDetail(id: string) {
  const [u] = await db.select().from(S.user).where(eq(S.user.id, id)); if (!u) return null;
  const [accounts, sessions, rooms, [made], [against], [terms]] = await Promise.all([
    db.select({ provider: S.account.providerId }).from(S.account).where(eq(S.account.userId, id)),
    db.select({ userAgent: S.session.userAgent, updatedAt: S.session.updatedAt }).from(S.session).where(and(eq(S.session.userId, id), gte(S.session.expiresAt, new Date()))).orderBy(desc(S.session.updatedAt)).limit(20),
    db.select({ id: S.rooms.id, name: S.rooms.name, createdAt: S.rooms.createdAt }).from(S.rooms).where(and(eq(S.rooms.ownerId, id), eq(S.rooms.visibility, 'public'), isNull(S.rooms.endedAt))),
    db.select({ n: count() }).from(S.reports).where(eq(S.reports.reporterId, id)),
    db.select({ n: count() }).from(S.reports).innerJoin(S.rooms, eq(S.rooms.id, S.reports.roomId)).where(and(eq(S.rooms.ownerId, id), eq(S.rooms.visibility, 'public'))),
    db.select({ version: S.userConsents.version, at: S.userConsents.acceptedAt }).from(S.userConsents).where(eq(S.userConsents.userId, id)).orderBy(desc(S.userConsents.acceptedAt)).limit(1)]);
  return { id: u.id, name: u.name, email: u.email, username: u.username, image: u.image, role: u.role, banned: u.banned, banReason: u.banReason, banExpires: u.banExpires, emailVerified: u.emailVerified, createdAt: u.createdAt,
    signIn: accounts.map((a) => a.provider), sessions, rooms, reportsMade: made.n, reportsAgainst: against.n, terms: terms ?? null, termsCurrent: terms?.version === TERMS,
    billing: await (await import('./billing')).billingOf(id), roles: await (await import('./roles')).rolesOfUser(id) };
}

/** An address without what could sign somebody in: no login, no #part, and no keys or codes in the query. */
export function cleanPage(raw: string) {
  try { const u = new URL(raw); u.username = u.password = u.hash = '';
    for (const [k, v] of [...u.searchParams]) if (v.length > 80 || /tok|key|code|auth|sess|sig|pass|pwd|secret|ticket|state|nonce|otp|mail|credential|jwt|saml/i.test(k)) u.searchParams.set(k, '…');
    u.pathname = u.pathname.split('/').map((x) => (/^[\w.~=-]{24,}$/.test(x) && /\d/.test(x) && !/^[a-z0-9]+(-[a-z0-9]+){2,}$/.test(x) ? '…' : x)).join('/');  // a long random piece, not a headline
    return u.href.replace(/%E2%80%A6/g, '…').slice(0, 500); } catch { return ''; }
}
/** The page open in a live room: sites see our address, so we may see the site. Null (nothing said) when the room goes out through
 *  Tor, WARP, a proxy or its owner's own connection. Asked of the machine each time, never stored. */
async function pageOpen(room: string, ours: boolean) {
  if (!ours || (await redis.exists(`ow:home:${room}`))) return null;
  const s = await (await import('./sessions')).getSession(room); if (!s) return null;
  const { getWorker, workerApi } = await import('./workers'), w = await getWorker(s.worker), raw = w && await workerApi.page(w, room); return raw == null ? null : cleanPage(raw);
}

export async function listRooms() {
  const R = S.rooms;
  const rows = await db.select({ room: R, owner: S.user.name, ownerId: S.user.id, members: sql<number>`(select count(*)::int from room_members m where m.room_id = "rooms"."id" and not m.banned)`, reports: sql<number>`(select count(*)::int from reports p where p.room_id = "rooms"."id" and p.resolved_at is null)` })
    .from(R).innerJoin(S.user, eq(S.user.id, R.ownerId)).where(isNull(R.endedAt)).orderBy(desc(R.createdAt)).limit(500);
  const ours = await (await import('./exit')).exitOurs();
  return Promise.all(rows.map(async ({ room: r, owner, ownerId, members, reports }) => {
    const live = !!(await redis.exists(`ow:sess:${r.id}`)), page = live ? await pageOpen(r.id, ours) : null;
    if (r.visibility !== 'public') return { id: r.id, visibility: r.visibility, createdAt: r.createdAt, live, page, owner, ownerId };
    return { id: r.id, name: r.name, visibility: r.visibility, createdAt: r.createdAt, live, page, viewers: live ? await redis.zcard(`ow:viewers:${r.id}`) : 0, quality: r.quality, fps: r.fps, codec: r.codec, viewport: r.viewport, maxMembers: r.maxMembers, hasPassword: !!r.passwordHash, owner, ownerId, members, reports };
  }));
}

/** A room an admin may look into without joining: public, still open, and with at least one report nobody has resolved.
 *  Without an open report the room's picture and chat stay closed to the panel, public or not. */
export async function reviewable(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [r] = await db.select().from(S.rooms).where(and(eq(S.rooms.id, id), eq(S.rooms.visibility, 'public'), isNull(S.rooms.endedAt)));
  if (!r) return null;
  const [{ n }] = await db.select({ n: count() }).from(S.reports).where(and(eq(S.reports.roomId, id), isNull(S.reports.resolvedAt)));
  return n > 0 ? r : null;
}
/** The review page's facts: the room as any visitor of a public room sees it, and its open reports. */
export async function roomReview(id: string) {
  const r = await reviewable(id); if (!r) return null;
  const [[owner], reports, [{ members }]] = await Promise.all([
    db.select({ id: S.user.id, name: S.user.name, image: S.user.image }).from(S.user).where(eq(S.user.id, r.ownerId)),
    db.select({ id: S.reports.id, reason: S.reports.reason, detail: S.reports.detail, createdAt: S.reports.createdAt, reporter: S.user.email }).from(S.reports).leftJoin(S.user, eq(S.user.id, S.reports.reporterId))
      .where(and(eq(S.reports.roomId, id), isNull(S.reports.resolvedAt))).orderBy(desc(S.reports.createdAt)),
    db.select({ members: count() }).from(S.roomMembers).where(and(eq(S.roomMembers.roomId, id), eq(S.roomMembers.banned, false)))]);
  const live = !!(await redis.exists(`ow:sess:${id}`));
  return { id: r.id, name: r.name, createdAt: r.createdAt, owner: owner ?? null, members, maxMembers: r.maxMembers, hasPassword: !!r.passwordHash, quality: r.quality, fps: r.fps,
    live, viewers: live ? await redis.zcard(`ow:viewers:${id}`) : 0, title: live ? await redis.get(`ow:title:${id}`) : null, reports };
}
