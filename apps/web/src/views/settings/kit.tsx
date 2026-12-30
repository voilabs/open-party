"use client";
// The account pages' building blocks: a page heading, groups (cards) of rows, and money and date formats.
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { locale, tt } from '@/i18n';
import { cached, remember } from '@/lib/cache';
import { api, cn } from '@/lib/utils';
import { AutoHeight, EASE } from '@/components/Motion';

export function PageHead({ title, desc, action }: { title: string; desc?: string; action?: React.ReactNode }) {
  return <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div className="min-w-0"><h2 className="text-[26px] font-semibold tracking-tight">{title}</h2>{desc && <p className="mt-1 max-w-xl text-[14px] text-[var(--muted)]">{desc}</p>}</div>
    {action}</div>;
}

/** A card of rows with an optional heading. Grows and shrinks smoothly when what is inside changes. */
export function Group({ title, desc, action, children, danger, flush, className }: { title?: string; desc?: string; action?: React.ReactNode; children: React.ReactNode; danger?: boolean; flush?: boolean; className?: string }) {
  return <section className={cn('mb-5 overflow-hidden rounded-[22px] border bg-[var(--panel)]', danger ? 'border-red-500/25' : 'border-[var(--line)]', className)}>
    {(title || action) && <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3 px-5 pt-5 sm:px-6">
      <div className="min-w-0 flex-1 basis-60">{title && <h3 className={cn('text-[15px] font-semibold', danger && 'text-red-500')}>{title}</h3>}{desc && <p className="mt-0.5 text-[13px] leading-snug text-[var(--muted)]">{desc}</p>}</div>
      {action}</header>}
    <AutoHeight><div className={cn('@container', flush ? '' : 'px-5 pb-5 pt-4 sm:px-6', !title && !action && !flush && 'pt-5')}>{children}</div></AutoHeight>
  </section>;
}

/** Rows go by the width of the card they are in (Group), not the window's. In a narrow one a field or a list of choices takes the whole line; beside its name all lists are equally wide. */
export const FILL = '@max-lg:[&>[data-select]]:min-w-0 @max-lg:[&>[data-select]]:flex-1 @max-lg:[&>input]:min-w-0 @max-lg:[&>input]:flex-1 @lg:[&>[data-select]]:min-w-48';
/** One setting: what it is on the left, its control on the right (stacked on phones). */
export function Row({ label, hint, children, top }: { label: React.ReactNode; hint?: React.ReactNode; children?: React.ReactNode; top?: boolean }) {
  return <div className={cn('flex flex-col gap-3 border-t border-[var(--line)] py-4 first:border-t-0 first:pt-0 last:pb-0 @lg:flex-row @lg:justify-between @lg:gap-6', top ? '@lg:items-start' : '@lg:items-center')}>
    <div className="min-w-0 @lg:max-w-[55%]"><div className="text-[14px] font-medium">{label}</div>{hint && <div className="mt-0.5 text-[13px] leading-snug text-[var(--muted)]">{hint}</div>}</div>
    {children && <div className={cn('flex items-center gap-2 @lg:shrink-0 @lg:justify-end', FILL)}>{children}</div>}
  </div>;
}

/** Placeholder rows while a group loads (appears only if loading takes a moment; see .animate-pulse). */
export const Skel = ({ rows = 2, h = 44 }: { rows?: number; h?: number }) => <div className="space-y-3">{Array.from({ length: rows }, (_, i) =>
  <div key={i} className="animate-pulse rounded-2xl bg-[var(--fg)]/[.06]" style={{ height: h }} />)}</div>;

/** An empty group's message, with an optional action under it. */
export const Empty = ({ icon, title, text, children }: { icon?: React.ReactNode; title: string; text?: string; children?: React.ReactNode }) =>
  <div className="flex flex-col items-center px-4 py-8 text-center">{icon && <div className="mb-3 grid size-12 place-items-center rounded-2xl bg-[var(--fg)]/[.06] text-[var(--muted)]">{icon}</div>}
    <div className="text-[15px] font-medium">{title}</div>{text && <p className="mt-1 max-w-sm text-[13px] text-[var(--muted)]">{text}</p>}{children && <div className="mt-4">{children}</div>}</div>;

export const money = (cents: number | null | undefined, cur?: string | null) => cents == null ? '—' : new Intl.NumberFormat(locale, { style: 'currency', currency: (cur || 'usd').toUpperCase(), minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
export const longDate = (d: string | Date) => new Date(d).toLocaleDateString(locale, { dateStyle: 'long' });
export const shortDate = (d: string | Date) => new Date(d).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
export const per = (i?: string | null) => i === 'year' ? tt('common.year') : i === 'week' ? tt('settings.kit.week') : i === 'day' ? tt('common.days') : tt('common.month_2');

/** GET with the last answer shown at once (and kept for the next visit), then the fresh one. `null` key: do not load. */
export function useApi<T>(path: string | null) {
  const [v, setV] = useState<T | undefined>(() => (path ? cached<T>(path) : undefined)); const [err, setErr] = useState(''); const [tick, setTick] = useState(0);
  useEffect(() => { if (!path) return; let on = true; setErr('');
    api<T>(path).then((r) => { remember(path, r); if (on) setV(r); }).catch((e) => { if (on) setErr((e as Error).message); }); return () => { on = false; }; }, [path, tick]);
  const set = (r: T) => { if (path) remember(path, r); setV(r); };
  return { data: v, err, reload: () => setTick((t) => t + 1), set };
}

/** A pill that marks a state: neutral, brand, good, warn or bad. */
export const Badge = ({ tone = 'neutral', children }: { tone?: 'neutral' | 'brand' | 'good' | 'warn' | 'bad'; children: React.ReactNode }) =>
  <span className={cn('inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium', {
    neutral: 'bg-[var(--fg)]/[.07] text-[var(--muted)]', brand: 'bg-brand/15 text-brand', good: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    warn: 'bg-amber-500/15 text-amber-700 dark:text-amber-300', bad: 'bg-red-500/15 text-red-600 dark:text-red-400' }[tone])}>{children}</span>;

/** A bar that fills to `part` (0–1) with a short ease, coloured as it nears the end. */
export const Meter = ({ part, label }: { part: number; label: string }) => <div role="meter" aria-label={label} aria-valuenow={Math.round(part * 100)} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-[var(--fg)]/[.08]">
  <motion.div initial={{ width: 0 }} animate={{ width: `${part * 100}%` }} transition={{ duration: 0.7, ease: EASE }} className={cn('h-full rounded-full', part >= 0.95 ? 'bg-red-500' : part >= 0.8 ? 'bg-amber-500' : 'bg-brand')} /></div>;
