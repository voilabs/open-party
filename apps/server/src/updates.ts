// Updating the machines from the admin panel. Nothing here touches Docker: each machine has a small service of its own (install.sh,
// "updates from the admin panel") that runs `openparty update` when a file appears in ops/ask, and reports in ops/state. This
// machine's are mounted here; a streaming server's are reached through its agent; a TURN machine reports, and is asked, when it
// comes for its secrets (turn.ts). Installs without the service (Dokploy, a
// plain compose file) have no /ops, and the page says so.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { redis } from './redis';
import { askTurnUpdate, turnUpdates } from './turn';
import { health, listWorkers, workerApi } from './workers';

export class UpdateError extends Error { constructor(public status: number, msg: string) { super(msg); } }
type State = { id: string; at: number; phase: 'idle' | 'working' | 'done' | 'failed'; step: string; revision: string; created: string; built: boolean; error: string };
type Machine = { state: State | null; alive: boolean; pending: boolean };
type Version = { revision: string; created: string };

function own(): Machine | null {
  if (!existsSync('/ops/state')) return null;
  let s: State | null = null; try { s = JSON.parse(readFileSync('/ops/state/state.json', 'utf8')); } catch { /* the service is off */ }
  return { state: s, alive: !!s && Date.now() / 1000 - s.at < 60, pending: existsSync('/ops/ask/update') };
}

// ---------- the newest version: the labels of the image `openparty update` would download ----------
const IMAGES = process.env.OP_IMAGES || 'ghcr.io/voilabs/open-party', TAG = process.env.OP_VERSION || 'latest';
const TYPES = ['application/vnd.oci.image.index.v1+json', 'application/vnd.docker.distribution.manifest.list.v2+json', 'application/vnd.oci.image.manifest.v1+json', 'application/vnd.docker.distribution.manifest.v2+json'].join(', ');
async function registry(): Promise<Version | null> {
  const [host, ...rest] = `${IMAGES}-backend`.split('/'); if (!/[.:]/.test(host)) return null;  // built here: there is no registry to ask
  const base = `https://${host}/v2/${rest.join('/')}`; let token = '';
  const get = async (path: string): Promise<any> => {
    const ask = () => fetch(base + path, { headers: { accept: TYPES, ...(token ? { authorization: `Bearer ${token}` } : {}) }, signal: AbortSignal.timeout(8000) });
    let r = await ask();
    if (r.status === 401 && !token) { const h = r.headers.get('www-authenticate') ?? '', of = (k: string) => h.match(new RegExp(`${k}="([^"]*)"`))?.[1] ?? '';
      if (!of('realm').startsWith('https://')) throw new Error('no way to sign in to the registry');
      const a: any = await (await fetch(`${of('realm')}?service=${encodeURIComponent(of('service'))}&scope=${encodeURIComponent(of('scope'))}`, { signal: AbortSignal.timeout(8000) })).json();
      token = a.token ?? ''; r = await ask(); }
    if (!r.ok) throw new Error(`the registry answered ${r.status}`); return r.json();
  };
  let m = await get(`/manifests/${encodeURIComponent(TAG)}`);
  if (m.manifests) m = await get(`/manifests/${(m.manifests.find((x: any) => x.platform?.os === 'linux' && x.platform?.architecture === 'amd64') ?? m.manifests[0]).digest}`);
  const l = (await get(`/blobs/${m.config.digest}`)).config?.Labels ?? {}, revision = String(l['org.opencontainers.image.revision'] ?? '');
  return revision ? { revision, created: String(l['org.opencontainers.image.created'] ?? '') } : null;
}
const KEY = 'ow:update:latest';
/** Looked up at most every ten minutes, or when someone presses the button; a failure is remembered for a minute. */
async function latest(fresh: boolean): Promise<Version | null> {
  if (!fresh) { const c = await redis.get(KEY); if (c) return JSON.parse(c); }
  let v: Version | null = null; try { v = await registry(); } catch (e) { console.warn('[updates]', (e as Error).message); }
  await redis.set(KEY, JSON.stringify(v), 'EX', v ? 600 : 60); return v;
}

// ---------- the panel ----------
const asked = (id: string) => `ow:update:asked:${id}`;   // a machine that is restarting cannot answer: remember that we asked
export async function updatesAdmin(check = false) {
  const me = own(), list = (await listWorkers()).filter((w) => w.enabled);
  const [newest, relays, far] = await Promise.all([latest(check), turnUpdates(), Promise.all(list.map(async (w) => {
    // A server from before this feature answers "not found": it is there, but has to be updated by hand once.
    const [m, h, was] = await Promise.all([workerApi.machine(w).then((x: Machine | null) => ({ up: true, m: x }), (e) => ({ up: (e as Error).message === 'not found', m: null })), health(w.id), redis.get(asked(w.id))]);
    return { id: w.id, up: m.up, m: m.m, live: h?.live ?? 0, asked: !!was };
  }))]);
  // Streaming servers on this very machine are updated together with it.
  const here = far.filter((f) => f.m?.state && f.m.state.id === me?.state?.id);
  const row = (id: string, m: Machine | null, up: boolean, live: number, was: boolean, names: string[] = []) => ({
    id, names, live, up, asked: was, supported: !!m, alive: !!m?.alive, pending: !!m?.pending, phase: m?.state?.phase ?? 'idle', step: m?.state?.step ?? '', error: m?.state?.error ?? '', built: !!m?.state?.built,
    version: m?.state?.revision ? { revision: m.state.revision, created: m.state.created } : null });
  // A TURN server on one of those machines is updated together with it, too.
  const known = new Set([me?.state?.id, ...far.map((f) => f.m?.state?.id)]), turn = relays.filter((m) => !known.has(m.id)).map((m) => ({ id: `turn:${m.id}`, name: m.name, turn: true, names: [] as string[], live: 0, up: m.alive, asked: false, supported: !!m.up, alive: m.alive && !!m.up, pending: m.pending,
    phase: m.up?.phase ?? 'idle', step: m.up?.step ?? '', error: m.up?.error ?? '', built: false, version: m.up?.revision ? { revision: m.up.revision, created: m.up.created } : null }));
  return { latest: newest, machines: [row('main', me, true, here.reduce((a, x) => a + x.live, 0), false, here.map((x) => x.id)), ...far.filter((x) => !here.includes(x)).map((x) => row(x.id, x.m, x.up, x.live, x.asked)), ...turn] };
}
/** The streaming servers first: asking them takes this API, and it goes away for a moment when its own turn comes. */
export async function askUpdates(ids: string[]) {
  const list = await listWorkers(), relays = [...new Set(ids)].filter((i) => i.startsWith('turn:')), far = [...new Set(ids)].filter((i) => i !== 'main' && !i.startsWith('turn:')).map((i) => list.find((w) => w.id === i));
  if (far.some((w) => !w)) throw new UpdateError(404, 'server.not_found');
  const main = ids.includes('main'); if (main && !own()?.alive) throw new UpdateError(409, 'server.update_not_possible');
  const told = await Promise.all(relays.map((i) => askTurnUpdate(i.slice(5))));
  const got = await Promise.allSettled(far.map(async (w) => { await workerApi.updateMachine(w!); await redis.set(asked(w!.id), '1', 'EX', 900); }));
  if (main) try { writeFileSync('/ops/ask/update', ''); } catch { throw new UpdateError(409, 'server.update_not_possible'); }
  if (told.includes(false) || got.some((r) => r.status === 'rejected')) throw new UpdateError(409, 'server.update_not_possible');
}
