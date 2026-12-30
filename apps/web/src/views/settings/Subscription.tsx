"use client";
// Billing on one page: the plan, the next payment, usage, the cards that pay, the billing details and the invoices.
// Picking a plan is its own page (PlansPage), and every purchase or change passes the summary page (Checkout) first.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { Alert02Icon, ArrowLeft01Icon, ArrowRight01Icon, Calendar03Icon, CreditCardIcon, Crown02Icon, PencilEdit02Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { tt, loc, say } from '@/i18n';
import { Button, Dialog, Icon } from '@/components/ui';
import { EASE, Fade, Swap } from '@/components/Motion';
import { hours, useBilling, type Billing, type PlanLimits } from '@/lib/billing';
import { api, cn } from '@/lib/utils';
import { Badge as RoleBadge } from '@/lib/badges';
import { Badge, Group, Meter, PageHead, Skel, longDate, money, per, useApi } from './kit';
import { BillingDetails, CardFace, Cards, History, type Details, type Method, type Order } from './Billing';

export type Sub = { id: string; status: string; amount: number | null; currency: string | null; interval: string | null; product: string | null; productId: string; role: string | null;
  periodEnd: string | null; startedAt: string | null; cancelAtPeriodEnd: boolean; pending: { productId: string; at: string | null } | null };
type Extra = { id: string; name: string; badge: string | null };
type Product = { id: string; name: string; interval: string | null; amount: number | null; currency: string | null; extras?: Extra[] };
type PlanOffer = { role: string; name: string; color: string; badge?: string | null; limits: PlanLimits; products: Product[] };

const FEATURE: Record<string, string> = { chat: tt('common.chat'), reactions: tt('common.reactions'), queue: tt('common.queue'), polls: tt('common.polls'), breaks: tt('common.breaks'), pointer: tt('settings.subscription.pointer_on_screen'), clipboard: tt('common.clipboard'), previews: tt('common.link_previews'), route: tt('common.new_connection'), passwords: tt('common.room_password'), transfer: tt('common.handing_over_ownership') };
const REASONS: [string, string][] = [['too_expensive', tt('settings.subscription.too_expensive')], ['unused', tt('settings.subscription.i_dont_use_it_enough')], ['missing_features', tt('settings.subscription.a_feature_i_want_is')], ['low_quality', tt('settings.subscription.im_not_happy_with_the')], ['switched_service', tt('settings.subscription.im_switching_to_another_service')], ['other', tt('settings.subscription.another_reason')]];
const cycle = (i: string | null | undefined) => (i === 'year' ? tt('common.yearly') : tt('common.monthly'));
const isPaid = (b: Billing | null) => !!b?.subscription && ['active', 'trialing', 'past_due'].includes(b.subscription.status);

export default function Subscription() {
  const { billing: b, reload } = useBilling(); const router = useRouter(); const q = useSearchParams();
  const paidish = isPaid(b), has = !!b?.enabled && !!b.customer;
  const subQ = useApi<Sub | null>(b?.enabled && b.subscription ? '/me/billing/subscription' : null);
  const plansQ = useApi<PlanOffer[]>(b?.enabled ? '/me/billing/plans' : null);
  const methods = useApi<Method[]>(has ? '/me/billing/methods' : null), orders = useApi<Order[]>(has ? '/me/billing/orders' : null), details = useApi<Details | null>(has ? '/me/billing/details' : null);
  const sub = subQ.data ?? null;
  // Back from Polar: a card added, or a first payment (looked up at once instead of waiting for the webhook).
  useEffect(() => { if (q.has('card')) { router.replace('/settings/subscription'); toast.success(tt('settings.billing.your_cards_were_updated')); methods.reload(); return; }
    if (!q.has('billing')) return; router.replace('/settings/subscription');
    const t = toast.loading(tt('settings.subscription.checking_your_payment'), { id: 'billing' });
    api<Sub | null>('/me/billing/refresh', { method: 'POST' }).then((s) => { if (s) { subQ.set(s); toast.success(tt('settings.subscription.your_subscription_has_started_welcome'), { id: t }); } else toast.success(tt('settings.subscription.payment_received_your_plan_opens'), { id: t }); reload(); })
      .catch(() => { toast.success(tt('settings.subscription.payment_received_your_plan_opens'), { id: t }); [3, 8, 15].forEach((s) => setTimeout(reload, s * 1000)); }); }, []);
  const [cancelOpen, setCancelOpen] = useState(false); const [editOpen, setEditOpen] = useState(false); const [busy, setBusy] = useState('');
  const after = (s: Sub, msg: string) => { subQ.set(s); reload(); toast.success(msg); };
  const resume = async () => { setBusy('resume'); try { after(await api<Sub>('/me/billing/resume', { method: 'POST' }), tt('settings.subscription.your_subscription_continues')); } catch (e) { toast.error(say((e as Error).message)); } finally { setBusy(''); } };

  if (!b) return <><PageHead title={tt('settings.layout.billing')} /><div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]"><Group><Skel rows={3} /></Group><Group><Skel rows={2} /></Group></div></>;
  const plans = plansQ.data ?? [], mine = b.planRoles ?? b.roles;
  const cur = b.subscription, canceling = paidish && (sub?.cancelAtPeriodEnd ?? cur?.cancelAtPeriodEnd), end = sub?.periodEnd ?? cur?.periodEnd ?? null, pastDue = cur?.status === 'past_due';
  const offer = plans.find((p) => p.role === mine[0]?.id), color = mine[0]?.color ?? offer?.color;
  const pendingName = sub?.pending ? plans.flatMap((p) => p.products.map((x) => ({ ...x, plan: p.name }))).find((x) => x.id === sub.pending!.productId) : null;
  const card = (methods.data ?? []).find((m) => m.isDefault) ?? methods.data?.[0];
  const cheapest = plans.flatMap((p) => p.products.filter((x) => x.amount != null && (x.interval ?? 'month') === 'month').map((x) => ({ ...x, plan: p.name }))).sort((a, c) => a.amount! - c.amount!)[0];
  const lim = paidish && offer ? offer.limits : b.plans.free;
  return <>
    <PageHead title={tt('settings.layout.billing')} desc={tt('settings.subscription.billing_desc')} />
    {b.sandbox && b.enabled && <div className="mb-4 rounded-2xl border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-[13px] text-amber-700 dark:text-amber-300">{tt('settings.subscription.test_mode_no_real_payment')}</div>}

    <div className="mb-5 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
      {/* the plan */}
      <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: EASE }} className="relative overflow-hidden rounded-[22px] border border-[var(--line)] bg-[var(--panel)] p-6">
        <span aria-hidden className="absolute inset-x-0 top-0 h-1" style={{ background: color ?? 'var(--fg)', opacity: color ? 0.9 : 0.08 }} />
        <div className="flex items-start gap-4">
          <div className="grid size-14 shrink-0 place-items-center rounded-2xl" style={{ background: color ? `${color}22` : 'color-mix(in srgb, var(--fg) 6%, transparent)' }}>{offer?.badge ? <RoleBadge k={offer.badge} size={30} /> : <Icon icon={Crown02Icon} size={26} className="text-[var(--muted)]" />}</div>
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] text-[var(--muted)]">{tt('settings.subscription.your_current_plan')}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2"><Swap k={mine.map((r) => r.id).join() || 'free'} className="text-[24px] font-semibold tracking-tight">{mine.length ? mine.map((r) => loc(r.name)).join(' + ') : tt('common.free')}</Swap>
              {pastDue ? <Badge tone="bad">{tt('common.payment_failed')}</Badge> : canceling ? <Badge tone="warn">{tt('settings.subscription.cancelled')}</Badge> : paidish ? <Badge tone="good">{tt('settings.subscription.active')}</Badge> : null}</div>
            {sub?.amount != null && <div className="mt-0.5 text-[14px] text-[var(--muted)]">{cycle(sub.interval)} · <span className="font-medium tabular-nums text-[var(--fg)]">{money(sub.amount, sub.currency)}</span> / {per(sub.interval)}</div>}
          </div>
        </div>
        <ul className="mt-5 flex flex-wrap gap-1.5">{compare(lim, b.plans.free).map(([t]) => <li key={t} className="rounded-full bg-[var(--fg)]/[.06] px-2.5 py-1 text-[12.5px] text-[var(--muted)]">{t}</li>)}</ul>
        <AnimatePresence initial={false} mode="popLayout"><motion.p key={`${canceling}${pastDue}${end}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25, ease: EASE }} className="mt-4 flex items-center gap-1.5 text-[13px] text-[var(--muted)]">
          {paidish && end ? <><Icon icon={pastDue ? Alert02Icon : Calendar03Icon} size={15} />{pastDue ? (cur?.graceUntil && +new Date(cur.graceUntil) > Date.now() ? tt('settings.subscription.your_plan_ends_unless_you', longDate(cur.graceUntil)) : tt('settings.subscription.your_plan_is_paused_it'))
            : canceling ? tt('settings.subscription.lasts_until_then_does_not', longDate(end)) : tt('settings.subscription.renews_on', longDate(end))}</> : cur ? tt('settings.subscription.your_subscription_has_ended') : tt('settings.subscription.free_plan_note')}
        </motion.p></AnimatePresence>
        {pendingName && <p className="mt-1 text-[13px] text-[var(--muted)]">{tt('settings.subscription.switching_to_on', loc(pendingName.plan), sub?.pending?.at ? longDate(sub.pending.at) : '')}</p>}
        {b.enabled && (paidish || !cheapest) && <div className="mt-5 flex flex-wrap gap-2">
          <Link href="/settings/subscription/plans"><Button variant={paidish ? 'outline' : 'primary'}>{paidish ? tt('settings.subscription.change_plan') : tt('settings.subscription.see_plans_upgrade')}<Icon icon={ArrowRight01Icon} size={15} /></Button></Link>
          {canceling && <Button disabled={busy === 'resume'} onClick={resume}>{busy === 'resume' ? tt('settings.subscription.resuming') : tt('settings.subscription.undo_cancellation')}</Button>}
          {pastDue && <Button onClick={() => document.getElementById('cards')?.scrollIntoView({ behavior: 'smooth' })}>{tt('settings.subscription.update_card')}</Button>}
        </div>}
      </motion.section>

      {/* the next payment */}
      <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.06, ease: EASE }} className="flex flex-col rounded-[22px] border border-[var(--line)] bg-[var(--panel)] p-6">
        <div className="text-[13px] text-[var(--muted)]">{paidish ? tt('settings.subscription.next_payment') : tt('settings.subscription.upgrade_title')}</div>
        {paidish && sub?.amount != null ? <>
          <div className="mt-1 text-[32px] font-[650] tabular-nums tracking-tight">{canceling ? '—' : money(sub.amount, sub.currency)}</div>
          <div className="text-[13px] text-[var(--muted)]">{canceling ? tt('settings.subscription.no_more_payments') : end ? longDate(end) : ''}</div>
          <div className="mt-auto pt-5">{card ? <div className="flex items-center gap-3 rounded-2xl bg-[var(--fg)]/[.04] p-3"><CardFace m={card} /><div className="min-w-0 text-[13px]"><div className="font-medium capitalize">{card.brand ?? ''} •••• {card.last4}</div><div className="text-[var(--muted)]">{tt('settings.subscription.pays_from_this_card')}</div></div></div>
            : <div className="flex items-center gap-2 text-[13px] text-[var(--muted)]"><Icon icon={CreditCardIcon} size={15} />{tt('settings.billing.you_have_no_saved_cards')}</div>}</div>
        </> : cheapest ? <>
          <div className="mt-1 text-[22px] font-semibold tracking-tight">{loc(cheapest.plan)}</div>
          <div className="text-[13px] text-[var(--muted)]">{tt('settings.subscription.from_price', `${money(cheapest.amount, cheapest.currency)} / ${per('month')}`)}</div>
          <p className="mt-3 text-[13px] leading-relaxed text-[var(--muted)]">{(() => { const p = plans.find((x) => x.name === cheapest.plan); const d = p ? compare(p.limits, b.plans.free).filter(([, up]) => up).map(([t]) => t) : []; return d.length ? tt('settings.subscription.what_you_get', d.join(', ')) : ''; })()}</p>
          <div className="mt-auto pt-5"><Link href="/settings/subscription/plans"><Button className="w-full">{tt('settings.subscription.see_plans_upgrade')}</Button></Link></div>
        </> : <p className="mt-2 text-[13px] text-[var(--muted)]">{b.enabled ? tt('settings.subscription.no_plans_on_sale') : tt('settings.subscription.this_server_doesnt_take_payments')}</p>}
      </motion.section>
    </div>

    <Usage b={b} />
    {has && <>
      <div id="cards" className="scroll-mt-6"><Cards q={methods} /></div>
      <Group title={tt('settings.billing.billing_details')} desc={tt('settings.billing.the_name_and_address_on')} action={details.data !== undefined && <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}><Icon icon={PencilEdit02Icon} size={15} />{details.data?.name ? tt('common.edit') : tt('settings.checkout.fill_in')}</Button>}>
        {details.data === undefined ? <Skel rows={1} /> : details.data?.name ? <dl className="grid gap-x-6 gap-y-3 text-[13.5px] @lg:grid-cols-3">
          <div><dt className="text-[12px] text-[var(--muted)]">{tt('settings.billing.full_name_or_company_name')}</dt><dd className="mt-0.5 font-medium">{details.data.name}</dd></div>
          <div><dt className="text-[12px] text-[var(--muted)]">{tt('common.address')}</dt><dd className="mt-0.5">{[details.data.address?.line1, [details.data.address?.postal_code, details.data.address?.city].filter(Boolean).join(' '), details.data.address?.country].filter(Boolean).join(', ') || '—'}</dd></div>
          <div><dt className="text-[12px] text-[var(--muted)]">{tt('settings.subscription.tax_id')}</dt><dd className="mt-0.5">{details.data.taxId || tt('settings.subscription.none')}</dd></div>
        </dl> : <p className="flex items-center gap-2 text-[13.5px] text-[var(--muted)]"><Icon icon={Alert02Icon} size={15} className="text-amber-500" />{tt('settings.subscription.details_empty')}</p>}
      </Group>
      <History q={orders} />
    </>}
    {b.enabled && paidish && !canceling && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-[var(--line)] px-6 py-4">
      <div><div className="text-[14px] font-medium">{tt('settings.subscription.cancel_subscription')}</div>{end && <div className="text-[13px] text-[var(--muted)]">{tt('settings.subscription.cancel_desc', longDate(end))}</div>}</div>
      <Button variant="ghost" className="text-red-500 hover:text-red-500" onClick={() => setCancelOpen(true)}>{tt('settings.subscription.cancel_subscription')}</Button></div>}
    {b.enabled && <p className="px-1 text-[12px] leading-relaxed text-[var(--muted)]">{tt('settings.subscription.polar_note')}</p>}

    <Dialog open={editOpen} onOpenChange={setEditOpen} title={tt('settings.billing.billing_details')} description={tt('settings.billing.the_name_and_address_on')}><BillingDetails q={details} bare onDone={() => setEditOpen(false)} /></Dialog>
    <CancelDialog open={cancelOpen} onOpenChange={setCancelOpen} end={end} onDone={(s) => after(s, tt('settings.subscription.your_subscription_was_cancelled'))} />
  </>;
}

/** A plan's limits as short lines, each marked when it is better than the free plan's. */
function compare(l: PlanLimits, free: PlanLimits): [string, boolean][] {
  const inf = (x: PlanLimits, k: string) => !!x.unlimited?.includes(k);
  const out: [string, boolean][] = [
    [inf(l, 'monthlyHours') ? tt('settings.subscription.unlimited_browser_time') : tt('settings.subscription.of_browser_time_a_month', hours(l.monthlySeconds)), (inf(l, 'monthlyHours') && !inf(free, 'monthlyHours')) || (!inf(free, 'monthlyHours') && l.monthlySeconds > free.monthlySeconds)],
    [inf(l, 'maxSessionsPerUser') ? tt('settings.subscription.unlimited_browsers_at_once') : l.maxBrowsers === 1 ? tt('settings.subscription.one_browser_at_once') : tt('settings.subscription.n_browsers_at_once', l.maxBrowsers), (inf(l, 'maxSessionsPerUser') && !inf(free, 'maxSessionsPerUser')) || (!inf(free, 'maxSessionsPerUser') && l.maxBrowsers > free.maxBrowsers)],
    [tt('settings.subscription.quality_fps', `${l.maxQuality}p`, l.maxFps), l.maxQuality > free.maxQuality || l.maxFps > free.maxFps],
    [inf(l, 'roomMaxMembers') ? tt('settings.subscription.unlimited_people_in_a_room') : tt('settings.subscription.up_to_people_in_a', l.maxMembers), (inf(l, 'roomMaxMembers') && !inf(free, 'roomMaxMembers')) || (!inf(free, 'roomMaxMembers') && l.maxMembers > free.maxMembers)]];
  const more = free.blocked.filter((f) => !l.blocked.includes(f)).map((f) => FEATURE[f] ?? f); if (more.length) out.push([more.join(', '), true]);
  return out;
}

/** Picking a plan. Every choice goes to the summary page first: a first purchase then pays on Polar's page, a change from here. */
export function PlansPage() {
  const { billing: b } = useBilling(); const router = useRouter(); const paidish = isPaid(b);
  const subQ = useApi<Sub | null>(b?.enabled && b.subscription ? '/me/billing/subscription' : null);
  const plansQ = useApi<PlanOffer[]>(b?.enabled ? '/me/billing/plans' : null); const plans = plansQ.data ?? [], sub = paidish ? subQ.data ?? null : null;
  const intervals = useMemo(() => [...new Set(plans.flatMap((p) => p.products.map((x) => x.interval ?? 'month')))].sort((a) => (a === 'month' ? -1 : 1)), [plans]);
  const [iv, setIv] = useState(''); useEffect(() => { if (!iv && intervals.length) setIv(sub?.interval && intervals.includes(sub.interval) ? sub.interval : intervals[0]); }, [intervals.join(), sub?.interval]);
  const saving = (p: PlanOffer) => { const m = p.products.find((x) => x.interval === 'month'), y = p.products.find((x) => x.interval === 'year'); return m?.amount && y?.amount ? Math.round((1 - y.amount / (m.amount * 12)) * 100) : 0; };
  const best = Math.max(0, ...plans.map(saving));
  const back = <Link href="/settings/subscription" className="mb-4 inline-flex items-center gap-1.5 text-[13px] text-[var(--muted)] transition-colors hover:text-[var(--fg)]"><Icon icon={ArrowLeft01Icon} size={15} />{tt('settings.subscription.back_to_billing')}</Link>;
  if (!b) return <>{back}<Group><Skel rows={1} h={360} /></Group></>;
  if (!b.enabled) return <>{back}<Group><p className="text-[14px] text-[var(--muted)]">{tt('settings.subscription.this_server_doesnt_take_payments')}</p></Group></>;
  const free = b.plans.free, cur0 = plans[0]?.products[0]?.currency ?? 'usd', onFree = !paidish;
  return <>{back}
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h2 className="text-[26px] font-semibold tracking-tight">{paidish ? tt('settings.subscription.change_your_plan') : tt('settings.subscription.pick_a_plan')}</h2><p className="mt-1 text-[14px] text-[var(--muted)]">{tt('settings.subscription.plans_desc')}</p></div>
      {intervals.length > 1 && <div role="radiogroup" aria-label={tt('settings.subscription.billing_cycle')} className="inline-flex h-11 rounded-[14px] bg-[var(--fg)]/[.06] p-1">{intervals.map((i) => <button key={i} role="radio" aria-checked={iv === i} onClick={() => setIv(i)} className={cn('relative inline-flex h-9 items-center gap-1.5 rounded-[10px] px-4 text-[13.5px] font-medium transition-colors', iv === i ? 'text-[var(--fg)]' : 'text-[var(--muted)] hover:text-[var(--fg)]')}>
        {iv === i && <motion.span layoutId="interval" transition={{ type: 'spring', bounce: 0.15, duration: 0.4 }} className="absolute inset-0 rounded-[10px] bg-[var(--panel)] shadow-[0_1px_2px_rgba(0,0,0,.2)]" />}<span className="relative">{cycle(i)}</span>
        {i === 'year' && best > 0 && <span className="relative rounded-full bg-emerald-500/15 px-1.5 text-[10.5px] font-[600] leading-[17px] text-emerald-500">-{best}%</span>}</button>)}</div>}
    </div>
    {!plansQ.data ? <Skel rows={1} h={360} /> : <div className={cn('grid gap-4', plans.length >= 2 ? 'md:grid-cols-2 xl:grid-cols-3' : 'md:grid-cols-2')}>
      <PlanCard i={0} name={tt('common.free')} tagline={tt('settings.subscription.to_start_with_your_friends')} rows={compare(free, free).map(([t]) => [t, false])} current={onFree && !(b.planRoles ?? b.roles).length}
        price={<span className="text-[36px] font-[650] leading-none tracking-tight text-[var(--fg)]">{money(0, cur0)}</span>} />
      {plans.map((p, i) => { const x = p.products.find((y) => (y.interval ?? 'month') === iv) ?? p.products[0]; if (!x) return null;
        const current = !!sub && sub.productId === x.id, sameRole = !!sub && sub.role === p.role, feat = i === 0 && onFree;
        const monthly = x.interval === 'year' && x.amount != null ? Math.round(x.amount / 12) : null;
        return <PlanCard key={p.role} i={i + 1} name={loc(p.name)} badge={p.badge} color={p.color} featured={feat} tagline={feat ? tt('settings.subscription.most_popular') : undefined} rows={compare(p.limits, free)} bonus={x.extras} current={current}
          price={<Swap k={x.id}>{x.amount != null ? <div><span className="flex items-baseline gap-1.5"><span className="text-[36px] font-[650] leading-none tracking-tight tabular-nums text-[var(--fg)]">{money(x.amount, x.currency)}</span><span className="text-[13px]">/ {per(x.interval)}</span></span>
            {monthly != null && <div className="mt-1.5 text-[12.5px]">{tt('settings.subscription.per_month_billed_yearly', money(monthly, x.currency))}</div>}</div> : '—'}</Swap>}>
          {!current && <Button className="mt-6 h-11 w-full" variant={feat || (!sameRole && sub) ? 'primary' : 'outline'} onClick={() => router.push(`/settings/subscription/checkout?product=${encodeURIComponent(x.id)}`)}>
            {sub ? (sameRole ? tt('settings.subscription.switch_to_cycle', cycle(x.interval).toLocaleLowerCase()) : tt('settings.subscription.switch_to_this_plan')) : tt('settings.subscription.start_with', loc(p.name))}<Icon icon={ArrowRight01Icon} size={16} /></Button>}
        </PlanCard>; })}
    </div>}
    <p className="mt-4 px-1 text-[12px] leading-relaxed text-[var(--muted)]">{tt('settings.subscription.plans_fine_print')}</p>
  </>;
}

function PlanCard({ i, name, badge, color, tagline, price, rows, bonus, current, featured, children }: { i: number; name: string; badge?: string | null; color?: string; tagline?: string; price?: React.ReactNode; rows: [string, boolean][]; bonus?: Extra[]; current: boolean; featured?: boolean; children?: React.ReactNode }) {
  return <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.06 * i, ease: EASE }}
    className={cn('relative flex h-full flex-col overflow-hidden rounded-[22px] border p-6 transition-colors', current ? 'border-brand/60 bg-brand/[.06]' : featured ? 'border-[var(--fg)]/[.14] bg-[var(--panel)]' : 'border-[var(--line)] bg-[var(--panel)]')}>
    {color && <span aria-hidden className="absolute inset-x-0 top-0 h-1" style={{ background: color }} />}
    <div className="flex items-center gap-2">{badge ? <RoleBadge k={badge} size={18} /> : color ? <span className="size-2.5 rounded-full" style={{ background: color }} /> : null}<span className="text-[16px] font-[600]">{name}</span>
      {current ? <span className="ml-auto"><Badge tone="brand">{tt('settings.subscription.your_current_plan')}</Badge></span> : featured ? <span className="ml-auto"><Badge>{tt('settings.subscription.recommended')}</Badge></span> : null}</div>
    {tagline && <p className="mt-1 text-[13px] text-[var(--muted)]">{tagline}</p>}
    {price && <div className="mt-5 text-[14px] text-[var(--muted)]">{price}</div>}
    <div className="my-5 h-px bg-[var(--fg)]/[.07]" />
    <ul className="flex-1 space-y-2.5 text-[13.5px]">{rows.map(([r, up]) => <li key={r} className={cn('flex gap-2.5', up ? 'font-[500]' : 'text-[var(--muted)]')}><span className={cn('mt-px grid size-[18px] shrink-0 place-items-center rounded-full', up ? 'bg-brand/15 text-brand' : 'bg-[var(--fg)]/[.06]')}><Icon icon={Tick02Icon} size={12} /></span>{r}</li>)}
      {bonus?.map((x) => <li key={x.id} className="flex items-center gap-2.5 font-[500]"><span className="grid size-[18px] shrink-0 place-items-center">{x.badge ? <RoleBadge k={x.badge} size={16} /> : <Icon icon={Tick02Icon} size={12} />}</span>{tt('settings.subscription.badge_included', loc(x.name))}</li>)}</ul>
    {children}
  </motion.div>;
}

function Usage({ b }: { b: Billing }) {
  const u = b.usage, part = u.unlimitedTime ? 0 : u.allowanceSeconds ? Math.min(1, u.usedSeconds / u.allowanceSeconds) : 1;
  return <Group title={tt('common.this_months_usage')} desc={tt('settings.subscription.resets_on', longDate(u.resetsAt))}>
    <div className="grid gap-5 sm:grid-cols-2">
      <div><div className="flex items-baseline justify-between gap-3 text-[14px]"><span className="font-medium">{tt('common.browser_time')}</span>
        <span className="tabular-nums text-[var(--muted)]">{u.unlimitedTime ? tt('settings.subscription.unlimited', hours(u.usedSeconds)) : `${hours(u.usedSeconds)} / ${hours(u.allowanceSeconds)}`}</span></div>
        {!u.unlimitedTime && <div className="mt-2.5"><Meter part={part} label={tt('common.browser_time')} /></div>}
        {!u.unlimitedTime && <p className="mt-1.5 text-[12px] text-[var(--muted)]">{tt('settings.subscription.left', hours(u.allowanceSeconds - u.usedSeconds))}</p>}</div>
      <div><div className="flex items-baseline justify-between gap-3 text-[14px]"><span className="font-medium">{tt('common.open_browsers')}</span>
        <span className="tabular-nums text-[var(--muted)]">{u.unlimitedBrowsers ? tt('settings.subscription.unlimited', u.browsers) : `${u.browsers} / ${u.maxBrowsers}`}</span></div>
        {!u.unlimitedBrowsers && <div className="mt-2.5"><Meter part={u.maxBrowsers ? Math.min(1, u.browsers / u.maxBrowsers) : 0} label={tt('common.open_browsers')} /></div>}</div>
    </div>
  </Group>;
}

function CancelDialog({ open, onOpenChange, end, onDone }: { open: boolean; onOpenChange: (v: boolean) => void; end: string | null; onDone: (s: Sub) => void }) {
  const [step, setStep] = useState<'why' | 'sure'>('why'); const [reason, setReason] = useState(''); const [comment, setComment] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setStep('why'); setReason(''); setComment(''); } }, [open]);
  const go = async () => { setBusy(true); try { onDone(await api<Sub>('/me/billing/cancel', { method: 'POST', json: { reason: reason || undefined, comment: comment || undefined } })); onOpenChange(false); } catch (e) { toast.error(say((e as Error).message)); } finally { setBusy(false); } };
  return <Dialog open={open} onOpenChange={onOpenChange} title={step === 'why' ? tt('settings.subscription.why_are_you_leaving') : tt('settings.subscription.cancel_subscription')} description={step === 'why' ? tt('settings.subscription.answering_is_optional_it_helps') : undefined}>
    <Fade k={step}>{step === 'why' ? <div className="space-y-2">
      <div role="radiogroup" className="space-y-1.5">{REASONS.map(([k, l]) => <button key={k} role="radio" aria-checked={reason === k} onClick={() => setReason(k)} className={cn('flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-left text-[14px] transition-colors', reason === k ? 'border-brand bg-brand/[.07]' : 'border-[var(--line)] hover:bg-[var(--fg)]/[.04]')}>
        <span className={cn('grid size-[18px] place-items-center rounded-full border-2 transition-colors', reason === k ? 'border-brand' : 'border-[var(--fg)]/25')}>{reason === k && <motion.span layoutId="reason-dot" className="size-2 rounded-full bg-brand" />}</span>{l}</button>)}</div>
      <AnimatePresence initial={false}>{reason && <motion.textarea initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 88 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25, ease: EASE }} value={comment} maxLength={500} onChange={(e) => setComment(e.target.value)} placeholder={tt('settings.subscription.anything_youd_like_to_add')}
        className="mt-1 w-full resize-none rounded-2xl border border-[var(--line)] bg-transparent px-4 py-3 text-[14px] outline-none focus:border-brand" />}</AnimatePresence>
      <div className="flex justify-end gap-2 pt-2"><Button variant="ghost" onClick={() => onOpenChange(false)}>{tt('common.cancel')}</Button><Button onClick={() => setStep('sure')}>{tt('common.continue')}</Button></div>
    </div> : <div className="space-y-4">
      <div className="rounded-2xl bg-[var(--fg)]/[.05] p-4 text-[14px] leading-relaxed">{end ? tt('settings.subscription.your_plan_stays_open_until_2', longDate(end)) : tt('settings.subscription.your_plan_stays_open_until')} {tt('settings.subscription.if_you_change_your_mind')}</div>
      <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setStep('why')}>{tt('common.back')}</Button><Button variant="danger" disabled={busy} onClick={go}>{busy ? tt('settings.subscription.cancelling') : tt('settings.subscription.cancel_subscription')}</Button></div>
    </div>}</Fade>
  </Dialog>;
}
