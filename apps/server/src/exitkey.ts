// The key pair of the TURN machine's exit: a self-signed certificate, made here because nothing on that machine could make one, and
// a token. The other end trusts exactly this certificate, so names and authorities play no part in it.
import { createSign, generateKeyPairSync, randomBytes } from 'node:crypto';

const tlv = (tag: number, ...parts: Uint8Array[]) => { const b = Buffer.concat(parts), n = b.length; return Buffer.concat([Buffer.from([tag, ...(n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255])]), b]); };
const seq = (...p: Uint8Array[]) => tlv(0x30, ...p), oid = (hex: string) => tlv(6, Buffer.from(hex, 'hex'));
const pem = (name: string, der: Uint8Array) => `-----BEGIN ${name}-----\n${Buffer.from(der).toString('base64').match(/.{1,64}/g)!.join('\n')}\n-----END ${name}-----\n`;
export type ExitKey = { cert: string; key: string; token: string };
export function mintExitKey(): ExitKey {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const name = seq(tlv(0x31, seq(oid('550403'), tlv(0x0c, Buffer.from('openparty-exit'))))), alg = seq(oid('2a8648ce3d040302')), time = (s: string) => tlv(0x18, Buffer.from(s));   // CN; ecdsa-with-SHA256
  const san = seq(oid('551d11'), tlv(4, seq(tlv(0x82, Buffer.from('openparty-exit'))))), ca = seq(oid('551d13'), tlv(1, Buffer.from([255])), tlv(4, seq(tlv(1, Buffer.from([255])))));   // it vouches for itself
  const serial = randomBytes(16); serial[0] = (serial[0] & 0x7f) | 1;
  const tbs = seq(tlv(0xa0, tlv(2, Buffer.from([2]))), tlv(2, serial), alg, name, seq(time('20250101000000Z'), time('20991231235959Z')), name, publicKey.export({ type: 'spki', format: 'der' }), tlv(0xa3, seq(ca, san)));
  const cert = seq(tbs, alg, tlv(3, Buffer.from([0]), createSign('sha256').update(tbs).sign(privateKey)));
  return { cert: pem('CERTIFICATE', cert), key: String(privateKey.export({ type: 'pkcs8', format: 'pem' })), token: randomBytes(32).toString('hex') };
}
