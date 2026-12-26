import { startAvatarGc } from './avatars';
import { startChatMediaGc } from './media';
import { startRetention } from './legal';
import { Elysia } from 'elysia';
import { auth } from './auth';
import { routes } from './routes';
import { polarWebhook } from './billing';
import { upgrade, websocket } from './hub';
import { tunnelHandlers, upgradeTunnel } from './desktop';
import { seedWorkers, startHealthLoop } from './workers';
import { syncLinks } from './streamlink';
import { startSweeper, reconcileOnBoot } from './sessions';
import { startNights } from './nights';
import { env } from './env';

const app = new Elysia()
  .onAfterHandle(({ set }) => { set.headers['cache-control'] ??= 'no-store'; })
  .use(routes)
  // OILang's routes under /api, the only path the API host serves: /api/oilang/…
  .use(new Elysia({ prefix: '/api' }).use(await (await import('./i18n')).i18nRoutes()));

await (await import('./i18n')).initI18n().catch((e) => console.error('[i18n] could not start', e));
await seedWorkers();
await reconcileOnBoot();
await syncLinks();
startHealthLoop(); startAvatarGc(); startChatMediaGc(); startRetention();
startSweeper(); startNights();
setInterval(syncLinks, 30_000);

// The app (app.openparty.me) calls the API (api.openparty.me) straight from the browser with its cookie: CORS for that one origin.
const ORIGINS = new Set([env.publicUrl, env.apiUrl]);
function withCors(res: Response, origin: string | null) {
  if (!origin || origin === env.apiUrl) return res;  // same origin: nothing to allow
  const out = new Response(res.body, res);  // auth responses can have immutable headers
  out.headers.set('access-control-allow-origin', origin);
  out.headers.set('access-control-allow-credentials', 'true');
  out.headers.append('vary', 'Origin');
  return out;
}

const WS_PATH = /^\/api\/rooms\/([0-9a-f-]{36})\/ws$/;
Bun.serve({
  port: 3000, hostname: '0.0.0.0',
  maxRequestBodySize: 2 * 1024 * 1024,
  async fetch(req, srv: any) {
    const m = new URL(req.url).pathname.match(WS_PATH);
    if (m && req.headers.get('upgrade')?.toLowerCase() === 'websocket') return upgrade(req, srv, m[1]);
    if (new URL(req.url).pathname === '/api/desktop/tunnel' && req.headers.get('upgrade')?.toLowerCase() === 'websocket') return upgradeTunnel(req, srv);
    // Polar's webhook needs the raw body for its signature, and comes without a session or Origin: it never goes through the API router.
    if (new URL(req.url).pathname === '/api/billing/webhook' && req.method === 'POST') return polarWebhook(req);
    const origin = req.headers.get('origin');
    // A browser always sends Origin on a cross-origin request and on every POST/PUT/PATCH/DELETE. Any origin but the app's own
    // (and the API's, for same-host setups) is refused before a cookie is looked at: no CSRF from another site or subdomain.
    if (origin && !ORIGINS.has(origin)) return new Response('bad origin', { status: 403 });
    if (req.method === 'OPTIONS') return withCors(new Response(null, { status: 204, headers: {
      'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE',
      'access-control-allow-headers': 'content-type, x-lang',
      'access-control-max-age': '600',
    } }), origin);
    const path = new URL(req.url).pathname;
    // Who is an admin follows the Admin and Süper Admin roles, given only by a Süper Admin in the panel: the auth library's
    // own role switches would skip that rule, so they are closed.
    if (/^\/api\/auth\/admin\/(set-role|create-user|impersonate-user)$/.test(path)) return withCors(Response.json({ error: 'server.give_roles_in_panel' }, { status: 403 }), origin);
    const res = path.startsWith('/api/auth/') ? await auth.handler(req) : await app.handle(req);
    return withCors(res, origin);
  },
  // Two kinds of socket share the port: a room's, and the desktop app's tunnel.
  websocket: { ...websocket,
    open: (ws: any) => (ws.data.tunnel ? tunnelHandlers : websocket).open(ws),
    message: (ws: any, m: any) => (ws.data.tunnel ? tunnelHandlers : websocket).message(ws, m),
    close: (ws: any, ...a: any[]) => ws.data.tunnel ? tunnelHandlers.close(ws) : (websocket.close as any)(ws, ...a) },
});
console.log('[backend] listening on :3000');
