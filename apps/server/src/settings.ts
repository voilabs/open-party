import { eachLang } from './langs';
// Everything the admin panel can change. A value saved in the panel wins; without one, the .env value applies, then the built-in default.
import { eq } from 'drizzle-orm';
import { db, schema } from './db';
import { env } from './env';
import { redis } from './redis';

/** What a room can do. Off = hidden in every room and refused by the server. */
export const FEATURES = ['chat', 'reactions', 'queue', 'polls', 'breaks', 'pointer', 'clipboard', 'previews', 'route', 'passwords', 'transfer', 'voice', 'homenet', 'nights', 'sounds', 'smooth'] as const;
export type Feature = (typeof FEATURES)[number];
type Spec = { d: boolean } | { d: number; min: number; max: number; inf?: true } | { d: number; in: number[] } | { d: string; re: RegExp; langs?: number };
/** Stored for a number that may be unlimited (the spec says inf): no limit at all. */
export const UNLIMITED = -1;
const line = (n: number) => new RegExp(`^[^\\r\\n]{0,${n}}$`);
const L = env.locks, O = env.operator, D = env.defaults;
export type Settings = {
  registrationOpen: boolean; publicRoomsEnabled: boolean; roomCreationEnabled: boolean; browsersEnabled: boolean; avatarUploads: boolean; regionChoice: boolean; chatUploads: boolean;
  maxRoomsPerUser: number; maxSessionsPerUser: number; roomMaxMembers: number; idleMin: number; maxMin: number; reconnectGraceSec: number;
  maxQuality: number; maxFps: number; monthlyHours: number; pastDueGraceDays: number;
  lockQuality: number; lockFps: number; lockCodec: string; lockViewport: string; lockResolution: string;
  legalName: string; legalAddress: string; legalEmail: string; legalKep: string; legalRegistry: string; announcement: string;
} & Record<`feat_${Feature}`, boolean>;
type Key = keyof Settings;
/** The frame rates a room can have: 24 and 48 suit films (each of their pictures lasts equally long), 30 and 60 the web. */
export const FPS = [24, 30, 48, 60] as const;
const SPEC = {
  // access
  registrationOpen: { d: true }, publicRoomsEnabled: { d: true }, roomCreationEnabled: { d: true }, browsersEnabled: { d: true }, avatarUploads: { d: true }, chatUploads: { d: true },
  regionChoice: { d: false },  // may pick the server region when creating a room (usually a paid role's)
  // limits
  // Per account (a role can raise or lower each one, or make it unlimited): rooms owned, browsers open at once, people in a room,
  // browser time per UTC month, and how long a browser stays open.
  maxRoomsPerUser: { d: D.maxRoomsPerUser, min: 1, max: 100, inf: true }, maxSessionsPerUser: { d: D.maxSessionsPerUser, min: 1, max: 50, inf: true }, roomMaxMembers: { d: D.roomMaxMembers, min: 2, max: 50, inf: true },
  monthlyHours: { d: 20, min: 0, max: 744, inf: true },
  idleMin: { d: D.idleMin, min: 1, max: 1440, inf: true }, maxMin: { d: D.maxMin, min: 5, max: 10080, inf: true }, reconnectGraceSec: { d: D.reconnectGraceSec, min: 10, max: 3600 },
  // stream: the highest a room may use, then fixed values (0 or '' = each room decides)
  maxQuality: { d: 720, in: [480, 720, 1080] }, maxFps: { d: 30, in: [...FPS] },
  pastDueGraceDays: { d: 3, min: 0, max: 30 },  // a failed payment keeps the subscription's roles this long
  lockQuality: { d: L.quality ?? 0, in: [0, 480, 720, 1080] }, lockFps: { d: L.fps ?? 0, in: [0, ...FPS] },
  lockCodec: { d: L.codec ?? '', re: /^(|h264|vp8)$/ }, lockViewport: { d: L.viewport ?? '', re: /^(|desktop|mobile)$/ },
  lockResolution: { d: L.viewW ? `${L.viewW}x${L.viewH}` : '', re: /^(|([89]\d\d|1[0-8]\d\d|19[01]\d|1920)x([6-9]\d\d|1[01]\d\d|1200))$/ },
  ...Object.fromEntries(FEATURES.map((f) => [`feat_${f}`, { d: true }])),
  // who runs the site (privacy and terms pages), and the notice at the top of the app
  legalName: { d: O.name, re: line(200) }, legalAddress: { d: O.address, re: /^[\s\S]{0,500}$/ }, legalEmail: { d: O.email, re: /^(|[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,})$/ }, legalKep: { d: O.kep, re: line(200) }, legalRegistry: { d: O.registry, re: line(200) },
  announcement: { d: '', re: /^[\s\S]{0,3000}$/, langs: 300 },
} as unknown as Record<Key, Spec>;
export const DEFAULTS = Object.fromEntries(Object.entries(SPEC).map(([k, s]) => [k, s.d])) as unknown as Settings;

export function valid(k: string, v: unknown) {
  if (!Object.hasOwn(SPEC, k)) return false; const s = SPEC[k as Key]; if (typeof v !== typeof s.d) return false;
  if ('in' in s) return s.in.includes(v as number);
  if ('min' in s) return Number.isInteger(v) && (((v as number) >= s.min && (v as number) <= s.max) || (!!s.inf && v === UNLIMITED));
  if ('langs' in s && s.langs) return s.re.test(v as string) && eachLang(v as string, (x) => line(s.langs!).test(x));
  return 're' in s ? s.re.test(v as string) : true;
}

/** Settings that exist before there is an account to ask about (sign-up, the legal pages, the payment grace): one value for everyone. */
export const GLOBAL_KEYS = new Set<string>(['registrationOpen', 'pastDueGraceDays', 'legalName', 'legalAddress', 'legalEmail', 'legalKep', 'legalRegistry']);
/** For the panel: each setting's kind and range, so a role's value is checked the same way. */
export const specView = () => Object.fromEntries(Object.entries(SPEC).map(([k, s]) => [k, { type: typeof s.d, ...('in' in s ? { in: s.in } : {}), ...('min' in s ? { min: s.min, max: s.max, inf: !!s.inf } : {}), global: GLOBAL_KEYS.has(k) }]));
/** Of two values for one setting, the one that gives the account more. Unlimited beats any number; a fixed stream value is
 *  less than none (the room decides); for text the earlier role wins, so `b` only when `a` is missing. */
export function generous(k: string, a: unknown, b: unknown): unknown {
  if (a === undefined) return b; if (b === undefined) return a;
  if (k.startsWith('lock')) return !a ? a : !b ? b : a;
  if (typeof a === 'boolean') return a || b;
  if (typeof a === 'number' && typeof b === 'number') return a === UNLIMITED || b === UNLIMITED ? UNLIMITED : Math.max(a, b);
  return a;
}

let cache: { at: number; v: Settings } | null = null;
const forgets: (() => void)[] = [];
/** Other caches that live in the settings table (the Polar connection) forget with it, on every replica. */
export const onForget = (f: () => void) => { forgets.push(f); };
export const forgetSettings = () => { cache = null; for (const f of forgets) f(); };
export async function getSettings(): Promise<Settings> {
  if (cache && Date.now() - cache.at < 10_000) return cache.v;
  const rows = await db.select().from(schema.systemSettings); const v = { ...DEFAULTS } as any;
  for (const r of rows) if (Object.hasOwn(SPEC, r.key) && typeof r.value === typeof (DEFAULTS as any)[r.key]) v[r.key] = r.value;
  cache = { at: Date.now(), v }; return v;
}
/** Saves all of the patch or none of it. null puts a value back to its default. Returns what really changed; `bad` names a refused key. */
export async function setSettings(patch: Record<string, unknown>, by: string): Promise<{ bad?: string; changed: Record<string, [unknown, unknown]> }> {
  cache = null; const was = await getSettings(); const changed: Record<string, [unknown, unknown]> = {};
  const todo = Object.entries(patch).map(([k, v]) => [k as Key, typeof v === 'string' ? v.trim() : v] as const);
  for (const [k, v] of todo) if (!Object.hasOwn(SPEC, k) || (v !== null && !valid(k, v))) return { bad: k, changed };
  await db.transaction(async (tx) => {
    for (const [k, v] of todo) {
      const to = v === null ? DEFAULTS[k] : v; if (to !== was[k]) changed[k] = [was[k], to];
      if (v === null) await tx.delete(schema.systemSettings).where(eq(schema.systemSettings.key, k));
      else if (to !== was[k]) await tx.insert(schema.systemSettings).values({ key: k, value: v as any, updatedBy: by }).onConflictDoUpdate({ target: schema.systemSettings.key, set: { value: v as any, updatedAt: new Date(), updatedBy: by } });
    }
  });
  cache = null; if (Object.keys(changed).length) await redis.publish('ow:settings', '1');  // every replica re-reads, open rooms follow at once
  return { changed };
}

/** What rooms may do. With `blocked` (features the owner's plan lacks), those are off too: the operator's switch is never overridden. */
export const featuresOf = (s: Settings, blocked: readonly string[] = []) => ({ ...Object.fromEntries(FEATURES.map((f) => [f, s[`feat_${f}`] && !blocked.includes(f)])), public: s.publicRoomsEnabled }) as Record<Feature | 'public', boolean>;
export const has = async (f: Feature) => (await getSettings())[`feat_${f}`];
/** Stream values fixed for every room, in the shape of a room row. */
export function locksOf(s: Settings) {
  const out: { quality?: number; fps?: number; codec?: 'h264' | 'vp8'; viewport?: 'desktop' | 'mobile'; viewW?: number; viewH?: number } = {};
  if (s.lockQuality) out.quality = s.lockQuality;
  if (s.lockFps) out.fps = s.lockFps;
  if (s.lockCodec) out.codec = s.lockCodec as 'h264';
  if (s.lockViewport) out.viewport = s.lockViewport as 'desktop';
  if (s.lockResolution) [out.viewW, out.viewH] = s.lockResolution.split('x').map(Number);
  return out;
}
export const lockedKeys = (s: Settings) => Object.keys(locksOf(s)).flatMap((k) => (k === 'viewW' ? ['resolution'] : k === 'viewH' ? [] : [k]));
export const operatorOf = (s: Settings) => ({ name: s.legalName, address: s.legalAddress, email: s.legalEmail, kep: s.legalKep, registry: s.legalRegistry });
