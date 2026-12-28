// The Dokploy template for any mix of parts. source.json holds what it is made from: deploy/compose.yml and the settings
// files, put there by scripts/site-files.ts. Everything here runs behind Dokploy's own Traefik.

/** Part in the link -> [profile in deploy/compose.yml, name on Dokploy's card]. This order is the order in the link. */
export const PARTS = { app: ['web', 'app'], site: ['site', 'site'], api: ['api', 'API'], node: ['node', 'streaming'], turn: ['turn', 'TURN'] };
const ALL = Object.keys(PARTS);
/** "app-api" -> ['app', 'api'], in a fixed order; null when a part is unknown or named twice. Nothing: everything. */
export const partsOf = (text) => {
  if (!text) return ALL;
  const asked = text.split('-');
  return asked.every((p) => Object.hasOwn(PARTS, p)) && new Set(asked).size === asked.length ? ALL.filter((p) => asked.includes(p)) : null;
};
export const keyOf = (parts) => parts.length === ALL.length ? '' : parts.join('-');
export const nameOf = (parts) => parts.length === ALL.length ? 'Open Party' : `Open Party: ${parts.map((p) => PARTS[p][1]).join(' + ')}`;

const file = (n, to) => `../files/${n}:${to}:ro`;
const near = ['web', 'site', 'backend'];
/** The addresses this mix answers at. */
const namesOf = (parts, domain) => [parts.includes('site') && domain, parts.includes('app') && `app.${domain}`, parts.includes('api') && `api.${domain}`].filter(Boolean);

function composeFor(source, parts, ownDb) {
  const c = structuredClone(source.compose), has = (p) => parts.includes(p);
  const wanted = [...parts.map((p) => PARTS[p][0]), ...(has('node') && !has('api') ? ['gate'] : [])];
  let s = Object.fromEntries(Object.entries(c.services).filter(([, x]) => x.profiles.some((p) => wanted.includes(p))));
  for (const x of Object.values(s)) {
    delete x.profiles;
    if (x.volumes) x.volumes = x.volumes.filter((v) => !v.startsWith('./ops/'));   // Dokploy does the updating here, not our own service
    if (x.image.includes('OP_VERSION')) x.pull_policy = 'always';   // so Dokploy's Deploy button also brings the newest version
  }

  // The addresses all follow from DOMAIN, so it is the one thing to change.
  const urls = { PUBLIC_URL: 'https://app.${DOMAIN:?}', API_URL: 'https://api.${DOMAIN:?}', SITE_URL: 'https://${DOMAIN:?}', COOKIE_DOMAIN: '${DOMAIN:?}',
    API_INTERNAL_URL: has('api') ? 'http://backend:3000' : 'https://api.${DOMAIN:?}' };
  // api. points to this very machine when both are here; the bare domain may be somewhere else. Without TURN here the API
  // still starts, so you can add one later.
  const turn = has('api') ? `turn:\${TURN_HOST:-${has('turn') ? 'api' : 'turn'}.\${DOMAIN:?}}:3478` : 'turn:${TURN_HOST:?}:3478', TURN_URLS = `${turn}?transport=udp,${turn}?transport=tcp`;
  // Only the door joins Dokploy's network, where other apps may also call something "web" or "backend". So it knows its
  // neighbours by names nobody else has (see source.json's nginx.conf).
  for (const n of near) if (s[n]) s[n].networks = Object.fromEntries(s[n].networks.map((x) => [x, x === 'public' ? { aliases: [`openparty-${n}`] } : {}]));
  for (const n of ['web', 'site']) if (s[n]) for (const k of Object.keys(s[n].environment)) if (k in urls) s[n].environment[k] = urls[k];
  if (s.backend) {
    const { API_INTERNAL_URL: _, ...own } = urls;
    Object.assign(s.backend.environment, own, { TURN_URLS, WORKERS: has('node') ? '${WORKERS:-w1=http://worker:9400|http://streamer:9500}' : '${WORKERS:-}' });
  }
  if (s.backend && ownDb) {
    // The database may be one of Dokploy's own, so the API joins that network too. Its other neighbours then get names of
    // their own, for the same reason as above.
    s.backend.environment.DATABASE_URL = '${DATABASE_URL:?}'; delete s.postgres; delete s.backend.depends_on.postgres;
    const own = (n) => { s[n].networks = Object.fromEntries((Array.isArray(s[n].networks) ? s[n].networks : Object.keys(s[n].networks)).map((x) => [x, { aliases: [`openparty-${n}`] }])); };
    s.backend.networks['dokploy-network'] = {}; own('redis'); s.backend.environment.REDIS_URL = 'redis://openparty-redis:6379';
    if (s.worker) { own('worker'); own('streamer'); s.backend.environment.WORKERS = '${WORKERS:-w1=http://openparty-worker:9400|http://openparty-streamer:9500}'; }
  } else if (s.backend) s.backend.environment.DATABASE_URL = 'postgres://openparty:${POSTGRES_PASSWORD:?}@postgres:5432/openparty';
  if (s.worker) {
    s.worker.security_opt = ['no-new-privileges:true', 'seccomp=../files/seccomp.json'];
    s.worker.environment.WORKER_SECRET = s.streamer.environment.STREAMER_SECRET = '${WORKER_SECRET:?}';
    Object.assign(s.streamer.environment, { TURN_URLS, TURN_SECRET: '${TURN_SECRET:?}' });
  }
  if (s.gate) { s.gate.volumes = [file('gate.conf', '/etc/nginx/nginx.conf')]; s.gate.ports = s.gate.ports.map((p) => p.replace('${NODE_BIND:-127.0.0.1}', '${NODE_BIND:?}')); }
  if (s.turn) {
    s.turn.volumes = [file('turnserver.conf', '/etc/coturn/turnserver.conf')];
    // Nothing fetches a new secret here (that is our own service's work), so it is a plain setting.
    delete s.turn.entrypoint; delete s.turn.environment; delete s.turn.tmpfs;
    // The image runs $(...) in its arguments itself.
    s.turn.command = [...s.turn.command.map((x) => x.startsWith('--external-ip') ? '--external-ip=${TURN_PUBLIC_IP:-$$(detect-external-ip)}' : x), '--static-auth-secret=${TURN_SECRET:?}'];
  }
  if (s.nginx) {
    const { nginx, ...rest } = s;
    // Traefik drops a router that two containers define differently, so the names carry this service's own name.
    const name = 'openparty-${COMPOSE_PROJECT_NAME}', rule = namesOf(parts, '${DOMAIN:?}').map((h) => `Host(\`${h}\`)`).join(' || ');
    delete nginx.ports;
    Object.assign(nginx, {
      volumes: [file('nginx.conf', '/etc/nginx/nginx.conf'), file('proxy.inc', '/etc/nginx/proxy.inc'), file('edge.conf', '/etc/nginx/edge.conf')],
      networks: ['public', 'dokploy-network'],
      expose: ['8080'],
      healthcheck: { ...nginx.healthcheck, interval: '5s' },   // Traefik sends nobody here before the first check
      // A list: Dokploy adds the labels of its Domains tab only to a list. Its own routers know nothing of certificates, so
      // these go first.
      labels: [
        'traefik.enable=true',
        'traefik.docker.network=dokploy-network',
        `traefik.http.services.${name}.loadbalancer.server.port=8080`,
        ...[[name, 'websecure'], [`${name}-http`, 'web']].flatMap(([r, entry]) => [
          `traefik.http.routers.${r}.rule=${rule}`, `traefik.http.routers.${r}.entrypoints=${entry}`, `traefik.http.routers.${r}.service=${name}`, `traefik.http.routers.${r}.priority=1000`,
        ]),
        `traefik.http.routers.${name}.tls.certresolver=letsencrypt`,
        `traefik.http.routers.${name}-http.middlewares=redirect-to-https@file`,
      ],
    });
    s = { openparty: nginx, ...rest };
    c.networks['dokploy-network'] = { external: true };
  }
  const nets = new Set(Object.values(s).flatMap((x) => Array.isArray(x.networks) ? x.networks : Object.keys(x.networks ?? {})));
  const vols = new Set(Object.values(s).flatMap((x) => (x.volumes ?? []).map((v) => v.split(':')[0])));
  const keep = (all, used) => Object.fromEntries(Object.entries(all).filter(([k]) => used.has(k)));
  const out = { services: s, networks: keep(c.networks, nets), volumes: keep(c.volumes, vols) };
  for (const k of ['networks', 'volumes']) if (!Object.keys(out[k]).length) delete out[k];
  return yaml(out);
}

/** Just enough YAML for a compose file. Text is always quoted the JSON way, which YAML reads as it is. */
function yaml(v, pad = '') {
  const inline = (x) => x === null || typeof x !== 'object' ? JSON.stringify(x) : !Object.keys(x).length ? (Array.isArray(x) ? '[]' : '{}')
    : Array.isArray(x) && x.every((y) => typeof y !== 'object') && JSON.stringify(x).length < 90 ? `[${x.map((y) => JSON.stringify(y)).join(', ')}]` : null;
  return Array.isArray(v) ? v.map((x) => `${pad}- ${inline(x)}\n`).join('')
    : Object.entries(v).map(([k, x]) => { const one = inline(x); return one === null ? `${pad}${k}:\n${yaml(x, `${pad}  `)}` : `${pad}${k}: ${one}\n`; }).join('');
}

function templateFor(source, parts, compose, domain, { ownDb, set = {} }) {
  const has = (p) => parts.includes(p), env = [];
  const say = (...l) => env.push(...l.map((x) => { const k = x.slice(0, x.indexOf('=')); return !x.startsWith('#') && set[k] ? `${k}=${set[k]}` : x; }));
  if (has('app') || has('site') || has('api')) {
    say(`# Your domain. Point ${namesOf(parts, domain).join(', ')} to this server.${has('api') ? '' : ` The API is expected at api.${domain}.`}`, `DOMAIN=${domain}`);
  }
  if (has('api')) say('# Your e-mail address: the account that signs up with it becomes the admin.', 'ADMIN_EMAILS=',
    ...(ownDb ? ['# Your PostgreSQL database.', 'DATABASE_URL='] : []),
    '# Keep these. A new DATA_KEY makes old chat unreadable.', ...(ownDb ? [] : ['POSTGRES_PASSWORD=${password:40}']), 'BETTER_AUTH_SECRET=${password:64}', 'DATA_KEY=${password:64}',
    '# Streaming and TURN servers on other machines need the same two.', 'WORKER_SECRET=${password:64}', 'TURN_SECRET=${password:64}');
  else if (has('node')) say('# Copy these two from the settings of your API.', 'WORKER_SECRET=', 'TURN_SECRET=');
  else if (has('turn')) say('# Copy this from the settings of your API.', 'TURN_SECRET=');
  if (has('api') && !has('node')) say('# Your streaming servers, by their private address, separated by commas: name=http://10.0.0.7:9400|http://10.0.0.7:9500', 'WORKERS=');
  if (has('node') && !has('api')) say('# The private address of this machine, such as its WireGuard or Tailscale one. The API reaches ports 9400 and 9500 there,', '# without encryption: never use a public address.', 'NODE_BIND=');
  if (has('node')) say('# Rooms at once, about 2.5 GB of memory each.', 'WORKER_MAX_SESSIONS=2', 'WORKER_MEMORY=6g');
  if (has('turn') && has('api')) say("# Set these only when your domain is behind a proxy such as Cloudflare: the server's own address.", 'TURN_HOST=', 'TURN_PUBLIC_IP=');
  else {
    if (has('api') || has('node')) say(`# The public address of ${has('turn') ? 'this machine' : 'your TURN server'}.${has('api') ? ` Empty: turn.${domain}.` : ''}`, 'TURN_HOST=');
    if (has('turn')) say('# Empty: this machine finds out its public address by itself.', 'TURN_PUBLIC_IP=');
  }
  if (has('api')) say('# Mail is optional. With it, new accounts must confirm their address.', 'SMTP_URL=', 'MAIL_FROM=');
  const mounts = Object.entries(source.files).filter(([n]) => compose.includes(`../files/${n}:`) || compose.includes(`=../files/${n}"`));
  // Isolated: older Dokploys put every service on one more network then. That would let the browser in the room around Tor,
  // and TURN and ipc could not start. A template can say no to it; for an import the setup page asks people to switch it off.
  return `[variables]\n\n[config]\nisolated = false\nenv = [\n${env.map((l) => `  ${JSON.stringify(l)},\n`).join('')}]\n${
    namesOf(parts, domain).map((host) => `\n[[config.domains]]\nserviceName = "openparty"\nhost = "${host}"\nport = 8080\npath = "/"\nhttps = true\n`).join('')}${
    mounts.map(([n, text]) => `\n[[config.mounts]]\nfilePath = "${n}"\ncontent = '''\n${text.trimEnd()}\n'''\n`).join('')}`;
}

/** more.ownDb: the database is elsewhere. more.set: answers that go straight into the settings, by name (the setup page). */
export function templateOf(source, parts, domain, more = {}) {
  const compose = composeFor(source, parts, more.ownDb);
  return { compose, template: templateFor(source, parts, compose, domain, more) };
}
