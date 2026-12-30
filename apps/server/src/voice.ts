// Voice and camera chat of a room. The media goes between the members' browsers through TURN (relay only, so nobody learns
// another member's address); the server only keeps who is in the call and carries their signalling. Nothing is recorded.
import { redis } from './redis';
import { publish } from './sessions';

export type Voice = { sid: string; id: string; name: string; image: string | null; color: string; mic: boolean; cam: boolean; at: number };
const VK = (room: string) => `ow:voice:${room}`;
const STALE = 60_000;

/** Who is in the call. Entries whose server died without closing them age out. */
export async function voiceList(room: string): Promise<Voice[]> {
  const all = await redis.hgetall(VK(room)), out: Voice[] = [], dead: string[] = [];
  for (const [sid, v] of Object.entries(all)) { const p = JSON.parse(v) as Voice; if (Date.now() - p.at > STALE) dead.push(sid); else out.push(p); }
  if (dead.length) await redis.hdel(VK(room), ...dead);
  return out.sort((a, b) => (a.sid < b.sid ? -1 : 1));
}
/** Someone in the list went silent without leaving (their server died): time to tell the others. */
export const voiceStale = async (room: string) => Object.values(await redis.hgetall(VK(room))).some((v) => Date.now() - (JSON.parse(v) as Voice).at > STALE);
const view = (l: Voice[]) => l.map(({ at: _, ...p }) => p);
export const voiceView = async (room: string) => view(await voiceList(room));
export const voicePublish = async (room: string) => publish(room, { t: 'vc', peers: await voiceView(room) });

// Joining is one step in Redis: an account's other tab leaves as this one enters. There is no limit on people.
const JOIN = `local all = redis.call('hgetall', KEYS[1]) local now = tonumber(ARGV[4])
for i = 1, #all, 2 do local p = cjson.decode(all[i + 1])
  if p.id == ARGV[3] or now - p.at > ${STALE} then redis.call('hdel', KEYS[1], all[i]) end end
redis.call('hset', KEYS[1], ARGV[1], ARGV[2]) redis.call('expire', KEYS[1], 86400) return 1`;
export async function voiceJoin(room: string, p: Omit<Voice, 'at'>) {
  const at = Date.now(); await redis.eval(JOIN, 1, VK(room), p.sid, JSON.stringify({ ...p, at }), p.id, String(at));
  await voicePublish(room);
}
const PATCH = "local v = redis.call('hget', KEYS[1], ARGV[1]) if not v then return 0 end local p = cjson.decode(v) for k, x in pairs(cjson.decode(ARGV[2])) do p[k] = x end redis.call('hset', KEYS[1], ARGV[1], cjson.encode(p)) return 1";
const patch = (room: string, sid: string, x: Partial<Voice>) => redis.eval(PATCH, 1, VK(room), sid, JSON.stringify(x)) as Promise<number>;
export const voiceBeat = (room: string, sid: string) => patch(room, sid, { at: Date.now() });
export async function voiceState(room: string, sid: string, x: { mic?: boolean; cam?: boolean }) { if (await patch(room, sid, { ...x, at: Date.now() })) await voicePublish(room); }
export async function voiceFace(room: string, sids: string[], image: string) { let n = 0; for (const s of sids) n += await patch(room, s, { image }); if (n) await voicePublish(room); }
export async function voiceLeave(room: string, sid: string) { if (await redis.hdel(VK(room), sid)) await voicePublish(room); }
export const inVoice = (room: string, ...sids: string[]) => redis.hmget(VK(room), ...sids).then((r) => r.every(Boolean));

/** A relayed candidate names the sender's own address too (raddr): that part goes. Any other kind of candidate: null. */
export const relayOnly = (c: string) => / typ relay/.test(c) ? c.replace(/ raddr \S+ rport \d+/g, ' raddr 0.0.0.0 rport 0') : null;
export const relayOnlySdp = (sdp: string) => sdp.split(/\r?\n/).map((l) => l.startsWith('a=candidate:') ? relayOnly(l) : l).filter((l) => l !== null).join('\r\n');

/** A signalling message as it may be passed on: known fields only, sizes capped, and only relayed addresses. */
export function cleanSignal(m: any): { n: string; sdp?: { type: 'offer' | 'answer'; sdp: string }; ice?: { candidate: string; mline: number }; again?: true } | null {
  const n = typeof m.n === 'string' && m.n.length <= 40 ? m.n : ''; if (!n) return null;
  if (m.again === true) return { n, again: true };
  if (m.ice) { const c = typeof m.ice.candidate === 'string' && m.ice.candidate.length < 1000 && relayOnly(m.ice.candidate), i = m.ice.mline; return c && Number.isInteger(i) && i >= 0 && i < 4 ? { n, ice: { candidate: c, mline: i } } : null; }
  const s = m.sdp; if (!s || !['offer', 'answer'].includes(s.type) || typeof s.sdp !== 'string' || s.sdp.length > 20_000) return null;
  return { n, sdp: { type: s.type, sdp: relayOnlySdp(s.sdp) } };
}
