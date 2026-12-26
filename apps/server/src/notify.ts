// Notifications to the team: a server or a whole region going down and coming back, a new report. Sent to the channels set in the
// panel (Discord, Slack, any webhook, email). Webhook addresses are stored sealed. A server counts as down after 30 seconds of
// failed health checks, so a single slow answer sends nothing.
import { msg } from './langs';
import { eq } from 'drizzle-orm';
import { db, schema } from './db';
import { env } from './env';
import { redis } from './redis';
import { open, seal } from './seal';
import { isSafeHost } from './netguard';

export const EVENTS = ['server.down', 'server.up', 'region.down', 'region.up', 'report.new'] as const;
export type Event = (typeof EVENTS)[number];
export type Kind = 'discord' | 'slack' | 'webhook' | 'email';
type Stored = { id: string; kind: Kind; name: string; target: string; events: Event[]; enabled: boolean };
const KEY = 'notify.channels', LOG = 'ow:notify:log';
const S = schema.systemSettings;

async function stored(): Promise<Stored[]> {
  const [r] = await db.select().from(S).where(eq(S.key, KEY)); if (!r) return [];
  try { const v = JSON.parse(open(String(r.value))); return Array.isArray(v) ? v : []; } catch { console.error('[notify] channels cannot be read (DATA_KEY changed?)'); return []; }
}
async function store(list: Stored[], by: string) {
  const value = seal(JSON.stringify(list));
  await db.insert(S).values({ key: KEY, value, updatedBy: by }).onConflictDoUpdate({ target: S.key, set: { value, updatedAt: new Date(), updatedBy: by } });
}
/** For the panel: the channels with their addresses shortened, never whole. */
const hide = (c: Stored) => ({ ...c, target: c.kind === 'email' ? c.target : (() => { try { const u = new URL(c.target); return `${u.host}/…${c.target.slice(-6)}`; } catch { return '…'; } })() });
export async function channelsAdmin() { return { channels: (await stored()).map(hide), log: (await redis.lrange(LOG, 0, 49)).map((x) => JSON.parse(x)), events: EVENTS }; }

export class NotifyError extends Error { constructor(public status: number, msg: string) { super(msg); } }
const MAIL = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;
function checkTarget(kind: Kind, target: string) {
  if (kind === 'email') { const list = target.split(/[,\s]+/).filter(Boolean); if (!list.length || list.length > 10 || list.some((x) => !MAIL.test(x))) throw new NotifyError(400, 'server.up_to_10_email_addresses'); return list.join(', '); }
  let u: URL; try { u = new URL(target.trim()); } catch { throw new NotifyError(400, 'server.invalid_address'); }
  if (u.protocol !== 'https:' || !isSafeHost(u.hostname)) throw new NotifyError(400, 'server.the_address_must_be_a');
  if (kind === 'discord' && !/^(canary\.|ptb\.)?discord(app)?\.com$/.test(u.hostname)) throw new NotifyError(400, 'server.this_doesnt_look_like_a');
  if (kind === 'slack' && u.hostname !== 'hooks.slack.com') throw new NotifyError(400, 'server.this_doesnt_look_like_a_2');
  return u.toString();
}
export async function saveChannel(p: { id?: string; kind: Kind; name: string; target?: string; events: Event[]; enabled: boolean }, by: string) {
  const list = await stored(); const cur = p.id ? list.find((c) => c.id === p.id) : undefined;
  if (p.id && !cur) throw new NotifyError(404, 'server.channel_not_found');
  if (!cur && list.length >= 20) throw new NotifyError(409, 'server.up_to_20_channels');
  const target = p.target?.trim() ? checkTarget(p.kind, p.target) : cur && cur.kind === p.kind ? cur.target : (() => { throw new NotifyError(400, p.kind === 'email' ? 'E-posta adresi gerekli' : 'Webhook adresi gerekli'); })();
  const c: Stored = { id: cur?.id ?? crypto.randomUUID(), kind: p.kind, name: p.name.trim().slice(0, 60) || p.kind, target, events: p.events.filter((e) => (EVENTS as readonly string[]).includes(e)), enabled: p.enabled };
  await store(cur ? list.map((x) => (x.id === c.id ? c : x)) : [...list, c], by); return c.id;
}
export async function dropChannel(id: string, by: string) { await store((await stored()).filter((c) => c.id !== id), by); }

type Msg = { event: Event | 'test'; title: string; text: string; tone: 'bad' | 'ok' | 'info'; data?: Record<string, unknown> };
const COLOR = { bad: 0xe5484d, ok: 0x30a46c, info: 0x4f97c8 };
async function deliver(c: Stored, m: Msg) {
  const panel = `${env.publicUrl}/admin`;
  if (c.kind === 'email') { const { sendTemplate } = await import('./mail'); for (const to of c.target.split(/,\s*/)) await sendTemplate('alert', to, { title: m.title, text: m.text, url: panel }, 'tr-TR'); return; }
  const body = c.kind === 'discord' ? { username: 'open party', embeds: [{ title: m.title, description: m.text, color: COLOR[m.tone], url: panel, timestamp: new Date().toISOString() }] }
    : c.kind === 'slack' ? { text: `*${m.title}*\n${m.text}\n<${panel}|Admin panel>` }
    : { event: m.event, title: m.title, text: m.text, at: new Date().toISOString(), data: m.data ?? {}, panel };
  const r = await fetch(c.target, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
}
async function remember(c: Stored, m: Msg, error?: string) {
  await redis.lpush(LOG, JSON.stringify({ at: Date.now(), channel: c.name, kind: c.kind, event: m.event, title: m.title, ok: !error, error: error?.slice(0, 200) })); await redis.ltrim(LOG, 0, 99);
}
/** Send to every enabled channel that wants this event. Never throws: a broken channel must not stop anything else. */
export async function notify(m: Msg) {
  for (const c of await stored().catch(() => [] as Stored[])) {
    if (!c.enabled || (m.event !== 'test' && !c.events.includes(m.event))) continue;
    try { await deliver(c, m); await remember(c, m); } catch (e) { console.warn(`[notify] ${c.kind} "${c.name}":`, (e as Error).message); await remember(c, m, (e as Error).message).catch(() => {}); }
  }
}
export async function testChannel(id: string) {
  const c = (await stored()).find((x) => x.id === id); if (!c) throw new NotifyError(404, 'server.channel_not_found');
  const m: Msg = { event: 'test', title: 'Test notification', text: 'This channel receives open party notifications.', tone: 'info' };
  try { await deliver(c, m); await remember(c, m); return { ok: true }; } catch (e) { await remember(c, m, (e as Error).message); throw new NotifyError(502, msg('server.mail_send_failed', (e as Error).message.slice(0, 160))); }
}

// ---------- servers and regions ----------
const GRACE = 30_000;
type Wk = { id: string; name?: string | null; region: string; regionLabel: string; enabled: boolean };
/** Called after each health round by the replica that polls. `up` says which servers answered healthy. */
export async function watchServers(workers: Wk[], up: (id: string) => boolean) {
  const now = Date.now(), regions = new Map<string, { label: string; ids: string[] }>();
  for (const w of workers.filter((x) => x.enabled)) {
    if (w.region) { const r = regions.get(w.region) ?? { label: w.regionLabel || w.region, ids: [] }; r.ids.push(w.id); regions.set(w.region, r); }
    const was = (await redis.get(`ow:nstate:${w.id}`)) ?? 'up', name = w.name || w.id, where = w.regionLabel ? ` (${w.regionLabel})` : '';
    if (up(w.id)) { await redis.del(`ow:nfail:${w.id}`);
      if (was === 'down') { await redis.set(`ow:nstate:${w.id}`, 'up'); void notify({ event: 'server.up', title: `Server ${name} is back`, text: `${name}${where} answers health checks again.`, tone: 'ok', data: { server: w.id, region: w.region } }); }
      continue; }
    await redis.set(`ow:nfail:${w.id}`, String(now), 'NX'); const since = +((await redis.get(`ow:nfail:${w.id}`)) ?? now);
    if (was === 'up' && now - since >= GRACE) { await redis.set(`ow:nstate:${w.id}`, 'down');
      void notify({ event: 'server.down', title: `Server ${name} isn't responding`, text: `${name}${where} hasn't answered health checks for ${Math.round((now - since) / 1000)} seconds. Rooms on it move to another server.`, tone: 'bad', data: { server: w.id, region: w.region } }); }
  }
  for (const [code, r] of regions) {
    const down = (await Promise.all(r.ids.map(async (id) => (await redis.get(`ow:nstate:${id}`)) === 'down'))).every(Boolean);
    const was = (await redis.get(`ow:nregion:${code}`)) ?? 'up';
    if (down && was === 'up') { await redis.set(`ow:nregion:${code}`, 'down'); void notify({ event: 'region.down', title: `Region ${r.label} is down`, text: `None of the ${r.ids.length} servers in ${r.label} is running. Rooms that chose this region open in other regions.`, tone: 'bad', data: { region: code } }); }
    if (!down && was === 'down') { await redis.set(`ow:nregion:${code}`, 'up'); void notify({ event: 'region.up', title: `Region ${r.label} is back`, text: `${r.label} has a running server again.`, tone: 'ok', data: { region: code } }); }
  }
}
