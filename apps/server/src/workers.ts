// Worker pool: each worker = one browser worker + its streaming engine. Health is polled every 5 s and
// kept in Redis (TTL), so every backend replica sees the same pool.
import { eq } from 'drizzle-orm';
import { db, schema } from './db';
import { env } from './env';
import { streamerTurn } from './turn';
import { exitOrder } from './exit';
import { redis } from './redis';

/** `tor`: the way out the panel has chosen works from there, which is Tor unless it says otherwise (exit.ts). */
export type Health = { id: string; ok: boolean; tor: boolean; exit?: { print: string; state?: string; ip?: string; ms?: number } | null; live: number; max: number; load: number; cpus: number; memTotal: number; memFree: number;
  /** The way out through Tor works, whatever the panel has chosen: `torOnly` rooms use no other. */
  torUp?: boolean; browsers?: Partial<Record<Browser, string>>; tbVersion?: string; sessions: { room: string; browser?: Browser; display: number; cpu: number; rssMb: number }[]; stream?: any; gpu?: any; crashed: ({ room: string; gen?: string } | string)[]; at: number };
type W = typeof schema.workers.$inferSelect;
/** The browsers a server can run, with what one room costs the server: measured on 2026-12-30 with our own settings, a YouTube video at 720p and
 *  30 FPS (cpu: per cent of one core, mem: MB). Other engines were tried with the same video and left out: they were heavier or could not play it. */
export const BROWSERS = { party: { cpu: 20, mem: 600 }, firefox: { cpu: 23, mem: 920 }, chromium: { cpu: 21, mem: 720 }, brave: { cpu: 25, mem: 770 }, tor: { cpu: 47, mem: 980 } } as const;
export type Browser = keyof typeof BROWSERS;
/** Goes out through Tor and nothing else, whatever the panel has chosen or a room's owner lends (the worker holds them to it). */
export const torOnly = (b?: string | null) => b === 'tor';
/** The machine really has the browser chosen for it in the panel (one that is not updated yet has Firefox only). */
const carries = (w: W, h: Health) => h.browsers ? w.browser in h.browsers : w.browser === 'firefox';
const H = (id: string) => `ow:worker:${id}`;
const hdr = () => ({ 'x-worker-secret': env.workerSecret, 'content-type': 'application/json' });

export async function seedWorkers() {
  for (const w of env.workers) await db.insert(schema.workers).values(w).onConflictDoNothing();
}
export const listWorkers = () => db.select().from(schema.workers);

async function call(url: string, init: RequestInit = {}, ms = 15000) {
  const r = await fetch(url, { ...init, headers: { ...hdr(), ...(init.headers || {}) }, signal: AbortSignal.timeout(ms) });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((body as any).error || `HTTP ${r.status}`);
  return body as any;
}

const crashListeners: ((room: string, gen?: string) => unknown)[] = [];
export const onWorkerCrash = (f: (room: string, gen?: string) => unknown) => crashListeners.push(f);

async function poll(w: W) {
  try {
    const [b, s] = await Promise.all([call(`${w.browserUrl}/health`, {}, 4000), call(`${w.streamerUrl}/health`, {}, 4000).catch(() => null)]);
    if (!b.sessions) throw new Error('wrong secret');  // it answers without details then
    // Both halves of the machine are told how rooms go out, again whenever one says something else (it was restarted, say).
    const want = await exitOrder(), way = want ? 'exit' : 'tor'; let right = (b.way ?? 'tor') === way;
    if (!right) right = await call(`${w.browserUrl}/way`, { method: 'PUT', body: JSON.stringify({ way }) }, 4000).then(() => true, () => false);
    if (s && 'exit' in s && s.exit?.print !== want?.print) { await call(`${w.streamerUrl}/exit`, { method: 'PUT', body: JSON.stringify(want) }, 4000).catch(() => {}); s.exit = null; }
    const ready = want ? right && s?.exit?.state === 'ok' : right && !!b.tor;
    const h: Health = { id: w.id, ok: !!s?.rooms, tor: ready, torUp: !!b.tor, browsers: b.browsers, exit: s?.exit ?? null, live: b.live, max: Math.min(b.max, w.maxSessions), load: b.busy ?? b.load, cpus: b.cpus, memTotal: b.memTotal, memFree: b.memFree,
      tbVersion: b.tbVersion, sessions: b.sessions, stream: s, gpu: s?.gpu, crashed: b.crashed || [], at: Date.now() };
    await redis.set(H(w.id), JSON.stringify(h), 'EX', 15);
    for (const c of h.crashed) { const room = typeof c === 'string' ? c : c.room, gen = typeof c === 'string' ? undefined : c.gen;
      if (gen && !(await redis.set(`ow:crashseen:${room}:${gen}`, '1', 'EX', 120, 'NX'))) continue;  // reports repeat for a minute: act once
      // A failed handler gives the claim back, so the next health read (report still listed) retries it.
      Promise.all(crashListeners.map((f) => f(room, gen))).catch((e) => { console.warn(`[workers] crash handling failed for ${room}`, e); if (gen) redis.del(`ow:crashseen:${room}:${gen}`).catch(() => {}); }); }
    if (!w.lastSeenAt || Date.now() - +w.lastSeenAt > 30_000) await db.update(schema.workers).set({ lastSeenAt: new Date(), lastHealth: h as any }).where(eq(schema.workers.id, w.id));
    return h;
  } catch { await redis.del(H(w.id)); return null; }
}
export function startHealthLoop() {
  const tick = async () => {
    // Only one replica polls at a time (the others read Redis).
    if (!(await redis.set('ow:lock:health', '1', 'PX', 4500, 'NX'))) return;
    const list = await listWorkers(), seen = new Map<string, Health | null>();
    await Promise.all(list.filter((w) => w.enabled).map(async (w) => seen.set(w.id, await poll(w))));
    // Down and back-up notices for the team (notify.ts), from the same round.
    (await import('./notify')).watchServers(list, (id) => !!seen.get(id)?.ok && !!seen.get(id)?.tor).catch((e) => console.warn('[notify] watch failed', e));
  };
  tick(); setInterval(tick, 5000);
  setInterval(() => void import('./exit').then((x) => x.settleExit()).catch((e) => console.warn('[exit]', (e as Error).message)), 5000);
}
/** Asks every server now: after a change of the way out they are told in the same breath. */
export async function pollAll() { await Promise.all((await listWorkers()).filter((w) => w.enabled).map(poll)); }
export async function health(id: string): Promise<Health | null> { const v = await redis.get(H(id)); return v ? JSON.parse(v) : null; }
/** Live probe, bypassing the 5 s cache: confirm a suspicious observation before tearing anything down. */
export async function freshHealth(id: string): Promise<Health | null> { const w = await getWorker(id); return w ? ((await poll(w)) ?? null) : null; }

/** Least-loaded healthy worker with a free slot and a working way out (fail-closed). A room that uses its owner's
 *  own connection does without. */
/** A server with roles serves only owners who hold one of them; one without serves everyone. */
export const mayUse = (w: { roles: string[] }, roleIds?: string[]) => !roleIds || !w.roles.length || w.roles.some((r) => roleIds.includes(r));
export async function pickWorker(exclude?: string, region?: string | null, roleIds?: string[], needTor = true): Promise<W | null> {
  // A room with a region tries that region's workers first, then any other it may use.
  const list = (await listWorkers()).filter((w) => mayUse(w, roleIds));
  if (region) { const w = await best(list.filter((x) => x.region === region), exclude, needTor); if (w) return w; }
  return (await best(list, exclude, needTor)) ?? (exclude ? best(list, undefined, needTor) : null);  // the only worker left is the one that failed: try it again
}
async function best(list: W[], exclude?: string, needTor = true) {
  const all = list.filter((w) => w.enabled && w.id !== exclude);
  let best: { w: W; score: number } | null = null;
  for (const w of all) {
    const h = await health(w.id);
    if (!h || !h.ok || !carries(w, h) || !(torOnly(w.browser) ? h.torUp : h.tor || !needTor) || h.live >= h.max) continue;
    const score = (!needTor && torOnly(w.browser) ? 100 : 0)  /* someone lends their connection: these would not use it */ + h.live / h.max + h.load / Math.max(1, h.cpus) + (1 - h.memFree / h.memTotal);
    if (!best || score < best.score) best = { w, score };
  }
  return best?.w ?? null;
}

export const workerApi = {
  og: (w: W, url: string, tor: boolean) => call(`${w.browserUrl}/og?url=${encodeURIComponent(url)}${tor ? '&tor=1' : ''}`, {}, 25000) as Promise<{ title?: string; description?: string; site?: string; image?: string; error?: string }>,
  newCircuit: (w: W, room: string) => call(`${w.browserUrl}/sessions/${room}/circuit`, { method: 'POST' }, 5000),
  startBrowser: async (w: W, room: string, resume?: string | null, size?: { w: number; h: number }, fps?: number, home?: boolean, tz?: string | null) => call(`${w.browserUrl}/sessions/${room}?fresh=1`, { method: 'PUT', body: JSON.stringify({ ...(resume ? { resume } : {}), ...(size ? { size } : {}), ...(fps ? { fps } : {}), ...(home ? { home } : {}), ...(tz ? { tz } : {}), browser: w.browser, way: (await exitOrder()) ? 'exit' : 'tor' }) }, 30000) as Promise<{ display: number; gen?: string }>,
  resumeFile: (w: W, room: string) => (call(`${w.browserUrl}/sessions/${room}/resume`, {}, 5000) as Promise<{ data?: string }>).then((r) => r?.data ?? null).catch(() => null),
  /** The page a room has open; null when it does not go out through us, or the server is too old to say. */
  page: (w: W, room: string) => (call(`${w.browserUrl}/sessions/${room}/page`, {}, 1500) as Promise<{ url?: string }>).then((r) => r?.url ?? null).catch(() => null),
  stopBrowser: (w: W, room: string) => call(`${w.browserUrl}/sessions/${room}`, { method: 'DELETE' }).catch(() => null),
  startStream: async (w: W, room: string, cfg: object) => call(`${w.streamerUrl}/sessions/${room}`, { method: 'PUT', body: JSON.stringify({ ...cfg, turn: await streamerTurn() }) }),
  /** New TURN values for a running stream: the next viewers use them, nobody's picture stops. */
  tellTurn: async (w: W, room: string) => call(`${w.streamerUrl}/sessions/${room}/turn`, { method: 'PUT', body: JSON.stringify(await streamerTurn()) }),
  streamHealth: async (w: W, room: string) => ((await call(`${w.streamerUrl}/health`, {}, 3000)) as any)?.rooms?.find((x: any) => x.room === room) ?? null,
  /** The machine it runs on, for updates from the panel (updates.ts). */
  machine: async (w: W) => (await call(`${w.streamerUrl}/machine`, {}, 4000)).machine ?? null,
  updateMachine: (w: W) => call(`${w.streamerUrl}/machine/update`, { method: 'POST' }, 5000),
  /** Whether rooms could go out this way from there, without changing anything. */
  tryExit: (w: W, out: unknown) => call(`${w.streamerUrl}/exit/check`, { method: 'POST', body: JSON.stringify({ out }) }, 28000) as Promise<{ state: string; ip?: string; ms?: number }>,
  stopStream: (w: W, room: string) => call(`${w.streamerUrl}/sessions/${room}`, { method: 'DELETE' }).catch(() => null),
};
/** The regions rooms can be started in, with whether a healthy worker there has room right now. */
export async function regions(roleIds?: string[]) {
  const out = new Map<string, { id: string; label: string; pingUrl: string; up: boolean }>();
  for (const w of await listWorkers()) {
    if (!w.enabled || !w.region || !mayUse(w, roleIds)) continue; const h = await health(w.id), up = !!h && h.ok && h.tor && h.live < h.max;
    const r = out.get(w.region); if (r) { r.up ||= up; if (!r.pingUrl && w.pingUrl) r.pingUrl = w.pingUrl; } else out.set(w.region, { id: w.region, label: w.regionLabel || w.region, pingUrl: w.pingUrl, up });
  }
  return [...out.values()];
}
export async function getWorker(id: string) { return (await db.select().from(schema.workers).where(eq(schema.workers.id, id)))[0] ?? null; }
