import { useSetQuery } from './kit';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { Badge } from '@/lib/badges';
import { AutoHeight, Fade, Swap } from '@/components/Motion';
import { PolarLogo } from '@/components/brand/PolarLogo';
import { Add01Icon, Tick02Icon, Key01Icon, PackageIcon, WebhookIcon, FlashIcon, ArrowDown01Icon, Delete02Icon, RefreshIcon, Link04Icon, Alert02Icon, ArrowRight01Icon, ArrowUpRight01Icon, Cancel01Icon, CheckmarkCircle02Icon, Clock01Icon, Copy01Icon, Invoice01Icon, UserShield01Icon, UserStar01Icon } from '@hugeicons/core-free-icons';
import { locale, say, tt } from '@/i18n';
import { confirmAsk } from '@/components/ask';
import { Avatar, Button, Dialog, Field, Icon, Input, Select, Switch } from '@/components/ui';
import { api, cn } from '@/lib/utils';
import { ListBar, StatRow, ago, Card, day, Empty, Failed, Line, Loading, num, Page, Pills, RoleTag, SearchBox, Tag, usePoll, when, type Tone, Stat, Table, Tr, Td, DataList } from './kit';

type Saved = { at: string; by: string | null } | null; type Src = 'panel' | 'env' | null;
export type Scopes = Record<string, boolean>;
type RoleLink = { id: string; name: string; color: string; badge?: string; products: string[] };
type B = { enabled: boolean; scopes: Scopes | null; roles: RoleLink[]; sandbox: boolean; webhookUrl: string; webhookCustom: boolean; defaultWebhookUrl: string; reachable: boolean; dashboard: string;
  token: { set: boolean; from: Src; hint: string | null; saved: Saved }; webhookSecret: { set: boolean; from: Src; saved: Saved }; productId: { value: string | null; from: Src; saved: Saved }; server: { from: Src; saved: Saved };
  counts: { active: number; canceling: number; grace: number; lapsed: number; manual: number; ended: number }; events: { last: string | null; failed: number; month: number } };
type Product = { id: string; name: string; interval: string | null; every: number; archived: boolean; listed?: boolean; price: { amount: number; currency: string } | null; other: string | null };

export const money = (cents: number, cur = 'usd') => new Intl.NumberFormat(locale, { style: 'currency', currency: cur.toUpperCase(), maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);
const per = (p: Product) => p.price ? `${money(p.price.amount, p.price.currency)} / ${p.interval === 'year' ? tt('common.year') : p.interval === 'month' ? tt('common.month_2') : p.interval ?? ''}` : p.other ? tt('admin.billing.price_type', p.other) : tt('admin.billing.no_price');
const source = (s: Src, saved: Saved) => s === 'panel' ? (saved?.by ? tt('admin.billing.from_the_panel_saved_by', saved.by, ago(saved.at)) : tt('admin.billing.saved_in_the_panel')) : s === 'env' ? tt('admin.billing.from_the_env_file') : '';
/** A missing scope hides what it would do; when Polar could not be asked, nothing is hidden. */
const can = (b: { scopes: Scopes | null }, s: string) => b.scopes?.[s] !== false;
const save = async (patch: Record<string, string | null>, ok: string) => { try { await api('/admin/billing/config', { method: 'PUT', json: patch }); toast.success(ok); return true; } catch (e) { toast.error(say((e as Error).message)); return false; } };


// ---------- Ödemeler ----------
export function Payments() {
  const { data: b, err, load } = usePoll<B>(() => api('/admin/billing'), 30_000);
  if (!b) return <Page title={tt('common.polar')}><Card flush>{err ? <Failed why={err} retry={load} /> : <Loading n={5} />}</Card></Page>;
  const c = b.counts;
  return <Page title={tt('common.polar')} desc={tt('admin.billing.roles_are_sold_as_subscriptions')}
    >
    <Setup b={b} reload={load} stats={
    <StatRow cols={4}>
      <Stat icon={UserStar01Icon} hue="green" to="/admin/subscribers?show=active" label={tt('admin.billing.active_subscribers')} value={num(c.active + c.canceling)} sub={c.canceling ? tt('admin.billing.end_at_the_end_of', num(c.canceling)) : tt('admin.billing.accounts_that_pay')} />
      <Stat icon={Clock01Icon} hue="amber" to="/admin/subscribers?show=grace" label={tt('admin.billing.payment_due_2')} value={num(c.grace + c.lapsed)} sub={c.lapsed ? tt('admin.billing.are_past_their_grace_period', num(c.lapsed)) : tt('admin.billing.card_declined_in_the_grace')} />
      <Stat icon={UserShield01Icon} hue="violet" to="/admin/subscribers?show=manual" label={tt('admin.billing.roles_given_by_hand')} value={num(c.manual)} sub={tt('admin.billing.accounts_you_gave_a_role')} />
      <Stat icon={Invoice01Icon} hue="blue" to={b.events.failed ? '/admin/billing-events?failed=1' : '/admin/billing-events'} label={tt('admin.billing.payment_events_30_days')} value={num(b.events.month)} tone={b.events.failed ? 'bad' : undefined} sub={b.events.failed ? tt('admin.billing.could_not_be_applied', num(b.events.failed)) : b.events.last ? tt('admin.billing.last_one', ago(b.events.last)) : tt('admin.billing.no_events_yet')} />
    </StatRow>} />
  </Page>;
}

/** Polar's figures for the products roles give, the last six months: a tab of the Polar page. */
function Metrics() {
  const { data: m, err, load } = usePoll<{ currency: string; periods: { at: string; mrr: number; active: number; revenue: number; added: number; canceled: number }[]; totals: { revenue: number } }>(() => api('/admin/billing/metrics'), 0);
  const month = (d: string) => new Date(d).toLocaleDateString(locale, { month: 'short', year: '2-digit', timeZone: 'UTC' });
  if (!m) return <Card flush>{err ? <Failed why={say(err)} retry={load} /> : <Loading n={2} />}</Card>;
  const last = m.periods.at(-1), max = Math.max(1, ...m.periods.map((p) => p.mrr));
  return <div className="space-y-4">
    <StatRow cols={4}>{([[tt('admin.billing.monthly_recurring_revenue'), money(last?.mrr ?? 0, m.currency)], [tt('admin.billing.active_subscriptions'), num(last?.active ?? 0)], [tt('common.revenue_this_month'), money(last?.revenue ?? 0, m.currency)], [tt('admin.billing.revenue_in_six_months'), money(m.totals.revenue ?? 0, m.currency)]] as [string, string][])
      .map(([k, v]) => <Stat key={k} label={k} value={v} />)}</StatRow>
    <Card title={tt('admin.billing.by_month')} desc={tt('admin.billing.polars_figures_for_the_products')} side={<Button size="sm" variant="outline" onClick={load}>{tt('common.refresh')}</Button>}>
      <Table label={tt('admin.billing.by_month')} head={[[tt('common.month')], [tt('admin.billing.recurring_revenue')], [tt('common.new'), 'text-right'], [tt('common.canceled'), 'text-right']]}>
        {m.periods.map((p, i) => <Tr key={p.at}><Td className="w-24">{month(p.at)}</Td><Td><span className="flex items-center gap-3"><span className="h-2 overflow-hidden rounded-full bg-[var(--soft)]" style={{ width: '60%' }}><motion.span className="block h-full rounded-full bg-brand" initial={{ width: 0 }} animate={{ width: `${Math.max(2, (p.mrr / max) * 100)}%` }} transition={{ duration: 0.6, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }} /></span><span className="tabular-nums">{money(p.mrr, m.currency)}</span></span></Td><Td className="text-right tabular-nums">{num(p.added)}</Td><Td className="text-right tabular-nums">{num(p.canceled)}</Td></Tr>)}</Table>
    </Card></div>;
}

const Muted = ({ children }: { children: React.ReactNode }) => <p className="max-w-[70ch] text-[13px] leading-relaxed text-[var(--muted)]">{children}</p>;
/** One part of the connection: an icon tile, what it is, whether it is done, and its controls. */
function Section({ id, icon, title, desc, done, wait, children }: { id: string; icon: any; title: string; desc: string; done: boolean; wait?: string; children: React.ReactNode }) {
  return <section id={`polar-${id}`} className="a-card scroll-mt-6 p-6">
    <div className="flex flex-wrap items-start gap-4"><span className={cn('grid size-11 shrink-0 place-items-center rounded-[14px] transition-colors duration-300', done ? 'bg-emerald-500/12 text-emerald-400' : 'bg-[var(--soft)] text-[var(--muted)]')}><Icon icon={icon} size={20} /></span>
      <div className="min-w-0 flex-1 basis-60"><h2 className="text-[15px] font-[600] leading-6">{title}</h2><p className="mt-0.5 max-w-[70ch] text-[13px] leading-relaxed text-[var(--muted)]">{desc}</p></div>
      <Tag tone={done ? 'ok' : 'warn'}>{done ? tt('common.ok') : wait ?? tt('common.pending')}</Tag></div>
    <div className="mt-5 space-y-4 sm:pl-[60px]">{children}</div></section>;
}
/** A line saying a value is set, where it came from, and a way to take it off the panel. */
const Saved = ({ label, hint, from, saved, onDrop }: { label: string; hint?: string | null; from: Src; saved: Saved; onDrop?: () => void }) =>
  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[14px] bg-[var(--hover)] px-3.5 py-2.5 text-[13px]">
    <span className="size-2 shrink-0 rounded-full bg-emerald-400" /><span className="font-[500]">{label}</span>{hint && <code className="rounded-[8px] bg-[var(--hover)] px-1.5 py-0.5 text-[12px]">{hint}</code>}
    <span className="flex-1 text-[var(--muted)]">{source(from, saved)}</span>
    {from === 'panel' && onDrop && <button type="button" className="inline-flex h-8 items-center gap-1.5 rounded-[10px] px-2.5 text-[12.5px] text-[var(--muted)] transition-colors hover:bg-[var(--red-soft)] hover:text-[var(--red)]" onClick={onDrop}><Icon icon={Delete02Icon} size={14} />{tt('admin.billing.remove_from_panel')}</button>}</div>;
/** A short help text that opens in place. */
function More({ label, open: start = false, children }: { label: string; open?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(start);
  return <div><button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="inline-flex items-center gap-1 text-[13px] font-[500] text-[var(--accent)] hover:underline">{label}<Icon icon={ArrowDown01Icon} size={14} className={cn('transition-transform duration-200', open && 'rotate-180')} /></button>
    <AutoHeight>{open && <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }} className="pt-2">{children}</motion.div>}</AutoHeight></div>;
}

function Secret({ placeholder, onSave, busy }: { placeholder: string; onSave: (v: string) => Promise<boolean>; busy?: boolean }) {
  const [v, setV] = useState(''); const [saving, setSaving] = useState(false);
  return <form className="flex max-w-2xl gap-2" onSubmit={async (e) => { e.preventDefault(); if (!v.trim()) return; setSaving(true); if (await onSave(v.trim())) setV(''); setSaving(false); }}>
    <Input type="password" autoComplete="off" spellCheck={false} className="h-10 font-mono text-[13px]" placeholder={placeholder} value={v} onChange={(e) => setV(e.target.value)} aria-label={placeholder} /><Button disabled={!v.trim() || saving || busy}>{tt('common.save')}</Button></form>;
}

/** What the token may do here, one line per permission that matters, with what is missing because of it. */
const PERMS: [string, string][] = [['checkouts:write', tt('admin.billing.buying_a_role')], ['customer_sessions:write', tt('admin.billing.subscribers_managing_their_cards_and')], ['subscriptions:write', tt('admin.billing.subscribers_cancelling_and_changing_plans')], ['orders:read', tt('admin.billing.subscribers_payment_history_and_invoices')], ['customers:read', tt('admin.billing.subscribers_saved_cards')],
  ['products:read', tt('admin.billing.product_list')], ['products:write', tt('admin.billing.creating_products_here')], ['webhooks:read', tt('admin.billing.webhook_check')], ['webhooks:write', tt('admin.billing.connecting_the_webhook_automatically')], ['metrics:read', tt('admin.billing.revenue_page')], ['organizations:read', tt('admin.billing.organization_name')]];
function Perms({ s }: { s: Scopes }) {
  const miss = PERMS.filter(([k]) => s[k] === false); const [open, setOpen] = useState(miss.length > 0);
  return <div className="rounded-[16px] bg-[var(--hover)] p-1">
    <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex h-10 w-full items-center gap-2.5 rounded-[12px] px-3 text-left text-[13px] transition-colors hover:bg-[var(--hover)]">
      <Icon icon={miss.length ? Alert02Icon : CheckmarkCircle02Icon} size={17} className={miss.length ? 'text-amber-400' : 'text-emerald-400'} />
      <span className="flex-1 font-[500]">{miss.length ? tt('admin.billing.the_token_is_missing_permissions', miss.length) : tt('admin.billing.the_token_has_every_permission')}</span>
      <span className="text-[12px] tabular-nums text-[var(--muted)]">{PERMS.length - miss.length}/{PERMS.length}</span>
      <Icon icon={ArrowDown01Icon} size={16} className={cn('text-[var(--muted)] transition-transform duration-200', open && 'rotate-180')} /></button>
    <AutoHeight>{open && <div className="grid gap-1 p-2 pt-1 sm:grid-cols-2">{PERMS.map(([k, what], i) => <motion.div key={k} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.02 }}
      className="flex min-w-0 items-center gap-2.5 rounded-[12px] bg-[var(--hover)] px-3 py-2"><Icon icon={s[k] ? CheckmarkCircle02Icon : Cancel01Icon} size={15} className={cn('shrink-0', s[k] ? 'text-emerald-400' : 'text-[var(--red)]')} />
      <span className="min-w-0 flex-1"><span className={cn('block truncate text-[12.5px]', !s[k] && 'font-[600]')}>{what}</span><code className="block truncate text-[11px] text-[var(--muted)]">{k}</code></span></motion.div>)}
      {miss.length > 0 && <p className="px-1 pt-1 text-[12.5px] text-[var(--muted)] sm:col-span-2">{tt('admin.billing.buttons_that_need_missing_permissions')}</p>}</div>}</AutoHeight></div>;
}

function Plain({ placeholder, onSave }: { placeholder: string; onSave: (v: string) => Promise<boolean> }) {
  const [v, setV] = useState(''); const [saving, setSaving] = useState(false);
  return <form className="flex max-w-2xl gap-2" onSubmit={async (e) => { e.preventDefault(); if (!v.trim()) return; setSaving(true); if (await onSave(v.trim())) setV(''); setSaving(false); }}>
    <Input spellCheck={false} className="h-10 font-mono text-[13px]" placeholder={placeholder} aria-label={placeholder} value={v} onChange={(e) => setV(e.target.value)} /><Button disabled={!v.trim() || saving}>{tt('common.save')}</Button></form>;
}

function Setup({ b, reload, stats }: { b: B; reload: () => void; stats: React.ReactNode }) {
  const [checks, setChecks] = useState<{ key: string; ok: boolean; text: string }[] | null>(null); const [checking, setChecking] = useState(false); const [hooking, setHooking] = useState(false);
  const after = () => { setChecks(null); reload(); };
  const server = async (s: 'sandbox' | 'production') => {
    if (s === (b.sandbox ? 'sandbox' : 'production')) return;
    if (s === 'production' && !(await confirmAsk({ title: tt('admin.billing.switch_to_the_live_environment'), description: tt('admin.billing.from_now_on_real_cards'), confirm: tt('admin.billing.go_live') }))) return;
    if (await save({ server: s }, s === 'production' ? tt('admin.billing.switched_to_live') : tt('admin.billing.switched_to_test'))) after();
  };
  const test = async () => { setChecking(true); setChecks(null); try { setChecks((await api<{ results: any[] }>('/admin/billing/check', { method: 'POST' })).results); reload(); } catch (e) { toast.error(say((e as Error).message)); } setChecking(false); };
  const hook = async () => { const fresh = b.webhookSecret.set;
    if (fresh && !(await confirmAsk({ title: tt('admin.billing.recreate_the_webhook'), description: tt('admin.billing.the_webhook_in_polar_is'), confirm: tt('admin.billing.recreate') }))) return;
    setHooking(true); try { const r = await api<{ made: boolean }>(`/admin/billing/webhook${fresh ? '?fresh=1' : ''}`, { method: 'POST' }); toast.success(r.made ? tt('admin.billing.webhook_created_in_polar_and') : tt('admin.billing.existing_webhook_connected')); after(); } catch (e) { toast.error(say((e as Error).message)); } setHooking(false); };
  const drop = async (k: 'token' | 'webhookSecret' | 'productId', what: string) => { if (await confirmAsk({ title: tt('admin.billing.remove_from_the_panel', what), description: tt('admin.billing.if_the_env_file_has'), confirm: tt('common.delete'), danger: true }) && (await save({ [k]: null }, tt('admin.billing.removed')))) after(); };
  const copy = () => navigator.clipboard.writeText(b.webhookUrl).then(() => toast.success(tt('common.copied')), () => toast.error(tt('common.couldnt_copy')));
  const linked = b.roles.some((r) => r.products.length), hookable = b.token.set && can(b, 'webhooks:write') && can(b, 'webhooks:read');
  const steps: [string, string, boolean][] = [['key', tt('common.access_token'), b.token.set], ['products', tt('admin.billing.products_and_roles'), linked], ['webhook', tt('common.webhook'), b.webhookSecret.set], ['live', tt('admin.billing.on_sale'), b.enabled]];
  const done = steps.filter((x) => x[2]).length, next = steps.find((x) => !x[2]);
  type Tab = 'overview' | 'metrics' | 'key' | 'webhook';
  const TABS: Tab[] = ['overview', 'metrics', 'key', 'webhook'], metrics = b.token.set && can(b, 'metrics:read');
  const q = useSearchParams().get('tab') as Tab | null, setQ = useSetQuery();
  const tab: Tab = q && TABS.includes(q) && (q !== 'metrics' || metrics) ? q : 'overview';
  const setTab = (t: Tab) => setQ(t === 'overview' ? {} : { tab: t });
  const router = useRouter();
  const go = (k: string) => k === 'products' ? router.push('/admin/products') : setTab(k === 'live' ? 'key' : (k as Tab));
  const dot = (ok: boolean) => ok ? '' : ' •';
  return <div className="space-y-4">
    <Pills<Tab> label={tt('admin.billing.polar_settings')} value={tab} onChange={setTab} options={[['overview', tt('common.overview')], ...(metrics ? [['metrics', tt('admin.billing.metrics')] as [Tab, string]] : []), ['key', tt('common.access_token') + dot(b.token.set)], ['webhook', tt('common.webhook') + dot(b.webhookSecret.set)]]} />
    <Fade k={tab}>
    {/* Where the setup stands, the environment, and the one check that tries it all */}
    {tab === 'overview' && <div className="space-y-4">{stats}<section className="a-card overflow-hidden p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="text-[17px] font-[600]">{tt('admin.billing.polar_connection')}</h2><Tag tone={b.enabled ? 'ok' : 'warn'}>{b.enabled ? tt('admin.billing.on_sale') : tt('admin.billing.not_set_up_yet')}</Tag></div>
          <p className="mt-1 max-w-[62ch] text-[13px] leading-relaxed text-[var(--muted)]"><Swap k={next?.[0] ?? 'done'}>{next ? tt('admin.billing.next_step_the_keys_you', next[1]) : tt('admin.billing.all_set_roles_can_be')}</Swap></p></div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={b.dashboard} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-[12px] bg-[var(--soft)] px-4 text-[13px] font-[550] transition-colors hover:bg-[color-mix(in_srgb,var(--fg)_11%,var(--bg))]"><PolarLogo size={15} />{tt('admin.billing.polar_dashboard')}<Icon icon={ArrowUpRight01Icon} size={14} className="text-[var(--muted)]" /></a>
          <Button disabled={checking || !b.token.set} onClick={test}>{checking ? <span className="size-4 animate-spin rounded-full border-2 border-current/30 border-t-current" /> : <Icon icon={FlashIcon} size={16} />}{checking ? tt('common.testing') : tt('common.test_connection')}</Button></div>
      </div>
      {/* the four steps, filling up as they are done */}
      <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">{steps.map(([k, label, ok], i) => <button key={k} type="button" onClick={() => go(k)} className="group rounded-[14px] p-2 text-left transition-colors hover:bg-[var(--hover)]">
        <div className="h-1.5 overflow-hidden rounded-full bg-[var(--soft)]"><motion.div className="h-full rounded-full bg-emerald-400" initial={{ width: 0 }} animate={{ width: ok ? '100%' : '0%' }} transition={{ duration: 0.6, delay: i * 0.12, ease: [0.22, 1, 0.36, 1] }} /></div>
        <div className="mt-2.5 flex items-center gap-2"><span className={cn('grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-[600] tabular-nums transition-colors', ok ? 'bg-emerald-400/15 text-emerald-400' : 'bg-[var(--soft)] text-[var(--muted)]')}>{ok ? <Icon icon={Tick02Icon} size={12} /> : i + 1}</span>
          <span className={cn('truncate text-[13px] font-[500]', ok ? 'text-[var(--fg)]' : 'text-[var(--muted)] group-hover:text-[var(--fg)]')}>{label}</span></div></button>)}</div>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-[16px] bg-[var(--hover)] p-3 pl-4">
        <span className="text-[13px] font-[500]">{tt('admin.billing.environment')}</span>
        <Pills<'sandbox' | 'production'> label={tt('admin.billing.environment')} value={b.sandbox ? 'sandbox' : 'production'} onChange={server} options={[['sandbox', tt('admin.billing.test_sandbox')], ['production', tt('common.live')]]} />
        <p className="min-w-0 flex-1 basis-64 text-[12.5px] leading-relaxed text-[var(--muted)]"><Swap k={String(b.sandbox)}>{b.sandbox ? tt('admin.billing.no_money_is_taken_try') : tt('admin.billing.real_payments_are_taken_get')}</Swap></p></div>
      <AutoHeight>{checks && <div role="status" className="mt-4 grid gap-1.5">{checks.map((c, i) => <motion.p key={c.key} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.06 }}
        className={cn('flex items-start gap-2.5 rounded-[12px] px-3.5 py-2.5 text-[13px]', c.ok ? 'bg-emerald-500/[.07]' : 'bg-[var(--red-soft)]')}><Icon icon={c.ok ? CheckmarkCircle02Icon : Cancel01Icon} size={17} className={cn('mt-px shrink-0', c.ok ? 'text-emerald-400' : 'text-[var(--red)]')} /><span className="[overflow-wrap:anywhere]">{say(c.text)}</span></motion.p>)}</div>}</AutoHeight>
    </section></div>}
    {tab === 'metrics' && <Metrics />}
    {tab === 'key' && <Section id="key" icon={Key01Icon} title={tt('common.access_token')} desc={tt('admin.billing.the_organization_token_used_to')} done={b.token.set}>
      {b.token.set && <Saved label={tt('admin.billing.key_set')} hint={b.token.hint} from={b.token.from} saved={b.token.saved} onDrop={() => drop('token', tt('common.access_token'))} />}
      {b.scopes && <Perms s={b.scopes} />}
      <Secret placeholder={b.token.set ? tt('admin.billing.replace_with_a_new_token') : 'polar_oat_…'} onSave={async (v) => { const ok = await save({ token: v }, tt('admin.billing.token_saved')); if (ok) after(); return ok; }} />
      <More label={tt('admin.billing.where_do_i_get_the')}><ol className="max-w-[70ch] list-decimal space-y-1 pl-5 text-[13px] text-[var(--muted)]"><li>{tt('admin.billing.in_the_polar_dashboard_settings')}</li><li>{tt('admin.billing.choose_these_permissions_read_for')}</li><li>{tt('admin.billing.paste_the_new_key_here')}</li></ol></More>
    </Section>}
    {tab === 'webhook' && <Section id="webhook" icon={WebhookIcon} title={tt('common.webhook')} desc={tt('admin.billing.polar_notifies_this_address_when')} done={b.webhookSecret.set}>
      <div className="flex max-w-2xl items-center gap-2"><code className="flex h-10 min-w-0 flex-1 items-center truncate rounded-[12px] bg-[var(--field)] px-3.5 text-[13px]">{b.webhookUrl}</code><Button size="icon" variant="outline" aria-label={tt('admin.billing.copy_address')} onClick={copy}><Icon icon={Copy01Icon} size={16} /></Button></div>
      {!b.reachable && <p className="flex max-w-[70ch] items-start gap-2.5 rounded-[14px] bg-amber-500/[.08] px-3.5 py-3 text-[13px] text-amber-300"><Icon icon={Alert02Icon} size={17} className="mt-px shrink-0" />{tt('admin.billing.this_is_not_an_https')}</p>}
      {b.webhookSecret.set && <Saved label={tt('admin.billing.signing_secret_set')} from={b.webhookSecret.from} saved={b.webhookSecret.saved} onDrop={() => drop('webhookSecret', tt('admin.billing.signing_secret'))} />}
      {hookable ? <div className="flex flex-wrap items-center gap-3"><Button variant={b.webhookSecret.set ? 'outline' : 'primary'} disabled={hooking || !b.reachable} onClick={hook}><Icon icon={b.webhookSecret.set ? RefreshIcon : Link04Icon} size={16} />{hooking ? tt('admin.billing.connecting') : b.webhookSecret.set ? tt('admin.billing.sync_with_polar_again') : tt('admin.billing.connect_to_polar_automatically')}</Button>
        <span className="text-[12.5px] text-[var(--muted)]">{tt('admin.billing.or_create_it_in_polar')}</span></div>
        : b.token.set && <Muted>{tt('admin.billing.the_token_has_no_webhook')}</Muted>}
      <Secret placeholder={tt('admin.billing.signing_secret_webhook_secret')} onSave={async (v) => { const ok = await save({ webhookSecret: v }, tt('admin.billing.signing_secret_saved')); if (ok) after(); return ok; }} />
      <More label={b.webhookCustom ? tt('admin.billing.using_the_address_entered_in') : tt('admin.billing.use_another_address_for_example')} open={b.webhookCustom}><div className="space-y-2.5">
        <Muted>{tt('admin.billing.without_one_the_address_comes', b.defaultWebhookUrl)}</Muted>
        <Plain placeholder="https://…/api/billing/webhook" onSave={async (v) => { const ok = await save({ webhookUrl: v }, tt('admin.billing.webhook_address_saved')); if (ok) after(); return ok; }} />
        <div className="flex flex-wrap items-center gap-3">{b.webhookCustom && <Button size="sm" variant="ghost" onClick={async () => { if (await save({ webhookUrl: null }, tt('admin.billing.address_set_back_to_public'))) after(); }}>{tt('admin.billing.back_to_public_url')}</Button>}
          <span className="text-[12.5px] text-[var(--muted)]">{tt('admin.billing.after_changing_the_address_tell')}</span></div></div></More>
    </Section>}
    </Fade>
  </div>;
}

// ---------- Ürünler ----------
/** Polar's products and the roles each gives. Without a Polar connection it asks for one first. */
export function Products() {
  const { data: b, err, load } = usePoll<B>(() => api('/admin/billing'), 0);
  const desc = tt('admin.billing.for_each_polar_product_pick');
  if (!b) return <Page title={tt('common.products')} desc={desc}><Card flush>{err ? <Failed why={err} retry={load} /> : <Loading n={3} />}</Card></Page>;
  return <Page title={tt('common.products')} desc={desc} actions={b.token.set ? <Link href="/admin/billing" className="inline-flex h-10 items-center gap-2 rounded-[12px] bg-[var(--soft)] px-4 text-[13px] font-[550] transition-colors hover:bg-[color-mix(in_srgb,var(--fg)_11%,var(--bg))]"><PolarLogo size={15} />{b.sandbox ? tt('admin.billing.test_environment') : tt('admin.billing.live_environment')}</Link> : undefined}>
    <Fade k={b.token.set ? 'on' : 'off'}>{!b.token.set ? <section className="a-card flex flex-col items-center px-6 py-16 text-center">
        <motion.span initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', bounce: 0.3 }} className="grid size-16 place-items-center rounded-[20px] bg-[var(--soft)]"><PolarLogo size={30} /></motion.span>
        <h2 className="mt-5 text-[17px] font-[600]">{tt('admin.billing.connect_polar_first')}</h2>
        <p className="mt-1.5 max-w-[46ch] text-[13px] leading-relaxed text-[var(--muted)]">{tt('admin.billing.products_come_from_polar_once')}</p>
        <Link href="/admin/billing?tab=key" className="mt-6 inline-flex h-10 items-center gap-2 rounded-[12px] bg-[var(--fg)] px-5 text-[13px] font-[600] text-[var(--bg)] transition-transform active:scale-[.97]"><PolarLogo size={15} />{tt('admin.billing.connect_polar')}<Icon icon={ArrowRight01Icon} size={15} /></Link>
      </section>
      : !b.roles.length ? <Card><Link href="/admin/roles" className="text-[13px] font-[500] text-[var(--accent)] hover:underline">{tt('admin.billing.create_a_role_first')}</Link></Card>
        : can(b, 'products:read') ? <ProductRoles key={`${b.sandbox}${b.token.hint}`} roles={b.roles} done={load} create={can(b, 'products:write')} /> : <Card><ManualLink roles={b.roles} done={load} /></Card>}</Fade>
  </Page>;
}

/** Give or stop giving one role with a product; other roles the product gives stay as they are. */
const linkTo = async (roles: RoleLink[], product: string, role: string, on = true) => {
  const r = roles.find((x) => x.id === role); if (!r) return false;
  try { await api(`/admin/roles/${role}`, { method: 'PATCH', json: { products: on ? [...new Set([...r.products, product])] : r.products.filter((x) => x !== product) } });
    toast.success(on ? tt('admin.billing.the_role_will_come_with', r.name) : tt('admin.billing.the_role_will_no_longer', r.name)); return true; } catch (e) { toast.error(say((e as Error).message)); return false; }
};
/** Polar's subscription products, each its own card: price, whether it is on sale, and the roles buying it gives
 *  (the first is the plan it is sold as, the rest come with it as extras). */
function ProductRoles({ roles, done, create }: { roles: RoleLink[]; done: () => void; create: boolean }) {
  const { data: list, err, load } = usePoll<Product[]>(() => api('/admin/billing/products'), 0); const [make, setMake] = useState(false); const [busy, setBusy] = useState('');
  if (err) return <Card><div role="alert" className="flex flex-wrap items-center gap-3 text-sm"><span className="text-[var(--red)]">{say(err)}</span><Button size="sm" variant="outline" onClick={load}>{tt('common.try_again')}</Button></div></Card>;
  if (!list) return <div className="grid gap-4 xl:grid-cols-2">{[0, 1].map((i) => <div key={i} className="a-card h-56 animate-pulse" />)}</div>;
  const gone = roles.flatMap((r) => r.products.filter((p) => !list.some((x) => x.id === p)).map((p) => [r, p] as const));
  const flip = async (product: string, role: string, on: boolean) => { setBusy(`${product}:${role}`); if (await linkTo(roles, product, role, on)) done(); setBusy(''); };
  const sell = async (p: Product, on: boolean) => { setBusy(`${p.id}:sale`); try { await api(`/admin/billing/products/${p.id}/listed`, { method: 'PUT', json: { on } }); toast.success(on ? tt('admin.billing.is_on_sale', p.name) : tt('admin.billing.taken_off_sale', p.name)); load(); done(); } catch (e) { toast.error(say((e as Error).message)); } setBusy(''); };
  const onSale = list.filter((p) => p.listed !== false && roles.some((r) => r.products.includes(p.id))).length;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-[13px] text-[var(--muted)]"><span className="font-[600] tabular-nums text-[var(--fg)]">{num(list.length)}</span> {tt('admin.billing.product')} · <span className="font-[600] tabular-nums text-[var(--fg)]">{num(onSale)}</span> {tt('admin.billing.on_sale_2')}</p>
      <div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="ghost" onClick={load}><Icon icon={RefreshIcon} size={15} />{tt('common.refresh')}</Button>{create && <Button size="sm" variant="primary" onClick={() => setMake(true)}><Icon icon={Add01Icon} size={15} />{tt('admin.billing.new_product')}</Button>}</div></div>
    {gone.length > 0 && <p className="flex items-start gap-2.5 rounded-[16px] bg-amber-500/[.08] px-4 py-3 text-[13px] text-amber-300"><Icon icon={Alert02Icon} size={17} className="mt-px shrink-0" />{tt('admin.billing.products_no_longer_on_sale', gone.map(([r, p]) => `${r.name} (${p.slice(0, 8)}…)`).join(', '))}</p>}
    {list.length ? <div className="grid gap-4 xl:grid-cols-2">{list.map((p, i) => { const given = roles.filter((x) => x.products.includes(p.id)), listed = p.listed !== false, live = listed && given.length > 0;
      return <motion.section key={p.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.3, ease: [0.22, 1, 0.36, 1] }} className="a-card flex flex-col p-7">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="truncate text-[16px] font-[600]">{p.name}</h2><Tag tone={live ? 'ok' : listed ? 'warn' : 'off'}>{live ? tt('common.on_sale') : listed ? tt('admin.billing.role_pending') : tt('admin.billing.not_on_sale')}</Tag></div>
            <p className="mt-3 flex items-baseline gap-1.5"><span className="text-[30px] font-[650] leading-none tracking-tight tabular-nums">{p.price ? money(p.price.amount, p.price.currency) : '—'}</span><span className="text-[13px] text-[var(--muted)]">{p.interval === 'year' ? tt('admin.billing.year') : p.interval === 'month' ? tt('admin.billing.month') : p.other ? tt('admin.billing.price_type', p.other) : ''}</span></p></div>
          <label className="flex shrink-0 cursor-pointer items-center gap-2.5 rounded-[12px] bg-[var(--hover)] py-2 pl-3 pr-2 text-[12.5px] font-[500]"><span className="text-[var(--muted)]">{tt('admin.billing.on_sale')}</span><Switch checked={listed} disabled={busy === `${p.id}:sale`} onCheckedChange={(on) => sell(p, on)} aria-label={tt('admin.billing.on_sale_3', p.name)} /></label>
        </div>
        <div className="mt-7"><p className="mb-2.5 text-[12px] font-[500] text-[var(--muted)]">{tt('admin.billing.the_buyer_gets_these_roles')}</p>
          <div role="group" aria-label={tt('admin.billing.which_roles_can_give', p.name)} className="flex flex-wrap gap-2">{roles.map((x) => { const on = given.some((g) => g.id === x.id), main = given[0]?.id === x.id;
            return <button key={x.id} type="button" aria-pressed={on} disabled={busy === `${p.id}:${x.id}`} onClick={() => flip(p.id, x.id, !on)}
              className={cn('relative inline-flex h-10 items-center gap-2 rounded-[12px] px-3.5 text-[13px] font-[500] transition-[background-color,color,transform] duration-150 active:scale-[.97] disabled:opacity-60', on ? 'bg-[color-mix(in_srgb,var(--fg)_13%,transparent)] text-[var(--fg)]' : 'bg-[var(--hover)] text-[var(--muted)] hover:text-[var(--fg)]')}>
              <AnimatePresence initial={false}>{on && <motion.span key="tick" initial={{ width: 0, opacity: 0 }} animate={{ width: 'auto', opacity: 1 }} exit={{ width: 0, opacity: 0 }} transition={{ duration: 0.18 }} className="-mr-0.5 overflow-hidden"><Icon icon={Tick02Icon} size={14} /></motion.span>}</AnimatePresence>
              {x.badge && <Badge k={x.badge} size={15} />}{x.name}
              {on && <span className={cn('rounded-full px-1.5 text-[10.5px] font-[600] leading-[17px]', main ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'bg-[var(--hover)] text-[var(--muted)]')}>{main ? tt('admin.billing.plan') : tt('admin.billing.extra')}</span>}</button>; })}</div>
          {!given.length && <p className="mt-3 text-[12.5px] text-[var(--muted)]">{tt('admin.billing.a_product_isnt_sold_without')}</p>}</div>
        <div className="mt-auto flex items-center gap-2 pt-7 text-[12px] text-[var(--subtle)]"><code className="truncate">{p.id}</code><button type="button" aria-label={tt('admin.billing.copy_id')} onClick={() => navigator.clipboard.writeText(p.id).then(() => toast.success(tt('common.copied')))} className="grid size-7 shrink-0 place-items-center rounded-[8px] transition-colors hover:bg-[var(--hover)] hover:text-[var(--fg)]"><Icon icon={Copy01Icon} size={13} /></button></div>
      </motion.section>; })}</div>
      : <div className="a-card flex flex-col items-center px-6 py-16 text-center"><span className="grid size-14 place-items-center rounded-[18px] bg-[var(--soft)] text-[var(--muted)]"><Icon icon={PackageIcon} size={24} /></span><h2 className="mt-4 text-[15px] font-[600]">{tt('admin.billing.no_products_yet')}</h2>
        <p className="mt-1 max-w-[44ch] text-[13px] text-[var(--muted)]">{create ? tt('admin.billing.create_a_monthly_or_yearly') : tt('admin.billing.create_a_monthly_subscription_product')}</p></div>}
    {create && <NewProduct roles={roles} open={make} setOpen={setMake} done={() => { load(); done(); }} />}
  </div>;
}
/** Without products:read: the product id from Polar's dashboard, and the role it gives. */
function ManualLink({ roles, done }: { roles: RoleLink[]; done: () => void }) {
  const [role, setRole] = useState(roles[0]?.id ?? '');
  return <div className="space-y-2"><Muted>{tt('admin.billing.the_token_has_no_products')}</Muted>
    <Select className="w-full" aria-label={tt('common.role')} value={role} onChange={setRole} options={roles.map((r) => [r.id, r.name] as [string, string])} />
    <Plain placeholder={tt('admin.billing.product_id')} onSave={async (v) => { const ok = /^[0-9a-f-]{36}$/i.test(v.trim()) && (await linkTo(roles, v.trim(), role)); if (!ok) toast.error(tt('common.invalid_product_id')); else done(); return !!ok; }} />
    {roles.filter((r) => r.products.length).map((r) => <p key={r.id} className="flex flex-wrap items-center gap-2 text-sm"><RoleTag name={r.name} badge={r.badge} /><span className="font-mono text-[12.5px] text-[var(--muted)]">{r.products.join(', ')}</span></p>)}</div>;
}

function NewProduct({ roles, open, setOpen, done }: { roles: RoleLink[]; open: boolean; setOpen: (v: boolean) => void; done: () => void }) {
  const [f, setF] = useState({ name: roles[0]?.name ?? 'Premium', price: '5', currency: 'usd', interval: 'month', role: roles[0]?.id ?? '' }); const [busy, setBusy] = useState(false);
  const cents = Math.round(Number(f.price.replace(',', '.')) * 100), bad = !Number.isFinite(cents) || cents < 50 || f.name.trim().length < 3;
  const go = async (e: React.FormEvent) => { e.preventDefault(); if (bad) return; setBusy(true);
    try { await api('/admin/billing/products', { method: 'POST', json: { name: f.name.trim(), amount: cents, currency: f.currency, interval: f.interval, ...(f.role ? { role: f.role } : {}) } }); toast.success(f.role ? tt('admin.billing.product_created_in_polar_and') : tt('admin.billing.product_created_in_polar')); setOpen(false); done(); } catch (er) { toast.error(say((er as Error).message)); } setBusy(false); };
  return <Dialog open={open} onOpenChange={setOpen} title={tt('admin.billing.new_subscription_product')} description={tt('admin.billing.a_fixed_price_subscription_is')}>
    <form className="space-y-4" onSubmit={go}>
      <Field label={tt('admin.billing.role_the_buyer_gets')}><Select aria-label={tt('common.role')} className="w-full" value={f.role} onChange={(role) => setF({ ...f, role, name: roles.find((r) => r.id === role)?.name ?? f.name })} options={[...roles.map((r) => [r.id, r.name] as [string, string]), ['', tt('admin.billing.none_for_now')]]} /></Field>
      <Field label={tt('common.name')}><Input value={f.name} maxLength={64} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <div className="grid grid-cols-[1fr_auto] gap-3"><Field label={tt('admin.billing.price')}><Input inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} aria-invalid={bad} /></Field>
        <Field label={tt('admin.billing.currency')}><Select aria-label={tt('admin.billing.currency')} value={f.currency} onChange={(currency) => setF({ ...f, currency })} options={[['usd', 'USD'], ['eur', 'EUR']]} /></Field></div>
      <Field label={tt('admin.billing.renews')}><Pills<string> label={tt('admin.billing.renews')} value={f.interval} onChange={(interval) => setF({ ...f, interval })} options={[['month', tt('admin.billing.every_month')], ['year', tt('admin.billing.every_year')]]} /></Field>
      <p className="text-sm text-[var(--muted)]">{bad ? tt('admin.billing.enter_a_price_of_at') : tt('admin.billing.the_customer_pays', `${money(cents, f.currency)} / ${f.interval === 'year' ? tt('common.year') : tt('common.month_2')}`)}</p>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>{tt('common.cancel')}</Button><Button disabled={busy || bad}>{busy ? tt('common.creating') : tt('common.create')}</Button></div>
    </form></Dialog>;
}

// ---------- Aboneler ----------
type State = 'active' | 'canceling' | 'grace' | 'lapsed' | 'manual' | 'ended';
type Sub = { userId: string; name: string; email: string; image: string | null; state: State; status: string | null; roles: { id: string; name: string; color: string }[]; periodEnd: string | null; graceUntil: string | null; updatedAt: string; subscriptionId: string | null };
const STATE: Record<State, [string, Tone]> = { active: [tt('admin.billing.active'), 'ok'], canceling: [tt('admin.billing.ends_at_period_end'), 'warn'], grace: [tt('admin.billing.payment_due'), 'warn'], lapsed: [tt('common.payment_failed'), 'bad'], manual: [tt('admin.billing.given_by_hand'), 'brand'], ended: [tt('common.done'), 'off'] };
const GROUP: Record<string, State[]> = { all: [], active: ['active', 'canceling'], grace: ['grace', 'lapsed'], manual: ['manual'], ended: ['ended'] };
const subLine = (s: Sub) => s.state === 'active' && s.periodEnd ? tt('admin.billing.renews_2', day(s.periodEnd)) : s.state === 'canceling' && s.periodEnd ? tt('admin.billing.ends', day(s.periodEnd)) : s.state === 'grace' && s.graceUntil ? tt('admin.billing.the_role_lasts_until', when(s.graceUntil)) : s.state === 'lapsed' ? tt('admin.billing.role_lost_it_comes_back') : s.state === 'manual' && s.periodEnd ? tt('common.until', day(s.periodEnd)) : tt('admin.billing.last_change', ago(s.updatedAt));

export function Subscribers() {
  const qs = useSearchParams(); const setQs = useSetQuery(); const show = (qs.get('show') ?? 'all') in GROUP ? qs.get('show') ?? 'all' : 'all'; const [text, setText] = useState('');
  const { data, err, load } = usePoll<Sub[]>(() => api('/admin/billing/subscribers'), 30_000); const router = useRouter();
  const n = (g: string) => data?.filter((s) => !GROUP[g].length || GROUP[g].includes(s.state)).length;
  const q = text.trim().toLowerCase(), rows = useMemo(() => (data ?? []).filter((s) => (!GROUP[show].length || GROUP[show].includes(s.state)) && (!q || s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q))), [data, show, q]);
  return <Page title={tt('common.subscribers')} desc={tt('admin.billing.accounts_with_a_polar_subscription')}>
    <DataList label={tt('common.subscribers')} rows={data ? rows : null} err={err} retry={load} skeleton={6}
      tabs={<Pills<string> label={tt('admin.billing.subscriber_filter')} value={show} onChange={(v) => setQs(v === 'all' ? {} : { show: v })} options={[['all', tt('common.all'), n('all')], ['active', tt('admin.billing.active'), n('active')], ['grace', tt('admin.billing.payment_due_2'), n('grace')], ['manual', tt('admin.billing.set_by_hand'), n('manual')], ['ended', tt('admin.billing.ended'), n('ended')]]} />}
      bar={<SearchBox value={text} onChange={setText} label={tt('admin.billing.search_subscribers')} />}
      empty={q ? tt('admin.billing.no_subscriber_matches', text.trim()) : tt('admin.billing.no_subscriber_fits_this_filter')}
      head={[[tt('common.subscriber')], [tt('common.status')], [tt('common.roles'), 'max-lg:hidden'], [tt('common.subscription'), 'max-md:hidden text-right']]}
      row={(s) => <Tr key={`${s.userId}${s.subscriptionId ?? 'm'}`} go={() => router.push(`/admin/users/${s.userId}`)}>
        <Td><Link href={`/admin/users/${s.userId}`} className="flex min-w-0 items-center gap-2.5 outline-none focus-visible:underline"><Avatar src={s.image} name={s.name} size={28} /><span className="min-w-0"><span className="block truncate font-[600]">{s.name}</span><span className="block truncate text-[12px] text-[var(--muted)]">{s.email}</span></span></Link></Td>
        <Td><Tag tone={STATE[s.state][1]}>{STATE[s.state][0]}</Tag></Td>
        <Td className="max-lg:hidden"><span className="flex flex-wrap gap-1">{s.roles.length ? s.roles.map((r) => <RoleTag key={r.id} {...r} />) : <span className="text-[var(--subtle)]">–</span>}</span></Td>
        <Td className="whitespace-nowrap text-right text-[var(--muted)] max-md:hidden">{subLine(s)}</Td></Tr>} />
    {data && <p className="text-sm text-[var(--muted)]">{tt('admin.billing.accounts', num(rows.length))}</p>}
  </Page>;
}

// ---------- Ödeme olayları ----------
type Ev = { id: string; type: string | null; receivedAt: string; processedAt: string | null; error: string | null; status: string | null; amount: number | null; currency: string | null; userId: string | null; userName: string | null };
const TYPE: Record<string, string> = { 'subscription.created': tt('admin.billing.subscription_created'), 'subscription.active': tt('admin.billing.subscription_started'), 'subscription.updated': tt('admin.billing.subscription_updated'), 'subscription.canceled': tt('admin.billing.canceled_ends_at_period_end'),
  'subscription.uncanceled': tt('admin.billing.cancellation_undone'), 'subscription.revoked': tt('admin.billing.subscription_ended'), 'subscription.past_due': tt('common.payment_failed') };
export function BillingEvents() {
  const qs = useSearchParams(); const setQs = useSetQuery(); const failed = qs.get('failed') === '1';
  const [rows, setRows] = useState<Ev[] | null>(null); const [next, setNext] = useState<string | null>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState('');
  const url = (before?: string) => `/admin/billing/events?${new URLSearchParams({ ...(failed ? { failed: '1' } : {}), ...(before ? { before } : {}) })}`;
  const load = () => { setErr(''); setRows(null); api<{ items: Ev[]; next: string | null }>(url()).then((r) => { setRows(r.items); setNext(r.next); }).catch((e) => setErr(e.message)); };
  useEffect(load, [failed]);
  const more = async () => { setBusy('more'); try { const r = await api<{ items: Ev[]; next: string | null }>(url(next!)); setRows((o) => [...(o ?? []), ...r.items]); setNext(r.next); } catch (e) { toast.error(say((e as Error).message)); } setBusy(''); };
  const retry = async (id: string) => { setBusy(id); try { await api(`/admin/billing/events/${encodeURIComponent(id)}/retry`, { method: 'POST' }); toast.success(tt('admin.billing.event_applied')); load(); } catch (e) { toast.error(say((e as Error).message)); } setBusy(''); };
  return <Page title={tt('common.payment_events')} desc={tt('admin.billing.every_notification_from_polar_polar')}>
    <DataList label={tt('common.payment_events')} rows={rows} err={err} retry={load}
      tabs={<Pills<string> label={tt('admin.billing.event_filter')} value={failed ? 'failed' : 'all'} onChange={(v) => setQs(v === 'failed' ? { failed: '1' } : {})} options={[['all', tt('common.all')], ['failed', tt('admin.billing.failed_2')]]} />}
      empty={failed ? tt('admin.billing.no_failed_events') : tt('admin.billing.no_events_from_polar_yet')}
      head={[[tt('admin.billing.event')], [tt('common.status')], [tt('common.account'), 'max-md:hidden'], [tt('common.amount'), 'max-lg:hidden text-right'], [tt('common.time'), 'text-right'], ['', 'w-px']]}
      row={(e) => <Tr key={e.id}>
        <Td><span className="block font-[600]">{e.type ? TYPE[e.type] ?? e.type : tt('admin.billing.unknown_event')}</span>{e.error && !e.processedAt ? <span className="mt-0.5 block max-w-[46ch] text-[12px] text-[var(--red)] [overflow-wrap:anywhere]">{e.error}</span> : <span title={e.id} className="mt-0.5 block max-w-[30ch] truncate font-mono text-[11.5px] text-[var(--subtle)]">{e.id}</span>}</Td>
        <Td>{e.processedAt ? <Tag tone="ok">{tt('admin.billing.applied')}</Tag> : e.error ? <Tag tone="bad">{tt('admin.billing.failed')}</Tag> : <Tag tone="warn">{tt('common.pending')}</Tag>}</Td>
        <Td className="text-[var(--muted)] max-md:hidden">{e.userId ? e.userName ? <Link href={`/admin/users/${e.userId}`} className="text-[var(--fg)] hover:underline">{e.userName}</Link> : tt('common.a_deleted_account') : tt('admin.billing.matched_no_account')}{e.status && <span className="block text-[12px]">{e.status}</span>}</Td>
        <Td className="whitespace-nowrap text-right tabular-nums max-lg:hidden">{e.amount != null && e.currency ? money(e.amount, e.currency) : <span className="text-[var(--subtle)]">–</span>}</Td>
        <Td className="whitespace-nowrap text-right text-[var(--muted)]"><span title={when(e.receivedAt)}>{ago(e.receivedAt)}</span></Td>
        <Td className="text-right">{!e.processedAt && <Button size="sm" variant="outline" disabled={!!busy} onClick={() => retry(e.id)}>{busy === e.id ? tt('admin.billing.applying') : tt('admin.billing.apply_again')}</Button>}</Td></Tr>}
      footer={next && <div className="flex justify-center pb-2 pt-3"><Button variant="outline" size="sm" disabled={!!busy} onClick={more}>{tt('common.older')}</Button></div>} />
  </Page>;
}
