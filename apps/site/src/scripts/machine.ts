// The developer page: the parts that move into a machine, the command that goes with it, and two servers meeting.
import { animate } from 'motion';
import { $, $$, calm, hop, whileSeen } from './motion';

const build = $('[data-build]')!, cmd = $('[data-cmd]', build)!, row = $('[data-domain-row]', build)!, domain = $<HTMLInputElement>('[data-domain-in]', build)!;
const picked = () => $<HTMLInputElement>('input[name="mode"]:checked', build)!;
// Only what can be part of a host name gets into the command.
const host = () => domain.value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/[^a-z0-9.-]/g, '') || 'example.com';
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

const copy = $<HTMLButtonElement>('[data-copy]', build)!, label = $('span', copy)!, before = label.textContent; let back = 0;
copy.addEventListener('click', async () => {
  write(false); const from = $('[data-copy-from]', build)!;
  try { await navigator.clipboard.writeText(from.textContent!.trim()); label.textContent = copy.dataset.done!; hop($('svg', copy), 8); }
  catch { getSelection()?.selectAllChildren(from); }  // not allowed here: it is selected, ready to copy by hand
  clearTimeout(back); back = window.setTimeout(() => { label.textContent = before; }, 1800);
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
