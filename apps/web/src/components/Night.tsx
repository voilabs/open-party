"use client";
// A room's next film night, drawn as a cinema ticket: the day and time on the stub, the title, who is coming and your answer beside it.
import { tt, locale } from '@/i18n';
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { toast } from 'sonner';
import { ArrowDown01Icon, CalendarAdd01Icon, PencilEdit02Icon } from '@hugeicons/core-free-icons';
import { Avatar, Button, Dialog, Field, Icon, Input } from '@/components/ui';
import { confirmAsk } from '@/components/ask';
import { EASE, Swap } from '@/components/Motion';
import { api, cn } from '@/lib/utils';
import { canPush, pushOn } from '@/lib/push';

export type Answer = 'yes' | 'maybe' | 'no';
export type Night = { title: string; at: number; by: string | null; mail: boolean; answers: { id: string; name: string; image: string | null; a: Answer }[] };

const DAY = 86_400_000;
const midnight = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);
const daysTo = (at: number) => Math.round((midnight(at) - midnight(Date.now())) / DAY);
const clock = (at: number) => new Date(at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
/** "Today", "Tomorrow", then the weekday; the date stands beside it. */
const dayName = (at: number) => { const d = daysTo(at); return d === 0 ? tt('night.today') : d === 1 ? tt('night.tomorrow') : new Date(at).toLocaleDateString(locale, { weekday: 'long' }); };
const dayMonth = (at: number) => new Date(at).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
export const nightWhen = (at: number) => `${dayName(at)}${daysTo(at) > 1 ? ` ${dayMonth(at)}` : ''}, ${clock(at)}`;

/** Ticks every second in the last hour, twice a minute before that. */
function useNow(at: number) {
  const [now, setNow] = useState(Date.now()); const close = at - now < 3_600_000 && at > now;
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), close ? 1000 : 30_000); return () => clearInterval(t); }, [close]);
  return now;
}
function until(at: number, now: number) {
  const s = Math.ceil((at - now) / 1000); if (s <= 0) return tt('night.its_on');
  if (s < 3600) return tt('night.in_clock', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
  const h = Math.floor(s / 3600); return h < 24 ? tt('night.in_h_min', h, Math.floor((s % 3600) / 60)) : tt('night.in_days', Math.max(1, daysTo(at)));
}

/** The evening as a calendar file: three hours, with a reminder half an hour before. */
function saveIcs(n: Night, roomId: string) {
  const z = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, ''); const esc = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n'); const url = `${location.origin}/r/${roomId}`;
  const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Open Party//Film night//EN', 'BEGIN:VEVENT', `UID:${roomId}-${n.at}@open-party`, `DTSTAMP:${z(Date.now())}`, `DTSTART:${z(n.at)}`, `DTEND:${z(n.at + 3 * 3_600_000)}`,
    `SUMMARY:${esc(n.title)}`, `DESCRIPTION:${esc(url)}`, `URL:${url}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(n.title)}`, 'TRIGGER:-PT30M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar' })); a.download = 'film-night.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

const STUB = 92;
/** Two half circles bitten out where the stub tears off. */
const notch = (x: number) => ({ maskImage: `radial-gradient(circle 8px at ${x}px 0, #0000 97%, #000), radial-gradient(circle 8px at ${x}px 100%, #0000 97%, #000)`, maskComposite: 'intersect', WebkitMaskComposite: 'source-in' }) as React.CSSProperties;
const ANSWERS = [['yes', 'night.im_in'], ['maybe', 'night.maybe'], ['no', 'night.cant']] as const;

export function Ticket({ night, roomId, me, mod, onChange, onEdit, foldable = false, room }: { night: Night; roomId: string; me?: string; mod: boolean; onChange: (n: Night | null) => void; onEdit?: () => void; foldable?: boolean; room?: string }) {
  const now = useNow(night.at); const still = useReducedMotion(); const mine = night.answers.find((x) => x.id === me)?.a;
  const [open, setOpen] = useState(!foldable || !mine); const [busy, setBusy] = useState<Answer | null>(null);
  const coming = night.answers.filter((x) => x.a === 'yes'), maybe = night.answers.filter((x) => x.a === 'maybe').length; const on = now >= night.at;
  const say = async (a: Answer) => {
    if (busy || a === mine) return; setBusy(a);
    try { onChange((await api<{ night: Night }>(`/rooms/${roomId}/night/answer`, { method: 'PUT', json: { answer: a } })).night);
      const ask = a === 'yes' && night.at - Date.now() > 3_600_000 && canPush() === 'yes' && Notification.permission === 'default';
      if (ask) toast.success(tt('night.see_you_there'), { duration: 10_000, action: { label: tt('push.remind_me'), onClick: () => void pushOn({ rooms: true, nights: true }, false).then((on) => on && toast.success(tt('push.well_remind_you_an_hour'))).catch((e) => toast.error((e as Error).message)) } });
      else if (a === 'yes') toast.success(tt('night.see_you_there'), { description: night.mail && night.at - Date.now() > 3_600_000 ? tt('night.well_email_you_an_hour') : undefined }); }
    catch (e) { toast.error((e as Error).message); } setBusy(null);
  };
  const chosen = busy ?? mine;
  return <motion.section layout={still ? false : 'position'} aria-label={tt('night.film_night')} initial={still ? false : { opacity: 0, y: -10, rotate: -1.5 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ type: 'spring', bounce: 0.35, duration: 0.6 }}
    className="relative grid overflow-hidden rounded-[18px] bg-[#FFD97A] text-[#1d2733]" style={{ gridTemplateColumns: `${STUB}px minmax(0,1fr)`, ...notch(STUB) }}>
    <button type="button" disabled={!foldable} aria-expanded={foldable ? open : undefined} onClick={() => setOpen(!open)} className="flex flex-col items-center justify-center border-r-2 border-dashed border-[#1d2733]/25 px-1.5 py-3 text-center enabled:cursor-pointer">
      <span className="max-w-full truncate text-[12px] font-medium">{dayName(night.at)}</span>
      <span className="text-[24px] font-bold leading-none tracking-[-.03em] tabular-nums">{clock(night.at)}</span>
      {open && <span className="mt-1 text-[12px] opacity-70">{dayMonth(night.at)}</span>}
    </button>
    <div className="min-w-0 py-3 pl-4 pr-3">
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1">{room && <div className="truncate text-[12px] opacity-70">{room}</div>}
          <h3 className={cn('text-[16px] font-semibold leading-tight', open ? 'line-clamp-2 [overflow-wrap:anywhere]' : 'truncate')}>{night.title}</h3>
          <p className="mt-0.5 flex items-center gap-1.5 text-[12.5px]"><span className={cn('font-medium tabular-nums', on && 'rounded-full bg-[#1d2733] px-2 text-[#FFD97A]')}>{until(night.at, now)}</span>{!open && <span className="truncate opacity-70">{tt('night.coming', coming.length)}</span>}</p></div>
        {open && <><button type="button" title={tt('night.add_to_calendar')} aria-label={tt('night.add_to_calendar')} onClick={() => saveIcs(night, roomId)} className="grid size-8 shrink-0 place-items-center rounded-full transition-colors hover:bg-[#1d2733]/10"><Icon icon={CalendarAdd01Icon} size={17} /></button>
          {mod && onEdit && <button type="button" title={tt('night.change_the_plan')} aria-label={tt('night.change_the_plan')} onClick={onEdit} className="grid size-8 shrink-0 place-items-center rounded-full transition-colors hover:bg-[#1d2733]/10"><Icon icon={PencilEdit02Icon} size={16} /></button>}</>}
        {foldable && <button type="button" title={open ? tt('night.show_less') : tt('night.show_more')} aria-label={open ? tt('night.show_less') : tt('night.show_more')} aria-expanded={open} onClick={() => setOpen(!open)} className="grid size-8 shrink-0 place-items-center rounded-full transition-colors hover:bg-[#1d2733]/10"><motion.span animate={{ rotate: open ? 180 : 0 }} className="grid"><Icon icon={ArrowDown01Icon} size={17} /></motion.span></button>}
      </div>
      <AnimatePresence initial={false}>{open && <motion.div key="more" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: EASE }} className="overflow-hidden">
        <div className="flex min-h-8 items-center gap-2 pt-2.5 text-[12.5px]">
          <div className="flex -space-x-2"><AnimatePresence initial={false}>{coming.slice(0, 5).map((p) => <motion.span key={p.id} title={p.name} layout={!still} initial={still ? false : { scale: 0, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0 }} transition={{ type: 'spring', bounce: 0.5, duration: 0.5 }} className="rounded-full ring-2 ring-[#FFD97A]"><Avatar src={p.image} name={p.name} size={26} /></motion.span>)}</AnimatePresence></div>
          <span className="min-w-0 truncate"><Swap k={`${coming.length}-${maybe}`}>{coming.length ? tt('night.coming', coming.length) : tt('night.no_one_yet')}{maybe > 0 && `, ${tt('night.n_maybe', maybe)}`}</Swap></span></div>
        <div role="radiogroup" aria-label={tt('night.are_you_coming')} className="mt-2.5 flex rounded-full bg-[#1d2733]/10 p-0.5">
          {ANSWERS.map(([a, k]) => <button key={a} type="button" role="radio" aria-checked={chosen === a} onClick={() => void say(a)} className={cn('relative h-9 min-w-0 flex-1 rounded-full px-1 text-[13px] font-medium transition-colors', chosen === a ? 'text-white' : 'hover:bg-[#1d2733]/[.06]')}>
            {chosen === a && <motion.span layoutId={`night-${roomId}`} transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }} className="absolute inset-0 rounded-full bg-[#1d2733]" />}<span className="relative">{tt(k)}</span></button>)}
        </div>
      </motion.div>}</AnimatePresence>
    </div>
  </motion.section>;
}

const local = (ms: number) => { const d = new Date(ms); return new Date(ms - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16); };
/** Tonight, tomorrow, and the coming Friday and Saturday at nine; the ones already past are left out. */
function quick() {
  const at = (add: number) => { const d = new Date(); d.setDate(d.getDate() + add); d.setHours(21, 0, 0, 0); return +d; }; const day = new Date().getDay(); const out = [at(0), at(1), at((5 - day + 7) % 7), at((6 - day + 7) % 7)];
  return [...new Set(out)].filter((x) => x > Date.now() + 5 * 60_000).sort((a, b) => a - b).slice(0, 4);
}

export function NightDialog({ open, onOpenChange, roomId, night, onChange }: { open: boolean; onOpenChange: (v: boolean) => void; roomId: string; night: Night | null; onChange: (n: Night | null) => void }) {
  const [title, setTitle] = useState(''); const [when, setWhen] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [picks, setPicks] = useState<number[]>([]);
  useEffect(() => { if (!open) return; const q = quick(); setPicks(q); setTitle(night?.title ?? ''); setWhen(local(night?.at ?? q[0])); setErr(''); }, [open]);
  const at = when ? +new Date(when) : NaN; const past = at < Date.now() - 60_000; const moved = !!night && at !== night.at && night.answers.length > 1;
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy || !title.trim() || !at) return; setBusy(true); setErr('');
    try { onChange((await api<{ night: Night }>(`/rooms/${roomId}/night`, { method: 'PUT', json: { title: title.trim(), at } })).night); onOpenChange(false); } catch (x) { setErr((x as Error).message); } setBusy(false);
  };
  const drop = async () => {
    onOpenChange(false); if (!(await confirmAsk({ title: tt('night.cancel_the_night_q'), description: tt('night.the_plan_and_everyones_answers'), confirm: tt('night.cancel_the_night'), danger: true }))) return;
    try { await api(`/rooms/${roomId}/night`, { method: 'DELETE' }); onChange(null); toast(tt('night.night_cancelled')); } catch (x) { toast.error((x as Error).message); }
  };
  return <Dialog open={open} onOpenChange={onOpenChange} title={night ? tt('night.change_the_plan') : tt('night.plan_a_film_night')} description={tt('night.everyone_in_the_room_sees')}>
    <form onSubmit={save} className="space-y-4">
      <Field label={tt('night.what_are_we_watching')}><Input autoFocus value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder={tt('night.friday_cartoon_night')} /></Field>
      <Field label={tt('night.when')} hint={tt('night.each_person_sees_it_in')}>
        <div className="mb-2 flex flex-wrap gap-1.5">{picks.map((p) => <button key={p} type="button" aria-pressed={at === p} onClick={() => setWhen(local(p))} className={cn('h-9 rounded-full px-3.5 text-[13.5px] transition-colors', at === p ? 'bg-brand text-white' : 'bg-[var(--soft)] hover:bg-[var(--fg)]/10')}>{dayName(p)} {clock(p)}</button>)}</div>
        <Input type="datetime-local" required value={when} min={local(Date.now())} max={local(Date.now() + 89 * DAY)} onChange={(e) => setWhen(e.target.value)} aria-invalid={past} /></Field>
      {past && <p className="text-sm text-red-500">{tt('night.this_time_has_passed')}</p>}
      {moved && !past && <p className="text-sm text-[var(--muted)]">{tt('night.a_new_time_clears_the')}</p>}
      {err && <p role="alert" className="text-sm text-red-500">{err}</p>}
      <div className="flex gap-2">{night && <Button type="button" variant="ghost" className="text-red-500" onClick={() => void drop()}>{tt('night.cancel_the_night')}</Button>}<Button className="flex-1" disabled={busy || !title.trim() || !at || past}>{night ? tt('night.save') : tt('night.plan_it')}</Button></div>
    </form>
  </Dialog>;
}
