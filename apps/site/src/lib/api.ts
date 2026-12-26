// The public API, asked by this server and never by the browser. An answer is kept for a minute; when the API does not
// reply, the last good answer stands in, however old.
const BASE = () => (process.env.API_INTERNAL_URL || 'http://api.openparty.localhost:8080').trim().replace(/\/$/, '');
const kept = new Map<string, { at: number; value: unknown }>();

const get = async <T>(path: string): Promise<T | null> => {
  const old = kept.get(path);
  if (old && Date.now() - old.at < 60_000) return old.value as T;
  try {
    const r = await fetch(`${BASE()}${path}`, { signal: AbortSignal.timeout(3000) });
    if (!r.ok) throw new Error(`${r.status}`);
    const value = await r.json() as T;
    kept.set(path, { at: Date.now(), value });
    return value;
  } catch (e) {
    console.error(`api ${path}: ${(e as Error).message}`);
    return (old?.value as T) ?? null;
  }
};

export type Limits = { maxQuality: number; maxFps: number; maxMembers: number; monthlySeconds: number; maxBrowsers: number; unlimited?: string[] };
export type Product = { id: string; interval: string | null; amount: number | null; currency: string | null; extras?: { name: string }[] };
export type Plan = { role: string; name: string; limits: Limits; products: Product[] };
export type Operator = { name?: string; address?: string; email?: string; kep?: string; registry?: string };

export const freePlan = () => get<Limits>('/api/pricing/free');
export const plansForSale = () => get<Plan[]>('/api/pricing');
export const operator = async () => { const r = await get<{ operator: Operator }>('/api/legal'); return r && r.operator; };
/** The names of the sign-in services that are switched on; empty when none is, or when that is not known. */
export const signIns = async () => {
  const r = await get<{ providers?: { google?: boolean; github?: boolean } }>('/api/config');
  return [r?.providers?.google && 'Google', r?.providers?.github && 'GitHub'].filter((x): x is string => !!x);
};
