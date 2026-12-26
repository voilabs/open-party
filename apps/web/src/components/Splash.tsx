"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { BIRD_LEFT, BIRD_RIGHT } from './Birds';

/** Full-screen loading state: the two birds of the logo nodding in turn over a thin running line.
 *  It fades in after a moment, so a fast load never flashes it. Plain markup: safe to render before the app's code runs. */
// Several loading steps follow each other on a first visit (code, session, terms): one that takes over from another
// within a moment shows at once, so the screen reads as one splash and not as a blink between them.
let shownUntil = 0;
export function Splash({ label = 'Loading' }: { label?: string }) {
  const cont = typeof window !== 'undefined' && performance.now() < shownUntil;
  // The motion follows the clock, so a splash that takes over carries on mid-nod instead of starting again.
  // Set after render: the server's markup and the first client render must match.
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { const t = performance.now(); ref.current?.style.setProperty('--op-nod', `${-Math.round(t % 1600)}ms`); ref.current?.style.setProperty('--op-bar', `${-Math.round(t % 1200)}ms`); }, []);
  useEffect(() => { shownUntil = Infinity; return () => { shownUntil = performance.now() + 400; }; }, []);
  return <div role="status" aria-label={label} className={`${cont ? '' : 'op-splash '}fixed inset-0 z-[100] grid place-items-center bg-[#0f1113] text-white`} ref={ref}>
    <div className="flex flex-col items-center gap-6">
      <svg viewBox="46 22 575 356" className="w-[72px] overflow-visible" aria-hidden>
        <path className="op-bird op-bird-l" fill="currentColor" fillRule="evenodd" d={BIRD_LEFT} />
        <g className="op-bird op-bird-r"><path fill="#4F97C8" d={BIRD_RIGHT} /><circle cx="444.8" cy="197.6" r="25.3" fill="#fff" /></g>
      </svg>
      <div className="h-[2px] w-24 overflow-hidden rounded-full bg-white/10"><div className="op-splash-bar h-full w-1/3 rounded-full bg-[#4F97C8]" /></div>
    </div>
  </div>;
}
