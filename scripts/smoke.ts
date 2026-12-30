#!/usr/bin/env bun
/**
 * End-to-end smoke test against a running stack (default http://localhost:8080).
 *
 *   bun scripts/smoke.ts [baseUrl]
 *
 * Two fresh accounts (owner + guest): create room → invite → accept → both open the room WebSocket in fallback mode →
 * real H.264 frames arrive → control grant → ownership transfer and back → Tor circuit rotation → avatar replace/remove →
 * room delete → accounts deleted. Everything it creates is removed in `finally`, also on failure.
 * Sign-up is rate limited (5/hour/IP): if you hit it, wait or set SMOKE_A / SMOKE_B to "email:password" of test accounts.
 */
const BASE = (process.argv[2] || process.env.SMOKE_URL || 'http://localhost:8080').replace(/\/$/, '');
const ORIGIN = { origin: BASE };
let failed = false; const t0 = Date.now();
const ok = (m: string) => console.log(`  \x1b[32m✓\x1b[0m ${m}`);
const bad = (m: string) => { console.log(`  \x1b[31m✗\x1b[0m ${m}`); failed = true; };
function must(c: unknown, m: string): asserts c { if (!c) throw new Error(m); }

class Client {
  jar = new Map<string, string>(); id = ''; name = '';
  constructor(public label: string) {}
  get cookie() { return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '); }
  async req(path: string, init: RequestInit & { json?: unknown } = {}) {
    const headers: Record<string, string> = { ...ORIGIN, cookie: this.cookie, ...(init.headers as any) };
    let body = init.body; if (init.json !== undefined) { headers['content-type'] = 'application/json'; body = JSON.stringify(init.json); }
    const r = await fetch(BASE + path, { ...init, headers, body, redirect: 'manual' } as RequestInit);
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); this.jar.set(kv.slice(0, i), kv.slice(i + 1)); }
    const txt = await r.text(); let data: any = txt; try { data = JSON.parse(txt); } catch {}
    return { status: r.status, data };
  }
  async api(path: string, init: RequestInit & { json?: unknown } = {}) {
    const r = await this.req('/api' + path, init);
    if (r.status >= 300) throw new Error(`${this.label} ${init.method || 'GET'} ${path} → ${r.status} ${JSON.stringify(r.data).slice(0, 160)}`);
    return r.data;
  }
  async signUp() {
    const preset = process.env[this.label === 'A' ? 'SMOKE_A' : 'SMOKE_B'];
    if (preset) { const [email, password] = preset.split(':'); await this.api('/auth/sign-in/email', { method: 'POST', json: { email, password } }); }
    else {
      const n = crypto.randomUUID().slice(0, 8);
      this.name = `smoke-${this.label}-${n}`;
      await this.api('/auth/sign-up/email', { method: 'POST', json: { email: `${this.name}@smoke.invalid`, password: `Smoke-${n}-pass!`, name: this.name, username: `smk${this.label.toLowerCase()}${n}` } });
    }
    const s = await this.api('/auth/get-session'); must(s?.user?.id, `${this.label}: no session after sign-up (email verification on?)`); this.id = s.user.id; this.name = s.user.name;
    if (!preset) { const early = await this.req('/api/rooms', { method: 'POST', json: { name: 'x' } }); must(early.status === 403, `room before accepting the terms: ${early.status}`); }
    await this.api('/me/terms', { method: 'POST', json: { terms: true } });
  }
  /** Room socket in WebSocket-fallback mode; collects JSON messages and counts binary frames. */
  open(room: string) {
    const ws = new WebSocket(`${BASE.replace(/^http/, 'ws')}/api/rooms/${room}/ws`, { headers: { ...ORIGIN, cookie: this.cookie } } as any);
    ws.binaryType = 'arraybuffer';
    const s = { ws, msgs: [] as any[], frames: 0, bytes: 0, keyframe: false };
    ws.onmessage = (e) => {
      // Same handshake as the web client: ask for media only once the browser is running.
      if (typeof e.data === 'string') { const m = JSON.parse(e.data); s.msgs.push(m); if (m.t === 'session' && m.state === 'running') ws.send(JSON.stringify({ t: 'hello', mode: 'ws' })); return; }
      // Envelope: [type u8][timestamp u64][payload]; 1 = video keyframe, 2 = video delta, 3 = audio.
      const b = new Uint8Array(e.data); if (b[0] !== 1 && b[0] !== 2) return;
      s.frames++; s.bytes += b.length; if (b[0] !== 1) return;
      const p = b.subarray(9);  // confirm the keyframe really carries an IDR NAL (type 5)
      for (let i = 0; i + 3 < p.length; i++) if (p[i] === 0 && p[i + 1] === 0 && p[i + 2] === 1 && (p[i + 3] & 0x1f) === 5) { s.keyframe = true; break; }
    };
    return s;
  }
}
const until = async (f: () => boolean, ms: number, what: string) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error(`timeout: ${what}`); await Bun.sleep(100); } };
const step = async (name: string, f: () => Promise<void>) => { try { await f(); ok(name); } catch (e) { bad(`${name}: ${(e as Error).message}`); throw e; } };

const A = new Client('A'), B = new Client('B'); let room = ''; const socks: ReturnType<Client['open']>[] = [];
console.log(`smoke → ${BASE}`);
try {
  await step('health', async () => { const r = await A.req('/api/health'); must(r.status === 200, `status ${r.status}`); });
  await step('sign up two accounts', async () => { await A.signUp(); await B.signUp(); });
  await step('create room', async () => { room = (await A.api('/rooms', { method: 'POST', json: { name: 'smoke' } })).id; must(room, 'no id'); });
  await step('invite + accept', async () => {
    const inv = await A.api(`/rooms/${room}/invites`, { method: 'POST', json: { maxUses: 1 } });
    const pre = await B.api(`/invites/${inv.code}`); must(pre.room || pre.name || pre.id, 'invite preview empty');
    await B.api(`/invites/${inv.code}/accept`, { method: 'POST', json: {} });
  });
  await step('both join, browser starts, H.264 frames arrive', async () => {
    const a = A.open(room), b = B.open(room); socks.push(a, b);
    await until(() => a.msgs.some((m) => m.t === 'welcome') && b.msgs.some((m) => m.t === 'welcome'), 15_000, 'welcome');
    try { await until(() => a.keyframe && b.keyframe && a.frames > 30 && b.frames > 30, 90_000, `frames (A ${a.frames}, B ${b.frames})`); } catch (e) { console.log('    A msgs:', a.msgs.map((m) => m.t + (m.state ? ':' + m.state : '')).join(' ')); throw e; }
    console.log(`    frames A ${a.frames} (${(a.bytes / 1024).toFixed(0)} KiB), B ${b.frames}, keyframes ${a.keyframe}/${b.keyframe}`);
  });
  await step('grant control to guest', async () => {
    // Control is one seat: the owner hands it over, the guest gives it back, and it does not return by itself.
    socks[1].ws.send(JSON.stringify({ t: 'hand', to: A.id }));  // a plain member cannot hand out control
    socks[0].ws.send(JSON.stringify({ t: 'hand', to: B.id }));
    await until(() => socks[1].msgs.some((m) => m.t === 'you' && m.canControl), 5000, 'guest canControl');
    socks[1].ws.send(JSON.stringify({ t: 'release-control' }));
    await until(() => socks[1].msgs.some((m) => m.t === 'you' && m.canControl === false), 5000, 'guest released');
    must(!socks[0].msgs.some((m) => m.t === 'holder' && m.id === A.id), 'member was able to hand out control');
  });
  await step('transfer ownership and back', async () => {
    await A.api(`/rooms/${room}/transfer`, { method: 'POST', json: { userId: B.id } });
    await until(() => socks[1].msgs.some((m) => m.t === 'transfer-offer'), 5000, 'offer');
    const offer = socks[1].msgs.findLast((m) => m.t === 'transfer-offer');
    const stale = await B.req(`/api/rooms/${room}/transfer/accept?offer=not-this-one`, { method: 'POST' }); must(stale.status === 409, `stale offer accepted (${stale.status})`);
    await B.api(`/rooms/${room}/transfer/accept?offer=${offer.id}`, { method: 'POST' });
    await until(() => socks[0].msgs.some((m) => m.t === 'owner' && m.ownerId === B.id), 5000, 'owner event');
    await B.api(`/rooms/${room}/transfer`, { method: 'POST', json: { userId: A.id } });
    await until(() => socks[0].msgs.some((m) => m.t === 'transfer-offer' && m.to === A.id), 5000, 'offer back');
    await A.api(`/rooms/${room}/transfer/accept?offer=${socks[0].msgs.findLast((m) => m.t === 'transfer-offer').id}`, { method: 'POST' });
  });
  await step('new Tor circuit (mod only, cooldown)', async () => {
    await until(() => socks[1].msgs.some((m) => m.t === 'owner' && m.ownerId === A.id), 5000, 'ownership back to A');
    await A.api(`/rooms/${room}/members/${B.id}`, { method: 'PATCH', json: { role: 'member' } });  // B: moderator after the round trip → plain member
    const g = await B.req(`/api/rooms/${room}/circuit`, { method: 'POST' }); must(g.status === 403, `member got ${g.status}`);
    const one = await A.req(`/api/rooms/${room}/circuit`, { method: 'POST' }); must(one.status === 200, `owner got ${one.status}`);
    const two = await A.req(`/api/rooms/${room}/circuit`, { method: 'POST' }); must(two.status === 429, `no cooldown (${two.status})`);
  });
  await step('data export, report a room', async () => {
    const x = await B.req('/api/me/export'); must(x.status === 200 && x.data.account.id === B.id && x.data.memberships.length === 1, `export ${x.status}`);
    must(!/"(password|token|accessToken|refreshToken|idToken|passwordHash)":/.test(JSON.stringify(x.data)), 'export leaks a secret');
    const r = await B.req(`/api/rooms/${room}/report`, { method: 'POST', json: { reason: 'nope' } }); must(r.status === 400, `bad reason got ${r.status}`);
    must((await B.req('/api/admin/reports')).status === 403, 'reports readable by a member');
    const send = () => B.req(`/api/rooms/${room}/report`, { method: 'POST', json: { reason: 'other', detail: 'smoke test' } });
    const p = await send(); must(p.status === 403, `private room could be reported (${p.status})`);
  });
  if (!process.env.SMOKE_A) await step('avatar upload, replace, remove', async () => {  // never touch a preset account's real avatar
    const png = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC'), (c) => c.charCodeAt(0));
    const up = async () => { const fd = new FormData(); fd.append('file', new File([png], 'a.png', { type: 'image/png' })); return A.api('/me/avatar', { method: 'POST', body: fd }); };
    const one = await up(), two = await up(); must(one.image !== two.image, 'same name twice');
    // Everyone in the room hears about it at once; the replaced file stays a minute for lists that have not reloaded yet.
    await until(() => socks[1].msgs.some((m) => m.t === 'face' && m.id === A.id && m.image === two.image), 5000, 'new avatar in the room');
    must((await A.req(one.image)).status === 200, 'replaced avatar gone too early');
    await A.api('/me/avatar', { method: 'DELETE' }); must((await A.req(two.image)).status === 404, 'removed avatar still served');
  });
} catch { /* reported by step() */ }
finally {
  for (const s of socks) try { s.ws.close(); } catch {}
  // Whoever owns the room at this point (a failure mid-transfer can leave it with B) deletes it; each cleanup step is independent.
  if (room) { let gone = false; for (const c of [A, B]) if (!gone) try { const r = await c.req(`/api/rooms/${room}`, { method: 'DELETE' }); gone = r.status < 300; } catch {} gone ? ok('room deleted') : bad('room delete failed'); }
  for (const c of [A, B]) if (c.id && !process.env[c.label === 'A' ? 'SMOKE_A' : 'SMOKE_B']) try { const r = await c.req('/api/auth/delete-user', { method: 'POST', json: {} }); r.status < 300 ? ok(`account ${c.label} deleted`) : bad(`account ${c.label} delete ${r.status}`); } catch (e) { bad(`account ${c.label} delete: ${(e as Error).message}`); }
  console.log(`${failed ? '\x1b[31mFAILED' : '\x1b[32mPASSED'}\x1b[0m in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  process.exit(failed ? 1 : 0);
}
