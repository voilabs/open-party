// What the address bar may open. Defence in depth: the browser has no route except Tor, Tor refuses
// internal addresses (ClientRejectInternalAddresses), and the worker's policy blocks internal names.
import { env } from './env';
const PRIVATE = [/^127\./, /^10\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^169\.254\./, /^0\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./, /^22[4-9]\./, /^2[3-5]\d\./];
const BLOCKED_HOSTS = /^(localhost|tor|backend|worker|streamer|redis|postgres|nginx|frontend|metadata(\.google\.internal)?)$|\.(local|internal|localhost|lan|home|corp|onion)$/i;
export function isSafeHost(host: string) {
  const h = host.replace(/^\[|\]$/g, '').toLowerCase();
  if (!h || BLOCKED_HOSTS.test(h)) return false;
  if (h.includes(':')) return false;                         // IPv6 literals: no IPv6 at all
  if (/^\d+$/.test(h) || /^0x/i.test(h)) return false;       // decimal / hex IP encodings
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h) && PRIVATE.some((r) => r.test(h))) return false;
  return true;
}
/** Address bar input → a URL to open, or a search on Encriva. null = refused. */
export function resolveInput(raw: string): string | null {
  const s = String(raw).trim().slice(0, 2048);
  if (!s) return null;
  const looksUrl = /^https?:\/\//i.test(s) || (/^[^\s]+\.[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(s) && !s.includes(' '));
  if (!looksUrl) return env.searchUrl + encodeURIComponent(s);
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
    if (!/^https?:$/.test(u.protocol) || u.username || u.password || !isSafeHost(u.hostname)) return null;
    return u.toString();
  } catch { return env.searchUrl + encodeURIComponent(s); }
}
