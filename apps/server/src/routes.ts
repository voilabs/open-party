import { goodEndpoint, goodKeys, publicKey, subscribe, subscribed, tryOut, unsubscribe } from './push';
import { AHEAD, answerNight, dropNight, nightOf, nightsOf, setNight } from './nights';
import { env } from './env';
import { msg } from './langs';
import { Elysia, t } from 'elysia';
import { and, eq, desc, isNull, inArray, sql as dsql, count, gt } from 'drizzle-orm';
import { mkdirSync, existsSync } from 'node:fs';
import { db, schema } from './db';
import { getUser, auth } from './auth';
import { roomAccess, addMember, memberCount } from './access';
import { DEFAULTS, featuresOf, getSettings, has, lockedKeys, locksOf, operatorOf, setSettings, specView } from './settings';
import { listRooms, listUsers, logAdmin, overview, readLog, reviewable, roomReview, userDetail } from './admin';
import { DESIGNS, forPage, localeOf, mailArt, mailCfg, MailError, mailAdmin, mailReady, mustVerify, render, sample, sentMail, setMail, setTemplate, templatesAdmin, testMail } from './mail';
import { hasRole, rolesShown, ownerLimits, planOf, roomHas, settingsOf, snapQ } from './plans';
import { askUpdates, UpdateError, updatesAdmin } from './updates';
import { dropNext, exitAdmin, ExitError, exitMode, setExit } from './exit';
import { dropServer, expectTurn, iceServers, serverCode, setTurn, useMachine, turnAdmin, turnSync, TurnError, useNext } from './turn';
import { RoleError, guardSuper, isSuper, superOnly, createRole, deleteRole, listRoles, orderRoles, roleMembers, rolesOfUser, setUserRoles, staffRoles, touchedRoles, updateRole } from './roles';
import { PERMS, mayCall, staffOf } from './perms';
import { FinanceError, addExpense, deleteExpense, finance, updateExpense } from './finance';
import { raiseAllowances } from './usage';
import { addCardUrl, billingDetails, cancelSub, changePlan, changePreview, invoiceOf, methodsOf, ordersOf, plansForSale, freePlan, refresh as billingRefresh, removeMethod, resumeSub, setBillingDetails, setDefaultMethod, subscriptionOf } from './billing';
import { BillingError, adminBilling, billingEnabled, billingOf, check as polarCheck, checkout, connectWebhook, createProduct, events as billingEvents, canSeeRevenue, regionOnSale, failedEvents, metrics as polarMetrics, portal, products as polarProducts, setListed, retryEvent, setPolarCfg, subscribers } from './billing';
import { SessionError, ensureSession, endSession, getSession, publish, feed, restreamAll, streamCfg, roomView, planChanged, turnChanged, moveSessionOwner, withRoomLock, withAccountLock, reserveSlot, releaseSlot, takeoverLimits } from './sessions';
import { listWorkers, health, getWorker, workerApi, pickWorker, regions, torOnly, BROWSERS } from './workers';
import { syncLinks } from './streamlink';
import { searchRoom, withReplies } from './chat';
import { fold } from './seal';
import { redis } from './redis';
import { allow } from './ratelimit';
import { approveLink, collectToken, desktopRooms, deviceToken, deviceOf, devicesOf, dropDevice, linkInfo, startLink, stopHome } from './desktop';
import { TERMS, accept, exportUser, hasAccepted } from './legal';

class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }
const fail = (status: number, msg: string): never => { throw new HttpError(status, msg); };
import { DEFAULT_AVATARS, avatarChanged, defaultAvatar, dropAvatar } from './avatars';
import { locate, save as saveFile, setStorage, storageAdmin, testStorage, StorageError } from './storage';
import { giphy, sniff } from './media';
import { FriendError, activityOf, answered, befriend, cancelKnock, friendsOf, knock, knockState, knocks, relation, takeKnock, unfriend } from './friends';

/** A streaming server: plain http on a private network, or https through a tunnel such as Cloudflare's. */
const WorkerUrl = t.String({ pattern: '^(http://[a-z0-9.-]+:\\d+|https://[a-z0-9.-]+(:\\d+)?)$' });
const MailStr = t.String({ maxLength: 300 });
const ServerBrowser = t.Union([t.Literal('party'), t.Literal('firefox'), t.Literal('chromium'), t.Literal('brave'), t.Literal('tor')]);
const roomBody = t.Object({
  name: t.Optional(t.String({ minLength: 1, maxLength: 60 })),
  region: t.Optional(t.String({ maxLength: 40 })),
  visibility: t.Optional(t.Union([t.Literal('public'), t.Literal('private')])),
  password: t.Optional(t.Union([t.String({ maxLength: 128 }), t.Null()])),
  maxMembers: t.Optional(t.Integer({ minimum: 1, maximum: 1_000_000 })),  // capped by the owner's limit below; 1 000 000 = no limit
  quality: t.Optional(t.Union([t.Literal(480), t.Literal(720), t.Literal(1080)])),
  fps: t.Optional(t.Union([t.Literal(24), t.Literal(30), t.Literal(48), t.Literal(60)])),
  codec: t.Optional(t.Union([t.Literal('h264'), t.Literal('vp8')])),
  viewport: t.Optional(t.Union([t.Literal('desktop'), t.Literal('mobile')])),
  viewW: t.Optional(t.Integer({ minimum: 800, maximum: 1920 })),
  viewH: t.Optional(t.Integer({ minimum: 600, maximum: 1080 })),
  defaultCanControl: t.Optional(t.Boolean()),
  pointer: t.Optional(t.Boolean()),
});
const publicRoom = (r: typeof schema.rooms.$inferSelect) => {
  const { passwordHash, ...rest } = r; return { ...rest, hasPassword: !!passwordHash };
};

const EXPENSE = t.Object({ name: t.String({ maxLength: 60 }), category: t.String({ maxLength: 20 }), amount: t.Integer({ minimum: 1, maximum: 1_000_000_000 }), every: t.String({ maxLength: 10 }),
  startsOn: t.String({ maxLength: 10 }), endsOn: t.Optional(t.Union([t.String({ maxLength: 10 }), t.Null()])), note: t.Optional(t.Union([t.String({ maxLength: 200 }), t.Null()])) });
/** The account a staff action is aimed at: not yourself, and a full admin only by another full admin. */
async function target(id: string, by: { id: string; role?: string | null }, self = false) {
  const [u] = await db.select({ id: schema.user.id, role: schema.user.role }).from(schema.user).where(eq(schema.user.id, id)); if (!u) fail(404, 'server.user_not_found');
  if (!self && u!.id === by.id) fail(400, 'server.you_cant_do_this_to_2'); if (u!.role === 'admin' && by.role !== 'admin') fail(403, 'server.only_full_admins_can_act');
  if (!self || id !== by.id) await guardSuper(id, by.id);
  return u!;
}
async function onlySuper(uid: string) { if (!(await isSuper(uid))) fail(403, 'server.only_super_admins_can_do'); }
/** A billing call: its BillingError becomes the answer's status and plain sentence. */
async function billed<T>(f: () => Promise<T>) { try { return await f(); } catch (e) { if (e instanceof BillingError) return fail(e.status, e.message); throw e; } }
/** At most n of these per account per hour. */
async function slow(key: string, n: number) { if (!(await allow(key, n, 3600))) fail(429, 'server.too_many_attempts_try_again'); }

export const routes = new Elysia({ prefix: '/api' })
  .error({ HttpError })
  .onError(({ code, error, set }) => {
    if (code === 'HttpError') { set.status = (error as HttpError).status; return { error: (error as HttpError).message }; }
    if (error instanceof BillingError || error instanceof RoleError || error instanceof FinanceError) { set.status = error.status; return { error: error.message }; }  // Polar's answer, already in words for the panel
    if (code === 'VALIDATION') { set.status = 400; return { error: 'server.invalid_request' }; }
    if (code === 'NOT_FOUND') { set.status = 404; return { error: 'server.not_found' }; }
    console.error('[api]', (error as Error)?.message);   // never sent to the client: no internal addresses, no stack
    set.status = 500; return { error: 'server.server_error' };
  })
  .get('/health', async () => { await redis.ping(); await db.execute(dsql`select 1`); return { ok: true }; })
  .get('/config', async ({ request }) => { const u = await getUser(request.headers).catch(() => null); const s = await settingsOf(u?.id); const staff = u ? (await staffOf(u as any)).perms.length > 0 : false; return { staff, registrationOpen: s.registrationOpen, publicRoomsEnabled: s.publicRoomsEnabled, maxQuality: s.maxQuality, maxFps: s.maxFps, locked: lockedKeys(s), locks: locksOf(s), features: featuresOf(s), roomCreationEnabled: s.roomCreationEnabled, avatarUploads: s.avatarUploads, roomMaxMembers: s.roomMaxMembers, announcement: s.announcement,
    providers: { google: !!process.env.GOOGLE_CLIENT_ID, github: !!process.env.GITHUB_CLIENT_ID } }; })
  .get('/legal', async () => ({ operator: operatorOf(await getSettings()), version: TERMS }))
  // What is on sale, for the public pricing page: plans, prices and what each gives. Empty while payments are not set up.
  .get('/pricing', async () => (await billingEnabled().catch(() => false)) ? plansForSale().catch(() => []) : [])
  .get('/pricing/free', () => freePlan())
  .get('/chat-media/:file', async ({ params, set }) => {
    if (!/^[0-9a-f-]{36}\.(png|jpg|webp|gif)$/.test(params.file)) return fail(404, 'server.not_found');
    const at = await locate('chat', params.file); if (!at) return fail(404, 'server.not_found');
    if ('url' in at) { set.headers['cache-control'] = 'public, max-age=3000'; set.status = 302; set.headers.location = at.url; return ''; }  // in the store: the browser fetches it from there
    set.headers['cache-control'] = 'public, max-age=604800, immutable'; set.headers['x-content-type-options'] = 'nosniff'; return at.file;
  })
  // The pictures of our emails: asked for by mail programs, so with no sign-in.
  .get('/mail-art/:file', ({ params, set }) => { const b = mailArt(params.file); if (!b) return fail(404, 'server.not_found');
    return new Response(new Uint8Array(b), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff', 'cross-origin-resource-policy': 'cross-origin' } }); })
  .get('/avatars/:file', async ({ params, set }) => {
    if (!/^[0-9a-f-]{36}\.(png|jpe?g|webp)$/.test(params.file)) return fail(404, 'server.not_found');
    const at = await locate('avatars', params.file); if (!at) return fail(404, 'server.not_found');
    if ('url' in at) { set.headers['cache-control'] = 'public, max-age=3000'; set.status = 302; set.headers.location = at.url; return ''; }
    // Each upload gets a new name, so a cached file never changes; a day is enough and lets removed pictures fall out of caches.
    set.headers['cache-control'] = 'public, max-age=86400'; return at.file;
  })
  .derive(async ({ request }) => ({ user: await getUser(request.headers) }))
  .onBeforeHandle(({ user, path }) => { if (!user && !path.startsWith('/api/invites/') && path !== '/api/ping' && path !== '/api/turn/sync' && !path.startsWith('/api/desktop/')) return fail(401, 'server.you_need_to_log_in'); })
  // While a confirmed address is required, an account without one gets nothing but itself: its settings, its data, signing out. The
  // admin panel stays open to those who may use it (with permissions of its own), or a broken mail server could lock everyone out.
  .onBeforeHandle(async ({ user, path, request }) => { if (user && request.method !== 'DELETE' && (!/^\/api\/(me|admin|desktop|invites|ping|turn)(\/|$)/.test(path) || (path.startsWith('/api/invites/') && request.method !== 'GET')) && (await mustVerify(user))) return fail(403, 'server.verify_your_email_first'); })
  // Rooms need the current terms accepted. Deleting your own things and everything under /me never does.
  .onBeforeHandle(async ({ user, path, request }) => { if (user && request.method !== 'DELETE' && (path.startsWith('/api/rooms') || (path.startsWith('/api/invites/') && request.method === 'POST')) && !(await hasAccepted(user.id))) return fail(403, 'server.you_need_to_accept_the'); })

  // A TURN machine (install.sh, sync_turn) fetching its secrets, with a key of its own.
  .post('/turn/sync', async ({ request, set }) => { const h = (k: string) => request.headers.get(k) ?? '', ip = h('x-real-ip'); if (!(await allow(`turnsync:${ip}`, 60, 60))) return fail(429, 'server.too_many_attempts');
    const r = await turnSync(h('authorization').replace(/^Bearer /, ''), { id: h('x-machine'), name: h('x-name'), have: h('x-have'), exit: h('x-exit'), ip: h('x-ip') || ip, load: h('x-load'), state: h('x-state') }); if (!r) return fail(403, 'server.not_found');
    if (r.changed) void turnChanged().catch((e) => console.warn('[turn]', (e as Error).message));
    void r.joined.then(async (on) => { if (on) await turnChanged(); }).catch((e) => console.warn('[turn]', (e as Error).message)); set.headers['cache-control'] = 'no-store'; set.headers['content-type'] = 'text/plain'; return r.text; })
  // ---------- the desktop app (its own token, see desktop.ts) ----------
  .post('/desktop/link', async ({ request, body }) => { if (!(await allow(`dlink:${request.headers.get('x-real-ip') ?? ''}`, 20, 3600))) fail(429, 'server.too_many_attempts_try_again'); return startLink(body.device, body.full); }, { body: t.Object({ device: t.String({ maxLength: 80 }), full: t.Optional(t.Boolean()) }) })
  .post('/desktop/token', async ({ request, body, set }) => { if (!(await allow(`dtoken:${request.headers.get('x-real-ip') ?? ''}`, 120, 60))) fail(429, 'server.too_many_attempts_try_again');
    const r = await collectToken(body.code, body.secret, request.headers); if (!r) return fail(410, 'server.this_code_has_expired'); if (r === 'wait') { set.status = 202; return { waiting: true }; } return r; }, { body: t.Object({ code: t.String({ maxLength: 20 }), secret: t.String({ maxLength: 80 }) }) })
  .get('/desktop/rooms', async ({ request }) => { const d = await deviceOf(request.headers); if (!d) return fail(401, 'server.you_need_to_log_in'); return { user: d.user, rooms: await desktopRooms(d.user.id) }; })
  .delete('/desktop/token', async ({ request }) => { const d = await deviceOf(request.headers); if (d) await dropDevice(d.user.id, d.id); return { ok: true }; })
  .post('/me/desktop', async ({ user, request, body }) => { await slow(`ddev:${user!.id}`, 20); const s = await auth.api.getSession({ headers: request.headers }); if (!s) return fail(401, 'server.you_need_to_log_in'); return deviceToken(user!.id, s.session.id, body.device); }, { body: t.Object({ device: t.String({ maxLength: 80 }) }) })
  .get('/me/desktop', ({ user }) => devicesOf(user!.id))
  .delete('/me/desktop/:id', async ({ user, params }) => { if (!/^[0-9a-f-]{36}$/i.test(params.id)) return fail(404, 'server.not_found'); await dropDevice(user!.id, params.id); return { ok: true }; })
  .get('/me/desktop/link/:code', async ({ user, params }) => { await slow(`dcode:${user!.id}`, 30); return (await linkInfo(params.code)) ?? fail(410, 'server.this_code_has_expired'); })
  .post('/me/desktop/link/:code', async ({ user, params }) => { await slow(`dcode:${user!.id}`, 30); if (!(await approveLink(params.code, user!.id))) return fail(410, 'server.this_code_has_expired'); return { ok: true }; })
  .delete('/rooms/:id/home', async ({ user, params }) => { const a = await roomAccess(params.id, user!.id); if (!a?.isOwner) return fail(403, 'server.only_the_room_owner'); await stopHome(params.id); return { ok: true }; })

  // ---------- me ----------
  // ---------- subscription (Polar) ----------
  .get('/me/billing', ({ user }) => billingOf(user!.id))
  .post('/me/billing/checkout', async ({ user, body }) => {
    if (!(await allow(`checkout:${user!.id}`, 10, 3600))) fail(429, 'server.too_many_attempts_try_again');
    try { const b = (body ?? {}) as { role?: string; product?: string }; return await checkout(user!, b.role, b.product); } catch (e) { if (e instanceof BillingError) return fail(e.status, e.message); throw e; }
  })
  .post('/me/billing/portal', async ({ user }) => {
    if (!(await allow(`portal:${user!.id}`, 20, 3600))) fail(429, 'server.too_many_attempts_try_again');
    try { return await portal(user!.id); } catch (e) { if (e instanceof BillingError) return fail(e.status, e.message); throw e; }
  })
  // Managing the subscription inside the app. Every call is the account's own: the server finds its customer and
  // subscription from the session, never from an id the browser sends (a card or an order is checked against it).
  .get('/me/billing/subscription', ({ user }) => billed(() => subscriptionOf(user!.id)))
  .post('/me/billing/refresh', async ({ user }) => { await slow(`brefresh:${user!.id}`, 20); return billed(() => billingRefresh(user!.id)); })
  .get('/me/billing/plans', () => billed(() => plansForSale()))
  .post('/me/billing/cancel', async ({ user, body }) => { await slow(`bchange:${user!.id}`, 20); const b = (body ?? {}) as { reason?: string; comment?: string }; return billed(() => cancelSub(user!.id, b.reason, b.comment)); })
  .post('/me/billing/resume', async ({ user }) => { await slow(`bchange:${user!.id}`, 20); return billed(() => resumeSub(user!.id)); })
  .get('/me/billing/change', ({ user, query }) => billed(() => changePreview(user!.id, String(query.product ?? ''))))
  .post('/me/billing/change', async ({ user, body }) => { await slow(`bchange:${user!.id}`, 20); const id = String((body as { product?: string } | undefined)?.product ?? ''); return billed(() => changePlan(user!.id, id)); })
  .get('/me/billing/orders', ({ user }) => billed(() => ordersOf(user!.id)))
  .get('/me/billing/orders/:id/invoice', async ({ user, params }) => { await slow(`binvoice:${user!.id}`, 30); return billed(() => invoiceOf(user!.id, params.id)); })
  .get('/me/billing/methods', ({ user }) => billed(() => methodsOf(user!.id)))
  .post('/me/billing/methods/add', async ({ user }) => { await slow(`bcard:${user!.id}`, 20); return billed(() => addCardUrl(user!.id)); })
  .post('/me/billing/methods/:id/default', async ({ user, params }) => { await slow(`bcard:${user!.id}`, 20); return billed(() => setDefaultMethod(user!.id, params.id)); })
  .delete('/me/billing/methods/:id', async ({ user, params }) => { await slow(`bcard:${user!.id}`, 20); return billed(() => removeMethod(user!.id, params.id)); })
  .get('/me/billing/details', ({ user }) => billed(() => billingDetails(user!.id)))
  .put('/me/billing/details', async ({ user, body }) => { await slow(`bdetails:${user!.id}`, 20); return billed(() => setBillingDetails(user!.id, (body ?? {}) as any)); })
  // a person's public card, shown when someone points at their name or avatar in a room
  .get('/people/:id', async ({ user, params }) => {
    const [u] = await db.select({ id: schema.user.id, name: schema.user.name, username: schema.user.displayUsername, image: schema.user.image, createdAt: schema.user.createdAt, admin: schema.user.role }).from(schema.user).where(eq(schema.user.id, params.id));
    if (!u) return fail(404, 'server.user_not_found');
    const rel = user!.id === u.id ? 'self' : await relation(user!.id, u.id);
    return { ...u, admin: u.admin === 'admin', roles: await rolesShown(u.id), friend: rel, activity: rel === 'friends' ? (await activityOf(user!.id, [u.id])).get(u.id) ?? null : null };
  })
  // ---------- friends ----------
  .get('/friends', ({ user }) => friendsOf(user!.id))
  .post('/friends', async ({ user, body }) => {
    if (!(await allow(`friend:${user!.id}`, 30, 3600))) fail(429, 'server.you_sent_too_many_requests');
    const name = body.username.trim().replace(/^@/, '').toLowerCase();
    const [u] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.username, name)); if (!u) return fail(404, 'server.no_one_has_this_username');
    try { return { relation: await befriend(user!.id, u.id) }; } catch (e) { if (e instanceof FriendError) return fail(e.status, e.message); throw e; }
  }, { body: t.Object({ username: t.String({ minLength: 1, maxLength: 40 }) }) })
  .post('/friends/:uid', async ({ user, params }) => {
    if (!(await allow(`friend:${user!.id}`, 30, 3600))) fail(429, 'server.you_sent_too_many_requests');
    try { return { relation: await befriend(user!.id, params.uid) }; } catch (e) { if (e instanceof FriendError) return fail(e.status, e.message); throw e; }
  })
  .delete('/friends/:uid', async ({ user, params }) => { await unfriend(user!.id, params.uid); return { relation: 'none' }; })
  // ---------- knocking on a private room a friend is in ----------
  .post('/rooms/:id/knock', async ({ user, params }) => {
    if (!(await allow(`knock:${user!.id}`, 12, 600))) fail(429, 'server.you_knocked_too_often_wait');
    const a = await roomAccess(params.id, user!.id); if (!a) return fail(404, 'server.room_not_found');
    if (a.member?.banned) return fail(403, 'server.you_were_removed_from_this'); if (a.member) return { state: 'accepted' };
    try { return await knock(params.id, { id: user!.id, name: user!.name, image: user!.image ?? null }); } catch (e) { if (e instanceof FriendError) return fail(e.status, e.message); throw e; }
  })
  .get('/rooms/:id/knock', async ({ user, params }) => { if (!/^[0-9a-f-]{36}$/i.test(params.id)) return fail(404, 'server.room_not_found'); return knockState(params.id, user!.id); })
  .delete('/rooms/:id/knock', async ({ user, params }) => { if (!/^[0-9a-f-]{36}$/i.test(params.id)) return fail(404, 'server.room_not_found'); await cancelKnock(params.id, user!.id); return { ok: true }; })
  .get('/rooms/:id/knocks', async ({ user, params }) => { const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.isMod) return fail(403, 'server.you_dont_have_permission'); return knocks(params.id); })
  .post('/rooms/:id/knocks/:uid', async ({ user, params, body }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.isMod) return fail(403, 'server.you_dont_have_permission');
    if (!(await takeKnock(params.id, params.uid))) return fail(410, 'server.this_request_is_no_longer');
    if (body.accept) { try { await addMember(a.room, params.uid); } catch (e) { await answered(params.id, params.uid, false); return fail(403, (e as Error).message); } }
    await answered(params.id, params.uid, body.accept); return { ok: true };
  }, { body: t.Object({ accept: t.Boolean() }) })
  // latency probe: browsers time a few requests to each region's address (this one when a region names none)
  .get('/ping', ({ set }) => { set.headers['cache-control'] = 'no-store'; set.headers['access-control-allow-origin'] = '*'; return 'ok'; })
  // the regions a room can be started in; `allowed` says whether this account may choose one
  .get('/regions', async ({ user }) => { const lim = await ownerLimits(user!.id); return { allowed: lim.s.regionChoice, sale: !lim.s.regionChoice && (await regionOnSale()), regions: await regions(lim.roleIds) }; })
  .get('/me/terms', async ({ user }) => ({ accepted: await hasAccepted(user!.id), version: TERMS, verify: await mustVerify(user!), mail: await mailReady() }))
  .post('/me/terms', async ({ user }) => { await accept(user!.id); return { accepted: true }; }, { body: t.Object({ terms: t.Literal(true) }) })
  .get('/me/export', async ({ user, set }) => {
    if (!(await allow(`export:${user!.id}`, 5, 3600))) fail(429, 'server.youve_downloaded_too_often_try');
    set.headers['content-disposition'] = 'attachment; filename="open-party-data.json"'; return exportUser(user!.id);
  })
  .get('/me/preferences', async ({ user }) => (await db.select().from(schema.userPreferences).where(eq(schema.userPreferences.userId, user!.id)))[0] ?? { theme: 'system', defaultQuality: 720, defaultViewport: 'desktop', chatPanelOpen: true, locale: 'tr', defaultVolume: 100, startMuted: false })
  .put('/me/preferences', async ({ user, body }) => {
    const v = { ...body, userId: user!.id, updatedAt: new Date() };
    await db.insert(schema.userPreferences).values(v).onConflictDoUpdate({ target: schema.userPreferences.userId, set: v }); return { ok: true };
  }, { body: t.Object({ theme: t.Optional(t.Union([t.Literal('light'), t.Literal('dark'), t.Literal('system')])), defaultQuality: t.Optional(t.Union([t.Literal(480), t.Literal(720), t.Literal(1080)])),
    defaultViewport: t.Optional(t.Union([t.Literal('desktop'), t.Literal('mobile')])), chatPanelOpen: t.Optional(t.Boolean()), defaultVolume: t.Optional(t.Integer({ minimum: 0, maximum: 100 })), startMuted: t.Optional(t.Boolean()), locale: t.Optional(t.Union([t.Literal('tr'), t.Literal('en')])) }) })
  // Notifications on this browser (push.ts). Kept with the sign-in: signing out ends them.
  .get('/me/push', async () => ({ key: await publicKey() }))
  .post('/me/push/state', async ({ user, body }) => ({ on: await subscribed(user!.id, body.endpoint) }), { body: t.Object({ endpoint: t.String({ maxLength: 1000 }) }) })
  .put('/me/push', async ({ user, body, request }) => {
    if (!(await allow(`push:${user!.id}`, 30, 600))) return fail(429, 'server.too_many_attempts_try_again');
    if (!goodEndpoint(body.endpoint) || !goodKeys(body.p256dh, body.auth)) return fail(400, 'server.this_browsers_notifications_dont_work');
    const s = await auth.api.getSession({ headers: request.headers }); if (!s) return fail(401, 'server.you_need_to_log_in');
    await subscribe(user!.id, s.session.id, body); if (body.hello) void tryOut(user!.id); return { on: { rooms: body.rooms, nights: body.nights } };
  }, { body: t.Object({ endpoint: t.String({ maxLength: 1000 }), p256dh: t.String({ maxLength: 100 }), auth: t.String({ maxLength: 40 }), lang: t.Union([t.Literal('tr'), t.Literal('en')]), rooms: t.Boolean(), nights: t.Boolean(), hello: t.Optional(t.Boolean()) }) })
  .delete('/me/push', async ({ user, body }) => { await unsubscribe(user!.id, body.endpoint); return { on: null }; }, { body: t.Object({ endpoint: t.String({ maxLength: 1000 }) }) })
  .post('/me/avatar', async ({ user, body, request }) => {
    if (!(await settingsOf(user!.id)).avatarUploads) fail(403, 'server.uploading_photos_is_off_right');
    if (!(await allow(`avatar:${user!.id}`, 10, 3600))) fail(429, 'server.too_many_attempts');
    const f = body.file; const b = new Uint8Array(await f.arrayBuffer());
    // Trust the bytes, not the name or the declared type.
    const ext = b[0] === 0x89 && b[1] === 0x50 ? 'png' : b[0] === 0xff && b[1] === 0xd8 ? 'jpg' : String.fromCharCode(...b.slice(8, 12)) === 'WEBP' ? 'webp' : null;
    if (!ext) fail(400, 'server.upload_a_png_jpeg_or');
    const name = `${crypto.randomUUID()}.${ext}`; await saveFile('avatars', name, b).catch((e) => { console.warn('[storage] avatar upload', (e as Error).message); fail(502, 'server.couldnt_save_the_photo_try'); });
    const old = user!.image;
    try { await auth.api.updateUser({ headers: request.headers, body: { image: `/api/avatars/${name}` } }); } catch (e) { await dropAvatar(`/api/avatars/${name}`); throw e; }
    await avatarChanged(user!.id, `/api/avatars/${name}`, old);
    return { image: `/api/avatars/${name}` };
  }, { body: t.Object({ file: t.File({ maxSize: '1m' }) }) })

  .delete('/me/avatar', async ({ user, request }) => {
    const old = user!.image; const image = defaultAvatar(); await auth.api.updateUser({ headers: request.headers, body: { image } }); await avatarChanged(user!.id, image, old, true); return { ok: true, image };
  })
  // Pick one of the drawn default avatars instead of a photo.
  .put('/me/avatar/default', async ({ user, body, request }) => {
    const old = user!.image; const image = defaultAvatar(body.n); await auth.api.updateUser({ headers: request.headers, body: { image } }); await avatarChanged(user!.id, image, old, true); return { image };
  }, { body: t.Object({ n: t.Integer({ minimum: 1, maximum: DEFAULT_AVATARS }) }) })

  // ---------- rooms ----------
  .get('/rooms', async ({ user }) => {
    const mine = await db.select({ room: schema.rooms, role: schema.roomMembers.role, pinnedAt: schema.roomMembers.pinnedAt }).from(schema.roomMembers)
      .innerJoin(schema.rooms, eq(schema.rooms.id, schema.roomMembers.roomId))
      .where(and(eq(schema.roomMembers.userId, user!.id), eq(schema.roomMembers.banned, false), isNull(schema.rooms.endedAt))).orderBy(desc(schema.rooms.updatedAt));
    const nights = await nightsOf(mine.map((m) => m.room.id));
    return Promise.all(mine.map(async ({ room, role, pinnedAt }) => {
      const s = await getSession(room.id);
      return { ...publicRoom(room), role, night: nights.get(room.id) ?? null, pinnedAt: pinnedAt ? +pinnedAt : null, live: !!s, viewers: s ? await redis.zcard(`ow:viewers:${room.id}`) : 0, title: s ? await redis.get(`ow:title:${room.id}`) : null };
    }));
  })
  .get('/rooms/public', async ({ user }) => {
    if (!(await settingsOf(user!.id)).publicRoomsEnabled) return [];
    return (await listPublicRooms(user!.id, '', false, false)).slice(0, 6);
  })
  // Keşfet: search + filters over public rooms (bounded candidate set, batched counts and session lookups).
  .get('/rooms/discover', async ({ user, query }) => {
    if (!(await settingsOf(user!.id)).publicRoomsEnabled) return { enabled: false, items: [], next: null };
    const all = await listPublicRooms(user!.id, String(query.q ?? ''), query.live === 'true', query.seats === 'true');
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 24)); const off = Math.max(0, Number(query.cursor) || 0);
    return { enabled: true, items: all.slice(off, off + limit), next: off + limit < all.length ? String(off + limit) : null };
  })
  .post('/rooms', async ({ user, body }) => {
    // Count and create under the account lock: concurrent creates/transfers cannot overshoot the room limit.
    return withAccountLock(user!.id, async () => {
    const lim = await ownerLimits(user!.id), st = lim.s;  // the account's own values: its roles may raise, lower or lift them
    const [{ n }] = await db.select({ n: count() }).from(schema.rooms).where(and(eq(schema.rooms.ownerId, user!.id), isNull(schema.rooms.endedAt)));
    if (n >= st.maxRoomsPerUser && user!.role !== 'admin') fail(403, msg('server.max_active_rooms', st.maxRoomsPerUser));
    if (body.visibility === 'public' && !st.publicRoomsEnabled) fail(403, 'server.public_rooms_are_turned_off');
    if (!st.roomCreationEnabled && user!.role !== 'admin') fail(403, 'server.opening_new_rooms_is_off');
    if (body.password && !(await roomHas(user!.id, 'passwords'))) fail(403, 'server.room_passwords_are_off_right');
    if (body.password && body.password.length < 4) fail(400, 'server.the_room_password_needs_at');
    if (body.region && !st.regionChoice) fail(403, 'server.your_plan_doesnt_include_region');
    if (body.region && !(await regions(lim.roleIds)).some((r) => r.id === body.region)) fail(400, 'server.this_region_isnt_open_to');
    const [room] = await db.insert(schema.rooms).values({
      region: body.region || null,
      ownerId: user!.id, name: body.name ?? `${user!.name} odası`, visibility: body.visibility ?? 'private', passwordHash: body.password ? await Bun.password.hash(body.password) : null,
      // Asked for more than the owner's plan gives (1080p / 60 FPS on free): the room gets the plan's limit instead.
      maxMembers: Math.min(body.maxMembers ?? lim.maxMembers, lim.maxMembers), quality: snapQ(body.quality ?? lim.maxQuality, lim.maxQuality), fps: Math.min(body.fps ?? lim.maxFps, lim.maxFps),
      codec: body.codec ?? 'h264', viewport: body.viewport ?? 'desktop', viewW: body.viewW ?? 1920, viewH: body.viewH ?? 1080, defaultCanControl: body.defaultCanControl ?? false, pointer: body.pointer ?? true,
    }).returning();
    await addMember(room, user!.id);
    return publicRoom(room);
    });
  }, { body: roomBody })
  .get('/rooms/:id', async ({ user, params }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin');
    if (!a || (!a.member && a.room.visibility !== 'public' && !a.isMod)) return fail(404, 'server.room_not_found');
    return { ...publicRoom(a.room), isMember: !!a.member, isOwner: a.isOwner, isMod: a.isMod, canControl: a.canControl, live: !!(await getSession(a.room.id)) };
  })
  .put('/rooms/:id/pin', async ({ user, params, body, set }) => {
    const pinned = (body as any)?.pinned; if (typeof pinned !== 'boolean') { set.status = 400; return { error: 'server.invalid_request' }; }
    const r = await db.update(schema.roomMembers).set({ pinnedAt: pinned ? new Date() : null })
      .where(and(eq(schema.roomMembers.roomId, params.id), eq(schema.roomMembers.userId, user!.id), eq(schema.roomMembers.banned, false))).returning({ at: schema.roomMembers.pinnedAt });
    if (!r.length) { set.status = 404; return { error: 'server.youre_not_a_member_of' }; }
    return { pinnedAt: r[0].at ? +r[0].at : null };
  })
  // The room's next film night: moderators plan it, members answer.
  .put('/rooms/:id/night', async ({ user, params, body }) => {
    const a = await roomAccess(params.id, user!.id); if (!a?.member) return fail(404, 'server.room_not_found');
    if (!a.isMod) return fail(403, 'server.only_moderators_can_plan_a');
    if (!(await roomHas(a.room.ownerId, 'nights'))) return fail(403, 'server.film_nights_are_turned_off');
    if (!(await allow(`night:${user!.id}`, 20, 600))) return fail(429, 'server.too_many_attempts_try_again');
    const title = body.title.replace(/\s+/g, ' ').trim(), at = Math.floor(body.at / 60_000) * 60_000;
    if (!title) return fail(400, 'server.give_the_night_a_name');
    if (at < Date.now() - 60_000 || at > Date.now() + AHEAD) return fail(400, 'server.pick_a_time_within_the');
    return { night: await setNight(a.room, user!.id, user!.name, title, new Date(at)) };
  }, { body: t.Object({ title: t.String({ maxLength: 80 }), at: t.Number() }) })
  .delete('/rooms/:id/night', async ({ user, params }) => {
    const a = await roomAccess(params.id, user!.id); if (!a?.member) return fail(404, 'server.room_not_found');
    if (!a.isMod) return fail(403, 'server.only_moderators_can_plan_a');
    return { night: await dropNight(params.id) };
  })
  .put('/rooms/:id/night/answer', async ({ user, params, body }) => {
    const a = await roomAccess(params.id, user!.id); if (!a?.member) return fail(404, 'server.room_not_found');
    if (!(await allow(`nighta:${user!.id}`, 30, 60))) return fail(429, 'server.too_many_attempts_try_again');
    const night = await answerNight(params.id, user!.id, body.answer); if (!night) return fail(404, 'server.nothing_is_planned_here_any');
    return { night };
  }, { body: t.Object({ answer: t.Union([t.Literal('yes'), t.Literal('maybe'), t.Literal('no')]) }) })
  .patch('/rooms/:id', async ({ user, params, body }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a) return fail(404, 'server.room_not_found');
    if (!a.isOwner && !a.isAdmin) return fail(a.member ? 403 : 404, a.member ? 'server.only_the_room_owner' : 'server.room_not_found');
    const lim = await ownerLimits(a.room.ownerId), st = lim.s;  // the owner's roles, also when a moderator or an admin edits
    const { password, ...rest } = body as any;
    if (rest.visibility === 'public' && a!.room.visibility !== 'public' && !st.publicRoomsEnabled) fail(403, 'server.public_rooms_are_turned_off');
    if (password && !(await roomHas(a.room.ownerId, 'passwords'))) fail(403, 'server.room_passwords_are_off_right');
    for (const k of Object.keys(locksOf(st))) delete rest[k];  // fixed by the operator
    if ('region' in rest) { if (rest.region && !st.regionChoice) fail(403, 'server.your_plan_doesnt_include_region'); if (rest.region && !(await regions(lim.roleIds)).some((r) => r.id === rest.region)) fail(400, 'server.this_region_isnt_open_to'); rest.region = rest.region || null; }
    const patch: any = { ...rest, updatedAt: new Date() };
    if (password !== undefined) patch.passwordHash = password ? await Bun.password.hash(password) : null;
    if (patch.quality) patch.quality = snapQ(patch.quality, lim.maxQuality);
    if (patch.fps) patch.fps = Math.min(patch.fps, lim.maxFps);
    // The picture is never taller than the room's browser: asked for more, the browser grows with it, or "1080p" would stay 720.
    const L = locksOf(st), now = { ...a.room, ...patch };
    if (patch.quality && !('viewH' in rest) && !L.viewH && (L.viewport ?? now.viewport) !== 'mobile' && now.viewH < patch.quality) Object.assign(patch, { viewW: Math.round((patch.quality * 16) / 9 / 2) * 2, viewH: patch.quality });
    if (patch.maxMembers) patch.maxMembers = Math.min(patch.maxMembers, lim.maxMembers);
    const [room] = await db.update(schema.rooms).set(patch).where(eq(schema.rooms.id, params.id)).returning();
    // A private room keeps only the invites its owner and moderators made; one an admin created while it was public stops working.
    if (room.visibility === 'public') await stopHome(room.id);  // strangers never browse through somebody's own connection
    if (room.visibility === 'private' && a.room.visibility === 'public') await db.update(schema.roomInvites).set({ revoked: true }).where(and(eq(schema.roomInvites.roomId, room.id), dsql`${schema.roomInvites.createdBy} not in (select user_id from room_members where room_id = ${room.id} and role in ('owner', 'moderator') and not banned)`, dsql`${schema.roomInvites.createdBy} <> ${room.ownerId}`));
    // Stream settings changed: the streaming engine restarts the pipeline, viewers renegotiate by themselves.
    const s = await getSession(room.id);
    if (s && ['quality', 'fps', 'codec', 'viewport', 'viewW', 'viewH'].some((k) => k in rest)) { const w = await getWorker(s.worker); if (w) await workerApi.startStream(w, room.id, streamCfg(room, s.display, st, lim)); }
    await publish(room.id, { t: 'room', room: { ...roomView(room, st, lim), name: room.name, visibility: room.visibility, hasPassword: !!room.passwordHash } });
    return publicRoom(room);
  }, { body: roomBody })
  .delete('/rooms/:id', async ({ user, params }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin');
    if (!a?.isOwner && user!.role !== 'admin') return fail(403, 'server.only_the_room_owner');
    await db.update(schema.rooms).set({ endedAt: new Date() }).where(eq(schema.rooms.id, params.id));
    await endSession(params.id, 'room ended');
    await db.delete(schema.roomMessages).where(eq(schema.roomMessages.roomId, params.id));  // chat goes with the room
    await publish(params.id, { t: 'room-ended' });
    return { ok: true };
  })
  .post('/rooms/:id/join', async ({ user, params, body }) => {
    if (!(await allow(`join:${user!.id}`, 10, 60))) fail(429, 'server.too_many_attempts');
    if (user!.role !== 'admin' && !(await hasRole(user!.id))) fail(403, 'server.your_account_has_no_role');
    const a = await roomAccess(params.id, user!.id); if (!a) return fail(404, 'server.room_not_found');
    if (a.member) return { ok: true };
    try {
      await addMember(a.room, user!.id, undefined, async (cur) => {  // re-checked under the room lock: a concurrent switch to private / new password wins
        if (cur.visibility !== 'public') throw new Error('server.this_room_is_invite_only');
        if (cur.passwordHash && !(await Bun.password.verify(body.password ?? '', cur.passwordHash))) throw new Error('common.wrong_password');
      });
    } catch (e) { fail(403, (e as Error).message); }
    return { ok: true };
  }, { body: t.Object({ password: t.Optional(t.String({ maxLength: 128 })) }) })
  .post('/rooms/:id/report', async ({ user, params, body }) => {
    if (!(await allow(`report:${user!.id}`, 10, 3600))) fail(429, 'server.youve_sent_too_many_reports');
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin');
    if (!a || (!a.member && a.room.visibility !== 'public' && !a.isMod)) return fail(404, 'server.room_not_found');
    if (a.room.visibility !== 'public') return fail(403, 'server.private_rooms_cant_be_reported');  // what happens in one is between its members
    await db.insert(schema.reports).values({ roomId: a.room.id, roomName: a.room.name, reporterId: user!.id, reason: body.reason, detail: body.detail?.trim() || null });
    void (await import('./notify')).notify({ event: 'report.new', title: 'New report', text: `A new report came in for the room "${a.room.name}": ${body.reason}.`, tone: 'info', data: { room: a.room.id, reason: body.reason } });
    return { ok: true };
  }, { body: t.Object({ reason: t.Union(['illegal', 'copyright', 'minor', 'harassment', 'privacy', 'other'].map((x) => t.Literal(x))), detail: t.Optional(t.String({ maxLength: 1000 })) }) })
  .post('/rooms/:id/session', async ({ user, params }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.member && !a?.isMod) return fail(404, 'server.room_not_found');
    if (!a.isMod && !(await getSession(params.id))) return fail(403, 'server.the_room_owner_or_a');
    try { const s = await ensureSession(params.id, user!.id); return { ok: true, worker: undefined, startedAt: s.startedAt }; }
    catch (e) {  // everyone watching saw the start phases: end them on a clear error, not an endless spinner
      if (!(e instanceof SessionError && e.code === 'busy')) await publish(params.id, { t: 'session', state: 'error', code: e instanceof SessionError ? e.code : 'error', reason: (e as Error).message });
      return fail(503, (e as Error).message);
    }
  })
  .delete('/rooms/:id/session', async ({ user, params }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.isMod) return fail(403, 'server.you_dont_have_permission');
    await endSession(params.id, 'stopped by owner'); return { ok: true };
  })

  // ---------- members ----------
  // Chat history: older pages (before=<message id>), literal search (q), or a window around one message (around=<id>).
  // Cursors are message ids compared as (created_at, id) in SQL, so equal timestamps and µs precision never skip a row.
  // Saved messages (private bookmarks), newest saved first, 25 per page; cursor = createdAt ISO of the last row.
  .get('/rooms/:id/saved', async ({ user, params, query }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.member && !a?.isMod) return fail(404, 'server.room_not_found');
    const S = schema.savedMessages, M = schema.roomMessages; // cursor = '<savedAt ISO>|<messageId>': ties on the timestamp are broken by id, so nothing is skipped.
    const raw = String(query.cursor ?? ''); const parts = raw ? raw.split('|') : []; const [cs, cid] = parts;
    const cur = raw ? new Date(cs) : null; if (raw && (parts.length !== 2 || !cs || Number.isNaN(+cur!) || cur!.toISOString() !== cs || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cid))) return fail(400, 'server.invalid_cursor');
    const q = fold(String(query.q ?? '').trim().slice(0, 100));
    const found = db.select({ id: M.id, body: M.body, createdAt: M.createdAt, name: schema.user.name, savedAt: S.createdAt }).from(S).innerJoin(M, eq(M.id, S.messageId)).leftJoin(schema.user, eq(schema.user.id, M.userId))
      .where(and(eq(S.userId, user!.id), eq(S.roomId, params.id), cur ? dsql`(date_trunc('milliseconds', ${S.createdAt}), ${S.messageId}) < (${cur}, ${cid}::uuid)` : undefined)).orderBy(dsql`date_trunc('milliseconds', ${S.createdAt}) desc`, desc(S.messageId)).$dynamic();  // the cursor carries ms: order by the same precision
    const rows = q ? (await found).filter((m) => fold(m.body).includes(q) || fold(m.name ?? '').includes(q)).slice(0, 26) : await found.limit(26);  // one person's bookmarks in one room: few enough to read through
    return { items: rows.slice(0, 25), next: rows.length > 25 ? `${rows[24].savedAt.toISOString()}|${rows[24].id}` : null };
  })
  .put('/rooms/:id/saved/:mid', async ({ user, params }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.member && !a?.isMod) return fail(404, 'server.room_not_found');
    if (!/^[0-9a-f-]{36}$/i.test(params.mid)) return fail(400, 'server.invalid_message');
    const [m] = await db.select({ id: schema.roomMessages.id }).from(schema.roomMessages).where(and(eq(schema.roomMessages.id, params.mid), eq(schema.roomMessages.roomId, params.id))).limit(1);
    if (!m) return fail(404, 'server.message_not_found');
    await db.insert(schema.savedMessages).values({ userId: user!.id, roomId: params.id, messageId: m.id }).onConflictDoNothing(); return { ok: true };
  })
  .delete('/rooms/:id/saved/:mid', async ({ user, params }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.member && !a?.isMod) return fail(404, 'server.room_not_found');
    if (!/^[0-9a-f-]{36}$/i.test(params.mid)) return fail(400, 'server.invalid_message');
    await db.delete(schema.savedMessages).where(and(eq(schema.savedMessages.userId, user!.id), eq(schema.savedMessages.messageId, params.mid), eq(schema.savedMessages.roomId, params.id))); return { ok: true };
  })
  .get('/rooms/:id/saved/ids', async ({ user, params }) => { const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.member && !a?.isMod) return fail(404, 'server.room_not_found'); return (await db.select({ id: schema.savedMessages.messageId }).from(schema.savedMessages).where(and(eq(schema.savedMessages.userId, user!.id), eq(schema.savedMessages.roomId, params.id)))).map((r) => r.id); })
  .get('/rooms/:id/messages', async ({ user, params, query }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.member && !a?.isMod) return fail(404, 'server.room_not_found');
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i; const M = schema.roomMessages;
    for (const k of ['before', 'around'] as const) if (query[k] && !uuid.test(String(query[k]))) return fail(400, 'server.invalid_cursor');
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 50));
    const q = String(query.q ?? '').trim().slice(0, 100);
    const cols = { id: M.id, cid: M.cid, replyToId: M.replyToId, body: M.body, media: M.media, deletedAt: M.deletedAt, createdAt: M.createdAt, userId: M.userId, name: schema.user.name, image: schema.user.image };
    const base = () => db.select(cols).from(M).leftJoin(schema.user, eq(schema.user.id, M.userId));
    const at = (id: string) => dsql`(select created_at, id from room_messages where id = ${id} and room_id = ${params.id})`;
    if (query.around) {
      const id = String(query.around); const after = Math.floor((limit - 1) / 2); const before = limit - 1 - after;  // target + before + after = limit
      const [older, newer] = await Promise.all([  // one probe row each side to know whether more exist
        base().where(and(eq(M.roomId, params.id), dsql`(${M.createdAt}, ${M.id}) <= ${at(id)}`)).orderBy(desc(M.createdAt), desc(M.id)).limit(before + 2),
        base().where(and(eq(M.roomId, params.id), dsql`(${M.createdAt}, ${M.id}) > ${at(id)}`)).orderBy(M.createdAt, M.id).limit(after + 1),
      ]);
      if (!older.length || older[0].id !== id) return fail(404, 'server.message_not_found');
      return { messages: await withReplies([...older.slice(0, before + 1).reverse(), ...newer.slice(0, after)]), hasMore: older.length > before + 1, hasNewer: newer.length > after };
    }
    const conds = [eq(M.roomId, params.id)];
    if (query.before) conds.push(dsql`(${M.createdAt}, ${M.id}) < ${at(String(query.before))}` as any);
    const from = (last: string | null, n: number) => base().where(and(...conds, last ? dsql`(${M.createdAt}, ${M.id}) < ${at(last)}` : undefined)).orderBy(desc(M.createdAt), desc(M.id)).limit(n);
    const rows = q ? await searchRoom((last, n) => from(last, n), (m) => fold(m.body).includes(fold(q)), limit + 1) : await from(null, limit + 1);
    const hasMore = rows.length > limit; const page = rows.slice(0, limit).reverse();
    return { messages: await withReplies(page), hasMore, nextBefore: hasMore ? page[0].id : null };
  })
  // A picture for chat: stored under a new name, sent afterwards as a message's media (an unsent upload is swept after a day).
  .post('/rooms/:id/media', async ({ user, params, body }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.member && !a?.isMod) return fail(404, 'server.room_not_found');
    if (!(await roomHas(a.room.ownerId, 'chat'))) fail(403, 'server.chat_is_off_in_this');
    if (!(await settingsOf(user!.id)).chatUploads) fail(403, 'server.image_uploads_are_off_for');
    if (!(await allow(`chatmedia:${user!.id}`, 20, 600))) fail(429, 'server.too_many_uploads_wait_a');
    const b = new Uint8Array(await body.file.arrayBuffer()); const ext = sniff(b);
    if (!ext) fail(400, 'common.upload_a_png_jpeg_webp');
    const name = `${crypto.randomUUID()}.${ext}`; await saveFile('chat', name, b).catch((e) => { console.warn('[storage] chat upload', (e as Error).message); fail(502, 'server.couldnt_save_the_picture_try'); });
    return { url: `/api/chat-media/${name}` };
  }, { body: t.Object({ file: t.File({ maxSize: '8m' }) }) })
  .get('/gifs', async ({ user, query }) => {
    if (!env.giphyKey) return { enabled: false, items: [] };
    if (!(await allow(`gifs:${user!.id}`, 60, 60))) fail(429, 'server.too_many_requests');
    try { return { enabled: true, items: await giphy(query.kind === 'stickers' ? 'stickers' : 'gifs', String(query.q ?? '').trim().slice(0, 60)) }; }
    catch { return { enabled: true, items: [], error: true }; }
  })
  // Chat link preview, fetched by a worker over Tor (never from this server's own address); not stored.
  .get('/rooms/:id/og', async ({ user, params, query }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.member && !a?.isMod) return fail(404, 'server.room_not_found');
    if (!(await roomHas(a.room.ownerId, 'previews'))) return { error: 'no preview' };
    if (!(await allow(`og:${user!.id}`, 60, 60))) fail(429, 'server.too_many_requests');
    const w = await pickWorker(); if (!w) return { error: 'no worker' };
    try { return await workerApi.og(w, query.url, torOnly((await getSession(params.id))?.browser ?? w.browser)); } catch { return { error: 'no preview' }; }
  }, { query: t.Object({ url: t.String({ maxLength: 2000, pattern: '^https?://' }) }) })
  .get('/rooms/:id/members', async ({ user, params }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.member && !a?.isMod) return fail(404, 'server.room_not_found');
    return db.select({ userId: schema.roomMembers.userId, role: schema.roomMembers.role, canControl: schema.roomMembers.canControl, banned: schema.roomMembers.banned, joinedAt: schema.roomMembers.joinedAt, name: schema.user.name, username: schema.user.username, image: schema.user.image })
      .from(schema.roomMembers).innerJoin(schema.user, eq(schema.user.id, schema.roomMembers.userId)).where(eq(schema.roomMembers.roomId, params.id));
  })
  .patch('/rooms/:id/members/:uid', async ({ user, params, body }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.isMod) return fail(403, 'server.you_dont_have_permission');
    if (params.uid === a.room.ownerId) fail(400, 'server.the_room_owner_cant_be');
    if (body.role && !a.isOwner && !a.isAdmin) fail(403, 'server.only_the_room_owner_can');
    const [m] = await db.update(schema.roomMembers).set(body).where(and(eq(schema.roomMembers.roomId, params.id), eq(schema.roomMembers.userId, params.uid))).returning();
    if (!m) return fail(404, 'server.member_not_found');
    const [who] = await db.select({ name: schema.user.name }).from(schema.user).where(eq(schema.user.id, params.uid));
    await feed(params.id, body.role ? (body.role === 'moderator' ? 'mod' : 'unmod') : m.canControl ? 'grant' : 'revoke', { name: who?.name });
    await publish(params.id, { t: 'perm', userId: params.uid, canControl: m.canControl || m.role === 'moderator', isMod: m.role === 'moderator' });
    return m;
  }, { body: t.Object({ canControl: t.Optional(t.Boolean()), role: t.Optional(t.Union([t.Literal('moderator'), t.Literal('member')])) }) })
  // ---- ownership transfer: the owner offers, the recipient accepts within 5 minutes; nothing changes without both ----
  .post('/rooms/:id/circuit', async ({ user, params }) => {
    const a = await roomAccess(params.id, user!.id); if (!a?.isMod) return fail(403, 'server.only_the_room_owner_and');
    if (!(await roomHas(a.room.ownerId, 'route'))) return fail(403, 'server.this_feature_is_turned_off');
    if ((await exitMode()) !== 'tor') return fail(409, 'server.this_feature_is_turned_off');
    const s = await getSession(params.id); if (!s) return fail(409, 'server.the_browser_isnt_running');
    const ck = `ow:circ:${params.id}`, tok = crypto.randomUUID();
    if (!(await redis.set(ck, tok, 'EX', 15, 'NX'))) return fail(429, 'server.wait_a_moment_and_try');
    try { const w = await getWorker(s.worker); if (!w) throw new Error('server.worker_not_found'); await workerApi.newCircuit(w, params.id); }
    catch (e) { await redis.eval("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0", 1, ck, tok); return fail(503, (e as Error).message); }
    await publish(params.id, { t: 'circuit', name: user!.name }); await feed(params.id, 'circuit', { name: user!.name });
    return { ok: true };
  })
  .post('/rooms/:id/transfer', async ({ user, params, body }) => {
    const a = await roomAccess(params.id, user!.id); if (!a?.isOwner) return fail(403, 'server.only_the_room_owner_can_2');
    if (!(await roomHas(a.room.ownerId, 'transfer'))) return fail(403, 'server.this_feature_is_turned_off');
    if (body.userId === user!.id) fail(400, 'server.you_already_own_this_room');
    const t = await roomAccess(params.id, body.userId); if (!t?.member || t.member.banned) return fail(404, 'server.this_person_isnt_a_member');
    const offerId = crypto.randomUUID();
    await redis.set(`ow:xfer:${params.id}`, JSON.stringify({ id: offerId, to: body.userId, from: user!.id, fromName: user!.name }), 'EX', 300);
    await publish(params.id, { t: 'transfer-offer', id: offerId, to: body.userId, from: user!.id, fromName: user!.name, until: Date.now() + 300_000 });
    return { ok: true };
  }, { body: t.Object({ userId: t.String({ maxLength: 64 }) }) })
  .post('/rooms/:id/transfer/:answer', async ({ user, params, query }) => {
    const k = `ow:xfer:${params.id}`; const raw = await redis.get(k); const o = JSON.parse(raw || 'null');
    if (!o || (o.to !== user!.id && o.from !== user!.id)) return fail(404, 'server.theres_no_pending_transfer_offer');
    // The recipient answers one specific offer: an old toast must not accept a replacement offer.
    if (o.to === user!.id && query.offer !== o.id) return fail(409, 'server.the_offer_changed_or_was');
    // Consume exactly this offer (compare-and-delete): an offer the owner replaced or that expired cannot win.
    const consume = async () => !!(await redis.eval("if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) end return 0", 1, k, raw!));
    const closed = () => publish(params.id, { t: 'transfer-closed' });
    if (params.answer !== 'accept' || o.to !== user!.id) {
      if (!(await consume())) return fail(409, 'server.the_offer_changed_or_was');
      await publish(params.id, { t: 'transfer-closed', declined: o.to === user!.id }); return { ok: true };
    }
    // Locks first (room lifecycle, then the recipient's account), the offer only once both are held: if a lock times out,
    // the offer is untouched and can be retried. Same order as browser start, so the two never wait on each other.
    try {
      return await withRoomLock(params.id, () => withAccountLock(user!.id, async () => {
        if (!(await consume())) throw Object.assign(new Error('server.the_offer_changed_or_was'), { code: 409 });
        const st = await settingsOf(user!.id); const admin = user!.role === 'admin';
        const [{ n }] = await db.select({ n: count() }).from(schema.rooms).where(and(eq(schema.rooms.ownerId, user!.id), isNull(schema.rooms.endedAt)));
        if (n >= st.maxRoomsPerUser && !admin) { await closed(); throw Object.assign(new Error(msg('server.max_active_rooms', st.maxRoomsPerUser)), { code: 403 }); }
        const live = !!(await getSession(params.id)); let reserved = false;
        // The running browser moves to the new owner's account: their plan's browser limit and their month's time apply.
        if (live && !admin) { const lim = await takeoverLimits(user!.id).catch(async (e) => { await closed(); throw Object.assign(e as Error, { code: 403 }); });
          reserved = await reserveSlot(user!.id, params.id, lim.maxBrowsers); if (!reserved) { await closed(); throw Object.assign(new Error('server.youve_reached_your_browser_limit'), { code: 403 }); } }
        try {
          await db.transaction(async (tx) => {
            const [room] = await tx.select().from(schema.rooms).where(eq(schema.rooms.id, params.id)).for('update');
            if (!room || room.endedAt || room.ownerId !== o.from) throw new Error('server.the_offer_is_no_longer');
            const [me] = await tx.select().from(schema.roomMembers).where(and(eq(schema.roomMembers.roomId, params.id), eq(schema.roomMembers.userId, user!.id)));
            if (!me || me.banned) throw new Error('server.youre_no_longer_a_member');
            await tx.update(schema.rooms).set({ ownerId: user!.id }).where(eq(schema.rooms.id, params.id));
            await tx.update(schema.roomMembers).set({ role: 'owner', canControl: true }).where(and(eq(schema.roomMembers.roomId, params.id), eq(schema.roomMembers.userId, user!.id)));
            await tx.update(schema.roomMembers).set({ role: 'moderator', canControl: true }).where(and(eq(schema.roomMembers.roomId, params.id), eq(schema.roomMembers.userId, o.from)));
          });
        } catch (e) { if (reserved) await releaseSlot(user!.id, params.id); await closed(); throw Object.assign(e as Error, { code: 409 }); }
        await moveSessionOwner(params.id, o.from, user!.id);
        await publish(params.id, { t: 'owner', ownerId: user!.id, from: o.from, name: user!.name }); await feed(params.id, 'owner', { name: user!.name });
        // The room now follows the new owner's plan: limits, features and the running picture change with it.
        void (async () => planChanged(user!.id, await planOf(o.from), params.id))().catch((e) => console.warn('[plans] transfer', (e as Error).message));
        return { ok: true };
      }));
    } catch (e) { return fail((e as any).code ?? 409, (e as Error).message); }
  })
  .delete('/rooms/:id/members/:uid', async ({ user, params }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin');
    const self = params.uid === user!.id;
    if (!self && !a?.isMod) return fail(403, 'server.you_dont_have_permission');
    if (params.uid === a?.room.ownerId) fail(400, 'server.the_room_owner_cant_be_2');
    if (self) await db.delete(schema.roomMembers).where(and(eq(schema.roomMembers.roomId, params.id), eq(schema.roomMembers.userId, params.uid)));
    else await db.update(schema.roomMembers).set({ banned: true, canControl: false }).where(and(eq(schema.roomMembers.roomId, params.id), eq(schema.roomMembers.userId, params.uid)));
    await publish(params.id, { t: 'kick', userId: params.uid });
    return { ok: true };
  })

  // Send someone out of the room without banning them: they may come back in.
  .post('/rooms/:id/members/:uid/kick', async ({ user, params }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.isMod) return fail(403, 'server.you_dont_have_permission');
    if (params.uid === a.room.ownerId || params.uid === user!.id) return fail(400, 'server.this_person_cant_be_kicked');
    await db.update(schema.roomMembers).set({ canControl: false }).where(and(eq(schema.roomMembers.roomId, params.id), eq(schema.roomMembers.userId, params.uid)));
    await publish(params.id, { t: 'kick', userId: params.uid });
    return { ok: true };
  })
  // Lift a ban: the row goes, so coming back needs a fresh invite like anyone new.
  .delete('/rooms/:id/bans/:uid', async ({ user, params }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.isMod) return fail(403, 'server.you_dont_have_permission');
    await db.delete(schema.roomMembers).where(and(eq(schema.roomMembers.roomId, params.id), eq(schema.roomMembers.userId, params.uid), eq(schema.roomMembers.banned, true)));
    return { ok: true };
  })
  // ---------- invites ----------
  .get('/rooms/:id/invites', async ({ user, params }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.isMod) return fail(403, 'server.you_dont_have_permission');
    return db.select().from(schema.roomInvites).where(and(eq(schema.roomInvites.roomId, params.id), eq(schema.roomInvites.revoked, false))).orderBy(desc(schema.roomInvites.createdAt));
  })
  .post('/rooms/:id/invites', async ({ user, params, body }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.isMod) return fail(403, 'server.you_dont_have_permission');
    const code = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url');
    const [inv] = await db.insert(schema.roomInvites).values({ roomId: params.id, code, createdBy: user!.id, maxUses: body.maxUses ?? null,
      expiresAt: body.expiresInHours ? new Date(Date.now() + body.expiresInHours * 3600_000) : null }).returning();
    return inv;
  }, { body: t.Object({ maxUses: t.Optional(t.Integer({ minimum: 1, maximum: 1000 })), expiresInHours: t.Optional(t.Integer({ minimum: 1, maximum: 24 * 30 })) }) })
  .delete('/rooms/:id/invites/:inv', async ({ user, params }) => {
    const a = await roomAccess(params.id, user!.id, user!.role === 'admin'); if (!a?.isMod) return fail(403, 'server.you_dont_have_permission');
    await db.update(schema.roomInvites).set({ revoked: true }).where(and(eq(schema.roomInvites.id, params.inv), eq(schema.roomInvites.roomId, params.id))); return { ok: true };
  })
  .get('/invites/:code', async ({ params, user }) => {
    const inv = await validInvite(params.code);
    const member = user ? !!(await roomAccess(inv.room.id, user.id))?.member : false;
    const r = inv.room;
    return { room: { id: r.id, name: r.name, hasPassword: !!r.passwordHash, owner: inv.owner, members: await memberCount(r.id), maxMembers: r.maxMembers, defaultCanControl: r.defaultCanControl, live: !!(await getSession(r.id)), member, night: await nightOf(r.id).then((n) => n && { title: n.title, at: n.at, coming: n.answers.filter((x) => x.a === 'yes').length }) },
      invite: { expiresAt: inv.invite.expiresAt, usesLeft: inv.invite.maxUses ? inv.invite.maxUses - inv.invite.uses : null } };
  })
  .post('/invites/:code/accept', async ({ user, params, body }) => {
    if (!user) return fail(401, 'server.you_need_to_log_in');
    if (!(await allow(`join:${user.id}`, 10, 60))) fail(429, 'server.too_many_attempts');
    const inv = await validInvite(params.code);
    if (inv.room.passwordHash && !(await Bun.password.verify(body.password ?? '', inv.room.passwordHash))) fail(403, 'common.wrong_password');
    try { await addMember(inv.room, user.id, inv.invite.id); } catch (e) { fail(403, (e as Error).message); }
    return { roomId: inv.room.id };
  }, { body: t.Object({ password: t.Optional(t.String({ maxLength: 128 })) }) })

  // ---------- admin ----------
  .group('/admin', (g) => g
    // Full admins may do anything; staff only what their hand-given roles allow (perms.ts).
    .onBeforeHandle(async ({ user, path, request }) => { if (!(await mayCall(user, request.method, path.replace(/^.*?\/admin(?=\/|$)/, '')))) return fail(403, 'server.you_dont_have_permission_for'); })
    .get('/me', async ({ user }) => ({ ...(await staffOf(user)), super: await isSuper(user!.id) }))
    .get('/overview', () => overview())
    // Ban, unban and sign-out for staff with users.manage. A full admin can only be touched by another full admin; nobody by themselves.
    .post('/users/:id/ban', async ({ params, body, user }) => { const u = await target(params.id, user!); const until = body.days ? new Date(Date.now() + body.days * 86_400_000) : null;
      await db.update(schema.user).set({ banned: true, banReason: body.why?.trim() || null, banExpires: until }).where(eq(schema.user.id, u.id)); await db.delete(schema.session).where(eq(schema.session.userId, u.id));
      await logAdmin(user!.id, 'user.ban', u.id, { days: body.days ?? null }); return { ok: true }; }, { body: t.Object({ days: t.Optional(t.Integer({ minimum: 0, maximum: 3650 })), why: t.Optional(t.String({ maxLength: 200 })) }) })
    .post('/users/:id/unban', async ({ params, user }) => { const u = await target(params.id, user!); await db.update(schema.user).set({ banned: false, banReason: null, banExpires: null }).where(eq(schema.user.id, u.id)); await logAdmin(user!.id, 'user.unban', u.id, null); return { ok: true }; })
    .delete('/users/:id/sessions', async ({ params, user }) => { const u = await target(params.id, user!, true); await db.delete(schema.session).where(eq(schema.session.userId, u.id)); await logAdmin(user!.id, 'user.signout', u.id, null); return { ok: true }; })
    .get('/users', ({ query }) => listUsers(query as any))
    .get('/users/:id', async ({ params }) => (await userDetail(params.id)) ?? fail(404, 'server.user_not_found'))
    // Roles given by hand, optionally until a date. Roles from a subscription are not changed here.
    .put('/users/:id/roles', async ({ params, body, user }) => {
      const [u] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, params.id)); if (!u) return fail(404, 'server.user_not_found');
      // Roles that open the admin panel are given and taken by full admins only, so staff cannot raise anyone's rights, their own included.
      const touched = await touchedRoles(params.id, body.roles);
      if (user!.role !== 'admin' && (await staffRoles(touched)).length) return fail(403, 'server.only_full_admins_can_give');
      if ((await superOnly(touched)).length && !(await isSuper(user!.id))) return fail(403, 'server.only_a_super_admin_can_3');
      const ch = await setUserRoles(params.id, body.roles, user!.id); if (ch.added.length || ch.removed.length) await logAdmin(user!.id, 'user.roles', params.id, ch);
      return rolesOfUser(params.id);
    }, { body: t.Object({ roles: t.Array(t.Object({ id: t.String({ maxLength: 40 }), expiresAt: t.Optional(t.Union([t.String({ maxLength: 40 }), t.Null()])) }), { maxItems: 50 }) }) })
    // ---- roles ----
    .get('/roles', () => listRoles())
    .put('/roles/order', async ({ body, user }) => { await orderRoles(body.ids); await logAdmin(user!.id, 'role.order', null, null); return listRoles(); }, { body: t.Object({ ids: t.Array(t.String({ maxLength: 40 }), { maxItems: 200 }) }) })
    .get('/roles/:id/members', ({ params }) => roleMembers(params.id))
    // Add or take one account from a role given by hand; the other roles it holds stay as they are.
    .post('/roles/:id/members', async ({ params, body, user }) => {
      if (user!.role !== 'admin' && (await staffRoles([params.id])).length) return fail(403, 'server.only_full_admins_can_give');
      if ((await superOnly([params.id])).length && !(await isSuper(user!.id))) return fail(403, 'server.only_a_super_admin_can_2');
      const [u] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.id, body.userId)); if (!u) return fail(404, 'server.user_not_found');
      const cur = (await rolesOfUser(u.id)).manual.filter((m) => !m.expired).map((m) => ({ id: m.id, expiresAt: m.expiresAt ? new Date(m.expiresAt).toISOString() : null }));
      if (!cur.some((m) => m.id === params.id)) { const ch = await setUserRoles(u.id, [...cur, { id: params.id, expiresAt: body.expiresAt ?? null }], user!.id); await logAdmin(user!.id, 'user.roles', u.id, ch); }
      return roleMembers(params.id);
    }, { body: t.Object({ userId: t.String({ maxLength: 40 }), expiresAt: t.Optional(t.Union([t.String({ maxLength: 40 }), t.Null()])) }) })
    .delete('/roles/:id/members/:uid', async ({ params, user }) => {
      if (user!.role !== 'admin' && (await staffRoles([params.id])).length) return fail(403, 'server.only_full_admins_can_take');
      if ((await superOnly([params.id])).length && !(await isSuper(user!.id))) return fail(403, 'server.only_a_super_admin_can');
      const cur = (await rolesOfUser(params.uid)).manual.filter((m) => !m.expired);
      if (cur.some((m) => m.id === params.id)) { const ch = await setUserRoles(params.uid, cur.filter((m) => m.id !== params.id).map((m) => ({ id: m.id, expiresAt: m.expiresAt ? new Date(m.expiresAt).toISOString() : null })), user!.id); await logAdmin(user!.id, 'user.roles', params.uid, ch); }
      return roleMembers(params.id);
    })
    .post('/roles', async ({ body, user }) => { if (body.perms?.length && user!.role !== 'admin') return fail(403, 'server.only_full_admins_can_change'); const r = await createRole(body); await logAdmin(user!.id, 'role.create', r.id, { name: r.name }); return r; },
      { body: t.Object({ name: t.String({ maxLength: 600 }), color: t.Optional(t.String({ maxLength: 7 })), badge: t.Optional(t.String({ maxLength: 32 })), perms: t.Optional(t.Array(t.String({ maxLength: 40 }), { maxItems: 40 })) }) })
    .patch('/roles/:id', async ({ params, body, user }) => { if (body.perms && user!.role !== 'admin') return fail(403, 'server.only_full_admins_can_change'); const diff = await updateRole(params.id, body as any); if (Object.keys(diff).length) await logAdmin(user!.id, 'role.update', params.id, diff); return listRoles(); },
      { body: t.Object({ name: t.Optional(t.String({ maxLength: 600 })), color: t.Optional(t.String({ maxLength: 7 })), badge: t.Optional(t.String({ maxLength: 32 })), sort: t.Optional(t.Integer({ minimum: 0, maximum: 1000 })), products: t.Optional(t.Array(t.String({ maxLength: 40 }), { maxItems: 20 })),
        overrides: t.Optional(t.Record(t.String({ maxLength: 40 }), t.Union([t.Number(), t.Boolean(), t.String({ maxLength: 500 })]))), perms: t.Optional(t.Array(t.String({ maxLength: 40 }), { maxItems: 40 })) }) })
    .delete('/roles/:id', async ({ params, user }) => { if (user!.role !== 'admin' && (await staffRoles([params.id])).length) return fail(403, 'server.only_full_admins_can_delete'); const r = await deleteRole(params.id); await logAdmin(user!.id, 'role.delete', params.id, { name: r.name }); return { ok: true }; })
    .get('/log', ({ query }) => readLog(query.before as string | undefined))
    // ---- income and costs ----
    .get('/finance', () => finance())
    .post('/finance/expenses', async ({ body, user }) => { const r = await addExpense(body, user!.id); await logAdmin(user!.id, 'expense.add', r.id, { name: r.name, amount: r.amount, every: r.every }); return r; }, { body: EXPENSE })
    .patch('/finance/expenses/:id', async ({ params, body, user }) => { const r = await updateExpense(params.id, body); await logAdmin(user!.id, 'expense.update', r.id, { name: r.name }); return r; }, { body: t.Partial(EXPENSE) })
    .delete('/finance/expenses/:id', async ({ params, user }) => { const r = await deleteExpense(params.id); await logAdmin(user!.id, 'expense.delete', r.id, { name: r.name }); return { ok: true }; })
    // ---- payments (Polar): connection, product, webhook, figures, subscribers, deliveries ----
    .get('/badges', async () => { const [[{ n }], b] = await Promise.all([db.select({ n: count() }).from(schema.reports).where(isNull(schema.reports.resolvedAt)), failedEvents()]); return { reports: n, billing: b, revenue: await canSeeRevenue().catch(() => false) }; })
    .get('/billing', () => adminBilling())
    // Secrets are write-only: the answer says what is set, never the value. Logged by field name only.
    .put('/billing/config', async ({ body, user }) => { const fields = Object.keys(body); if (!fields.length) return adminBilling();
      await logAdmin(user!.id, 'billing.config', null, { fields, server: body.server }); await setPolarCfg(body, user!.id); return adminBilling();
    }, { body: t.Object({ token: t.Optional(t.Union([t.String({ maxLength: 300 }), t.Null()])), webhookSecret: t.Optional(t.Union([t.String({ maxLength: 300 }), t.Null()])),
      productId: t.Optional(t.Union([t.String({ maxLength: 64 }), t.Null()])), server: t.Optional(t.Union([t.Literal('sandbox'), t.Literal('production'), t.Null()])), webhookUrl: t.Optional(t.Union([t.String({ maxLength: 300 }), t.Null()])) }) })
    .get('/storage', () => storageAdmin())
    .put('/storage', async ({ body, user }) => { const fields = Object.keys(body ?? {}); if (!fields.length) return storageAdmin();
      await logAdmin(user!.id, 'storage.config', null, { fields, driver: (body as any).driver }); try { await setStorage(body as any, user!.id); } catch (e) { if (e instanceof StorageError) return fail(e.status, e.message); throw e; } return storageAdmin(); })
    .post('/storage/test', async () => { if (!(await allow('storagetest', 20, 60))) fail(429, 'server.too_many_attempts'); return testStorage(); })
    .post('/billing/check', async () => { if (!(await allow('polarcheck', 20, 60))) fail(429, 'server.too_many_attempts'); return polarCheck(); })
    .get('/billing/products', () => polarProducts())
    .put('/billing/products/:id/listed', async ({ params, body, user }) => { await logAdmin(user!.id, 'billing.listed', null, { product: params.id, on: body.on }); try { return await setListed(params.id, body.on, user!.id); } catch (e) { if (e instanceof BillingError) return fail(e.status, e.message); throw e; } },
      { body: t.Object({ on: t.Boolean() }) })
    .post('/billing/products', async ({ body, user }) => { await logAdmin(user!.id, 'billing.product', null, { name: body.name, amount: body.amount, currency: body.currency, interval: body.interval }); const p = await createProduct(body);
      if (body.role) { const r = (await listRoles()).find((x) => x.id === body.role); if (r) await updateRole(r.id, { products: [...r.products, p.id] }); } return p; },
      { body: t.Object({ role: t.Optional(t.String({ maxLength: 40 })), name: t.String({ minLength: 3, maxLength: 64 }), amount: t.Integer({ minimum: 50, maximum: 100_000_00 }), currency: t.Union([t.Literal('usd'), t.Literal('eur')]), interval: t.Union([t.Literal('month'), t.Literal('year')]) }) })
    .post('/billing/webhook', async ({ user, query }) => { await logAdmin(user!.id, 'billing.webhook', null, { fresh: query.fresh === '1' }); return connectWebhook(user!.id, query.fresh === '1'); })
    .get('/billing/metrics', () => polarMetrics())
    .get('/billing/subscribers', () => subscribers())
    .get('/billing/events', ({ query }) => billingEvents({ before: query.before as string | undefined, failed: query.failed === '1' }))
    .post('/billing/events/:id/retry', async ({ params, user }) => { await logAdmin(user!.id, 'billing.retry', params.id); await retryEvent(params.id); return { ok: true }; })
    .get('/rooms', () => listRooms())
    // Look into a reported public room without joining it. Closed (404) once no report is open, or when the room is private.
    .get('/rooms/:id/review', async ({ params }) => (await roomReview(params.id)) ?? fail(404, 'server.this_room_cant_be_reviewed'))
    .delete('/rooms/:id', async ({ params, user }) => {
      if (!/^[0-9a-f-]{36}$/i.test(params.id)) return fail(404, 'server.room_not_found');
      await logAdmin(user!.id, 'room.end', params.id);
      await db.update(schema.rooms).set({ endedAt: new Date() }).where(eq(schema.rooms.id, params.id)); await endSession(params.id, 'ended by admin');
      await db.delete(schema.roomMessages).where(eq(schema.roomMessages.roomId, params.id)); await publish(params.id, { t: 'room-ended' }); return { ok: true };
    })
    .get('/sessions', async () => {
      const rows = await adminSessions(eq(schema.browserSessions.status, 'running'));
      return Promise.all(rows.map(async (r) => ({ ...r, stats: await redis.hgetall(`ow:stats:${r.roomId}`), viewers: r.private ? null : await redis.zcard(`ow:viewers:${r.roomId}`) })));
    })
    .get('/sessions/history', () => adminSessions())
    .delete('/sessions/:room', async ({ params, query, set, user }) => {
      // The confirm dialog names one session: never end a replacement that started in the same room meanwhile.
      if (typeof query.id !== 'string' || !query.id) { set.status = 400; return { error: 'server.a_session_id_is_required' }; }
      const r = await endSession(params.room, 'killed by admin', false, false, query.id);
      if (r === 'busy') { set.status = 409; return { error: 'server.the_room_is_busy_try' }; }
      if (r === 'gone') { set.status = 404; return { error: 'server.this_session_has_already_ended' }; }
      await logAdmin(user!.id, 'session.stop', params.room);
      return { ok: true }; })
    .get('/reports', async () => (await db.select({ report: schema.reports, reporter: schema.user.email, ended: schema.rooms.endedAt, vis: schema.rooms.visibility, ownerId: schema.rooms.ownerId }).from(schema.reports).leftJoin(schema.user, eq(schema.user.id, schema.reports.reporterId)).leftJoin(schema.rooms, eq(schema.rooms.id, schema.reports.roomId))
      .orderBy(dsql`${schema.reports.resolvedAt} is not null`, desc(schema.reports.createdAt)).limit(200)).map((x) => ({ ...x.report, reporter: x.reporter, ownerId: x.vis === 'public' ? x.ownerId : null, open: !!x.report.roomId && !x.ended })))
    .post('/reports/:id/resolve', async ({ params, user }) => { if (!/^[0-9a-f-]{36}$/i.test(params.id)) return fail(404, 'server.report_not_found'); await logAdmin(user!.id, 'report.resolve', params.id); const [r] = await db.update(schema.reports).set({ resolvedAt: new Date() }).where(eq(schema.reports.id, params.id)).returning({ roomId: schema.reports.roomId });
      // The last open report of a room closes every admin's look into it, on every replica.
      if (r?.roomId && !(await reviewable(r.roomId))) await publish(r.roomId, { t: 'review-end' }); return { ok: true }; })
    .get('/workers', async () => Promise.all((await listWorkers()).map(async (w) => ({ ...w, health: await health(w.id) }))))
    .get('/workers/browsers', () => Object.entries(BROWSERS).map(([id, v]) => ({ id, ...v })))
    .post('/workers', async ({ body, user }) => {
      const [w] = await db.insert(schema.workers).values(body).onConflictDoNothing().returning(); if (!w) return fail(409, 'server.a_server_with_this_name');
      await syncLinks(); await logAdmin(user!.id, 'worker.add', w.id); return w;
    }, { body: t.Object({ id: t.String({ pattern: '^(?!turn$)[a-z0-9-]{1,32}$' })  /* /admin/servers/turn is a page */, browserUrl: WorkerUrl, streamerUrl: WorkerUrl, maxSessions: t.Optional(t.Integer({ minimum: 1, maximum: 64 })), browser: t.Optional(ServerBrowser) }) })
    .patch('/workers/:id', async ({ params, body, user }) => { await logAdmin(user!.id, 'worker.edit', params.id, body); return (await db.update(schema.workers).set(body).where(eq(schema.workers.id, params.id)).returning())[0]; },
      { body: t.Object({ enabled: t.Optional(t.Boolean()), maxSessions: t.Optional(t.Integer({ minimum: 1, maximum: 64 })), region: t.Optional(t.String({ pattern: '^[a-z0-9-]{0,32}$' })), regionLabel: t.Optional(t.String({ maxLength: 40 })), pingUrl: t.Optional(t.String({ pattern: '^(|https?://[^\\s]{1,200})$' })), roles: t.Optional(t.Array(t.String({ maxLength: 64 }), { maxItems: 32 })), browser: t.Optional(ServerBrowser) }) })
    .delete('/workers/:id', async ({ params, user }) => {
      const [busy] = await db.select({ id: schema.browserSessions.id }).from(schema.browserSessions).where(and(eq(schema.browserSessions.workerId, params.id), eq(schema.browserSessions.status, 'running'))).limit(1);
      if (busy) return fail(409, 'server.this_server_has_open_sessions');
      await logAdmin(user!.id, 'worker.remove', params.id); await db.delete(schema.workers).where(eq(schema.workers.id, params.id)); return { ok: true }; })
    .get('/settings', async () => ({ values: await getSettings(), defaults: DEFAULTS, spec: specView(),
      saved: Object.fromEntries((await db.select({ k: schema.systemSettings.key, at: schema.systemSettings.updatedAt, by: schema.user.name }).from(schema.systemSettings).leftJoin(schema.user, eq(schema.user.id, schema.systemSettings.updatedBy))).map((r) => [r.k, { at: r.at, by: r.by }])) }))
    .put('/settings', async ({ body, user }) => {
      const before = await getSettings(); const { bad, changed } = await setSettings(body as any, user!.id); if (bad) return fail(400, msg('server.invalid_value_named', bad));
      const keys = Object.keys(changed), now = await getSettings(); if (keys.length) await logAdmin(user!.id, 'settings', null, changed);
      if (keys.some((k) => k === 'monthlyHours')) void raiseAllowances().catch((e) => console.warn('[usage]', (e as Error).message));  // more hours apply now, fewer from next month
      if (keys.some((k) => k.startsWith('lock') || /^max(Quality|Fps)$/.test(k) || k.startsWith('feat_'))) void restreamAll(before, now).catch((e) => console.warn('[settings]', (e as Error).message));
      return now;
    }, { body: t.Record(t.String({ maxLength: 40 }), t.Union([t.Number(), t.Boolean(), t.String({ maxLength: 500 }), t.Null()])) })
    // Goes to the admin's own address only.
    .put('/i18n/default', async ({ body, user }) => { const { oilang } = await import('./i18n'); const { data } = await oilang.locales.list();
      const l = (data ?? []).find((x: { code: string }) => x.code === body.code); if (!l) return fail(404, 'server.language_not_found');
      const r = await oilang.locales.update(l.code, l.native_name, l.english_name, true); if (r.error) return fail(500, 'server.couldnt_change_the_default_language'); await oilang.refreshCache();  // the old default's flag lives in the cache too
      await logAdmin(user!.id, 'i18n.default', null, { code: l.code }); return { ok: true }; }, { body: t.Object({ code: t.String({ maxLength: 10 }) }) })
    .get('/notify', async () => (await import('./notify')).channelsAdmin())
    .post('/notify', async ({ body, user }) => { const n = await import('./notify'); await logAdmin(user!.id, 'notify.channel', null, { kind: body.kind, name: body.name });
      try { await n.saveChannel(body as any, user!.id); } catch (e) { if (e instanceof n.NotifyError) return fail(e.status, e.message); throw e; } return n.channelsAdmin(); },
      { body: t.Object({ id: t.Optional(t.String({ maxLength: 40 })), kind: t.Union([t.Literal('discord'), t.Literal('slack'), t.Literal('webhook'), t.Literal('email')]), name: t.String({ maxLength: 60 }), target: t.Optional(t.String({ maxLength: 600 })), events: t.Array(t.String({ maxLength: 30 }), { maxItems: 10 }), enabled: t.Boolean() }) })
    .delete('/notify/:id', async ({ params, user }) => { const n = await import('./notify'); await logAdmin(user!.id, 'notify.drop', null, { id: params.id }); await n.dropChannel(params.id, user!.id); return n.channelsAdmin(); })
    .post('/notify/:id/test', async ({ params, user }) => { if (!(await allow(`notifytest:${user!.id}`, 20, 3600))) fail(429, 'server.too_many_attempts'); const n = await import('./notify');
      try { return await n.testChannel(params.id); } catch (e) { if (e instanceof n.NotifyError) return fail(e.status, e.message); throw e; } })
    // ---- TURN and the code for new machines: secrets of the whole installation, so Süper Admin only ----
    .get('/turn', async ({ user }) => { await onlySuper(user!.id); return turnAdmin(); })
    .put('/turn', async ({ body, user }) => { await onlySuper(user!.id); const fields = Object.keys(body); if (!fields.length) return turnAdmin();
      try { await setTurn(body, user!.id); } catch (e) { if (e instanceof TurnError) return fail(e.status, e.message); throw e; }
      await logAdmin(user!.id, 'turn.config', null, { fields }); void turnChanged().catch((e) => console.warn('[turn]', (e as Error).message)); return turnAdmin();
    }, { body: t.Object({ urls: t.Optional(t.Union([t.String({ maxLength: 2000 }), t.Null()])), streamerUrls: t.Optional(t.Union([t.String({ maxLength: 2000 }), t.Null()])), secret: t.Optional(t.Union([t.String({ maxLength: 200 }), t.Null()])) }) })
    // Don't wait any longer for a TURN machine that doesn't take the new secret.
    .post('/turn/use', async ({ user }) => { await onlySuper(user!.id); if (await useNext(user!.id)) { await logAdmin(user!.id, 'turn.config', null, { fields: ['secret'] }); void turnChanged().catch((e) => console.warn('[turn]', (e as Error).message)); } return turnAdmin(); })
    // Puts the address of a machine that reports here into use, or takes a server's addresses out.
    .post('/turn/servers', async ({ body, user }) => { await onlySuper(user!.id); if (!(await allow(`turnuse:${user!.id}`, 60, 3600))) fail(429, 'server.too_many_attempts');
      try { if ('use' in body) await useMachine(body.use, user!.id); else await dropServer(body.drop, user!.id); } catch (e) { if (e instanceof TurnError) return fail(e.status, e.message); throw e; }
      await logAdmin(user!.id, 'turn.config', null, { fields: ['urls'] }); void turnChanged().catch((e) => console.warn('[turn]', (e as Error).message)); return turnAdmin();
    }, { body: t.Union([t.Object({ use: t.String({ maxLength: 32 }) }), t.Object({ drop: t.String({ maxLength: 253 }) })]) })
    // Where rooms go out to the internet.
    .get('/exit', async ({ user }) => { await onlySuper(user!.id); return exitAdmin(); })
    .put('/exit', async ({ body, user }) => { await onlySuper(user!.id); if (!(await allow(`exit:${user!.id}`, 60, 3600))) fail(429, 'server.too_many_attempts');
      try { await setExit(body, user!.id); } catch (e) { if (e instanceof ExitError) return fail(e.status, e.message); throw e; } await logAdmin(user!.id, 'exit.config', null, { mode: body.mode }); return exitAdmin();
    }, { body: t.Object({ mode: t.Union([t.Literal('tor'), t.Literal('direct'), t.Literal('warp'), t.Literal('proxy'), t.Literal('turn')]), terms: t.Optional(t.Boolean()), kind: t.Optional(t.Union([t.Literal('socks5'), t.Literal('http')])), host: t.Optional(t.String({ maxLength: 253 })),
      port: t.Optional(t.Integer({ minimum: 1, maximum: 65535 })), user: t.Optional(t.String({ maxLength: 255 })), pass: t.Optional(t.Union([t.String({ maxLength: 255 }), t.Null()])) }) })
    .delete('/exit/next', async ({ user }) => { await onlySuper(user!.id); await dropNext(); return exitAdmin(); })
    // Short-lived credentials of the saved settings: the page asks each address for a relay with them.
    .post('/turn/test', async ({ user }) => { await onlySuper(user!.id); if (!(await allow(`turntest:${user!.id}`, 30, 3600))) fail(429, 'server.too_many_attempts'); return iceServers(user!.id); })
    .post('/workers/code', async ({ body, user, set }) => { await onlySuper(user!.id); if (!(await allow(`servercode:${user!.id}`, 20, 3600))) fail(429, 'server.too_many_attempts');
      set.headers['cache-control'] = 'no-store'; try { if (body.kind === 'turn') await expectTurn(user!.id); const code = await serverCode(body.kind); await logAdmin(user!.id, 'worker.code', null, { kind: body.kind }); return { code }; } catch (e) { if (e instanceof TurnError) return fail(e.status, e.message); throw e; }
    }, { body: t.Object({ kind: t.Union([t.Literal('node'), t.Literal('turn')]) }) })
    // ---- updates of the machines themselves: Süper Admin only ----
    .get('/updates', async ({ user, query }) => { await onlySuper(user!.id); return updatesAdmin(query.check === '1' && (await allow(`updatecheck:${user!.id}`, 30, 3600))); }, { query: t.Object({ check: t.Optional(t.String()) }) })
    .post('/updates', async ({ body, user }) => { await onlySuper(user!.id); if (!(await allow(`update:${user!.id}`, 20, 3600))) fail(429, 'server.too_many_attempts');
      await logAdmin(user!.id, 'machine.update', null, { ids: body.ids });
      try { await askUpdates(body.ids); } catch (e) { if (e instanceof UpdateError) return fail(e.status, e.message); throw e; } return updatesAdmin(); }, { body: t.Object({ ids: t.Array(t.String({ maxLength: 64 }), { minItems: 1, maxItems: 64 }) }) })
    .get('/mail', () => mailAdmin())
    .put('/mail', async ({ body, user }) => { const fields = Object.keys(body ?? {}); await logAdmin(user!.id, 'mail.config', null, { fields });
      try { await setMail(body as any, user!.id); } catch (e) { if (e instanceof MailError) return fail(e.status, e.message); throw e; } return mailAdmin(); })
    .post('/mail/test', async ({ user, request, body }) => { if (!(await allow(`testmail:${user!.id}`, 30, 3600))) fail(429, 'server.too_many_attempts');
      const o = body ?? {}, to = o.to?.trim() || user!.email; if (!/^[^\s@<>,;]{1,64}@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/.test(to)) fail(400, 'admin.settings.enter_a_valid_email_address');
      await logAdmin(user!.id, 'mail.test', null, { template: o.template ?? 'test' });
      try { return await testMail(to, o.locale ?? await localeOf(request), o); } catch (e) { if (e instanceof MailError) return fail(e.status, e.message); throw e; } },
      { body: t.Optional(t.Object({ to: t.Optional(t.String({ maxLength: 254 })), template: t.Optional(t.String({ maxLength: 40 })), locale: t.Optional(t.String({ maxLength: 10 })), cfg: t.Optional(t.Partial(t.Object({ host: MailStr, port: MailStr, secure: MailStr, user: MailStr, pass: MailStr, from: MailStr }))),
        draft: t.Optional(t.Object({ subject: t.String({ minLength: 1, maxLength: 2000 }), body: t.String({ minLength: 1, maxLength: 60000 }), format: t.Optional(t.Union([t.Literal('text'), t.Literal('html')])) })) })) })
    .get('/mail/sent', () => sentMail())
    .get('/mail/templates', () => templatesAdmin())
    .put('/mail/templates/:id', async ({ params, body, user }) => { await logAdmin(user!.id, 'mail.template', null, { id: params.id, reset: !body.subject });
      try { await setTemplate(params.id, body.subject ? { subject: body.subject, body: body.body ?? '', format: body.format } : null, user!.id); } catch (e) { if (e instanceof MailError) return fail(e.status, e.message); throw e; } return templatesAdmin(); },
      { body: t.Object({ subject: t.Optional(t.String({ maxLength: 2000 })), body: t.Optional(t.String({ maxLength: 60000 })), format: t.Optional(t.Union([t.Literal('text'), t.Literal('html')])) }) })
    .post('/mail/preview', async ({ body }) => { const r = render({ subject: body.subject, body: body.body, format: body.format }, body.locale, sample(body.id, body.vars), body.design ?? (await mailCfg()).design, body.id); return { ...r, html: forPage(r.html) }; },
      { body: t.Object({ id: t.Optional(t.String({ maxLength: 40 })), subject: t.String({ maxLength: 2000 }), body: t.String({ maxLength: 60000 }), format: t.Optional(t.Union([t.Literal('text'), t.Literal('html')])), design: t.Optional(t.Union(DESIGNS.map((d) => t.Literal(d)))), locale: t.String({ maxLength: 10 }), vars: t.Array(t.String({ maxLength: 20 }), { maxItems: 10 }) }) })
  );


async function validInvite(code: string) {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(code)) fail(404, 'server.invalid_invite');
  const [row] = await db.select({ invite: schema.roomInvites, room: schema.rooms, owner: schema.user.name }).from(schema.roomInvites)
    .innerJoin(schema.rooms, eq(schema.rooms.id, schema.roomInvites.roomId)).innerJoin(schema.user, eq(schema.user.id, schema.roomInvites.createdBy)).where(eq(schema.roomInvites.code, code));
  if (!row || row.invite.revoked || row.room.endedAt || (row.invite.expiresAt && +row.invite.expiresAt < Date.now()) || (row.invite.maxUses && row.invite.uses >= row.invite.maxUses)) return fail(404, 'server.the_invite_is_invalid_or');
  return row;
}
void inArray;

/** Public rooms for Keşfet and the Dashboard: one room query, one grouped member count, one viewer-relation query, one Redis MGET. */
/** Browser health for the admin page. Whose room it is always shows; for a private room it leaves out who started it (and, live, how many are watching). */
async function adminSessions(where?: any) {
  const rows = await db.select({ s: schema.browserSessions, v: schema.rooms.visibility, owner: schema.user.name, ownerId: schema.rooms.ownerId }).from(schema.browserSessions).innerJoin(schema.rooms, eq(schema.rooms.id, schema.browserSessions.roomId)).leftJoin(schema.user, eq(schema.user.id, schema.rooms.ownerId)).where(where).orderBy(desc(schema.browserSessions.startedAt)).limit(200);
  return rows.map(({ s, v, owner, ownerId }) => ({ ...s, owner, ownerId, private: v !== 'public', startedBy: v === 'public' ? s.startedBy : null }));
}
async function listPublicRooms(uid: string, rawQ: string, live: boolean, seats: boolean) {
  const q = fold(rawQ.trim().slice(0, 80));
  const conds = [eq(schema.rooms.visibility, 'public'), isNull(schema.rooms.endedAt)];
  // Newest 300 plus every room that is live right now, so an older live room is never cut off by the bound.
  const liveIds: string[] = [];
  for await (const keys of redis.scanStream({ match: 'ow:sess:*', count: 200 })) for (const k of keys as string[]) liveIds.push(k.slice(8));
  const sel = () => db.select({ room: schema.rooms, owner: schema.user.name, ownerImage: schema.user.image }).from(schema.rooms).innerJoin(schema.user, eq(schema.user.id, schema.rooms.ownerId));
  const [recent, lives] = await Promise.all([
    sel().where(and(...conds)).orderBy(desc(schema.rooms.updatedAt), desc(schema.rooms.id)).limit(q ? 5000 : 300),
    liveIds.length ? sel().where(and(...conds, inArray(schema.rooms.id, liveIds))).orderBy(desc(schema.rooms.updatedAt), desc(schema.rooms.id)) : Promise.resolve([]),
  ]);
  const seen = new Set(recent.map((r) => r.room.id)); const rows = [...recent, ...lives.filter((r) => !seen.has(r.room.id))].filter((r) => !q || fold(r.room.name).includes(q) || fold(r.owner).includes(q)).slice(0, q ? 300 : undefined);  // names are encrypted, so the search happens here
  if (!rows.length) return [];
  const ids = rows.map((r) => r.room.id);
  const [counts, mine, sess] = await Promise.all([
    db.select({ roomId: schema.roomMembers.roomId, n: count() }).from(schema.roomMembers).where(and(inArray(schema.roomMembers.roomId, ids), eq(schema.roomMembers.banned, false))).groupBy(schema.roomMembers.roomId),
    db.select({ roomId: schema.roomMembers.roomId, banned: schema.roomMembers.banned }).from(schema.roomMembers).where(and(eq(schema.roomMembers.userId, uid), inArray(schema.roomMembers.roomId, ids))),
    redis.mget(...ids.map((id) => `ow:sess:${id}`)),
  ]);
  const n = new Map(counts.map((c) => [c.roomId, Number(c.n)])); const rel = new Map(mine.map((m) => [m.roomId, m.banned]));
  return rows.map((r, i) => { const members = n.get(r.room.id) ?? 0;
    return { ...publicRoom(r.room), owner: r.owner, ownerImage: r.ownerImage, live: !!sess[i], members, isMember: rel.get(r.room.id) === false, availableSeats: Math.max(0, r.room.maxMembers - members) }; })
    .filter((r, i) => rel.get(ids[i]) !== true && (!live || r.live) && (!seats || r.availableSeats > 0))
    .sort((a, b) => Number(b.live) - Number(a.live) || +new Date(b.updatedAt) - +new Date(a.updatedAt) || (a.id < b.id ? 1 : -1));
}
