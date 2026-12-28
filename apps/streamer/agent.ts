// Streaming engine agent: one stream.py per room, restarted on crash or viewport change.
// Control: one WebSocket from the backend (JSON {room, ...}); binary fallback frames go back as [room 36B][frame].
import { spawn, type ServerWebSocket } from 'bun';
import { spawn as nspawn, type ChildProcess } from 'node:child_process';
import { timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';

const SECRET = process.env.STREAMER_SECRET || '';
if (SECRET.length < 32) { console.error('[streamer] STREAMER_SECRET must be at least 32 chars'); process.exit(1); }
const same = (got: string | null) => { const a = Buffer.from(got ?? ''), b = Buffer.from(SECRET); return a.length === b.length && timingSafeEqual(a, b); };
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json' } });

/** Updates from the admin panel: this machine's own service (install.sh) writes the state; all we can do is ask. The API has the same in updates.ts. */
const machine = () => { if (!existsSync('/ops/state')) return null; let s: any = null; try { s = JSON.parse(readFileSync('/ops/state/state.json', 'utf8')); } catch { /* the service is off */ }
  return { state: s, alive: !!s && Date.now() / 1000 - s.at < 60, pending: existsSync('/ops/ask/update') }; };

// ---- the rooms' way out, when it isn't Tor (exit.ts) ----
// A process of its own, so a big download can't hold up what viewers do here. Off (the port closed) until the backend says otherwise,
// also after a restart; it asks every few seconds and tells again.
type Exit = { print: string; out: string; proc?: ReturnType<typeof spawn>; state?: any };
let exit: Exit | null = null;
const lines = async (s: ReadableStream<Uint8Array>, f: (l: string) => void) => { let b = ''; const d = new TextDecoder(); for await (const x of s as any) { b += d.decode(x, { stream: true }); const l = b.split('\n'); b = l.pop()!; for (const y of l) if (y.trim()) f(y); } };
function runExit(e: Exit) {
  if (exit !== e) return;
  e.proc = spawn(['bun', `${import.meta.dir}/exit.ts`], { stdin: Buffer.from(e.out), stdout: 'pipe', stderr: 'inherit', onExit: () => { e.state = undefined; if (exit === e) setTimeout(() => runExit(e), 1000); } });
  void lines(e.proc.stdout as ReadableStream<Uint8Array>, (l) => { try { e.state = JSON.parse(l); } catch { /* not ours */ } });
}
function setExit(b: any) { const old = exit; exit = b?.out && typeof b.print === 'string' ? { print: b.print, out: JSON.stringify(b.out) } : null; old?.proc?.kill();   // with it go the connections made the old way
  const next = exit; if (next) void Promise.resolve(old?.proc?.exited).then(() => runExit(next)); }
async function tryExit(b: any) {
  const p = spawn(['bun', `${import.meta.dir}/exit.ts`, 'check'], { stdin: Buffer.from(JSON.stringify(b.out)), stdout: 'pipe', stderr: 'ignore' }), t = setTimeout(() => p.kill(), 25_000);
  const text = await new Response(p.stdout).text(); clearTimeout(t); try { return JSON.parse(text); } catch { return { state: 'silent' }; }
}

type Cfg = { display: number; codec: 'h264' | 'vp8'; height: number; fps: number; viewW: number; viewH: number };
/** TURN values the backend sends; what it leaves out comes from this machine's own settings. */
type Turn = { urls?: string[]; secret?: string };
const turnOf = (x: any): Turn => ({ ...(Array.isArray(x?.urls) && x.urls.length && x.urls.every((u: unknown) => typeof u === 'string' && /^turns?:[^\s,]+$/.test(u)) ? { urls: x.urls } : {}), ...(typeof x?.secret === 'string' && x.secret ? { secret: x.secret } : {}) });
const turnNow = (t: Turn) => ({ urls: t.urls?.join(',') ?? process.env.TURN_URLS ?? '', secret: t.secret ?? process.env.TURN_SECRET ?? '' });
type Room = { turn: Turn; killAt?: number; healthySince?: number; spawnAt?: number; lastAdvance?: number; lastBeat?: number; frames?: number; timer?: ReturnType<typeof setTimeout>; id: string; cfg: Cfg; proc?: ChildProcess; restarts: number; stopping: boolean; info?: any; peers: Map<string, ServerWebSocket<unknown>>; socks: Set<ServerWebSocket<unknown>>; fb: Map<ServerWebSocket<unknown>, number> };
const rooms = new Map<string, Room>();
// Several backend replicas may each hold viewers of one room: per-peer messages go to the replica that
// added the peer, room-wide ones to every replica that spoke for the room.
const ctls = new Set<ServerWebSocket<unknown>>();
const send = (m: any) => {
  const r = rooms.get(m.room);
  const to = m.peer && r?.peers.get(m.peer) ? [r.peers.get(m.peer)!] : r && r.socks.size ? [...r.socks] : [...ctls];
  const s = JSON.stringify(m); for (const w of to) if (w.readyState === 1) w.send(s);
};

function launch(r: Room): boolean {
  if (r.stopping || rooms.get(r.id) !== r || r.proc) return !!r.proc;  // a restart timer that outlived its room, or a double launch
  const c = r.cfg;
  if (!existsSync(`/tmp/.X11-unix/X${c.display}`)) { send({ room: r.id, op: 'error', error: 'display missing' }); return false; }
  let p: ChildProcess;
  try { p = nspawn('python3', ['-u', 'stream.py'], {
    stdio: ['pipe', 'pipe', 'inherit', 'pipe'],
    env: { ...process.env, ROOM: r.id, DISPLAY: `:${c.display}`, PULSE_SERVER: `unix:/tmp/.X11-unix/pa-${c.display}/native`, CODEC: c.codec,
      HEIGHT: String(c.height), FPS: String(c.fps), VIEW_W: String(c.viewW), VIEW_H: String(c.viewH), FALLBACK_FD: '1', TURN_URLS: turnNow(r.turn).urls, TURN_SECRET: turnNow(r.turn).secret },
  }); } catch (e) { send({ room: r.id, op: 'error', error: 'stream start failed' }); return false; }
  console.log(`[streamer] ${r.id}: pipeline pid ${p.pid}`);
  r.proc = p; r.spawnAt = Date.now(); r.lastAdvance = 0; r.lastBeat = 0; r.frames = 0; r.killAt = 0; r.healthySince = 0; r.info = undefined;
  if (sumFb(r) > 0) toPy(r, { op: 'fallback', n: sumFb(r) });  // a fresh pipeline starts with its fallback valve shut
  let buf = '';
  p.stdout!.setEncoding('utf8').on('data', (d: string) => {
    if (r.proc !== p) return;  // a replaced child's leftovers must not touch the new one's state
    buf += d; let i;
    while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i); buf = buf.slice(i + 1); try { const m = JSON.parse(line);
      if (m.op === 'progress') { if (m.frames > (r.frames ?? 0)) { r.frames = m.frames; r.lastAdvance = Date.now(); } r.lastBeat = Date.now(); continue; }  // watchdog only, not for clients
      if (m.op === 'ready') r.info = m; send({ room: r.id, ...m }); } catch {} }
  });
  const head = Buffer.from(r.id); let pend = Buffer.alloc(0);
  (p.stdio[3] as any).on('data', (chunk: Buffer) => { // binary frames, re-framed one per message
    if (r.proc !== p) return;
    pend = pend.length ? Buffer.concat([pend, chunk]) : chunk;
    while (pend.length >= 4) { const n = pend.readUInt32BE(0);
      // Corrupt framing would otherwise wait forever for a giant packet: restart this pipeline instead.
      if (n < 9 || n > 8 << 20) { console.error(`[streamer] ${r.id}: bad frame length ${n}, restarting`); pend = Buffer.alloc(0); p.kill('SIGKILL'); return; }  // the exit handler counts it against the restart budget
      if (pend.length < 4 + n) break; const frame = pend.subarray(4, 4 + n); pend = pend.subarray(4 + n);
      let out: Buffer | null = null;
      for (const [w, n] of r.fb) if (n > 0 && w.readyState === 1 && w.getBufferedAmount() < 8_000_000) w.send(out ??= Buffer.concat([head, frame])); }
  });
  const gone = (code: number | null) => {
    if (r.proc !== p) return;  // once per child: 'error' (spawn failed) and 'exit' may both fire
    // 'error' can fire while the child still runs: kill it before forgetting it, or an orphan pipeline keeps
    // encoding the same display next to its replacement (seen as a second stream.py and WebRTC never connecting).
    if (p.exitCode === null && p.signalCode === null) { console.warn(`[streamer] ${r.id}: child error (${code}), killing pid ${p.pid}`); try { p.kill('SIGKILL'); } catch {} }
    r.proc = undefined;
    if (r.stopping) return;
    send({ room: r.id, op: 'restart', code });
    if (!existsSync(`/tmp/.X11-unix/X${r.cfg.display}`)) { send({ room: r.id, op: 'error', error: 'display missing' }); return; }
    if (++r.restarts > 5) { send({ room: r.id, op: 'error', error: 'stream failed repeatedly' }); return; }
    r.timer = setTimeout(() => { r.timer = undefined; if (!r.stopping && !r.proc) launch(r); }, Math.min(5000, 300 * r.restarts));
  };
  p.on('exit', gone); p.on('error', (e) => { console.warn(`[streamer] ${r.id}: child process error: ${e?.message ?? e}`); gone(-1); });
  return true;
}
const sumFb = (r: Room) => [...r.fb.values()].reduce((a, b) => a + b, 0);
const toPy = (r: Room, m: object) => { try { r.proc?.stdin?.write(JSON.stringify(m) + '\n'); } catch {} };
// One pending relaunch at most: a backoff timer from the old pipeline must not start a second process next to the new one.
function restart(r: Room) { clearTimeout(r.timer); const p = r.proc; r.proc = undefined; p?.kill('SIGKILL');  // keeps the failure budget: reconfiguring is not proof of health
 r.timer = setTimeout(() => { r.timer = undefined; if (!r.stopping && !r.proc) launch(r); }, 150); send({ room: r.id, op: 'restart', code: 0 }); }
function stop(id: string) { const r = rooms.get(id); if (!r) return false; r.stopping = true; clearTimeout(r.timer); r.proc?.kill('SIGKILL'); rooms.delete(id); return true; }

const clampCfg = (b: any, prev?: Cfg): Cfg => ({
  display: Number.isInteger(b.display) ? b.display : prev!.display,
  codec: (b.codec ?? prev?.codec) === 'vp8' ? 'vp8' : 'h264',
  height: [480, 720, 1080].includes(b.height) ? b.height : prev?.height ?? 720,
  fps: Math.max(15, Math.min(60, Number(b.fps ?? prev?.fps) || 30)),
  viewW: Math.max(320, Math.min(1920, Math.round((b.viewW ?? prev?.viewW ?? 1920) / 2) * 2)),
  viewH: Math.max(480, Math.min(1080, Math.round((b.viewH ?? prev?.viewH ?? 1080) / 2) * 2)),
});

let gpu: any = null;
async function gpuStats() {
  try { const p = spawn(['nvidia-smi', '--query-gpu=name,utilization.gpu,utilization.encoder,memory.used,memory.total', '--format=csv,noheader,nounits'], { stdout: 'pipe', stderr: 'ignore' });
    const t = (await new Response(p.stdout).text()).trim(); if (!t) return null; const [name, util, enc, mu, mt] = t.split(',').map((s) => s.trim());
    return { name, util: +util, encoder: +enc, memUsed: +mu, memTotal: +mt }; } catch { return null; }
}
setInterval(async () => { gpu = await gpuStats(); }, 10000);

Bun.serve({
  port: 9500, hostname: '0.0.0.0',
  async fetch(req, srv) {
    const u = new URL(req.url);
    // Without the secret only a sign of life: behind a tunnel anyone can ask, and the rest names the open rooms.
    if (u.pathname === '/health' && !same(req.headers.get('x-worker-secret'))) return json({ ok: true });
    if (u.pathname === '/health') return json({ ok: true, rooms: [...rooms.values()].map((r) => ({ room: r.id, ...r.cfg, encoder: r.info?.encoder, kbps: r.info?.kbps, running: !!r.proc, peers: r.peers.size, links: r.socks.size, fallback: sumFb(r),
      frames: r.proc ? r.frames ?? 0 : 0, frameAge: r.proc && r.lastAdvance ? Date.now() - r.lastAdvance : null,
      state: !r.proc ? (r.timer ? 'backoff' : 'failed') : r.killAt ? 'stalled' : !r.lastAdvance ? 'starting' : Date.now() - r.lastAdvance < 3000 ? 'healthy' : 'stalled' })), load: os.loadavg()[0], cpus: os.cpus().length, memFree: os.freemem(), memTotal: os.totalmem(), gpu, exit: exit && { print: exit.print, ...exit.state } });
    if (!same(req.headers.get('x-worker-secret'))) return json({ error: 'forbidden' }, 403);
    if (u.pathname === '/machine' && req.method === 'GET') return json({ machine: machine() });
    if (u.pathname === '/machine/update' && req.method === 'POST') { if (!machine()?.alive) return json({ error: 'updates are off' }, 409); writeFileSync('/ops/ask/update', ''); return json({ ok: true }); }
    if (u.pathname === '/exit' && req.method === 'PUT') { setExit(await req.json().catch(() => null)); return json({ ok: true }); }
    if (u.pathname === '/exit/check' && req.method === 'POST') return json(await tryExit(await req.json().catch(() => ({}))));
    if (u.pathname === '/ctl') return srv.upgrade(req) ? undefined : json({ error: 'ws only' }, 400);
    const m = u.pathname.match(/^\/sessions\/([0-9a-f-]{36})$/);
    if (m && req.method === 'PUT') {
      const b = await req.json().catch(() => ({}));
      const old = rooms.get(m[1]); if (old && b.turn) old.turn = turnOf(b.turn);
      if (old && !old.proc && old.timer) { old.cfg = clampCfg(b, old.cfg); return json({ ok: true, pending: true }); }  // a relaunch is already scheduled: keep budget and viewers
      if (old && !old.proc) stop(old.id);  // no pipeline and no retry pending (gave up, or display was gone): start over clean
      else if (old) { old.cfg = clampCfg(b, old.cfg); restart(old); return json({ ok: true, restarted: true }); }
      if (!Number.isInteger(b.display)) return json({ error: 'display required' }, 400);
      const r: Room = { id: m[1], cfg: clampCfg(b), turn: turnOf(b.turn), restarts: 0, stopping: false, peers: new Map(), socks: new Set(), fb: new Map() };
      rooms.set(r.id, r);
      if (!launch(r)) { stop(r.id); return json({ error: 'stream start failed' }, 503); }  // tell the backend the truth
      return json({ ok: true });
    }
    const tm = u.pathname.match(/^\/sessions\/([0-9a-f-]{36})\/turn$/);
    if (tm && req.method === 'PUT') { const r = rooms.get(tm[1]); if (!r) return json({ error: 'not found' }, 404);
      r.turn = turnOf(await req.json().catch(() => ({}))); toPy(r, { op: 'turn', ...turnNow(r.turn) }); return json({ ok: true }); }
    if (m && req.method === 'DELETE') return json({ stopped: stop(m[1]) });
    return json({ error: 'not found' }, 404);
  },
  websocket: {
    maxPayloadLength: 256 * 1024,
    idleTimeout: 60,   // Bun pings a quiet socket before this; Cloudflare drops one that is silent for 100 s
    open(ws) { ctls.add(ws); },
    close(ws) { ctls.delete(ws); for (const r of rooms.values()) { r.socks.delete(ws); for (const [p, w] of r.peers) if (w === ws) { r.peers.delete(p); toPy(r, { op: 'remove', peer: p }); } if (r.fb.delete(ws)) toPy(r, { op: 'fallback', n: sumFb(r) }); } },
    message(_ws, raw) {
      let m: any; try { m = JSON.parse(String(raw)); } catch { return; }
      const r = rooms.get(m.room); if (!r) return;
      r.socks.add(_ws);
      if (m.op === 'add') r.peers.set(m.peer, _ws); if (m.op === 'remove') r.peers.delete(m.peer);
      if (m.op === 'fallback') { r.fb.set(_ws, Math.max(0, Number(m.n) || 0)); m.n = sumFb(r); }
      const { room, ...rest } = m; toPy(r, rest);
    },
  },
});
process.on('SIGTERM', () => { for (const id of [...rooms.keys()]) stop(id); const e = exit; exit = null; e?.proc?.kill(); process.exit(0); });
console.log('[streamer] ready');

// Watchdog: a live python process is not a live stream. Kill (the exit handler relaunches) when no encoded frame came for
// 6 s after a 15 s startup grace, or the heartbeat itself stopped (blocked main loop). The restart budget only refills
// after a minute of steady frames, so a pipeline that never works still ends in 'stream failed repeatedly'.
setInterval(() => {
  const now = Date.now();
  for (const r of rooms.values()) {
    const p = r.proc; if (!p || r.stopping || !r.spawnAt) continue;
    if (r.killAt) { if (now - r.killAt > 5000) { p.kill('SIGKILL'); r.killAt = now; } continue; }  // killed, exit pending: retry, never disarm
    const flowing = !!r.lastAdvance && now - r.lastAdvance < 2500;
    r.healthySince = flowing ? r.healthySince || now : 0;
    if (r.restarts && r.healthySince && now - r.healthySince > 60_000) r.restarts = 0;  // a full steady minute refills the budget
    const since = r.lastAdvance || r.spawnAt; const grace = r.lastAdvance ? 6000 : 15000;
    const deaf = !!r.lastBeat && now - r.lastBeat > 6000;
    if (now - since > grace || deaf) { console.log(`[streamer] watchdog: ${r.id} stalled (${deaf ? 'no heartbeat' : 'no frames'}), restarting pipeline (pid ${p.pid})`); p.kill('SIGKILL'); r.killAt = now; }
  }
}, 1000);
