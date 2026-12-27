// What the setup page's answers turn into: one command for install.sh, or one code for Dokploy's Import box. It all happens in
// the browser, because the answers can hold a database password. install.sh and dokploy/build.mjs decide what is asked for.
import { PARTS, templateOf } from '../../dokploy/build.mjs';

export type Part = keyof typeof PARTS;
export interface Answers {
  parts: Part[]; domain: string; ip: string; email: string; ownDb: boolean; db: string;
  /** What was pasted from the main server: its install code, or the lines of its Environment tab. */
  code: string; bind: string; turnHost: string; where: 'dokploy' | 'server'; https: boolean; lang: string;
}
export const ALL = Object.keys(PARTS) as Part[];
/** What the choice of parts makes necessary. `away`: this machine joins an API that runs somewhere else. */
export const needs = (parts: Part[]) => {
  const has = (p: Part) => parts.includes(p), away = !has('api') && (has('node') || has('turn'));
  return { has, away, named: has('app') || has('site') || has('api'), ip: has('turn'), turnHost: !has('turn') && (has('api') || has('node')), bind: away && has('node') };
};

const HOST = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/;
const IP = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?!$)|$)){4}$/;
const PRIVATE = /^(?:127\.|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/;
/** "https://app.example.com/x" -> "example.com": app. and api. are put in front later. */
export const domainOf = (text: string) => text.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/:?#].*$/, '').replace(/^(?:app|api|www)\.(?=[^.]+\.)/, '');
export const isDomain = (s: string) => HOST.test(domainOf(s));
export const isIp = (s: string) => IP.test(s.trim()) && !PRIVATE.test(s.trim());
export const isPrivate = (s: string) => IP.test(s.trim()) && PRIVATE.test(s.trim());
export const isAddress = (s: string) => IP.test(s.trim()) || HOST.test(s.trim().toLowerCase());
export const isEmail = (s: string) => /^[\w.%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(s.trim());
/** Compose would read a $ as the start of a name, and a ' would end the quotes in the command. */
export const dbOf = (s: string) => s.trim().replaceAll('$', '%24').replaceAll("'", '%27');
export const dbProblem = (s: string): '' | 'db' | 'dbLocal' => {
  if (!/^postgres(ql)?:\/\/[^\s"@/]+@[^\s"/@]+\/[^\s"]+$/.test(s.trim())) return 'db';
  try { return /^(localhost|127\.|\[)/.test(new URL(s.trim().replace(/^postgres(ql)?:/, 'http:')).hostname) ? 'dbLocal' : ''; } catch { return 'db'; }
};

/** The secrets in what was pasted, and where its TURN server is. */
export const readCode = (text: string) => {
  let raw = text.trim();
  try { const plain = atob(raw.replace(/\s/g, '')); if (plain.startsWith('op1|')) { const [, worker, turn, urls] = plain.split('|'); return { worker, turn, host: /turn:([^:?]+):/.exec(urls)?.[1] ?? '' }; } } catch { /* not a code: lines, then */ }
  const line = (k: string) => (new RegExp(`^[ \\t]*${k}[ \\t]*=[ \\t]*["']?([^"'\\s]*)`, 'm').exec(raw)?.[1] ?? ''), safe = (v: string) => /^[\w-]{16,}$/.test(v) ? v : '';
  const domain = line('DOMAIN'), host = line('TURN_HOST') || /turn:([^:?]+):/.exec(line('TURN_URLS'))?.[1] || (domain && `${/^\s*TURN_PUBLIC_IP=/m.test(raw) ? 'api' : 'turn'}.${domain}`);
  return { worker: safe(line('WORKER_SECRET')), turn: safe(line('TURN_SECRET')), host };
};
export const codeWorks = (parts: Part[], text: string) => { const c = readCode(text); return !!c.turn && (!parts.includes('node') || !!c.worker); };

const urlsOf = (host: string) => `turn:${host}:3478?transport=udp,turn:${host}:3478?transport=tcp`;
const turnOf = (a: Answers) => a.parts.includes('turn') ? a.ip.trim() : a.turnHost.trim().toLowerCase() || (needs(a.parts).away && readCode(a.code).host) || `turn.${domainOf(a.domain)}`;
const word = (s: string) => /^[\w@%+=:,./-]+$/.test(s) ? s : `'${s.replaceAll("'", `'\\''`)}'`;

export function commandOf(a: Answers) {
  const n = needs(a.parts), args = ['--parts', a.parts.map((p) => PARTS[p][0]).join(',')];
  if (n.named) args.push('--domain', domainOf(a.domain), a.https ? '--https' : '--no-https');
  if (n.has('api')) { args.push('--admin', a.email.trim()); if (a.ownDb) args.push('--db', dbOf(a.db)); }
  if (n.ip) args.push('--public-ip', a.ip.trim());
  if (n.has('api') && !n.has('turn')) args.push('--turn-host', turnOf(a));
  if (n.away) { const c = readCode(a.code); args.push('--join', btoa(`op1|${n.has('node') ? c.worker : ''}|${c.turn}|${urlsOf(turnOf(a))}|`)); }
  if (n.bind) args.push('--bind', a.bind.trim());
  if (a.lang === 'tr') args.push('--lang', 'tr');
  return `curl -fsSL https://openparty.me/install.sh | sudo sh -s -- ${args.map(word).join(' ')}`;
}

const secret = () => [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
/** What Dokploy's Import box takes: the compose file and the settings, with every answer already in them. */
export function importOf(source: unknown, a: Answers) {
  const n = needs(a.parts), c = readCode(a.code), api = n.has('api');
  const set: Record<string, string> = {
    WORKER_SECRET: api ? secret() : c.worker, TURN_SECRET: api ? secret() : c.turn, TURN_HOST: turnOf(a), TURN_PUBLIC_IP: n.ip ? a.ip.trim() : '',
    ADMIN_EMAILS: a.email.trim(), DATABASE_URL: a.ownDb ? dbOf(a.db) : '', NODE_BIND: a.bind.trim(),
  };
  const { compose, template } = templateOf(source, a.parts, domainOf(a.domain) || 'example.com', { ownDb: api && a.ownDb, set });
  let bytes = ''; for (const b of new TextEncoder().encode(JSON.stringify({ compose, config: template }))) bytes += String.fromCharCode(b);
  return btoa(bytes);
}

export const namesOf = (a: Answers) => { const n = needs(a.parts), d = domainOf(a.domain); return [n.has('site') && d, n.has('app') && `app.${d}`, n.has('api') && `api.${d}`].filter(Boolean) as string[]; };
/** What the API has to be told about a new streaming server: a setting on Dokploy, a command elsewhere. */
export const workerLine = (a: Answers) => ({ setting: `ev2=http://${a.bind.trim()}:9400|http://${a.bind.trim()}:9500`, command: `sudo /opt/openparty/openparty add-node ev2 ${a.bind.trim()}` });
