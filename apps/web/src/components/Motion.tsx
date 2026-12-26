"use client";
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

export const EASE = [0.22, 1, 0.36, 1] as const;

/** Follows its content's height smoothly: a modal grows and shrinks instead of jumping when what is inside changes. */
export function AutoHeight({ children, className }: { children: React.ReactNode; className?: string }) {
  const inner = useRef<HTMLDivElement>(null); const [h, setH] = useState<number | 'auto'>('auto');
  useLayoutEffect(() => { const el = inner.current; if (!el) return; setH(el.offsetHeight);
    const ro = new ResizeObserver(() => setH(el.offsetHeight)); ro.observe(el); return () => ro.disconnect(); }, []);
  return <motion.div initial={false} animate={{ height: h }} transition={{ duration: 0.34, ease: EASE }} style={{ overflow: 'clip', overflowClipMargin: 6 }} className={className}>
    <div ref={inner} style={{ display: 'flow-root', position: 'relative' }}>{children}</div></motion.div>;
}

/** Swaps a value with a short blur-and-roll: the old one leaves upward, the new one rises in. */
export function Swap({ k, children, className }: { k: React.Key; children: React.ReactNode; className?: string }) {
  return <span className={className} style={{ display: 'inline-grid' }}><AnimatePresence initial={false} mode="popLayout">
    <motion.span key={k} style={{ gridArea: '1/1' }} initial={{ opacity: 0, y: '0.5em', filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      exit={{ opacity: 0, y: '-0.5em', filter: 'blur(4px)' }} transition={{ duration: 0.28, ease: EASE }}>{children}</motion.span></AnimatePresence></span>;
}

/** Crossfades a whole block (the old block leaves in place while the new one comes in, so there is no empty frame) when its key changes (a step, a tab, a mode inside a modal). */
export function Fade({ k, children, className }: { k: React.Key; children: React.ReactNode; className?: string }) {
  return <AnimatePresence initial={false} mode="popLayout"><motion.div key={k} className={className} initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.3, delay: 0.06, ease: EASE } }}
    exit={{ opacity: 0, y: -6, filter: 'blur(4px)', transition: { duration: 0.16, ease: EASE } }}>{children}</motion.div></AnimatePresence>;
}

/** Where each page area was last, to tell which way the next page should slide in. */
const lastPath: Record<string, string> = {};
/** The link in the page's navigation that leads to a path (the longest match), by its place in the menu. */
const navIndex = (path: string) => { let best = -1, len = -1;
  document.querySelectorAll<HTMLAnchorElement>('nav a[href^="/"]').forEach((a, i) => { const h = a.getAttribute('href')!; if ((path === h || path.startsWith(h === '/' ? '/\u0000' : `${h}/`)) && h.length > len) { best = i; len = h.length; } });
  return best; };
/** A page slides in from the side it comes from: deeper pages from the right, going back from the left, and between menu
 *  entries from the side of the entry's place in the menu. Lives in a route template, which mounts anew on every navigation. */
export function PageSlide({ scope, children }: { scope: string; children: React.ReactNode }) {
  const path = usePathname();
  const [dir] = useState(() => { const prev = lastPath[scope]; if (!prev || prev === path || typeof document === 'undefined') return 0;
    if (path.startsWith(`${prev}/`)) return 1; if (prev.startsWith(`${path}/`)) return -1;
    const a = navIndex(path), b = navIndex(prev); return a >= 0 && b >= 0 && a !== b ? (a > b ? 1 : -1) : 1; });
  useEffect(() => { lastPath[scope] = path; }, [scope, path]);
  return <div style={{ overflowX: 'clip', overflowClipMargin: 24 }}><div className={dir > 0 ? 'op-slide-r' : dir < 0 ? 'op-slide-l' : 'op-page'}>{children}</div></div>;
}
