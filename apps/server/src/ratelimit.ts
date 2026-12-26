import { redis } from './redis';
/** Fixed-window counter in Redis. true = allowed. */
export async function allow(key: string, max: number, windowSec: number) {
  const k = `ow:rl:${key}:${Math.floor(Date.now() / 1000 / windowSec)}`;
  const n = await redis.incr(k); if (n === 1) await redis.expire(k, windowSec + 1);
  return n <= max;
}
/** In-memory token bucket for hot paths (input events on one socket). */
export function bucket(rate: number, burst: number) {
  let tokens = burst, last = Date.now();
  return () => { const now = Date.now(); tokens = Math.min(burst, tokens + ((now - last) / 1000) * rate); last = now; if (tokens < 1) return false; tokens--; return true; };
}
