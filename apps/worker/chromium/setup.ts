// Build time: packs our two extensions for Chromium and finishes its policies. With developer tools off it takes no extension
// from a folder, only a signed package a policy asks for; the key is made here and thrown away, an extension's id comes from it.
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
const [src, root, out] = process.argv.slice(2), p = await Bun.file(src).json();
const varint = (n: number) => { const b: number[] = []; for (; n > 127; n = Math.floor(n / 128)) b.push((n % 128) | 128); return Buffer.from([...b, n]); };
const field = (n: number, body: Buffer) => Buffer.concat([varint(n * 8 + 2), varint(body.length), body]);
const u32 = (n: number) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
let apps = '';
async function pack(name: string) {
  if (Bun.spawnSync(['zip', '-qr', `/tmp/${name}.zip`, '.'], { cwd: `${root}/${name}` }).exitCode) throw new Error(`zip ${name}`);
  const zip = Buffer.from(await Bun.file(`/tmp/${name}.zip`).arrayBuffer()), { version } = await Bun.file(`${root}/${name}/manifest.json`).json();
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 }), pub = publicKey.export({ type: 'spki', format: 'der' }), hash = createHash('sha256').update(pub).digest();
  const signed = field(1, hash.subarray(0, 16)), sig = sign('sha256', Buffer.concat([Buffer.from('CRX3 SignedData\0'), u32(signed.length), signed, zip]), privateKey);
  const head = Buffer.concat([field(2, Buffer.concat([field(1, pub), field(2, sig)])), field(10000, signed)]);
  await Bun.write(`${root}/${name}.crx`, Buffer.concat([Buffer.from('Cr24'), u32(3), u32(head.length), head, zip]));
  const id = [...hash.toString('hex').slice(0, 32)].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');
  apps += `<app appid="${id}"><updatecheck codebase="file://${root}/${name}.crx" version="${version}"/></app>`; return id;
}
const newtab = await pack('newtab'), ubol = await pack('ubol');
await Bun.write(`${root}/update.xml`, `<?xml version="1.0"?><gupdate xmlns="http://www.google.com/update2/response" protocol="2.0">${apps}</gupdate>`);
await Bun.write(`${root}/newtab-id`, newtab);
p.ExtensionInstallForcelist = [newtab, ubol].map((id) => `${id};file://${root}/update.xml`); p.URLAllowlist.push(`chrome-extension://${newtab}/*`);
p['3rdparty'] = { extensions: { [ubol]: { defaultFiltering: 'optimal', rulesets: ['+default', '+annoyances-cookies', '+annoyances-overlays'], disableFirstRunPage: true } } };
await Bun.write(out, JSON.stringify(p));
