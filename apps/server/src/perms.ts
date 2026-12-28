// Admin panel permissions carried by roles. A full admin (user.role === 'admin') can do everything; anyone else gets the
// union of the permissions of the roles an admin gave them by hand and that have not expired. Roles that come with a
// Polar purchase never open the panel: buying something must not make anyone staff.
import { and, eq, gt, isNull, or } from 'drizzle-orm';
import { db, schema } from './db';

export const PERMS = ['overview', 'users.view', 'users.manage', 'rooms', 'reports', 'sessions', 'servers', 'billing.view', 'billing.manage', 'settings', 'log'] as const;
export type Perm = (typeof PERMS)[number];
export const isPerm = (x: unknown): x is Perm => typeof x === 'string' && (PERMS as readonly string[]).includes(x);

const UR = schema.userRoles, R = schema.roles;
const cache = new Map<string, { at: number; v: Perm[] }>();
export const forgetPerms = () => cache.clear();
/** Permissions of a non-admin account, from hand-given live roles. 10 s cache; cleared whenever roles change. */
export async function permsOf(uid: string): Promise<Perm[]> {
  const c = cache.get(uid); if (c && Date.now() - c.at < 10_000) return c.v;
  const rows = await db.select({ perms: R.perms }).from(UR).innerJoin(R, eq(R.id, UR.roleId)).where(and(eq(UR.userId, uid), or(isNull(UR.expiresAt), gt(UR.expiresAt, new Date()))));
  const v = [...new Set(rows.flatMap((r) => r.perms).filter(isPerm))]; if (cache.size > 5000) cache.clear(); cache.set(uid, { at: Date.now(), v }); return v;
}
/** What the panel may show this account: everything for a full admin, else its permissions. */
export async function staffOf(user: { id: string; role?: string | null } | null | undefined) {
  if (!user) return { admin: false, perms: [] as Perm[] };
  return user.role === 'admin' ? { admin: true, perms: [...PERMS] } : { admin: false, perms: await permsOf(user.id) };
}

/** Which permission an admin API call needs: any one of the list; [] means any staff member; null means full admins only.
 *  `path` is the part after /api/admin. Anything not listed here stays with full admins. */
export function needs(method: string, path: string): Perm[] | null {
  const read = method === 'GET', p = path.replace(/\/+$/, '') || '/';
  const is = (re: RegExp) => re.test(p);
  if (is(/^\/(me|badges)$/)) return [];
  if (is(/^\/overview$/)) return ['overview'];
  // Giving roles and editing them is for full admins (the Admin and Süper Admin roles) only.
  if (is(/^\/users\/[^/]+\/roles$/)) return null;
  if (is(/^\/users\/[^/]+\/(ban|unban|sessions)$/)) return ['users.manage'];
  if (is(/^\/users(\/[^/]+)?$/)) return read ? ['users.view'] : null;
  if (is(/^\/roles\/[^/]+\/members(\/[^/]+)?$/)) return read ? ['users.view'] : null;
  if (is(/^\/roles$/) && read) return ['users.view', 'billing.view', 'settings'];
  if (is(/^\/roles(\/[^/]+)?$/)) return read ? ['settings'] : null;
  if (is(/^\/log$/)) return ['log'];
  if (is(/^\/(billing|finance)(\/.*)?$/)) return read ? ['billing.view', 'billing.manage'] : ['billing.manage'];
  if (is(/^\/rooms\/[^/]+(\/review)?$/)) return ['rooms', 'reports'];
  if (is(/^\/rooms$/)) return ['rooms'];
  if (is(/^\/reports(\/.*)?$/)) return ['reports'];
  if (is(/^\/sessions(\/.*)?$/)) return ['sessions'];
  if (is(/^\/workers\/code$/)) return null;   // and then Süper Admin only, like /turn
  if (is(/^\/workers(\/.*)?$/)) return ['servers'];
  if (is(/^\/settings$/)) return ['settings'];
  if (is(/^\/(mail|notify)(\/.*)?$/)) return ['settings'];
  if (is(/^\/i18n(\/.*)?$/)) return ['settings'];
  if (is(/^\/storage(\/test)?$/)) return ['settings'];
  return null;
}
/** May this account make this admin call? */
export async function mayCall(user: { id: string; role?: string | null } | null | undefined, method: string, path: string) {
  if (!user) return false; if (user.role === 'admin') return true;
  const need = needs(method, path); if (!need) return false; const mine = await permsOf(user.id);
  return need.length ? need.some((n) => mine.includes(n)) : mine.length > 0;
}
