// Languages and the interface's words live in the database through OILang (Postgres is the source, Redis the fast copy), so admins
// can add a language or fix a word without a release. The web app ships the same words built in and lays these over them.
import { OILang } from '@voilabs/oilang';
import { PostgreSQL } from '@voilabs/oilang/adapters';
import { RedisStore } from '@voilabs/oilang/stores';
import { env } from './env';
import { sql } from './db';

export const oilang = new OILang({
  database: new PostgreSQL(env.databaseUrl, { schemaNames: { keys: 'i18n_keys', locales: 'i18n_locales' } }),
  store: new RedisStore(env.redisUrl, { prefix: 'oilang:' }), fallbackLocale: 'en-GB' });
/** The language anyone without a choice gets, and the one a text left empty in another language falls back to. */
export const DEFAULT = 'en-GB';
/** tr-TR, en-GB, de-DE… */
export const CODE = /^[a-z]{2,3}-[A-Z]{2}$/;

/** Starts OILang and brings the keys in line with the code (i18n-seed/en-GB.json, written by scripts/i18n.ts):
 *  - English, the default, is made if missing and gets every key the code has;
 *  - a key the code no longer has is deleted from every language;
 *  - an English word nobody changed in the panel follows the code; one an admin changed is kept.
 *  Other languages are the admins' own: they are never made or filled here (i18n-seed/tr-TR.json can be imported in the panel).
 *  What was applied last is kept in system_settings (i18n.seed) to tell the two apart. */
export async function initI18n() {
  await oilang.init();
  await sql`alter table i18n_keys alter column key type varchar(1000)`.catch(() => {});
  const words: Record<string, string> = await Bun.file(new URL(`./i18n-seed/${DEFAULT}.json`, import.meta.url)).json();
  const hash = new Bun.CryptoHasher('sha1').update(JSON.stringify(words)).digest('hex');
  const [prev] = await sql<{ value: { hash: string; words: Record<string, string> } }[]>`select value from system_settings where key = 'i18n.seed'`;
  const { data: locales } = await oilang.locales.list();
  const fresh = !(locales ?? []).some((l: { code: string }) => l.code === DEFAULT);
  if (prev?.value.hash === hash && !fresh) return;
  if (fresh) await oilang.locales.create({ locale: DEFAULT, nativeName: 'English', englishName: 'English', isDefault: !(locales ?? []).some((l: { is_default: boolean }) => l.is_default) });
  const keys = Object.keys(words);
  if (keys.length < 100) { console.error('[i18n] the seed looks empty, keys left alone'); return; }
  const gone = await sql`delete from i18n_keys where not (key = any(${keys}::text[])) returning key`;
  const old = (!fresh && prev?.value.words && typeof prev.value.words[keys[0]] !== 'object') ? prev.value.words : {};
  const cur = new Map((await sql<{ key: string; value: string }[]>`select key, value from i18n_keys where locale_id = ${DEFAULT}`).map((r) => [r.key, r.value]));
  const add = Object.entries(words).filter(([k]) => !cur.has(k)).map(([key, value]) => ({ key, value, locale_id: DEFAULT }));
  for (let i = 0; i < add.length; i += 500) await sql`insert into i18n_keys ${sql(add.slice(i, i + 500))} on conflict do nothing`;
  let updated = 0;
  for (const [k, v] of Object.entries(words)) { const c = cur.get(k);
    if (c !== undefined && c !== v && old[k] !== undefined && c === old[k]) { await sql`update i18n_keys set value = ${v} where key = ${k} and locale_id = ${DEFAULT}`; updated++; } }
  await sql`insert into system_settings (key, value, updated_by) values ('i18n.seed', ${JSON.stringify({ hash, words })}::jsonb, 'system') on conflict (key) do update set value = excluded.value, updated_at = now()`;
  await oilang.refreshCache();
  console.log(`[i18n] keys in line with the code: ${add.length} added, ${updated} updated, ${gone.length} removed`);
}

/** OILang's own Elysia routes (/oilang/locales, /oilang/translations/:locale…). Reading is public, it is the interface's text;
 *  changing anything takes the panel's "settings" permission. */
export async function i18nRoutes() {
  const { elysiaHandler } = await import('@voilabs/oilang/handlers');
  const { getUser } = await import('./auth'); const { mayCall } = await import('./perms');
  return elysiaHandler(oilang, { onAuthHandle: async ({ request, set }: { request: Request; set: { status?: number | string } }) => {
    if (!(await mayCall(await getUser(request.headers).catch(() => null), 'PUT', '/i18n'))) { set.status = 403; return { success: false, message: 'server.you_dont_have_permission_for' }; } } });
}
