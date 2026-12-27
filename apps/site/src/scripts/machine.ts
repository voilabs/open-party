// The developer page: the parts that move into a machine, the command that goes with it, and two servers meeting.
import { animate } from 'motion';
import { $, $$, calm, hop, whileSeen } from './motion';

const build = $('[data-build]')!, cmd = $('[data-cmd]', build)!, row = $('[data-domain-row]', build)!, domain = $<HTMLInputElement>('[data-domain-in]', build)!;
const picked = () => $<HTMLInputElement>('input[name="mode"]:checked', build)!;
// Only what can be part of a host name gets into the command.
const hostOf = (i: HTMLInputElement) => i.value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/[^a-z0-9.-]/g, '') || 'example.com';
const host = () => hostOf(domain);
const words = () => { const m = picked(); return `sudo sh install.sh --mode ${m.value}${m.dataset.domain === undefined ? '' : ` --domain ${host()}`}`; };

let typing = 0;
const write = (type: boolean) => {
  clearInterval(typing); const text = words();
  if (!type || calm) { cmd.textContent = text; return; }
  let n = 'sudo sh install.sh --mode '.length;
  typing = window.setInterval(() => { cmd.textContent = text.slice(0, ++n); if (n >= text.length) clearInterval(typing); }, 24);
};
const show = (first = false) => {
  const m = picked(), has = (m.dataset.has ?? '').split(' ');
  $$('[data-part]', build).forEach((s, i) => {
    const on = has.includes(s.dataset.part!), was = !s.classList.contains('off');
    s.classList.toggle('off', !on); if (on && was && !first) setTimeout(() => hop($('.critter', s), 14), i * 60);
  });
  row.hidden = m.dataset.domain === undefined; write(!first);
};
$$('input[name="mode"]', build).forEach((i) => i.addEventListener('change', () => show()));
domain.addEventListener('input', () => write(false));
show(true);

const copies = (copy: HTMLElement, from: HTMLElement) => {
  const label = $('span', copy)!, before = label.textContent; let back = 0;
  copy.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(from.textContent!.trim()); label.textContent = copy.dataset.done!; hop($('svg', copy), 8); }
    catch { getSelection()?.selectAllChildren(from); }  // not allowed here: it is selected, ready to copy by hand
    clearTimeout(back); back = window.setTimeout(() => { label.textContent = before; }, 1800);
  });
};
const copy = $('[data-copy]', build)!;
copy.addEventListener('click', () => write(false));   // before the copying below: never half a typed command
copies(copy, $('[data-copy-from]', build)!);

// The same link in both places: you switch parts on and off and type the domain into it, and Dokploy's dialog takes it, finds
// the card and presses Create. The link, the names and what is asked for follow dokploy/build.mjs: change them together.
const dok = $('[data-dokploy]')!, dokIn = $<HTMLInputElement>('[data-dok-in]', dok)!, dokPart = $('[data-dok-part]', dok)!, src = $('[data-dok-src]', dok)!, card = $('[data-dok-card]', dok)!, go = $('[data-dok-go]', dok)!;
const switches = $$('.picks input', dok) as HTMLInputElement[];
const link = (changed?: string) => {
  const on = switches.filter((s) => s.checked), has = (p: string) => on.some((s) => s.value === p), all = on.length === switches.length;
  const named = has('app') || has('site') || has('api'), domain = hostOf(dokIn), key = all ? '' : on.map((s) => s.value).join('-');
  dokIn.hidden = !named; dokPart.textContent = key && `${named ? '/' : ''}${key}`;
  src.textContent = `https://openparty.me/dokploy/${named ? domain : ''}${dokPart.textContent}`;
  $('[data-dok-name]', dok)!.textContent = all ? 'Open Party' : `Open Party: ${on.map((s) => s.dataset.card).join(' + ')}`;
  const away = !has('api'), notes: Record<string, boolean | string> = {
    admin: has('api'), secrets: away && (has('node') || has('turn')), turnHost: !has('turn') && (has('api') || has('node')) || has('turn') && has('node') && away,
    workers: has('api') && !has('node'), bind: has('node') && away,
    dns: [has('site') && domain, has('app') && `app.${domain}`, has('api') && `api.${domain}`].filter(Boolean).join(', '),
    auto: named, apiAway: away && named && `api.${domain}`, appAway: has('site') && !has('app') && `app.${domain}`, ports: has('turn'),
  };
  notes.ready = !notes.admin && !notes.secrets;
  $$('[data-dok-note]', dok).forEach((n) => { const v = notes[n.dataset.dokNote!]; n.hidden = !v; if (typeof v === 'string') $('b', n)!.textContent = v; });
  $$('[data-dok-who]', dok).forEach((w) => { w.classList.toggle('off', !has(w.dataset.dokWho!)); if (w.dataset.dokWho === changed && has(changed)) setTimeout(() => hop($('.critter', w), 14), 380); });
};
dokIn.addEventListener('input', () => link());
switches.forEach((s) => s.addEventListener('change', () => {
  if (switches.some((x) => x.checked)) return link(s.value);
  s.checked = true; if (!calm) animate(s.nextElementSibling!, { x: [0, -7, 7, -4, 0] }, { duration: 0.35 });   // something has to run
}));
link();
copies($('[data-dok-copy]', dok)!, src);
whileSeen(dok, 5200, () => {
  if (dok.contains(document.activeElement)) return;   // never while you are choosing or typing
  animate(src, { opacity: [0, 1], y: [14, 0] }, { duration: 0.5 });
  animate(card, { opacity: [0, 0, 1], y: [26, 26, 0], scale: [0.94, 0.94, 1] }, { duration: 1.3, times: [0, 0.55, 1] });
  animate(go, { scale: [1, 0.86, 1.08, 1] }, { duration: 0.5, delay: 2.1 });
  setTimeout(() => $$('[data-dok-who]:not(.off) .critter', dok).forEach((c, i) => setTimeout(() => hop(c, 14), i * 70)), 2350);
});

// The code travels from one server to the other, the new one answers, and the first one lets it in.
const talk = $('[data-talk]')!, ticket = $('[data-ticket]', talk)!, lines = $$('[data-at]', talk), [a, b] = $$('.sit .critter', talk);
let step = 9;
whileSeen(talk, 1150, () => {
  step = step >= 9 ? 1 : step + 1;
  lines.forEach((l) => l.classList.toggle('wait-for', Number(l.dataset.at) > step));
  if (step === 2) {
    const wide = matchMedia('(min-width: 901px)').matches, far = wide ? talk.clientWidth * 0.66 : talk.clientHeight / 2;
    hop(a);
    animate(ticket, wide ? { x: [0, far], y: [0, -90, 0], rotate: [-8, 10, -3] } : { y: [0, far], rotate: [-8, 8, -3] }, { duration: 1.05, ease: 'easeInOut' });
    animate(ticket, { opacity: [0, 1, 1, 0] }, { duration: 1.25, times: [0, 0.15, 0.8, 1] });
  }
  if (step === 3) hop(b);
  if (step === 6) { hop(a); setTimeout(() => hop(b), 140); }
});
