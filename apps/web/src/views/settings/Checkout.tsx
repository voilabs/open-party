"use client";
// Changing plans goes through this page: what the new plan costs today, what the unused time gives back, any discount, which card
// pays and whether the billing details are filled in. Nothing changes until the confirm button.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { Alert02Icon, ArrowLeft01Icon, ArrowRight01Icon, CreditCardIcon, DiscountTag01Icon, Invoice01Icon, SecurityCheckIcon, Tick02Icon } from '@hugeicons/core-free-icons';
import { loc, say, tt } from '@/i18n';
import { Button, Icon } from '@/components/ui';
import { EASE, Fade } from '@/components/Motion';
import { useBilling } from '@/lib/billing';
import { api, cn } from '@/lib/utils';
import { Group, PageHead, Skel, longDate, money, per } from './kit';

type Addr = { line1?: string | null; line2?: string | null; postal_code?: string | null; city?: string | null; state?: string | null; country: string };
type Preview = { mode: 'new' | 'change'; currency: string; sameInterval: boolean;
  from: { product: string | null; role: string | null; amount: number; interval: string | null; periodEnd: string | null } | null;
  to: { id: string; product: string; role: string | null; amount: number; interval: string | null };
  charge: number; credit: number; discount: { name: string | null; off: number; percent: number | null; duration: string | null } | null; due: number; renews: string | null; renewAmount: number;
  card: { brand: string | null; last4: string | null; wallet: string | null; expMonth: number | null; expYear: number | null } | null;
  details: { name: string | null; email: string | null; taxId: string | null; address: Addr | null; complete: boolean } | null };

const cycle = (i: string | null) => (i === 'year' ? tt('common.yearly') : tt('common.monthly'));

export default function Checkout() {
  const router = useRouter(); const product = useSearchParams().get('product') ?? ''; const { billing: b, reload } = useBilling();
  const [p, setP] = useState<Preview | null>(null); const [err, setErr] = useState(''); const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false); const [needs3ds, setNeeds3ds] = useState(false); const [done, setDone] = useState(false);
  useEffect(() => { if (!product) return; api<Preview>(`/me/billing/change?product=${encodeURIComponent(product)}`).then(setP).catch((e) => setErr(say((e as Error).message))); }, [product]);

  const pay = async () => { setBusy(true); setNeeds3ds(false);
    try { await api('/me/billing/change', { method: 'POST', json: { product } }); setDone(true); reload(); setTimeout(() => router.push('/settings/subscription'), 1600); }
    catch (e) { const m = (e as Error).message; if (m === 'server.payment_needs_authentication') setNeeds3ds(true); else toast.error(say(m)); }
    finally { setBusy(false); } };
  const toPolar = async () => { setBusy(true); try { location.href = (await api<{ url: string }>('/me/billing/checkout', { method: 'POST', json: { product } })).url; } catch (e) { toast.error(say((e as Error).message)); setBusy(false); } };
  const verifyCard = async () => { setBusy(true); try { location.href = (await api<{ url: string }>('/me/billing/methods/add', { method: 'POST' })).url; } catch (e) { toast.error(say((e as Error).message)); setBusy(false); } };

  const back = <Link href="/settings/subscription/plans" className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-[var(--muted)] transition-colors hover:text-[var(--fg)]"><Icon icon={ArrowLeft01Icon} size={15} />{tt('settings.checkout.back_to_plans')}</Link>;
  if (!product || err) return <>{back}<PageHead title={tt('settings.checkout.title')} /><Group><p className="text-[14px] text-[var(--muted)]">{err || tt('settings.checkout.no_plan_picked')}</p></Group></>;
  if (!p) return <>{back}<PageHead title={tt('settings.checkout.title')} desc={tt('settings.checkout.desc')} /><div className="grid gap-5 lg:grid-cols-[1fr_400px]"><Group><Skel rows={3} h={64} /></Group><Group><Skel rows={4} /></Group></div></>;

  const cur = p.currency, refund = p.due < 0, first = p.mode === 'new', canPay = agree && (first || !!p.card) && !busy && !done;
  return <>
    {back}
    <PageHead title={tt('settings.checkout.title')} desc={first ? tt('settings.checkout.desc_first') : tt('settings.checkout.desc')} />
    {b?.sandbox && <div className="mb-4 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-[13px] text-amber-700 dark:text-amber-300">{tt('settings.subscription.test_mode_no_real_payment')}</div>}
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_400px]">
      <div className="min-w-0">
        {/* from → to */}
        <Group title={first ? tt('settings.checkout.the_plan') : tt('settings.checkout.the_change')}>
          {first || !p.from ? <PlanTile label={tt('settings.checkout.new')} name={loc(p.to.role ?? p.to.product)} price={`${money(p.to.amount, cur)} / ${per(p.to.interval)}`} accent /> : <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
            <PlanTile label={tt('settings.checkout.now')} name={loc(p.from.role ?? p.from.product ?? '')} price={`${money(p.from.amount, cur)} / ${per(p.from.interval)}`} />
            <motion.span initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15, duration: 0.35, ease: EASE }} className="mx-auto grid size-9 place-items-center rounded-full bg-brand/15 text-brand max-sm:rotate-90"><Icon icon={ArrowRight01Icon} size={17} /></motion.span>
            <PlanTile label={tt('settings.checkout.new')} name={loc(p.to.role ?? p.to.product)} price={`${money(p.to.amount, cur)} / ${per(p.to.interval)}`} accent />
          </div>}
          <p className="mt-4 text-[13px] leading-relaxed text-[var(--muted)]">{first ? tt('settings.checkout.first_note') : p.sameInterval ? tt('settings.checkout.same_cycle_note', p.from?.periodEnd ? longDate(p.from.periodEnd) : '—') : tt('settings.checkout.new_cycle_note', cycle(p.to.interval).toLocaleLowerCase())}</p>
        </Group>

        {/* who pays: card and billing details */}
        {first ? <Group title={tt('settings.checkout.payment_method')}><div className="flex items-start gap-3 text-[13.5px]"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--fg)]/[.06] text-[var(--muted)]"><Icon icon={SecurityCheckIcon} size={18} /></span>
          <p className="leading-relaxed text-[var(--muted)]">{tt('settings.checkout.first_payment_note')}</p></div></Group> : <>
        <Group title={tt('settings.checkout.payment_method')} action={<Link href="/settings/billing" className="text-[13px] text-brand hover:underline">{tt('settings.checkout.manage')}</Link>}>
          {p.card ? <div className="flex flex-wrap items-center gap-5"><Card3D c={p.card} name={p.details?.name ?? ''} />
            <div className="min-w-0 text-[13.5px]"><div className="font-medium capitalize">{p.card.wallet ? p.card.wallet.replace(/_/g, ' ') : (p.card.brand ?? tt('settings.checkout.card'))} •••• {p.card.last4}</div>
              {p.card.expMonth && <div className="mt-0.5 text-[var(--muted)]">{tt('settings.checkout.expires', `${String(p.card.expMonth).padStart(2, '0')}/${String(p.card.expYear ?? '').slice(-2)}`)}</div>}
              <div className="mt-2 flex items-center gap-1.5 text-[12.5px] text-[var(--muted)]"><Icon icon={SecurityCheckIcon} size={14} />{tt('settings.checkout.three_ds_note')}</div></div></div>
            : <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--red-soft)] px-4 py-3 text-[13.5px]"><span className="flex items-center gap-2"><Icon icon={Alert02Icon} size={16} className="text-red-500" />{tt('settings.checkout.no_card')}</span>
              <Button variant="outline" onClick={verifyCard} disabled={busy}>{tt('settings.checkout.add_card')}</Button></div>}
        </Group>
        <Group title={tt('settings.checkout.billing_details')} action={<Link href="/settings/billing" className="text-[13px] text-brand hover:underline">{p.details?.complete ? tt('common.edit') : tt('settings.checkout.fill_in')}</Link>}>
          {p.details?.complete ? <div className="flex items-start gap-3 text-[13.5px]"><span className="mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full bg-emerald-500/15 text-emerald-500"><Icon icon={Tick02Icon} size={12} /></span>
            <div className="min-w-0"><div className="font-medium">{p.details.name}</div><div className="text-[var(--muted)]">{[p.details.address?.line1, p.details.address?.line2, [p.details.address?.postal_code, p.details.address?.city].filter(Boolean).join(' '), p.details.address?.country].filter(Boolean).join(', ')}</div>
              {p.details.taxId && <div className="text-[var(--muted)]">{tt('settings.checkout.tax_id', p.details.taxId)}</div>}{p.details.email && <div className="text-[var(--muted)]">{p.details.email}</div>}</div></div>
            : <div className="flex items-start gap-3 text-[13.5px]"><span className="mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full bg-amber-500/15 text-amber-500"><Icon icon={Alert02Icon} size={12} /></span>
              <p className="text-[var(--muted)]">{tt('settings.checkout.details_missing')}</p></div>}
        </Group></>}
      </div>

      {/* the receipt */}
      <motion.aside initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }} className="lg:sticky lg:top-6">
        <section className="overflow-hidden rounded-[22px] border border-[var(--line)] bg-[var(--panel)]">
          <header className="flex items-center gap-2 px-6 pt-5 text-[15px] font-semibold"><Icon icon={Invoice01Icon} size={17} className="text-[var(--muted)]" />{tt('settings.checkout.summary')}</header>
          <dl className="space-y-3 px-6 pb-5 pt-4 text-[13.5px]">
            <Line k={<>{loc(p.to.role ?? p.to.product)} <span className="text-[var(--muted)]">· {cycle(p.to.interval)}</span>{p.sameInterval && !first && <div className="text-[12px] text-[var(--muted)]">{tt('settings.checkout.for_the_rest_of_period')}</div>}</>} v={money(p.charge, cur)} i={0} />
            {p.discount && p.discount.off > 0 && <Line k={<span className="flex items-center gap-1.5"><Icon icon={DiscountTag01Icon} size={14} className="text-emerald-500" />{p.discount.name || tt('settings.checkout.discount')}{p.discount.percent ? ` (%${p.discount.percent})` : ''}</span>} v={`− ${money(p.discount.off, cur)}`} good i={1} />}
            {p.credit > 0 && <Line k={<>{tt('settings.checkout.unused_time')}<div className="text-[12px] text-[var(--muted)]">{tt('settings.checkout.unused_time_hint', loc(p.from?.role ?? p.from?.product ?? ''))}</div></>} v={`− ${money(p.credit, cur)}`} good i={2} />}
          </dl>
          <div className="border-t border-dashed border-[var(--line)] px-6 py-5">
            <div className="flex items-baseline justify-between gap-3"><span className="text-[14px] font-medium">{refund ? tt('settings.checkout.credit_to_you') : tt('settings.checkout.due_today')}</span>
              <motion.span key={p.due} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE }} className="text-[30px] font-[650] tabular-nums tracking-tight">{money(Math.abs(p.due), cur)}</motion.span></div>
            <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">{refund ? tt('settings.checkout.credit_note') : tt('settings.checkout.tax_note')}</p>
            {p.renews && <p className="mt-3 rounded-xl bg-[var(--fg)]/[.04] px-3 py-2 text-[12.5px] text-[var(--muted)]">{tt('settings.checkout.then_renews', money(p.renewAmount, cur), per(p.to.interval), longDate(p.renews))}</p>}
          </div>
          <div className="space-y-3 border-t border-[var(--line)] px-6 py-5">
            <label className="flex cursor-pointer items-start gap-2.5 text-[13px] leading-snug"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 accent-[var(--color-brand)]" />
              <span>{first ? tt('settings.checkout.agree_first', money(p.due, cur), per(p.to.interval)) : refund ? tt('settings.checkout.agree_credit') : tt('settings.checkout.agree', money(Math.max(0, p.due), cur), p.card?.last4 ?? '—')}</span></label>
            <AnimatePresence initial={false}>{needs3ds && <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25, ease: EASE }} className="overflow-hidden">
              <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-[13px] leading-relaxed"><div className="flex items-center gap-1.5 font-medium"><Icon icon={SecurityCheckIcon} size={15} />{tt('settings.checkout.bank_wants_3ds')}</div>
                <p className="mt-1 text-[var(--muted)]">{tt('settings.checkout.bank_wants_3ds_text')}</p>
                <Button className="mt-3 w-full" variant="outline" onClick={verifyCard} disabled={busy}><Icon icon={CreditCardIcon} size={15} />{tt('settings.checkout.verify_card')}</Button></div></motion.div>}</AnimatePresence>
            <Button className="h-12 w-full text-[15px]" disabled={!canPay} onClick={first ? toPolar : pay}>
              <Fade k={done ? 'done' : busy ? 'busy' : 'idle'}>{done ? <span className="flex items-center gap-2"><Icon icon={Tick02Icon} size={16} />{tt('settings.checkout.done')}</span>
                : busy ? (first ? tt('settings.checkout.opening_polar') : tt('settings.checkout.paying')) : first ? tt('settings.checkout.continue_to_payment') : refund ? tt('settings.checkout.confirm_switch') : tt('settings.checkout.pay_and_switch', money(Math.max(0, p.due), cur))}</Fade></Button>
            <p className="text-center text-[11.5px] text-[var(--muted)]">{first ? tt('settings.checkout.first_fine_print') : tt('settings.checkout.estimate_note')}</p>
          </div>
        </section>
      </motion.aside>
    </div>
  </>;
}

function PlanTile({ label, name, price, accent }: { label: string; name: string; price: string; accent?: boolean }) {
  return <div className={cn('rounded-2xl p-4', accent ? 'bg-brand/[.08] ring-1 ring-brand/40' : 'bg-[var(--fg)]/[.04]')}>
    <div className="text-[12px] text-[var(--muted)]">{label}</div><div className="mt-1 text-[16px] font-semibold">{name}</div><div className="mt-0.5 text-[13px] tabular-nums text-[var(--muted)]">{price}</div></div>;
}

function Line({ k, v, good, i }: { k: React.ReactNode; v: string; good?: boolean; i: number }) {
  return <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.06, duration: 0.3, ease: EASE }} className="flex items-start justify-between gap-4">
    <dt className="min-w-0">{k}</dt><dd className={cn('shrink-0 tabular-nums', good ? 'text-emerald-500' : 'font-medium')}>{v}</dd></motion.div>;
}

/** The card that pays, drawn like one: it leans toward the pointer. */
function Card3D({ c, name }: { c: NonNullable<Preview['card']>; name: string }) {
  const ref = useRef<HTMLDivElement>(null); const mx = useMotionValue(0), my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-0.5, 0.5], [10, -10]), { stiffness: 200, damping: 18 }), ry = useSpring(useTransform(mx, [-0.5, 0.5], [-14, 14]), { stiffness: 200, damping: 18 });
  const shine = useTransform(mx, [-0.5, 0.5], ['20%', '80%']);
  const move = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); mx.set((e.clientX - r.left) / r.width - 0.5); my.set((e.clientY - r.top) / r.height - 0.5); };
  return <div style={{ perspective: 800 }} onPointerMove={move} onPointerLeave={() => { mx.set(0); my.set(0); }}>
    <motion.div ref={ref} style={{ rotateX: rx, rotateY: ry, transformStyle: 'preserve-3d' }} className="relative h-[132px] w-[224px] overflow-hidden rounded-[16px] bg-gradient-to-br from-[#2a3440] to-[#14191f] p-4 text-white shadow-[0_12px_30px_-12px_rgba(0,0,0,.6)] ring-1 ring-white/10">
      <motion.span aria-hidden className="pointer-events-none absolute inset-0" style={{ background: useTransform(shine, (s) => `radial-gradient(120px circle at ${s} 30%, rgba(255,255,255,.14), transparent 70%)`) }} />
      <div className="flex items-start justify-between"><span className="h-6 w-8 rounded-[5px] bg-gradient-to-br from-[#e9d8a6] to-[#b89b5e]" /><span className="text-[12px] font-semibold tracking-wide opacity-80">{(c.brand ?? '').toLocaleUpperCase('en')}</span></div>
      <div className="mt-5 whitespace-nowrap font-mono text-[13.5px] tracking-[.12em]">•••• •••• •••• {c.last4}</div>
      <div className="mt-2 flex justify-between text-[10px] opacity-70"><span className="truncate">{name.toLocaleUpperCase('en')}</span>{c.expMonth && <span>{String(c.expMonth).padStart(2, '0')}/{String(c.expYear ?? '').slice(-2)}</span>}</div>
    </motion.div></div>;
}
