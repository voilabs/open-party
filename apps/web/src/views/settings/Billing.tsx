"use client";
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { Add01Icon, CreditCardIcon, Delete02Icon, Download04Icon, Invoice01Icon, MoreHorizontalIcon, StarIcon } from '@hugeicons/core-free-icons';
import { locale, tt } from '@/i18n';
import { Button, Icon, Input, Select } from '@/components/ui';
import { DM } from '@/components/ui/radix';
import { confirmAsk } from '@/components/ask';
import { EASE } from '@/components/Motion';
import { Table, Tr, Td } from '@/components/DataTable';
import { useBilling } from '@/lib/billing';
import { api, cn } from '@/lib/utils';
import { Badge, Empty, Group, PageHead, Skel, money, shortDate, useApi } from './kit';

export type Method = { id: string; type: string; brand: string | null; last4: string | null; expMonth: number | null; expYear: number | null; wallet: string | null; isDefault: boolean };
export type Order = { id: string; at: string; status: string; total: number; tax: number; refunded: number; currency: string; reason: string | null; product: string | null; number: string | null; invoice: boolean };
type Addr = { line1?: string | null; line2?: string | null; postal_code?: string | null; city?: string | null; state?: string | null; country: string };
export type Details = { email: string | null; name: string | null; address: Addr | null; taxId: string | null };

/** Payments and invoices now live on the one billing page. */
export default function BillingPage() {
  const router = useRouter(); const q = useSearchParams();
  useEffect(() => { router.replace(`/settings/subscription${q.has('card') ? '?card=1' : ''}`); }, []);
  return <Group><Skel rows={3} /></Group>;
}

const BRAND: Record<string, [string, string]> = { visa: ['Visa', 'from-[#1a1f71] to-[#2b3aa0]'], mastercard: ['Mastercard', 'from-[#1b1b1b] to-[#3a3a3a]'], amex: ['American Express', 'from-[#1f6fb2] to-[#2e8fd6]'], discover: ['Discover', 'from-[#e55c20] to-[#f08a3c]'], troy: ['Troy', 'from-[#0b6e6e] to-[#159b9b]'] };
export function CardFace({ m }: { m: Pick<Method, 'brand'> }) {
  const [name, bg] = BRAND[(m.brand ?? '').toLowerCase()] ?? [m.brand ? m.brand[0].toUpperCase() + m.brand.slice(1) : tt('settings.billing.card'), 'from-[#3b4250] to-[#59606e]'];
  return <div className={cn('relative flex h-10 w-16 shrink-0 flex-col justify-between overflow-hidden rounded-[8px] bg-gradient-to-br p-1.5 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,.12)]', bg)}>
    <span className="h-1.5 w-2.5 rounded-[2px] bg-amber-200/80" /><span className="truncate text-[8px] font-semibold tracking-wide opacity-90">{name.toLocaleUpperCase('en')}</span></div>;
}

export function Cards({ q }: { q: ReturnType<typeof useApi<Method[]>> }) {
  const [busy, setBusy] = useState('');
  const add = async () => { setBusy('add'); try { location.href = (await api<{ url: string }>('/me/billing/methods/add', { method: 'POST' })).url; } catch (e) { toast.error((e as Error).message); setBusy(''); } };
  const act = async (id: string, kind: 'default' | 'remove') => {
    if (kind === 'remove' && !(await confirmAsk({ title: tt('settings.billing.remove_the_card'), description: tt('settings.billing.this_card_is_removed_from'), confirm: tt('common.remove'), danger: true }))) return;
    setBusy(id); try { q.set(await api<Method[]>(kind === 'default' ? `/me/billing/methods/${id}/default` : `/me/billing/methods/${id}`, { method: kind === 'default' ? 'POST' : 'DELETE' })); toast.success(kind === 'default' ? tt('settings.billing.default_card_changed') : tt('settings.billing.card_removed')); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(''); } };
  const list = [...(q.data ?? [])].sort((a, b) => +b.isDefault - +a.isDefault);
  return <Group title={tt('settings.billing.cards')} desc={tt('settings.billing.your_subscription_renews_from_your')} action={<Button size="sm" variant="outline" disabled={busy === 'add'} onClick={add}><Icon icon={Add01Icon} size={16} />{busy === 'add' ? tt('settings.billing.opening') : tt('settings.billing.add_card')}</Button>}>
    {!q.data ? (q.err ? <p className="text-[13px] text-red-500">{q.err}</p> : <Skel rows={2} h={56} />) : !list.length ? <p className="text-[14px] text-[var(--muted)]">{tt('settings.billing.you_have_no_saved_cards')}</p>
      : <div className="space-y-2"><AnimatePresence initial={false}>{list.map((m) => { const exp = m.expMonth && m.expYear ? `${String(m.expMonth).padStart(2, '0')}/${String(m.expYear).slice(-2)}` : null;
        const old = !!m.expYear && !!m.expMonth && new Date(m.expYear, m.expMonth) < new Date();
        return <motion.div key={m.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: busy === m.id ? 0.55 : 1, y: 0 }} exit={{ opacity: 0, x: 30, transition: { duration: 0.2 } }} transition={{ duration: 0.3, ease: EASE }}
          className={cn('flex items-center gap-4 rounded-2xl border px-4 py-3', m.isDefault ? 'border-brand/40 bg-brand/[.04]' : 'border-[var(--line)]')}>
          <CardFace m={m} />
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2 text-[14px] font-medium"><span className="tabular-nums">•••• {m.last4 ?? '????'}</span>{m.isDefault && <Badge tone="brand">{tt('common.default')}</Badge>}{m.wallet && <Badge>{m.wallet.replace(/_/g, ' ')}</Badge>}</div>
            {exp && <div className={cn('text-[13px]', old ? 'text-red-500' : 'text-[var(--muted)]')}>{old ? tt('settings.billing.expired', exp) : tt('settings.billing.expires', exp)}</div>}</div>
          <DM.Root><DM.Trigger asChild><button aria-label={tt('settings.billing.card_options')} disabled={!!busy} className="grid size-9 place-items-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--fg)]/[.06] hover:text-[var(--fg)]"><Icon icon={MoreHorizontalIcon} size={18} /></button></DM.Trigger>
            <DM.Portal><DM.Content align="end" sideOffset={6} className="z-50 min-w-48 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-1.5 shadow-xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
              {!m.isDefault && <DM.Item onSelect={() => act(m.id, 'default')} className="flex h-9 cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-[14px] outline-none data-[highlighted]:bg-[var(--fg)]/[.06]"><Icon icon={StarIcon} size={16} />{tt('common.make_default')}</DM.Item>}
              <DM.Item onSelect={() => act(m.id, 'remove')} className="flex h-9 cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 text-[14px] text-red-500 outline-none data-[highlighted]:bg-red-500/10"><Icon icon={Delete02Icon} size={16} />{tt('common.remove')}</DM.Item>
            </DM.Content></DM.Portal></DM.Root>
        </motion.div>; })}</AnimatePresence></div>}
    <p className="mt-3 text-[12px] text-[var(--muted)]">{tt('settings.billing.a_new_card_is_added')}</p>
  </Group>;
}

const COUNTRIES = 'TR US GB DE FR NL BE AT CH IT ES PT IE DK SE NO FI PL CZ SK HU RO BG GR CY HR SI RS BA ME MK AL XK UA MD BY LT LV EE IS LU MT LI MC AZ GE AM KZ UZ RU CA MX BR AR CL CO PE UY AU NZ JP KR CN HK TW SG MY TH VN PH ID IN PK BD AE SA QA KW BH OM JO LB IL EG MA TN DZ ZA NG KE'.split(' ');
export function BillingDetails({ q, bare, onDone }: { q: ReturnType<typeof useApi<Details | null>>; bare?: boolean; onDone?: () => void }) {
  const empty = { name: '', line1: '', line2: '', city: '', state: '', postal_code: '', country: '', taxId: '' };
  const from = (d?: Details | null) => d ? { name: d.name ?? '', line1: d.address?.line1 ?? '', line2: d.address?.line2 ?? '', city: d.address?.city ?? '', state: d.address?.state ?? '', postal_code: d.address?.postal_code ?? '', country: d.address?.country ?? '', taxId: d.taxId ?? '' } : empty;
  const [f, setF] = useState(empty); const [busy, setBusy] = useState(false); useEffect(() => { setF(from(q.data)); }, [q.data]);
  const names = useMemo(() => { const dn = new Intl.DisplayNames([locale], { type: 'region' }); return COUNTRIES.map((c) => [c, dn.of(c) ?? c] as [string, string]).sort((a, b) => a[1].localeCompare(b[1], locale)); }, []);
  const dirty = JSON.stringify(f) !== JSON.stringify(from(q.data));
  const s = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = async () => { setBusy(true);
    try { q.set(await api<Details>('/me/billing/details', { method: 'PUT', json: { name: f.name, taxId: f.taxId, address: f.country ? { line1: f.line1, line2: f.line2, city: f.city, state: f.state, postal_code: f.postal_code, country: f.country } : null } })); toast.success(tt('settings.billing.billing_details_saved')); onDone?.(); }
    catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } };
  const L = ({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) => <label className={cn('space-y-1.5 text-[13px]', className)}><span className="text-[var(--muted)]">{label}</span>{children}</label>;
  const form = <>
    {q.data === undefined ? (q.err ? <p className="text-[13px] text-red-500">{q.err}</p> : <Skel rows={3} />) :
    <form className="grid gap-3 @lg:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (dirty) save(); }}>
      <L label={tt('settings.billing.full_name_or_company_name')} className="@lg:col-span-2"><Input value={f.name} maxLength={256} onChange={s('name')} className="h-10" /></L>
      <L label={tt('common.address')} className="@lg:col-span-2"><Input value={f.line1} maxLength={200} onChange={s('line1')} className="h-10" /></L>
      <L label={tt('settings.billing.address_line_2')} className="@lg:col-span-2"><Input value={f.line2} maxLength={200} onChange={s('line2')} className="h-10" /></L>
      <L label={tt('settings.billing.city')}><Input value={f.city} maxLength={100} onChange={s('city')} className="h-10" /></L>
      <L label={tt('settings.billing.district_state')}><Input value={f.state} maxLength={100} onChange={s('state')} className="h-10" /></L>
      <L label={tt('settings.billing.postcode')}><Input value={f.postal_code} maxLength={20} onChange={s('postal_code')} className="h-10" /></L>
      <L label={tt('settings.billing.country')}><Select className="h-10 w-full" value={f.country} onChange={(v) => setF((x) => ({ ...x, country: v }))} options={[['', tt('settings.billing.choose')], ...names]} /></L>
      <L label={tt('settings.billing.tax_id_optional')} className="@lg:col-span-2"><Input value={f.taxId} maxLength={40} onChange={s('taxId')} className="h-10" /></L>
      <div className="flex items-center justify-end gap-2 @lg:col-span-2"><AnimatePresence initial={false}>{(dirty || bare) && <motion.div initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }} transition={{ duration: 0.2, ease: EASE }} className="flex gap-2">
        <Button type="button" variant="ghost" onClick={() => { setF(from(q.data)); onDone?.(); }}>{tt('common.cancel')}</Button><Button disabled={busy || !dirty}>{busy ? tt('common.saving') : tt('common.save')}</Button></motion.div>}</AnimatePresence></div>
    </form>}
</>;
  return bare ? form : <Group title={tt('settings.billing.billing_details')} desc={tt('settings.billing.the_name_and_address_on')}>{form}</Group>;
}

const STATUS: Record<string, [string, 'good' | 'warn' | 'bad' | 'neutral']> = { paid: [tt('settings.billing.paid'), 'good'], pending: [tt('common.pending'), 'warn'], refunded: [tt('settings.billing.refunded'), 'neutral'], partially_refunded: [tt('settings.billing.partly_refunded'), 'neutral'], void: [tt('common.canceled'), 'bad'], draft: [tt('common.draft'), 'neutral'] };
export function History({ q }: { q: ReturnType<typeof useApi<Order[]>> }) {
  const [busy, setBusy] = useState('');
  const invoice = async (o: Order) => { setBusy(o.id); const t = o.invoice ? undefined : toast.loading(tt('settings.billing.preparing_the_invoice'));
    try { const r = await api<{ url: string }>(`/me/billing/orders/${o.id}/invoice`); toast.dismiss(t); window.open(r.url, '_blank', 'noopener'); if (!o.invoice) q.set((q.data ?? []).map((x) => x.id === o.id ? { ...x, invoice: true } : x)); }
    catch (e) { toast.error((e as Error).message, { id: t }); } finally { setBusy(''); } };
  return <Group title={tt('settings.billing.payment_history')} flush>
    {!q.data ? <div className="px-5 pb-5 sm:px-6">{q.err ? <p className="text-[13px] text-red-500">{q.err}</p> : <Skel rows={3} h={40} />}</div> : !q.data.length ? <div className="px-5 pb-5 text-[14px] text-[var(--muted)] sm:px-6">{tt('settings.billing.no_payments_yet')}</div> :
      <div className="px-2 pb-2 sm:px-3"><Table className="[&_table]:min-w-[560px] [&_table]:text-[14px]" label={tt('settings.billing.payment_history')} head={[[tt('common.date')], [tt('settings.billing.details')], [tt('common.status')], [tt('common.amount'), 'text-right'], ['']]}>
        {q.data.map((o) => { const [label, tone] = STATUS[o.status] ?? [o.status, 'neutral'];
          return <Tr key={o.id}>
            <Td className="whitespace-nowrap tabular-nums text-[var(--muted)]">{shortDate(o.at)}</Td>
            <Td><div className="font-medium">{o.product ?? tt('common.subscription')}</div>{o.number && <div className="text-[12px] text-[var(--muted)]">{o.number}</div>}</Td>
            <Td><Badge tone={tone}>{label}</Badge></Td>
            <Td className="text-right tabular-nums font-medium">{money(o.total, o.currency)}{o.refunded > 0 && <div className="text-[12px] font-normal text-[var(--muted)]">{tt('settings.billing.refund', money(o.refunded, o.currency))}</div>}</Td>
            <Td className="text-right">{o.status !== 'draft' && <Button size="sm" variant="ghost" disabled={busy === o.id} onClick={() => invoice(o)} aria-label={tt('settings.billing.download_invoice')}>
              {busy === o.id ? <span className="size-4 animate-spin rounded-full border-2 border-current/30 border-t-current" /> : <Icon icon={o.invoice ? Download04Icon : Invoice01Icon} size={16} />}<span className="max-sm:hidden">{tt('settings.billing.invoice')}</span></Button>}</Td>
          </Tr>; })}</Table></div>}
  </Group>;
}
