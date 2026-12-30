// The browsers a server can run and what one room costs it: the choice when a server is added or edited.
import { motion } from 'motion/react';
import { Tick02Icon } from '@hugeicons/core-free-icons';
import { tt } from '@/i18n';
import { Icon } from '@/components/ui';
import { cn } from '@/lib/utils';

export type BrowserId = 'party' | 'firefox' | 'chromium' | 'brave' | 'tor';
/** cpu: per cent of one processor core, mem: MB, both for a 720p video. */
export type BrowserInfo = { id: BrowserId; cpu: number; mem: number };
export const BROWSER: Record<BrowserId, string> = { party: 'Open Party', firefox: 'Firefox', chromium: 'Chromium', brave: 'Brave', tor: 'Tor' };
const about = (id: BrowserId) => id === 'party' ? tt('common.browser_party') : id === 'firefox' ? tt('common.browser_firefox') : id === 'chromium' ? tt('common.browser_chromium') : id === 'brave' ? tt('common.browser_brave') : tt('common.browser_tor');
const level = (b: BrowserInfo): [string, string] => b.cpu < 30 ? ['bg-emerald-400', tt('common.load_low')] : b.cpu < 45 ? ['bg-[#F2C94C]', tt('common.load_medium')] : ['bg-[#F2994A]', tt('common.load_high')];

/** One browser for the server, each with its load beside it. */
export function BrowserPick({ list, value, onChange }: { list: BrowserInfo[]; value: BrowserId; onChange: (v: BrowserId) => void }) {
  return <div role="radiogroup" aria-label={tt('common.browser')} className="grid gap-2">{list.map((b) => { const on = value === b.id, [dot, word] = level(b);
    return <motion.button key={b.id} type="button" role="radio" aria-checked={on} onClick={() => onChange(b.id)} whileTap={{ scale: .99 }}
      className={cn('flex w-full items-center gap-3 rounded-[14px] px-3.5 py-3 text-left transition-[background-color,box-shadow]', on ? 'bg-brand/10 shadow-[inset_0_0_0_1.5px_var(--color-brand,#5b8cff)]' : 'bg-[var(--fg)]/[.05] hover:bg-[var(--fg)]/[.09]')}>
      <span className={cn('grid size-5 shrink-0 place-items-center rounded-full transition-colors', on ? 'bg-brand text-white' : 'shadow-[inset_0_0_0_2px_color-mix(in_srgb,var(--fg)_30%,transparent)]')}>{on && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', bounce: .4, duration: .35 }}><Icon icon={Tick02Icon} size={13} /></motion.span>}</span>
      <span className="min-w-0 flex-1"><span className="block text-[14px] font-medium">{BROWSER[b.id]}</span><span className="block text-[12.5px] leading-snug text-[var(--muted)]">{about(b.id)}</span></span>
      <span className="shrink-0 text-right text-[12.5px]"><span className="flex items-center justify-end gap-1.5 font-medium"><span className={cn('size-2 rounded-full', dot)} />{word}</span><span className="block tabular-nums text-[var(--muted)]">{tt('common.load_numbers', b.cpu, b.mem)}</span></span></motion.button>; })}</div>;
}
