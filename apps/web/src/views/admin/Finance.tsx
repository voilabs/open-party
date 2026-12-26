import { useState } from 'react';
import { toast } from 'sonner';
import { Add01Icon, Delete02Icon, PencilEdit02Icon } from '@hugeicons/core-free-icons';
import { say, tt, locale } from '@/i18n';
import { Button, Dialog, Field, Icon, Input, Select } from '@/components/ui';
import { api, cn } from '@/lib/utils';
import { StatRow, Card, Empty, Failed, Loading, Page, Stat, Table, Tag, Td, Tr, day, usePoll } from './kit';
import { money } from './Billing';
import { can, useMe } from '.';

export type Month = { m: string; revenue: number | null; fee: number | null; costs: number; byCat: Record<string, number>; net: number | null };
export type Expense = { id: string; name: string; category: string; amount: number; every: 'month' | 'year' | 'once'; startsOn: string; endsOn: string | null; note: string | null };
export type Fin = { currency: string; revenue: boolean; why: string | null; months: Month[]; expenses: Expense[]; categories: string[] };

export const CAT: Record<string, string> = { server: tt('common.server'), domain: tt('admin.finance.domain'), mail: tt('common.email'), software: tt('admin.finance.software'), marketing: tt('admin.finance.marketing'), staff: tt('admin.finance.staff'), other: tt('admin.finance.other') };
const EVERY: Record<string, string> = { month: tt('common.monthly'), year: tt('common.yearly'), once: tt('admin.finance.one_off') };
export const monthName = (m: string, long = false) => new Date(`${m}-01T00:00:00`).toLocaleDateString(locale, { month: long ? 'long' : 'short', year: long ? 'numeric' : undefined });
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '–');

/** Revenue against costs per month, two bars side by side, with the net under each month. */
export function FlowChart({ months, cur }: { months: Month[]; cur: string }) {
  const max = Math.max(1, ...months.flatMap((m) => [m.revenue ?? 0, m.costs])); const [at, setAt] = useState(months.length - 1); const x = months[at];
  return <div>
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex items-center gap-4 text-[12.5px] text-[var(--muted)]"><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[var(--chart)]" />{tt('common.revenue')}</span><span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[var(--subtle)]" />{tt('admin.finance.cost')}</span></div>
      {x && <p className="text-right text-[12.5px] text-[var(--muted)]">{monthName(x.m, true)}<span className="metric ml-2 text-[14px] text-[var(--fg)]">{x.net === null ? money(-x.costs, cur) : money(x.net, cur)}</span> {tt('admin.finance.net_2')}</p>}
    </div>
    <div onMouseLeave={() => setAt(months.length - 1)} className="mt-4 flex h-[200px] items-end gap-2 sm:gap-4" role="group" aria-label={tt('admin.finance.monthly_income_and_costs')}>
      {months.map((m, i) => <button key={m.m} type="button" onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onClick={() => setAt(i)}
        aria-label={tt('admin.finance.income_costs', monthName(m.m, true), m.revenue === null ? '–' : money(m.revenue, cur), money(m.costs, cur))}
        className={cn('flex h-full min-w-0 flex-1 items-end justify-center gap-1 rounded-xl px-1 pb-0 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand', i === at && 'bg-[var(--pop)]')}>
        <span className="w-full max-w-7 rounded-t-md bg-[var(--chart)] transition-[height]" style={{ height: `${((m.revenue ?? 0) / max) * 100}%`, minHeight: m.revenue ? 3 : 0 }} />
        <span className="w-full max-w-7 rounded-t-md bg-[var(--subtle)] transition-[height]" style={{ height: `${(m.costs / max) * 100}%`, minHeight: m.costs ? 3 : 0 }} />
      </button>)}
    </div>
    <div className="mt-2 flex gap-2 sm:gap-4" aria-hidden>{months.map((m, i) => <span key={m.m} className={cn('flex-1 text-center text-[12px] text-[var(--muted)]', i === at && 'text-[var(--fg)]')}>{monthName(m.m)}</span>)}</div>
  </div>;
}

/** Month by month: income, Polar's cut, the costs, what is left and the margin, with a total row. */
export function MonthTable({ d, compact }: { d: Fin; compact?: boolean }) {
  const rows = [...d.months].reverse(), c = d.currency, sum = (f: (m: Month) => number | null) => d.months.reduce((a, m) => a + (f(m) ?? 0), 0);
  const tot = { revenue: sum((m) => m.revenue), fee: sum((m) => m.fee), costs: sum((m) => m.costs), net: sum((m) => m.net ?? -m.costs) };
  const net = (n: number | null, costs: number) => { const v = n ?? -costs; return <span className={cn('metric', v < 0 ? 'text-[var(--red)]' : v > 0 && 'text-[var(--green)]')}>{money(v, c)}</span>; };
  return <Table label={tt('admin.finance.monthly_income_and_costs')} head={[[tt('common.month')], [tt('common.revenue'), 'text-right'], ...(compact ? [] : [[tt('admin.finance.polar_fee'), 'text-right'] as [string, string]]), [tt('admin.finance.cost'), 'text-right'], [tt('admin.finance.net'), 'text-right'], ...(compact ? [] : [[tt('admin.finance.margin'), 'text-right'] as [string, string]])]}>
    {rows.map((m) => <Tr key={m.m}>
      <Td className="font-medium capitalize">{monthName(m.m, true)}</Td>
      <Td className="metric text-right">{m.revenue === null ? '–' : money(m.revenue, c)}</Td>
      {!compact && <Td className="metric text-right text-[var(--muted)]">{m.fee === null ? '–' : money(m.fee, c)}</Td>}
      <Td className="metric text-right">{money(m.costs, c)}</Td>
      <Td className="text-right">{net(m.net, m.costs)}</Td>
      {!compact && <Td className="metric text-right text-[var(--muted)]">{m.revenue ? pct(m.net ?? 0, m.revenue) : '–'}</Td>}
    </Tr>)}
    <tr className="border-t border-[var(--line)] bg-[var(--soft)]/50 font-medium"><Td>{tt('admin.finance.total')}</Td><Td className="metric text-right">{d.revenue ? money(tot.revenue, c) : '–'}</Td>{!compact && <Td className="metric text-right">{d.revenue ? money(tot.fee, c) : '–'}</Td>}<Td className="metric text-right">{money(tot.costs, c)}</Td><Td className="text-right">{net(tot.net, 0)}</Td>{!compact && <Td className="metric text-right">{d.revenue && tot.revenue ? pct(tot.net, tot.revenue) : '–'}</Td>}</tr>
  </Table>;
}

const blank = (): Omit<Expense, 'id'> & { price: string } => ({ name: '', category: 'server', amount: 0, price: '', every: 'month', startsOn: new Date().toISOString().slice(0, 10), endsOn: null, note: null });

export function Finance() {
  const me = useMe(); const manage = can(me, 'billing.manage');
  const { data: d, err, load } = usePoll<Fin>(() => api('/admin/finance'), 0); const [edit, setEdit] = useState<(ReturnType<typeof blank> & { id?: string }) | null>(null); const [busy, setBusy] = useState(false);
  const save = async (e: React.FormEvent) => { e.preventDefault(); if (!edit) return; const amount = Math.round(parseFloat(edit.price.replace(',', '.')) * 100);
    if (!edit.name.trim() || !(amount > 0)) return toast.error(tt('admin.finance.name_and_amount_are_required'));
    setBusy(true); const json = { name: edit.name.trim(), category: edit.category, amount, every: edit.every, startsOn: edit.startsOn, endsOn: edit.endsOn || null, note: edit.note?.trim() || null };
    try { await api(edit.id ? `/admin/finance/expenses/${edit.id}` : '/admin/finance/expenses', { method: edit.id ? 'PATCH' : 'POST', json }); toast.success(edit.id ? tt('admin.finance.cost_updated') : tt('admin.finance.cost_added')); setEdit(null); load(); }
    catch (x) { toast.error(say((x as Error).message)); } finally { setBusy(false); } };
  const del = async (x: Expense) => { if (!confirm(tt('admin.finance.delete', x.name))) return; try { await api(`/admin/finance/expenses/${x.id}`, { method: 'DELETE' }); toast.success(tt('admin.finance.cost_deleted')); load(); } catch (e) { toast.error(say((e as Error).message)); } };
  if (err) return <Page title={tt('common.income_and_costs')}><Card flush><Failed why={err} retry={load} /></Card></Page>;
  if (!d) return <Page title={tt('common.income_and_costs')}><Card flush><Loading /></Card></Page>;
  const c = d.currency, now = d.months[d.months.length - 1], prev = d.months[d.months.length - 2];
  const fixed = d.expenses.filter((x) => x.every !== 'once' && (!x.endsOn || x.endsOn >= new Date().toISOString().slice(0, 10))).reduce((a, x) => a + (x.every === 'year' ? Math.round(x.amount / 12) : x.amount), 0);
  return <Page title={tt('common.income_and_costs')} desc={tt('admin.finance.income_from_polar_and_costs')}
    actions={manage && <Button onClick={() => setEdit(blank())}><Icon icon={Add01Icon} size={17} />{tt('admin.finance.add_cost')}</Button>}>
    {!d.revenue && <Card className="mb-4"><p className="text-[13px]"><span className="font-medium">{tt('admin.finance.income_cant_be_shown')}</span> <span className="text-[var(--muted)]">{d.why ? say(d.why) : ''} {tt('admin.finance.costs_are_still_counted')}</span></p></Card>}
    <StatRow cols={4}>
      <Stat label={tt('common.revenue_this_month')} value={now.revenue === null ? '–' : money(now.revenue, c)} trend={now.revenue !== null && prev && prev.revenue !== null ? [now.revenue, prev.revenue] : undefined} sub={tt('common.polar_gross')} />
      <Stat label={tt('common.costs_this_month')} value={money(now.costs, c)} trend={prev ? [now.costs, prev.costs] : undefined} lowerIsBetter sub={now.fee ? tt('admin.finance.includes_polar_fee', money(now.fee, c)) : tt('admin.finance.costs_entered_by_hand')} />
      <Stat label={tt('common.net_this_month')} value={money(now.net ?? -now.costs, c)} tone={(now.net ?? -now.costs) < 0 ? 'bad' : undefined} sub={now.revenue ? tt('common.margin', pct(now.net ?? 0, now.revenue)) : tt('common.no_income')} />
      <Stat label={tt('admin.finance.fixed_monthly_costs')} value={money(fixed, c)} sub={tt('admin.finance.items', d.expenses.length)} />
    </StatRow>
    <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-5">
      <Card title={tt('common.last_6_months')} className="xl:col-span-3"><FlowChart months={d.months} cur={c} /></Card>
      <Card title={tt('admin.finance.this_months_costs')} desc={tt('admin.finance.by_type')} className="xl:col-span-2">
        {Object.keys(now.byCat).length || now.fee ? <ul className="space-y-3">{[...Object.entries(now.byCat), ...(now.fee ? [['polar', now.fee] as [string, number]] : [])].sort((a, b) => b[1] - a[1]).map(([k, v]) => <li key={k}>
          <div className="flex justify-between text-[13px]"><span>{k === 'polar' ? tt('admin.finance.polar_fee') : CAT[k] ?? k}</span><span className="metric">{money(v, c)}</span></div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--soft)]"><div className="h-full rounded-full bg-[var(--subtle)]" style={{ width: pct(v, now.costs) }} /></div></li>)}</ul>
          : <p className="text-[13px] text-[var(--muted)]">{tt('admin.finance.no_costs_this_month')}</p>}
      </Card>
    </div>
    <Card flush title={tt('common.monthly_table')} className="mt-4"><MonthTable d={d} /></Card>
    <Card flush title={tt('admin.finance.cost_items')} desc={tt('admin.finance.recurring_or_one_off_costs')} className="mt-4">
      {d.expenses.length ? <Table label={tt('admin.finance.cost_items')} head={[[tt('admin.finance.cost')], [tt('admin.finance.type')], [tt('common.amount'), 'text-right'], [tt('admin.finance.repeats')], [tt('admin.finance.period')], ...(manage ? [['', 'w-24'] as [string, string]] : [])]}>
        {d.expenses.map((x) => <Tr key={x.id}>
          <Td><p className="font-medium">{x.name}</p>{x.note && <p className="text-[12.5px] text-[var(--muted)]">{x.note}</p>}</Td>
          <Td><Tag>{CAT[x.category] ?? x.category}</Tag></Td>
          <Td className="metric text-right">{money(x.amount, c)}</Td>
          <Td>{EVERY[x.every]}</Td>
          <Td className="text-[13px] text-[var(--muted)]">{x.every === 'once' ? day(x.startsOn) : `${day(x.startsOn)} – ${x.endsOn ? day(x.endsOn) : tt('admin.finance.no_end')}`}</Td>
          {manage && <Td><div className="flex justify-end gap-1"><Button variant="ghost" size="iconSm" aria-label={tt('common.edit')} onClick={() => setEdit({ ...x, price: String(x.amount / 100) })}><Icon icon={PencilEdit02Icon} size={16} /></Button>
            <Button variant="ghost" size="iconSm" aria-label={tt('common.delete')} onClick={() => del(x)}><Icon icon={Delete02Icon} size={16} /></Button></div></Td>}
        </Tr>)}</Table> : <Empty>{manage ? tt('admin.finance.no_costs_yet_add_costs') : tt('admin.finance.no_costs_yet')}</Empty>}
    </Card>
    <Dialog open={!!edit} onOpenChange={(v) => !v && setEdit(null)} title={edit?.id ? tt('admin.finance.edit_cost') : tt('admin.finance.add_cost')} description={tt('admin.finance.amount_in', c.toUpperCase())}>
      {edit && <form onSubmit={save} className="space-y-4">
        <Field label={tt('common.name')}><Input value={edit.name} maxLength={60} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder={tt('admin.finance.e_g_hetzner_server')} autoFocus /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={tt('common.amount')}><Input inputMode="decimal" value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value.replace(/[^\d.,]/g, '') })} placeholder="0.00" /></Field>
          <Field label={tt('admin.finance.repeats')}><Select value={edit.every} onChange={(v) => setEdit({ ...edit, every: v as Expense['every'] })} options={Object.entries(EVERY)} aria-label={tt('admin.finance.repeats')} /></Field>
        </div>
        <Field label={tt('admin.finance.type')}><Select value={edit.category} onChange={(v) => setEdit({ ...edit, category: v })} options={d.categories.map((k) => [k, CAT[k] ?? k])} aria-label={tt('admin.finance.type')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={edit.every === 'once' ? tt('common.date') : tt('admin.finance.start')}><Input type="date" value={edit.startsOn} onChange={(e) => setEdit({ ...edit, startsOn: e.target.value })} /></Field>
          {edit.every !== 'once' && <Field label={tt('admin.finance.end_optional')}><Input type="date" value={edit.endsOn ?? ''} onChange={(e) => setEdit({ ...edit, endsOn: e.target.value || null })} /></Field>}
        </div>
        <Field label={tt('admin.finance.note_optional')}><Input value={edit.note ?? ''} maxLength={200} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></Field>
        <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="ghost" onClick={() => setEdit(null)}>{tt('common.cancel')}</Button><Button disabled={busy}>{busy ? tt('common.saving') : tt('common.save')}</Button></div>
      </form>}
    </Dialog>
  </Page>;
}
