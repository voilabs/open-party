// The working pieces: the room in the hero, the three steps, the stacked feature panels and the demos. Each looks for its own
// markup, so a page only gets what it shows.
import { animate, inView, scroll } from 'motion';
import { $, $$, bouncy, calm, hop, spring, whileSeen } from './motion';

const COLORS: Record<string, string> = { '1': '#4f97c8', '2': '#f472b6', '3': '#fbbf24', '4': '#4ade80' };

/** A ring with a name on it, where somebody pointed. */
const ping = (surface: HTMLElement, x: number, y: number, name: string, color: string) => {
  const el = document.createElement('span'), ring = document.createElement('i'), tag = document.createElement('b');
  el.className = 'ping'; el.style.left = `${x}%`; el.style.top = `${y}%`; el.style.setProperty('--c', color);
  tag.textContent = name; el.append(ring, tag); surface.append(el);
  if (!calm) {
    animate(ring, { scale: [0.2, 1.15, 1] }, bouncy);
    animate(tag, { y: [-8, 0], opacity: [0, 1] }, spring);
  }
  setTimeout(() => { if (calm) el.remove(); else animate(el, { opacity: 0, scale: 1.3 }, { duration: 0.3 }).then(() => el.remove()); }, 1900);
};
for (const s of $$('[data-ping]')) s.addEventListener('click', (ev) => {
  const r = s.getBoundingClientRect();
  ping(s, ((ev.clientX - r.left) / r.width) * 100, ((ev.clientY - r.top) / r.height) * 100, s.dataset.you ?? '', COLORS['3']);
});

// HERO: the shared pointer goes round the picture, and hops from friend to friend.
const shot = $('[data-shot]'), film = $('[data-film]'), pointer = $('[data-pointer]');
if (shot && film && pointer) {
  if (!calm) {
    animate(shot, { opacity: [0, 1], y: [90, 0] }, { type: 'spring', stiffness: 110, damping: 20, delay: 0.25 });
  }
  const crew = $$('[data-crew]'), name = $('b', pointer);
  const spots = [[52, 34], [22, 62], [70, 40], [38, 26], [61, 70], [80, 22]];
  const emoji = ['🍿', '😂', '👀', '❤️', '🔥'];
  let turn = 0;
  whileSeen(film, 1500, () => {
    turn++;
    const [x, y] = spots[turn % spots.length];
    if (crew.length && turn % 3 === 0) {
      const who = crew[(turn / 3) % crew.length];
      pointer.style.setProperty('--c', COLORS[who.dataset.crew ?? '1']);
      if (name) name.textContent = who.dataset.name ?? '';
      hop($('.critter', who), 34);
      animate(pointer, { scale: [1, 1.35, 1] }, { duration: 0.4 });
    }
    animate(pointer, { left: `${x}%`, top: `${y}%` }, { type: 'spring', stiffness: 55, damping: 13 });
    const e = document.createElement('span');
    e.className = 'react'; e.textContent = emoji[turn % emoji.length]; e.style.left = `${64 + Math.random() * 28}%`;
    film.append(e);
    animate(e, { y: [0, -film.offsetHeight * 0.62], x: [0, 14, -10, 8], opacity: [0, 1, 1, 0], scale: [0.4, 1.15, 1, 0.9], rotate: [0, -12, 10, -6] }, { duration: 2.8, ease: 'easeOut' }).then(() => e.remove());
  });
}

// HERO SKY: the things drift with the pointer, the bucket pops.
const sky = $('[data-sky]');
if (sky && !calm) {
  const things = $$('[data-depth]', sky);
  things.forEach((o, i) => { const art = $('svg', o); if (art) animate(art, { scale: [0, 1], rotate: [-40, 0] }, { type: 'spring', stiffness: 190, damping: 13, delay: 0.7 + i * 0.12 }); });
  addEventListener('pointermove', (ev) => {
    if (scrollY > innerHeight) return;
    const x = ev.clientX / innerWidth - 0.5, y = ev.clientY / innerHeight - 0.5;
    for (const o of things) o.style.transform = `translate(${-x * Number(o.dataset.depth)}px, ${-y * Number(o.dataset.depth)}px)`;
  }, { passive: true });
  const bucket = $('[data-bucket]', sky);
  if (bucket) whileSeen(bucket, 750, () => {
    const k = document.createElement('span'), dir = Math.random() * 2 - 1;
    k.className = 'kernel'; bucket.prepend(k);
    animate(k, { x: [0, dir * 60, dir * 105], y: [0, -48 - Math.random() * 28, 60], rotate: dir * 320, scale: [0.4, 1, 0.9], opacity: [1, 1, 0] }, { duration: 1.5, times: [0, 0.42, 1], ease: ['easeOut', 'easeIn'] }).then(() => k.remove());
  });
}

/** Types a text into an element, letter by letter; a new call takes over from the last one. */
const typer = (el: HTMLElement | null) => {
  let timer = 0;
  return (full: string) => {
    clearInterval(timer);
    if (!el) return;
    if (calm) { el.textContent = full; return; }
    let n = 0; el.textContent = '';
    timer = window.setInterval(() => { el.textContent = full.slice(0, ++n); if (n >= full.length) clearInterval(timer); }, 32);
  };
};

// STEPS: one bar that is the room name, then its link, then the address you all open.
const how = $('[data-how]');
if (how) {
  const tabs = $$<HTMLButtonElement>('[data-step]', how), type = typer($('[data-bar-text]', how)), guests = $$('[data-guest]', how);
  let cur = 0;
  const go = (i: number) => {
    cur = i;
    tabs.forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
    type(tabs[i].dataset.step ?? '');
    how.dataset.at = String(i);
    guests.forEach((g, n) => {
      const here = i > 0 || n === 0;
      animate(g, { scale: here ? 1 : 0, y: here ? 0 : 40 }, calm ? { duration: 0 } : { ...bouncy, delay: here && i === 1 ? 0.35 + n * 0.14 : 0 });
      if (i === 2) setTimeout(() => hop($('.critter', g), 14), 900 + n * 90);
    });
  };
  inView(how, () => go(0), { amount: 0.4 });
  const stop = whileSeen(how, 4200, () => go((cur + 1) % tabs.length));
  tabs.forEach((b, i) => b.addEventListener('click', () => { stop(); go(i); }));
}

// PANELS: each one slides over the last, which steps back.
const panels = $$('[data-panel]');
if (panels.length && !calm) scroll(() => {
  if (innerWidth <= 900) { panels.forEach((p) => { p.style.transform = ''; }); return; }
  const tops = panels.map((p) => p.getBoundingClientRect().top);
  panels.forEach((p, i) => {
    if (i === panels.length - 1) return;
    const k = Math.min(1, Math.max(0, (innerHeight - tops[i + 1]) / (innerHeight - 84)));
    p.style.transform = `scale(${1 - k * 0.07})`;
  });
});

// Demo: taking the mouse.
const drive = $('[data-drive]');
if (drive) {
  const seats = $$('[data-seat]', drive), ring = $('[data-ring]', drive), state = $('[data-drive-state]', drive), btn = $<HTMLButtonElement>('[data-drive-btn]', drive);
  let at = 0;
  const give = (i: number, instant = false) => {
    at = i;
    const s = seats[i];
    if (ring) animate(ring, { x: s.offsetLeft, y: s.offsetTop }, calm || instant ? { duration: 0 } : { type: 'spring', stiffness: 240, damping: 17 });
    if (!instant) hop($('.critter', s), 18);
    const mine = s.dataset.seat === 'you', msg = mine ? drive.dataset.mine : drive.dataset.other;
    if (state && state.textContent !== msg) { state.textContent = msg ?? ''; if (!calm) animate(state, { y: [14, 0], opacity: [0, 1] }, spring); }
    if (btn) { btn.textContent = (mine ? drive.dataset.got : drive.dataset.ask) ?? ''; btn.setAttribute('aria-pressed', String(mine)); }
  };
  const you = seats.findIndex((s) => s.dataset.seat === 'you');
  btn?.addEventListener('click', () => give(at === you ? 0 : you));
  addEventListener('resize', () => give(at, true));
  give(0, true);
}

// Demo: votes move a film up the queue.
const queue = $('[data-queue]');
if (queue) {
  const vote = (btn: HTMLElement, mine: boolean) => {
    const row = btn.closest<HTMLElement>('[data-row]'), num = $('[data-votes]', btn);
    if (!row || !num) return;
    const on = !mine || btn.getAttribute('aria-pressed') !== 'true';
    if (mine) btn.setAttribute('aria-pressed', String(on));
    num.textContent = String(Number(num.textContent) + (on ? 1 : -1));
    if (!calm) animate(num, { y: [on ? 14 : -14, 0], opacity: [0, 1] }, spring);
    const rows = $$('[data-row]', queue), before = new Map(rows.map((r) => [r, r.offsetTop]));
    const votes = (r: HTMLElement) => Number($('[data-votes]', r)?.textContent);
    const next = [...rows].sort((a, b) => votes(b) - votes(a));
    if (next.some((r, i) => r !== rows[i])) {
      const focused = document.activeElement as HTMLElement | null;
      next.forEach((r) => queue.append(r));
      if (focused && queue.contains(focused)) focused.focus({ preventScroll: true });
    }
    next.forEach((r) => { const d = (before.get(r) ?? 0) - r.offsetTop; if (d && !calm) animate(r, { y: [d, 0], scale: r === row ? [1.04, 1] : 1 }, spring); });
  };
  // The friends vote for a while; the visitor's own click ends the show.
  const btns = $$('[data-vote]', queue), order = [2, 2, 2, 0, 0, 1, 1, 1, 1];
  let n = 0;
  const stop = whileSeen(queue, 1500, () => { if (n < order.length) vote(btns[order[n++]], false); else stop(); });
  btns.forEach((b) => b.addEventListener('click', () => { stop(); vote(b, true); }));
}

// Demo: pointing at things.
const point = $('[data-point]');
if (point) {
  const show: [number, number, string, string][] = [[30, 40, 'Mira', '1'], [66, 58, 'Jonas', '2'], [52, 30, 'Sam', '4']];
  let i = 0;
  const step = () => { const [x, y, who, c] = show[i++ % show.length]; ping(point, x, y, who, COLORS[c]); };
  if (!calm) inView(point, () => { step(); }, { amount: 0.5 });
  whileSeen(point, 1500, step);
}

// Demo: the chat fills up.
const chat = $('[data-chat]');
if (chat && !calm) {
  const lines = $$('[data-line]', chat);
  animate(lines, { opacity: 0, y: 24, scale: 0.9 }, { duration: 0 });
  inView(chat, () => { lines.forEach((l, i) => animate(l, { opacity: 1, y: 0, scale: 1 }, { ...bouncy, damping: 20, delay: 0.25 + i * 0.6 })); }, { amount: 0.5 });
}

// What it is for: the rows slide against each other as you scroll.
const uses = $('[data-uses]');
if (uses && !calm) $$('[data-slide]', uses).forEach((row, i) => {
  scroll(animate(row, { x: i % 2 ? ['-22%', '0%'] : ['0%', '-22%'] }, { ease: 'linear' }), { target: uses, offset: ['start end', 'end start'] });
});

// A break: a real countdown.
const clock = $('[data-clock]');
if (clock) {
  let left = 300;
  const arc = $<SVGCircleElement>('[data-arc]'), show = () => {
    clock.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (arc) arc.style.strokeDashoffset = String(1 - left / 300);
  };
  whileSeen(clock, 1000, () => { left = left > 0 ? left - 1 : 300; show(); });
}

// The door: show the troublemaker out; a while later they try again.
const door = $('[data-door]'), out = $<HTMLButtonElement>('[data-kick]');
if (door && out) {
  const guest = $('[data-stranger]', door);
  out.addEventListener('click', () => {
    if (!guest || out.disabled) return;
    out.disabled = true;
    $$('[data-inside] .critter', door).forEach((c, i) => setTimeout(() => hop(c, 16), i * 80));
    animate(guest, { x: 260, y: [0, -90, 40], rotate: 220, opacity: [1, 1, 0] }, calm ? { duration: 0 } : { duration: 0.75, ease: 'easeIn' });
    setTimeout(() => { animate(guest, { x: [120, 0], y: 0, rotate: 0, opacity: 1 }, calm ? { duration: 0 } : spring); out.disabled = false; }, 2600);
  });
}

// The crew at the end answers when poked.
for (const b of $$<HTMLButtonElement>('[data-poke]')) b.addEventListener('click', () => {
  hop($('.critter', b), 60);
  const say = document.createElement('span');
  say.className = 'say'; say.textContent = b.dataset.poke ?? ''; b.append(say);
  if (!calm) animate(say, { scale: [0, 1], y: [20, 0] }, bouncy);
  setTimeout(() => say.remove(), 1300);
});

// STORY (how it works): one room stays on the screen while the steps scroll past, and each step changes it.
const story = $('[data-story]');
if (story) {
  const type = typer($('[data-story-text]', story)), seats = $$('[data-seat]', story), says = $$('[data-say]', story), screen = $('[data-screen]', story);
  const instant = { duration: 0 };
  let cur = -1;
  const go = (i: number, text: string) => {
    if (i === cur) return;
    cur = i; story.dataset.at = String(i); type(text);
    seats.forEach((s, n) => {
      const here = i > 0 || n === 0;
      animate(s, { y: here ? '0%' : '110%' }, calm ? instant : { ...bouncy, stiffness: 300, delay: here && i === 1 ? 0.5 + n * 0.18 : 0 });
    });
    says.forEach((s, n) => animate(s, { scale: i === 1 ? 1 : 0 }, calm ? instant : { ...bouncy, delay: i === 1 ? 1 + n * 0.25 : 0 }));
    if (screen) animate(screen, { y: i === 2 ? '0%' : '-106%' }, calm ? instant : { type: 'spring', stiffness: 120, damping: 17, delay: i === 2 ? 0.7 : 0 });
    if (i === 2 && !calm) seats.forEach((s, n) => setTimeout(() => hop($('.critter', s), 16), 1300 + n * 100));
  };
  const parts = $$('[data-chapter]', story);
  go(0, parts[0]?.dataset.chapter ?? '');
  parts.forEach((p, i) => inView(p, () => { go(i, p.dataset.chapter ?? ''); return () => {}; /* a returned function keeps it watching, so scrolling back works */ }, { margin: '-55% 0px -44% 0px' }));
}
