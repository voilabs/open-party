import { eachLang } from './langs';
// Role management for the admin panel: the roles, who holds them, and which Polar products give them.
import { msg } from './langs';
import { and, eq, gt, inArray, isNull, ne, notInArray, or, sql } from 'drizzle-orm';
import { db, schema } from './db';
import { redis } from './redis';
import { getSettings } from './settings';
import { allRoles, BADGES, cleanOverrides, forgetPlan, forgetRoles, paying, planOf, rolesOfRow, type Role } from './plans';
import { planChanged, restreamAll } from './sessions';
import { raiseAllowances } from './usage';
import { isPerm } from './perms';

export class RoleError extends Error { constructor(public status: number, msg: string) { super(msg); } }
const COLOR = /^#[0-9a-f]{6}$/i, UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const R = schema.roles, UR = schema.userRoles, UP = schema.userPlans;
const live = () => or(isNull(UR.expiresAt), gt(UR.expiresAt, new Date()));  // a function: "now" must be the time of each query

/** Every replica forgets roles and plans, open rooms get their owners' new values, more browser time applies now. */
async function changed(before: Role[]) {
  forgetRoles(); await redis.publish('ow:settings', '1');
  const st = await getSettings();
  void restreamAll(st, st, undefined, undefined, undefined, before).catch((e) => console.warn('[roles] restream', (e as Error).message));
  void raiseAllowances().catch((e) => console.warn('[roles] allowance', (e as Error).message));
}

/** The roles with how many accounts hold each, by hand and by subscription. */
export async function listRoles() {
  const roles = await allRoles();
  const manual = await db.select({ id: UR.roleId, n: sql<number>`count(*)::int` }).from(UR).where(live()).groupBy(UR.roleId);
  const subs = await db.select({ product: UP.productId, n: sql<number>`count(*)::int` }).from(UP).where(sql`${UP.productId} is not null and ${UP.status} in ('active', 'trialing', 'past_due')`).groupBy(UP.productId);
  return roles.map((r) => ({ ...r, manual: manual.find((m) => m.id === r.id)?.n ?? 0, subscribers: subs.filter((s) => s.product && r.products.includes(s.product)).reduce((a, s) => a + s.n, 0) }));
}

type Patch = { name?: string; color?: string; sort?: number; products?: string[]; overrides?: Record<string, unknown>; perms?: string[]; badge?: string };
function check(p: Patch) {
  if (p.name !== undefined && !eachLang(p.name.trim(), (x) => /^\S[^\r\n]{0,39}$/.test(x.trim()))) throw new RoleError(400, 'server.a_role_name_must_be');
  if (p.color !== undefined && !COLOR.test(p.color)) throw new RoleError(400, 'server.colour_must_be_rrggbb');
  if (p.badge !== undefined && p.badge !== '') { const [k, c] = p.badge.split(':'); if (!(BADGES as readonly string[]).includes(k) || (c !== undefined && !COLOR.test(c))) throw new RoleError(400, 'server.invalid_badge'); }  // 'crown' or 'crown:#rrggbb'
  if (p.products !== undefined && (p.products.length > 20 || p.products.some((x) => !UUID.test(x)))) throw new RoleError(400, 'common.invalid_product_id');
  if (p.overrides !== undefined) { const { bad } = cleanOverrides(p.overrides); if (bad) throw new RoleError(400, msg('server.invalid_value_named', bad)); }
  if (p.perms !== undefined && (!Array.isArray(p.perms) || p.perms.some((x) => !isPerm(x)))) throw new RoleError(400, 'server.invalid_permission');
}
export async function createRole(p: Patch) {
  check({ ...p, name: p.name ?? '' }); const before = await allRoles();
  const base = before.find((r) => r.base); if (base && p.sort === undefined) p = { ...p, sort: Math.max(0, ...before.filter((r) => !r.base).map((r) => r.sort + 1)) };
  if (before.some((r) => r.name.toLocaleLowerCase('tr') === p.name!.trim().toLocaleLowerCase('tr'))) throw new RoleError(409, 'server.a_role_with_this_name');
  const [r] = await db.insert(R).values({ name: p.name!.trim(), color: p.color ?? '#4F97C8', sort: p.sort ?? before.length, products: p.products ?? [], overrides: cleanOverrides(p.overrides ?? {}).ok, perms: [...new Set(p.perms ?? [])], badge: p.badge ?? '' }).returning();
  await changed(before); return r;
}
/** A product gives one role: putting it on this role takes it off any other. Returns what changed, for the log. */
export async function updateRole(id: string, p: Patch) {
  check(p); const before = await allRoles(), cur = before.find((r) => r.id === id); if (!cur) throw new RoleError(404, 'common.role_not_found');
  // Kullanıcı: its values are the site's settings (edited there), it is never sold and never opens the panel.
  if (cur.base && p.overrides && Object.keys(p.overrides).length) throw new RoleError(400, 'server.the_kullanici_roles_values_are');
  if (cur.base && p.products?.length) throw new RoleError(400, 'server.the_kullanici_role_cant_be');
  if (cur.base && p.perms?.length) throw new RoleError(400, 'server.the_kullanici_role_cant_grant');
  if (cur.system && p.products?.length) throw new RoleError(400, 'server.admin_roles_cant_be_sold');
  if ((cur.system === 'admin' || cur.system === 'superadmin') && p.perms) delete p.perms;  // they open the whole panel, always
  const perms = p.perms ?? cur.perms, products = p.products ?? cur.products;
  if (perms.length && products.length) throw new RoleError(400, 'server.a_role_with_panel_permissions');
  if (p.name && before.some((r) => r.id !== id && r.name.toLocaleLowerCase('tr') === p.name!.trim().toLocaleLowerCase('tr'))) throw new RoleError(409, 'server.a_role_with_this_name');
  const set: Partial<typeof R.$inferInsert> = { updatedAt: new Date() };
  if (p.name !== undefined) set.name = p.name.trim(); if (p.color !== undefined) set.color = p.color; if (p.sort !== undefined) set.sort = p.sort;
  if (p.products !== undefined) set.products = [...new Set(p.products)]; if (p.overrides !== undefined) set.overrides = cleanOverrides(p.overrides).ok; if (p.perms !== undefined) set.perms = [...new Set(p.perms)]; if (p.badge !== undefined) set.badge = p.badge;
  await db.transaction(async (tx) => {
    // A product may give several roles at once (a plan plus an extra like a badge), so linking it here leaves other roles alone.
    await tx.update(R).set(set).where(eq(R.id, id));
  });
  await changed(before);
  const diff: Record<string, unknown> = {}; for (const k of Object.keys(p) as (keyof Patch)[]) if (JSON.stringify(p[k]) !== JSON.stringify(cur[k])) diff[k] = k === 'overrides' ? Object.keys(p.overrides!).filter((x) => JSON.stringify(p.overrides![x]) !== JSON.stringify(cur.overrides[x])).concat(Object.keys(cur.overrides).filter((x) => !(x in p.overrides!))) : p[k];
  return diff;
}
/** Holders lose what the role gave them at once. A role that still has paying subscribers is refused: they would keep paying for nothing. */
export async function deleteRole(id: string) {
  const before = await allRoles(), cur = before.find((r) => r.id === id); if (!cur) throw new RoleError(404, 'common.role_not_found');
  if (cur.base) throw new RoleError(400, 'server.the_kullanici_role_cant_be_2');
  if (cur.system) throw new RoleError(400, msg('server.system_role_cant_delete', cur.name));
  if (cur.products.length) { const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(UP).where(and(inArray(UP.productId, cur.products), inArray(UP.status, ['active', 'trialing', 'past_due'])));
    if (n) throw new RoleError(409, msg('server.role_has_subscribers', n)); }
  const holders = (await db.select({ id: UR.userId }).from(UR).where(eq(UR.roleId, id))).map((r) => r.id);
  await db.delete(R).where(eq(R.id, id)); await changed(before);
  await db.update(schema.workers).set({ roles: sql`array_remove(${schema.workers.roles}, ${id})` });  // servers kept for it open to everyone again unless other roles remain
  for (const uid of holders) await planChanged(uid, [...(await planOf(uid)), id].sort()).catch(() => {});
  return cur;
}

/** An account's roles as the user page shows them: given by hand (with who and until when) and from its subscription. */
export async function rolesOfUser(uid: string) {
  const [roles, st, manual, [p]] = await Promise.all([allRoles(), getSettings(), db.select({ id: UR.roleId, at: UR.at, by: schema.user.name, expiresAt: UR.expiresAt }).from(UR).leftJoin(schema.user, eq(schema.user.id, UR.by)).where(eq(UR.userId, uid)),
    db.select().from(UP).where(eq(UP.userId, uid))]);
  const subscribed = rolesOfRow(p, st, roles);
  return { manual: manual.filter((m) => roles.some((r) => r.id === m.id)).map((m) => ({ ...m, expired: !!m.expiresAt && +m.expiresAt <= Date.now() })), subscription: subscribed, paying: paying(p, st), productId: p?.productId ?? null };
}
/** Replace the roles an admin gave this account. Subscription roles are not touched here. */
export async function setUserRoles(uid: string, want: { id: string; expiresAt?: string | null }[], by: string) {
  const roles = await allRoles(); if (want.some((w) => !roles.some((r) => r.id === w.id))) throw new RoleError(400, 'common.role_not_found');
  for (const w of want) if (w.expiresAt && (Number.isNaN(+new Date(w.expiresAt)) || +new Date(w.expiresAt) <= Date.now())) throw new RoleError(400, 'server.the_end_date_must_be');
  // Süper Admin has no end date: when the last one ran out, nobody could give the role again.
  const sup = roles.find((r) => r.system === 'superadmin');
  if (sup && want.some((w) => w.id === sup.id && w.expiresAt)) throw new RoleError(400, 'server.super_admin_has_no_end');
  const was = await planOf(uid), cur = await db.select().from(UR).where(eq(UR.userId, uid));
  await db.transaction(async (tx) => {
    if (sup && cur.some((c) => c.roleId === sup.id) && !want.some((w) => w.id === sup.id)) {
      await tx.select({ id: UR.userId }).from(UR).where(eq(UR.roleId, sup.id)).for('update');   // two of them taking each other's role at once: the second waits, then counts again
      if (!(await othersSuper(uid, sup.id, tx))) throw new RoleError(409, 'server.the_last_super_admin_cant');
    }
    const keep = want.map((w) => w.id); if (cur.some((c) => !keep.includes(c.roleId))) await tx.delete(UR).where(and(eq(UR.userId, uid), keep.length ? notInArray(UR.roleId, keep) : undefined));
    for (const w of want) { const exp = w.expiresAt ? new Date(w.expiresAt) : null, old = cur.find((c) => c.roleId === w.id);
      if (!old) await tx.insert(UR).values({ userId: uid, roleId: w.id, by, expiresAt: exp });
      else if (+(old.expiresAt ?? 0) !== +(exp ?? 0)) await tx.update(UR).set({ expiresAt: exp }).where(and(eq(UR.userId, uid), eq(UR.roleId, w.id))); }
  });
  await planChanged(uid, was); await syncAdmin(uid);
  return { added: want.filter((w) => !cur.some((c) => c.roleId === w.id)).map((w) => roles.find((r) => r.id === w.id)!.name), removed: cur.filter((c) => !want.some((w) => w.id === c.roleId)).map((c) => roles.find((r) => r.id === c.roleId)?.name ?? c.roleId) };
}

/** user.role follows the Admin and Süper Admin roles: holding either one (given by hand, not expired) makes the account a full admin. */
export async function syncAdmin(uid: string) {
  const ids = (await allRoles()).filter((r) => r.system === 'admin' || r.system === 'superadmin').map((r) => r.id); if (!ids.length) return;
  const [has] = await db.select({ id: UR.roleId }).from(UR).where(and(eq(UR.userId, uid), inArray(UR.roleId, ids), live())).limit(1);
  const [u] = await db.select({ role: schema.user.role }).from(schema.user).where(eq(schema.user.id, uid)); if (!u) return;
  if (has && u.role !== 'admin') await db.update(schema.user).set({ role: 'admin' }).where(eq(schema.user.id, uid));
  else if (!has && u.role === 'admin') await db.update(schema.user).set({ role: 'user' }).where(eq(schema.user.id, uid));
}
/** How many other accounts hold Süper Admin and can really use it: not banned, and for good. */
async function othersSuper(uid: string, role: string, on: Pick<typeof db, 'select'> = db) {
  const U = schema.user; const [{ n }] = await on.select({ n: sql<number>`count(*)::int` }).from(UR).innerJoin(U, eq(U.id, UR.userId))
    .where(and(eq(UR.roleId, role), ne(UR.userId, uid), isNull(UR.expiresAt), or(isNull(U.banned), eq(U.banned, false)))); return n;
}
/** Banning, signing out or deleting an account: a Süper Admin can only be touched by another one. Throws when it may not happen. */
export async function guardSuper(uid: string, by: string) {
  if (uid !== by && (await isSuper(uid)) && !(await isSuper(by))) throw new RoleError(403, 'server.only_super_admins_can_act');
}
/** The account is the only Süper Admin left, so it can't go away. */
export async function lastSuper(uid: string) {
  const sup = (await allRoles()).find((r) => r.system === 'superadmin'); return !!sup && (await isSuper(uid)) && !(await othersSuper(uid, sup.id));
}
/** The account holds the Süper Admin role. */
export async function isSuper(uid: string) {
  const sup = (await allRoles()).find((r) => r.system === 'superadmin'); if (!sup) return false;
  return !!(await db.select({ id: UR.roleId }).from(UR).where(and(eq(UR.userId, uid), eq(UR.roleId, sup.id), live())).limit(1)).length;
}
/** Roles among `ids` that only a Süper Admin may give or take: Admin and Süper Admin. */
export async function superOnly(ids: string[]) { return (await allRoles()).filter((r) => ids.includes(r.id) && (r.system === 'admin' || r.system === 'superadmin')); }
/** Roles among `ids` that open any part of the admin panel. Giving or taking those is for full admins only. */
export async function staffRoles(ids: string[]) { return (await allRoles()).filter((r) => ids.includes(r.id) && r.perms.length); }
/** The role ids a setUserRoles call would add, remove or re-time, so the caller can check them before anything changes. */
export async function touchedRoles(uid: string, want: { id: string; expiresAt?: string | null }[]) {
  const cur = await db.select().from(UR).where(eq(UR.userId, uid)); const t = new Set<string>();
  for (const c of cur) { const w = want.find((x) => x.id === c.roleId); if (!w || +(c.expiresAt ?? 0) !== +(w.expiresAt ? new Date(w.expiresAt) : 0)) t.add(c.roleId); }
  for (const w of want) if (!cur.some((c) => c.roleId === w.id)) t.add(w.id);
  return [...t];
}

/** Who holds a role: given by hand (live or expired) and through a subscription to one of its products. */
export async function roleMembers(id: string) {
  const role = (await allRoles()).find((r) => r.id === id); if (!role) throw new RoleError(404, 'common.role_not_found');
  const U = schema.user;
  const manual = await db.select({ id: U.id, name: U.name, email: U.email, image: U.image, username: U.username, at: UR.at, expiresAt: UR.expiresAt }).from(UR).innerJoin(U, eq(U.id, UR.userId)).where(eq(UR.roleId, id)).orderBy(UR.at).limit(500);
  const subs = role.products.length ? await db.select({ id: U.id, name: U.name, email: U.email, image: U.image, username: U.username, status: UP.status }).from(UP).innerJoin(U, eq(U.id, UP.userId))
    .where(and(inArray(UP.productId, role.products), inArray(UP.status, ['active', 'trialing', 'past_due']))).limit(500) : [];
  return { manual: manual.map((m) => ({ ...m, expired: !!m.expiresAt && +m.expiresAt <= Date.now() })), subscribers: subs };
}
/** Order the roles as the list shows them: the first id gets sort 0. Ids not given keep their place after these. */
export async function orderRoles(ids: string[]) {
  const before = await allRoles(); if (ids.some((x) => !before.some((r) => r.id === x))) throw new RoleError(400, 'common.role_not_found');
  // Kullanıcı stays last, under every other role.
  const base = before.filter((r) => r.base).map((r) => r.id); ids = ids.filter((x) => !base.includes(x));
  const rest = [...before.filter((r) => !ids.includes(r.id) && !r.base).map((r) => r.id), ...base];
  await db.transaction(async (tx) => { for (const [i, id] of [...ids, ...rest].entries()) await tx.update(R).set({ sort: i }).where(eq(R.id, id)); });
  await changed(before);
}

/** An address listed in ADMIN_EMAILS signs up: it holds the Süper Admin role from the start. */
export async function giveSuper(uid: string) {
  const sup = (await allRoles()).find((r) => r.system === 'superadmin'); if (!sup) return;
  await db.insert(UR).values({ userId: uid, roleId: sup.id }).onConflictDoNothing(); forgetPlan(uid); await syncAdmin(uid);
}
/** The Kullanıcı role for a new account. Quietly does nothing if the role is missing. */
export async function giveBase(uid: string) {
  const base = (await allRoles()).find((r) => r.base); if (!base) return;
  await db.insert(UR).values({ userId: uid, roleId: base.id }).onConflictDoNothing(); forgetPlan(uid);
}
