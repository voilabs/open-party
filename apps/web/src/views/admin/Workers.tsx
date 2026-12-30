import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { Add01Icon, ArrowRight01Icon, Delete02Icon, Globe02Icon, Key01Icon, PencilEdit02Icon, SquareLock02Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { percent, tt } from '@/i18n';
import { confirmAsk } from '@/components/ask';
import { Button, Dialog, Field, Icon, Input, Switch } from '@/components/ui';
import { api, cn } from '@/lib/utils';
import { ago, Back, Card, Empty, Facts, Failed, gb, Loading, Meter, Page, RoleTag, SaveTop, Tag, usePoll } from './kit';
import type { RoleRow } from './Settings';
import { useMe } from './index';
import { ServerCode } from './ServerCode';
import { TurnSection } from './Turn';
import { BROWSER, BrowserPick, type BrowserId, type BrowserInfo } from '@/lib/browsers';
import { MultiSelect } from '@/components/ui/MultiSelect';
import { Badge } from '@/lib/badges';

type W = { id: string; browserUrl: string; streamerUrl: string; enabled: boolean; maxSessions: number; region: string; regionLabel: string; pingUrl: string; roles: string[]; browser: BrowserId; lastSeenAt: string | null; health: any };
const state = (w: W): [string, 'ok' | 'bad' | 'off'] => !w.enabled ? [tt('common.disabled'), 'off'] : w.health?.ok ? [tt('common.healthy'), 'ok'] : [tt('common.no_response'), 'bad'];
const seen = (w: W) => w.health?.ok ? tt('common.just_now') : w.lastSeenAt ? ago(w.lastSeenAt) : tt('common.never_responded');
const meters = (h: any) => [[tt('common.sessions'), `${h.live} / ${h.max}`, h.live / h.max], [tt('common.processor'), tt('admin.workers.cores', h.load.toFixed(1), h.cpus), h.load / h.cpus], [tt('common.memory'), tt('admin.workers.text', gb(h.memTotal - h.memFree), gb(h.memTotal)), 1 - h.memFree / h.memTotal]] as [string, string, number][];

const useLoads = () => usePoll<BrowserInfo[]>(() => api('/admin/workers/browsers'), 0).data ?? [];
/** The server's browser: whether the machine has it, and what the rooms open right now cost. */
function ServerBrowser({ w, loads }: { w: W; loads: BrowserInfo[] }) {
  const h = w.health, run = (h?.sessions ?? []) as any[], n = run.length, avg = (k: string) => Math.round(run.reduce((a: number, s) => a + s[k], 0) / n), b = loads.find((x) => x.id === w.browser), has = !h || (h.browsers ? w.browser in h.browsers : w.browser === 'firefox');
  return <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-[12px] bg-[var(--soft)] px-4 py-3 text-[13px]"><span className="min-w-0"><span className="font-[550]">{BROWSER[w.browser]}</span> <span className="text-[var(--muted)]">{(h?.browsers?.[w.browser] ?? '').replace(/^\D+/, '')}</span></span>
    {!has ? <Tag tone="warn">{tt('admin.workers.browser_missing')}</Tag> : <span className="metric text-[var(--muted)]">{n ? tt('admin.workers.browser_now', n, avg('cpu'), avg('rssMb')) : b ? tt('admin.workers.browser_usual', b.cpu, b.mem) : ''}</span>}</div>;
}
/** Who may start rooms on a server: everyone, or the holders of its roles. */
const useRoles = () => usePoll<RoleRow[]>(() => api('/admin/roles'), 0).data ?? [];
const Access = ({ w, roles }: { w: W; roles: RoleRow[] }) => !w.roles.length ? <span className="text-[var(--muted)]">{tt('admin.workers.everyone')}</span>
  : <span className="flex flex-wrap gap-1.5">{w.roles.map((id) => { const r = roles.find((x) => x.id === id); return r ? <RoleTag key={id} name={r.name} badge={r.badge} /> : null; })}</span>;
/** Every server as a summary card; the details and every change are on its own page. */
export function Workers() {
  const { data, err, load } = usePoll<W[]>(() => api('/admin/workers'), 10_000); const [add, setAdd] = useState(false); const [f, setF] = useState({ id: '', browserUrl: '', streamerUrl: '', browser: 'firefox' as BrowserId }); const loads = useLoads(); const router = useRouter(); const roles = useRoles(); const me = useMe(); const [code, setCode] = useState(false);
  const live = data?.reduce((a, w) => a + (w.health?.live ?? 0), 0) ?? 0, cap = data?.filter((w) => w.enabled).reduce((a, w) => a + w.maxSessions, 0) ?? 0;
  return <Page title={tt('common.servers')} desc={data?.length ? tt('admin.workers.servers_sessions_open_new_sessions', data.length, live, cap) : tt('admin.workers.machines_that_run_the_shared')} actions={<div className="flex flex-wrap gap-2">{me.super && <Button variant="soft" onClick={() => setCode(true)}><Icon icon={Key01Icon} />{tt('admin.workers.server_code')}</Button>}<Button onClick={() => setAdd(true)}><Icon icon={Add01Icon} />{tt('admin.workers.add_server')}</Button></div>}>
    {me.super && <h2 className="text-[15px] font-[600]">{tt('admin.workers.streaming_servers')}</h2>}
    {!data ? err ? <Card flush><Failed why={err} retry={load} /></Card> : <div className="grid gap-4 lg:grid-cols-2">{[0, 1].map((i) => <div key={i} className="a-card h-48 animate-pulse" />)}</div>
      : !data.length ? <Card flush><Empty>{tt('admin.workers.no_servers_registered_so_no')}</Empty></Card>
      : <div className="grid gap-4 lg:grid-cols-2">{data.map((w, i) => { const h = w.health, [label, tone] = state(w);
        return <motion.div key={w.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
          <Link href={`/admin/servers/${w.id}`} className="a-card group flex h-full flex-col p-6 transition-colors hover:bg-[var(--soft)]">
            <div className="flex items-center gap-3"><span className={cn('size-2.5 shrink-0 rounded-full', tone === 'ok' ? 'bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,.15)]' : tone === 'bad' ? 'bg-[var(--red)]' : 'bg-[var(--subtle)]')} />
              <h2 className="font-mono text-[15px] font-[600]">{w.id}</h2>{w.region && <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--muted)]"><Icon icon={Globe02Icon} size={14} />{w.regionLabel || w.region}</span>}
              {w.roles.length > 0 && <span className="inline-flex items-center gap-1.5 text-[12.5px] text-[var(--muted)]"><Icon icon={SquareLock02Icon} size={14} />{w.roles.map((id) => roles.find((r) => r.id === id)?.name).filter(Boolean).join(', ')}</span>}
              <span className="ml-auto"><Tag tone={tone}>{label}</Tag></span></div>
            {h ? <div className="mt-6 grid gap-4 sm:grid-cols-3">{meters(h).map(([l, t, p]) => <Meter key={l} label={l} text={t} part={p} />)}</div> : <p className="mt-6 text-[13px] text-[var(--muted)]">{tt('admin.workers.cant_get_information_from_the')}</p>}
            <div className="mt-auto flex items-center gap-3 pt-6 text-[12.5px] text-[var(--muted)]"><span>{tt('admin.workers.last_answer', seen(w))}</span><span>· {BROWSER[w.browser]}</span>{h?.gpu && <span>· {h.gpu.name}</span>}
              <span className="ml-auto inline-flex items-center gap-1 font-[500] text-[var(--fg)] opacity-0 transition-opacity group-hover:opacity-100">{tt('admin.workers.details')}<Icon icon={ArrowRight01Icon} size={14} /></span></div>
          </Link></motion.div>; })}</div>}
    {me.super && <TurnSection />}
    {me.super && <ServerCode open={code} onOpenChange={setCode} onAdd={() => setAdd(true)} />}
    <Dialog open={add} onOpenChange={setAdd} title={tt('admin.workers.add_server')} description={tt('admin.workers.the_browser_and_stream_services')}><form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); try { await api('/admin/workers', { method: 'POST', json: f }); toast.success(tt('admin.workers.server_added')); setAdd(false); router.push(`/admin/servers/${f.id}`); setF({ id: '', browserUrl: '', streamerUrl: '', browser: 'firefox' }); } catch (x) { toast.error((x as Error).message); } load(); }}>
      <Field label={tt('admin.workers.short_name')}><Input required maxLength={32} pattern="(?!turn$)[a-z0-9\-]+" title={tt('admin.workers.lowercase_letters_digits_and_hyphens')} placeholder="w2" value={f.id} onChange={(e) => setF({ ...f, id: e.target.value.trim() })} /></Field>
      <Field label={tt('admin.workers.browser_address')}><Input required type="url" placeholder="http://worker2:9400" value={f.browserUrl} onChange={(e) => setF({ ...f, browserUrl: e.target.value })} /></Field>
      <Field label={tt('admin.workers.stream_address')}><Input required type="url" placeholder="http://streamer2:9500" value={f.streamerUrl} onChange={(e) => setF({ ...f, streamerUrl: e.target.value })} /></Field>
      <div className="space-y-1.5"><p className="text-sm">{tt('common.browser')}</p><BrowserPick list={loads} value={f.browser} onChange={(browser) => setF({ ...f, browser })} /><p className="text-[12.5px] text-[var(--muted)]">{tt('admin.workers.browser_hint')}</p></div><Button className="w-full">{tt('common.add')}</Button></form></Dialog>
  </Page>;
}

/** One server: live figures and facts to read; region and capacity change only through Edit. */
export function WorkerDetail() {
  const { id = '' } = useParams<{ id: string }>(); const router = useRouter();
  const { data, err, load } = usePoll<W[]>(() => api('/admin/workers'), 10_000); const w = data?.find((x) => x.id === id);
  const [busy, setBusy] = useState(false); const roles = useRoles(); const loads = useLoads();
  const back = <Back to="/admin/servers" label={tt('common.servers')} />;
  if (!w) return <Page back={back} title={id}><Card flush>{err ? <Failed why={err} retry={load} /> : data ? <Empty>{tt('admin.workers.this_server_wasnt_found')}</Empty> : <Loading n={4} />}</Card></Page>;
  const h = w.health, [label, tone] = state(w); const open = () => router.push(`/admin/servers/${w.id}/edit`);
  const patch = async (json: object, done: string) => { setBusy(true); try { await api(`/admin/workers/${w.id}`, { method: 'PATCH', json }); toast.success(done); load(); return true; } catch (e) { toast.error((e as Error).message); return false; } finally { setBusy(false); } };
  const remove = async () => { if (!(await confirmAsk({ title: tt('admin.workers.remove_from_the_list', w.id), description: tt('admin.workers.the_machine_keeps_running_it'), confirm: tt('common.remove'), danger: true }))) return;
    try { await api(`/admin/workers/${w.id}`, { method: 'DELETE' }); toast.success(tt('admin.workers.server_removed')); router.replace('/admin/servers'); } catch (e) { toast.error((e as Error).message); } };
  return <Page back={back} title={w.id} meta={<Tag tone={tone}>{label}</Tag>} desc={tt('admin.workers.last_answer', seen(w))}
    actions={<div className="flex gap-2"><Button variant="ghost" size="sm" onClick={remove} className="text-[var(--red)] hover:bg-[var(--red-soft)]"><Icon icon={Delete02Icon} size={15} />{tt('common.remove')}</Button><Button size="sm" variant="outline" onClick={open}><Icon icon={PencilEdit02Icon} size={15} />{tt('common.edit')}</Button></div>}>
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-4">
        <Card title={tt('admin.workers.resources')} desc={tt('admin.workers.refreshes_every_10_seconds')}>{h ? <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">{meters(h).map(([l, t, p]) => <Meter key={l} label={l} text={t} part={p} />)}
          {h.gpu ? <Meter label={h.gpu.name} text={percent(h.gpu.util)} part={h.gpu.util / 100} /> : <div className="text-[13px]"><span className="text-[var(--muted)]">{tt('admin.workers.graphics_card')}</span><p className="mt-0.5">{tt('admin.workers.none_using_the_processor')}</p></div>}</div>
          : <p className="text-[13px] text-[var(--muted)]">{tt('admin.workers.the_server_isnt_answering_make')}</p>}</Card>
        <Card title={tt('common.browser')} desc={tt('admin.workers.browser_desc')} side={<button type="button" onClick={open} className="text-[12.5px] font-[500] text-[var(--accent)] hover:underline">{tt('common.edit')}</button>}><ServerBrowser w={w} loads={loads} /></Card>
        <Card title={tt('admin.workers.new_sessions')} side={<Switch checked={w.enabled} disabled={busy} onCheckedChange={(enabled) => patch({ enabled }, enabled ? tt('admin.workers.is_enabled', w.id) : tt('admin.workers.no_longer_takes_new_sessions', w.id))} aria-label={tt('admin.workers.takes_new_sessions')} />}>
          <p className="text-[13px] text-[var(--muted)]">{w.enabled ? tt('admin.workers.this_server_takes_new_sessions', w.maxSessions) : tt('admin.workers.off_open_sessions_carry_on')}</p></Card>
      </div>
      <div className="space-y-4">
        <Card title={tt('common.access')} side={<button type="button" onClick={open} className="text-[12.5px] font-[500] text-[var(--accent)] hover:underline">{tt('common.edit')}</button>}>
          <Access w={w} roles={roles} />
          <p className="mt-3 text-[12px] leading-relaxed text-[var(--muted)]">{w.roles.length ? tt('admin.workers.only_rooms_of_accounts_holding') : tt('admin.workers.any_accounts_room_can_open')}</p></Card>
        <Card title={tt('common.region')} side={<button type="button" onClick={open} className="text-[12.5px] font-[500] text-[var(--accent)] hover:underline">{tt('common.edit')}</button>}>
          <Facts rows={[[tt('common.region'), w.region ? `${w.regionLabel || '–'} (${w.region})` : tt('admin.workers.no_region')], [tt('admin.workers.ping_address'), w.pingUrl || tt('admin.workers.this_site')], [tt('admin.workers.most_sessions_at_once'), String(w.maxSessions)]]} />
          <p className="mt-4 text-[12px] leading-relaxed text-[var(--muted)]">{tt('admin.workers.servers_with_a_region_are')}</p></Card>
        <Card title={tt('common.details')}><Facts rows={[[tt('common.internet_exit'), h ? h.tor ? tt('common.ready') : tt('admin.workers.not_ready') : '–'], [tt('admin.workers.browser_address'), <span className="font-mono text-[12.5px]">{w.browserUrl}</span>], [tt('admin.workers.stream_address'), <span className="font-mono text-[12.5px]">{w.streamerUrl}</span>]]} /></Card>
      </div>
    </div>
  </Page>;
}

/** Editing a server is its own page: where it runs, how much it takes, and who may use it. Nothing changes until Save. */
export function WorkerEdit() {
  const { id = '' } = useParams<{ id: string }>(); const router = useRouter();
  const { data, err, load } = usePoll<W[]>(() => api('/admin/workers'), 0); const w = data?.find((x) => x.id === id); const roles = useRoles(); const loads = useLoads();
  const [f, setF] = useState<{ region: string; regionLabel: string; pingUrl: string; maxSessions: string; roles: string[]; browser: BrowserId } | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => { if (w && !f) setF({ region: w.region, regionLabel: w.regionLabel, pingUrl: w.pingUrl, maxSessions: String(w.maxSessions), roles: w.roles, browser: w.browser }); }, [w]);
  const back = <Back to={`/admin/servers/${id}`} label={id} />;
  if (!w || !f) return <Page back={back} title={tt('admin.workers.edit_server', id)}><Card flush>{err ? <Failed why={err} retry={load} /> : data ? <Empty>{tt('admin.workers.this_server_wasnt_found')}</Empty> : <Loading n={4} />}</Card></Page>;
  const n = Number(f.maxSessions), bad = !/^[a-z0-9-]{0,32}$/.test(f.region.trim().toLowerCase()) ? tt('admin.workers.the_region_code_must_be') : !(n >= 1 && n <= 64 && Number.isInteger(n)) ? tt('admin.workers.sessions_must_be_between_1') : f.pingUrl.trim() && !/^https?:\/\/\S+$/.test(f.pingUrl.trim()) ? tt('admin.workers.the_ping_address_must_start') : '';
  const dirty = f.region !== w.region || f.regionLabel !== w.regionLabel || f.pingUrl !== w.pingUrl || n !== w.maxSessions || f.roles.join() !== w.roles.join() || f.browser !== w.browser;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const save = async () => { if (bad) return; setBusy(true); try { await api(`/admin/workers/${w.id}`, { method: 'PATCH', json: { region: f.region.trim().toLowerCase(), regionLabel: f.regionLabel.trim(), pingUrl: f.pingUrl.trim(), maxSessions: n, roles: f.roles, browser: f.browser } }); toast.success(tt('common.saved')); load(); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } };
  const paid = roles.filter((r) => !r.base);
  return <Page back={back} title={tt('admin.workers.edit_server', w.id)} desc={tt('admin.workers.changes_apply_to_new_sessions')}>
    <SaveTop open={dirty} busy={busy} bad={!!bad} text={bad || tt('admin.workers.theres_an_unsaved_change')} onDrop={() => setF({ region: w.region, regionLabel: w.regionLabel, pingUrl: w.pingUrl, maxSessions: String(w.maxSessions), roles: w.roles, browser: w.browser })} onSave={save} />
    <div className="max-w-[760px] space-y-4">
      <Card title={tt('common.access')} desc={tt('admin.workers.if_you_pick_roles_the')}>
        <MultiSelect label={tt('admin.workers.who_can_use_it')} value={f.roles} onChange={(roles) => setF({ ...f, roles })} placeholder={tt('admin.workers.everyone')} search={tt('common.search_roles')} empty={tt('common.role_not_found')}
          options={paid.map((r) => ({ value: r.id, label: r.name, icon: r.badge ? <Badge k={r.badge} size={14} /> : undefined, hint: tt('common.people', r.manual + r.subscribers) }))} />
        <p className="mt-3 text-[12.5px] text-[var(--muted)]">{f.roles.length ? tt('admin.workers.only_rooms_of_accounts_holding_2', f.roles.length) : tt('admin.workers.right_now_any_accounts_room')}</p></Card>
      <Card title={tt('common.region')} desc={tt('admin.workers.servers_with_a_region_are')}>
        <div className="grid gap-4 sm:grid-cols-2"><Field label={tt('admin.workers.region_code')}><Input value={f.region} onChange={set('region')} placeholder="eu-central" maxLength={32} /></Field><Field label={tt('admin.workers.region_name')}><Input value={f.regionLabel} onChange={set('regionLabel')} placeholder="Frankfurt" maxLength={40} /></Field></div>
        <div className="mt-4"><Field label={tt('admin.workers.ping_address')} hint={tt('admin.workers.a_public_address_near_the')}><Input value={f.pingUrl} onChange={set('pingUrl')} placeholder={tt('admin.workers.empty_this_site')} /></Field></div></Card>
      <Card title={tt('common.browser')} desc={tt('admin.workers.browser_hint')}><BrowserPick list={loads} value={f.browser} onChange={(browser) => setF({ ...f, browser })} /></Card>
      <Card title={tt('admin.workers.capacity')}>
        <Field label={tt('admin.workers.most_sessions_at_once')} hint={tt('admin.workers.depends_on_the_machines_power')}><Input type="number" min={1} max={64} step={1} value={f.maxSessions} onChange={set('maxSessions')} className="w-32 tabular-nums" /></Field></Card>
    </div>
  </Page>;
}
