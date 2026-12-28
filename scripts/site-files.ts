// What the public site hands out besides pages: the installer (/install.sh) and the Dokploy templates (/dokploy, made by
// apps/site/dokploy/build.mjs from source.json). Both come from the files people really run, so change those and then:
//   bun scripts/site-files.ts write
// `check` fails when the copies are behind or a template can't be made (CI runs it).
import { mkdirSync } from 'node:fs';
import { PARTS, templateOf } from '../apps/site/dokploy/build.mjs';

const root = `${import.meta.dir}/..`, out = `${root}/apps/site`;
const read = async (p: string) => (await Bun.file(`${root}/${p}`).text()).replaceAll('\r\n', '\n');

const compose = JSON.parse(JSON.stringify(Bun.YAML.parse(await read('deploy/compose.yml'))));
for (const name of ['caddy', 'coturn', 'turn-exit']) delete compose.services[name];   // Dokploy brings certificates; coturn is for trying it at home, and turn-exit gets its key from our own service
delete compose.name; delete compose['x-hardening'];
const files: Record<string, string> = {
  'nginx.conf': ['web', 'site', 'backend'].reduce((text, n) => text.replaceAll(`http://${n}:`, `http://openparty-${n}:`), await read('infra/nginx/nginx.conf')),
  'proxy.inc': await read('infra/nginx/proxy.inc'), 'edge.conf': await read('infra/nginx/edge.conf'),
  'seccomp.json': JSON.stringify(JSON.parse(await read('apps/worker/seccomp.json'))),
  'turnserver.conf': await read('infra/turn/turnserver.conf'), 'gate.conf': await read('deploy/gate.conf'),
};
for (const [n, text] of Object.entries(files)) if (/'''|\$\{/.test(text)) throw new Error(`${n} can't go into the template as it is: it contains ''' or \${`);

const made: [string, string][] = [['public/install.sh', await read('install.sh')], ['dokploy/source.json', `${JSON.stringify({ compose, files }, null, 1)}\n`]];
const what = process.argv[2];
if (what === 'write') {
  mkdirSync(`${out}/dokploy`, { recursive: true });
  for (const [p, text] of made) await Bun.write(`${out}/${p}`, text);
  console.log(`wrote ${made.map(([p]) => p).join(', ')}`);
} else if (what === 'check') {
  const old: string[] = [];
  for (const [p, text] of made) { const f = Bun.file(`${out}/${p}`); if (!(await f.exists()) || (await f.text()).replaceAll('\r\n', '\n') !== text) old.push(p); }
  if (old.length) { console.error(`behind: ${old.join(', ')}\nrun: bun scripts/site-files.ts write`); process.exit(1); }
  // Every mix has to be a whole: all it names is in it, every file it mounts is there, and every setting it can't do without has a line.
  const all = Object.keys(PARTS), wrong: string[] = [];
  for (let n = 2; n < 2 << all.length; n++) {   // the lowest bit: your own database
    const parts = all.filter((_, i) => n & (2 << i)), ownDb = !!(n & 1), t = templateOf({ compose, files }, parts, 'example.com', { ownDb }), c = Bun.YAML.parse(t.compose) as any, conf = (Bun.TOML.parse(t.template) as any).config;
    const say = (m: string) => wrong.push(`${parts.join('-')}${ownDb ? ' (own database)' : ''}: ${m}`), given = new Set(conf.env.map((l: string) => l.split('=')[0]));
    for (const [name, s] of Object.entries<any>(c.services)) {
      if (s.image.includes('OP_VERSION') !== (s.pull_policy === 'always')) say(`${name}: Deploy would keep the old image`);
      for (const d of [...Object.keys(s.depends_on ?? {}), ...(String(s.ipc ?? '').startsWith('service:') ? [s.ipc.slice(8)] : [])]) if (!c.services[d]) say(`${name} needs ${d}`);
      for (const net of Array.isArray(s.networks) ? s.networks : Object.keys(s.networks ?? {})) if (!c.networks[net]) say(`${name}: no network ${net}`);
      for (const v of s.volumes ?? []) { const from = v.split(':')[0]; if (from.startsWith('../files/') ? !conf.mounts.some((m: any) => m.filePath === from.slice(9)) : !(from in c.volumes)) say(`${name}: no volume ${from}`); }
    }
    if (!!c.services.openparty !== !!conf.domains?.length || (c.services.openparty && !Array.isArray(c.services.openparty.labels))) say('its domains would not show in Dokploy');
    for (const [, k] of t.compose.matchAll(/\$\{(\w+):\?\}/g)) if (!given.has(k)) say(`no line for ${k}`);
  }
  if (wrong.length) { console.error([...new Set(wrong)].join('\n')); process.exit(1); }
  console.log('site files ok');
} else { console.error('usage: bun scripts/site-files.ts write|check'); process.exit(1); }
