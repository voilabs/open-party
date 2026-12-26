// Uploaded avatar files (on this disk or in the store chosen in the panel, see storage.ts): delete the old file when it is replaced/removed or its account goes, plus a daily sweep for
// anything unreferenced (admin deletions, crashes). Only our own UUID filenames are touched, never OAuth image URLs.
import { eq } from 'drizzle-orm';
import { db, schema } from './db';
import { redis } from './redis';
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
