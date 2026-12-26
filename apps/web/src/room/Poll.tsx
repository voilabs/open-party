import { tt, locale } from '@/i18n';
import { useEffect, useState } from 'react';
import { Button, Dialog, Field, Input } from '@/components/ui';
import { cn } from '@/lib/utils';

export type PollView = { by?: string; id: string; q: string; opts: string[]; byName: string; deadline: number; closed: boolean; counts: number[]; total: number; mine?: number | null; skew?: number };

/** Compact live poll card over the stage: bars + countdown; tap an option to vote (changeable until it closes). */
export function PollCard({ p, mod, canClose, onVote, onClose, onHide, below }: { below?: boolean; p: PollView; mod: boolean; canClose?: boolean; onVote: (i: number) => void; onClose: () => void; onHide: () => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);
  const left = Math.max(0, Math.ceil((p.deadline - (now + (p.skew ?? 0))) / 1000)); const closed = p.closed || left === 0;
  const top = Math.max(...p.counts); const winners = closed && top > 0 ? p.counts.filter((c) => c === top).length : 0;
  return (
    <div role="region" aria-label={tt('room.poll')} className={cn('pointer-events-auto min-h-0 shrink self-end', below && 'mt-0', ' w-[min(320px,100%)] overflow-y-auto overscroll-contain rounded-2xl border border-[var(--line)] bg-[var(--panel)]/95 p-3 text-sm shadow-2xl backdrop-blur')}>
      <div className="flex items-start gap-2"><div className="min-w-0 flex-1"><div className="text-[11px] text-[var(--muted)]">{p.byName} · {closed ? (winners > 1 ? tt('room.finished_tied') : tt('room.resolved')) : tt('room.left_3', Math.floor(left / 60), String(left % 60).padStart(2, '0'))}</div>
        <div className="mt-0.5 font-medium break-words">{p.q}</div></div>
        <button aria-label={tt('room.hide_poll')} onClick={onHide} className="text-[var(--muted)] hover:text-[var(--fg)]">✕</button></div>
      <div className="mt-2 space-y-1.5" aria-live="polite">
        {p.opts.map((o, i) => { const pct = p.total ? Math.round((p.counts[i] / p.total) * 100) : 0; const mine = p.mine === i; const win = closed && top > 0 && p.counts[i] === top;
          return <button key={i} disabled={closed} aria-pressed={mine} onClick={() => onVote(i)}
            className={cn('relative block w-full overflow-hidden rounded-xl border px-3 py-2 text-left transition-colors disabled:cursor-default', mine ? 'border-brand' : 'border-[var(--line)] enabled:hover:border-[var(--muted)]')}>
            <span aria-hidden className={cn('absolute inset-y-0 left-0 transition-[width] duration-500 motion-reduce:transition-none', win ? 'bg-brand/25' : 'bg-brand/10')} style={{ width: `${pct}%` }} />
            <span className="relative flex items-center gap-2"><span className="min-w-0 flex-1 break-words">{mine && '✓ '}{o}</span><span className="tabular-nums text-[var(--muted)]">{pct}%</span></span>
          </button>; })}
      </div>
      <div className="mt-2 flex items-center text-[11px] text-[var(--muted)]"><span className="flex-1">{tt('room.votes', p.total, !closed && p.mine == null ? tt('room.tap_an_option_to_vote') : '')}</span>
        {(canClose ?? mod) && !closed && <button onClick={onClose} className="font-medium text-[var(--fg)] hover:underline">{tt('room.end_now')}</button>}</div>
    </div>
  );
}

export function PollDialog({ open, onOpenChange, onCreate }: { open: boolean; onOpenChange: (v: boolean) => void; onCreate: (q: string, opts: string[], mins: number) => boolean }) {
  const [q, setQ] = useState(''); const [opts, setOpts] = useState(['', '']); const [mins, setMins] = useState(1);
  const clean = opts.map((o) => o.trim()).filter(Boolean); const dup = new Set(clean.map((o) => o.toLocaleLowerCase(locale))).size !== clean.length;
  const ok = q.trim() && clean.length >= 2 && !dup;
  useEffect(() => { if (open) { setQ(''); setOpts(['', '']); setMins(1); } }, [open]);
  return <Dialog open={open} onOpenChange={onOpenChange} title={tt('room.start_a_poll')} description={tt('room.everyone_picks_one_answer_results')}>
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (ok && onCreate(q.trim(), clean, mins)) onOpenChange(false); }}>
      <Field label={tt('room.question')}><Input autoFocus value={q} maxLength={120} onChange={(e) => setQ(e.target.value)} placeholder={tt('room.what_should_we_watch')} /></Field>
      <div className="space-y-2">{opts.map((o, i) => <div key={i} className="flex gap-2 animate-in fade-in slide-in-from-top-1 duration-300 ease-out"><Input value={o} maxLength={60} aria-label={tt('room.option', i + 1)} placeholder={tt('room.option', i + 1)} onChange={(e) => setOpts(opts.map((x, j) => (j === i ? e.target.value : x)))} />
        {opts.length > 2 && <Button type="button" variant="ghost" aria-label={tt('room.remove_option')} onClick={() => setOpts(opts.filter((_, j) => j !== i))}>✕</Button>}</div>)}
        {opts.length < 5 && <Button type="button" variant="outline" size="sm" onClick={() => setOpts([...opts, ''])}>{tt('room.add_option')}</Button>}
        {dup && <p className="text-xs text-red-500">{tt('room.options_must_be_different_from')}</p>}</div>
      <div className="flex items-center gap-2 text-sm"><span className="text-[var(--muted)]">{tt('common.duration')}</span>{[1, 3, 5].map((n) => <button type="button" key={n} aria-pressed={mins === n} onClick={() => setMins(n)} className={cn('h-8 rounded-full px-3', mins === n ? 'bg-brand text-white' : 'bg-[var(--soft)]')}>{tt('common.min', n)}</button>)}</div>
      <Button className="w-full" disabled={!ok}>{tt('room.start')}</Button>
    </form>
  </Dialog>;
}

/** Collapsed poll: keeps the countdown (or the final tally) in view without the card. */
export function PollPill({ p, onOpen }: { p: PollView; onOpen: () => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const left = Math.max(0, Math.ceil((p.deadline - (now + (p.skew ?? 0))) / 1000)); const closed = p.closed || left === 0;
  const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return <button aria-label={tt('room.show_poll')} aria-description={closed ? tt('room.results_votes_2', p.total) : tt('room.time_left', clock, p.mine != null ? tt('room.you_voted') : '')} onClick={onOpen}
    className="pointer-events-auto shrink-0 self-end rounded-full bg-black/75 px-3 py-1.5 text-xs text-white shadow-lg backdrop-blur hover:bg-black/85">
    <span aria-hidden>📊 </span>{closed ? <>{tt('room.results_votes', p.total)}</> : <>{p.mine != null && <span className="text-brand">✓ </span>}{tt('room.poll_2')}{' '}<span className={cn('tabular-nums', left <= 10 && 'text-amber-400')}>{clock}</span></>}
  </button>;
}
