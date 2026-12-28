import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import { MARK, open, seal } from './seal';
const sql = postgres(process.env.DATABASE_URL!, { max: 1 });
await migrate(drizzle(sql), { migrationsFolder: new URL('../drizzle', import.meta.url).pathname });

// Text written before encryption existed. Each table is converted in one transaction and every value is read back before it is replaced;
// the table is then rewritten, because Postgres keeps the old plain rows on disk until it is.
for (const [table, col] of [['room_messages', 'body'], ['rooms', 'name']] as const) {
  const n = await sql.begin(async (tx) => {
    const rows = await tx`select id, ${tx(col)} as v from ${tx(table)} where ${tx(col)} not like ${MARK + '%'} for update`;
    for (const r of rows) { const s = seal(r.v); if (open(s) !== r.v) throw new Error(`could not encrypt ${table} ${r.id}`); await tx`update ${tx(table)} set ${tx(col)} = ${s} where id = ${r.id}`; }
    return rows.length;
  });
  if (n) { await sql`vacuum full ${sql(table)}`; console.log(`[migrate] encrypted ${n} row(s) in ${table}`); }
}
// Plans became roles (0010_roles). Once: the free plan's values become everyone's values, the premium plan's become a
// "Premium" role with the Polar product that sold it, and accounts an admin made premium hold that role.
await sql.begin(async (tx) => {
  if ((await tx`select 1 from system_settings where key = 'roles.migrated'`).length) return;
  const rows = await tx`select key, value from system_settings`; const m = new Map(rows.map((r) => [r.key as string, r.value]));
  const num = (k: string, d: number) => (typeof m.get(k) === 'number' ? (m.get(k) as number) : d), str = (k: string, d: string) => (typeof m.get(k) === 'string' ? (m.get(k) as string) : d);
  const browsers = num('maxSessionsPerUser', Number(process.env.MAX_SESSIONS_PER_USER) || 2), q = num('maxQuality', 1080), f = num('maxFps', 60);
  const base: Record<string, unknown> = { maxQuality: Math.min(num('freeMaxQuality', 720), q), maxFps: Math.min(num('freeMaxFps', 30), f), maxSessionsPerUser: Math.min(num('freeMaxBrowsers', 1), browsers), monthlyHours: num('freeMonthlyHours', 20) };
  const premium: Record<string, unknown> = { maxQuality: Math.min(num('premiumMaxQuality', 1080), q), maxFps: Math.min(num('premiumMaxFps', 60), f), roomMaxMembers: num('premiumMaxMembers', 25), maxSessionsPerUser: Math.min(num('premiumMaxBrowsers', 3), browsers), monthlyHours: num('premiumMonthlyHours', 200) };
  for (const x of str('premiumFeatures', '').split(',').filter(Boolean)) if (m.get(`feat_${x}`) !== false) { base[`feat_${x}`] = false; premium[`feat_${x}`] = true; }
  for (const [k, v] of Object.entries(base)) await tx`insert into system_settings (key, value) values (${k}, ${JSON.stringify(v)}::jsonb) on conflict (key) do update set value = excluded.value, updated_at = now()`;
  const product = str('polar.productId', process.env.POLAR_PRODUCT_ID || '');
  const [role] = await tx`insert into roles (name, color, sort, products, overrides) values ('Premium', '#E0A100', 0, ${product ? [product] : []}, ${JSON.stringify(premium)}::jsonb) returning id`;
  await tx`insert into user_roles (user_id, role_id) select user_id, ${role.id} from user_plans where manual_plan = 'premium' on conflict do nothing`;
  if (product) await tx`update user_plans set product_id = ${product} where subscription_id is not null and product_id is null`;
  await tx`delete from system_settings where key in ('freeMaxQuality', 'freeMaxFps', 'premiumMaxQuality', 'premiumMaxFps', 'premiumMaxMembers', 'premiumFeatures', 'freeMonthlyHours', 'premiumMonthlyHours', 'freeMaxBrowsers', 'premiumMaxBrowsers', 'polar.productId')`;
  await tx`insert into system_settings (key, value) values ('roles.migrated', 'true'::jsonb)`;
  console.log('[migrate] plans moved to roles: Premium role made');
});
// Moderatör is an ordinary role, and role management is for full admins only: those two permissions are gone.
await sql`update roles set system = '' where system = 'moderator'`;
await sql`update roles set perms = array_remove(array_remove(perms, 'roles.manage'), 'users.roles') where perms && array['roles.manage', 'users.roles']`;
// A role that opens the admin panel is never sold.
await sql`update roles set products = '{}' where (cardinality(perms) > 0 or system in ('admin', 'superadmin')) and cardinality(products) > 0`;
// Built-in staff roles (0018). Once each: Süper Admin and Admin on top of the list. Every account that was a full
// admin before roles carried this becomes a Süper Admin, so nobody is locked out of giving and taking Admin.
await sql.begin(async (tx) => {
  const all = ['overview', 'users.view', 'users.manage', 'rooms', 'reports', 'sessions', 'servers', 'billing.view', 'billing.manage', 'settings', 'log'];
  const want: [string, string, string, string, string[], number][] = [['superadmin', '<en-GB>Super Admin</en-GB><tr-TR>Süper Admin</tr-TR>', '#E5484D', 'crown', all, 0], ['admin', 'Admin', '#4F97C8', 'shield', all, 1]];
  let made = false;
  for (const [sys, name, color, badge, perms, sort] of want) {
    if ((await tx`select 1 from roles where system = ${sys}`).length) continue;
    const taken = (await tx`select 1 from roles where lower(name) = lower(${name})`).length;
    await tx`insert into roles (name, color, sort, perms, badge, system) values (${taken ? `${name} (sistem)` : name}, ${color}, ${sort}, ${perms}, ${badge}, ${sys})`; made = true;
  }
  if (!made) return;
  await tx`update roles set sort = sort + 2 where system = '' and base = false`;
  const [sup] = await tx`select id from roles where system = 'superadmin'`;
  const n = await tx`insert into user_roles (user_id, role_id) select id, ${sup.id} from "user" where role = 'admin' on conflict do nothing returning user_id`;
  console.log(`[migrate] system roles made; ${n.length} admin(s) became Süper Admin`);
});
// Süper Admin has no end date (it could be given one before): running ones become permanent, and when every one of them had already
// run out, the one that lasted longest comes back, so the site is never left without a Süper Admin.
await sql.begin(async (tx) => {
  const [sup] = await tx`select id from roles where system = 'superadmin'`; if (!sup) return;
  const kept = await tx`update user_roles set expires_at = null where role_id = ${sup.id} and expires_at > now() returning user_id`;
  if (kept.length) console.log(`[migrate] ${kept.length} Süper Admin(s) no longer have an end date`);
  if ((await tx`select 1 from user_roles where role_id = ${sup.id} and expires_at is null limit 1`).length) return;
  const [back] = await tx`update user_roles set expires_at = null where role_id = ${sup.id} and user_id = (select user_id from user_roles where role_id = ${sup.id} order by expires_at desc limit 1) returning user_id`;
  if (back) { await tx`update "user" set role = 'admin' where id = ${back.user_id}`; console.log('[migrate] the last Süper Admin had run out and is back'); }
});
// English is the default language: the built-in role names that were written in Turkish only get their English too.
for (const [tr, en] of [['Kullanıcı', 'User'], ['Moderatör', 'Moderator'], ['Süper Admin', 'Super Admin']]) await sql`update roles set name = ${`<en-GB>${en}</en-GB><tr-TR>${tr}</tr-TR>`} where name = ${tr}`;
await sql.end();
console.log('[migrate] done');
