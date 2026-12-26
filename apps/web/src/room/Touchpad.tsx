import { tt } from '@/i18n';
import { useEffect, useRef } from 'react';
import { KeyboardIcon } from '@hugeicons/core-free-icons';
import { Icon } from '../components/ui';
import { cn } from '../lib/utils';
import type { Trackpad } from './trackpad';

const buzz = () => { try { navigator.vibrate?.(8); } catch {} };

/** The phone's 'common.control' tab: a laptop touchpad for the shared browser, with a scroll strip and two real mouse buttons.
 *  With the phone keyboard up (`keys`) only the pad stays, above the extra-keys row. Holding 'room.left_click' while a finger moves on the pad drags. */
export default function Touchpad({ pad, live, tight, keys, onKeyboard }: { pad: Trackpad; live: boolean; tight?: boolean; keys?: boolean; onKeyboard?: () => void }) {
  const strip = useRef<{ id: number; y: number } | null>(null);
  useEffect(() => { if (!live) pad.cancel(); return () => pad.cancel(); }, [pad, live]);
  const key = (button: 0 | 2, label: string) => <button type="button" disabled={!live} aria-label={label}
    onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); buzz(); pad.press(button); }}
    onPointerUp={() => pad.release(button)} onPointerCancel={() => pad.release(button)} onLostPointerCapture={() => pad.release(button)}
    onClick={(e) => { if (e.detail === 0) { pad.press(button); pad.release(button); } /* keyboard and screen readers */ }}
    className="h-[clamp(2.75rem,7dvh,3.5rem)] flex-1 touch-none select-none rounded-[18px] bg-[var(--soft)] text-[15px] font-medium transition-[background-color,transform] duration-100 active:scale-[.98] active:bg-brand/30 disabled:opacity-40">{label}</button>;
  return <div className={cn('flex min-h-0 flex-1 flex-col gap-2 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]', tight && 'p-2', keys && 'pb-[4.25rem]', !live && 'opacity-60')} onContextMenu={(e) => e.preventDefault()}>
    <div className="flex min-h-0 flex-1 gap-2">
      <div role="application" aria-label={tt('room.touchpad')} className="relative grid min-w-0 flex-1 touch-none select-none place-items-center rounded-[22px] bg-[var(--soft)] [-webkit-touch-callout:none]"
        onPointerDown={(e) => { e.preventDefault(); if (!live) return; e.currentTarget.setPointerCapture(e.pointerId); pad.down(e.pointerId, e.clientX, e.clientY); }}
        onPointerMove={(e) => pad.move(e.pointerId, e.clientX, e.clientY)} onPointerUp={(e) => pad.up(e.pointerId)}
        onPointerCancel={() => pad.cancel()} onLostPointerCapture={(e) => pad.up(e.pointerId)}>
        {!tight && <p className="pointer-events-none max-w-[24ch] text-center text-[14px] leading-relaxed text-[var(--muted)]">{tt('room.slide_to_move_the_pointer')}<br />{tt('room.hold_for_a_right_click')}</p>}
      </div>
      <div aria-hidden className="relative flex w-12 shrink-0 touch-none select-none flex-col items-center justify-between rounded-[22px] bg-[var(--soft)] py-[min(1rem,8%)] text-[var(--muted)]"
        onPointerDown={(e) => { e.preventDefault(); if (!live || strip.current) return; e.currentTarget.setPointerCapture(e.pointerId); strip.current = { id: e.pointerId, y: e.clientY }; }}
        onPointerMove={(e) => { const s = strip.current; if (!s || s.id !== e.pointerId) return; const dy = e.clientY - s.y; if (Math.abs(dy) > 3) { pad.scroll(dy * 4); s.y = e.clientY; } }}
        onPointerUp={() => { strip.current = null; }} onPointerCancel={() => { strip.current = null; }} onLostPointerCapture={() => { strip.current = null; }}>
        {['M5 12l5-5 5 5', 'M5 8l5 5 5-5'].map((d) => <svg key={d} width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>)}
        <span className="absolute inset-y-12 w-1 rounded-full bg-[var(--line)]" />
      </div>
    </div>
    {!keys && <div className="flex shrink-0 gap-2">{key(0, tt('room.left_click'))}
      {onKeyboard && <button type="button" disabled={!live} aria-label={tt('room.open_the_phone_keyboard')} onClick={onKeyboard}
        className="grid h-[clamp(2.75rem,7dvh,3.5rem)] w-16 shrink-0 touch-manipulation place-items-center rounded-[18px] bg-brand/20 text-brand transition-[background-color,transform] duration-100 active:scale-[.98] active:bg-brand/35 disabled:opacity-40"><Icon icon={KeyboardIcon} size={24} /></button>}
      {key(2, tt('room.right_click'))}</div>}
  </div>;
}
