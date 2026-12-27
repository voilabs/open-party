// The public API, asked by this server and never by the browser. An answer is kept for a minute; when the API does not
// reply, the last good answer stands in, however old.
export const API = () => (process.env.API_INTERNAL_URL || 'http://api.openparty.localhost:8080').trim().replace(/\/$/, '');
const kept = new Map<string, { at: number; value: unknown }>();

const get = async <T>(path: string): Promise<T | null> => {
  const old = kept.get(path);
  if (old && Date.now() - old.at < 60_000) return old.value as T;
  try {
    const r = await fetch(`${API()}${path}`, { signal: AbortSignal.timeout(3000) });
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

export type Download = { url: string; mb: string };
export type Release = { version: string; windows?: Download; macos?: Download; linux?: Download };
const RELEASES = () => (process.env.RELEASES_URL || 'https://api.github.com/repos/voilabs/open-party/releases/latest').trim();
let latest: { at: number; value: Release | null } | undefined;
/** The newest published desktop app, asked at most every ten minutes. Null when there is none yet, or GitHub is unreachable. */
export const release = async (): Promise<Release | null> => {
  if (latest && Date.now() - latest.at < 600_000) return latest.value;
  let value = latest?.value ?? null;
  try {
    const r = await fetch(RELEASES(), { headers: { accept: 'application/vnd.github+json', 'user-agent': 'open-party-site' }, signal: AbortSignal.timeout(3000) });
    if (r.status === 404) value = null;
    else if (!r.ok) throw new Error(`${r.status}`);
    else {
      const d = await r.json() as { tag_name?: string; assets?: { name: string; size: number; browser_download_url: string }[] };
      const find = (end: RegExp) => {
        const a = d.assets?.find((x) => end.test(x.name) && x.browser_download_url.startsWith('https://github.com/'));
        return a && { url: a.browser_download_url, mb: String(Math.max(1, Math.round(a.size / 1e6))) };
      };
      value = { version: (d.tag_name ?? '').replace(/^v/, ''), windows: find(/-windows-.*\.exe$/), macos: find(/-macos-.*\.dmg$/), linux: find(/-linux-.*\.tar\.gz$/) };
    }
  } catch (e) { console.error(`releases: ${(e as Error).message}`); }
  latest = { at: Date.now(), value };
  return value;
};
