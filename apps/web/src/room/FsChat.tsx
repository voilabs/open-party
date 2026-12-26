import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUp01Icon } from '@hugeicons/core-free-icons';
import { tt } from '@/i18n';
import { emojify } from '@/lib/emoji';
import { Avatar, Icon } from '@/components/ui';
import { cn } from '@/lib/utils';

export type FsMsg = { key: string; uid: string | null; name: string; image?: string | null; body: string; mine: boolean; failed?: string; retry?: () => void };
/** Each person keeps one name colour, picked from their id: easy to tell apart on any picture. */
const HUES = ['#c4b5fd', '#86efac', '#93c5fd', '#f9a8d4', '#fcd34d', '#5eead4', '#fdba74', '#fca5a5'];
const hue = (id: string | null) => { if (!id) return '#e2e8f0'; let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0; return HUES[Math.abs(h) % HUES.length]; };
const SHADOW = '[text-shadow:0_1px_2px_rgba(0,0,0,.95),0_0_12px_rgba(0,0,0,.7)]';

/** Fullscreen chat, as on a live stream: bare lines over the picture's lower left, no box. A new line stays for a few seconds
 *  and fades; while the player's controls are up the recent ones are all there, with the field to write in. */
export default function FsChat({ items, up, still, onSend, onHold }: { items: FsMsg[]; up: boolean; still: boolean; onSend: (b: string) => void; onHold: () => void }) {
  const [v, setV] = useState(''); const seen = useRef<Set<string> | null>(null); const [fresh, setFresh] = useState<Set<string>>(() => new Set()); const timers = useRef(new Set<number>());
  seen.current ??= new Set(items.map((m) => m.key));  // what was said before is not news
  const last = items[items.length - 1]?.key;
  useEffect(() => { const add = items.filter((m) => !seen.current!.has(m.key)); if (!add.length) return;
    for (const m of add) { seen.current!.add(m.key); const t = window.setTimeout(() => { timers.current.delete(t); setFresh((f) => { const n = new Set(f); n.delete(m.key); return n; }); }, 7000 + Math.min(4000, m.body.length * 40)); timers.current.add(t); }
    setFresh((f) => new Set([...f, ...add.map((m) => m.key)])); }, [last]);
  useEffect(() => { const all = timers.current; return () => all.forEach(clearTimeout); }, []);
  const list = (up ? [...items] : items.filter((m) => fresh.has(m.key)).slice(-5)).reverse();  // drawn bottom up, so the newest line is always in view
  return <section data-fs-chat aria-label={tt('common.chat')} onFocus={onHold} style={{ translate: up ? '0 0' : '0 60px' }}
    className="transition-[translate] duration-500 ease-[cubic-bezier(.2,1.15,.35,1)] pointer-events-none absolute bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-[max(1.5rem,env(safe-area-inset-left))] z-40 flex w-[min(400px,calc(100%-3rem))] flex-col gap-3 text-white max-sm:left-4 max-sm:w-[calc(100%-2rem)]">
    <div className={cn('flex max-h-[38dvh] flex-col-reverse gap-2 overflow-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', up && !still && 'pointer-events-auto overflow-y-auto overscroll-contain', up && list.length > 5 && '[mask-image:linear-gradient(to_bottom,transparent,#000_64px)]')}>
      <AnimatePresence initial={false} mode="popLayout">{list.map((m) => <motion.div key={m.key} layout="position" initial={fresh.has(m.key) && !up ? { opacity: 0, x: -18 } : { opacity: 0 }} animate={{ opacity: m.failed ? 0.7 : 1, x: 0 }} exit={{ opacity: 0, transition: { duration: 0.5 } }} transition={{ type: 'spring', bounce: 0.2, duration: 0.45 }} className="flex shrink-0 items-start gap-2.5">
        <Avatar src={m.image} name={m.name || '?'} size={26} />
        <p className={cn('min-w-0 pt-[3px] text-[15px] leading-[1.35] [overflow-wrap:anywhere]', SHADOW)}><b className="mr-2 font-bold" style={{ color: m.mine ? '#9cd0f5' : hue(m.uid) }}>{m.mine ? tt('room.you_2') : m.name}</b><span className="font-medium">{emojify(m.body)}</span>
          {m.failed && <button onClick={m.retry} className="pointer-events-auto ml-2 text-[13px] text-red-300 underline">{tt('room.try_again', m.failed)}</button>}</p>
      </motion.div>)}</AnimatePresence>
    </div>
    <form inert={!up} className={cn('transition-opacity duration-300', up ? 'pointer-events-auto opacity-100' : 'opacity-0')} onSubmit={(e) => { e.preventDefault(); if (v.trim()) { onSend(v.trim()); setV(''); } }}>
      <div className="flex h-11 items-center rounded-full bg-white/[.16] pl-5 pr-1 backdrop-blur-lg transition-[background-color,box-shadow] focus-within:bg-black/55 focus-within:shadow-[inset_0_0_0_2px_var(--color-brand)]">
        <input value={v} maxLength={1000} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') e.currentTarget.blur(); }} placeholder={tt('room.write_a_message')} aria-label={tt('room.message')} className="h-full min-w-0 flex-1 bg-transparent text-[15px] !outline-none placeholder:text-white/70 max-sm:text-[16px]" />
        <AnimatePresence>{v.trim() && <motion.button initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', bounce: 0.4, duration: 0.3 }} title={tt('common.send')} aria-label={tt('common.send')} className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-[#06141d]"><Icon icon={ArrowUp01Icon} size={18} /></motion.button>}</AnimatePresence>
      </div>
    </form>
  </section>;
}
