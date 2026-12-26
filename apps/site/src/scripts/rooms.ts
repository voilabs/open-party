// The scenes of the feature pages. Each looks for its own markup, so a page only gets what it shows.
import { animate, inView, scroll } from 'motion';
import { $, $$, bouncy, calm, hop, spring, whileSeen } from './motion';

// WATCH: the remote changes what the screen does. It presses its own keys until somebody takes it.
const den = $('[data-remote]');
if (den) {
  const keys = $$<HTMLButtonElement>('[data-key]', den), tv = $('.tv', den)!, lens = $('[data-lens]', den)!, zoom = $('span', lens)!;
  const aim = (x: number, y: number) => {  // x, y: 0 to 1 on the screen; the lens shows the same spot, twice as big
    const w = tv.clientWidth, h = tv.clientHeight, r = lens.clientWidth / 2;
    lens.style.transform = `translate(${x * w}px, ${y * h}px)`;
    zoom.style.cssText = `inset:auto;left:0;top:0;width:${w}px;height:${h}px;transform-origin:0 0;transform:translate(${r - x * w * 2}px, ${r - y * h * 2}px) scale(2)`;
  };
  let mode = 'same', burst = 0, tour: { stop: () => void } | undefined;
  const react = () => {
    const el = document.createElement('span'); el.className = 'react';
    el.textContent = ['🍿', '😂', '👀', '❤️', '🔥', '👏'][Math.floor(Math.random() * 6)]; el.style.left = `${8 + Math.random() * 80}%`; tv.append(el);
    animate(el, { y: [0, -tv.clientHeight * (0.6 + Math.random() * 0.4)], opacity: [0, 1, 1, 0], rotate: [0, Math.random() * 40 - 20] }, { duration: 2.1, ease: 'easeOut' }).then(() => el.remove());
  };
  const press = (id: string) => {
    mode = id; den.dataset.mode = id; clearInterval(burst); tour?.stop();
    keys.forEach((k) => k.setAttribute('aria-pressed', String(k.dataset.key === id)));
    $$('[data-say-for]', den).forEach((s) => s.classList.toggle('on', s.dataset.sayFor === id));
    if (id === 'react' && !calm) { react(); burst = window.setInterval(() => { if (!document.hidden) react(); }, 260); }
    if (id === 'lens') { aim(0.7, 0.36); if (!calm) tour = animate(0, Math.PI * 2, { duration: 5, repeat: Infinity, ease: 'linear', onUpdate: (a) => aim(0.62 + Math.cos(a) * 0.17, 0.45 + Math.sin(a) * 0.2) }); }
    if (id === 'same') $$('.critter', $('.rows', den)!).forEach((c, i) => setTimeout(() => hop(c, 16), i * 90));
  };
  const stop = whileSeen(den, 4200, () => press(keys[(keys.findIndex((k) => k.dataset.key === mode) + 1) % keys.length].dataset.key!));
  keys.forEach((k) => k.addEventListener('click', () => { stop(); press(k.dataset.key!); }));
  tv.addEventListener('pointermove', (e) => { if (mode !== 'lens') return; tour?.stop(); const r = tv.getBoundingClientRect(); aim((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); });
}

// DRIVE: the phone's touchpad moves the pointer on the shared screen.
const pad = $('[data-pad]');
if (pad) {
  const touch = $('[data-touch]', pad)!, finger = $('[data-finger]', pad)!, cursor = $('[data-cursor]', pad)!;
  // The phone covers the lower left of the screen, so the pointer keeps to the part you can see.
  const move = (x: number, y: number) => { finger.style.left = `${x * 100}%`; cursor.style.left = `${34 + x * 56}%`; finger.style.top = cursor.style.top = `${y * 100}%`; };
  let own = false;
  const follow = (e: PointerEvent) => {
    own = true; const r = touch.getBoundingClientRect(), keep = (v: number) => Math.min(0.92, Math.max(0.06, v));
    move(keep((e.clientX - r.left) / r.width), keep((e.clientY - r.top) / r.height));
  };
  touch.addEventListener('pointerdown', (e) => { touch.setPointerCapture(e.pointerId); follow(e); });
  touch.addEventListener('pointermove', follow);
  if (!calm) inView(pad, () => { const a = animate(0, Math.PI * 2, { duration: 7, repeat: Infinity, ease: 'linear', onUpdate: (v) => { if (own) a.stop(); else move(0.48 + Math.sin(v) * 0.3, 0.42 + Math.sin(v * 2) * 0.2); } }); return () => a.stop(); });
}

// DRIVE: the keyboard types by itself, and your own keys work too.
const typing = $('[data-typing]');
if (typing) {
  const out = $('[data-typed]', typing)!, text = typing.dataset.typing ?? '';
  const plain = (c: string) => c.toLowerCase().replace('ı', 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const tap = (c: string) => { const k = $$('[data-k]', typing).find((x) => x.dataset.k === plain(c)); if (k) { k.classList.add('down'); setTimeout(() => k.classList.remove('down'), 170); } };
  let n = 0, seen = false;
  if (calm) out.textContent = text;
  const stop = whileSeen(typing, 190, () => { if (n > text.length + 12) n = 0; if (n < text.length) tap(text[n]); out.textContent = text.slice(0, ++n); });
  inView(typing, () => { seen = true; return () => { seen = false; }; }, { amount: 0.5 });
  let mine = '';
  addEventListener('keydown', (e) => {
    if (!seen || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input, button, a, summary')) return;
    if (e.key === 'Backspace') mine = mine.slice(0, -1); else if (e.key.length === 1) mine = (mine + e.key).slice(-24); else return;
    e.preventDefault(); stop(); tap(e.key); out.textContent = mine;
  });
}

// DRIVE: ads fall on the frog and bounce off.
const ads = $('[data-ads]');
if (ads) {
  const all = $$('[data-ad]', ads); let i = 0;
  whileSeen(ads, 1300, () => {
    const ad = all[i++ % all.length], side = i % 2 ? 1 : -1, h = ad.parentElement!.clientHeight;
    animate(ad, { x: [0, 0, side * h * 0.95], y: [0, h * 0.5, h * 0.12], rotate: [0, 0, side * 200], opacity: [1, 1, 0] }, { duration: 1.5, times: [0, 0.42, 1], ease: ['easeIn', 'easeOut'] });
    setTimeout(() => hop($('.critter', ads), 12), 560);
  });
}

// DECIDE: the line between the hours, the poll and the break.
const night = $('[data-night]');
if (night) {
  if (!calm) for (const p of $$('[data-path]', night)) scroll(animate(p, { clipPath: ['inset(-9px -9px 100% -9px)', 'inset(-9px -9px -9px -9px)'] }, { ease: 'linear' }), { target: p, offset: ['start 0.9', 'end 0.6'] });
  const poll = $('[data-poll]', night);
  if (poll) {
    const rows = $$<HTMLButtonElement>('button', poll);
    const show = () => {
      const votes = rows.map((r) => Number(r.dataset.votes) + (r.getAttribute('aria-pressed') === 'true' ? 1 : 0)), sum = votes.reduce((a, b) => a + b, 0);
      rows.forEach((r, i) => { $('b', r)!.textContent = String(votes[i]); animate($('i', r)!, { scaleX: votes[i] / sum }, calm ? { duration: 0 } : spring); });
    };
    inView(poll, show, { amount: 0.4 });
    rows.forEach((r) => r.addEventListener('click', () => { const on = r.getAttribute('aria-pressed') !== 'true'; rows.forEach((x) => x.setAttribute('aria-pressed', String(on && x === r))); show(); }));
  }
  const pause = $('[data-pause]', night);
  if (pause) {
    const left = $('[data-left]', pause)!, picks = $$<HTMLButtonElement>('[data-min]', pause); let s = 300;
    const write = () => { left.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    whileSeen(pause, 1000, () => { s = Math.max(0, s - 1); write(); });
    picks.forEach((b) => b.addEventListener('click', () => { s = Number(b.dataset.min) * 60; write(); picks.forEach((x) => x.setAttribute('aria-pressed', String(x === b))); if (!calm) animate(left, { scale: [0.85, 1] }, bouncy); hop($('.critter', pause), 18); }));
  }
}

// TALK: messages arrive as you scroll, and the search field filters them.
const thread = $('[data-thread]');
if (thread) {
  const msgs = $$('[data-m]', thread), none = $('[data-none]', thread), find = $<HTMLInputElement>('[data-find]', thread);
  if (!calm) for (const m of msgs) {
    const me = m.classList.contains('me');
    animate(m, { opacity: 0, y: 40, scale: 0.9 }, { duration: 0 }); m.style.transformOrigin = me ? '100% 100%' : '0% 100%';
    inView(m, () => { animate(m, { opacity: 1, y: 0, scale: 1 }, { ...bouncy, damping: 20 }); }, { amount: 0.25 });
  }
  const fields = msgs.flatMap((m) => $$('h2, p', m).map((el) => ({ m, el, text: el.textContent ?? '' })));
  const locale = document.documentElement.lang;
  find?.addEventListener('input', () => {
    const q = find.value.trim().toLocaleLowerCase(locale), hits = new Set<HTMLElement>();
    for (const { m, el, text } of fields) {
      const at = q ? text.toLocaleLowerCase(locale).indexOf(q) : -1;
      el.textContent = text;
      if (at < 0) continue;
      hits.add(m); const mark = document.createElement('mark'); mark.textContent = text.slice(at, at + q.length);
      el.replaceChildren(text.slice(0, at), mark, text.slice(at + q.length));
    }
    msgs.forEach((m) => { m.hidden = !!q && !hits.has(m); if (q && !calm) animate(m, { opacity: 1, y: 0, scale: 1 }, { duration: 0 }); });
    if (none) none.hidden = !q || hits.size > 0;
  });
}

// DOOR: scrolling down walks along the corridor. Without motion it is a strip to scroll sideways, doors open.
const hall = $('[data-hall]'), walk = $('[data-walk]');
if (hall && walk) {
  const stops = $$('[data-door-stop]', walk);
  if (calm) stops.forEach((s) => s.classList.add('open'));
  else {
    hall.classList.add('walks');
    const look = () => stops.forEach((s) => { const r = $('.frame', s)!.getBoundingClientRect(), mid = r.left + r.width / 2; s.classList.toggle('open', mid < innerWidth * 0.72 && mid > -r.width); });
    scroll((p: number) => { walk.style.transform = `translateX(${-p * Math.max(0, walk.scrollWidth - innerWidth)}px)`; look(); }, { target: hall, offset: ['start start', 'end end'] });
  }
}
