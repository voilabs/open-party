import { badgesOf } from './plans';
import { eq, inArray } from 'drizzle-orm';
import { db, schema } from './db';

export type Reply = { id: string; name: string | null; body: string; media: string | null; deleted: boolean };
/** Attach a short preview of the replied-to message (one query for the whole batch). */
export async function withReplies<T extends { replyToId?: string | null; userId?: string | null }>(rows: T[]): Promise<(T & { reply: Reply | null; badges: [string, string][] })[]> {
  const ids = [...new Set(rows.map((r) => r.replyToId).filter(Boolean))] as string[];
  const parents = ids.length ? await db.select({ id: schema.roomMessages.id, body: schema.roomMessages.body, media: schema.roomMessages.media, deletedAt: schema.roomMessages.deletedAt, name: schema.user.name }).from(schema.roomMessages)
    .leftJoin(schema.user, eq(schema.user.id, schema.roomMessages.userId)).where(inArray(schema.roomMessages.id, ids)) : [];
  const by = new Map(parents.map((p) => [p.id, { id: p.id, name: p.name, body: p.body.slice(0, 120), media: p.media?.type ?? null, deleted: !!p.deletedAt }]));
  // Each writer's role badges, looked up once per person (planOf is cached).
  const uids = [...new Set(rows.map((r) => r.userId).filter(Boolean))] as string[];
  const badges = new Map(await Promise.all(uids.map(async (u) => [u, await badgesOf(u).catch(() => [])] as const)));
  return rows.map((r) => ({ ...r, reply: (r.replyToId && by.get(r.replyToId)) || null, badges: (r.userId && badges.get(r.userId)) || [] }));
}

/** Messages are encrypted, so SQL cannot search them: read the room newest first, in batches, until enough match. */
export async function searchRoom<T extends { id: string }>(page: (last: string | null, n: number) => Promise<T[]>, hit: (m: T) => boolean, want: number): Promise<T[]> {
  const out: T[] = [];
  for (let last: string | null = null; ;) { const rows = await page(last, 500); for (const m of rows) if (hit(m) && out.push(m) === want) return out; if (rows.length < 500) return out; last = rows[rows.length - 1].id; }
}
