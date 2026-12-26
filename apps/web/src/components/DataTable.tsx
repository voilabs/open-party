"use client";
// One table for the whole app (admin lists, billing history): a rounded header strip, no lines between rows, rows that
// fade up one after another when they first appear, and a soft highlight that glides to the row under the pointer.
import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '@/lib/utils';

/** `head`: [label, class] per column; hide a column on small screens with max-md:hidden on both header and cells. */
export function Table({ head, label, children, className }: { head: [string, string?][]; label: string; children: React.ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null), on = useRef<Element | null>(null);
  const [hl, setHl] = useState<{ top: number; height: number } | null>(null);
  const move = (e: React.MouseEvent) => {
    const tr = (e.target as HTMLElement).closest('tbody > tr'); if (tr === on.current) return; on.current = tr;
    if (!tr || !box.current) return setHl(null);
    const b = box.current.getBoundingClientRect(), r = tr.getBoundingClientRect(); setHl({ top: r.top - b.top, height: r.height });
  };
  return <div ref={box} className={cn('op-table relative overflow-x-auto overflow-y-hidden', className)} onMouseMove={move} onMouseLeave={() => { on.current = null; setHl(null); }}>
    <AnimatePresence>{hl && <motion.div aria-hidden className="pointer-events-none absolute inset-x-0 rounded-[14px] bg-[color-mix(in_srgb,var(--fg)_6%,transparent)]"
      initial={{ opacity: 0, top: hl.top, height: hl.height }} animate={{ opacity: 1, top: hl.top, height: hl.height }} exit={{ opacity: 0, transition: { duration: 0.15 } }}
      transition={{ type: 'spring', bounce: 0, duration: 0.32 }} />}</AnimatePresence>
    <table className="relative w-full border-separate border-spacing-0 text-left text-[13px]" aria-label={label}>
      <thead><tr>{head.map(([h, c], i) => <th key={i} scope="col" className={cn('h-10 whitespace-nowrap bg-[color-mix(in_srgb,var(--fg)_6%,transparent)] px-4 py-0 text-[12px] font-[600] text-[var(--muted)] first:rounded-l-[12px] last:rounded-r-[12px]', c)}>{h}</th>)}</tr></thead>
      <tbody className="before:block before:h-1.5 before:content-['']">{children}</tbody></table></div>;
}
/** A row that opens `go` when clicked anywhere; the first cell still holds a real link for keyboards and screen readers. */
export const Tr = ({ go, className, children }: { go?: () => void; className?: string; children: React.ReactNode }) =>
  <tr onClick={go ? (e) => { if (!(e.target as HTMLElement).closest('a,button,input,label')) go(); } : undefined} className={cn('op-row', go && 'cursor-pointer', className)}>{children}</tr>;
export const Td = ({ className, children }: { className?: string; children?: React.ReactNode }) => <td className={cn('px-4 py-3 align-middle first:rounded-l-[14px] last:rounded-r-[14px]', className)}>{children}</td>;
/** The table's shape while its rows load: the real header, and shimmering bars where the cells will be. */
export const TableSkeleton = ({ head, label, n = 6 }: { head: [string, string?][]; label: string; n?: number }) => <Table head={head} label={label}>
  {Array.from({ length: n }, (_, i) => <Tr key={i}>{head.map(([, c], j) => <Td key={j} className={c}><span className={cn('block h-3 animate-pulse rounded-full bg-[color-mix(in_srgb,var(--fg)_8%,transparent)]', j === 0 ? 'w-40' : 'w-20', c?.includes('text-right') && 'ml-auto')} style={{ animationDelay: `${i * 60}ms` }} /></Td>)}</Tr>)}</Table>;
