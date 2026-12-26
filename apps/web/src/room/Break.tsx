import { tt } from '@/i18n';
import { useEffect, useRef, useState } from 'react';
import { Checkbox, Button, Dialog } from '@/components/ui';

export type BreakState = { id: string; by: string; deadline: number; startedAt?: number; extendedBy?: string; skew?: number };

/** Shared intermission countdown, drawn inside the stage so it shows in fullscreen too. */
export function BreakBanner({ b, mod, onCancel, onDone, onExtend }: { b: BreakState; mod: boolean; onCancel: () => void; onDone: () => void; onExtend: () => boolean }) {
  const [ext, setExt] = useState(false); useEffect(() => setExt(false), [b.deadline]); useEffect(() => { if (!ext) return; const t = setTimeout(() => setExt(false), 4000); return () => clearTimeout(t); }, [ext]);  /* rejected: free again */  // the extended break arrived: button free again
  const [now, setNow] = useState(Date.now()); const chimed = useRef(false);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, []);
  const left = Math.max(0, Math.ceil((b.deadline - (now + (b.skew ?? 0))) / 1000));  // server clock, so everyone counts down together
  useEffect(() => {
    if (left > 0) { chimed.current = false; return; } if (chimed.current) return; chimed.current = true;
    try { const a = new AudioContext(); const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.08, a.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.6);
      o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + 0.6); setTimeout(() => a.close(), 800); } catch { /* audio unavailable */ }
    const t = setTimeout(onDone, 4000); return () => clearTimeout(t);
  }, [left]);
  const last = left > 0 && left <= 10; const [small, setSmall] = useState(false); const mini = small && left > 10;  /* expands itself for the final seconds */
  return <div role="status" aria-live={last ? 'assertive' : 'polite'} className={`pointer-events-auto flex max-w-full shrink-0 items-center gap-3 rounded-full px-4 py-2 text-sm text-white shadow-xl backdrop-blur ${left === 0 ? 'bg-brand/90' : last ? 'bg-amber-600/90 motion-safe:animate-[pulse_2s_cubic-bezier(.4,0,.6,1)_infinite]' : 'bg-black/75'}`}>
    <span aria-hidden>☕</span>
    {mini ? <span className="font-medium tabular-nums">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span> : left === 0 ? <span className="font-medium">{tt('room.breaks_over_carry_on')}</span>
      : <span><span className="font-medium tabular-nums">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span> <span className="text-white/70">{tt('room.called_a_break_3', b.by)}</span></span>}
    {!mini && mod && left > 0 && (b.deadline - (b.startedAt ?? b.deadline)) + 120_000 <= 1_800_000 && <button disabled={ext} onClick={() => { if (onExtend()) setExt(true); }} className="rounded-full bg-white/15 px-2 py-0.5 text-xs hover:bg-white/25 disabled:opacity-50">{tt('room.2_min')}</button>}
    {!mini && mod && left > 0 && <button onClick={onCancel} className="rounded-full bg-white/15 px-2 py-0.5 text-xs hover:bg-white/25">{tt('room.end')}</button>}
    {left > 10 && <button aria-expanded={!mini} aria-label={mini ? tt('room.expand_break') : tt('room.collapse_break')} title={mini ? tt('room.expand_break') : tt('room.collapse_break')} onClick={() => setSmall((v) => !v)} className="-mr-1 rounded-full px-1 text-white/70 hover:text-white">{mini ? '›' : '‹'}</button>}
  </div>;
}

export function BreakDialog({ open, onOpenChange, onStart }: { open: boolean; onOpenChange: (v: boolean) => void; onStart: (mins: number, autoReady: boolean) => boolean }) {
  const [auto, setAuto] = useState(false);
  return <Dialog open={open} onOpenChange={onOpenChange} title={tt('room.start_a_break')} description={tt('room.everyone_sees_the_same_countdown')}>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[2, 5, 10, 15].map((m) => <Button key={m} variant="outline" onClick={() => { if (onStart(m, auto)) onOpenChange(false); }}>{tt('common.min', m)}</Button>)}</div>
    <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--line)] p-3 text-sm hover:bg-[var(--soft)]">
      <Checkbox checked={auto} onCheckedChange={setAuto} />
      <span><span className="font-medium">{tt('room.start_a_ready_check_when')}</span><span className="block text-xs text-[var(--muted)]">{tt('room.when_time_is_up_everyone')}</span></span>
    </label>
  </Dialog>;
}
