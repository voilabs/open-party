// The room browser's only way out: a SOCKS5 relay per room, in front of Tor (or the streamer's exit.ts, when the admin panel says so)
// or, while the owner lends it, in front of the owner's own internet connection (the desktop app at the far end of a tunnel).
import { connect, createServer, type Server, type Socket } from 'node:net';
import type { ServerWebSocket } from 'bun';

/**
 * Per-room SOCKS5 relay in front of the shared Tor client. Tor runs with IsolateSOCKSAuth, so streams with different
 * SOCKS credentials never share a circuit. Firefox ESR sends no credentials (one circuit set per room); any it did send are prefixed with a
 * room namespace, so the same site opened in two rooms still gets two circuits. Rotating the namespace = new circuits
 * for new connections ("Yeni Tor devresi"), cookies untouched.
 */
export type Relay = { clients: number; port: number; ns: string; srv: Server; socks: Set<Socket>; close(): void;
  /** The owner's own connection, while it is lent to the room. Every connection then goes through it, none through Tor. */
  home: Tunnel | null;
  /** The lent connection dropped by itself: nothing leaves until this time, so the room's sites do not flip to Tor and back. */
  heldUntil: number;
  /** A browser started for a room whose owner lends a connection: what it opens waits here for the tunnel, so nothing goes
   *  through Tor first. Null once the tunnel is there, or when it did not come in time. */
  waiting: Set<() => void> | null };
/** `ip`: where it was last seen answering, so not every connection has to ask for the name. */
export type Way = { host: string; port: number; ip?: string };
const RELAY_MAX_CONN = 256;
const WAIT_MS = 60_000;
export function startRelay(way: () => Way, expectHome = false): Promise<Relay> {
  const r = { ns: crypto.randomUUID(), port: 0, clients: 0, socks: new Set<Socket>(), home: null, heldUntil: 0, waiting: expectHome ? new Set() : null } as Relay;
  const late = expectHome ? setTimeout(() => letGo(r), WAIT_MS) : undefined;
  const track = (x: Socket) => { r.socks.add(x); x.on('close', () => r.socks.delete(x)); };
  r.close = () => { clearTimeout(late); r.waiting = null; r.home?.close(); r.home = null; try { r.srv.close(); } catch {} for (const x of r.socks) x.destroy(); r.socks.clear(); };
  r.srv = createServer((c: Socket) => {
    if (r.clients >= RELAY_MAX_CONN) return void c.destroy();
    track(c); r.clients++; c.on('close', () => r.clients--);
    let buf = Buffer.alloc(0), stage = 0, user = '', pass = '';
    const bye = () => c.destroy();
    c.on('error', bye);
    let deadline = setTimeout(bye, 10_000);  // the whole handshake (both sides) must finish in 10 s
    c.on('close', () => clearTimeout(deadline));
    const onData = (d: Buffer) => {
      buf = Buffer.concat([buf, d]);
      if (stage === 0) {
        if (buf.length < 2 || buf.length < 2 + buf[1]) return; if (buf[0] !== 5) return bye();
        const m = [...buf.subarray(2, 2 + buf[1])]; buf = buf.subarray(2 + buf[1]);
        if (m.includes(2)) { c.write(Buffer.from([5, 2])); stage = 1; } else if (m.includes(0)) { c.write(Buffer.from([5, 0])); stage = 2; } else return void c.end(Buffer.from([5, 0xff]));
      }
      if (stage === 1) {
        if (buf.length < 2) return; if (buf[0] !== 1) return bye(); const ul = buf[1]; if (buf.length < 3 + ul) return; const pl = buf[2 + ul]; if (buf.length < 3 + ul + pl) return;
        user = buf.subarray(2, 2 + ul).toString('latin1'); pass = buf.subarray(3 + ul, 3 + ul + pl).toString('latin1'); buf = buf.subarray(3 + ul + pl);
        c.write(Buffer.from([1, 0])); stage = 2;
      }
      if (stage === 2) { stage = 3; c.off('data', onData); c.pause(); up(); }
    };
    c.on('data', onData);
    const up = () => {
      if (r.waiting) {
        clearTimeout(deadline); const go = () => { deadline = setTimeout(bye, 10_000); up(); };
        r.waiting.add(go); c.on('close', () => r.waiting?.delete(go)); return;
      }
      if (r.home) return viaHome(r.home);
      if (Date.now() < r.heldUntil) return bye();
      const w = way(), u = connect({ host: w.ip ?? w.host, port: w.port, family: 4 }); track(u); let ub = Buffer.alloc(0), us = 0;
      u.on('error', () => { u.destroy(); bye(); }); c.on('close', () => u.destroy()); u.on('close', () => { if (us < 2) return bye(); c.end(); const t = setTimeout(bye, 20_000); c.once('close', () => clearTimeout(t)); });  // the last bytes still reach the browser
      u.on('connect', () => u.write(Buffer.from([5, 1, 2])));
      const onUp = (d: Buffer) => {
        ub = Buffer.concat([ub, d]);
        if (us === 0) { if (ub.length < 2) return; if (ub[0] !== 5 || ub[1] !== 2) return u.destroy(); ub = ub.subarray(2);
          // Fixed-length digest of (room namespace, original credentials): distinct inputs never collapse by truncation.
          const h = (x: string) => new Bun.CryptoHasher('sha256').update(x).digest('hex');
          const U = Buffer.from(h(`${r.ns}\0${user.length}:${user}`)), P = Buffer.from(h(`${r.ns}\0${pass.length}:${pass}`));
          u.write(Buffer.concat([Buffer.from([1, U.length]), U, Buffer.from([P.length]), P])); us = 1; }
        if (us === 1) { if (ub.length < 2) return; if (ub[0] !== 1 || ub[1] !== 0) return u.destroy(); ub = ub.subarray(2); us = 2;
          clearTimeout(deadline); u.off('data', onUp); if (buf.length) u.write(buf); if (ub.length) c.write(ub); c.pipe(u); u.pipe(c); c.resume(); }
      };
      u.on('data', onUp);
    };
    // Through the owner's computer: read where the browser wants to go, then hand the stream to the tunnel.
    const viaHome = (t: Tunnel) => {
      const read = (d?: Buffer) => {
        if (d) buf = Buffer.concat([buf, d]);
        const q = socksTarget(buf); if (q === null) return;  // more to come
        c.off('data', read); c.pause();
        const no = (code: number) => { clearTimeout(deadline); c.end(Buffer.from([5, code, 0, 1, 0, 0, 0, 0, 0, 0])); };
        if (q === false) return no(8);
        const first = buf.subarray(q.used); buf = Buffer.alloc(0);
        t.open(q.host, q.port, c, () => { clearTimeout(deadline); c.write(Buffer.from([5, 0, 0, 1, 0, 0, 0, 0, 0, 0])); return first; }, () => no(4));
      };
      c.on('data', read); c.resume(); read();
    };
  });
  return new Promise((res, rej) => { r.srv.once('error', rej); r.srv.listen(0, '127.0.0.1', () => { r.srv.off('error', rej); r.srv.on('error', (e) => console.warn('[relay]', e.message)); r.port = (r.srv.address() as any).port; res(r); }); });
}

/** The SOCKS5 request at the start of `b`: null = not all here yet, false = not something we carry (IPv6, UDP, BIND). */
export function socksTarget(b: Buffer): null | false | { host: string; port: number; used: number } {
  if (b.length < 5) return null; if (b[0] !== 5 || b[1] !== 1) return false;
  const n = b[3] === 1 ? 4 : b[3] === 3 ? 1 + b[4] : 0; if (!n) return false;
  if (b.length < 6 + n) return null;
  const host = b[3] === 1 ? [...b.subarray(4, 8)].join('.') : b.subarray(5, 4 + n).toString('latin1');
  return /^[a-z0-9._-]{1,253}$/i.test(host) ? { host, port: b.readUInt16BE(4 + n), used: 6 + n } : false;
}

// ---- the tunnel ----
// One WebSocket carries every connection of the room. A binary message is [type u8][stream u32][payload]:
//   1 OPEN "host:port" (to the computer)   2 OPENED   3 DATA   4 CLOSE   5 CREDIT u32 (bytes the other side may send on)
// A side sends at most its credit per stream, so one slow download can neither fill memory nor hold up the others.
const OPEN = 1, OPENED = 2, DATA = 3, CLOSE = 4, CREDIT = 5;
/** Credit at the start: down to the browser, and up from it (small: a home upload is slow, and what waits is held in memory). */
export const DOWN = 256 * 1024, UP = 64 * 1024;
const CHUNK = 16 * 1024;
/** What a home connection is used for: web pages. No mail, no remote desktops, no file shares. */
export const PORTS = new Set([80, 443, 8080, 8443]);
type Stream = { c: Socket; credit: number; owed: number; up: boolean; wait: Buffer[]; opened: () => Buffer; refused: () => void };
export type TunnelData = { relay: Relay; tunnel: Tunnel; over?: boolean };

export class Tunnel {
  private next = 1; private dead = false;
  streams = new Map<number, Stream>();
  constructor(private out: (b: Buffer) => boolean, private kill: () => void) {}
  private send(type: number, id: number, body: Uint8Array = Buffer.alloc(0)) {
    const h = Buffer.alloc(5); h[0] = type; h.writeUInt32BE(id, 1);
    if (!this.dead && !this.out(Buffer.concat([h, body]))) this.kill();  // a lost message would tear a stream: better none
  }
  open(host: string, port: number, c: Socket, opened: () => Buffer, refused: () => void) {
    if (this.dead || !PORTS.has(port)) return refused();
    const id = this.next++; this.next = this.next > 0xfffffff0 ? 1 : this.next;
    this.streams.set(id, { c, credit: UP, owed: 0, up: false, wait: [], opened, refused });
    c.on('close', () => { if (this.streams.delete(id)) this.send(CLOSE, id); });
    this.send(OPEN, id, Buffer.from(`${host}:${port}`));
  }
  /** Sends what the credit allows; the browser is read again only once all of it is out. */
  private pump(id: number, s: Stream) {
    while (s.wait.length && s.credit > 0) {
      const b = s.wait[0], n = Math.min(b.length, s.credit, CHUNK);
      this.send(DATA, id, b.subarray(0, n)); s.credit -= n;
      if (n === b.length) s.wait.shift(); else s.wait[0] = b.subarray(n);
    }
    if (s.wait.length) s.c.pause(); else s.c.resume();
  }
  message(m: Buffer) {
    if (m.length < 5) return; const id = m.readUInt32BE(1), body = m.subarray(5), s = this.streams.get(id); if (!s) return;
    if (m[0] === OPENED && !s.up) {
      s.up = true; const first = s.opened(); if (first.length) s.wait.push(first);
      s.c.on('data', (d: Buffer) => { s.wait.push(d); this.pump(id, s); }); this.pump(id, s);
    } else if (m[0] === DATA && s.up) {
      s.c.write(Buffer.from(body), () => { s.owed += body.length; if (s.owed >= DOWN / 4 && this.streams.has(id)) { const n = Buffer.alloc(4); n.writeUInt32BE(s.owed); s.owed = 0; this.send(CREDIT, id, n); } });
    } else if (m[0] === CLOSE) { this.streams.delete(id); if (s.up) s.c.end(); else s.refused(); }
    else if (m[0] === CREDIT && body.length === 4) { s.credit += body.readUInt32BE(0); this.pump(id, s); }
  }
  close() { this.dead = true; for (const s of this.streams.values()) s.c.destroy(); this.streams.clear(); }
}

/** How the backend says the owner took the connection back; any other end means it dropped. It says 'bye' and this
 *  side closes: a close sent right after traffic loses its code (Bun's client; 1006 arrives instead). */
export const TAKEN_BACK = 4000;
const HOLD_MS = 20_000;
export function attachTunnel(req: Request, srv: { upgrade(r: Request, o: { data: TunnelData }): boolean }, relay: Relay) {
  return srv.upgrade(req, { data: { relay, tunnel: null as unknown as Tunnel } }) ? undefined : new Response('websocket only', { status: 400 });
}
/** The wait is over: what the browser asked for meanwhile goes the way the room now has. */
const letGo = (r: Relay) => { const w = r.waiting; r.waiting = null; for (const go of w ?? []) go(); };
/** Connections made the other way are cut, so nothing keeps using the old route after a switch. */
export const cut = (r: Relay) => { for (const x of r.socks) x.destroy(); };
export const tunnelSocket = {
  maxPayloadLength: 128 * 1024, backpressureLimit: 32 * 1024 * 1024, idleTimeout: 60,
  open(ws: ServerWebSocket<TunnelData>) {
    const r = ws.data.relay, old = r.home;
    ws.data.tunnel = new Tunnel((b) => ws.send(b) !== 0, () => ws.close(1011, 'overflow'));
    r.home = ws.data.tunnel; r.heldUntil = 0; old?.close();
    if (r.waiting) letGo(r); else cut(r);
  },
  message(ws: ServerWebSocket<TunnelData>, m: string | Buffer) { if (typeof m !== 'string') ws.data.tunnel.message(m); else if (m === 'bye') { ws.data.over = true; ws.close(1000, 'bye'); } },
  close(ws: ServerWebSocket<TunnelData>, code: number) {
    const r = ws.data.relay; ws.data.tunnel.close(); if (r.home !== ws.data.tunnel) return;  // a newer one took over
    r.home = null; r.heldUntil = ws.data.over || code === TAKEN_BACK ? 0 : Date.now() + HOLD_MS; cut(r);
  },
};
