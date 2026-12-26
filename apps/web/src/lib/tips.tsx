// One designed tooltip for the whole app: any element with a `title` shows it here instead of the browser's plain one.
// The title moves to data-tip on first hover (so the browser's own stays away); icon-only controls keep it as their aria-label.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

type Tip = { text: string; left: number; top: number; width: number; height: number };

export function Tips() {
  const [tip, setTip] = useState<Tip | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined, cur: HTMLElement | null = null, lastHide = 0, shown = false;
    const take = (el: HTMLElement) => {
      const t = el.getAttribute('title');
      if (t) { el.dataset.tip = t; el.removeAttribute('title'); if (!el.getAttribute('aria-label') && !el.textContent?.trim()) el.setAttribute('aria-label', t); }
      return el.dataset.tip;
    };
    const find = (n: EventTarget | null) => { const el = n instanceof Element ? n.closest<HTMLElement>('[title]:not(iframe),[data-tip]') : null; return el && !(el instanceof HTMLIFrameElement) ? el : null; };
    const show = (el: HTMLElement) => {
      const text = take(el); if (!text) return; cur = el; clearTimeout(timer);
      timer = setTimeout(() => { if (cur !== el || !el.isConnected) return; const r = el.getBoundingClientRect(); shown = true; setTip({ text, left: r.left, top: r.top, width: r.width, height: r.height }); }, shown || Date.now() - lastHide < 400 ? 0 : 450);
    };
    const hide = () => { clearTimeout(timer); if (shown) lastHide = Date.now(); shown = false; cur = null; setTip(null); };
    const over = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; const el = find(e.target); if (el === cur) return; if (!el) return hide(); show(el); };
    const focus = (e: FocusEvent) => { const el = find(e.target); if (el && el === e.target && el.matches(':focus-visible')) show(el); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') hide(); };
    document.addEventListener('pointerover', over); document.addEventListener('pointerdown', hide, true); document.addEventListener('scroll', hide, true);
    document.addEventListener('focusin', focus); document.addEventListener('focusout', hide); document.addEventListener('keydown', key); window.addEventListener('blur', hide);
    return () => { clearTimeout(timer); document.removeEventListener('pointerover', over); document.removeEventListener('pointerdown', hide, true); document.removeEventListener('scroll', hide, true);
      document.removeEventListener('focusin', focus); document.removeEventListener('focusout', hide); document.removeEventListener('keydown', key); window.removeEventListener('blur', hide); };
  }, []);
  if (!tip) return null;
  // 'common.full_screen_f': the shortcut in brackets is drawn as a key
  const m = tip.text.match(/^(.*?)\s*\(([^()]{1,12})\)$/), short = m && /^(?:[A-Za-z0-9?/,.]|Ctrl.*|Shift.*|Alt.*|Esc|Space|Enter|Tab|[←→↑↓])$/.test(m[2]);
  // shadcn's Tooltip, anchored to an invisible box over the element being pointed at
  return createPortal(<TooltipProvider><Tooltip open>
    <TooltipTrigger asChild><span aria-hidden style={{ position: 'fixed', left: tip.left, top: tip.top, width: tip.width, height: tip.height, pointerEvents: 'none' }} /></TooltipTrigger>
    <TooltipContent side="top" sideOffset={6} collisionPadding={8} className="z-[2147483000] flex max-w-[260px] items-center gap-1.5">
      <span>{short ? m![1] : tip.text}</span>{short && <kbd className="grid h-[18px] min-w-[18px] place-items-center rounded-[5px] bg-black/10 px-1 font-sans text-[11px] text-black/60">{m![2]}</kbd>}
    </TooltipContent>
  </Tooltip></TooltipProvider>, document.body);
}
