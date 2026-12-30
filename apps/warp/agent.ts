// The rooms' way out through Cloudflare WARP, for the streamer next to it (exit.ts, the only one that can reach this).
// Asleep until it is asked for: PUT /hold {terms:true} keeps it on for ten minutes, and the streamer asks again as long as the panel
// says WARP. `terms` is the administrator's yes to Cloudflare's terms; without it nothing is downloaded, registered or started.
//   1080  SOCKS5, handed on to Cloudflare's program (it listens on this machine's own address only)
//   1081  this small service
import { spawn } from 'bun';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';

const DATA = '/data', APP = `${DATA}/client`, PORT = 40000, HOLD_MS = 600_000, WEEK = 7 * 86_400_000, wait = (ms: number) => Bun.sleep(ms);
type State = 'off' | 'download' | 'setup' | 'ready' | 'failed';
let state: State = 'off', why = '', until = 0, svc: ReturnType<typeof spawn> | null = null, busy = false;
const env = { PATH: `${APP}/usr/bin:${APP}/bin:/usr/bin:/bin`, HOME: '/tmp' };
const set = (s: State, w = '') => { if (s !== state || w !== why) console.log(`[warp] ${s}${w ? `: ${w}` : ''}`); state = s; why = w; };

async function run(cmd: string[], ms: number, cwd?: string) {
  const p = spawn(cmd, { env, cwd, stdin: 'ignore', stdout: 'pipe', stderr: 'pipe' }), t = setTimeout(() => p.kill('SIGKILL'), ms);
  const [o, e] = await Promise.all([new Response(p.stdout).text(), new Response(p.stderr).text()]); const code = await p.exited; clearTimeout(t); return { ok: code === 0, text: `${o}\n${e}`.trim() };
}
/** Cloudflare's program, straight from its package server; apt checks the signature. Renewed when it is a week old. */
async function client() {
  const have = existsSync(`${APP}/ok`); if (have && Date.now() - statSync(`${APP}/ok`).mtimeMs < WEEK) return;
  const dir = `${DATA}/new`, apt = `${dir}/apt`; rmSync(dir, { recursive: true, force: true }); mkdirSync(`${apt}/lists/partial`, { recursive: true }); mkdirSync(`${apt}/archives/partial`, { recursive: true });
  const o = ['-o', 'Dir::Etc::SourceList=/etc/apt/warp.list', '-o', 'Dir::Etc::SourceParts=/dev/null', '-o', `Dir::State::Lists=${apt}/lists`, '-o', `Dir::Cache=${apt}`, '-o', 'Debug::NoLocking=1'];
  try {
    for (const c of [['update'], ['download', 'cloudflare-warp']]) { const r = await run(['apt-get', ...o, ...c], 240_000, dir); if (!r.ok) throw new Error(`apt-get ${c[0]}: ${r.text.slice(-300)}`); }
    const deb = readdirSync(dir).find((f) => f.endsWith('.deb')); if (!deb) throw new Error('nothing was downloaded');
    // Only the two programs: the package also carries a desktop app.
    const x = await run(['sh', '-c', `dpkg-deb --fsys-tarfile "${deb}" | tar -x --no-same-owner --wildcards -C "$PWD" "./bin/warp-svc" "./bin/warp-cli" 2>&1 || dpkg-deb --fsys-tarfile "${deb}" | tar -x --no-same-owner -C "$PWD" ./usr/bin/warp-svc ./usr/bin/warp-cli`], 60_000, dir); if (!x.ok) throw new Error(`unpacking: ${x.text.slice(-300)}`);
    rmSync(apt, { recursive: true, force: true }); rmSync(`${dir}/${deb}`); writeFileSync(`${dir}/ok`, deb); rmSync(APP, { recursive: true, force: true }); renameSync(dir, APP);
  } catch (e) { rmSync(dir, { recursive: true, force: true }); if (!have) throw e; console.warn('[warp] kept the version it has:', (e as Error).message); }
}
const cli = (...a: string[]) => run(['warp-cli', '--accept-tos', ...a], 20_000);

/** Brings it up and keeps it up while it is held. Only called once the terms are accepted. */
async function keep() {
  if (busy) return; busy = true;
  try {
    while (Date.now() < until) {
      try {
        if (state !== 'ready') set('download'); await client(); if (state !== 'ready') set('setup');
        mkdirSync(`${DATA}/state`, { recursive: true }); mkdirSync('/tmp/run', { recursive: true });
        if (!svc) { const p = svc = spawn(['warp-svc'], { env, stdin: 'ignore', stdout: 'ignore', stderr: 'ignore' }); p.exited.then(() => { if (svc === p) svc = null; }); await wait(1500); }
        // Registered once; the registration stays in the volume.
        let r = await cli('registration', 'show'); if (!r.ok || /missing|no registration/i.test(r.text)) { r = await cli('registration', 'new'); if (!r.ok) throw new Error(`registration: ${r.text.slice(-300)}`); }
        for (const c of [['mode', 'proxy'], ['proxy', 'port', String(PORT)], ['connect']]) { r = await cli(...c); if (!r.ok) throw new Error(`${c[0]}: ${r.text.slice(-300)}`); }
        for (let n = 0; ; n++) { r = await cli('status'); if (/\bconnected\b/i.test(r.text)) break; if (n > 20) throw new Error(`status: ${r.text.slice(0, 300)}`); await wait(1000); }
        set('ready'); while (svc && Date.now() < until) { await wait(5000); if (!/\bconnected\b/i.test((await cli('status')).text)) break; }
        if (Date.now() < until) set('setup', 'the connection was lost');
      } catch (e) { set('failed', (e as Error).message); await wait(10_000); }
    }
  } finally { svc?.kill(); svc = null; set('off'); busy = false; }
}

createServer((c) => {
  c.on('error', () => c.destroy()); if (state !== 'ready') return void c.destroy();
  const u = connect(PORT, '127.0.0.1'); u.on('error', () => c.destroy()); c.on('close', () => u.destroy()); u.on('close', () => c.end()); c.setNoDelay(true); u.setNoDelay(true); c.pipe(u); u.pipe(c);
}).listen(1080, '0.0.0.0');
Bun.serve({ port: 1081, async fetch(req) {
  if (req.method === 'PUT' && new URL(req.url).pathname === '/hold') {
    const b = await req.json().catch(() => null) as { terms?: boolean } | null; if (b?.terms !== true) return Response.json({ error: 'terms' }, { status: 403 });
    until = Date.now() + HOLD_MS; void keep();
  }
  return Response.json({ state, why });
} });
process.on('SIGTERM', () => { svc?.kill(); process.exit(0); });
console.log(`[warp] ready to be asked${existsSync(`${APP}/ok`) ? `, has ${readFileSync(`${APP}/ok`, 'utf8')}` : ''}`);
