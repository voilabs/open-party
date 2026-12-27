// What the public site hands out besides pages: the installer (/install.sh) and the Dokploy templates (/dokploy).
// Both are made from the files people really run, so change those and then:  bun scripts/site-files.ts write
// `check` fails when the copies are behind (CI runs it).
import { mkdirSync } from 'node:fs';

const root = `${import.meta.dir}/..`, out = `${root}/apps/site`;
const read = async (p: string) => (await Bun.file(`${root}/${p}`).text()).replaceAll('\r\n', '\n');
const note = '# Made by scripts/site-files.ts from deploy/compose.yml. Change that file, not this one.\n';

// ---- Dokploy: deploy/compose.yml behind Dokploy's own Traefik, once for everything and once for each part you can host alone ----
type Part = 'api' | 'web' | 'site' | 'node' | 'turn';
const MODES: Record<string, Part[]> = { full: ['api', 'web', 'site', 'node', 'turn'], app: ['web'], web: ['web', 'site'], api: ['api'], node: ['node'], turn: ['turn'] };
const source = Bun.YAML.parse(await read('deploy/compose.yml'));

// The door joins Dokploy's network, where other apps may also call something "web" or "backend". So it asks for its
// neighbours by names nobody else has.
const near = ['web', 'site', 'backend'], alias = (n: string) => `openparty-${n}`;
const texts: Record<string, string> = {
  'nginx.conf': near.reduce((text, n) => text.replaceAll(`http://${n}:`, `http://${alias(n)}:`), await read('infra/nginx/nginx.conf')),
  'proxy.inc': await read('infra/nginx/proxy.inc'), 'edge.conf': await read('infra/nginx/edge.conf'),
  'seccomp.json': JSON.stringify(JSON.parse(await read('apps/worker/seccomp.json'))),
  'turnserver.conf': await read('infra/turn/turnserver.conf'), 'gate.conf': await read('deploy/gate.conf'),
};
for (const [n, text] of Object.entries(texts)) if (/'''|\$\{/.test(text)) throw new Error(`${n} can't go into the template as it is: it contains ''' or \${`);
const file = (n: string, to: string) => `../files/${n}:${to}:ro`;

function composeFor(mode: string, parts: Part[]) {
  const c = JSON.parse(JSON.stringify(source)), has = (p: Part) => parts.includes(p);   // a copy, so shared lists are written out
  delete c.name; delete c['x-hardening'];
  const wanted = [...parts, ...(has('node') && !has('api') ? ['gate'] : [])];
  let s: any = Object.fromEntries(Object.entries<any>(c.services).filter(([, x]) => x.profiles.some((p: string) => wanted.includes(p))));
  for (const x of Object.values<any>(s)) delete x.profiles;

  // The addresses all follow from DOMAIN, so it is the one thing to change.
  const urls: Record<string, string> = { PUBLIC_URL: 'https://app.${DOMAIN:?}', API_URL: 'https://api.${DOMAIN:?}', SITE_URL: 'https://${DOMAIN:?}', COOKIE_DOMAIN: '${DOMAIN:?}',
    API_INTERNAL_URL: has('api') ? 'http://backend:3000' : 'https://api.${DOMAIN:?}' };
  const turn = has('turn') ? 'turn:${TURN_HOST:-${DOMAIN:?}}:3478' : 'turn:${TURN_HOST:?}:3478', TURN_URLS = `${turn}?transport=udp,${turn}?transport=tcp`;
  for (const n of near) if (s[n]) s[n].networks = Object.fromEntries(s[n].networks.map((x: string) => [x, x === 'public' ? { aliases: [alias(n)] } : {}]));
  for (const n of ['web', 'site']) if (s[n]) for (const k of Object.keys(s[n].environment)) if (k in urls) s[n].environment[k] = urls[k];
  if (s.backend) {
    const { API_INTERNAL_URL: _, ...own } = urls;
    Object.assign(s.backend.environment, own, { TURN_URLS, WORKERS: has('node') ? '${WORKERS:-w1=http://worker:9400|http://streamer:9500}' : '${WORKERS:-}' });
  }
  if (s.worker) {
    s.worker.security_opt = ['no-new-privileges:true', 'seccomp=../files/seccomp.json'];
    s.worker.environment.WORKER_SECRET = s.streamer.environment.STREAMER_SECRET = '${WORKER_SECRET:?}';
    Object.assign(s.streamer.environment, { TURN_URLS, TURN_SECRET: '${TURN_SECRET:?}' });
  }
  if (s.gate) { s.gate.volumes = [file('gate.conf', '/etc/nginx/nginx.conf')]; s.gate.ports = s.gate.ports.map((p: string) => p.replace('${NODE_BIND:-127.0.0.1}', '${NODE_BIND:?}')); }
  if (s.turn) {
    s.turn.volumes = [file('turnserver.conf', '/etc/coturn/turnserver.conf')];
    // The image runs $(...) in its arguments itself.
    s.turn.command = s.turn.command.map((x: string) => x.startsWith('--external-ip') ? '--external-ip=${TURN_PUBLIC_IP:-$$(detect-external-ip)}' : x.replace('${TURN_SECRET:-}', '${TURN_SECRET:?}'));
  }
  if (s.nginx) {
    const { nginx, ...rest } = s, name = mode === 'full' ? 'openparty' : `openparty-${mode}`;   // a server can hold two parts side by side
    const rule = [has('site') && '${DOMAIN:?}', has('web') && 'app.${DOMAIN:?}', has('api') && 'api.${DOMAIN:?}'].filter(Boolean).map((h) => `Host(\`${h}\`)`).join(' || ');
    delete nginx.ports;
    Object.assign(nginx, {
      volumes: [file('nginx.conf', '/etc/nginx/nginx.conf'), file('proxy.inc', '/etc/nginx/proxy.inc'), file('edge.conf', '/etc/nginx/edge.conf')],
      networks: ['public', 'dokploy-network'],
      expose: ['8080'],
      labels: {
        'traefik.enable': 'true',
        'traefik.docker.network': 'dokploy-network',
        [`traefik.http.services.${name}.loadbalancer.server.port`]: '8080',
        ...Object.fromEntries([[name, 'websecure'], [`${name}-http`, 'web']].flatMap(([r, entry]) => [
          [`traefik.http.routers.${r}.rule`, rule], [`traefik.http.routers.${r}.entrypoints`, entry], [`traefik.http.routers.${r}.service`, name],
        ])),
        [`traefik.http.routers.${name}.tls.certresolver`]: 'letsencrypt',
        [`traefik.http.routers.${name}-http.middlewares`]: 'redirect-to-https@file',
      },
    });
    s = { openparty: nginx, ...rest };
    c.networks['dokploy-network'] = { external: true };
  }
  c.services = s;
  const nets = new Set(Object.values<any>(s).flatMap((x) => Array.isArray(x.networks) ? x.networks : Object.keys(x.networks ?? {})));
  const vols = new Set(Object.values<any>(s).flatMap((x) => (x.volumes ?? []).map((v: string) => v.split(':')[0])));
  const keep = (all: any, used: Set<string>) => Object.fromEntries(Object.entries(all).filter(([k]) => used.has(k)));
  c.networks = keep(c.networks, nets); c.volumes = keep(c.volumes, vols);
  for (const k of ['networks', 'volumes']) if (!Object.keys(c[k]).length) delete c[k];
  return `${note}${Bun.YAML.stringify(c, null, 2)}\n`;
}

function templateFor(parts: Part[], compose: string) {
  const has = (p: Part) => parts.includes(p), env: string[] = [], say = (...l: string[]) => env.push(...l);
  if (has('api') || has('web')) {
    const names = [has('site') && 'it', has('web') && 'app.', has('api') && 'api.'].filter(Boolean);
    say(`# Your domain. Point ${names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]} to this server.${has('api') ? '' : ' The API must run at api. under the same domain.'}`, 'DOMAIN=__DOMAIN__');
  }
  if (has('api')) say('# Your e-mail address: the account that signs up with it becomes the admin.', 'ADMIN_EMAILS=',
    '# Keep these. A new DATA_KEY makes old chat unreadable.', 'POSTGRES_PASSWORD=${password:40}', 'BETTER_AUTH_SECRET=${password:64}', 'DATA_KEY=${password:64}');
  if (has('api')) say('# Streaming and TURN servers on other machines need the same two.', 'WORKER_SECRET=${password:64}', 'TURN_SECRET=${password:64}');
  else if (has('node')) say('# Copy these two from the settings of your API.', 'WORKER_SECRET=', 'TURN_SECRET=');
  else if (has('turn')) say('# Copy this from the settings of your API.', 'TURN_SECRET=');
  if (has('api') && !has('node')) say('# Your streaming servers, by their private address, separated by commas: name=http://10.0.0.7:9400|http://10.0.0.7:9500', 'WORKERS=');
  if (has('node') && !has('api')) say('# The private address of this machine, such as its WireGuard or Tailscale one. The API reaches ports 9400 and 9500 there,', '# without encryption: never use a public address.', 'NODE_BIND=');
  if (has('node')) say("# Rooms at once, about 2.5 GB of memory each. The CPU numbers can't be higher than what the server has.", 'WORKER_MAX_SESSIONS=2', 'WORKER_MEMORY=6g', 'WORKER_CPUS=2', 'STREAMER_CPUS=2');
  if (has('turn') && has('api')) say("# Set these only when your domain is behind a proxy such as Cloudflare: the server's own address.", 'TURN_HOST=', 'TURN_PUBLIC_IP=');
  else if (has('turn')) say('# The public address of this machine. Empty: it finds out by itself.', 'TURN_PUBLIC_IP=');
  else if (has('api') || has('node')) say('# The public address of your TURN server.', 'TURN_HOST=');
  if (has('api')) say('# Mail is optional. With it, new accounts must confirm their address.', 'SMTP_URL=', 'MAIL_FROM=');
  const mounts = Object.entries(texts).filter(([n]) => compose.includes(`../files/${n}`));
  return `${note}[variables]\n\n[config]\nenv = [\n${env.map((l) => `  ${JSON.stringify(l)},\n`).join('')}]\ndomains = []\n${
    mounts.map(([n, text]) => `\n[[config.mounts]]\nfilePath = "${n}"\ncontent = '''\n${text.trimEnd()}\n'''\n`).join('')}`;
}

const made: [string, string][] = [['public/install.sh', await read('install.sh')]];
for (const [mode, parts] of Object.entries(MODES)) {
  const compose = composeFor(mode, parts);
  made.push([`dokploy/${mode}/docker-compose.yml`, compose], [`dokploy/${mode}/template.toml`, templateFor(parts, compose)]);
}
const what = process.argv[2];
if (what === 'write') {
  for (const mode of Object.keys(MODES)) mkdirSync(`${out}/dokploy/${mode}`, { recursive: true });
  for (const [p, text] of made) await Bun.write(`${out}/${p}`, text);
  console.log(`wrote ${made.length} files`);
} else if (what === 'check') {
  const old: string[] = [];
  for (const [p, text] of made) { const f = Bun.file(`${out}/${p}`); if (!(await f.exists()) || (await f.text()).replaceAll('\r\n', '\n') !== text) old.push(p); }
  if (old.length) { console.error(`behind: ${old.join(', ')}\nrun: bun scripts/site-files.ts write`); process.exit(1); }
  console.log('site files ok');
} else { console.error('usage: bun scripts/site-files.ts write|check'); process.exit(1); }
