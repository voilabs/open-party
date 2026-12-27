// The setup page: which question comes next, checking the answers, and what is left to do at the end (lib/setup.ts makes the
// command and the code). Nothing typed here is sent or stored anywhere.
import { animate } from 'motion';
import { $, $$, calm, hop, spring } from './motion';
import { ALL, codeWorks, commandOf, dbProblem, domainOf, importOf, isAddress, isDomain, isEmail, isIp, isPrivate, namesOf, needs, readCode, workerLine, type Answers, type Part } from '../lib/setup';

type Step = 'parts' | 'address' | 'admin' | 'db' | 'code' | 'where' | 'done';
const root = $('[data-setup]')!, form = $<HTMLFormElement>('[data-form]', root)!, wrong = $('[data-wrong]', root)!, errors = JSON.parse(root.dataset.errors!) as Record<string, string>;
const tint: Record<Step, string> = { parts: 'leaf', address: 'sky', admin: 'rose', db: 'lilac', code: 'lilac', where: 'sun', done: 'leaf' };
const el = (name: string) => form.elements.namedItem(name) as HTMLInputElement, radio = (name: string) => (form.elements.namedItem(name) as RadioNodeList).value;
const boxes = $$<HTMLInputElement>('input[name="part"]', form), chosen = () => boxes.filter((b) => b.checked).map((b) => b.value as Part);
const pane = (s: Step) => $(`[data-step="${s}"]`, root)!, field = (name: string) => $(`[data-field="${name}"]`, form)!;
const answers = (): Answers => ({ parts: ALL.filter((p) => chosen().includes(p)), domain: el('domain').value, ip: el('ip').value, email: el('email').value, ownDb: radio('db') === 'own', db: el('dbLink').value,
  code: el('code').value, bind: el('bind').value, turnHost: el('turnHost').value, where: radio('where') as Answers['where'], https: !el('proxy').checked, lang: document.documentElement.lang });
const steps = (): Step[] => { const n = needs(chosen()); return ['parts', ...(n.away ? ['code' as const] : []), ...(n.named || n.ip || n.turnHost ? ['address' as const] : []), ...(n.has('api') ? ['admin' as const, 'db' as const] : []), 'where', 'done']; };

let at: Step = 'parts', reached = 0;
const trail = () => {
  const list = steps();
  $$<HTMLButtonElement>('[data-go]', root).forEach((b) => {
    const i = list.indexOf(b.dataset.go as Step); b.hidden = i < 0; b.disabled = i > reached; b.style.order = String(i);
    if (b.dataset.go === at) { b.setAttribute('aria-current', 'step'); b.parentElement!.scrollTo({ left: b.offsetLeft - 60, behavior: calm ? 'auto' : 'smooth' }); } else b.removeAttribute('aria-current');
  });
};

/** Shows what the chosen parts and answers call for. */
const fit = () => {
  const a = answers(), n = needs(a.parts), d = isDomain(a.domain) ? domainOf(a.domain) : 'example.com', pasted = n.away && readCode(a.code).host;
  ALL.forEach((p) => $(`[data-slot="${p}"]`, root)!.classList.toggle('off', !n.has(p)));
  const hint: Record<string, boolean> = { noNode: n.has('api') && !n.has('node'), noTurn: n.has('api') && !n.has('turn'), noApi: !n.has('api') && a.parts.length > 0 && (n.away || n.has('app')) };
  $$('[data-hint]', form).forEach((h) => { h.hidden = !hint[h.dataset.hint!]; });
  $$('[data-named]', form).forEach((h) => { h.hidden = !n.named; }); $('[data-unnamed]', form)!.hidden = n.named;
  field('domain').hidden = !n.named; field('ip').hidden = !n.ip; field('turnHost').hidden = !n.turnHost; field('bind').hidden = !n.bind; field('dbLink').hidden = !a.ownDb;
  el('turnHost').placeholder = pasted || `turn.${d}`;
  $$('[data-name]', form).forEach((li) => { const p = li.dataset.name as Part; li.hidden = !n.has(p); $('b', li)!.textContent = p === 'site' ? d : `${p}.${d}`; });
  $('[data-proxy]', form)!.hidden = !(a.where === 'server' && n.named);
  trail();
};

/** The first thing wrong with this step, as [field, error]. */
const problem = (s: Step): [string, string] | null => {
  const a = answers(), n = needs(a.parts);
  if (s === 'parts') return a.parts.length ? null : ['', 'parts'];
  if (s === 'address') return n.named && !isDomain(a.domain) ? ['domain', 'domain'] : n.ip && !isIp(a.ip) ? ['ip', 'ip']
    : n.turnHost && !(a.turnHost.trim() ? isAddress(a.turnHost) : n.named || readCode(a.code).host) ? ['turnHost', 'turnHost'] : null;
  if (s === 'admin') return isEmail(a.email) ? null : ['email', 'email'];
  if (s === 'db') { const p = a.ownDb && dbProblem(a.db); return p ? ['dbLink', p] : null; }
  if (s === 'code') return !codeWorks(a.parts, a.code) ? ['code', 'code'] : n.bind && !isPrivate(a.bind) ? ['bind', 'bind'] : null;
  return null;
};
const say = (p: [string, string] | null) => {
  $$('.bad', form).forEach((f) => { f.classList.remove('bad'); $('input, textarea', f)!.removeAttribute('aria-invalid'); });
  wrong.textContent = p ? errors[p[1]] : '';
  if (!p?.[0]) return;
  const f = field(p[0]), input = $('input, textarea', f)!; f.classList.add('bad'); input.setAttribute('aria-invalid', 'true'); input.focus();
  if (!calm) animate(f, { x: [0, -9, 9, -5, 0] }, { duration: 0.38 });
};

const facts = (id: string, list: string[]) => { $('[data-facts]', $(`[data-do="${id}"]`, root)!)!.replaceChildren(...list.map((x) => { const li = document.createElement('li'); li.textContent = x; return li; })); };
const texts = (id: string, ...list: string[]) => $$('[data-text]', $(`[data-do="${id}"]`, root)!).forEach((c, i) => { c.textContent = list[i]; c.toggleAttribute('data-long', id === 'paste'); });
/** The end: the list of what is left, with the command or the code in it. */
const finish = async () => {
  const a = answers(), n = needs(a.parts), dok = a.where === 'dokploy', names = namesOf(a), first = n.has('app') ? `app.${domainOf(a.domain)}` : names[0];
  const show: Record<string, boolean> = { dns: n.named, ports: n.has('turn') || (!dok && n.named && a.https), create: dok, paste: dok, deploy: dok, run: !dok, proxy: !dok && n.named && !a.https, tell: n.bind, turn: n.ip && n.away,
    open: n.has('api') && n.has('app'), see: n.named && !(n.has('api') && n.has('app')) };
  if (dok) texts('paste', importOf((await import('../../dokploy/source.json')).default, a)); else texts('run', commandOf(a));
  $('[data-isolated]', root)!.hidden = !(n.has('node') || n.has('turn'));
  if (n.named) { facts('dns', names.map((x) => `${x}${n.ip ? ` → ${a.ip.trim()}` : ''}`)); facts('proxy', names); texts('proxy', 'http://127.0.0.1:8080'); }
  facts('ports', [...(!dok && n.named && a.https ? ['80, 443 (TCP)'] : []), ...(n.has('turn') ? ['3478 (TCP, UDP)', '49160-65535 (UDP)'] : [])]);
  if (n.bind) { const w = workerLine(a); texts('tell', w.setting, w.command); } if (n.ip) texts('turn', a.ip.trim());
  facts('open', [`https://${first}`, a.email.trim()]); facts('see', [n.has('app') || n.has('site') ? `https://${first}` : `https://${first}/api/health`]);
  $$('[data-do]', root).forEach((li) => { li.hidden = !show[li.dataset.do!]; $<HTMLInputElement>('.tick input', li)!.checked = false; });
  $$('[data-crew]', root).forEach((c) => { c.hidden = !n.has(c.dataset.crew as Part); });
};

const go = async (to: Step, back = false) => {
  if (to === 'done') await finish();
  at = to; reached = back ? reached : Math.max(reached, steps().indexOf(to)); say(null); fit();
  document.body.dataset.tint = tint[to];
  (['parts', 'address', 'admin', 'db', 'code', 'where', 'done'] as Step[]).forEach((s) => { pane(s).hidden = s !== to; });
  $('.grid', root)!.hidden = to === 'done'; $('[data-local]', form)!.hidden = to !== 'parts'; $('[data-back]', form)!.hidden = to === 'parts';
  scrollTo({ top: 0, behavior: 'instant' });
  const p = pane(to), first = to === 'where' || to === 'parts' || to === 'db' || to === 'done' ? null : $$('.field', p).find((f) => !f.hidden);
  (first && matchMedia('(pointer: fine)').matches ? $('input, textarea', first) : $$('h2', p).find((h) => !h.hidden))?.focus({ preventScroll: true });
  if (calm) return;
  if (to === 'done') animate($$('.todo > li:not([hidden])', p), { opacity: [0, 1], y: [34, 0] }, { ...spring, delay: (i) => i * 0.07 }); else animate(p, { opacity: [0, 1], x: [back ? -46 : 46, 0] }, spring);
  $$(to === 'done' ? '[data-crew]:not([hidden]) .critter' : '[data-slot]:not(.off) .critter', root).forEach((c, i) => setTimeout(() => hop(c, to === 'done' ? 22 : 13), 120 + i * 70));
};

form.addEventListener('submit', (e) => { e.preventDefault(); const p = problem(at); if (p) { say(p); return; } const list = steps(); go(list[list.indexOf(at) + 1]); });
form.addEventListener('input', (e) => {
  const t = e.target as HTMLInputElement; if (wrong.textContent) say(null);
  if (t.name === 'part') { reached = 0; if (t.checked) setTimeout(() => hop($(`[data-slot="${t.value}"] .critter`, root), 14), 380); }
  fit(); if (t.name === 'db' && t.value === 'own') el('dbLink').focus({ preventScroll: true });
});
const before = () => { const list = steps(); go(list[Math.max(0, list.indexOf(at) - 1)], true); };
$$('[data-back]', root).forEach((b) => b.addEventListener('click', before));
$('[data-again]', root)!.addEventListener('click', () => { form.reset(); reached = 0; go('parts', true); });
$$('[data-go]', root).forEach((b) => b.addEventListener('click', () => {
  const list = steps(), to = b.dataset.go as Step, i = list.indexOf(to), bad = list.slice(0, i).find((s) => problem(s));   // an answer changed on the way may no longer do
  if (bad && bad !== to) { go(bad, true).then(() => say(problem(bad))); return; }
  go(to, i < list.indexOf(at));
}));
$$('.todo .tick input', root).forEach((i) => (i as HTMLInputElement).addEventListener('change', () => {
  if ((i as HTMLInputElement).checked) $$('[data-crew]:not([hidden]) .critter', root).forEach((c, n) => setTimeout(() => hop(c, 18), n * 60));
}));
$$('[data-copy]', root).forEach((b) => {
  const from = $('[data-text]', b.parentElement!)!, label = $('span', b)!, usual = label.textContent; let timer = 0;
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(from.textContent!); label.textContent = b.dataset.done!; hop($('svg', b), 8); }
    catch { getSelection()?.selectAllChildren(from); }   // not allowed here: it is selected, ready to copy by hand
    clearTimeout(timer); timer = window.setTimeout(() => { label.textContent = usual; }, 1800);
  });
});
go('parts');
