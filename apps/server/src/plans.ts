// Roles. Every account gets the panel's settings; each role it holds changes only the settings that role lists, and with
// several roles the most generous value of each wins (settings.generous). A role comes from an admin (user_roles, optionally
// until a date) or from a paid Polar subscription to one of the role's products. A room's limits come from its owner's roles,
// never a viewer's. Order of strength: fixed stream values > the owner's values > the room's own choice.
import { and, eq, gt, isNull, or } from 'drizzle-orm';
import { db, schema } from './db';
import { forgetPerms } from './perms';
import { exitMode } from './exit';
import { FEATURES, generous, getSettings, GLOBAL_KEYS, onForget, UNLIMITED, valid, type Feature, type Settings } from './settings';

export type Role = { id: string; name: string; color: string; sort: number; products: string[]; overrides: Record<string, unknown>; perms: string[]; base: boolean; badge: string; system: '' | 'superadmin' | 'admin' };
/** Badges a role can show in chat. The web app draws each key with its own icon (lib/badges.ts). */
export const BADGES = ['crown', 'star', 'shield', 'diamond', 'fire', 'heart', 'flash', 'rocket', 'wand', 'sparkles', 'award', 'medal', 'trophy', 'leaf', 'music', 'game', 'film', 'coffee', 'ghost', 'moon', 'sun', 'puzzle', 'cap', 'brush', 'code', 'bug', 'wrench', 'verified', 'police', 'flag', 'gem', 'target', 'mic', 'camera', 'balloons', 'thumb', 'headphones', 'ticket', 'clover', 'snow', 'cupcake', 'pizza', 'popcorn', 'cat', 'dog', 'paw', 'butterfly', 'planet', 'skull', 'alien', 'robot', 'bulb', 'flower', 'cherries', 'gift', 'smiley', 'sword', 'anchor', 'feather'] as const;
/** The roles an account holds, as sorted ids. Compared as a string to tell whether anything changed. */
export type Plan = string[];
export type Limits = {
  plan: 'free' | 'premium'; roles: { id: string; name: string; color: string; badge?: string }[]; s: Settings;
  /** Every role the account holds, the base role included: which servers it may use. */
  roleIds: string[];
  maxQuality: number; maxFps: number; maxMembers: number; blocked: Feature[]; monthlySeconds: number; maxBrowsers: number; maxRooms: number;
  /** Settings this account has without a limit. */
  unlimited: string[];
};

// ---------- the roles themselves ----------
let rolesCache: { at: number; v: Role[] } | null = null;
onForget(() => { rolesCache = null; cache.clear(); forgetPerms(); });  // a role edited on any replica: every replica re-reads (ow:settings)
export async function allRoles(): Promise<Role[]> {
  if (rolesCache && Date.now() - rolesCache.at < 10_000) return rolesCache.v;
  const rows = await db.select().from(schema.roles).orderBy(schema.roles.sort, schema.roles.createdAt);
  // A role that opens the admin panel is never sold: its products count as none wherever roles are read.
  const v = rows.map((r) => ({ id: r.id, name: r.name, color: r.color, sort: r.sort, products: (r.perms?.length || r.system === 'admin' || r.system === 'superadmin') ? [] : r.products, overrides: (r.overrides ?? {}) as Record<string, unknown>, perms: r.perms ?? [], base: r.base, badge: r.badge, system: (r.system === 'superadmin' || r.system === 'admin' ? r.system : '') as Role['system'] }));
  rolesCache = { at: Date.now(), v }; return v;
}
export const forgetRoles = () => { rolesCache = null; cache.clear(); forgetPerms(); };
/** Only settings that exist, may differ per account, and hold a valid value. Returns the bad key, if any. */
export function cleanOverrides(o: Record<string, unknown>): { ok: Record<string, unknown>; bad?: string } {
  const ok: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o ?? {})) { if (GLOBAL_KEYS.has(k) || !valid(k, typeof v === 'string' ? v.trim() : v)) return { ok, bad: k }; ok[k] = typeof v === 'string' ? v.trim() : v; }
  return { ok };
}

// ---------- which roles an account holds ----------
/** Subscription states that keep the subscription's roles. A failed payment (past_due) keeps them only for the grace period
 *  set in the panel, counted from the first failure; they end at 'revoked'. */
const PAID = new Set(['active', 'trialing']);
type Row = typeof schema.userPlans.$inferSelect;
export const inGrace = (r: Pick<Row, 'status' | 'pastDueSince'>, st: Settings, now = Date.now()) =>
  r.status === 'past_due' && !!r.pastDueSince && +r.pastDueSince + st.pastDueGraceDays * 86_400_000 > now;
export const paying = (r: Row | undefined | null, st: Settings) => !!r?.subscriptionId && (PAID.has(r.status ?? '') || inGrace(r, st));
/** The roles a subscription row gives, under the current roles. */
export const rolesOfRow = (r: Row | undefined | null, st: Settings, roles: Role[]) => (r?.productId && paying(r, st) ? roles.filter((x) => x.products.includes(r.productId!)).map((x) => x.id) : []);

// Short per-process cache: rooms ask on every start, restream and feature use. Changes call forgetPlan on every replica.
const cache = new Map<string, { at: number; v: Plan }>();
export const forgetPlan = (uid?: string) => { if (uid) cache.delete(uid); else cache.clear(); };
export async function planOf(uid: string): Promise<Plan> {
  const c = cache.get(uid); if (c && Date.now() - c.at < 15_000) return c.v;
  const [[r], manual, st, roles] = await Promise.all([db.select().from(schema.userPlans).where(eq(schema.userPlans.userId, uid)),
    db.select({ id: schema.userRoles.roleId }).from(schema.userRoles).where(and(eq(schema.userRoles.userId, uid), or(isNull(schema.userRoles.expiresAt), gt(schema.userRoles.expiresAt, new Date())))),
    getSettings(), allRoles()]);
  const v = [...new Set([...manual.map((m) => m.id), ...rolesOfRow(r, st, roles)])].filter((id) => roles.some((x) => x.id === id)).sort();
  cache.set(uid, { at: Date.now(), v }); return v;
}

// ---------- what the roles give ----------
/** An account that holds no role at all (its Kullanıcı role was taken away) can open, join and run nothing. */
export const locked = (st: Settings): Settings => ({ ...st, roomCreationEnabled: false, browsersEnabled: false, publicRoomsEnabled: false, avatarUploads: false, regionChoice: false, chatUploads: false, monthlyHours: 0 });
export const baseRole = (roles: Role[]) => roles.find((r) => r.base);
/** Whether this account holds any role. Full admins always may act. */
export async function hasRole(uid: string) { return (await planOf(uid)).length > 0; }
/** The chat badges of an account's roles, in role order: [icon key, role name]. */
/** The roles an account holds besides Kullanıcı, as [badge, name], for its profile card. */
export async function rolesShown(uid: string): Promise<[string, string][]> {
  const [plan, roles] = await Promise.all([planOf(uid), allRoles()]);
  return roles.filter((r) => !r.base && plan.includes(r.id)).map((r) => [r.badge, r.name]);
}
export async function badgesOf(uid: string): Promise<[string, string][]> {
  const [plan, roles] = await Promise.all([planOf(uid), allRoles()]);
  return roles.filter((r) => r.badge && plan.includes(r.id)).map((r) => [r.badge, r.name]);
}
/** The settings as one account gets them: the panel's values, with each setting a role lists replaced by the most generous
 *  value among the account's roles that list it. A role can lower a value too: only roles that list a setting take part. */
export function settingsWith(plan: Plan, st: Settings, roles: Role[]): Settings {
  const mine = roles.filter((r) => plan.includes(r.id)); if (!mine.length) return locked(st);
  const out: any = { ...st };
  for (const k of new Set(mine.flatMap((r) => Object.keys(r.overrides)))) {
    if (GLOBAL_KEYS.has(k) || !(k in st)) continue;
    let v: unknown; for (const r of mine) if (k in r.overrides && valid(k, r.overrides[k])) v = generous(k, v, r.overrides[k]);
    if (v !== undefined) out[k] = v;
  }
  return out;
}
// Unlimited as numbers the rest of the code can compare with. Browser time fits the integer column (about 63 years).
const BIG = 1_000_000, BIG_SECONDS = 2_000_000_000;
export const big = (v: number) => (v === UNLIMITED ? BIG : v);
const INF_KEYS = ['maxRoomsPerUser', 'maxSessionsPerUser', 'roomMaxMembers', 'monthlyHours', 'idleMin', 'maxMin'];
/** The limits for a set of roles under the given settings and roles (both may be a snapshot from before a change). */
export function limitsFor(plan: Plan, st: Settings, roles: Role[]): Limits {
  const s = settingsWith(plan, st, roles), mine = roles.filter((r) => plan.includes(r.id));
  const unlimited = INF_KEYS.filter((k) => (s as any)[k] === UNLIMITED);
  // Where a number is used directly (minutes, seconds) the unlimited marker becomes a value too large to reach.
  const eff = { ...s, maxRoomsPerUser: big(s.maxRoomsPerUser), maxSessionsPerUser: big(s.maxSessionsPerUser), roomMaxMembers: big(s.roomMaxMembers), idleMin: big(s.idleMin), maxMin: big(s.maxMin) } as Settings;
  return { plan: mine.some((r) => !r.base) ? 'premium' : 'free', roles: mine.filter((r) => !r.base).map((r) => ({ id: r.id, name: r.name, color: r.color, badge: r.badge || undefined })), roleIds: mine.map((r) => r.id), s: eff,
    maxQuality: s.maxQuality, maxFps: s.maxFps, maxMembers: eff.roomMaxMembers, blocked: FEATURES.filter((f) => !s[`feat_${f}`]),
    monthlySeconds: s.monthlyHours === UNLIMITED ? BIG_SECONDS : s.monthlyHours * 3600, maxBrowsers: eff.maxSessionsPerUser, maxRooms: eff.maxRoomsPerUser, unlimited };
}
export async function ownerLimits(ownerId: string, st?: Settings) {
  const [p, s, roles, exit] = await Promise.all([planOf(ownerId), st ?? getSettings(), allRoles(), exitMode()]), lim = limitsFor(p, s, roles);
  return exit === 'tor' ? lim : { ...lim, blocked: [...lim.blocked, 'route' as const] };   // a new connection means a new address only with Tor
}
/** The account's own settings, for switches that depend on who asks (opening rooms, uploading a photo, the notice). */
export const settingsOf = async (uid: string | null | undefined) => (uid ? (await ownerLimits(uid)).s : getSettings());
/** The room owner's roles include the feature (and the panel has it on for them). */
export async function roomHas(ownerId: string, f: Feature) { return (await ownerLimits(ownerId)).s[`feat_${f}`]; }
/** Quality is one of the presets, at or below the ceiling (a 900 ceiling gives 720, never 900). */
export const snapQ = (q: number, max: number) => [1080, 720, 480].find((p) => p <= Math.min(q, max)) ?? 480;
