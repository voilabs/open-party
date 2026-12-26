// Pictures in chat: uploads kept as files under our own UUID names, GIPHY results by their address, and a built-in sticker set.
import { sql as dsql } from 'drizzle-orm';
import { db } from './db';
import { env } from './env';
import { redis } from './redis';
import { exists, listAll, remove } from './storage';

export const CHAT_MEDIA = '/data/uploads/chat';
export type Media = { type: 'image' | 'gif' | 'sticker'; url: string; w: number; h: number };
const LOCAL = /^\/api\/chat-media\/([0-9a-f-]{36}\.(?:png|jpg|webp|gif))$/;
const GIPHY = /^https:\/\/(?:media\d?|i)\.giphy\.com\/[\w\-./]+$/;
const STICKER = /^https:\/\/fonts\.gstatic\.com\/s\/e\/notoemoji\/latest\/[0-9a-f_]{2,40}\/512\.webp$/;

/** What the bytes are, not what the name or the declared type says. */
export function sniff(b: Uint8Array) {
  if (b[0] === 0x89 && b[1] === 0x50) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpg';
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return 'gif';
  if (String.fromCharCode(...b.slice(8, 12)) === 'WEBP') return 'webp';
  return null;
}

/** A media field from a client, or null when it is not one we serve or allow. */
export async function cleanMedia(m: any): Promise<Media | null> {
  if (!m || typeof m !== 'object' || typeof m.url !== 'string') return null;
  const type = m.type === 'image' || m.type === 'gif' || m.type === 'sticker' ? m.type : null; if (!type) return null;
  const ok = type === 'image' ? LOCAL.test(m.url) && (await exists('chat', LOCAL.exec(m.url)![1])) : GIPHY.test(m.url) || (type === 'sticker' && STICKER.test(m.url));
  if (!ok) return null;
  const n = (v: unknown) => Math.min(4096, Math.max(1, Math.round(Number(v) || 1)));
  return { type, url: m.url, w: n(m.w), h: n(m.h) };
}

export function dropMedia(m?: Media | null) {
  const f = m && LOCAL.exec(m.url)?.[1]; if (!f) return;
  void remove('chat', f);
}

type Gif = { id: string; url: string; preview: string; w: number; h: number; title: string };
/** GIPHY search (or trending when q is empty), cached for a few minutes so typing does not spend the key's quota. */
export async function giphy(kind: 'gifs' | 'stickers', q: string): Promise<Gif[]> {
  if (!env.giphyKey) return [];
  const key = `ow:giphy:${kind}:${q.toLowerCase()}`; const hit = await redis.get(key); if (hit) return JSON.parse(hit);
  const u = new URL(`https://api.giphy.com/v1/${kind}/${q ? 'search' : 'trending'}`);
  u.search = new URLSearchParams({ api_key: env.giphyKey, limit: '30', rating: 'pg-13', ...(q ? { q, lang: 'tr' } : {}) }).toString();
  const r = await fetch(u, { signal: AbortSignal.timeout(5000) }); if (!r.ok) throw new Error(`giphy ${r.status}`);
  const j: any = await r.json();
  const out: Gif[] = (j.data ?? []).map((g: any) => { const f = g.images?.fixed_height ?? {}, p = g.images?.fixed_width_small ?? f;
    return { id: g.id, url: (f.webp || f.url || '').split('?')[0], preview: (p.webp || p.url || '').split('?')[0], w: Number(f.width) || 200, h: Number(f.height) || 200, title: g.title || '' }; })
    .filter((g: Gif) => GIPHY.test(g.url) && GIPHY.test(g.preview));
  await redis.set(key, JSON.stringify(out), 'EX', 600); return out;
}

/** Files nothing points at any more (a message deleted while its room was gone, an upload never sent) are swept after a day. */
export function startChatMediaGc() {
  const run = async () => {
    if (!(await redis.set('ow:lock:chatmediagc', '1', 'EX', 3600, 'NX'))) return;
    const day = Date.now() - 86_400_000; let n = 0;
    for (const { name: f, at } of await listAll('chat')) {
      if (!/^[0-9a-f-]{36}\.(png|jpg|webp|gif)$/.test(f) || at > day) continue;
      const [ref] = await db.execute(dsql`select 1 from room_messages where media->>'url' = ${`/api/chat-media/${f}`} limit 1`) as any[];
      if (!ref) { await remove('chat', f); n++; }
    }
    if (n) console.log(`[chat-media] removed ${n} unreferenced file(s)`);
  };
  setTimeout(run, 90_000); setInterval(run, 6 * 3600_000);
}
