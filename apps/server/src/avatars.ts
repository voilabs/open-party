// Uploaded avatar files (on this disk or in the store chosen in the panel, see storage.ts): delete the old file when it is replaced/removed or its account goes, plus a daily sweep for
// anything unreferenced (admin deletions, crashes). Only our own UUID filenames are touched, never OAuth image URLs.
import { and, eq, isNull } from 'drizzle-orm';
import { db, schema } from './db';
import { redis } from './redis';
import { publish } from './sessions';
import { listAll, remove } from './storage';

export const AVATARS = '/data/uploads/avatars';
const NAME = /^\/api\/avatars\/([0-9a-f-]{36}\.(?:png|jpe?g|webp))$/;
export const localAvatar = (image?: string | null) => (image && NAME.exec(image)?.[1]) || null;

/** The drawn default avatars (apps/web/public/avatars/1–5.svg): a new account gets one at random, and removing
 *  a photo goes back to one. They are static files, never deleted. */
export const DEFAULT_AVATARS = 5;
export const defaultAvatar = (n = 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % DEFAULT_AVATARS)) => `/avatars/${n}.svg`;

export async function dropAvatar(image?: string | null) {
  const f = localAvatar(image); if (!f) return;
  const [still] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.image, `/api/avatars/${f}`)).limit(1);
  if (still) return;
  await remove('avatars', f);
}

// Rooms keep copies of a person's picture for people who come later: the pinned message and the ready check.
const COPIES = `local v = redis.call('get', KEYS[1]) if v then local p = cjson.decode(v) if p.userId == ARGV[1] then p.image = ARGV[2] redis.call('set', KEYS[1], cjson.encode(p), 'KEEPTTL') end end
v = redis.call('get', KEYS[2]) if v then local st = cjson.decode(v) local hit = false for _, p in ipairs(st.participants) do if p.id == ARGV[1] then p.image = ARGV[2] hit = true end end if hit then redis.call('set', KEYS[2], cjson.encode(st), 'KEEPTTL') end end return 1`;
/** Everyone in a room with this person sees the new picture at once (hub.ts passes it on). A replaced file stays a minute longer:
 *  lists that are only read now and then (friends, home) still point at it, and the sweep takes it if this server restarts.
 *  A photo that was taken down on purpose (`gone`) is deleted at once. */
export async function avatarChanged(uid: string, image: string, old?: string | null, gone = false) {
  if (gone) await dropAvatar(old);
  else if (old !== image) setTimeout(() => void dropAvatar(old).catch((e) => console.warn('[avatars]', (e as Error).message)), 60_000);
  try {
    const M = schema.roomMembers, rooms = await db.select({ id: M.roomId }).from(M).innerJoin(schema.rooms, eq(schema.rooms.id, M.roomId)).where(and(eq(M.userId, uid), eq(M.banned, false), isNull(schema.rooms.endedAt)));
    await Promise.all(rooms.map(async ({ id }) => { await redis.eval(COPIES, 2, `ow:cpin:${id}`, `ow:ready:${id}`, uid, image); await publish(id, { t: 'face', id: uid, image }); }));
  } catch (e) { console.warn('[avatars] telling rooms', (e as Error).message); }   // the picture is saved; rooms get it on the next visit
}

export function startAvatarGc() {
  const run = async () => {
    if (!(await redis.set('ow:lock:avatargc', '1', 'EX', 3600, 'NX'))) return;
    const day = Date.now() - 86_400_000; let n = 0;
    for (const { name: f, at } of await listAll('avatars')) {
      if (!/^[0-9a-f-]{36}\.(png|jpe?g|webp)$/.test(f) || at > day) continue;
      const [ref] = await db.select({ id: schema.user.id }).from(schema.user).where(eq(schema.user.image, `/api/avatars/${f}`)).limit(1);
      if (!ref) { await remove('avatars', f); n++; }
    }
    if (n) console.log(`[avatars] removed ${n} unreferenced file(s)`);
  };
  setTimeout(run, 60_000); setInterval(run, 6 * 3600_000);
}
