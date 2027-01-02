// Choosing where a room's browser runs: each region is timed from this browser and the closest one is picked unless the user picks another.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { tt } from '@/i18n';
import { Icon, PremiumBadge } from '@/components/ui';
import { DM } from '@/components/ui/radix';
import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { api, cn } from '@/lib/utils';
import { RT } from '@/lib/runtime';
import { UPGRADE } from '@/lib/billing';

type Region = { id: string; label: string; pingUrl: string; up: boolean };

/** Best of three timed requests after one that warms the connection; null when the address does not answer. */
async function probe(url: string) {
  const same = url.startsWith(RT.apiUrl + '/'), times: number[] = [];
  for (let i = 0; i < 4; i++) {
    const t = performance.now();
    try { await fetch(`${url}${url.includes('?') ? '&' : '?'}_=${Math.random().toString(36).slice(2)}`, { mode: same ? 'cors' : 'no-cors', cache: 'no-store', signal: AbortSignal.timeout(3000) }); }
    catch { return null; }
    times.push(performance.now() - t);
  }
  return Math.round(Math.min(...times.slice(1)));
}
const tone = (ms: number) => (ms < 80 ? '#4ade80' : ms < 160 ? '#fbbf24' : '#f87171');

/** A small "Region: X ▾" menu with live pings. `value` '' until measured; then the closest region with room, unless the user chose. */
export function RegionPick({ value, onChange, onUpgrade }: { value: string; onChange: (v: string) => void; onUpgrade?: () => void }) {
  const [d, setD] = useState<{ allowed: boolean; sale?: boolean; regions: Region[] } | null>(null); const [ms, setMs] = useState<Record<string, number | null>>({}); const touched = useRef(false);
  const measure = (rs: Region[]) => { setMs({}); rs.forEach(async (r) => { const v = await probe(r.pingUrl || RT.apiUrl + '/api/ping'); setMs((m) => ({ ...m, [r.id]: v })); }); };
  useEffect(() => { api<{ allowed: boolean; sale?: boolean; regions: Region[] }>('/regions').then((r) => { setD(r); if (r.allowed) measure(r.regions); }).catch(() => {}); }, []);
  // once every region answered (or failed), take the fastest one that has room
  useEffect(() => {
    if (!d?.allowed || touched.current || d.regions.some((r) => !(r.id in ms))) return;
    const best = d.regions.filter((r) => r.up && ms[r.id] != null).sort((a, b) => ms[a.id]! - ms[b.id]!)[0];
    if (best && best.id !== value) onChange(best.id);
  }, [ms, d]);
  if (!d || !d.regions.length || (!d.allowed && !d.sale)) return null;  // not yours and not for sale: nothing to say
  const cls = 'inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] text-[var(--muted)] transition-colors hover:bg-[var(--fg)]/[.06] hover:text-[var(--fg)]';
  if (!d.allowed) return <Link href={UPGRADE} onClick={onUpgrade} className={cls} title={tt('common.chosen_automatically_with_premium_you')}>{tt('common.region')}: <span className="text-[var(--fg)]">{tt('common.automatic')}</span><PremiumBadge /></Link>;
  // two regions can share a name: then the id tells them apart
  const dup = (r: Region) => d.regions.filter((x) => x.label === r.label).length > 1;
  const name = (r: Region) => dup(r) ? `${r.label} · ${r.id}` : r.label;
  const pingOf = (r: Region) => { const v = ms[r.id]; return !r.up ? <span className="text-[12.5px] text-[var(--muted)]">{tt('common.full')}</span>
    : !(r.id in ms) ? <span className="text-[12.5px] text-[var(--muted)]">{tt('common.measuring')}</span>
    : v == null ? <span className="text-[12.5px] text-[var(--muted)]">{tt('common.unreachable')}</span>
    : <span className="text-[12.5px] font-medium tabular-nums" style={{ color: tone(v) }}>{tt('common.ms', v)}</span>; };
  const cur = d.regions.find((r) => r.id === value);
  return <DM.Root><DM.Trigger asChild><button type="button" className={cn(cls, 'data-[state=open]:bg-[var(--fg)]/[.08]')}>{tt('common.region')}:
      <span className="font-medium text-brand">{cur ? name(cur) : tt('common.measuring')}</span>{cur && ms[cur.id] != null && <span className="tabular-nums" style={{ color: tone(ms[cur.id]!) }}>{tt('common.ms', ms[cur.id])}</span>}<Icon icon={ArrowDown01Icon} size={14} /></button></DM.Trigger>
    <DM.Portal><DM.Content align="end" sideOffset={6} className="z-[120] w-64 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-1.5 text-[var(--fg)]">
      <DM.Label className="px-3 pb-1 pt-1.5 text-[12px] font-medium text-[var(--muted)]">{tt('common.server_region')}</DM.Label>
      {d.regions.map((r) => <DM.Item key={r.id} disabled={!r.up} onSelect={() => { touched.current = true; onChange(r.id); }}
        className="flex h-10 cursor-pointer select-none items-center gap-2.5 rounded-[10px] px-3 text-[14px] outline-none data-[disabled]:opacity-50 data-[highlighted]:bg-[var(--fg)]/[.08]">
        <span className={cn('size-2 shrink-0 rounded-full', value === r.id ? 'bg-brand' : 'bg-[var(--line)]')} /><span className="min-w-0 flex-1 truncate">{name(r)}</span>{pingOf(r)}</DM.Item>)}
      <DM.Separator className="mx-2 my-1 h-px bg-[var(--line)]" />
      <DM.Item onSelect={(e) => { e.preventDefault(); measure(d.regions); }} className="flex h-9 cursor-pointer select-none items-center rounded-[10px] px-3 text-[13px] text-[var(--muted)] outline-none data-[highlighted]:bg-[var(--fg)]/[.08] data-[highlighted]:text-[var(--fg)]">{tt('common.measure_again')}</DM.Item>
    </DM.Content></DM.Portal></DM.Root>;
}
