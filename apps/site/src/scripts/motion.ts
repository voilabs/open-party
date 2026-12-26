// Motion for every page. Everything on the page is readable without this file: the hidden starting states are set here,
// and only for people who did not ask for less motion.
import { animate, inView, stagger } from 'motion';

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const spring = { type: 'spring', stiffness: 260, damping: 22 } as const;
export const bouncy = { type: 'spring', stiffness: 420, damping: 15 } as const;
export const $ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => el.querySelector<T>(s);
export const $$ = <T extends Element = HTMLElement>(s: string, el: ParentNode = document) => [...el.querySelectorAll<T>(s)];

/** A character jumps: squash, up, land. */
export const hop = (el?: Element | null, height = 26) => {
  if (!el || calm) return;
  animate(el, { y: [0, 5, -height, 0], scaleY: [1, 0.88, 1.06, 1], scaleX: [1, 1.07, 0.97, 1] }, { duration: 0.62, times: [0, 0.2, 0.55, 1], ease: 'easeInOut' });
};

/** Runs `step` again and again, only while `el` is on screen and the tab is open. Returns a stop. */
export const whileSeen = (el: Element, every: number, step: () => void) => {
  if (calm) return () => {};
  let timer = 0, over = false;
  const stopView = inView(el, () => {
    if (over) return;
    timer = window.setInterval(() => { if (!document.hidden) step(); }, every);
    return () => clearInterval(timer);
  }, { amount: 0.35 });
  return () => { over = true; clearInterval(timer); stopView(); };
};

/** Headlines rise out of their own line, word by word. */
const splitWords = (el: HTMLElement) => {
  const inner: HTMLElement[] = [];
  const walk = (node: Node) => {
    for (const n of [...node.childNodes]) {
      if (n.nodeType !== Node.TEXT_NODE) { walk(n); continue; }
      const out = document.createDocumentFragment();
      for (const part of (n.textContent ?? '').split(/(\s+)/)) {
        if (!part.trim()) { if (part) out.append(' '); continue; }
        const clip = document.createElement('span'), word = document.createElement('span');
        clip.className = 'w'; word.textContent = part; clip.append(word); out.append(clip); inner.push(word);
      }
      n.parentNode?.replaceChild(out, n);
    }
  };
  walk(el);
  return inner;
};

if (!calm) {
  for (const h of $$('[data-words]')) {
    const words = splitWords(h);
    animate(words, { y: '115%', rotate: 5 }, { duration: 0 });
    inView(h, () => { animate(words, { y: '0%', rotate: 0 }, { type: 'spring', stiffness: 170, damping: 21, delay: stagger(0.06) }); }, { amount: 0.4 });
  }
  // Groups come in one after another; what is already above the fold on load does too.
  for (const group of $$('[data-stagger]')) {
    const kids = [...group.children] as HTMLElement[];
    animate(kids, { opacity: 0, y: 28 }, { duration: 0 });
    inView(group, () => { animate(kids, { opacity: 1, y: 0 }, { ...spring, delay: stagger(0.07) }); }, { amount: 0.12 });
  }
  for (const c of $$('[data-peek]')) {
    animate(c, { y: '105%' }, { duration: 0 });
    inView(c.parentElement ?? c, () => { animate(c, { y: '0%' }, { type: 'spring', stiffness: 210, damping: 14, delay: Number(c.dataset.peek || 0) }); }, { amount: 0.3 });
  }
}
document.documentElement.classList.remove('anim');

// The characters look at the pointer and blink.
const eyes = $$<SVGGElement>('.critter .eyes');
if (eyes.length && !calm) {
  let queued = false;
  addEventListener('pointermove', (ev) => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const at = eyes.map((g) => g.ownerSVGElement!.getBoundingClientRect());
      eyes.forEach((g, i) => {
        const r = at[i];
        if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
        const dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 160) * (g.ownerSVGElement!.dataset.critter === '4' ? 3 : 4.5);
        g.style.transform = `translate(${(dx / d) * k}px, ${(dy / d) * k}px)`;
      });
    });
  }, { passive: true });
  setInterval(() => {
    if (document.hidden) return;
    const lids = eyes[Math.floor(Math.random() * eyes.length)].querySelector('.lids');
    if (lids) animate(lids, { scaleY: [1, 0.08, 1] }, { duration: 0.2 });
  }, 700);
}
for (const b of $$('[data-hop]')) b.addEventListener('pointerenter', () => hop($('.critter', b)));

