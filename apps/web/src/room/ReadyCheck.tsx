import { tt } from '@/i18n';
import { useEffect, useRef, useState } from 'react';
import { Avatar, Button } from '@/components/ui';
import { cn } from '@/lib/utils';

export type ReadyState = { id: string; by: string; byName: string; deadline: number; participants: { id: string; name: string; image?: string | null }[]; answers: Record<string, string>; countdownAt: number | null };

/** "Hazır mıyız?": everyone present answers; when all are ready a shared 3-second countdown runs (same wall-clock moment for all). */
export default function ReadyCheck({ st, me, canCancel, answer, cancel, remind, onRemind }: { st: ReadyState; me?: string; canCancel: boolean; answer: (a: 'ready' | 'wait') => void; cancel: () => void; remind: { at: number } | null; onRemind: () => void }) {
  const [now, setNow] = useState(Date.now()); const [mini, setMini] = useState(false); const [open, setOpen] = useState(false); const t0 = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => { setMini(false); setOpen(false); }, [st.id]);
  useEffect(() => { if (remind?.at) setMini(false); }, [remind?.at]);  // a reminder reopens a minimized sheet
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(t); }, []);
  const ready = st.participants.filter((p) => st.answers[p.id] === 'ready'); const wait = st.participants.filter((p) => st.answers[p.id] === 'wait');
  const mine = me ? st.answers[me] : undefined; const asked = !!st.participants.find((p) => p.id === me);
  if (st.countdownAt) {
    const left = Math.min(3, Math.ceil((st.countdownAt + 3000 - now) / 1000));  // the server starts it slightly ahead: never show more than 3
    if (left < -1) return null;
    return <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center" role="status" aria-live="assertive">
      <div className="grid h-32 w-32 place-items-center rounded-full bg-black/60 text-6xl font-semibold text-white backdrop-blur">{left > 0 ? left : tt('room.go')}</div></div>;
  }
  const secs = Math.max(0, Math.ceil((st.deadline - now) / 1000)); if (secs <= 0) return null;
  const row = (list: typeof st.participants) => <div className="flex -space-x-1.5">{list.slice(0, 8).map((p) => <span key={p.id} title={p.name} className="rounded-full ring-2 ring-[var(--panel)]"><Avatar src={p.image} name={p.name} size={22} /></span>)}</div>;
  // Minimized (phones: swipe down / tap the handle): a pill that never answers for you, tap to reopen.
  if (mini) return <button onClick={() => setMini(false)} className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-[60] flex h-11 -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full border border-[var(--line)] bg-[var(--panel)] px-4 text-sm font-medium shadow-xl">
    <span className="h-2 w-2 rounded-full bg-brand" />{tt('room.ready_sec', ready.length, st.participants.length, secs)}</button>;
  return <div role="dialog" aria-label={tt('room.ready')}
    onTouchStart={(e) => { if ((e.target as HTMLElement).closest('[data-noswipe]')) { t0.current = null; return; } t0.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }} onTouchCancel={() => { t0.current = null; }}
    onTouchEnd={(e) => { const s = t0.current; t0.current = null; if (!s) return; const dy = e.changedTouches[0].clientY - s.y, dx = Math.abs(e.changedTouches[0].clientX - s.x); if (dy > 60 && dy > dx * 2) setMini(true); }}
    className="fixed inset-x-0 bottom-0 z-[60] flex max-h-[85dvh] flex-col rounded-t-[28px] sm:max-h-[calc(100%-2rem)] border border-[var(--line)] bg-[var(--panel)] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-4 sm:z-30 sm:w-[360px] sm:-translate-x-1/2 sm:rounded-2xl sm:bg-[var(--panel)]/95 sm:p-4 sm:backdrop-blur">
    <button aria-label={tt('room.collapse_2')} onClick={() => setMini(true)} className="mx-auto -mt-4 mb-1 grid h-11 w-16 place-items-center sm:hidden"><span className="h-1.5 w-10 rounded-full bg-[var(--line)]" /></button>
    <div className="flex items-center justify-between"><p className="font-semibold">{tt('room.ready')}</p><span className="text-xs tabular-nums text-[var(--muted)]">{tt('room.sec', secs)}</span></div>
    <p className="mt-0.5 text-xs text-[var(--muted)]">{tt('room.ready_2', st.by === me ? tt('room.you_asked_everyone') : tt('room.is_asking', st.byName), ready.length, st.participants.length)}</p>
    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--soft)]"><div className="h-full bg-brand transition-all" style={{ width: `${(ready.length / Math.max(1, st.participants.length)) * 100}%` }} /></div>
    <div className="mt-3 flex items-center justify-between gap-2 text-xs">
      <div className="flex items-center gap-2">{row(ready)}{wait.length > 0 && <span className="text-amber-600 dark:text-amber-400">{tt('room.asked_for_a_minute', wait.length)}</span>}{st.participants.length - ready.length - wait.length > 0 && <span className="text-[var(--muted)]">{tt('room.waiting_for', st.participants.length - ready.length - wait.length)}</span>}</div>
    </div>
    <button className="mt-2 flex items-center gap-1 text-xs text-[var(--muted)] hover:text-[var(--fg)]" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
      {open ? tt('room.hide_answers') : tt('room.show_answers')}<span className={cn('transition-transform', open && 'rotate-180')}>▾</span></button>
    {open && <div data-noswipe className="mt-2 max-h-[35dvh] min-h-0 shrink space-y-3 overflow-y-auto overscroll-contain pr-1 sm:max-h-[220px]">
      {([[tt('common.waiting_for_an_answer'), st.participants.filter((p) => !st.answers[p.id])], [tt('room.one_minute'), wait], [tt('common.ready'), ready]] as const).map(([label, list]) => list.length > 0 &&
        <div key={label}><p className="mb-1 text-[11px] font-medium text-[var(--muted)]">{label} · {list.length}</p>
          <ul className="space-y-1">{list.map((p) => <li key={p.id} className="flex items-center gap-2 text-sm"><Avatar src={p.image} name={p.name} size={22} /><span className="truncate">{p.name}</span>{p.id === me && <span className="rounded-full bg-[var(--soft)] px-1.5 text-[10px] text-[var(--muted)]">{tt('room.you_2')}</span>}</li>)}</ul></div>)}
    </div>}
    {asked && <div className="mt-3 flex gap-2">
      <Button size="sm" className={cn('h-12 flex-1 sm:h-9', mine === 'ready' && 'ring-2 ring-brand/40')} variant={mine === 'ready' ? 'primary' : 'outline'} onClick={() => answer('ready')}>{tt('room.im_ready')}</Button>
      <Button size="sm" className="h-12 flex-1 sm:h-9" variant={mine === 'wait' ? 'primary' : 'outline'} onClick={() => answer('wait')}>{tt('room.one_minute')}</Button></div>}
    {remind?.at && !mine && now - remind.at < 6000 ? <p className="mt-2 rounded-lg bg-brand/10 px-3 py-1.5 text-center text-xs font-medium text-brand" role="alert">{tt('room.waiting_for_your_answer')}</p> : null}
    {canCancel && st.participants.some((p) => !st.answers[p.id]) && (remind ? <p className="mt-2 text-center text-xs text-[var(--muted)]">{tt('room.reminder_sent')}</p>
      : now - (st.deadline - 30_000) > 10_000 && st.deadline - now >= 8000 && <button className="mt-2 w-full text-center text-xs font-medium text-brand hover:underline" onClick={onRemind}>{tt('room.remind_the_others')}</button>)}
    {canCancel && <button className="mt-2 w-full text-center text-xs text-[var(--muted)] hover:text-[var(--fg)]" onClick={cancel}>{tt('room.cancel')}</button>}
  </div>;
}
