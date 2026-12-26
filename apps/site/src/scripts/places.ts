// The download page: which screen is chosen, which system this computer has, and the one who sleeps in the phone.
import { animate } from 'motion';
import { $, $$, calm, hop, whileSeen } from './motion';

const top = $('[data-places]')!, bar = $('.tabs', top)!, thumb = $('.thumb', bar)!, tabs = $$<HTMLButtonElement>('[data-place]', bar);
bar.hidden = false; top.classList.add('js');

// Offer the file for this computer first.
const ua = navigator.userAgent, mobile = /Android|iPhone|iPad|iPod/i.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1);
const system = /Windows/i.test(ua) ? 'windows' : /Mac/i.test(ua) ? 'macos' : /Linux|X11/i.test(ua) ? 'linux' : '';
const main = $(`.go [data-get="${system}"]`, top) ?? $('.go [data-first]', top);
main?.classList.add('mine');

const place = () => { const on = tabs.find((b) => b.getAttribute('aria-selected') === 'true')!; thumb.style.width = `${on.offsetWidth}px`; thumb.style.transform = `translateX(${on.offsetLeft}px)`; };
const go = (id: string) => {
  top.dataset.at = id;
  for (const b of tabs) { const on = b.dataset.place === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; }
  $$('.pane', top).forEach((p) => p.classList.toggle('on', p.id === id));
  place();
};
tabs.forEach((b, i) => {
  b.addEventListener('click', () => go(b.dataset.place!));
  b.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!step) return;
    const next = tabs[(i + step + tabs.length) % tabs.length]; next.focus(); go(next.dataset.place!);
  });
});
const asked = location.hash.slice(1);
go(tabs.some((b) => b.dataset.place === asked) ? asked : mobile ? 'phone' : 'pc');
requestAnimationFrame(() => requestAnimationFrame(() => top.classList.add('live')));  // nothing slides while the page opens
addEventListener('resize', place); document.fonts?.ready.then(place);

const crew = $$('.seat .critter', top), parcel = $('[data-parcel]', top)!;
whileSeen($('.stage', top)!, 2600, () => { if (top.dataset.at !== 'phone') hop(crew[Math.floor(Math.random() * crew.length)], 16); });
// A parcel lands on the sofa when a download starts.
$$('[data-get]').forEach((a) => a.addEventListener('click', () => {
  if (calm || a.closest('.systems')) return;
  const h = $('.glass', top)!.clientHeight;
  animate(parcel, { y: ['-130%', `${h * 0.42}px`], opacity: [1, 1], rotate: [-14, 6] }, { type: 'spring', stiffness: 130, damping: 11 });
  setTimeout(() => crew.forEach((c, i) => setTimeout(() => hop(c, 26), i * 80)), 330);
  setTimeout(() => animate(parcel, { opacity: 0, scale: [1, 0.4] }, { duration: 0.3 }).then(() => animate(parcel, { scale: 1 }, { duration: 0 })), 2300);
}));

const sleeper = $('[data-sleeper]', top)!, line = $('[data-line]', sleeper)!, nap = $('.nap', sleeper)!, lines: string[] = JSON.parse(sleeper.dataset.lines ?? '[]');
let said = 0, doze = 0;
sleeper.addEventListener('click', () => {
  clearTimeout(doze); nap.classList.add('up'); line.textContent = lines[said++ % lines.length]; hop($('.critter', nap), 14);
  doze = window.setTimeout(() => { nap.classList.remove('up'); line.textContent = 'z z z'; }, 1900);
});
