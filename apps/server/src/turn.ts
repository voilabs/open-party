// TURN: where viewers' and streaming servers' media meets. The addresses and the shared secret are set in the admin panel (the secret
// stored sealed, seal.ts), each falling back to .env. Credentials are TURN REST ones (coturn use-auth-secret): short-lived,
// HMAC-SHA1 of "expiry:user". A TURN machine set up with install.sh fetches the secret from here (turnSync), so a new one needs no
// login there: it is used only once the machine has it, and the one before stays good until the credentials made with it run out. The client is told to use relay only, so it never offers or learns a host/srflx candidate.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { eq, inArray } from 'drizzle-orm';
import { db, schema } from './db';
import { env } from './env';
import { redis } from './redis';
import { exitLine } from './exit';
import { open, seal } from './seal';
import { onForget } from './settings';
import { checkTurn, type TurnState } from './turncheck';

const S = schema.systemSettings;
const K = { urls: 'turn.urls', streamerUrls: 'turn.streamerUrls', secret: 'turn.secret' } as const;
type Field = keyof typeof K;
/** next: a new secret the TURN machines don't all have yet. old: earlier ones and until when they count. key: what a TURN machine proves itself with. */
const MORE = { next: 'turn.next', old: 'turn.old', key: 'turn.key' } as const;
const CREDENTIAL_SEC = 6 * 3600;
type Old = { secret: string; until: number };
type Panel = { urls: string[]; streamerUrls: string[]; secret: string; next: string; old: Old[]; key: string };
const split = (v: string) => [...new Set(v.split(/[\s,]+/).filter(Boolean))];

let cache: { at: number; v: Panel } | null = null;
onForget(() => { cache = null; });
/** What the panel holds; empty where .env applies. */
async function panel(): Promise<Panel> {
  if (cache && Date.now() - cache.at < 10_000) return cache.v;
  const rows = await db.select().from(S).where(inArray(S.key, [...Object.values(K), ...Object.values(MORE)])), m = new Map(rows.map((r) => [r.key, String(r.value ?? '')]));
  const read = (k: string) => { try { return m.get(k) ? open(m.get(k)!) : ''; } catch { console.error(`[turn] the stored ${k} cannot be decrypted (DATA_KEY changed?)`); return ''; } };
  const v = { urls: split(m.get(K.urls) ?? ''), streamerUrls: split(m.get(K.streamerUrls) ?? ''), secret: read(K.secret), next: read(MORE.next), old: JSON.parse(read(MORE.old) || '[]') as Old[], key: read(MORE.key) }; cache = { at: Date.now(), v }; return v;
}
/** What is in force: the panel's values over .env's. */
export async function turnCfg() { const p = await panel(); return { urls: p.urls.length ? p.urls : env.turnUrls, streamerUrls: p.streamerUrls, secret: p.secret || env.turnSecret }; }

export async function iceServers(userId: string) {
  const c = await turnCfg(); if (!c.secret || !c.urls.length) return { iceServers: [], iceTransportPolicy: 'relay' };
  const username = `${Math.floor(Date.now() / 1000) + CREDENTIAL_SEC}:${userId.slice(0, 8)}`;
  const credential = createHmac('sha1', c.secret).update(username).digest('base64');
  return { iceServers: [{ urls: c.urls, username, credential }], iceTransportPolicy: 'relay' };
}
/** For a streaming server: the secret in force, so the two can't drift apart, and the addresses only when the panel sets them. Its own may differ on purpose. */
export async function streamerTurn() {
  const p = await panel(), urls = p.streamerUrls.length ? p.streamerUrls : p.urls, secret = p.secret || env.turnSecret;
  return { ...(urls.length ? { urls } : {}), ...(secret ? { secret } : {}) };
}

// ---------- the TURN machines ----------
const put = (t: any, key: string, value: string, by: string | null = null) => value ? t.insert(S).values({ key, value, updatedBy: by }).onConflictDoUpdate({ target: S.key, set: { value, updatedAt: new Date(), updatedBy: by } }) : t.delete(S).where(eq(S.key, key));
const saved = async () => { cache = null; await redis.publish('ow:settings', '1'); };
const print = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 12);
const SEEN = 'ow:turn:machines', ALIVE = 60_000;
/** How busy the machine is, as it says itself. rx/tx: bytes since it started; `rate`: bits a second, both ways, since it last spoke. */
type Load = { cpus: number; load: number; mem: number; free: number; rx: number; tx: number; up: number; rate?: number };
/** `exit`: which key for the rooms' way out it has ('off': none); missing, like `load`, on machines from before that. */
type Machine = { id: string; name: string; at: number; have: string[]; exit?: string; ip?: string; load?: Load };
function readLoad(v: string): Load | undefined {
  const m = new Map(v.slice(0, 300).split(';').map((x) => x.split('=') as [string, string])), n = (k: string) => { const x = Number(m.get(k) || NaN); return x >= 0 && x < 1e18 ? x : NaN; };
  const r = { cpus: n('cpus'), load: n('load'), mem: n('mem'), free: n('free'), rx: n('rx'), tx: n('tx'), up: n('up') }; return r.cpus > 0 && r.mem > 0 && Object.values(r).every((x) => !Number.isNaN(x)) ? r : undefined;
}
async function machines(): Promise<Machine[]> {
  const out: Machine[] = []; for (const [id, v] of Object.entries(await redis.hgetall(SEEN))) { const m = JSON.parse(v); if (Date.now() - m.at > 7 * 864e5) await redis.hdel(SEEN, id); else out.push({ id, ...m }); }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
const alive = (m: Machine) => Date.now() - m.at < ALIVE;
export const exitMachines = async () => (await machines()).map((m) => ({ ...m, alive: alive(m) }));
async function turnKey() {
  const p = await panel(); if (p.key) return p.key;
  await db.insert(S).values({ key: MORE.key, value: seal(randomBytes(32).toString('hex')) }).onConflictDoNothing(); cache = null; return (await panel()).key;
}
/** Starts using `secret`; the one until now stays good for as long as credentials made with it may be around. Empty: .env's. */
async function use(t: any, p: Panel, secret: string, by: string | null) {
  const now = Date.now(), was = p.secret || env.turnSecret, next = secret || env.turnSecret;
  const old = [...(was ? [{ secret: was, until: now + (CREDENTIAL_SEC + 900) * 1000 }] : []), ...p.old].filter((o, i, l) => o.until > now && o.secret !== next && l.findIndex((x) => x.secret === o.secret) === i).slice(0, 5);
  await put(t, K.secret, secret && seal(secret), by); await put(t, MORE.old, old.length ? seal(JSON.stringify(old)) : ''); await put(t, MORE.next, '');
}
/** Puts the waiting secret in force. true when this call did it. */
export async function useNext(by: string | null = null) {
  const done = await db.transaction(async (t) => {
    const [row] = await t.select().from(S).where(eq(S.key, MORE.next)).for('update'); if (!row) return false;
    cache = null; await use(t, await panel(), open(String(row.value)), by); return true;
  });
  if (done) await saved(); return done;
}
/** A TURN machine asks for the secrets it should take and says which it has. null: not one of ours. */
export async function turnSync(key: string, m: { id: string; name: string; have: string; exit: string; ip: string; load: string }) {
  const p = await panel(), a = Buffer.from(key), b = Buffer.from(p.key); if (!p.key || a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const id = m.id.replace(/[^a-z0-9]/gi, '').slice(0, 32) || 'turn', have = m.have.split(',').filter((x) => /^[0-9a-f]{12}$/.test(x)).slice(0, 10);
  const load = readLoad(m.load), last = load && JSON.parse((await redis.hget(SEEN, id)) ?? 'null') as Machine | null;
  if (load && last?.load) { const sec = (Date.now() - last.at) / 1000, more = load.rx + load.tx - last.load.rx - last.load.tx;   // a restart counts from zero again
    if (sec >= 5 && sec < ALIVE / 1000 && more >= 0) load.rate = Math.round(more * 8 / sec); else if (sec < 5 && more >= 0) Object.assign(load, { rx: last.load.rx, tx: last.load.tx, rate: last.load.rate }); }
  await redis.hset(SEEN, id, JSON.stringify({ name: m.name.replace(/[^A-Za-z0-9._-]/g, '').slice(0, 60) || id, at: Date.now(), have, ...(/^(off|[0-9a-f]{12})$/.test(m.exit) ? { exit: m.exit } : {}), ...(isIP(m.ip) ? { ip: m.ip } : {}), ...(load ? { load } : {}) }));
  const changed = !!p.next && (await machines()).filter(alive).every((x) => x.have.includes(print(p.next))) && (await useNext());
  const cur = p.secret || env.turnSecret, list = [...new Set([cur, p.next, ...p.old.filter((o) => o.until > Date.now()).map((o) => o.secret)])].filter(Boolean);
  return { changed, text: list.map((s) => `secret ${s}\n`).join('') + (await exitLine()) };
}
/** Whether each address takes our credentials, asked from here. Kept for half a minute. */
async function check(): Promise<{ url: string; state: TurnState }[]> {
  const c = await turnCfg(); if (!c.secret || !c.urls.length) return [];
  const k = `ow:turn:check:${print(c.secret + c.urls.join())}`, was = await redis.get(k); if (was) return JSON.parse(was);
  const { iceServers: [s] } = await iceServers('checking') as { iceServers: { username: string; credential: string }[] };
  const out = await Promise.all(c.urls.map(async (url) => ({ url, state: await checkTurn(url, s.username, s.credential) })));
  await redis.set(k, JSON.stringify(out), 'EX', 30); return out;
}

/** The TURN servers in use, one for each name in the addresses, with the machine behind it when it is one that talks to us. */
async function servers(checked: { url: string; state: TurnState }[], seen: Machine[], urls: string[], want: string) {
  const by = new Map<string, { url: string; state: TurnState | null }[]>();
  for (const url of urls) { const host = url.replace(/^turns?:/i, '').replace(/\?.*$/, '').replace(/:\d+$/, '').toLowerCase(); by.set(host, [...(by.get(host) ?? []), { url, state: checked.find((x) => x.url === url)?.state ?? null }]); }
  const left = [...seen], tell = (m: Machine) => ({ id: m.id, name: m.name, at: m.at, alive: alive(m), running: m.have.length > 0, has: m.have.includes(want), load: m.load ?? null });
  const out = await Promise.all([...by].map(async ([host, addresses]) => ({ host, addresses, ips: isIP(host.replace(/^\[|\]$/g, '')) ? [host.replace(/^\[|\]$/g, '')] : await Promise.race([lookup(host, { all: true }).then((l) => l.map((x) => x.address), () => [] as string[]), Bun.sleep(1500).then(() => [] as string[])]) })));
  const list = out.map(({ host, addresses, ips }) => { const i = left.findIndex((m) => m.ip && ips.includes(m.ip)), m = i >= 0 ? left.splice(i, 1)[0] : null; return { host, addresses, machine: m && tell(m) }; });
  // One server and one machine: they are the same, also where the machine's address looks different from here (its own network, a proxy).
  if (list.length === 1 && !list[0].machine && left.length === 1) list[0].machine = tell(left.pop()!);
  return [...list, ...left.map((m) => ({ host: '', addresses: [] as { url: string; state: TurnState | null }[], machine: tell(m) }))];
}

// ---------- the panel (Süper Admin only) ----------
export class TurnError extends Error { constructor(public status: number, msg: string) { super(msg); } }
export async function turnAdmin() {
  const [seen, checked] = await Promise.all([machines(), check()]), p = await panel(), c = await turnCfg(), want = print(p.next || c.secret);
  return { urls: p.urls, streamerUrls: p.streamerUrls, secret: { set: !!p.secret }, env: { urls: env.turnUrls, secret: !!env.turnSecret }, ready: !!c.secret && c.urls.length > 0,
    pending: !!p.next, check: checked, servers: await servers(checked, seen, c.urls, want) };
}
const URL_RE = /^turns?:([a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?|\[[0-9a-f:.]+\])(:([1-9]\d{0,4}))?(\?transport=(udp|tcp))?$/i;
// The secret travels in the server code between | signs and in coturn's command line: plain characters only.
const SECRET_RE = /^[A-Za-z0-9_\-+/=.~]{16,200}$/;
/** null or empty puts a value back to .env's. While TURN machines are listening, a new secret waits until they have it. Open rooms learn the new values at once; their picture does not stop. */
export async function setTurn(p: Partial<Record<Field, string | null>>, by: string) {
  const todo: [Field, string][] = [];
  for (const k of Object.keys(K) as Field[]) { if (!(k in p)) continue; const v = (p[k] ?? '').trim();
    if (k === 'secret') { if (v && !SECRET_RE.test(v)) throw new TurnError(400, 'server.turn_bad_secret'); todo.push([k, v && seal(v)]); continue; }
    const urls = split(v); if (urls.length > 8 || urls.some((u) => !URL_RE.test(u) || Number(u.match(URL_RE)![4] ?? 1) > 65535)) throw new TurnError(400, 'server.turn_bad_address');
    todo.push([k, urls.join(',')]); }
  const wait = (await machines()).some(alive); cache = null; const was = await panel();
  await db.transaction(async (t) => { for (const [k, value] of todo) {
    if (k !== 'secret') { await put(t, K[k], value, by); continue; }
    const next = value ? open(value) : env.turnSecret;   // back to .env's: the machines need to hear that one too
    if (wait && next && next !== (was.secret || env.turnSecret)) await put(t, MORE.next, seal(next), by); else await use(t, was, value && open(value), by);
  } });
  await saved();
}
/** What a new machine needs to join this site: `openparty code` in install.sh prints the same. A TURN server gets no streaming secret, but what it needs to fetch new TURN secrets. */
export async function serverCode(kind: 'node' | 'turn') {
  const c = await turnCfg(); if (!c.secret) throw new TurnError(409, 'server.turn_no_secret');
  const urls = c.streamerUrls.length ? c.streamerUrls : c.urls; if (kind === 'node' && !urls.length) throw new TurnError(409, 'server.turn_no_address');
  return Buffer.from(['op1', kind === 'node' ? env.workerSecret : '', c.secret, urls.join(','), env.cookieDomain, await turnKey(), env.apiUrl].join('|')).toString('base64');
}
