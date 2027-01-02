import { useEffect, useMemo, useState } from 'react';
import { LangInput } from '@/components/ui/LangInput';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowTurnBackwardIcon, PencilEdit02Icon, Add01Icon, ArrowRight01Icon, Cancel01Icon, CreditCardIcon, Delete02Icon, SquareLock02Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { AnimatePresence, motion } from 'motion/react';
import { Pop } from '@/components/ui/radix';
import { Tip } from '@/components/Sidebar';
import { Fade } from '@/components/Motion';
import { say, tt, loc } from '@/i18n';
import { confirmAsk } from '@/components/ask';
import { Avatar, Button, Dialog, Field, Icon, Input, Switch } from '@/components/ui';
import { api, cn } from '@/lib/utils';
import { Badge, BADGE_COLORS, BADGE_KEYS, badgeOf, withColor } from '@/lib/badges';
import { Back, Pills, SaveTop, Card, Empty, Failed, Line, Loading, num, Page, RoleTag, SearchBox, Table, Tag, Td, Tr, usePoll } from './kit';
import { Control, problem, Rows, SECTIONS, settingValue, superOnly, useSettingsStore, type RoleRow, type Row } from './Settings';
import { can, useMe } from '.';

/** Admin panel areas a role can open, grouped as the menu is. Matches PERMS in the server's perms.ts. */
export const PERM_GROUPS: [string, [string, string, string][]][] = [
  [tt('common.general'), [['overview', tt('common.overview'), tt('admin.roles.sees_the_dashboard_and_summary')], ['log', tt('common.activity_log'), tt('admin.roles.sees_what_admins_did')]]],
  [tt('common.community'), [['users.view', tt('admin.roles.view_users'), tt('admin.roles.opens_the_list_and_user')], ['users.manage', tt('admin.roles.manage_users'), tt('admin.roles.bans_unbans_and_signs_users')], ['rooms', tt('common.rooms'), tt('admin.roles.sees_and_closes_rooms')], ['reports', tt('common.reports'), tt('admin.roles.reviews_and_resolves_reports')]]],
  [tt('common.revenue'), [['billing.view', tt('admin.roles.view_income'), tt('admin.roles.income_costs_subscribers_and_payment')], ['billing.manage', tt('admin.roles.manage_payments'), tt('admin.roles.polar_connection_products_and_costs')]]],
  [tt('common.infrastructure'), [['sessions', tt('common.sessions_2'), tt('admin.roles.sees_and_ends_live_sessions')], ['servers', tt('common.servers'), tt('admin.roles.manages_browser_servers')], ['settings', tt('admin.roles.site_settings'), tt('admin.roles.changes_features_streaming_limits_and')]]]];
export const PERM_LABEL = Object.fromEntries(PERM_GROUPS.flatMap(([, ps]) => ps.map(([k, t]) => [k, t])));

type V = string | number | boolean;
type Member = { id: string; name: string; email: string; image: string | null; username: string | null; at?: string; expiresAt?: string | null; expired?: boolean; status?: string };

/** Pick a chat badge: every icon in a grid, plus "none". */
function BadgePick({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const [q, setQ] = useState(''); const keys = BADGE_KEYS.filter((k) => !q.trim() || k.includes(q.trim().toLowerCase())); const cur = badgeOf(value);
  const pickKey = (k: string) => onChange(cur && cur.color !== cur.own ? `${k}:${cur.color}` : k);
  return <div className="flex flex-col">
    <div className="flex items-center gap-2 p-2 pb-1"><div className="min-w-0 flex-1"><SearchBox value={q} onChange={setQ} label={tt('admin.roles.search_badges')} /></div>
      <Button size="sm" variant="ghost" disabled={disabled || !value} onClick={() => onChange('')}>{tt('admin.roles.no_badge')}</Button></div>
    <div role="radiogroup" aria-label={tt('admin.roles.badge')} className="grid max-h-[264px] grid-cols-8 gap-1 overflow-y-auto overflow-x-hidden p-2 [scrollbar-color:var(--line)_transparent] [scrollbar-width:thin]">
      {keys.map((k) => { const on = cur?.key === k; return <button key={k} type="button" role="radio" aria-checked={on} aria-label={k} title={k} onClick={() => pickKey(k)} disabled={disabled}
        className={cn('relative grid aspect-square place-items-center rounded-[12px] transition-[background-color,transform] duration-150 active:scale-90', on ? 'bg-[color-mix(in_srgb,var(--accent)_18%,transparent)] ring-2 ring-inset ring-[var(--accent)]' : 'hover:bg-[var(--hover)]')}><Badge k={cur && cur.color !== cur.own ? `${k}:${cur.color}` : k} size={20} /></button>; })}
      {!keys.length && <p className="col-span-8 py-8 text-center text-[13px] text-[var(--muted)]">{tt('admin.roles.no_matching_badge')}</p>}</div>
    {cur && <div className="border-t border-[var(--line)] p-3"><p className="mb-2 text-[12px] font-[500] text-[var(--muted)]">{tt('admin.roles.colour')}</p>
      <div role="radiogroup" aria-label={tt('admin.roles.badge_colour')} className="flex flex-wrap gap-1.5">{[cur.own, ...BADGE_COLORS.filter((c) => c.toLowerCase() !== cur.own.toLowerCase())].map((c, i) => { const on = cur.color.toLowerCase() === c.toLowerCase();
        return <button key={c} type="button" role="radio" aria-checked={on} aria-label={i === 0 ? tt('admin.roles.custom_colour') : c} title={i === 0 ? tt('admin.roles.custom_colour') : c} disabled={disabled} onClick={() => onChange(withColor(value, c))}
          className={cn('relative size-7 rounded-full transition-transform duration-150 hover:scale-110 active:scale-95', on && 'ring-2 ring-[var(--fg)] ring-offset-2 ring-offset-[var(--pop)]')} style={{ background: c }}>{i === 0 && !on && <span className="absolute inset-0 rounded-full ring-1 ring-inset ring-black/20" />}</button>; })}
        <label className="relative grid size-7 cursor-pointer place-items-center overflow-hidden rounded-full bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)] transition-transform hover:scale-110" title={tt('admin.roles.another_colour')}><input type="color" value={cur.color} disabled={disabled} onChange={(e) => onChange(withColor(value, e.target.value))} className="absolute inset-0 cursor-pointer opacity-0" /></label></div></div>}</div>;
}
/** How a message from a holder of this role looks in a room's chat. */
const ChatPreview = ({ badge, role }: { badge: string; role: string }) => <div className="flex items-start gap-3 rounded-[16px] bg-[var(--bg)] p-4">
  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-[13px] font-[600] text-[var(--accent)]">{tt('admin.roles.alex').slice(0, 1)}</span>
  <div className="min-w-0"><p className="flex items-center gap-1 text-[12.5px] text-[var(--muted)]"><span className="font-[600] text-[var(--fg)]">{tt('admin.roles.alex')}</span>{badge && <Badge k={badge} title={role} size={14} />}<span>· 21:04</span></p>
    <p className="mt-0.5 text-[13px]">{tt('admin.roles.starting_it_if_everyones_ready')}</p></div></div>;

/** All roles as plain rows: badge, name, how many hold it. The detail sits on each role's own page. Kullanıcı comes last, on its own. */
export function Roles() {
  const { data, err, load } = usePoll<RoleRow[]>(() => api('/admin/roles'), 0); const [make, setMake] = useState(false); const [q, setQ] = useState(''); const router = useRouter(); const me = useMe();
  const editable = me.admin;
  const match = (r: RoleRow) => !q || r.name.toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr'));
  const sys = (data ?? []).filter((r) => r.system && match(r)), others = (data ?? []).filter((r) => !r.base && !r.system && match(r)), base = (data ?? []).find((r) => r.base && match(r));
  const row = (r: RoleRow) => { const n = r.manual + r.subscribers, b = badgeOf(r.badge);
    return <Link key={r.id} href={`/admin/roles/${r.id}`} className="group flex items-center gap-3.5 rounded-2xl px-3 py-2.5 transition-colors hover:bg-[var(--hover)]">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl" style={{ background: b ? `${b.color}1f` : 'var(--hover)' }}>{r.badge ? <Badge k={r.badge} size={20} /> : <span className="size-1.5 rounded-full bg-[var(--subtle)]" />}</span>
      <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 text-[13.5px] font-[550]">{loc(r.name)}{(r.base || r.system) && <Icon icon={SquareLock02Icon} size={13} className="text-[var(--subtle)]" />}</span>
        <span className="block text-[12.5px] text-[var(--muted)]">{[tt('common.members', num(n)), r.products.length > 0 && tt('common.on_sale'), r.perms?.length > 0 && tt('admin.roles.has_panel_permissions')].filter(Boolean).join(' · ')}</span></span>
      <Icon icon={ArrowRight01Icon} size={16} className="text-[var(--subtle)] transition-transform group-hover:translate-x-0.5" /></Link>; };
  return <Page title={tt('common.roles')} desc={tt('admin.roles.roles_set_the_settings_panel')}
    actions={editable && <Button onClick={() => setMake(true)}><Icon icon={Add01Icon} size={16} />{tt('admin.roles.new_role')}</Button>}>
    {(data?.length ?? 0) > 6 && <SearchBox value={q} onChange={setQ} label={tt('common.search_roles')} />}
    {err ? <Card flush><Failed why={err} retry={load} /></Card> : !data ? <Card flush><Loading n={4} /></Card> : <>
      {sys.length > 0 && <section><p className="mb-1.5 px-1 text-[12px] font-[500] text-[var(--subtle)]">{tt('admin.roles.admin_roles')}</p><div className="a-card p-1.5">{sys.map(row)}</div></section>}
      <section>{sys.length > 0 && <p className="mb-1.5 px-1 text-[12px] font-[500] text-[var(--subtle)]">{tt('admin.roles.other_roles')}</p>}<div className="a-card p-1.5">{others.length ? others.map(row) : <p className="px-3 py-8 text-center text-[13px] text-[var(--muted)]">{q ? tt('admin.roles.no_matching_roles') : tt('admin.roles.no_roles_yet_create_one')}</p>}</div></section>
      {base && <section><p className="mb-1.5 px-1 text-[12px] font-[500] text-[var(--subtle)]">{tt('admin.roles.everyones_role')}</p><div className="a-card p-1.5">{row(base)}</div></section>}
    </>}
    <NewRole open={make} setOpen={setMake} done={(id) => { load(); router.push(`/admin/roles/${id}`); }} />
  </Page>;
}

function NewRole({ open, setOpen, done }: { open: boolean; setOpen: (v: boolean) => void; done: (id: string) => void }) {
  const [f, setF] = useState({ name: '', badge: 'star' }); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setF({ name: '', badge: 'star' }); }, [open]);
  const go = async (e: React.FormEvent) => { e.preventDefault(); if (!f.name.trim()) return; setBusy(true); try { const r = await api<{ id: string }>('/admin/roles', { method: 'POST', json: { name: f.name.trim(), badge: f.badge } }); toast.success(tt('admin.roles.role_created')); setOpen(false); done(r.id); } catch (er) { toast.error(say((er as Error).message)); } setBusy(false); };
  return <Dialog open={open} onOpenChange={setOpen} title={tt('admin.roles.new_role')} description={tt('admin.roles.after_creating_it_you_choose')}>
    <form className="space-y-4" onSubmit={go}><Field label={tt('common.name')}><LangInput value={f.name} maxLength={40} placeholder="Pro, VIP…" onChange={(name) => setF({ ...f, name })} aria-label={tt('common.name')} /></Field>
      <Field label={tt('admin.roles.badge_and_colour')}><div className="overflow-hidden rounded-[16px] bg-[var(--field)]"><BadgePick value={f.badge} onChange={(badge) => setF({ ...f, badge })} /></div></Field>
      <ChatPreview badge={f.badge} role={loc(f.name).trim() || tt('admin.roles.role_name')} />
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setOpen(false)}>{tt('common.cancel')}</Button><Button disabled={busy || !f.name.trim()}>{tt('common.create')}</Button></div></form></Dialog>;
}

/** One role on its own page: badge and name on top, then its permissions, settings and members, one section under the other. */
export function RoleDetail() {
  const { id = '' } = useParams<{ id: string }>(); const router = useRouter(); const me = useMe(); const { store, load: reloadAll } = useSettingsStore();
  const { data, err, load } = usePoll<RoleRow[]>(() => api('/admin/roles'), 0, [id]);
  const role = id === 'base' ? data?.find((r) => r.base) : data?.find((r) => r.id === id); const base = data?.find((r) => r.base);
  useEffect(() => { if (id === 'base' && role) router.replace(`/admin/roles/${role.id}${location.hash}`); }, [id, role?.id]);
  const [perms, setPerms] = useState<string[]>([]); const [ov, setOv] = useState<Record<string, V>>({}); const [meta, setMeta] = useState({ name: '', badge: '' });
  const [q, setQ] = useState(''); const [busy, setBusy] = useState(false); const [onlyMine, setOnlyMine] = useState(false);
  const rows = (rs: Row[]) => rs.filter((r) => !store?.spec?.[r.k]?.global && (!q || `${r.t} ${r.d}`.toLocaleLowerCase('tr').includes(q.toLocaleLowerCase('tr'))) && (!onlyMine || r.k in ov));
  useEffect(() => { if (role) { setOv(role.overrides as Record<string, V>); setMeta({ name: role.name, badge: role.badge ?? '' }); setPerms(role.perms ?? []); } }, [role?.id, JSON.stringify(role?.overrides), role?.name, role?.badge, (role?.perms ?? []).join()]);
  type Tab = 'look' | 'perms' | 'settings' | 'members';
  const [tab, setTabState] = useState<Tab>('look');
  // Old links say #look, #settings, #members or #o-<setting>: open that tab, and scroll to the setting.
  useEffect(() => { if (!role) return; const h = decodeURIComponent(location.hash.slice(1)); if (!h) return; const t = (h.startsWith('o-') ? 'settings' : h === 'sale' ? 'look' : h) as Tab;
    if (['look', 'perms', 'settings', 'members'].includes(t)) setTabState(t); if (h.startsWith('o-')) setTimeout(() => document.getElementById(h)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300); }, [role?.id]);
  const setTab = (t: Tab) => { setTabState(t); history.replaceState(null, '', t === 'look' ? location.pathname : `#${t}`); };
  const back = <Back to="/admin/roles" label={tt('common.roles')} />;
  if (!role) return <Page back={back} title={tt('common.role')}><Card flush>{err ? <Failed why={err} retry={load} /> : data ? <Empty>{tt('admin.roles.this_role_was_not_found')}</Empty> : <Loading />}</Card></Page>;
  const editable = me.admin, canSettings = can(me, 'settings');
  const permsChanged = [...perms].sort().join() !== [...(role.perms ?? [])].sort().join();
  const dirty = JSON.stringify(ov) !== JSON.stringify(role.overrides) || meta.name !== role.name || meta.badge !== (role.badge ?? '') || permsChanged;
    const bad = Object.entries(ov).find(([k, v]) => { const r = SECTIONS.flatMap(([, c]) => c.flatMap(([, rs]) => rs)).find((x) => x.k === k); return r && problem(r, v); });
  const save = async () => { setBusy(true); try { await api(`/admin/roles/${role.id}`, { method: 'PATCH', json: { name: meta.name.trim(), badge: meta.badge, ...(role.base ? {} : { overrides: ov }), ...(permsChanged ? { perms } : {}) } }); toast.success(tt('admin.roles.role_saved')); load(); reloadAll(); } catch (e) { toast.error(say((e as Error).message)); } setBusy(false); };
  const remove = async () => { if (!(await confirmAsk({ title: tt('common.delete_2', role.name), description: tt('admin.roles.the_accounts_it_was_given', num(role.manual)), confirm: tt('admin.roles.delete_role'), danger: true }))) return;
    try { await api(`/admin/roles/${role.id}`, { method: 'DELETE' }); toast.success(tt('admin.roles.role_deleted')); reloadAll(); router.replace('/admin/roles'); } catch (e) { toast.error(say((e as Error).message)); } };
  const flip = (r: Row, on: boolean) => setOv((o) => { const n = { ...o }; if (on) n[r.k] = (store?.values[r.k] ?? '') as V; else delete n[r.k]; return n; });
  const changed = Object.keys(ov).length;
  const people = role.manual + role.subscribers;
  return <Page back={back} title={loc(meta.name || role.name)} meta={<>{meta.badge && <Badge k={meta.badge} title={role.name} size={20} />}{role.base && <Tag>{tt('admin.roles.everyones_role')}</Tag>}{role.system && <Tag tone="brand">{tt('admin.roles.system_role')}</Tag>}</>}
    desc={[tt('common.held_by', num(people)), !role.base && (role.products.length ? tt('admin.roles.sold_in_products', role.products.length) : tt('admin.roles.not_for_sale')), !role.base && tt('admin.roles.settings_differ', num(changed)), !role.base && role.perms?.length > 0 && tt('admin.roles.admin_permissions_3', role.perms.length)].filter(Boolean).join(' · ')}
    actions={editable && !role.base && !role.system && <Button variant="ghost" size="sm" onClick={remove} className="text-[var(--red)] hover:bg-[var(--red-soft)]"><Icon icon={Delete02Icon} size={15} />{tt('admin.roles.delete_role')}</Button>}>
    <Pills<Tab> label={tt('admin.roles.role_sections')} value={tab} onChange={setTab} options={[['look', tt('common.general')], ...(role.base ? [] : [['perms', tt('admin.roles.permissions'), perms.length || undefined] as [Tab, string, number?]]), ['settings', tt('common.settings'), role.base ? undefined : changed || undefined], ['members', tt('common.members_2'), people || undefined]]} />

    <div className="mt-5"><Fade k={tab}>
    {tab === 'look' && <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
      <Card title={tt('admin.roles.id')} desc={tt('admin.roles.the_badge_shows_beside_its')}>
        <div className="flex flex-wrap items-end gap-3">
          <Pop.Root><Pop.Trigger asChild><button type="button" disabled={!editable} aria-label={tt('admin.roles.change_badge')} className="group grid size-[72px] shrink-0 place-items-center rounded-[20px] bg-[var(--field)] transition-[background-color,transform] hover:bg-[var(--field-hover)] active:scale-[.97] disabled:pointer-events-none">
            <Fade k={meta.badge || 'none'}>{meta.badge ? <Badge k={meta.badge} size={32} /> : <Icon icon={Add01Icon} size={22} className="text-[var(--muted)]" />}</Fade></button></Pop.Trigger>
            <Pop.Content side="bottom" align="start" sideOffset={8} className="admin z-[90] w-[360px] overflow-hidden rounded-[18px] border-0 bg-[var(--pop)] p-0 text-[var(--fg)] shadow-[0_20px_50px_-12px_rgba(0,0,0,.5)] data-[state=open]:animate-[op-pop-in_.22s_cubic-bezier(.22,1,.36,1)]">
              <BadgePick value={meta.badge} onChange={(badge) => setMeta({ ...meta, badge })} /></Pop.Content></Pop.Root>
          <div className="min-w-0 flex-1 basis-60"><Field label={tt('admin.roles.role_name')}><LangInput value={meta.name} maxLength={40} disabled={!editable} onChange={(name) => setMeta({ ...meta, name })} aria-label={tt('admin.roles.role_name')} /></Field></div>
        </div>
        <p className="mt-3 text-[12.5px] text-[var(--muted)]">{meta.badge ? tt('admin.roles.click_the_box_to_change') : tt('admin.roles.click_the_box_to_add')}</p>
        {role.base && <p className="mt-5 rounded-[16px] bg-[var(--hover)] p-4 text-[13px] leading-relaxed text-[var(--muted)]">{tt('admin.roles.every_account_gets_this_role')}</p>}
      </Card>
      <div className="space-y-4">
        <Card title={tt('admin.roles.how_it_looks_in_chat')}><ChatPreview badge={meta.badge} role={meta.name || role.name} /></Card>
        {role.system && <Card title={tt('admin.roles.system_role')}><p className="text-[13px] leading-relaxed text-[var(--muted)]">{superOnly(role) ? tt('admin.roles.cant_be_deleted_or_sold') : ''}</p></Card>}
        {!role.base && !role.system && perms.length > 0 && <Card title={tt('admin.roles.sales')} desc={tt('admin.roles.roles_with_panel_permissions_cant')} />}
        {!role.base && !role.system && !perms.length && <Card title={tt('admin.roles.sales')} side={<Link href="/admin/products" className="inline-flex items-center gap-1 text-[12.5px] font-[500] text-[var(--accent)] hover:underline">{tt('common.products')}<Icon icon={ArrowRight01Icon} size={14} /></Link>}>
          <p className="flex items-center gap-2.5 text-[13px]"><span className={cn('size-2 rounded-full', role.products.length ? 'bg-emerald-400' : 'bg-[var(--subtle)]')} />{role.products.length ? tt('admin.roles.polar_products_give_this_role', role.products.length) : tt('admin.roles.this_role_isnt_for_sale')}</p>
          <p className="mt-1.5 text-[12.5px] text-[var(--muted)]">{role.products.length ? tt('admin.roles.the_buyer_keeps_the_role') : tt('admin.roles.it_can_be_bought_once')}</p></Card>}
      </div>
    </div>}

    {tab === 'perms' && superOnly(role) && <Card title={tt('admin.roles.admin_permissions')}><p className="text-[13px] text-[var(--muted)]">{tt('admin.roles.this_role_opens_everything_in')}</p></Card>}
    {tab === 'perms' && !role.base && !superOnly(role) && <Card title={tt('admin.roles.admin_permissions')} desc={me.admin ? tt('admin.roles.when_given_by_hand_opens') : tt('admin.roles.only_full_admins_can_change')}
      side={me.admin && <div className="flex gap-1"><Button size="sm" variant="ghost" onClick={() => setPerms(PERM_GROUPS.flatMap(([, ps]) => ps.map(([k]) => k)))}>{tt('admin.roles.select_all')}</Button><Button size="sm" variant="ghost" onClick={() => setPerms([])}>{tt('common.clear')}</Button></div>}>
      <div className="space-y-6">{PERM_GROUPS.map(([g, ps]) => <div key={g}><h3 className="mb-2 text-[12px] font-[500] text-[var(--muted)]">{g}</h3>
        <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{ps.map(([k, t, d]) => { const on = perms.includes(k);
          return <button key={k} type="button" role="checkbox" aria-checked={on} disabled={!me.admin} onClick={() => setPerms((p) => on ? p.filter((x) => x !== k) : [...p, k])}
            className={cn('flex items-start gap-3 rounded-[16px] p-4 text-left transition-[background-color,transform] duration-150 active:scale-[.99] disabled:cursor-default disabled:active:scale-100', on ? 'bg-[color-mix(in_srgb,var(--accent)_14%,transparent)]' : 'bg-[var(--hover)] hover:bg-[var(--soft)]')}>
            <span className="min-w-0 flex-1"><span className="block text-[13px] font-[550]">{t}</span><span className="mt-0.5 block text-[12.5px] leading-snug text-[var(--muted)]">{d}</span></span>
            <span className={cn('mt-0.5 grid size-5 shrink-0 place-items-center rounded-full transition-colors', on ? 'bg-[var(--accent)] text-white' : 'bg-[var(--soft)]')}><AnimatePresence initial={false}>{on && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', bounce: 0.4, duration: 0.3 }}><Icon icon={Tick02Icon} size={12} /></motion.span>}</AnimatePresence></span></button>; })}</div></div>)}</div></Card>}

    {tab === 'settings' && <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="max-w-[80ch] text-[13px] text-[var(--muted)]">{role.base ? tt('admin.roles.everyones_values_other_roles_can') : tt('admin.roles.for_the_settings_you_change')}</p>
        {!role.base && <div className="flex flex-wrap items-center gap-3"><div className="w-64"><SearchBox value={q} onChange={setQ} label={tt('admin.roles.search_settings')} /></div><label className="inline-flex items-center gap-2 text-[13px] text-[var(--muted)]"><Switch checked={onlyMine} onCheckedChange={setOnlyMine} />{tt('admin.roles.only_those_that_differ')}</label></div>}</div>
      <Link href="/admin/streaming" className="a-card group flex items-center gap-4 p-5 transition-colors hover:bg-[var(--soft)]"><span className="min-w-0 flex-1"><span className="block text-[14px] font-[600]">{tt('common.stream')}</span><span className="mt-0.5 block text-[12.5px] text-[var(--muted)]">{tt('admin.stream.quality_frame_rates_and_frame')}</span></span><Icon icon={ArrowRight01Icon} size={18} className="shrink-0 text-[var(--muted)] transition-transform group-hover:translate-x-0.5" /></Link>
      {role.base ? <>{!canSettings && <p className="text-[13px] text-[var(--muted)]">{tt('admin.roles.you_need_the_site_settings')}</p>}
        <div className={cn('space-y-4', !canSettings && 'pointer-events-none opacity-60')}>{SECTIONS.filter(([page]) => page !== tt('common.site')).flatMap(([, cards]) => cards).map(([title, rs]) => { const list = rs.filter((r) => !store?.spec?.[r.k]?.global); return list.length ? <Rows key={title} title={title} rows={list} /> : null; })}</div></>
        : !store ? <Card flush><Loading n={6} /></Card> : SECTIONS.map(([page, cards]) => { const list = cards.map(([t, rs]) => [t, rows(rs)] as const).filter(([, rs]) => rs.length); if (!list.length) return null;
          return <div key={page} className="space-y-3"><h3 className="pt-2 text-[12px] font-[500] text-[var(--muted)]">{page}</h3>{list.map(([title, rs]) => <Card key={title} title={title} flush><div>{rs.map((r) => { const on = r.k in ov, v = on ? ov[r.k] : store.values[r.k], err = on ? problem(r, v) : '';
            return <Line key={r.k} className={cn('items-center transition-colors', on && 'bg-[color-mix(in_srgb,var(--accent)_9%,transparent)]')}><div id={`o-${r.k}`} className="min-w-0 flex-1 basis-60 scroll-mt-24"><p id={`r-${r.k}`} className="flex flex-wrap items-center gap-2 text-[13px] font-[500]">{r.t}{on && <span className="rounded-full bg-[var(--accent-soft)] px-2 text-[11px] font-[600] leading-[18px] text-[var(--accent)]">{tt('admin.roles.different_for_this_role')}</span>}</p>
              <p className="mt-0.5 text-[12.5px] text-[var(--muted)]">{on ? tt('admin.roles.everyone', settingValue(r.k, store.values[r.k])) : tt('admin.roles.same_as_everyone', settingValue(r.k, store.values[r.k]))}</p>{err && <p role="alert" className="mt-1 text-[12.5px] text-[var(--red)]">{err}</p>}</div>
              <div className="flex min-h-10 items-center justify-end gap-2 max-sm:w-full max-sm:justify-start">
                {on ? <><Control r={r} v={v} set={(x) => setOv((o) => ({ ...o, [r.k]: x }))} id={`r-${r.k}`} />
                  {editable && <Tip label={tt('admin.roles.back_to_everyones_value')} on><button type="button" onClick={() => flip(r, false)} aria-label={tt('admin.roles.back_to_everyones_value_2', r.t)} className="grid size-9 shrink-0 place-items-center rounded-[10px] text-[var(--muted)] transition-colors hover:bg-[var(--hover)] hover:text-[var(--fg)]"><Icon icon={ArrowTurnBackwardIcon} size={16} /></button></Tip>}</>
                  : editable && <Button size="sm" variant="soft" onClick={() => flip(r, true)} aria-label={tt('admin.roles.change_for_this_role', r.t)}><Icon icon={PencilEdit02Icon} size={14} />{tt('admin.roles.change')}</Button>}</div></Line>; })}</div></Card>)}</div>; })}
    </div>}

    {tab === 'members' && <Card title={tt('common.members_2')} desc={tt('admin.roles.held_by_people', num(people))}><Members role={role} reload={load} /></Card>}
    </Fade></div>

    <SaveTop open={dirty} busy={busy} bad={!!bad || !meta.name.trim()} onSave={save} onDrop={() => { setOv(role.overrides as Record<string, V>); setMeta({ name: role.name, badge: role.badge ?? '' }); setPerms(role.perms ?? []); }} text={bad ? tt('common.a_field_needs_fixing') : tt('admin.roles.unsaved_changes_in', role.name)} />
  </Page>;
}

/** Who holds the role: hand-given members (add by search, remove with ×) and those whose subscription gives it. */
function Members({ role, reload }: { role: RoleRow; reload: () => void }) {
  const me = useMe(); const { data, err, load } = usePoll<{ manual: Member[]; subscribers: Member[] }>(() => api(`/admin/roles/${role.id}/members`), 0, [role.id]);
  const [q, setQ] = useState(''); const [hits, setHits] = useState<Member[]>([]); const [busy, setBusy] = useState(false);
  const locked = !me.admin || (superOnly(role) && !me.super);
  useEffect(() => { const t = q.trim(); if (t.length < 2) return setHits([]); const h = setTimeout(() => api<{ users: Member[] }>(`/admin/users?q=${encodeURIComponent(t)}`).then((r) => setHits(r.users.slice(0, 6))).catch(() => setHits([])), 250); return () => clearTimeout(h); }, [q]);
  const act = async (fn: () => Promise<unknown>) => { setBusy(true); try { await fn(); load(); reload(); } catch (e) { toast.error(say((e as Error).message)); } setBusy(false); };
  const add = (u: Member) => act(async () => { await api(`/admin/roles/${role.id}/members`, { method: 'POST', json: { userId: u.id } }); setQ(''); toast.success(tt('admin.roles.added_to_the_role', u.name)); });
  const take = (u: Member) => act(() => api(`/admin/roles/${role.id}/members/${u.id}`, { method: 'DELETE' }));
  const live = data?.manual.filter((m) => !m.expired) ?? [];
  const person = (u: Member, side: React.ReactNode) => <div key={u.id} className="flex items-center gap-3 border-b border-[var(--line)] py-2.5"><Avatar src={u.image} name={u.name} size={30} />
    <Link href={`/admin/users/${u.id}`} className="min-w-0 flex-1"><span className="block truncate text-[13px] font-[500] hover:underline" >{u.name}</span><span className="block truncate text-[12px] text-[var(--muted)]">{u.username ? `@${u.username} · ` : ''}{u.email}</span></Link>{side}</div>;
  return <div>
    {!locked && <div className="relative mb-5"><SearchBox value={q} onChange={setQ} label={tt('admin.roles.type_a_name_or_email')} />
      {hits.length > 0 && <div className="absolute inset-x-0 top-full z-20 mt-1 rounded-2xl border border-[var(--edge)] bg-[var(--pop)] p-1 shadow-[0_16px_40px_-12px_rgba(0,0,0,.25)]">{hits.map((u) => { const has = live.some((m) => m.id === u.id);
        return <button key={u.id} type="button" disabled={busy || has} onClick={() => add(u)} className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[var(--sel)] disabled:opacity-50"><Avatar src={u.image} name={u.name} size={24} /><span className="min-w-0 flex-1"><span className="block truncate text-[13px]">{u.name}</span><span className="block truncate text-[11.5px] text-[var(--muted)]">{u.email}</span></span><span className="text-[12px] text-[var(--muted)]">{has ? tt('admin.roles.already_a_member') : tt('common.add')}</span></button>; })}</div>}</div>}
    {locked && <p className="mb-4 text-[13px] text-[var(--muted)]">{role.perms?.length ? tt('admin.roles.only_full_admins_can_give') : tt('admin.roles.you_dont_have_permission_to')}</p>}
    {err ? <Failed why={err} retry={load} /> : !data ? <Loading n={3} /> : <>
      <h3 className="mb-1 text-[12px] font-[500] text-[var(--subtle)]">{tt('admin.roles.given_by_hand', live.length)}</h3>
      {live.length ? live.map((u) => person(u, <>{u.expiresAt && <span className="text-[12px] text-[var(--muted)]">{tt('common.until', new Date(u.expiresAt).toLocaleDateString())}</span>}
        {!locked && <button type="button" disabled={busy} onClick={() => take(u)} aria-label={tt('admin.roles.remove_from_the_role', u.name)} title={tt('admin.roles.remove_from_role')} className="grid size-7 place-items-center rounded-md text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--red)]"><Icon icon={Cancel01Icon} size={15} /></button>}</>))
        : <p className="py-4 text-[13px] text-[var(--muted)]">{tt('admin.roles.you_havent_given_this_role')}</p>}
      {!role.base && <>      <h3 className="mb-1 mt-7 text-[12px] font-[500] text-[var(--subtle)]">{tt('admin.roles.through_a_subscription', data.subscribers.length)}</h3>
      {data.subscribers.length ? data.subscribers.map((u) => person(u, <Tag tone={u.status === 'past_due' ? 'warn' : 'ok'}>{u.status === 'past_due' ? tt('admin.roles.payment_late') : tt('common.subscriber')}</Tag>))
        : <p className="py-4 text-[13px] text-[var(--muted)]">{role.products.length ? tt('admin.roles.no_subscribers_yet') : tt('admin.roles.this_role_isnt_for_sale_2')}</p>}</>}
    </>}
  </div>;
}

/** On the user page: the roles an admin gave this account, each optionally until a date, and those its subscription gives. */
export function UserRoles({ uid, data, reload, readOnly, admin }: { readOnly?: boolean; admin?: boolean; uid: string; data: { manual: { id: string; at: string; by: string | null; expiresAt: string | null; expired: boolean }[]; subscription: string[]; paying: boolean }; reload: () => void }) {
  const { data: roles } = usePoll<RoleRow[]>(() => api('/admin/roles'), 0); const [busy, setBusy] = useState(false); const me = useMe();
  const mine = useMemo(() => data.manual.filter((m) => !m.expired), [data]);
  // Only hand-given roles open the panel; a bought role never does.
  const staff = useMemo(() => [...new Set((roles ?? []).filter((r) => mine.some((m) => m.id === r.id)).flatMap((r) => r.perms ?? []))], [roles, mine]);
  const put = async (list: { id: string; expiresAt?: string | null }[]) => { setBusy(true); try { await api(`/admin/users/${uid}/roles`, { method: 'PUT', json: { roles: list } }); toast.success(tt('admin.roles.roles_updated')); reload(); } catch (e) { toast.error(say((e as Error).message)); } setBusy(false); };
  if (!roles) return <Loading n={2} />;
  if (!roles.length) return <Empty>{tt('admin.roles.no_roles_yet')} <Link href="/admin/roles" className="text-[var(--accent)] hover:underline">{tt('admin.roles.create_a_role')}</Link></Empty>;
  return <div>{roles.map((r) => { const m = mine.find((x) => x.id === r.id), sub = data.subscription.includes(r.id);
    const locked = readOnly || (!me.admin && r.perms?.length > 0) || (superOnly(r) && !me.super);
    return <Line key={r.id}><div className="min-w-0 flex-1 basis-48"><span className="flex flex-wrap items-center gap-2"><RoleTag name={loc(r.name)} badge={r.badge} />{r.perms?.length > 0 && <Tag tone="warn" title={r.perms.map((p) => PERM_LABEL[p] ?? p).join(', ')}>{tt('admin.roles.admin_permissions_2', r.perms.length)}</Tag>}</span>
      <p className="mt-1 text-[13px] text-[var(--muted)]">{[sub && tt('admin.roles.from_their_subscription'), m && (m.expiresAt ? tt('admin.roles.given_by_hand_until', new Date(m.expiresAt).toLocaleDateString()) : tt('admin.roles.given_by_hand_no_end')), m?.by && tt('admin.roles.by', m.by)].filter(Boolean).join(' · ') || tt('admin.roles.none')}</p></div>
      {m && r.system !== 'superadmin' && <Input type="date" aria-label={tt('common.end_date')} className="h-9 w-40" disabled={busy || locked} value={m.expiresAt ? m.expiresAt.slice(0, 10) : ''} min={new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)}
        onChange={(e) => put(mine.map((x) => ({ id: x.id, expiresAt: x.id === r.id ? (e.target.value ? new Date(`${e.target.value}T23:59:59`).toISOString() : null) : x.expiresAt })))} />}
      <Switch checked={!!m} disabled={busy || locked} aria-label={tt('admin.roles.role', r.name)} onCheckedChange={(on) => put(on ? [...mine.map((x) => ({ id: x.id, expiresAt: x.expiresAt })), { id: r.id }] : mine.filter((x) => x.id !== r.id).map((x) => ({ id: x.id, expiresAt: x.expiresAt })))} /></Line>; })}
    {!admin && !mine.length && !data.subscription.length && <div role="alert" className="border-t border-[var(--line)] bg-[var(--red-soft)] px-4 py-3 text-[13px]"><span className="font-[600] text-[var(--red)]">{tt('admin.roles.this_account_has_no_role')}</span> <span className="text-[var(--muted)]">{tt('admin.roles.it_cant_open_or_join')}</span></div>}
    <div className="border-t border-[var(--line)] px-4 py-4">
      <p className="text-[13px] font-semibold">{tt('common.panel_permissions')}</p>
      {admin ? <p className="mt-1 text-[13px] text-[var(--muted)]">{tt('common.full_admin_can_do_everything')}</p>
        : staff.length ? <div className="mt-2 flex flex-wrap gap-1.5">{staff.map((p) => <Tag key={p} tone="warn">{PERM_LABEL[p] ?? p}</Tag>)}</div>
        : <p className="mt-1 text-[13px] text-[var(--muted)]">{tt('common.none_give_a_role_with')}</p>}
    </div></div>;
}
