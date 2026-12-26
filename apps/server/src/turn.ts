// TURN REST credentials (coturn use-auth-secret): short-lived, HMAC-SHA1 of "expiry:user".
// The client is told to use relay only, so it never offers or learns a host/srflx candidate.
import { createHmac } from 'node:crypto';
import { env } from './env';
export function iceServers(userId: string) {
  if (!env.turnSecret || !env.turnUrls.length) return { iceServers: [], iceTransportPolicy: 'relay' };
  const username = `${Math.floor(Date.now() / 1000) + 6 * 3600}:${userId.slice(0, 8)}`;
  const credential = createHmac('sha1', env.turnSecret).update(username).digest('base64');
  return { iceServers: [{ urls: env.turnUrls, username, credential }], iceTransportPolicy: 'relay' };
}
