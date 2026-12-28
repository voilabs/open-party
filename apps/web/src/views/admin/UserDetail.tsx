"use client";
// One account, rebuilt: a header with who it is and a refresh for everything, then tabs. Roles are chips with their source and end date,
// and new ones come from an "Add role" picker that asks how long they last.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { toast } from 'sonner';
import { Popover as P } from 'radix-ui';
import { Add01Icon, ArrowUpRight01Icon, Cancel01Icon, Calendar03Icon, ComputerIcon, Copy01Icon, Delete02Icon, Logout03Icon, RefreshIcon, SmartPhone01Icon, SquareLock02Icon, Tick02Icon, UserBlock01Icon } from '@hugeicons/core-free-icons';
import { say, tt, loc } from '@/i18n';
import { confirmAsk } from '@/components/ask';
import { Avatar, Button, Dialog, Field, Icon, Input, Select } from '@/components/ui';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Fade } from '@/components/Motion';
import { authClient, useSession } from '@/lib/auth';
import { api, cn } from '@/lib/utils';
import { hours } from '@/lib/billing';
import { Badge, badgeOf } from '@/lib/badges';
import { Back, Card, Empty, Failed, Loading, Meter, Page, Pills, Tag, ago, day, num, usePoll, when } from './kit';
import { PERM_LABEL } from './Roles';
import { superOnly, type RoleRow } from './Settings';
import { can, useMe } from '.';

type Manual = { id: string; at: string; by: string | null; expiresAt: string | null; expired: boolean };
type Tab = 'general' | 'roles' | 'security' | 'rooms';
const PROVIDER: Record<string, string> = { credential: tt('admin.user_detail.email_and_password'), google: 'Google', github: 'GitHub' };
const mobile = (ua: string | null) => !!ua && /iPhone|iPad|Android|Mobile/.test(ua);
const device = (ua: string | null) => { if (!ua) return tt('common.unknown_device'); const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : ''; const o = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : ''; return [b, o].filter(Boolean).join(', ') || tt('common.unknown_device'); };
const until = (d: string | null) => (d ? new Date(`${d}T23:59:59`).toISOString() : null);
const plusDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

/** A role's badge on a small tinted tile, the way the roles list shows it. */
const RoleIcon = ({ r, size = 36 }: { r: Pick<RoleRow, 'badge'>; size?: number }) => { const b = badgeOf(r.badge);
  return <span className="grid shrink-0 place-items-center rounded-[10px]" style={{ width: size, height: size, background: b ? `${b.color}1f` : 'var(--hover)' }}>{b ? <Badge k={r.badge!} size={Math.round(size * 0.5)} /> : <Icon icon={SquareLock02Icon} size={Math.round(size * 0.42)} className="text-[var(--subtle)]" />}</span>; };

export function User() {
  const { id = '' } = useParams<{ id: string }>(); const router = useRouter(); const me = useSession().data?.user.id; const meP = useMe();
  const { data: u, err, load } = usePoll<any>(() => api(`/admin/users/${id}`), 60_000, [id]);
  const roles = usePoll<RoleRow[]>(() => api('/admin/roles'), 0);
  const [tab, setTab] = useState<Tab>('general'); const [busy, setBusy] = useState(false); const [spin, setSpin] = useState(false); const [at, setAt] = useState(0); const [ban, setBan] = useState<{ days: string; why: string } | null>(null);
  useEffect(() => { if (u) setAt(Date.now()); }, [u]);
  const [, tick] = useState(0); useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 15_000); return () => clearInterval(t); }, []);
  const refresh = async () => { setSpin(true); await Promise.all([load(), roles.load()]); setTimeout(() => setSpin(false), 400); };
  const back = <Back to="/admin/users" label={tt('common.users_2')} />;
  if (!u) return <Page back={back} title={tt('common.users')}><Card flush>{err ? <Failed why={err} retry={load} /> : <Loading />}</Card></Page>;
  const self = me === u.id;
  const act = async (p: () => Promise<any>, done: string) => { setBusy(true); try { const r = await p(); if (r?.error) throw new Error(say(r.error.message || '') || tt('common.that_didnt_work')); toast.success(done); return true; } catch (e) { toast.error(say((e as Error).message)); return false; } finally { setBusy(false); } };
  const held = (roles.data ?? []).filter((r) => !r.base && (u.roles?.manual.some((m: Manual) => m.id === r.id && !m.expired) || u.roles?.subscription.includes(r.id)));
  const copy = (t: string) => { void navigator.clipboard.writeText(t); toast.success(tt('common.copied')); };
  const tabs: [Tab, string, number?][] = [['general', tt('common.general')], ['roles', tt('common.roles'), held.length], ['security', tt('admin.user_detail.security'), u.sessions.length], ['rooms', tt('common.rooms'), u.rooms.length]];

  return <Page back={back} title={u.name} actions={<div className="flex items-center gap-2">
      <span className="hidden text-[12px] text-[var(--subtle)] sm:inline">{at ? tt('admin.user_detail.updated', ago(at)) : ''}</span>
      <Button variant="soft" size="sm" onClick={refresh} disabled={spin}><motion.span animate={{ rotate: spin ? 360 : 0 }} transition={spin ? { repeat: Infinity, duration: 0.8, ease: 'linear' } : { duration: 0 }} className="inline-flex"><Icon icon={RefreshIcon} size={15} /></motion.span>{tt('common.refresh')}</Button></div>}>
    <section className="a-card overflow-hidden">
      <div className="flex flex-wrap items-center gap-5 p-6">
        <div className="relative"><Avatar src={u.image} name={u.name} size={72} />{u.banned && <span title={tt('common.banned')} className="absolute -bottom-1 -right-1 grid size-7 place-items-center rounded-full bg-[var(--red)] text-white ring-4 ring-[var(--panel)]"><Icon icon={UserBlock01Icon} size={14} /></span>}</div>
        <div className="min-w-0 flex-1 basis-60">
          <div className="flex flex-wrap items-center gap-2"><h2 className="truncate text-[20px] font-[650] tracking-[-0.01em]">{u.name}</h2>{self && <Tag>{tt('admin.user_detail.this_is_you')}</Tag>}{u.banned && <Tag tone="bad">{tt('common.banned')}</Tag>}{!u.emailVerified && <Tag tone="warn">{tt('common.email_not_verified')}</Tag>}</div>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[var(--muted)]">
            <span>{u.username ? `@${u.username}` : tt('admin.user_detail.no_username')}</span><span className="text-[var(--line)]">•</span>
            <button type="button" onClick={() => copy(u.email)} className="group inline-flex items-center gap-1.5 hover:text-[var(--fg)]">{u.email}<Icon icon={Copy01Icon} size={13} className="opacity-0 transition-opacity group-hover:opacity-100" /></button></div>
          {held.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{held.map((r) => <span key={r.id} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[var(--soft)] pl-2 pr-3 text-[12.5px] font-[550]">{r.badge ? <Badge k={r.badge} size={14} /> : null}{loc(r.name)}</span>)}</div>}
        </div>
      </div>
      <dl className="grid grid-cols-2 border-t border-[var(--line)] sm:grid-cols-4">{[[tt('common.joined'), day(u.createdAt)], [tt('admin.user_detail.open_session'), num(u.sessions.length)], [tt('common.public_rooms'), num(u.rooms.length)], [tt('admin.user_detail.reports_sent'), num(u.reportsMade)]].map(([k, v], i) =>
        <div key={k} className={cn('px-6 py-4', i > 0 && 'sm:border-l border-[var(--line)]', i % 2 === 1 && 'border-l', i > 1 && 'border-t sm:border-t-0')}><dt className="text-[12px] text-[var(--muted)]">{k}</dt><dd className="metric mt-1 text-[17px] font-[600]">{v}</dd></div>)}</dl>
    </section>

    <div className="mt-6"><Pills value={tab} onChange={setTab} options={tabs} label={tt('common.section')} /></div>
    <Fade k={tab} className="mt-4">
      {tab === 'general' && <General u={u} />}
      {tab === 'roles' && <Roles u={u} list={roles.data} err={roles.err} reload={refresh} />}
      {tab === 'security' && <div className="space-y-4">
        <Card title={tt('admin.user_detail.open_sessions')} desc={tt('admin.user_detail.device_and_browser_ip_addresses')} side={can(meP, 'users.manage') && u.sessions.length > 0 ? <Button size="sm" variant="soft" disabled={busy} onClick={async () => { if (await confirmAsk({ title: tt('admin.user_detail.close_their_sessions'), description: self ? tt('admin.user_detail.you_will_be_signed_out') : tt('admin.user_detail.is_signed_out_on_every', u.email), confirm: tt('common.close') }) && await act(() => api(`/admin/users/${u.id}/sessions`, { method: 'DELETE' }), tt('admin.user_detail.sessions_closed'))) refresh(); }}><Icon icon={Logout03Icon} size={15} />{tt('common.turn_all_off')}</Button> : undefined} flush>
          <div className="p-1.5">{u.sessions.length ? u.sessions.map((s: any, i: number) => <div key={i} className="flex items-center gap-3 rounded-[14px] px-3.5 py-3">
            <span className="grid size-9 place-items-center rounded-[10px] bg-[var(--soft)] text-[var(--muted)]"><Icon icon={mobile(s.userAgent) ? SmartPhone01Icon : ComputerIcon} size={17} /></span>
            <div className="min-w-0 flex-1"><p className="text-[13.5px] font-[550]">{device(s.userAgent)}</p><p className="text-[12px] text-[var(--muted)]">{tt('common.last_active', ago(s.updatedAt))}</p></div></div>) : <Empty>{tt('admin.user_detail.not_signed_in_on_any')}</Empty>}</div></Card>
        {can(meP, 'users.manage') && <Card title={tt('admin.user_detail.ban')} desc={u.banned ? [u.banExpires ? tt('admin.user_detail.banned_until', when(u.banExpires)) : tt('admin.user_detail.banned_with_no_end_date'), u.banReason && tt('admin.user_detail.reason', u.banReason)].filter(Boolean).join(' ') : tt('admin.user_detail.a_banned_account_cant_sign')}
          side={u.banned ? <Button size="sm" variant="soft" disabled={busy} onClick={async () => { if (await act(() => api(`/admin/users/${u.id}/unban`, { method: 'POST' }), tt('common.ban_removed'))) refresh(); }}>{tt('common.unban')}</Button> : <Button size="sm" variant="soft" disabled={busy || self} onClick={() => setBan({ days: '7', why: '' })}><Icon icon={UserBlock01Icon} size={15} />{tt('common.ban')}</Button>} />}
        {meP.admin && <section className="a-card flex flex-wrap items-center gap-4 border-[color-mix(in_srgb,var(--red)_30%,transparent)] p-5"><div className="min-w-0 flex-1 basis-60"><p className="font-[600] text-[var(--red)]">{tt('common.delete_account')}</p><p className="mt-0.5 text-[13px] text-[var(--muted)]">{self ? tt('admin.user_detail.you_cant_delete_your_own') : tt('admin.user_detail.permanently_deletes_the_account_its')}</p></div>
          <Button size="sm" variant="danger" disabled={busy || self} onClick={async () => { if (await confirmAsk({ title: tt('common.delete_2', u.name), description: tt('admin.user_detail.permanently_deletes_with_its_rooms', u.email), confirm: tt('common.delete_account'), danger: true }) && await act(() => authClient.admin.removeUser({ userId: u.id }), tt('admin.user_detail.account_deleted'))) router.replace('/admin/users'); }}><Icon icon={Delete02Icon} size={15} />{tt('common.delete')}</Button></section>}
      </div>}
      {tab === 'rooms' && <Card title={tt('admin.user_detail.public_rooms')} desc={tt('admin.user_detail.their_private_rooms_arent_shown')} flush><div className="p-1.5">{u.rooms.length ? u.rooms.map((r: any) => <Link key={r.id} href={`/admin/rooms/${r.id}`} className="group flex items-center gap-3 rounded-[14px] px-3.5 py-3 transition-colors hover:bg-[var(--hover)]"><span className="min-w-0 flex-1 truncate text-[13.5px] font-[550]">{loc(r.name)}</span><span className="text-[12px] text-[var(--muted)]">{day(r.createdAt)}</span><Icon icon={ArrowUpRight01Icon} size={15} className="text-[var(--subtle)] transition-colors group-hover:text-[var(--fg)]" /></Link>) : <Empty>{tt('admin.user_detail.no_public_rooms')}</Empty>}</div></Card>}
    </Fade>

    <Dialog open={!!ban} onOpenChange={(v) => !v && setBan(null)} title={tt('common.ban_2', u.name)} description={tt('admin.user_detail.cant_sign_in_and_open')}>{ban && <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (await act(() => api(`/admin/users/${u.id}/ban`, { method: 'POST', json: { ...(ban.why.trim() ? { why: ban.why.trim() } : {}), ...(+ban.days ? { days: +ban.days } : {}) } }), tt('admin.user_detail.user_banned'))) { setBan(null); refresh(); } }}>
      <Field label={tt('common.duration')}><Select className="w-full" value={ban.days} onChange={(days) => setBan({ ...ban, days })} options={[['1', tt('common.1_day')], ['7', tt('common.7_days')], ['30', tt('common.30_days')], ['365', tt('admin.user_detail.1_year')], ['0', tt('common.no_expiry')]]} /></Field>
      <Field label={tt('admin.user_detail.reason_optional')} hint={tt('admin.user_detail.seen_by_admins')}><Input value={ban.why} maxLength={200} onChange={(e) => setBan({ ...ban, why: e.target.value })} /></Field>
      <Button variant="danger" className="w-full" disabled={busy}>{tt('common.ban')}</Button></form>}</Dialog>
  </Page>;
}

function General({ u }: { u: any }) {
  const b = u.billing, sub = b?.subscription, use = b?.usage;
  const subText = !sub ? tt('admin.user_detail.no_subscription') : sub.status === 'revoked' ? tt('admin.user_detail.subscription_ended') : sub.cancelAtPeriodEnd && sub.periodEnd ? tt('admin.user_detail.cancelled_ends_on', day(sub.periodEnd)) : sub.periodEnd ? tt('admin.user_detail.period_ends', sub.status, day(sub.periodEnd)) : sub.status;
  const rows: [string, React.ReactNode][] = [[tt('common.email'), u.email], [tt('admin.user_detail.email_verification'), u.emailVerified ? <span className="inline-flex items-center gap-1 text-[var(--green)]"><Icon icon={Tick02Icon} size={14} />{tt('common.verified')}</span> : tt('common.not_verified')], [tt('common.two_step_verification'), u.twoFactorEnabled ? <span className="inline-flex items-center gap-1 text-[var(--green)]"><Icon icon={Tick02Icon} size={14} />{tt('common.light')}</span> : tt('common.off')], [tt('admin.user_detail.sign_in_method'), u.signIn.map((p: string) => PROVIDER[p] ?? p).join(', ') || '–'], [tt('admin.user_detail.signed_up'), when(u.createdAt)],
    [tt('admin.user_detail.accepted_terms'), u.terms ? <>{tt('admin.user_detail.version', when(u.terms.at), u.terms.version)}{!u.termsCurrent && <span className="ml-2"><Tag tone="warn">{tt('admin.user_detail.older_version')}</Tag></span>}</> : tt('admin.user_detail.not_accepted_yet')], [tt('admin.user_detail.reports_about_their_rooms'), num(u.reportsAgainst)]];
  return <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <Card title={tt('common.account')} flush><dl className="divide-y divide-[var(--line)]">{rows.map(([k, v]) => <div key={k} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-3.5"><dt className="text-[13px] text-[var(--muted)]">{k}</dt><dd className="text-[13.5px] font-[500]">{v}</dd></div>)}</dl></Card>
    <div className="space-y-4">
      <Card title={tt('common.this_months_usage')}>{use ? <div className="space-y-5">
        <Meter label={tt('common.browser_time')} text={use.unlimitedTime ? tt('admin.user_detail.unlimited', hours(use.usedSeconds)) : `${hours(use.usedSeconds)} / ${hours(use.allowanceSeconds)}`} part={use.unlimitedTime ? 0 : use.usedSeconds / Math.max(1, use.allowanceSeconds)} />
        <Meter label={tt('common.open_browsers')} text={use.unlimitedBrowsers ? `${use.browsers} / ∞` : `${use.browsers} / ${use.maxBrowsers}`} part={use.unlimitedBrowsers ? 0 : use.browsers / Math.max(1, use.maxBrowsers)} /></div> : <p className="text-[13px] text-[var(--muted)]">{tt('admin.user_detail.no_usage_data')}</p>}</Card>
      <Card title={tt('common.subscription')}><p className="text-[13.5px]">{subText}</p></Card>
    </div></div>;
}

/** The roles this account holds as rows, and a picker to give another with an end date. */
function Roles({ u, list, err, reload }: { u: any; list: RoleRow[] | null; err: string; reload: () => void }) {
  const me = useMe(); const [busy, setBusy] = useState(false);
  const manual: Manual[] = u.roles?.manual ?? [], subs: string[] = u.roles?.subscription ?? [];
  const mine = useMemo(() => manual.filter((m) => !m.expired), [manual]);
  const lockedFor = (r: RoleRow) => !me.admin || (superOnly(r) && !me.super);
  const put = async (next: { id: string; expiresAt?: string | null }[], done: string) => { setBusy(true); try { await api(`/admin/users/${u.id}/roles`, { method: 'PUT', json: { roles: next } }); toast.success(done); reload(); return true; } catch (e) { toast.error(say((e as Error).message)); return false; } finally { setBusy(false); } };
  const keep = () => mine.map((x) => ({ id: x.id, expiresAt: x.expiresAt }));
  if (err) return <Card flush><Failed why={err} retry={reload} /></Card>;
  if (!list) return <Card flush><Loading n={3} /></Card>;
  const rows = list.filter((r) => mine.some((m) => m.id === r.id) || subs.includes(r.id));
  const free = list.filter((r) => !rows.includes(r) && !lockedFor(r));
  const staff = [...new Set(list.filter((r) => mine.some((m) => m.id === r.id)).flatMap((r) => r.perms ?? []))];
  const full = u.role === 'admin';
  return <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
    <Card title={tt('admin.user_detail.roles')} desc={tt('admin.user_detail.roles_given_by_hand_are')} side={me.admin ? <AddRole roles={free} busy={busy} onAdd={(id, exp) => put([...keep(), { id, expiresAt: exp }], tt('admin.user_detail.role_given'))} /> : undefined} flush>
      <div className="p-1.5"><AnimatePresence initial={false}>{rows.map((r) => { const m = mine.find((x) => x.id === r.id), sub = subs.includes(r.id), locked = lockedFor(r);
        return <motion.div key={r.id} layout initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.18 }} className="flex flex-wrap items-center gap-3 rounded-[14px] px-3.5 py-3 transition-colors hover:bg-[var(--hover)]">
          <RoleIcon r={r} />
          <div className="min-w-0 flex-1 basis-40"><p className="flex items-center gap-2 text-[13.5px] font-[600]">{loc(r.name)}{r.system && <Tag tone="brand">{tt('admin.user_detail.system')}</Tag>}</p>
            <p className="mt-0.5 text-[12px] text-[var(--muted)]">{[sub && tt('admin.user_detail.from_your_subscription'), m && (m.expiresAt ? tt('common.until', day(m.expiresAt)) : tt('common.no_expiry')), m?.by && tt('admin.user_detail.given_by', m.by)].filter(Boolean).join(' · ')}</p></div>
          {m && !locked && r.system !== 'superadmin' && <Expiry value={m.expiresAt} disabled={busy} onChange={(exp) => put(mine.map((x) => ({ id: x.id, expiresAt: x.id === r.id ? exp : x.expiresAt })), tt('admin.user_detail.end_date_updated'))} />}
          {m && !locked && <button type="button" disabled={busy} aria-label={tt('admin.user_detail.take_the_role', loc(r.name))} title={tt('admin.user_detail.take_role')} onClick={async () => { if (r.base && !(await confirmAsk({ title: tt('admin.user_detail.take_the_user_role'), description: tt('admin.user_detail.an_account_with_no_roles'), confirm: tt('admin.user_detail.take_role'), danger: true }))) return; await put(mine.filter((x) => x.id !== r.id).map((x) => ({ id: x.id, expiresAt: x.expiresAt })), tt('admin.user_detail.role_taken')); }}
            className="grid size-8 place-items-center rounded-[10px] text-[var(--muted)] transition-colors hover:bg-[var(--red-soft)] hover:text-[var(--red)] disabled:opacity-50"><Icon icon={Cancel01Icon} size={15} /></button>}
          {(locked || (sub && !m)) && <Icon icon={SquareLock02Icon} size={15} className="mx-2 text-[var(--subtle)]" />}
        </motion.div>; })}</AnimatePresence>
        {!rows.length && <Empty>{tt('admin.user_detail.no_roles_cant_open_or')}</Empty>}</div></Card>
    <Card title={tt('common.panel_permissions')}>{full ? <p className="text-[13px] text-[var(--muted)]">{tt('common.full_admin_can_do_everything')}</p>
      : staff.length ? <div className="flex flex-wrap gap-1.5">{staff.map((p) => <Tag key={p} tone="warn">{PERM_LABEL[p] ?? p}</Tag>)}</div>
      : <p className="text-[13px] text-[var(--muted)]">{tt('common.none_give_a_role_with')}</p>}
      {!me.super && <p className="mt-4 border-t border-[var(--line)] pt-4 text-[12px] text-[var(--subtle)]">{tt('admin.user_detail.only_a_super_admin_can')}</p>}</Card>
  </div>;
}

const DURATIONS: [string, string][] = [['0', tt('common.no_expiry')], ['7', tt('common.7_days')], ['30', tt('common.30_days')], ['90', tt('admin.user_detail.3_months')], ['365', tt('admin.user_detail.1_year')], ['custom', tt('admin.user_detail.pick_a_date')]];
/** "Add role": search a role, then say how long it lasts. */
function AddRole({ roles, busy, onAdd }: { roles: RoleRow[]; busy: boolean; onAdd: (id: string, expiresAt: string | null) => Promise<boolean> }) {
  const [open, setOpen] = useState(false); const [pick, setPick] = useState<RoleRow | null>(null); const [dur, setDur] = useState('0'); const [date, setDate] = useState(plusDays(30));
  useEffect(() => { if (!open) { setPick(null); setDur('0'); } }, [open]);
  const forGood = pick?.system === 'superadmin';   // a Süper Admin has no end date
  const exp = forGood || dur === '0' ? null : dur === 'custom' ? until(date) : until(plusDays(+dur));
  return <P.Root open={open} onOpenChange={setOpen}>
    <P.Trigger asChild><Button size="sm" disabled={busy || !roles.length}><Icon icon={Add01Icon} size={15} />{tt('admin.user_detail.give_roles')}</Button></P.Trigger>
    <P.Content align="end" sideOffset={8} className="z-[90] w-[340px] overflow-hidden rounded-[18px] border-0 bg-[var(--pop)] p-0 text-[var(--fg)] shadow-[0_20px_50px_-12px_rgba(0,0,0,.5)] data-[state=open]:animate-[op-pop-in_.2s_cubic-bezier(.22,1,.36,1)]">
      <AnimatePresence mode="wait" initial={false}>{!pick ? <motion.div key="list" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.15 }}>
        <Command><CommandInput placeholder={tt('common.search_roles')} /><CommandList className="max-h-72"><CommandEmpty>{tt('admin.user_detail.no_other_roles_to_give')}</CommandEmpty>
          <CommandGroup>{roles.map((r) => <CommandItem key={r.id} value={loc(r.name)} onSelect={() => setPick(r)} className="gap-3 py-2"><RoleIcon r={r} size={30} /><span className="min-w-0 flex-1"><span className="block truncate font-[550]">{loc(r.name)}</span><span className="block text-[11.5px] text-[var(--muted)]">{tt('common.held_by', num(r.manual + r.subscribers))}{r.perms?.length ? ` · ${tt('admin.user_detail.has_admin_access')}` : ''}</span></span></CommandItem>)}</CommandGroup></CommandList></Command>
      </motion.div> : <motion.div key="dur" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} transition={{ duration: 0.15 }} className="p-3">
        <div className="flex items-center gap-3 rounded-[14px] bg-[var(--field)] p-2.5"><RoleIcon r={pick} size={34} /><div className="min-w-0 flex-1"><p className="truncate text-[13.5px] font-[600]">{loc(pick.name)}</p><button type="button" onClick={() => setPick(null)} className="text-[12px] text-[var(--muted)] hover:text-[var(--fg)]">{tt('admin.user_detail.choose_another_role')}</button></div></div>
        {!forGood && <><p className="mb-2 mt-4 px-0.5 text-[12px] font-[500] text-[var(--muted)]">{tt('admin.user_detail.how_long_should_it_last')}</p>
        <div className="grid grid-cols-3 gap-1.5">{DURATIONS.map(([v, l]) => <button key={v} type="button" onClick={() => setDur(v)} className={cn('h-9 rounded-[10px] text-[12.5px] font-[550] transition-colors', dur === v ? 'bg-[var(--fg)] text-[var(--bg)]' : 'bg-[var(--field)] hover:bg-[var(--field-hover)]')}>{l}</button>)}</div>
        <AnimatePresence initial={false}>{dur === 'custom' && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden"><Input type="date" className="mt-2" value={date} min={plusDays(1)} onChange={(e) => setDate(e.target.value)} aria-label={tt('common.end_date')} /></motion.div>}</AnimatePresence></>}
        <p className="mt-3 px-0.5 text-[12px] text-[var(--muted)]">{forGood ? tt('admin.user_detail.super_admin_has_no_end') : exp ? tt('admin.user_detail.removed_automatically_on', day(exp)) : tt('admin.user_detail.stays_until_you_take_it')}</p>
        <Button className="mt-3 w-full" disabled={busy || (!forGood && dur === 'custom' && !date)} onClick={async () => { if (await onAdd(pick.id, exp)) setOpen(false); }}><Icon icon={Tick02Icon} size={15} />{tt('admin.user_detail.give_the_role', loc(pick.name))}</Button>
      </motion.div>}</AnimatePresence>
    </P.Content></P.Root>;
}

/** A role's end date as a small button; the menu offers the same lengths as "Add role", or no end. */
function Expiry({ value, disabled, onChange }: { value: string | null; disabled?: boolean; onChange: (v: string | null) => void }) {
  const [open, setOpen] = useState(false); const [date, setDate] = useState(value ? value.slice(0, 10) : plusDays(30));
  const set = (v: string | null) => { setOpen(false); onChange(v); };
  return <P.Root open={open} onOpenChange={setOpen}>
    <P.Trigger asChild><button type="button" disabled={disabled} className="inline-flex h-8 items-center gap-1.5 rounded-[10px] bg-[var(--field)] px-2.5 text-[12px] font-[500] text-[var(--muted)] transition-colors hover:bg-[var(--field-hover)] hover:text-[var(--fg)] disabled:opacity-50"><Icon icon={Calendar03Icon} size={14} />{value ? day(value) : tt('common.no_expiry')}</button></P.Trigger>
    <P.Content align="end" sideOffset={6} className="z-[90] w-[240px] rounded-[16px] border-0 bg-[var(--pop)] p-2 text-[var(--fg)] shadow-[0_20px_50px_-12px_rgba(0,0,0,.5)] data-[state=open]:animate-[op-pop-in_.2s_cubic-bezier(.22,1,.36,1)]">
      {DURATIONS.filter(([v]) => v !== 'custom').map(([v, l]) => <button key={v} type="button" onClick={() => set(v === '0' ? null : until(plusDays(+v)))} className="flex h-9 w-full items-center rounded-[10px] px-2.5 text-left text-[13px] transition-colors hover:bg-[var(--hover)]">{v === '0' ? l : tt('admin.user_detail.in', l)}</button>)}
      <div className="mt-1 flex gap-1.5 border-t border-[var(--line)] pt-2"><Input type="date" className="h-9" value={date} min={plusDays(1)} onChange={(e) => setDate(e.target.value)} aria-label={tt('common.end_date')} /><Button size="sm" disabled={!date} onClick={() => set(until(date))}>{tt('admin.user_detail.set_up')}</Button></div>
    </P.Content></P.Root>;
}
