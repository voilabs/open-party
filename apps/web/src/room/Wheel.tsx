import { tt, locale } from '@/i18n';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, Dialog, Input } from '@/components/ui';
import { cn } from '@/lib/utils';

export type WheelView = { id: string; opts: string[]; by: string; byName: string; at: number; dur: number; result: number; skew?: number };

const COLORS = ['#4f97c8', '#f472b6', '#fbbf24', '#4ade80', '#a78bfa', '#fb923c', '#2dd4bf', '#f87171'];
const TURNS = 6;
/** Where the wheel stops: the winner's slice under the pointer, a little off its centre so it doesn't look staged.
 *  The offset comes from the spin's id, so every screen stops at exactly the same angle. */
const finalAngle = (w: WheelView) => { const seg = 360 / w.opts.length; let h = 0; for (const c of w.id) h = (h * 31 + c.charCodeAt(0)) | 0;
  return TURNS * 360 - (w.result + 0.5) * seg + ((Math.abs(h) % 61) - 30) / 100 * seg; };
const pt = (deg: number, r: number) => { const a = ((deg - 90) * Math.PI) / 180; return [100 + r * Math.cos(a), 100 + r * Math.sin(a)]; };

function Disc({ w }: { w: WheelView }) {
  const n = w.opts.length, seg = 360 / n, end = finalAngle(w);
  // Labels on what ends up as the wheel's left half are turned the other way, so all of them read upright once it stops.
  const flip = (mid: number) => (((mid + end) % 360) + 360) % 360 > 180;
  const left = () => w.at + w.dur - (Date.now() + (w.skew ?? 0));
  const [rot, setRot] = useState(() => (left() > 300 ? 0 : end)); const [ms, setMs] = useState(0);
  useLayoutEffect(() => { const l = left(); if (l <= 300) return; const r = requestAnimationFrame(() => { setMs(l); setRot(end); }); return () => cancelAnimationFrame(r); }, [w.id]);
  return <div className="relative mx-auto aspect-square w-full max-w-[220px]">
    <svg viewBox="0 0 200 200" className="size-full drop-shadow-[0_10px_24px_rgba(0,0,0,.45)]" aria-hidden>
      <g style={{ transform: `rotate(${rot}deg)`, transformOrigin: '100px 100px', transition: ms ? `transform ${ms}ms cubic-bezier(.12,.62,.08,1)` : 'none' }}>
        {w.opts.map((o, i) => { const [x1, y1] = pt(i * seg, 96), [x2, y2] = pt((i + 1) * seg, 96); const mid = (i + 0.5) * seg;
          const fill = COLORS[(n % COLORS.length === 1 && i === n - 1 ? i + 1 : i) % COLORS.length];  // the last slice never repeats the first one's colour
          return <g key={i}>
            <path d={n === 1 ? '' : `M100 100 L${x1} ${y1} A96 96 0 ${seg > 180 ? 1 : 0} 1 ${x2} ${y2} Z`} fill={fill} stroke="#0f1113" strokeWidth="1.5" />
            <text transform={`rotate(${flip(mid) ? mid + 90 : mid - 90} 100 100)`} x={flip(mid) ? 14 : 186} y="100" textAnchor={flip(mid) ? 'start' : 'end'} dominantBaseline="central" fill="#0b0d10" fontSize={n > 8 ? 8.5 : 10.5} fontWeight="700">{o.length > 14 ? `${o.slice(0, 13)}…` : o}</text>
          </g>; })}
      </g>
      <circle cx="100" cy="100" r="96" fill="none" stroke="#0f1113" strokeWidth="4" />
      <circle cx="100" cy="100" r="13" fill="#0f1113" /><circle cx="100" cy="100" r="7" fill="var(--color-brand)" />
    </svg>
    {/* pointer */}
    <svg viewBox="0 0 24 24" aria-hidden className="absolute left-1/2 top-[-6px] size-7 -translate-x-1/2 drop-shadow-[0_3px_5px_rgba(0,0,0,.5)]"><path d="M12 21c-.5 0-.9-.3-1.1-.7L5.3 6.6C4.9 5.6 5.6 4.5 6.7 4.5h10.6c1.1 0 1.8 1.1 1.4 2.1l-5.6 13.7c-.2.4-.6.7-1.1.7z" fill="#fff" stroke="#0f1113" strokeWidth="2" strokeLinejoin="round" /></svg>
  </div>;
}

/** The spin over the stage, the same for everyone: the wheel turns for a few seconds, then shows the result. */
export function WheelCard({ w, onHide }: { w: WheelView; onHide: () => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, []);
  const done = now + (w.skew ?? 0) >= w.at + w.dur;
  return <div role="region" aria-label={tt('room.wheel')} className="pointer-events-auto w-[min(280px,100%)] shrink-0 self-end overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--panel)]/95 p-3 text-sm shadow-2xl backdrop-blur">
    <div className="mb-2 flex items-center gap-2"><span className="min-w-0 flex-1 truncate text-[11px] text-[var(--muted)]">{tt('room.spun_the_wheel', w.byName)}</span>
      <button aria-label={tt('room.hide_wheel')} onClick={onHide} className="text-[var(--muted)] hover:text-[var(--fg)]">✕</button></div>
    <Disc w={w} />
    <div aria-live="polite" className={cn('mt-3 rounded-xl px-3 py-2 text-center transition-colors duration-300', done ? 'bg-brand/20' : 'bg-white/[.04]')}>
      {done ? <><div className="text-[11px] text-[var(--muted)]">{tt('room.result')}</div><div className="break-words text-[16px] font-semibold">{w.opts[w.result]}</div></>
        : <div className="text-[13px] text-[var(--muted)]">{tt('room.spinning')}</div>}
    </div>
  </div>;
}

/** Moderators fill in 2–12 options (or take the people in the room) and spin. */
export function WheelDialog({ open, onOpenChange, names, onSpin }: { open: boolean; onOpenChange: (v: boolean) => void; names: string[]; onSpin: (opts: string[]) => boolean }) {
  const [opts, setOpts] = useState(['', '']); const last = useRef<HTMLInputElement>(null); const grew = useRef(false);
  useEffect(() => { if (open) setOpts(['', '']); }, [open]);
  useEffect(() => { if (grew.current) { grew.current = false; last.current?.focus(); } }, [opts.length]);
  const clean = opts.map((o) => o.trim()).filter(Boolean); const dup = new Set(clean.map((o) => o.toLocaleLowerCase(locale))).size !== clean.length;
  const ok = clean.length >= 2 && clean.length <= 12 && !dup;
  return <Dialog open={open} onOpenChange={onOpenChange} title={tt('room.spin_a_wheel')} description={tt('room.the_wheel_spins_on_everyones')}>
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (ok && onSpin(clean)) onOpenChange(false); }}>
      <div className="max-h-[46dvh] space-y-2 overflow-y-auto pr-1">{opts.map((o, i) => <div key={i} className="flex gap-2 animate-in fade-in slide-in-from-top-1 duration-300 ease-out">
        <Input ref={i === opts.length - 1 ? last : undefined} autoFocus={i === 0} value={o} maxLength={40} aria-label={tt('room.option', i + 1)} placeholder={tt('room.option', i + 1)} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? e.target.value : x)))}
          onKeyDown={(e) => { if (e.key === 'Enter' && i === opts.length - 1 && o.trim() && opts.length < 12) { e.preventDefault(); grew.current = true; setOpts([...opts, '']); } }} />
        {opts.length > 2 && <Button type="button" variant="ghost" aria-label={tt('room.remove_option')} onClick={() => setOpts(opts.filter((_, j) => j !== i))}>✕</Button>}</div>)}</div>
      <div className="flex flex-wrap gap-2">
        {opts.length < 12 && <Button type="button" variant="outline" size="sm" onClick={() => { grew.current = true; setOpts([...opts, '']); }}>{tt('room.add_option')}</Button>}
        {names.length >= 2 && <Button type="button" variant="outline" size="sm" onClick={() => setOpts(names.slice(0, 12))}>{tt('room.add_people_in_the_room')}</Button>}
      </div>
      {dup && <p className="text-xs text-red-500">{tt('room.options_must_be_different_from')}</p>}
      <Button className="w-full" disabled={!ok}>{tt('room.spin')}</Button>
    </form>
  </Dialog>;
}
