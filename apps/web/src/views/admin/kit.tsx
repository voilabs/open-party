import * as DT from '@/components/DataTable';
import { createPortal } from 'react-dom';
import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { cached, remember } from '@/lib/cache';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDownRight01Icon, ArrowLeft01Icon, ArrowRight01Icon, ArrowUpRight01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { lang, locale, percent, tt, loc } from '@/i18n';
import { Button, Icon, Input } from '@/components/ui';
import { cn } from '@/lib/utils';
import { Badge } from '@/lib/badges';

export const when = (d: string | number | Date) => new Date(d).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });
export const day = (d: string | number | Date) => new Date(d).toLocaleDateString(locale, { dateStyle: 'medium' });
/** "3 saat önce". Falls back to the date once it is more than a month ago. */
export function ago(d: string | number | Date) {
  const s = Math.round((Date.now() - +new Date(d)) / 1000); const f = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  return s < 60 ? tt('common.just_now') : s < 3600 ? f.format(-Math.floor(s / 60), 'minute') : s < 86400 ? f.format(-Math.floor(s / 3600), 'hour') : s < 30 * 86400 ? f.format(-Math.floor(s / 86400), 'day') : day(d);
}
export function lasted(ms: number) { const m = Math.max(0, Math.round(ms / 60000)); return m < 60 ? tt('common.min', m) : m < 1440 ? tt('common.h_min', Math.floor(m / 60), m % 60) : tt('admin.kit.d_h', Math.floor(m / 1440), Math.floor((m % 1440) / 60)); }
export const gb = (b: number) => `${(b / 1073741824).toLocaleString(locale, { maximumFractionDigits: 1 })} GB`;
export const num = (n: number) => n.toLocaleString(locale);

/** One request at a time, repeated every `ms`; keeps the last good answer while a refresh fails. */
export function usePoll<T>(fn: () => Promise<T>, ms: number, deps: unknown[] = []) {
  // A page opened again starts from its last answer (same request, same deps) and refreshes it, without a skeleton.
  const key = `poll:${fn.toString()}:${JSON.stringify(deps)}`;
  const [data, setData] = useState<T | null>(() => cached<T>(key) ?? null); const [err, setErr] = useState(''); const gen = useRef(0); const f = useRef(fn); f.current = fn; const k = useRef(key); k.current = key;
  const load = async () => { const my = ++gen.current; try { const r = await f.current(); if (my === gen.current) { setData(remember(k.current, r)); setErr(''); } } catch (e) { if (my === gen.current) setErr((e as Error).message); } };
  useEffect(() => { let on = true, t = 0; const tick = async () => { if (document.visibilityState === 'visible') await load(); if (on && ms) t = window.setTimeout(tick, ms); }; setData(cached<T>(k.current) ?? null); setErr(''); void load().then(() => { if (on && ms) t = window.setTimeout(tick, ms); });
    return () => { on = false; gen.current++; clearTimeout(t); }; }, deps);
  return { data, err, load };
}

/** Back button left of a detail page's title: a small square with an arrow, the parent page named for screen readers. */
export const Back = ({ to, label }: { to: string; label: string }) => <Link href={to} aria-label={label} title={label} className="grid size-8 shrink-0 place-items-center rounded-[10px] text-[var(--muted)] transition-colors hover:bg-[var(--hover)] hover:text-[var(--fg)]"><Icon icon={ArrowLeft01Icon} size={18} /></Link>;
/** Page header: title (with a back button on detail pages), badges beside it, actions on the right, an optional muted line below. */
export const Page = ({ title, desc, actions, back, meta, wide, children }: { title: string; desc?: string; actions?: React.ReactNode; back?: React.ReactNode; meta?: React.ReactNode; wide?: boolean; children: React.ReactNode }) => <div className="mx-auto max-w-[1240px]">
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pb-4">
    <div className="flex min-w-0 items-center gap-2">{back}<h1 className="text-[18px] font-[600] leading-7 tracking-[-0.015em] [overflow-wrap:anywhere]">{title}</h1>{meta && <div className="flex flex-wrap items-center gap-1.5 pl-1">{meta}</div>}</div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}</div>
  {desc && <p className="-mt-2 mb-4 max-w-[90ch] text-pretty text-[13px] text-[var(--muted)]">{desc}</p>}
  <div className="space-y-4">{children}</div></div>;
export const box = 'a-card min-w-0';
/** A white card. With `flush` the content runs edge to edge (lists, tables) under its header. */
export const Card = ({ title, desc, side, className, flush, children }: { title?: string; desc?: string; side?: React.ReactNode; className?: string; flush?: boolean; children?: React.ReactNode }) => (
  <section className={cn(box, flush ? 'overflow-hidden' : 'p-6', className)}>
    {(title || side) && <div className={cn('flex flex-wrap items-start justify-between gap-x-3 gap-y-1', flush && 'px-6 pb-4 pt-5')}><div className="min-w-0"><h2 className="text-[14px] font-[600] leading-5">{title}</h2>{desc && <p className="mt-0.5 max-w-[80ch] text-[13px] text-[var(--muted)]">{desc}</p>}</div>{side && <div className="flex shrink-0 items-center gap-2">{side}</div>}</div>}
    {children && <div className={cn(title && !flush && 'mt-4', flush && 'px-2 pb-2')}>{children}</div>}</section>);
/** A line in a list: what it is on the left, what you can do on the right. Wraps under itself on a phone. */
export const Line = ({ className, children }: { className?: string; children: React.ReactNode }) => <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[14px] px-4 py-3.5', className)}>{children}</div>;
export { Table, Tr, Td, TableSkeleton } from '@/components/DataTable';
export type Tone = 'ok' | 'warn' | 'bad' | 'off' | 'brand';
const TONE: Record<Tone, string> = { ok: '#4CB782', warn: '#F2C94C', bad: '#EB5757', off: 'var(--subtle)', brand: 'var(--accent)' };
/** A status badge: small rounded label in a soft colour. */
export const Tag = ({ tone = 'off', title, children }: { tone?: Tone; title?: string; children: React.ReactNode }) => <span title={title} className="inline-flex h-6 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--soft)] px-2.5 text-[12px] font-[500] text-[var(--fg)]"><span className="size-1.5 shrink-0 rounded-full" style={{ background: TONE[tone] }} />{children}</span>;
/** A role's name with its colour as a dot. */
export const RoleTag = ({ name, badge }: { name: string; color?: string; badge?: string }) => <span className="inline-flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-[var(--soft)] px-2.5 text-[12px] font-[500] text-[var(--fg)]">{badge && <Badge k={badge} size={13} />}{loc(name)}</span>;

/** Change against the period before: an arrow and a percentage, green when it went the good way. `lowerIsBetter` flips that. */
export function Delta({ now, before, lowerIsBetter }: { now: number; before: number; lowerIsBetter?: boolean }) {
  if (!now && !before) return null; const up = now > before, same = now === before, good = up !== !!lowerIsBetter;
  const text = same ? '0%' : !before ? tt('common.new') : percent(Math.round(Math.abs(now / before - 1) * 1000) / 10);
  return <span title={change(now, before)} className={cn('inline-flex shrink-0 items-center gap-0.5 text-[12px] font-[550] tabular-nums', same ? 'text-[var(--subtle)]' : good ? 'text-[var(--green)]' : 'text-[var(--red)]')}>{!same && <Icon icon={up ? ArrowUpRight01Icon : ArrowDownRight01Icon} size={14} />}{text}</span>;
}
export const Trend = ({ now, before }: { now: number; before: number }) => <Delta now={now} before={before} />;
/** Tiny line under a figure: its last days, no axes. */
export function Spark({ data, color = 'var(--chart)' }: { data: number[]; color?: string }) {
  const [ref, w] = useWidth<HTMLDivElement>(); const h = 28; if (data.length < 2) return <div className="h-7" />;
  const max = Math.max(1, ...data), pts = data.map((n, i) => [(i / (data.length - 1)) * w, h - 2 - (n / max) * (h - 4)] as [number, number]);
  return <div ref={ref} className="mt-2 h-7" aria-hidden>{w > 0 && <svg width={w} height={h} className="block overflow-visible"><path d={monotone(pts)} fill="none" stroke={color} strokeWidth={1.75} strokeLinecap="round" /></svg>}</div>;
}
/** One figure: label, value with its change, a caption and an optional sparkline. Inside a StatRow it is a cell; alone it is a card. */
export const Stat = ({ to, label, value, sub, tone, trend, chip, lowerIsBetter, spark, cell }: { to?: string; label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: 'bad' | 'warn'; icon?: any; hue?: string; trend?: [number, number]; chip?: React.ReactNode; lowerIsBetter?: boolean; spark?: number[]; cell?: boolean }) => {
  const body = <><span className="flex items-center justify-between gap-2"><span className="text-[12.5px] font-[500] text-[var(--muted)]">{label}</span>{!trend && chip}</span>
    <span className="mt-1.5 flex flex-wrap items-baseline gap-x-2"><span className={cn('metric text-[22px] font-[600] leading-7', tone === 'bad' && 'text-[var(--red)]', tone === 'warn' && 'text-[#F2C94C]')}>{value}</span>{trend && <Delta now={trend[0]} before={trend[1]} lowerIsBetter={lowerIsBetter} />}</span>
    {sub && <span className="mt-0.5 block text-[12px] text-[var(--subtle)]">{sub}</span>}{spark && <Spark data={spark} />}</>;
  const cls = cn('block min-w-0 bg-[var(--panel)] p-5', !cell && box, to && 'transition-colors hover:bg-[var(--soft)]');
  return to ? <Link href={to} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
};
/** Figures side by side, each on its own tile. */
export const StatRow = ({ children, cols = 4 }: { children: React.ReactNode; cols?: 2 | 3 | 4 | 5 }) => <div className={cn('grid grid-cols-1 gap-3 sm:grid-cols-2', { 2: '', 3: 'lg:grid-cols-3', 4: 'lg:grid-cols-4', 5: 'lg:grid-cols-5' }[cols])}>
  {React.Children.map(children, (c) => c)}</div>;
export const Empty = ({ children }: { children: React.ReactNode }) => <p className="px-4 py-12 text-center text-[13px] text-[var(--muted)]">{children}</p>;
export const Loading = ({ n = 5 }: { n?: number }) => <div aria-label={tt('common.loading')}>{Array.from({ length: n }, (_, i) => <Line key={i}><span className="size-7 animate-pulse rounded-full bg-[var(--hover)]" /><span className="flex-1 space-y-1.5"><span className="block h-2.5 w-1/3 animate-pulse rounded-full bg-[var(--hover)]" /><span className="block h-2 w-1/5 animate-pulse rounded-full bg-[var(--hover)]" /></span></Line>)}</div>;
export const Failed = ({ why, retry }: { why: string; retry: () => void }) => <div role="alert" className="flex flex-wrap items-center justify-between gap-3 bg-[var(--red-soft)] px-4 py-4"><p><span className="font-[600] text-[var(--red)]">{tt('common.couldnt_load')}</span> <span className="text-[var(--muted)]">{why}</span></p><Button size="sm" variant="outline" onClick={retry}>{tt('common.try_again')}</Button></div>;
export const SearchBox = ({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) => <div className="relative min-w-0 flex-1"><Icon icon={Search01Icon} size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--subtle)]" /><Input type="search" className="pl-10" value={value} placeholder={label} aria-label={label} onChange={(e) => onChange(e.target.value)} /></div>;
/** Tabs over a list (All, Active…): the chosen one on a grey pill. Counts sit after the label. */
/** Tabs as one segmented control, the same height as an input; the chosen one's fill glides between them. */
export function Pills<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string, number?][]; label: string }) {
  const id = useId();
  return <div role="tablist" aria-label={label} className="inline-flex h-10 max-w-full shrink-0 gap-0.5 overflow-x-auto rounded-[12px] bg-[var(--field)] p-1 [scrollbar-width:none]">{options.map(([v, l, n]) => { const on = value === v;
    return <button key={v} type="button" role="tab" aria-selected={on} onClick={() => onChange(v)} className={cn('relative inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 text-[12.5px] font-[500] transition-colors', on ? 'text-[var(--fg)]' : 'text-[var(--muted)] hover:text-[var(--fg)]')}>
      {on && <motion.span layoutId={`pills-${id}`} transition={{ type: 'spring', bounce: 0.15, duration: 0.4 }} className="absolute inset-0 rounded-[9px] bg-[color-mix(in_srgb,var(--fg)_10%,transparent)]" />}
      <span className="relative">{l}</span>{n !== undefined && <span className="relative text-[12px] tabular-nums text-[var(--subtle)]">{num(n)}</span>}</button>; })}</div>;
}
export const FilterChips = Pills;
/** The top of a list card: tabs on the first line, search and filters under them. */
export const ListBar = ({ tabs, children }: { tabs?: React.ReactNode; children?: React.ReactNode }) => <div className="space-y-2 pb-2 pt-2">{tabs}{children && <div className="flex flex-wrap items-center gap-2 max-sm:[&>[data-select]]:min-w-0 max-sm:[&>[data-select]]:flex-1 max-sm:[&>div:has(>input)]:basis-full">{children}</div>}</div>;
/** Page buttons under a list: previous, the page numbers (with gaps when there are many), next, and where you are. */
export const Pager = ({ page, last, go, total, per }: { page: number; last: number; go: (p: number) => void; total?: number; per?: number }) => { if (last < 1) return null;
  const nums = [...new Set([0, last, page - 1, page, page + 1].filter((n) => n >= 0 && n <= last))].sort((a, b) => a - b);
  return <div className="flex flex-wrap items-center justify-between gap-3 px-2 pb-1 pt-3">
    <p className="text-[12.5px] tabular-nums text-[var(--muted)]">{total != null && per ? tt('admin.kit.of', page * per + 1, Math.min(total, (page + 1) * per), total) : tt('admin.kit.page_of', page + 1, last + 1)}</p>
    <div className="flex items-center gap-1"><Button size="iconSm" variant="ghost" aria-label={tt('admin.kit.previous')} disabled={page === 0} onClick={() => go(page - 1)}><Icon icon={ArrowLeft01Icon} size={16} /></Button>
      {nums.map((n, k) => <React.Fragment key={n}>{k > 0 && n - nums[k - 1] > 1 && <span className="px-1 text-[var(--subtle)]">…</span>}
        <button type="button" onClick={() => go(n)} aria-current={n === page ? 'page' : undefined} className={cn('relative h-[34px] min-w-[34px] rounded-[10px] px-2 text-[12.5px] font-[500] tabular-nums transition-colors', n === page ? 'text-[var(--fg)]' : 'text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--fg)]')}>
          {n === page && <motion.span layoutId={`pager-${per ?? 0}-${last}`} className="absolute inset-0 rounded-[10px] bg-[var(--soft)]" transition={{ type: 'spring', bounce: 0.15, duration: 0.35 }} />}<span className="relative">{n + 1}</span></button></React.Fragment>)}
      <Button size="iconSm" variant="ghost" aria-label={tt('admin.kit.next')} disabled={page === last} onClick={() => go(page + 1)}><Icon icon={ArrowRight01Icon} size={16} /></Button></div></div>; };
export const Facts = ({ rows }: { rows: [string, React.ReactNode][] }) => <dl className="space-y-2.5">{rows.map(([k, v]) => <div key={k}><dt className="text-[12px] text-[var(--muted)]">{k}</dt><dd className="mt-0.5 min-w-0 text-[13px] [overflow-wrap:anywhere]">{v}</dd></div>)}</dl>;

/** How full something is. Colour only repeats what the number says. */
export const Meter = ({ label, text, part }: { label: string; text: string; part: number }) => { const p = Math.max(0, Math.min(1, part || 0)); return <div><div className="flex justify-between gap-3 text-[13px]"><span className="text-[var(--muted)]">{label}</span><span className="metric font-[550]">{text}</span></div>
  <div role="meter" aria-label={label} aria-valuenow={Math.round(p * 100)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={text} className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--sel)]"><div className={cn('h-full rounded-full', p > .9 ? 'bg-[var(--red)]' : p > .75 ? 'bg-[#F2C94C]' : 'bg-[var(--chart)]')} style={{ width: `${Math.max(p * 100, p ? 2 : 0)}%` }} /></div></div>; };

// ── Charts ────────────────────────────────────────────────────────────────────────────────────────────
export type Point = { d: string; n: number };
/** 0 and steps of 1, 2 or 5 × 10ⁿ, at least the largest value; the last tick is the top of the chart. */
export function niceTicks(max: number) {
  const raw = Math.max(1, max / 4), unit = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 5, 10].map((k) => k * unit).find((s) => s >= raw)!;
  return Array.from({ length: 1 + Math.ceil(Math.max(1, max) / step) }, (_, i) => i * step);
}
/** Monotone cubic path through points with increasing x: no peaks or dips that are not in the data. */
export function monotone(p: [number, number][]) {
  if (!p.length) return ''; const s = p.slice(1).map(([x, y], i) => (y - p[i][1]) / (x - p[i][0]));
  const m = p.map((_, i) => { const a = s[i - 1] ?? s[i] ?? 0, b = s[i] ?? a; return a * b <= 0 ? 0 : (2 * a * b) / (a + b); });
  return p.slice(1).reduce((d, [x, y], i) => { const [u, v] = p[i], h = (x - u) / 3; return `${d} C${u + h},${v + h * m[i]} ${x - h},${y - h * m[i + 1]} ${x},${y}`; }, `M${p[0][0]},${p[0][1]}`);
}
const compact = (n: number) => new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
const dayName = (d: string, long?: boolean) => new Date(`${d}T00:00:00Z`).toLocaleDateString(locale, { timeZone: 'UTC', day: 'numeric', month: long ? 'long' : 'short' });
const span = (data: Point[]) => data.length ? `${dayName(data[0].d, true)} – ${dayName(data[data.length - 1].d, true)}` : '';
/** Keeps a tooltip inside its chart: centred over x, above y when there is room, below otherwise. */
function useTip(box: React.RefObject<HTMLDivElement | null>, at: { x: number; y: number } | null) {
  const tip = useRef<HTMLDivElement>(null); const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => { const b = box.current, t = tip.current; if (!at || !b || !t) return setPos(null); const w = t.offsetWidth, h = t.offsetHeight, fit = (v: number, max: number) => Math.max(8, Math.min(v, max - 8));
    setPos({ left: fit(at.x - w / 2, b.clientWidth - w), top: fit(at.y >= h + 18 ? at.y - h - 10 : at.y + 10, b.clientHeight - h) }); }, [at?.x, at?.y]);
  return { tip, style: pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0 } };
}
const tipCls = 'pointer-events-none absolute z-10 max-w-[calc(100%-16px)] whitespace-nowrap rounded-xl border border-[var(--edge)] bg-[var(--pop)] px-3 py-2 text-[12px] shadow-[0_8px_24px_-6px_rgba(0,0,0,.2)]';
function useWidth<T extends HTMLElement>() { const ref = useRef<T>(null); const [w, setW] = useState(0);
  useEffect(() => { const el = ref.current; if (!el) return; const o = new ResizeObserver(([e]) => setW(e.contentRect.width)); o.observe(el); return () => o.disconnect(); }, []); return [ref, w] as const; }
/** Y labels on the left and dashed lines across: shared by both charts. */
const Grid = ({ ticks, h }: { ticks: number[]; h: number }) => <><div className="absolute inset-y-0 left-0 w-10" aria-hidden>{ticks.map((t, i) => <span key={i} className="absolute right-2 -translate-y-1/2 text-[11px] tabular-nums text-[var(--subtle)]" style={{ top: h - (t / ticks[ticks.length - 1]) * h }}>{compact(t)}</span>)}</div>
  <div className="pointer-events-none absolute inset-y-0 left-10 right-0" aria-hidden><svg className="block overflow-visible" height={h} width="100%">{ticks.map((t, i) => { const y = h - (t / ticks[ticks.length - 1]) * h; return <line key={i} x1="0" x2="100%" y1={y} y2={y} stroke="var(--line)" strokeDasharray={undefined} strokeOpacity={i ? .7 : 1} />; })}</svg></div></>;
const XLabels = ({ data, at }: { data: Point[]; at: number }) => { const every = data.length > 10 ? 2 : 1;
  return <div className="ml-10 mt-3 flex" aria-hidden>{data.map((x, i) => <span key={x.d} className="flex min-w-0 flex-1 justify-center">{(i === at || (i % every === (data.length - 1) % every && Math.abs(i - at) > 1)) && <span className={cn('whitespace-nowrap text-[11.5px]', i === at ? 'font-[600] text-[var(--fg)]' : 'text-[var(--subtle)]')}>{dayName(x.d)}</span>}</span>)}</div>; };

/** Daily totals as thin bars: grey, the chosen day green with a tooltip. The latest day is chosen until you point at another.
 *  Bars are buttons (arrow keys move), and the same numbers are in a table for screen readers. */
export function BarChart({ title, data, unit, headline, className, height = 240 }: { title: string; data: Point[]; unit: (n: number) => string; headline?: string; className?: string; height?: number }) {
  const last = data.length - 1; const [sel, setSel] = useState(last); const [hover, setHover] = useState(false); const id = useId(); const plot = useRef<HTMLDivElement>(null); const bars = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => setSel(last), [last, data[last]?.d]);
  const ticks = useMemo(() => niceTicks(Math.max(...data.map((x) => x.n), 0)), [data]); const top = ticks[ticks.length - 1]; const cur = data[sel] ?? data[last];
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => { const b = bars.current[sel]; if (!b || !cur) return setAt(null); setAt({ x: 40 + b.offsetLeft + b.offsetWidth / 2, y: height - (cur.n / top) * height }); }, [sel, top, cur?.n, height]);
  const { tip, style } = useTip(plot, hover ? at : null);
  const key = (e: React.KeyboardEvent) => { const n = e.key === 'ArrowRight' ? sel + 1 : e.key === 'ArrowLeft' ? sel - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? last : -1; if (n < 0 || n > last) return; e.preventDefault(); setSel(n); setHover(true); bars.current[n]?.focus(); };
  if (!cur) return null;
  return <section className={cn(box, 'p-4', className)} aria-labelledby={id}>
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 id={id} className="text-[13px] font-[600]">{title}</h2><p className="mt-0.5 text-[12px] text-[var(--muted)]">{span(data)}</p></div>
      <div className="text-right"><p className="text-[12px] text-[var(--muted)]">{sel === last ? headline ?? tt('admin.kit.today') : dayName(cur.d, true)}</p><p className="mt-0.5 flex items-baseline justify-end gap-2"><span className="metric text-[22px] font-[600]">{num(cur.n)}</span>{sel > 0 && <Delta now={cur.n} before={data[sel - 1].n} />}</p></div></div>
    <div ref={plot} className="relative mt-5" style={{ height }} onMouseLeave={() => { setHover(false); setSel(last); }}>
      <Grid ticks={ticks} h={height} />
      <div className="absolute inset-y-0 left-10 right-0 flex" role="group" aria-label={title} onKeyDown={key}>{data.map((x, i) => <button key={x.d} ref={(el) => { bars.current[i] = el; }} type="button" tabIndex={i === sel ? 0 : -1} aria-label={`${dayName(x.d, true)}: ${unit(x.n)}`} aria-pressed={i === sel}
        onMouseEnter={() => { setSel(i); setHover(true); }} onFocus={() => { setSel(i); setHover(true); }} onBlur={() => setHover(false)} onClick={() => { setSel(i); setHover(true); }}
        className="group flex h-full min-w-0 flex-1 items-end justify-center px-[3px] outline-none">
        <span className={cn('block w-full max-w-6 rounded-t-[3px] transition-colors duration-150 group-focus-visible:ring-2 group-focus-visible:ring-[var(--accent)]', i === sel ? 'bg-[var(--chart)]' : 'bg-[var(--bar)] group-hover:bg-[var(--chart-soft)]')} style={{ height: x.n ? `${Math.max(1.5, (x.n / top) * 100)}%` : 3 }} /></button>)}</div>
      <div ref={tip} className={tipCls} style={style} aria-hidden><p className="text-[var(--muted)]">{dayName(cur.d, true)}</p><p className="mt-0.5 font-medium"><span className="metric">{num(cur.n)}</span> {unit(cur.n).replace(/^[\d.,\s]+/, '')}</p></div>
    </div>
    <XLabels data={data} at={sel} />
    <table className="sr-only"><caption>{title}</caption><tbody>{data.map((x) => <tr key={x.d}><th scope="row">{dayName(x.d, true)}</th><td>{unit(x.n)}</td></tr>)}</tbody></table>
  </section>;
}
/** Kept name: older pages call the bar chart Days. */
export const Days = ({ title, unit, data, className }: { title: string; unit: (n: number) => string; data: Point[]; color?: string; side?: React.ReactNode; className?: string }) => <BarChart title={title} unit={unit} data={data} className={className} />;

export type Series = { label: string; data: Point[]; color: string; unit: (n: number) => string };
/** Two or more daily series as smooth lines, the first with a faint fill. Pointing (or arrow keys) shows a guide, dots and a tooltip;
 *  the header holds each series' value for the chosen day. */
export function LineChart({ title, series, className, height = 220 }: { title: string; series: Series[]; className?: string; height?: number }) {
  const data = series[0]?.data ?? [], last = data.length - 1; const [sel, setSel] = useState<number | null>(null); const id = useId(), grad = useId(); const plot = useRef<HTMLDivElement>(null); const [area, w] = useWidth<HTMLDivElement>();
  const ticks = useMemo(() => niceTicks(Math.max(0, ...series.flatMap((s) => s.data.map((x) => x.n)))), [series]); const top = ticks[ticks.length - 1];
  const X = (i: number) => (last ? (i / last) * w : w / 2), Y = (n: number) => height - (n / top) * height;
  const paths = useMemo(() => series.map((s) => monotone(s.data.map((x, i) => [X(i), Y(x.n)]))), [series, w, top, height]);
  const at = sel === null ? null : { x: X(sel) + 40, y: Math.min(...series.map((s) => Y(s.data[sel]?.n ?? 0))) };
  const { tip, style } = useTip(plot, at); const shown = sel ?? last;
  const move = (e: React.MouseEvent) => { const r = area.current!.getBoundingClientRect(); const i = Math.round(((e.clientX - r.left) / Math.max(1, r.width)) * last); setSel(Math.max(0, Math.min(last, i))); };
  const key = (e: React.KeyboardEvent) => { const c = sel ?? last; const n = e.key === 'ArrowRight' ? c + 1 : e.key === 'ArrowLeft' ? c - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? last : e.key === 'Escape' ? -2 : -1; if (n === -2) return setSel(null); if (n < 0 || n > last) return; e.preventDefault(); setSel(n); };
  if (!data.length) return null;
  return <section className={cn(box, 'p-4', className)} aria-labelledby={id}>
    <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 id={id} className="text-[13px] font-[600]">{title}</h2><p className="mt-0.5 text-[12px] text-[var(--muted)]">{sel === null ? span(data) : dayName(data[sel].d, true)}</p></div>
      <div className="flex flex-wrap gap-x-7 gap-y-3">{series.map((s) => { const v = s.data[shown]?.n ?? 0, p = s.data[shown - 1]?.n; return <div key={s.label}><p className="flex items-center gap-1.5 text-[12px] text-[var(--muted)]"><span className="h-0.5 w-3 rounded-full" style={{ background: s.color }} />{s.label}</p>
        <p className="mt-0.5 flex items-baseline gap-2"><span className="metric text-[22px] font-[600]">{num(v)}</span>{p !== undefined && <Delta now={v} before={p} />}</p></div>; })}</div></div>
    <div ref={plot} className="relative mt-5" style={{ height }}>
      <Grid ticks={ticks} h={height} />
      <div ref={area} tabIndex={0} role="img" aria-label={tt('admin.kit.chart_use_the_arrow_keys', title)} onKeyDown={key} onMouseMove={move} onMouseLeave={() => setSel(null)} onBlur={() => setSel(null)}
        className="absolute inset-y-0 left-10 right-0 cursor-crosshair rounded-md outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]">
        {w > 0 && <svg width={w} height={height} className="overflow-visible" aria-hidden>
          <defs><linearGradient id={grad} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={series[0].color} stopOpacity=".16" /><stop offset="1" stopColor={series[0].color} stopOpacity="0" /></linearGradient></defs>
          <path d={`${paths[0]} L${X(last)},${height} L${X(0)},${height} Z`} fill={`url(#${grad})`} />
          {series.map((s, k) => <path key={s.label} d={paths[k]} fill="none" stroke={s.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={k ? '4 4' : undefined} />).reverse()}
          {sel !== null && <><line x1={X(sel)} x2={X(sel)} y1={0} y2={height} stroke="var(--muted)" strokeOpacity=".5" strokeDasharray="3 4" />
            {series.map((s) => <circle key={s.label} cx={X(sel)} cy={Y(s.data[sel]?.n ?? 0)} r={4.5} fill={s.color} stroke="var(--bg)" strokeWidth={2} />)}</>}
        </svg>}
      </div>
      <div ref={tip} className={tipCls} style={style} aria-hidden>{sel !== null && <><p className="text-[var(--muted)]">{dayName(data[sel].d, true)}</p>{series.map((s) => <p key={s.label} className="mt-0.5 flex items-center gap-1.5"><span className="size-1.5 rounded-full" style={{ background: s.color }} /><span className="font-medium">{s.unit(s.data[sel]?.n ?? 0)}</span></p>)}</>}</div>
    </div>
    <XLabels data={data} at={shown} />
    <table className="sr-only"><caption>{title}</caption><thead><tr><th scope="col">{tt('admin.kit.day')}</th>{series.map((s) => <th key={s.label} scope="col">{s.label}</th>)}</tr></thead><tbody>{data.map((x, i) => <tr key={x.d}><th scope="row">{dayName(x.d, true)}</th>{series.map((s) => <td key={s.label}>{s.data[i]?.n ?? 0}</td>)}</tr>)}</tbody></table>
  </section>;
}
/** This week against the week before, in words. */
export const change = (a: number, b: number) => (a === b ? tt('admin.kit.same_as_before') : b === 0 ? tt('admin.kit.none_in_the_period_before') : a > b ? tt('admin.kit.more_than_before', percent(Math.round((a / b - 1) * 100))) : tt('admin.kit.less_than_before', percent(Math.round((1 - a / b) * 100))));

/** Unsaved changes: a floating bar at the bottom centre, the change on the left, discard and save on the right. */
/** The unsaved-changes bar. Drawn into the body: page transitions put a transform on the page, which would pin a fixed bar to the page instead of the screen. */
export const SaveTop = (p: { open: boolean; text: string; title?: string; onDrop: () => void; onSave: () => void; busy?: boolean; bad?: boolean }) => { const [m, setM] = useState(false); useEffect(() => setM(true), []); return m ? createPortal(<SaveBarIn {...p} />, document.body) : null; };
const SaveBarIn = ({ open, text, title, onDrop, onSave, busy, bad }: { open: boolean; text: string; title?: string; onDrop: () => void; onSave: () => void; busy?: boolean; bad?: boolean }) => <AnimatePresence>{open && <motion.div role="region" aria-label={tt('admin.kit.unsaved_changes')}
  initial={{ y: 16, opacity: 0, x: '-50%' }} animate={{ y: 0, opacity: 1, x: '-50%' }} exit={{ y: 16, opacity: 0, x: '-50%' }} transition={{ duration: 0.16 }} className="admin fixed bottom-5 left-1/2 z-50 flex w-[min(560px,calc(100%-24px))] items-center gap-3 rounded-[18px] border border-[var(--edge)] bg-[var(--pop)] py-2 pl-4 pr-2 shadow-[0_16px_40px_-12px_rgba(0,0,0,.25)] mb-[env(safe-area-inset-bottom)]">
  <span className="size-2 shrink-0 rounded-full bg-[#F2C94C]" aria-hidden />
  <p className="min-w-0 flex-1 truncate text-[13px] font-[500] text-[var(--fg)]" title={title}>{text}</p>
  <Button size="sm" variant="ghost" onClick={onDrop} disabled={busy}>{tt('common.cancel')}</Button>
  <Button size="sm" variant="primary" onClick={onSave} disabled={busy || bad}>{tt('common.save')}</Button>
</motion.div>}</AnimatePresence>;

/** Replaces the page's query (list filters kept in the URL) without adding a history entry. */
export function useSetQuery() {
  const router = useRouter(); const pathname = usePathname();
  return (q: Record<string, string>) => { const s = new URLSearchParams(q).toString(); router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false }); };
}

/** Every admin list: one card with its search and filters on top, then the table, or its loading shape, an empty line or
 *  the error, and whatever goes below (a pager, "older"). Rows come as data; `row` draws one <Tr>. */
export function DataList<T>({ tabs, bar, head, label, rows, err, retry, empty, row, skeleton = 6, footer, per = 10 }: {
  tabs?: React.ReactNode; bar?: React.ReactNode; head: [string, string?][]; label: string; rows: T[] | null | undefined; err?: string | null; retry?: () => void;
  empty: React.ReactNode; row: (x: T, i: number) => React.ReactNode; skeleton?: number; footer?: React.ReactNode; per?: number }) {
  // Ten rows a page unless per is 0 (a list the server already pages). A new filter or search starts again on page one.
  const [page, setPage] = useState(0), n = rows?.length ?? 0, last = per ? Math.max(0, Math.ceil(n / per) - 1) : 0, p = Math.min(page, last);
  useEffect(() => setPage(0), [n]);
  const shown = rows && per ? rows.slice(p * per, (p + 1) * per) : rows;
  return <Card flush>
    {(tabs || bar) && <ListBar tabs={tabs}>{bar}</ListBar>}
    {err && !rows ? <Failed why={err} retry={retry ?? (() => location.reload())} /> : !rows ? <DT.TableSkeleton head={head} label={label} n={skeleton} />
      : !rows.length ? <Empty>{empty}</Empty> : <DT.Table key={p} head={head} label={label}>{shown!.map(row)}</DT.Table>}
    {per > 0 && <Pager page={p} last={last} go={setPage} total={n} per={per} />}
    {footer}
  </Card>;
}
