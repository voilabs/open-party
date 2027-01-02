const req = (k: string) => { const v = process.env[k]; if (!v) throw new Error(`${k} is required`); return v; };
const num = (k: string, d: number) => { const n = Number(process.env[k]); return Number.isFinite(n) && n > 0 ? n : d; };
export const env = {
  // The app's address (app.openparty.me): where people use the site, and the only browser origin the API answers.
  publicUrl: req('PUBLIC_URL').replace(/\/$/, ''),
  // The API's own address (api.openparty.me). Unset: the API is served under the app's host, as before.
  apiUrl: (process.env.API_URL || process.env.PUBLIC_URL || '').replace(/\/$/, ''),
  // Parent domain for the session cookie (openparty.me), so the app's server can read it too. Unset: host-only cookie.
  cookieDomain: (process.env.COOKIE_DOMAIN || '').trim(),
  databaseUrl: req('DATABASE_URL'),
  redisUrl: process.env.REDIS_URL || 'redis://redis:6379',
  authSecret: req('BETTER_AUTH_SECRET'),
  workerSecret: req('WORKER_SECRET'),
  // "id=browserUrl|streamerUrl,id2=..." — seeds the workers table; more can be added from the admin panel.
  workers: (process.env.WORKERS || '').split(',').filter(Boolean).map((s) => { const [id, urls] = s.split('='); const [browserUrl, streamerUrl] = urls.split('|'); return { id, browserUrl, streamerUrl }; }),
  turnUrls: (process.env.TURN_URLS || '').split(',').filter(Boolean),
  turnSecret: process.env.TURN_SECRET || '',
  smtpUrl: process.env.SMTP_URL || '',
  mailFrom: process.env.MAIL_FROM || 'open party <no-reply@localhost>',
  google: { id: process.env.GOOGLE_CLIENT_ID || '', secret: process.env.GOOGLE_CLIENT_SECRET || '' },
  github: { id: process.env.GITHUB_CLIENT_ID || '', secret: process.env.GITHUB_CLIENT_SECRET || '' },
  adminEmails: (process.env.ADMIN_EMAILS || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
  // Who runs this server (the data controller). Shown on the privacy and terms pages; without it those pages say it is missing.
  operator: { name: (process.env.LEGAL_NAME || '').trim(), address: (process.env.LEGAL_ADDRESS || '').trim(), email: (process.env.LEGAL_EMAIL || '').trim(), kep: (process.env.LEGAL_KEP || '').trim(), registry: (process.env.LEGAL_REGISTRY || '').trim() },
  homepage: process.env.HOMEPAGE || 'https://encriva.com/?spyView=0',
  searchUrl: process.env.SEARCH_URL || 'https://encriva.com/search?spyView=0&q=',
  defaults: {
    maxRoomsPerUser: num('MAX_ROOMS_PER_USER', 3),
    maxSessionsPerUser: num('MAX_SESSIONS_PER_USER', 2),
    roomMaxMembers: num('ROOM_MAX_MEMBERS', 10),
    idleMin: num('SESSION_IDLE_MIN', 10),
    maxMin: num('SESSION_MAX_MIN', 180),
    reconnectGraceSec: num('RECONNECT_GRACE_SEC', 60),
  },
  // GIPHY search in the chat's GIF and sticker picker; without a key only the built-in stickers are offered
  giphyKey: (process.env.GIPHY_API_KEY || '').trim(),
  // Polar (payments, merchant of record). Without a token and product, the subscription section says payments are not set up.
  // POLAR_SERVER=sandbox uses Polar's test environment (test cards, no real money); production only when set explicitly.
  polar: { token: process.env.POLAR_ACCESS_TOKEN || '', webhookSecret: process.env.POLAR_WEBHOOK_SECRET || '', productId: process.env.POLAR_PRODUCT_ID || '',
    api: process.env.POLAR_SERVER === 'production' ? 'https://api.polar.sh' : 'https://sandbox-api.polar.sh', sandbox: process.env.POLAR_SERVER !== 'production' },
  // Operator-fixed stream settings: when set, every room uses them and nobody can change them.
  locks: lockedSettings(),
};

function lockedSettings() {
  const e = process.env, out: { quality?: number; fps?: number; codec?: 'h264' | 'vp8'; viewport?: 'desktop' | 'mobile'; viewW?: number; viewH?: number } = {};
  const q = +(e.LOCK_QUALITY || ''); if ([480, 720, 1080].includes(q)) out.quality = q;
  const f = +(e.LOCK_FPS || ''); if ([24, 30, 48, 60].includes(f)) out.fps = f;
  if (e.LOCK_CODEC === 'h264' || e.LOCK_CODEC === 'vp8') out.codec = e.LOCK_CODEC;
  if (e.LOCK_VIEWPORT === 'desktop' || e.LOCK_VIEWPORT === 'mobile') out.viewport = e.LOCK_VIEWPORT;
  const r = /^(\d{3,4})x(\d{3,4})$/.exec(e.LOCK_RESOLUTION || '');
  if (r && +r[1] >= 800 && +r[1] <= 1920 && +r[2] >= 600 && +r[2] <= 1200) { out.viewW = +r[1]; out.viewH = +r[2]; }
  for (const [k, v] of Object.entries({ LOCK_QUALITY: out.quality, LOCK_FPS: out.fps, LOCK_CODEC: out.codec, LOCK_VIEWPORT: out.viewport, LOCK_RESOLUTION: out.viewW }))
    if (e[k] && v === undefined) console.warn(`${k}=${e[k]} geçersiz, yok sayıldı`);
  return out;
}
