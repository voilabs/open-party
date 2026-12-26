import { tt, locale } from '@/i18n';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Moon02Icon } from '@hugeicons/core-free-icons';
import { Button, Dialog, Icon } from '@/components/ui';
import { Swap } from '@/components/Motion';

/** Last minute of the sleep timer, across the top of the picture. Screen readers get one stable sentence, not a per-second count. */
export function SleepBanner({ sleep }: { sleep: ReturnType<typeof useSleep> }) {
  return <div role="alert" className="pointer-events-auto relative flex w-full max-w-[560px] shrink-0 items-center gap-3 overflow-hidden rounded-[18px] bg-[rgba(18,21,24,.92)] p-2.5 pl-4 text-white shadow-[0_16px_40px_-12px_rgba(0,0,0,.6)] ring-1 ring-white/10 backdrop-blur-xl animate-in fade-in-0 slide-in-from-top-4 duration-300 max-sm:flex-wrap">
    <Icon icon={Moon02Icon} size={20} className="shrink-0 text-brand" />
    <span className="sr-only">{tt('room.youll_leave_the_room_in')}</span>
    <p aria-hidden className="min-w-0 flex-1 text-[15px] leading-snug"><span className="font-medium tabular-nums">{tt('room.seconds', sleep.secs)}</span>{' '}{tt('room.until_you_leave_the_room')}</p>
    <div className="flex gap-1.5 max-sm:w-full"><button onClick={() => { sleep.set(null); toast(tt('room.sleep_timer_turned_off')); }} className="h-10 rounded-full px-4 text-[14px] text-white/75 transition-colors hover:bg-white/10 hover:text-white max-sm:flex-1">{tt('common.close')}</button>
      <button onClick={sleep.extend} className="h-10 rounded-full bg-white px-4 text-[14px] font-medium text-[#10161b] transition-colors hover:bg-white/90 max-sm:flex-1">{tt('room.15_more_min')}</button></div>
    <span aria-hidden className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-brand transition-transform duration-1000 ease-linear" style={{ transform: `scaleX(${sleep.secs / 60})` }} />
  </div>;
}

/** Personal sleep timer: after N minutes this viewer leaves the room. Client-only; nobody else is affected. */
export function useSleep(roomId: string, me: string | undefined, onExpire: () => void) {
  const key = `sleep:v1:${me ?? ''}:${roomId}`;
  const read = () => { try { const v = Number(sessionStorage.getItem(key)); if (v > Date.now()) return v; if (v) sessionStorage.removeItem(key); return null; } catch { return null; } };  // an already-passed deadline never ejects on entry
  const [until, setUntilS] = useState<number | null>(read); const [now, setNow] = useState(Date.now());
  const exp = useRef(onExpire); exp.current = onExpire;
  const setUntil = (v: number | null) => { try { v ? sessionStorage.setItem(key, String(v)) : sessionStorage.removeItem(key); } catch { /* unavailable */ } setUntilS(v); };
  // New room (or first entry): drop a deadline that already passed while we were away.
  useEffect(() => { const v = read(); if (v && v <= Date.now()) setUntil(null); else setUntilS(v); }, [key]);
  useEffect(() => {
    if (!until) return;
    const tick = () => { const n = Date.now(); setNow(n);
      if (n >= until) { setUntil(null); toast(tt('room.the_sleep_timer_ended')); exp.current(); return; } };
    tick(); const t = setInterval(tick, 1000); document.addEventListener('visibilitychange', tick);  // a suspended tab catches up on return
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [until]);
  return { secs: until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0, extend: () => { if (until) setUntil(until + 15 * 60_000); }, until, left: until ? Math.max(0, Math.ceil((until - now) / 60_000)) : 0, set: (mins: number | null) => { setUntil(mins ? Date.now() + mins * 60_000 : null); } };
}

const at = (ms: number) => new Date(ms).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });

export function SleepDialog({ open, onOpenChange, sleep }: { open: boolean; onOpenChange: (v: boolean) => void; sleep: ReturnType<typeof useSleep> }) {
  const [custom, setCustom] = useState(''); const [touched, setTouched] = useState(false); const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!open) return; setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, [open]);
  useEffect(() => { if (open) { setCustom(''); setTouched(false); } }, [open]);
  const n = /^\d+$/.test(custom) ? +custom : NaN; const ok = n >= 1 && n <= 480;
  const start = (m: number) => { sleep.set(m); onOpenChange(false); if (m > 1) toast.success(tt('room.youll_leave_the_room_in_2', m), { description: tt('room.you_leave_at', at(Date.now() + m * 60_000)) }); };
  return <Dialog open={open} onOpenChange={onOpenChange} title={tt('room.sleep_timer')} description={tt('room.when_the_time_is_up')}>
    {sleep.until && <p className="mb-3 rounded-xl bg-[var(--soft)] px-3 py-2 text-sm"><Swap k={sleep.left}>{tt('room.about_min_left_leaving_at', sleep.left)}</Swap>{' '}<span className="font-medium tabular-nums">{at(sleep.until)}</span></p>}
    <div className="grid grid-cols-3 gap-2">{[15, 30, 45, 60, 90].map((m) => <Button key={m} variant="outline" onClick={() => start(m)}>{tt('common.min', m)}</Button>)}
      {sleep.until && <Button variant="ghost" onClick={() => { sleep.set(null); onOpenChange(false); toast(tt('room.sleep_timer_cancelled')); }}>{tt('room.cancel')}</Button>}</div>
    <form className="mt-4 border-t border-[var(--line)] pt-4" onSubmit={(e) => { e.preventDefault(); setTouched(true); if (ok) start(n); }}>
      <label htmlFor="sleep-custom" className="text-sm font-medium">{tt('room.custom_time')}</label>
      <div className="mt-1.5 flex gap-2">
        <div className="relative flex-1"><input id="sleep-custom" inputMode="numeric" autoComplete="off" placeholder={tt('room.e_g_22')} value={custom} aria-invalid={touched && !ok} aria-describedby="sleep-custom-hint"
          onChange={(e) => setCustom(e.target.value)} onBlur={() => custom && setTouched(true)}
          className="h-10 w-full rounded-xl border border-[var(--line)] bg-transparent px-3 pr-10 text-sm tabular-nums outline-none focus:border-brand aria-[invalid=true]:border-red-500" />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">{tt('room.min')}</span></div>
        <Button type="submit" disabled={!ok}>{tt('room.start')}</Button>
      </div>
      <p id="sleep-custom-hint" className={`mt-1.5 text-xs ${custom && !ok && (touched || n > 480) ? 'text-red-500' : 'text-[var(--muted)]'}`}>
        <Swap k={ok ? 'ok' + n : custom && (touched || n > 480) ? 'bad' : 'hint'}>{ok ? tt('room.you_leave_at_2', at(now + n * 60_000)) : custom && (touched || n > 480) ? tt('room.enter_a_value_from_1') : tt('room.1_480_minutes')}</Swap></p>
    </form>
  </Dialog>;
}
