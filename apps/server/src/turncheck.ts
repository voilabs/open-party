// Asks a TURN address for a relay, as a viewer's browser would, to tell "nobody answers" from "the secret is wrong": after our
// credentials, a server with another secret answers 401 once more. Just enough of STUN/TURN (RFC 8489, 8656) for that.
import { createHash, createHmac, randomBytes } from 'node:crypto';
import dgram from 'node:dgram';
import net from 'node:net';
import tls from 'node:tls';

/** ok: gives a relay · secret: refuses our credentials · refused: answers something else · silent: no answer · skipped: only means something on the viewer's computer */
export type TurnState = 'ok' | 'secret' | 'refused' | 'silent' | 'skipped';
const COOKIE = 0x2112a442, WAIT = 3000;
const attr = (type: number, v: Buffer) => { const h = Buffer.alloc(4); h.writeUInt16BE(type, 0); h.writeUInt16BE(v.length, 2); return Buffer.concat([h, v, Buffer.alloc((4 - (v.length % 4)) % 4)]); };
function message(type: number, attrs: Buffer[], key?: Buffer) {
  const id = randomBytes(12), body = Buffer.concat(attrs), head = Buffer.alloc(8); head.writeUInt16BE(type, 0); head.writeUInt32BE(COOKIE, 4);
  head.writeUInt16BE(body.length + (key ? 24 : 0), 2); const m = Buffer.concat([head, id, body]);
  return { id, data: key ? Buffer.concat([m, attr(0x0008, createHmac('sha1', key).update(m).digest())]) : m };
}
function parse(m: Buffer) {
  const a = new Map<number, Buffer>();
  for (let i = 20; i + 4 <= m.length;) { const n = m.readUInt16BE(i + 2); if (!a.has(m.readUInt16BE(i))) a.set(m.readUInt16BE(i), m.subarray(i + 4, i + 4 + n)); i += 4 + n + ((4 - (n % 4)) % 4); }
  const e = a.get(0x0009); return { type: m.readUInt16BE(0), error: e && e.length >= 4 ? e[2] * 100 + e[3] : 0, realm: a.get(0x0014), nonce: a.get(0x0015) };
}
type Wire = { send: (m: { id: Buffer; data: Buffer }) => Promise<Buffer>; close: () => void };
async function connect(host: string, port: number, tcp: boolean, secure: boolean): Promise<Wire> {
  let got: (b: Buffer) => void = () => {}, fail: (e: Error) => void = () => {}, write: (b: Buffer) => void, close: () => void;
  if (tcp) {
    let buf = Buffer.alloc(0);
    const s = await new Promise<net.Socket>((ok, no) => { const c: net.Socket = secure ? tls.connect({ host, port, servername: net.isIP(host) ? undefined : host }, () => ok(c)) : net.connect({ host, port }, () => ok(c)); c.on('error', (e) => { no(e); fail(e); }); setTimeout(() => { no(new Error('timeout')); }, WAIT); c.on('close', () => no(new Error('closed'))); });
    s.on('data', (d: Buffer) => { buf = Buffer.concat([buf, d]); while (buf.length >= 20 && buf.length >= 20 + buf.readUInt16BE(2)) { const n = 20 + buf.readUInt16BE(2); got(buf.subarray(0, n)); buf = buf.subarray(n); } });
    write = (b) => s.write(b); close = () => s.destroy();
  } else {
    const s = dgram.createSocket(net.isIPv6(host) ? 'udp6' : 'udp4'); s.on('message', (d) => got(d)); s.on('error', (e) => fail(e));
    write = (b) => s.send(b, port, host, (e) => { if (e) fail(e); }); close = () => s.close();
  }
  return { close, send: (m) => new Promise((ok, no) => { fail = no; write(m.data);
    const again = tcp ? undefined : setInterval(() => write(m.data), 700), end = setTimeout(() => { clearInterval(again); no(new Error('timeout')); }, WAIT);   // UDP may lose one
    got = (b) => { if (b.length < 20 || !b.subarray(8, 20).equals(m.id)) return; clearInterval(again); clearTimeout(end); ok(b); }; const f = fail; fail = (e) => { clearInterval(again); clearTimeout(end); f(e); }; }) };
}
export async function checkTurn(url: string, username: string, credential: string): Promise<TurnState> {
  const u = /^(turns?):(\[[^\]]+\]|[^:?]+)(?::(\d+))?(?:\?transport=(udp|tcp))?$/i.exec(url); if (!u) return 'silent';
  const secure = u[1].toLowerCase() === 'turns', host = u[2].replace(/^\[|\]$/g, ''); if (/^(localhost|127\..*|::1|.*\.localhost)$/i.test(host)) return 'skipped';
  let w: Wire | null = null;
  try {
    w = await connect(host, Number(u[3] ?? (secure ? 5349 : 3478)), secure || u[4]?.toLowerCase() === 'tcp', secure);
    const relay = attr(0x0019, Buffer.from([17, 0, 0, 0])), first = parse(await w.send(message(0x0003, [relay])));
    if (first.error !== 401 || !first.realm || !first.nonce) return 'refused';
    const key = createHash('md5').update(`${username}:${first.realm}:${credential}`).digest(), me = [attr(0x0006, Buffer.from(username)), attr(0x0014, first.realm), attr(0x0015, first.nonce)];
    const r = parse(await w.send(message(0x0003, [relay, ...me], key)));
    if (r.type !== 0x0103) return r.error === 401 ? 'secret' : 'refused';
    await w.send(message(0x0004, [attr(0x000d, Buffer.alloc(4)), ...me], key)).catch(() => {});   // give the relay back
    return 'ok';
  } catch { return 'silent'; } finally { try { w?.close(); } catch { /* already closed */ } }
}
