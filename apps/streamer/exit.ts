// Where the rooms' browsers leave for the internet when the admin panel says something else than Tor: directly from this server,
// through a proxy, or from the TURN machine. Two ends in one file:
// A third neighbour, apps/warp, takes them to Cloudflare WARP.
//   bun exit.ts        (started by agent.ts next to the stream) takes the worker's connections and sends them the way it was told
//   bun exit.ts far    (on the TURN machine) takes those of the other end, over TLS and only with the shared token
// Nothing here ever falls back to another way: what can't leave as told doesn't leave, so the server's address can't slip out.
// A way that ends up at this server's own address (a proxy or TURN machine on the same line) is refused as well: only Direct, chosen as such, shows it to sites.
import { lookup } from 'node:dns/promises';
import { readFileSync, statSync } from 'node:fs';
import { connect as dialTcp, createServer, type Socket } from 'node:net';
import os from 'node:os';
import { timingSafeEqual } from 'node:crypto';
import { connect as dialTls, createServer as createTls } from 'node:tls';

export type Out = { mode: 'direct' } | { mode: 'proxy'; kind: 'socks5' | 'http'; host: string; port: number; user?: string; pass?: string }
  | { mode: 'turn'; host: string; port: number; cert: string; token: string }
  | { mode: 'warp'; terms: true };
/** ok; login: the proxy refused the login; silent: nobody answers there; cert: it answers, but isn't our TURN machine; site: the way stands, but no site answers;
 *  self: it works, but sites would see this server's own address; setup: WARP is being fetched or connected; old: this server has no WARP service yet. */
export type ExitState = 'ok' | 'self' | 'setup' | 'old' | 'login' | 'silent' | 'cert' | 'site';
class Fail extends Error { constructor(public state: ExitState, m: string = state) { super(m); } }

/** Web pages only: no mail, no remote desktops, no file shares. The same list as for a lent home connection (relay.ts). */
const PORTS = new Set([80, 443, 8080, 8443]);
const DIAL_MS = 10_000, MAX = 4096;

// ---- what must never be reached: this machine, its neighbours, the cloud's own service addresses ----
const num = (ip: string) => ip.split('.').reduce((a, x) => a * 256 + Number(x), 0);
const isIp4 = (h: string) => /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(h) && h.split('.').every((x) => Number(x) < 256 && String(Number(x)) === x);
const NOT_PUBLIC = ['0.0.0.0/8', '10.0.0.0/8', '100.64.0.0/10', '127.0.0.0/8', '169.254.0.0/16', '172.16.0.0/12', '192.0.0.0/24', '192.0.2.0/24', '192.88.99.0/24', '192.168.0.0/16',
  '198.18.0.0/15', '198.51.100.0/24', '203.0.113.0/24', '224.0.0.0/4', '240.0.0.0/4', '168.63.129.16/32'].map((c) => { const [ip, bits] = c.split('/'), size = 2 ** (32 - Number(bits)); return [num(ip), num(ip) + size] as const; });
export function isPublic(ip: string) {
  if (!isIp4(ip)) return false; const n = num(ip); if (NOT_PUBLIC.some(([a, b]) => n >= a && n < b)) return false;
  return !Object.values(os.networkInterfaces()).some((l) => l?.some((a) => a.address === ip));
}
/** A name that can be handed on: a real host name or a public IPv4 address, not 127.1, 0x7f.1 or a name of an inner network. */
export function mayName(h: string) {
  if (isIp4(h)) return isPublic(h); const name = h.toLowerCase().replace(/\.$/, ''), last = name.split('.').pop()!;
  return /^[a-z0-9_]([a-z0-9._-]{0,251}[a-z0-9])?$/.test(name) && name.includes('.') && !/^(\d+|0x[0-9a-f]*)$/.test(last) && !/^(local|localhost|internal|lan|home|corp|arpa|intranet|onion)$/.test(last);
}
// The browser asks for a page's hosts again and again; a short memory saves the question each time.
const names = new Map<string, { at: number; ips: string[] }>();
async function resolve(host: string) {
  if (isIp4(host)) return isPublic(host) ? [host] : []; const c = names.get(host); if (c && Date.now() - c.at < 30_000) return c.ips;
  // Checked after resolving, and the very address that was checked is the one dialled: a name can't change its mind in between.
  const ips = (await lookup(host, { family: 4, all: true }).catch(() => [])).map((a) => a.address).filter(isPublic);
  if (names.size > 2000) names.clear(); if (ips.length) names.set(host, { at: Date.now(), ips }); return ips;
}

// ---- dialling ----
function tcp(host: string, port: number, ms = DIAL_MS): Promise<Socket> {
  return new Promise((res, rej) => { const s = dialTcp({ host, port, family: 4 }); s.setNoDelay(true); const t = setTimeout(() => no(), ms);
    const no = () => { clearTimeout(t); s.destroy(); rej(new Fail('silent')); }; s.once('error', no); s.once('connect', () => { clearTimeout(t); s.off('error', no); s.on('error', () => s.destroy()); s.pause(); res(s); }); });
}
/** Straight to the site: for Direct, for the far end, and to learn this server's own address. */
async function direct(host: string, port: number): Promise<Socket> {
  for (const ip of (await resolve(host)).slice(0, 3)) try { return await tcp(ip, port, 5000); } catch { /* its next address */ }
  throw new Fail('site');
}
/** Reads exactly what a handshake needs and leaves the rest to the stream. */
function reader(s: Socket) {
  let buf = Buffer.alloc(0), want: (() => void) | null = null, dead = false;
  const onData = (d: Buffer) => { buf = Buffer.concat([buf, d]); want?.(); }, onEnd = () => { dead = true; want?.(); };
  s.on('data', onData); s.on('close', onEnd); s.on('end', onEnd); s.resume(); const t = setTimeout(() => s.destroy(), DIAL_MS);
  const until = async (ready: () => boolean) => { while (!ready()) { if (dead || buf.length > 16_384) { s.destroy(); throw new Fail('silent'); } await new Promise<void>((r) => { want = r; }); want = null; } };
  return { take: async (n: number) => { await until(() => buf.length >= n); const b = buf.subarray(0, n); buf = buf.subarray(n); return b; },
    head: async () => { await until(() => buf.includes('\r\n\r\n')); const i = buf.indexOf('\r\n\r\n') + 4, b = buf.subarray(0, i).toString('latin1'); buf = buf.subarray(i); return b; },
    done: () => { clearTimeout(t); s.off('data', onData); s.off('close', onEnd); s.off('end', onEnd); s.pause(); return buf; } };
}
type Link = { s: Socket; first: Buffer };
async function viaProxy(o: Extract<Out, { mode: 'proxy' }>, host: string, port: number): Promise<Link> {
  const s = await tcp(o.host, o.port), r = reader(s); try {
    if (o.kind === 'http') {
      const auth = o.user ? `Proxy-Authorization: Basic ${Buffer.from(`${o.user}:${o.pass ?? ''}`).toString('base64')}\r\n` : '';
      s.write(`CONNECT ${host}:${port} HTTP/1.1\r\nHost: ${host}:${port}\r\n${auth}\r\n`); const code = Number((await r.head()).match(/^HTTP\/1\.[01] (\d{3})/)?.[1]);
      if (code === 407 || code === 401) throw new Fail('login'); if (!(code >= 200 && code < 300)) throw new Fail(code ? 'site' : 'silent');
    } else {
      s.write(Buffer.from(o.user ? [5, 2, 0, 2] : [5, 1, 0])); const [v, m] = await r.take(2); if (v !== 5) throw new Fail('silent'); if (m !== 0 && !(m === 2 && o.user)) throw new Fail('login');
      if (m === 2) { const U = Buffer.from(o.user!), P = Buffer.from(o.pass ?? ''); s.write(Buffer.concat([Buffer.from([1, U.length]), U, Buffer.from([P.length]), P])); if ((await r.take(2))[1] !== 0) throw new Fail('login'); }
      const H = Buffer.from(host); s.write(Buffer.concat([Buffer.from([5, 1, 0, 3, H.length]), H, Buffer.from([port >> 8, port & 255])]));   // the name goes along: the proxy looks it up, not this server
      const a = await r.take(4); if (a[1] !== 0) throw new Fail(a[1] === 2 ? 'login' : 'site'); await r.take((a[3] === 1 ? 4 : a[3] === 4 ? 16 : (await r.take(1))[0]) + 2);
    }
    return { s, first: r.done() };
  } catch (e) { r.done(); s.destroy(); throw e; }
}
// To the TURN machine: TLS with the one certificate we know, then [token 32][port u16][length u8][host]; it answers 0 once it is through.
function viaTurn(o: Extract<Out, { mode: 'turn' }>, host: string, port: number): Promise<Link> {
  return new Promise((res, rej) => {
    const s = dialTls({ host: o.host, port: o.port, ca: o.cert, rejectUnauthorized: true, servername: 'openparty-exit', checkServerIdentity: () => undefined, minVersion: 'TLSv1.3' });
    s.setNoDelay(true); let up = false; const no = (e?: any) => { clearTimeout(t); s.destroy(); rej(new Fail(!up && /CERT|SELF_SIGNED|certificate|verify/i.test(`${e?.code} ${e?.message}`) ? 'cert' : 'silent')); }, t = setTimeout(no, DIAL_MS);
    s.on('error', no); s.once('close', () => no());
    s.once('secureConnect', async () => { if (!s.authorized) return no({ code: 'CERT' }); up = true;
      const r = reader(s as unknown as Socket), H = Buffer.from(host);
      s.write(Buffer.concat([Buffer.from(o.token, 'hex'), Buffer.from([port >> 8, port & 255, H.length]), H]));
      try { const [code] = await r.take(1), first = r.done(); clearTimeout(t); if (code) { s.destroy(); return rej(new Fail('site')); } res({ s: s as unknown as Socket, first }); } catch { r.done(); s.destroy(); rej(new Fail('login')); }   // it hangs up on a wrong token
    });
  });
}
// WARP: apps/warp has it on as long as we keep asking. Names are looked up inside it too, so no name server learns of this server either;
// it gets an address that was checked, never a name that could lead to a neighbour.
const WARP = { mode: 'proxy', kind: 'socks5', host: process.env.WARP_HOST || 'warp', port: 1080 } as const;
async function holdWarp(): Promise<ExitState | null> {
  try { const r = await fetch(`http://${WARP.host}:1081/hold`, { method: 'PUT', body: JSON.stringify({ terms: true }), signal: AbortSignal.timeout(4000) }), s = (await r.json() as { state?: string }).state; return s === 'ready' ? null : s === 'failed' ? 'silent' : 'setup'; }
  catch { return 'old'; }
}
const asked = new Map<string, { at: number; ips: Promise<string[]> }>();
function warpNames(host: string) {
  const c = asked.get(host); if (c && Date.now() - c.at < 60_000) return c.ips; if (asked.size > 2000) asked.clear();
  const ips = (async () => { const { s } = await viaProxy(WARP, '1.1.1.1', 443); return new Promise<string[]>((res, rej) => {
    const tls = dialTls({ socket: s, servername: 'one.one.one.one', ALPNProtocols: ['http/1.1'] }), t = setTimeout(() => no(), DIAL_MS), no = () => { clearTimeout(t); tls.destroy(); s.destroy(); rej(new Fail('silent')); }; let b = '';
    tls.on('error', no); tls.on('data', (d: Buffer) => { b += d.toString('latin1'); if (b.length > 65_536) no(); });
    tls.once('secureConnect', () => tls.write(`GET /dns-query?name=${encodeURIComponent(host)}&type=A HTTP/1.1\r\nHost: one.one.one.one\r\nAccept: application/dns-json\r\nConnection: close\r\n\r\n`));
    tls.on('close', () => { clearTimeout(t); const m = b.match(/\{.*\}/s); try { res(((JSON.parse(m![0]).Answer ?? []) as { type: number; data: string }[]).filter((a) => a.type === 1 && isPublic(a.data)).map((a) => a.data)); } catch { rej(new Fail('silent')); } });
  }); })();
  asked.set(host, { at: Date.now(), ips }); ips.then((l) => { if (!l.length) asked.delete(host); }, () => asked.delete(host)); return ips;
}
async function viaWarp(host: string, port: number): Promise<Link> {
  let last: unknown = new Fail('site'); for (const ip of (isIp4(host) ? [host] : await warpNames(host)).slice(0, 3)) try { return await viaProxy(WARP, ip, port); } catch (e) { last = e; } throw last;
}
export async function open(o: Out, host: string, port: number): Promise<Link> {
  if (!PORTS.has(port) || !mayName(host) || !['direct', 'proxy', 'turn', 'warp'].includes(o.mode)) throw new Fail('site');
  return o.mode === 'direct' ? bare(host, port) : o.mode === 'proxy' ? viaProxy(o, host, port) : o.mode === 'warp' ? viaWarp(host, port) : viaTurn(o, host, port);
}
/** Joins the two ends; when one is gone, the other gets what is still on its way and then goes too. */
function join(a: Socket, b: Socket) {
  const end = (s: Socket) => { if (s.destroyed) return; s.end(); const t = setTimeout(() => s.destroy(), 20_000); s.once('close', () => clearTimeout(t)); };
  a.on('close', () => end(b)); b.on('close', () => end(a)); if (a.destroyed || b.destroyed) { a.destroy(); b.destroy(); return; } a.pipe(b); b.pipe(a);
}

// ---- does it work, and which address do sites see? ----
// Two services that answer with nothing but the caller's address. Plain HTTP: the answer is only shown in the panel.
const WHO: [string, string][] = [['checkip.amazonaws.com', '/'], ['icanhazip.com', '/']];
type Seen = { state: ExitState; ip?: string; ms?: number };
const bare = async (host: string, port: number): Promise<Link> => ({ s: await direct(host, port), first: Buffer.alloc(0) });
export async function check(o: Out): Promise<Seen> {
  if (o.mode === 'direct') return seen(bare);
  if (o.mode === 'warp') { const state = await holdWarp(); if (state) return { state }; }
  const [r, own] = await Promise.all([seen((h, p) => open(o, h, p)), seen(bare)]);
  return r.state === 'ok' && r.ip === own.ip ? { state: 'self', ip: r.ip } : r;
}
async function seen(dial: (host: string, port: number) => Promise<Link>): Promise<Seen> {
  let state: ExitState = 'site';
  for (const [host, path] of WHO) { const at = performance.now(); try {
    const { s, first } = await dial(host, 80), ms = Math.round(performance.now() - at);
    const text = await new Promise<string>((res) => { let b = first.toString('latin1'); const fin = () => { clearTimeout(t); s.destroy(); res(b); }, t = setTimeout(fin, 6000);
      s.on('data', (d) => { b += d.toString('latin1'); if (b.length > 8192 || /\r\n\r\n\s*\d+\.\d+\.\d+\.\d+\s/.test(b)) fin(); }); s.on('close', fin); s.on('end', fin); s.write(`GET ${path} HTTP/1.1\r\nHost: ${host}\r\nUser-Agent: curl/8\r\nConnection: close\r\n\r\n`); s.resume(); });
    const ip = text.split('\r\n\r\n').slice(1).join('\n').match(/(?:^|\s)(\d+\.\d+\.\d+\.\d+)(?:\s|$)/)?.[1]; if (ip && isIp4(ip)) return { state: 'ok', ip, ms };
  } catch (e) { state = e instanceof Fail ? e.state : 'silent'; if (state !== 'site') return { state }; } }
  return { state };
}

// ---- this end: SOCKS5 for the worker ----
function serve(o: Out, cleared: () => boolean, broken: () => void) {
  let n = 0;
  createServer((c) => {
    if (n >= MAX) return void c.destroy(); n++; c.on('close', () => n--); c.on('error', () => c.destroy()); c.setNoDelay(true);
    void (async () => { const r = reader(c); try {
      const [v, count] = await r.take(2), ways = await r.take(count); if (v !== 5) throw 0;
      // The worker's relay sends a login that only means something to Tor (it keeps rooms apart there); link previews send none.
      if (ways.includes(2)) { c.write(Buffer.from([5, 2])); const [, u] = await r.take(2); await r.take(u); await r.take((await r.take(1))[0]); c.write(Buffer.from([1, 0])); }
      else if (ways.includes(0)) c.write(Buffer.from([5, 0])); else throw 0;
      const [, cmd, , type] = await r.take(4), no = (code: number) => { r.done(); c.end(Buffer.from([5, code, 0, 1, 0, 0, 0, 0, 0, 0])); };
      if (cmd !== 1 || (type !== 1 && type !== 3)) return no(type === 4 ? 8 : 7);
      const host = type === 1 ? [...await r.take(4)].join('.') : (await r.take((await r.take(1))[0])).toString('latin1'), port = (await r.take(2)).readUInt16BE(0);
      const early = r.done(); if (!cleared()) { broken(); return no(2); }
      let l: Link; try { l = await open(o, host, port); } catch (e) { if (!(e instanceof Fail) || e.state !== 'site') broken(); return no(4); }
      if (c.destroyed) return void l.s.destroy();
      c.write(Buffer.concat([Buffer.from([5, 0, 0, 1, 0, 0, 0, 0, 0, 0]), l.first])); if (early.length) l.s.write(early); join(c, l.s);
    } catch { r.done(); c.destroy(); } })();
  }).on('error', (e) => { console.error('[exit]', e.message); process.exit(1); }).listen(1080, '0.0.0.0');
}

// ---- the far end, on the TURN machine ----
function far(file: string) {
  const at = () => { try { const s = statSync(file); return `${s.mtimeMs}:${s.size}`; } catch { return ''; } }, was = at();
  const { port, cert, key, token } = JSON.parse(readFileSync(file, 'utf8')) as { port: number; cert: string; key: string; token: string }, T = Buffer.from(token, 'hex'); if (T.length !== 32) throw new Error('bad token');
  setInterval(() => { if (at() !== was) process.exit(0); }, 3000);   // new keys, or switched off: start over
  let n = 0;
  createTls({ cert, key, minVersion: 'TLSv1.3' }, (c0) => {
    const c = c0 as unknown as Socket; if (n >= MAX) return void c.destroy(); n++; c.on('close', () => n--); c.on('error', () => c.destroy()); c.setNoDelay(true);
    void (async () => { const r = reader(c); try {
      if (!timingSafeEqual(await r.take(32), T)) throw 0;
      const h = await r.take(3), port = h.readUInt16BE(0), host = (await r.take(h[2])).toString('latin1'), early = r.done();
      let l: Link; try { if (!PORTS.has(port) || !mayName(host)) throw 0; l = await bare(host, port); } catch { return void c.end(Buffer.from([1])); }
      if (c.destroyed) return void l.s.destroy();
      c.write(Buffer.from([0])); if (early.length) l.s.write(early); join(c, l.s);
    } catch { r.done(); c.destroy(); } })();
  }).on('tlsClientError', () => {}).on('error', (e) => { console.error('[exit]', e.message); setTimeout(() => process.exit(1), 5000); }).listen(port, '0.0.0.0', () => console.log(`[exit] ready on ${port}`));
}

if (import.meta.main) {
  process.on('uncaughtException', (e) => console.error('[exit]', e.message)); process.on('unhandledRejection', (e) => console.error('[exit]', (e as Error)?.message));
  if (process.argv[2] === 'far') far(process.argv[3] || '/ops/turn/exit');
  else {
    // From agent.ts: the way as one line on stdin (it holds logins, so not in the environment or the arguments). Tells back on stdout.
    const o = JSON.parse(await new Response(Bun.stdin.stream()).text()) as Out, say = async () => { const r = await check(o); console.log(JSON.stringify(r)); return r; };
    if (process.argv[2] === 'check') { await say(); process.exit(0); }
    // Every few minutes while it works; as soon as a room runs into a dead proxy or machine; often until it is back.
    // Nothing leaves before the first check has shown that the way works and, unless it is Direct, that sites see another address than this server's; if that changes, open lines are cut.
    let t: ReturnType<typeof setTimeout> | undefined, last = 0, clear = false; const again = async () => { clearTimeout(t); t = undefined; last = Date.now(); const r = await say(); if (r.state === 'self' && clear) process.exit(0); if (r.state === 'ok') clear = true; t = setTimeout(again, r.state === 'ok' ? 180_000 : 10_000); };
    serve(o, () => clear, () => { if (t && Date.now() - last > 5000) void again(); }); void again();
  }
}
