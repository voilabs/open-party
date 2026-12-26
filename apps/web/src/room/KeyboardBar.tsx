import { tt } from '@/i18n';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/** Distance from the layout viewport's bottom to the visible area's bottom: the on-screen keyboard's height. */
function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport; if (!vv) return;
    let raf = 0;
    const upd = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setInset(Math.max(0, window.innerHeight - vv.height - vv.offsetTop))); };
    upd(); vv.addEventListener('resize', upd); vv.addEventListener('scroll', upd);
    return () => { cancelAnimationFrame(raf); vv.removeEventListener('resize', upd); vv.removeEventListener('scroll', upd); };
  }, []);
  return inset;
}

const KEYS: [string, string][] = [['Escape', 'Esc'], ['Tab', 'Tab'], ['ArrowLeft', '←'], ['ArrowUp', '↑'], ['ArrowDown', '↓'], ['ArrowRight', '→'], ['Backspace', '⌫'], ['Enter', '↵']];

/** Keys a phone keyboard lacks, pinned right above it. Buttons never take focus, so the hidden text field keeps the IME. */
export default function KeyboardBar({ onKey, onClose }: { onKey: (k: string) => void; onClose: () => void }) {
  const inset = useKeyboardInset();
  return createPortal(
    <div role="toolbar" aria-label={tt('room.extra_keys')} className="fixed inset-x-0 z-[55] flex items-center gap-1 overflow-x-auto border-t border-[var(--line)] bg-[var(--panel)]/95 px-2 py-1.5 backdrop-blur [scrollbar-width:none]"
      style={{ bottom: inset }}>
      {KEYS.map(([k, l]) => (
        <button key={k} type="button" aria-label={k === 'Escape' ? 'Esc' : k} onPointerDown={(e) => e.preventDefault()} onClick={() => onKey(k)}
          className="h-11 min-w-11 shrink-0 rounded-xl bg-[var(--soft)] px-3 text-sm font-medium active:bg-brand/20">{l}</button>))}
      <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={onClose} className="ml-auto h-11 shrink-0 rounded-xl px-3 text-sm text-[var(--muted)]">{tt('common.close')}</button>
    </div>, document.body);
}
