import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Alert02Icon, ArrowRight01Icon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import { percent, tt } from '@/i18n';
import { Button, Icon, Select } from '@/components/ui';
import { api } from '@/lib/utils';
import { FlowChart, MonthTable, type Fin } from './Finance';
import { money } from './Billing';
import { can, useMe } from '.';
import { StatRow, ago, BarChart, Card, Failed, gb, lasted, Line, LineChart, Loading, Meter, num, Page, Pills, Stat, Tag, usePoll } from './kit';


type View = 'all' | 'money' | 'activity' | 'ops';
/** Income against costs on the home page: this month's figures, six months as bars and as a table. */
function Money() {
  const { data: d, err, load } = usePoll<Fin>(() => api('/admin/finance'), 60_000);
  if (err) return <Card flush title={tt('common.income_and_costs')}><Failed why={err} retry={load} /></Card>;
  if (!d) return <Card flush title={tt('common.income_and_costs')}><Loading n={3} /></Card>;
  const c = d.currency, now = d.months[d.months.length - 1], prev = d.months[d.months.length - 2], net = now.net ?? -now.costs, pnet = prev ? prev.net ?? -prev.costs : 0;
  const more = <Link href="/admin/finance" className="inline-flex items-center gap-1 text-[13px] text-[var(--muted)] hover:text-[var(--fg)]">{tt('admin.overview.details')}<Icon icon={ArrowRight01Icon} size={15} /></Link>;
  return <div className="space-y-4">
    <StatRow cols={3}>
      <Stat to="/admin/finance" label={tt('common.revenue_this_month')} value={now.revenue === null ? '–' : money(now.revenue, c)} trend={now.revenue !== null && prev && prev.revenue !== null ? [now.revenue, prev.revenue] : undefined} sub={d.revenue ? tt('common.polar_gross') : tt('admin.overview.polar_metrics_unavailable')} />
      <Stat to="/admin/finance" label={tt('common.costs_this_month')} value={money(now.costs, c)} trend={prev ? [now.costs, prev.costs] : undefined} lowerIsBetter sub={tt('admin.overview.polar_fees_and_costs_entered')} />
      <Stat to="/admin/finance" label={tt('common.net_this_month')} value={money(net, c)} tone={net < 0 ? 'bad' : undefined} trend={prev ? [net, pnet] : undefined} sub={now.revenue ? tt('common.margin', `${Math.round((net / now.revenue) * 100)}%`) : tt('common.no_income')} />
    </StatRow>
    <div className="grid items-start gap-4 xl:grid-cols-5">
      <Card title={tt('common.income_and_costs')} desc={tt('common.last_6_months')} side={more} className="xl:col-span-3"><FlowChart months={d.months} cur={c} /></Card>
      <Card flush title={tt('common.monthly_table')} side={more} className="xl:col-span-2"><MonthTable d={d} compact /></Card>
    </div>
  </div>;
}

export function Overview() {
  const me = useMe(); const money_ = can(me, 'billing.view') || can(me, 'billing.manage');
  const { data: o, err, load } = usePoll<any>(() => api('/admin/overview'), 10_000); const [mailing, setMailing] = useState(false); const [range, setRange] = useState<7 | 14>(7); const [view, setView] = useState<View>('all');
  const { data: turn } = usePoll<any>(() => (me.super ? api('/admin/turn') : Promise.resolve(null)), 60_000, [!!me.super]);
  if (!o) return <Page title={tt('common.overview')}><Card flush>{err ? <Failed why={err} retry={load} /> : <Loading n={6} />}</Card></Page>;
  const miss: Record<string, string> = { name: tt('admin.overview.name_or_company_name'), address: tt('admin.overview.address'), email: tt('admin.overview.contact_email') };
  const slots = o.workers.filter((w: any) => w.enabled && w.health?.ok).reduce((a: number, w: any) => a + Math.min(w.maxSessions, w.health.max), 0);
  const dead = o.workers.filter((w: any) => w.enabled && !w.health?.ok);
  const todo = [
    turn?.check?.some((x: any) => x.state === 'secret') && [tt('admin.overview.turn_mismatch'), tt('admin.overview.turn_mismatch_desc'), '/admin/servers/turn'],
    o.openReports > 0 && [tt('common.reports_waiting_for_review', o.openReports), tt('admin.overview.public_rooms_that_users_reported'), '/admin/reports'],
    o.missing.length > 0 && [tt('admin.overview.legal_details_missing'), tt('admin.overview.the_privacy_page_has_to', o.missing.map((k: string) => miss[k]).join(', ')), '/admin/legal'],
    dead.length > 0 && [tt('admin.overview.a_server_isnt_responding'), dead.map((w: any) => w.id).join(', '), '/admin/servers'],
    !o.tor && [tt('admin.overview.shared_browsers_cant_reach_the'), tt('admin.overview.no_server_can_reach_the'), '/admin/servers'],
    o.billing?.failed > 0 && [tt('common.payment_events_could_not_be', o.billing.failed), tt('admin.overview.notifications_from_polar_could_not'), '/admin/billing-events?failed=1'],
    o.off.registration && [tt('admin.overview.new_sign_ups_are_off'), tt('admin.overview.nobody_can_open_a_new'), '/admin/access'],
    o.off.rooms && [tt('admin.overview.opening_new_rooms_is_off'), tt('admin.overview.only_admins_can_open_rooms'), '/admin/access'],
    o.off.browsers && [tt('admin.overview.new_browsers_are_off'), tt('admin.overview.sleeping_rooms_wont_open_open'), '/admin/access'],
  ].filter(Boolean) as [string, string, string][];
  const setup: [string, boolean, string, string][] = [
    [tt('admin.overview.email_sending'), o.setup.mail, tt('admin.overview.verification_and_password_reset_emails'), tt('admin.overview.off_password_reset_emails_arent')],
    [tt('admin.overview.stream_relay_server'), o.setup.turn, tt('admin.overview.people_on_restricted_networks_get'), tt('admin.overview.off_on_some_networks_the')],
    [tt('admin.overview.secure_connection_https'), o.setup.https, o.setup.url, tt('admin.overview.isnt_using_https_env_public', o.setup.url)],
    [tt('admin.overview.payments_polar'), !!o.billing?.enabled, o.billing?.sandbox ? tt('admin.overview.on_in_the_test_environment') : tt('admin.overview.products_linked_to_roles_are'), tt('admin.overview.not_set_up_optional_set')],
    [tt('admin.overview.sign_in_with_google'), o.setup.google, tt('admin.overview.shown_on_the_sign_in'), tt('admin.overview.off_optional_env_google_client')],
    [tt('admin.overview.sign_in_with_github'), o.setup.github, tt('admin.overview.shown_on_the_sign_in'), tt('admin.overview.off_optional_env_github_client')]];
  const testMail = async () => { setMailing(true); try { const st = await api<{ ok: boolean; text: string }[]>('/admin/mail/test', { method: 'POST' }); const bad = st.find((x) => !x.ok); if (bad) throw new Error(bad.text); toast.success(tt('admin.overview.test_email_sent_to_your')); } catch (e) { toast.error((e as Error).message); } setMailing(false); };
  const healthy = o.workers.filter((w: any) => w.enabled && w.health?.ok).length, enabled = o.workers.filter((w: any) => w.enabled).length;
  const sessions = o.days.sessions.slice(-range), users = o.days.users.slice(-range);
  const live = <Tag tone="ok">{tt('common.live')}</Tag>;
  return <Page title={tt('common.overview')} desc={err ? tt('admin.overview.couldnt_refresh_showing_the_last') : tt('admin.overview.follow_watch_activity_and_system')}
    actions={<Select aria-label={tt('admin.overview.chart_range')} value={String(range)} onChange={(v) => setRange(+v as 7 | 14)} className="h-10 min-w-0 rounded-full bg-[var(--soft)] text-[13px]" options={[['7', tt('admin.overview.last_7_days')], ['14', tt('admin.overview.last_14_days')]]} />}>
    <Pills<View> label={tt('common.screen')} value={view} onChange={setView} options={[['all', tt('common.all')], ...(money_ ? [['money', tt('common.income_and_costs')] as [View, string]] : []), ['activity', tt('admin.overview.activity')], ['ops', tt('admin.overview.operations')]]} />
    {(view === 'all' || view === 'activity') && <>
      <StatRow>
        <Stat to="/admin/users" label={tt('admin.overview.total_users')} value={num(o.users)} sub={tt('admin.overview.all_registered_accounts')} spark={users.map((x: any) => x.n)} />
        <Stat to="/admin/users" label={tt('admin.overview.new_users')} value={num(o.users7)} trend={[o.users7, o.usersPrev]} sub={tt('admin.overview.compared_to_the_previous_7')} spark={users.map((x: any) => x.n)} />
        <Stat to="/admin/history" label={tt('admin.overview.sessions_24h')} value={num(o.sessions24h)} trend={[o.sessions24h, o.sessionsPrev]} sub={tt('admin.overview.compared_to_the_previous_24')} spark={sessions.map((x: any) => x.n)} />
        <Stat to="/admin/sessions" label={tt('admin.overview.viewers')} value={num(o.viewers)} chip={live} sub={tt('admin.overview.in_rooms_right_now')} />
      </StatRow>
      <StatRow>
        <Stat to="/admin/rooms" label={tt('common.public_rooms')} value={num(o.roomsPublic)} sub={tt('common.open_right_now')} />
        <Stat to="/admin/rooms" label={tt('common.private_room')} value={num(o.roomsPrivate)} sub={tt('common.open_right_now')} />
        <Stat to="/admin/sessions" label={tt('admin.overview.live_browsers')} value={<>{num(o.live)}<span className="text-[20px] text-[var(--muted)]">/{num(slots)}</span></>} chip={live} sub={tt('admin.overview.open_total_capacity')} />
        <Stat to="/admin/servers" label={tt('admin.overview.healthy_servers')} value={<>{num(healthy)}<span className="text-[20px] text-[var(--muted)]">/{num(enabled)}</span></>} tone={healthy < enabled ? 'bad' : undefined} chip={<Tag tone={healthy < enabled ? 'bad' : 'ok'}>{healthy < enabled ? tt('admin.overview.problem') : tt('common.healthy')}</Tag>} sub={tt('admin.overview.enabled_servers')} />
      </StatRow>
      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <BarChart title={tt('common.sessions_2')} data={sessions} headline={tt('admin.overview.todays_sessions')} unit={(n) => tt('admin.overview.sessions', num(n))} />
        <LineChart title={tt('admin.overview.daily_activity')} series={[{ label: tt('common.sessions'), data: sessions, color: 'var(--chart)', unit: (n) => tt('admin.overview.sessions', num(n)) }, { label: tt('admin.overview.new_users'), data: users, color: 'var(--series-grey)', unit: (n) => tt('admin.overview.sign_ups', num(n)) }]} />
      </div></>}
    {money_ && (view === 'all' || view === 'money') && <Money />}
    {(view === 'all' || view === 'ops') && <>
    <div className="grid items-start gap-4 xl:grid-cols-3">
      <Card title={tt('admin.overview.needs_your_attention')} flush side={todo.length > 0 && <Tag tone="warn">{num(todo.length)}</Tag>}>{todo.length ? <div>{todo.map(([t, d, to]) => <Link key={t} href={to} className="flex items-start gap-3 border-t border-[var(--line)] px-6 py-4 transition-colors first:border-t-0 hover:bg-[var(--soft)]"><span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-amber-500/15 text-amber-300"><Icon icon={Alert02Icon} size={16} /></span><span className="min-w-0 flex-1"><span className="block text-[13px] font-medium">{t}</span><span className="mt-0.5 block text-[13px] text-[var(--muted)]">{d}</span></span><Icon icon={ArrowRight01Icon} size={16} className="mt-1 shrink-0 text-[var(--muted)]" /></Link>)}</div>
        : <div className="flex items-center gap-3 px-6 py-5"><span className="grid size-8 place-items-center rounded-full bg-[var(--green-soft)] text-[var(--green)]"><Icon icon={CheckmarkCircle02Icon} size={17} /></span><span className="text-[13px] text-[var(--muted)]">{tt('admin.overview.all_good')}</span></div>}</Card>
      <Card title={tt('admin.overview.system_status')} flush className="xl:col-span-2"><div>
        {([[tt('admin.overview.database'), o.postgres], [tt('admin.overview.in_memory_store'), o.redis], [tt('common.internet_exit'), o.tor]] as [string, boolean][]).map(([l, ok]) => <Line key={l}><span className="flex-1">{l}</span><Tag tone={ok ? 'ok' : 'bad'}>{ok ? tt('admin.overview.working') : tt('admin.overview.problem')}</Tag></Line>)}
        <Line><span className="flex-1">{tt('admin.overview.server_uptime')}</span><span className="tabular-nums text-[var(--muted)]">{lasted(Date.now() - o.upSince)}</span></Line>
        <Line><span className="flex-1">{tt('admin.overview.sessions_that_failed_7_days')}</span><span className="tabular-nums text-[var(--muted)]">{o.ended7 ? tt('admin.overview.text', num(o.failed7), num(o.ended7), percent(Math.round((o.failed7 / o.ended7) * 100))) : '0'}</span></Line>
        <Line><span className="flex-1">{tt('admin.overview.admins_banned_unverified')}</span><span className="tabular-nums text-[var(--muted)]">{num(o.admins)}, {num(o.banned)}, {num(o.unverified)}</span></Line>
      </div></Card>
    </div>
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Card title={tt('common.servers')} flush side={<Link href="/admin/servers" className="text-sm text-brand hover:underline">{tt('admin.overview.manage')}</Link>}><div>{o.workers.map((w: any) => { const h = w.health; return <Line key={w.id} className="block py-5"><div className="flex items-center justify-between gap-3"><span className="font-medium">{w.id}</span><Tag tone={!w.enabled ? 'off' : h?.ok ? 'ok' : 'bad'}>{!w.enabled ? tt('common.disabled') : h?.ok ? tt('common.healthy') : tt('common.no_response')}</Tag></div>
        {h ? <div className="mt-4 grid gap-4 sm:grid-cols-3"><Meter label={tt('common.sessions')} text={`${h.live} / ${h.max}`} part={h.live / h.max} /><Meter label={tt('common.processor')} text={percent(Math.round((h.load / h.cpus) * 100))} part={h.load / h.cpus} /><Meter label={tt('common.memory')} text={tt('admin.overview.free', gb(h.memFree))} part={1 - h.memFree / h.memTotal} /></div> : <p className="mt-2 text-sm text-[var(--muted)]">{w.lastSeenAt ? tt('admin.overview.last_response', ago(w.lastSeenAt)) : tt('common.never_responded')}</p>}</Line>; })}</div></Card>
    <Card title={tt('admin.overview.setup')} desc={tt('admin.overview.these_come_from_the_env')} flush side={o.setup.mail && <Button size="sm" variant="outline" disabled={mailing} onClick={testMail}>{tt('admin.overview.send_a_test_email')}</Button>}>
      <div>{setup.map(([l, ok, yes, no]) => <Line key={l}><div className="min-w-0 flex-1 basis-60"><p>{l}</p><p className="mt-0.5 text-sm text-[var(--muted)] [overflow-wrap:anywhere]">{ok ? yes : no}</p></div><Tag tone={ok ? 'ok' : 'off'}>{ok ? tt('common.ready') : tt('common.off')}</Tag></Line>)}</div></Card>
    </div>
    </>}
  </Page>;
}
