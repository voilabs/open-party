// Where the rooms' browsers go out: Tor (the default), through Cloudflare WARP, through a proxy, or from the TURN machine.
// Set in the admin panel by a Süper Admin. A new way is tried first, on a streaming server, and rooms change over only once it works;
// until then they stay on the one they have. From then on nothing falls back: if the way is down, pages don't load (apps/streamer/exit.ts).
// Direct can be chosen but never comes into force: no site may see the streaming server's own address. Rooms stay on the way they have.
import { createHash } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';
import { db, schema } from './db';
import { mintExitKey, type ExitKey } from './exitkey';
import { redis } from './redis';
import { open, seal } from './seal';
import { onForget } from './settings';

const S = schema.systemSettings;
const K = { now: 'exit.now', next: 'exit.next', key: 'exit.key' } as const;
export type Mode = 'tor' | 'direct' | 'warp' | 'proxy' | 'turn';
/** As chosen. For turn, `host` and `port` say where the machine answers. */
export type Choice = { mode: Mode; kind?: 'socks5' | 'http'; host?: string; port?: number; user?: string; pass?: string };
type State = { now: Choice; next: Choice | null; key: ExitKey | null };
export const EXIT_PORT = 3480;
const TOR: Choice = { mode: 'tor' };

let cache: { at: number; v: State } | null = null;
onForget(() => { cache = null; });
async function state(): Promise<State> {
  if (cache && Date.now() - cache.at < 10_000) return cache.v;
  const m = new Map((await db.select().from(S).where(inArray(S.key, Object.values(K)))).map((r) => [r.key, String(r.value ?? '')]));
  // A stored way that can't be read must not turn into another one: `broken` never works, so nothing leaves until it is chosen again.
  const read = <T,>(k: string, broken: T): T | null => { if (!m.get(k)) return null; try { return JSON.parse(open(m.get(k)!)) as T; } catch { console.error(`[exit] the stored ${k} cannot be decrypted (DATA_KEY changed?)`); return broken; } };
  const kept = (c: Choice | null) => c?.mode === 'direct' ? null : c;   // from before: it was in force then
  const v: State = { now: kept(read<Choice>(K.now, { mode: 'proxy' })) ?? TOR, next: read<Choice | null>(K.next, null), key: read<ExitKey | null>(K.key, null) }; cache = { at: Date.now(), v }; return v;
}
const put = (t: any, key: string, v: unknown, by: string | null) => v ? t.insert(S).values({ key, value: seal(JSON.stringify(v)), updatedBy: by }).onConflictDoUpdate({ target: S.key, set: { value: seal(JSON.stringify(v)), updatedAt: new Date(), updatedBy: by } }) : t.delete(S).where(eq(S.key, key));
const saved = async () => { cache = null; await redis.publish('ow:settings', '1'); };
const print = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 12);

/** What a streaming server is told; null for Tor. `print` names it, so it can say which one it has without repeating the login. */
const orderOf = (c: Choice, key: ExitKey | null) => { if (c.mode === 'tor') return null;
  const out = c.mode === 'direct' ? { mode: c.mode } : c.mode === 'warp' ? { mode: c.mode, terms: true } : c.mode === 'proxy' ? { mode: c.mode, kind: c.kind, host: c.host, port: c.port, user: c.user, pass: c.pass } : { mode: c.mode, host: c.host, port: c.port, cert: key?.cert, token: key?.token };
  return { print: print(out), out }; };
export async function exitOrder() { const s = await state(); return orderOf(s.now, s.key); }
export const exitMode = async () => (await state()).now.mode;

// ---------- the TURN machine ----------
/** The line for a TURN machine (turnSync): there while the way out is, or is about to be, through it. */
const farOf = (s: State) => { const c = [s.next, s.now].find((x) => x?.mode === 'turn'); return c && s.key ? Buffer.from(JSON.stringify({ port: c.port, cert: s.key.cert, key: s.key.key, token: s.key.token })).toString('base64') : ''; };
export async function exitLine() { const f = farOf(await state()); return `exit ${f || 'off'}\n`; }
/** What a machine says it has, compared with this. */
const wantedFar = (s: State) => { const f = farOf(s); return f ? createHash('sha256').update(f).digest('hex').slice(0, 12) : 'off'; };

// ---------- trying the next one ----------
type Try = { state: string; ip?: string; ms?: number; at: number };
const TRY = 'ow:exit:try', LOCK = 'ow:lock:exit';
/** Tries the waiting way and puts it in force once it works. true when it did. */
export async function settleExit(): Promise<boolean> {
  const s = await state(); if (!s.next || !(await redis.set(LOCK, '1', 'EX', 30, 'NX'))) return false;
  try {
    if (s.next.mode === 'direct') { await redis.set(TRY, JSON.stringify({ state: 'self', at: Date.now(), tag: print(s.next) }), 'EX', 3600); return false; }
    const { listWorkers, health, workerApi, pollAll } = await import('./workers'), order = orderOf(s.next, s.key)!, tag = print(s.next);
    const up: Awaited<ReturnType<typeof listWorkers>> = []; for (const w of await listWorkers()) if (w.enabled && (await health(w.id))?.ok) up.push(w);
    // Every server that is up tries it. One that works is enough: a server the way doesn't work from gets no rooms.
    const got = await Promise.all(up.map((w) => workerApi.tryExit(w, order.out).catch((e: Error) => ({ state: /HTTP 404|not found/.test(e.message) ? 'old' : 'server' }) as { state: string; ip?: string; ms?: number })));
    const best = got.find((g) => g.state === 'ok') ?? got[0] ?? { state: 'server' };
    await redis.set(TRY, JSON.stringify({ ...best, at: Date.now(), tag }), 'EX', 3600); if (best.state !== 'ok') return false;
    const done = await db.transaction(async (t) => { const [row] = await t.select().from(S).where(eq(S.key, K.next)).for('update'); if (!row || print(JSON.parse(open(String(row.value)))) !== tag) return false;   // changed meanwhile
      await put(t, K.now, s.next, row.updatedBy); await put(t, K.next, null, null); return true; });
    if (done) { await saved(); await pollAll(); } return done;
  } finally { await redis.del(LOCK); }
}

// ---------- the panel (Süper Admin only) ----------
export class ExitError extends Error { constructor(public status: number, msg: string) { super(msg); } }
const HOST = /^[a-z0-9]([a-z0-9._-]{0,251}[a-z0-9])?$/i, portOk = (n: number) => Number.isInteger(n) && n > 0 && n < 65536;
const plain = (c: Choice | null) => c && { mode: c.mode, kind: c.kind, host: c.host, port: c.port, user: c.user, pass: !!c.pass };
const turnHost = async () => { const { turnCfg } = await import('./turn'); return (await turnCfg()).urls[0]?.replace(/^turns?:/i, '').replace(/\?.*$/, '').replace(/:\d+$/, '') ?? ''; };
export async function exitAdmin() {
  const s = await state(), [{ listWorkers, health, torOnly }, { exitMachines }] = await Promise.all([import('./workers'), import('./turn')]);
  const last = JSON.parse((await redis.get(TRY)) || 'null') as (Try & { tag: string }) | null, want = wantedFar(s), order = orderOf(s.now, s.key);
  const servers = await Promise.all((await listWorkers()).filter((w) => w.enabled).map(async (w) => { const h = await health(w.id);
    if (torOnly(w.browser)) return { id: w.id, up: !!h?.ok, ready: !!h?.torUp, tor: true };
    return { id: w.id, up: !!h?.ok, ready: !!h?.tor, ...(h?.exit && h.exit.print === order?.print ? { state: h.exit.state, ip: h.exit.ip, ms: h.exit.ms } : {}) }; }));
  return { now: plain(s.now)!, next: plain(s.next), tried: s.next && last?.tag === print(s.next) ? { state: last.state, at: last.at } : null, servers, turnHost: await turnHost(), port: EXIT_PORT,
    machines: (await exitMachines()).map((m) => ({ id: m.id, name: m.name, alive: m.alive, can: m.exit !== undefined, has: want !== 'off' && m.exit === want })) };
}
/** Stops trying the waiting one; the way in force stays as it is. */
export async function dropNext() { await put(db, K.next, null, null); await redis.del(TRY); await saved(); }
export type ExitPatch = { mode: Mode; kind?: 'socks5' | 'http'; host?: string; port?: number; user?: string; pass?: string | null; terms?: boolean };
/** WARP needs `terms`: a yes to Cloudflare's own terms. `pass` left out keeps the stored one, as long as it goes to the same proxy. */
export async function setExit(p: ExitPatch, by: string) {
  cache = null; const s = await state(); let next: Choice = { mode: p.mode };
  if (p.mode === 'warp' && p.terms !== true && ![s.next, s.now].some((c) => c?.mode === 'warp')) throw new ExitError(400, 'server.exit_warp_terms');
  if (p.mode === 'proxy') {
    const host = (p.host ?? '').trim(), user = (p.user ?? '').trim(); if (!HOST.test(host) || !portOk(p.port ?? 0) || (p.kind !== 'socks5' && p.kind !== 'http')) throw new ExitError(400, 'server.exit_bad_proxy');
    const same = [s.next, s.now].find((c) => c?.mode === 'proxy' && c.host === host && c.port === p.port && c.user === user), pass = p.pass === undefined ? same?.pass ?? '' : p.pass ?? '';
    if (Buffer.byteLength(user) > 255 || Buffer.byteLength(pass) > 255 || /[\r\n\0]/.test(user + pass) || (p.kind === 'http' && user.includes(':'))) throw new ExitError(400, 'server.exit_bad_login');
    next = { mode: 'proxy', kind: p.kind, host, port: p.port, ...(user ? { user, pass } : {}) };
  }
  if (p.mode === 'turn') {
    const { exitMachines } = await import('./turn'); if (!(await exitMachines()).some((m) => m.alive && m.exit !== undefined)) throw new ExitError(409, 'server.exit_no_machine');
    const host = (p.host ?? '').trim() || (await turnHost()), port = p.port ?? EXIT_PORT; if (!HOST.test(host) || !portOk(port)) throw new ExitError(400, 'server.exit_bad_address'); next = { mode: 'turn', host, port };
  }
  const same = print(next) === print(s.now), now = next.mode === 'tor';   // Tor needs no trying, and nothing may hold up the way back to it
  await db.transaction(async (t) => { if (next.mode === 'turn' && !s.key) await put(t, K.key, mintExitKey(), by);
    if (same || now) { if (now) await put(t, K.now, null, by); await put(t, K.next, null, by); } else await put(t, K.next, next, by); });
  await redis.del(TRY); await saved();
  if (now && !same) await (await import('./workers')).pollAll(); else if (!same) { const go = settleExit().catch((e) => console.warn('[exit]', (e as Error).message)); if (next.mode !== 'turn') await Promise.race([go, Bun.sleep(12_000)]); }
}
