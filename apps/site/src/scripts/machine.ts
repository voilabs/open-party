// The developer page: two servers meeting.
import { animate } from 'motion';
import { $, $$, hop, whileSeen } from './motion';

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
