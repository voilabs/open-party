"use client";
// Where the team hears about trouble: a server or region going down and coming back, a new report. Each channel picks its events.
// Webhook addresses are write-only: the page shows only the host and the last characters.
import { useState } from 'react';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { Add01Icon, Alert02Icon, CheckmarkCircle02Icon, Delete02Icon, DiscordIcon, Mail01Icon, PencilEdit02Icon, SlackIcon, WebhookIcon } from '@hugeicons/core-free-icons';
import { say, tt } from '@/i18n';
import { confirmAsk } from '@/components/ask';
import { Button, Checkbox, Dialog, Field, Icon, Input, Switch } from '@/components/ui';
import { api, cn } from '@/lib/utils';
import { Card, Empty, Failed, Loading, Page, Tag, ago, usePoll } from './kit';

type Kind = 'discord' | 'slack' | 'webhook' | 'email';
type Ch = { id: string; kind: Kind; name: string; target: string; events: string[]; enabled: boolean };
type Log = { at: number; channel: string; kind: Kind; event: string; title: string; ok: boolean; error?: string };
type D = { channels: Ch[]; log: Log[]; events: string[] };
const KINDS: [Kind, string, any, string][] = [['discord', 'Discord', DiscordIcon, 'https://discord.com/api/webhooks/…'], ['slack', 'Slack', SlackIcon, 'https://hooks.slack.com/services/…'], ['webhook', tt('common.webhook'), WebhookIcon, 'https://ornek.com/hook'], ['email', tt('common.email'), Mail01Icon, 'ops@ornek.com, ben@ornek.com']];
const EVENT: Record<string, [string, string]> = { 'server.down': [tt('admin.notifications.server_down'), tt('admin.notifications.after_30_seconds_without_an')], 'server.up': [tt('admin.notifications.server_back'), tt('admin.notifications.when_it_answers_again')], 'region.down': [tt('admin.notifications.region_down'), tt('admin.notifications.when_every_server_in_the')], 'region.up': [tt('admin.notifications.region_up'), tt('admin.notifications.when_a_server_in_the')], 'report.new': [tt('admin.notifications.new_report'), tt('admin.notifications.when_a_room_is_reported')], test: [tt('admin.notifications.test_2'), ''] };
const kindOf = (k: Kind) => KINDS.find((x) => x[0] === k)!;

export function Notifications() {
  const { data, err, load } = usePoll<D>(() => api('/admin/notify'), 30_000);
  const [form, setForm] = useState<(Omit<Ch, 'id' | 'target'> & { id?: string; target: string }) | null>(null); const [busy, setBusy] = useState(false); const [testing, setTesting] = useState('');
  const save = async () => { if (!form) return; setBusy(true); try { await api('/admin/notify', { method: 'POST', json: { ...form, target: form.target.trim() || undefined } }); toast.success(form.id ? tt('admin.notifications.channel_updated') : tt('admin.notifications.channel_added')); setForm(null); await load(); } catch (e) { toast.error(say((e as Error).message)); } setBusy(false); };
  const test = async (c: Ch) => { setTesting(c.id); try { await api(`/admin/notify/${c.id}/test`, { method: 'POST' }); toast.success(tt('admin.notifications.test_notification_sent')); } catch (e) { toast.error(say((e as Error).message)); } setTesting(''); load(); };
  const toggle = async (c: Ch, enabled: boolean) => { try { await api('/admin/notify', { method: 'POST', json: { id: c.id, kind: c.kind, name: c.name, events: c.events, enabled } }); load(); } catch (e) { toast.error(say((e as Error).message)); } };
  const drop = async (c: Ch) => { if (!(await confirmAsk({ title: tt('common.delete_2', c.name), description: tt('admin.notifications.this_channel_will_no_longer'), confirm: tt('common.delete'), danger: true }))) return; try { await api(`/admin/notify/${c.id}`, { method: 'DELETE' }); toast.success(tt('admin.notifications.channel_deleted')); load(); } catch (e) { toast.error(say((e as Error).message)); } };
  return <Page title={tt('admin.notifications.title')} desc={tt('admin.notifications.the_team_is_told_when')}
    actions={<Button onClick={() => setForm({ kind: 'discord', name: '', target: '', events: ['server.down', 'server.up', 'region.down', 'region.up'], enabled: true })}><Icon icon={Add01Icon} size={15} />{tt('admin.notifications.add_channel')}</Button>}>
    {err ? <Card flush><Failed why={say(err)} retry={load} /></Card> : !data ? <Card flush><Loading n={3} /></Card> : <div className="space-y-4">
      {data.channels.length ? <div className="grid gap-3 md:grid-cols-2"><AnimatePresence initial={false}>{data.channels.map((c) => { const [, label, ic] = kindOf(c.kind);
        return <motion.section key={c.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }} className={cn('a-card p-5 transition-opacity', !c.enabled && 'opacity-60')}>
          <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-[var(--soft)]"><Icon icon={ic} size={19} /></span>
            <div className="min-w-0 flex-1"><p className="truncate font-[600]">{c.name}</p><p className="truncate font-mono text-[12px] text-[var(--muted)]">{label} · {c.target}</p></div>
            <Switch checked={c.enabled} onCheckedChange={(v) => toggle(c, v)} /></div>
          <div className="mt-4 flex flex-wrap gap-1.5">{c.events.length ? c.events.map((e) => <Tag key={e} tone={e.endsWith('down') ? 'bad' : e.endsWith('up') ? 'ok' : 'off'}>{EVENT[e]?.[0] ?? e}</Tag>) : <span className="text-[12.5px] text-[var(--muted)]">{tt('admin.notifications.no_events_selected')}</span>}</div>
          <div className="mt-4 flex gap-1.5 border-t border-[var(--line)] pt-3"><Button size="sm" variant="soft" disabled={testing === c.id} onClick={() => test(c)}>{testing === c.id ? tt('common.sending') : tt('admin.notifications.test')}</Button>
            <Button size="sm" variant="ghost" onClick={() => setForm({ ...c, target: '' })}><Icon icon={PencilEdit02Icon} size={14} />{tt('common.edit')}</Button>
            <Button size="sm" variant="ghost" className="ml-auto text-[var(--red)]" onClick={() => drop(c)}><Icon icon={Delete02Icon} size={14} /></Button></div>
        </motion.section>; })}</AnimatePresence></div>
        : <Card><div className="py-8 text-center"><p className="font-[600]">{tt('admin.notifications.no_channels_yet')}</p><p className="mt-1 text-[13px] text-[var(--muted)]">{tt('admin.notifications.add_a_discord_channel_slack')}</p></div></Card>}
      <Card title={tt('admin.notifications.recently_sent')} flush>{data.log.length ? <div className="divide-y divide-[var(--line)]">{data.log.slice(0, 20).map((l, i) => <div key={i} className="flex items-center gap-3 px-5 py-3">
        <Icon icon={l.ok ? CheckmarkCircle02Icon : Alert02Icon} size={16} className={l.ok ? 'text-emerald-400' : 'text-[#EB5757]'} />
        <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-[500]">{l.title}</p><p className="truncate text-[12px] text-[var(--muted)]">{l.channel} · {EVENT[l.event]?.[0] ?? l.event}{l.error ? ` · ${l.error}` : ''}</p></div>
        <span className="shrink-0 text-[12px] text-[var(--subtle)]">{ago(l.at)}</span></div>)}</div> : <Empty>{tt('admin.notifications.no_notifications_sent_yet')}</Empty>}</Card>
    </div>}
    <Dialog open={!!form} onOpenChange={(v) => !v && setForm(null)} title={form?.id ? tt('admin.notifications.edit_channel') : tt('admin.notifications.add_channel')}>{form && <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
      <div role="radiogroup" className="grid grid-cols-4 gap-1.5">{KINDS.map(([k, l, ic]) => <button key={k} type="button" role="radio" aria-checked={form.kind === k} onClick={() => setForm({ ...form, kind: k, target: '' })} className={cn('relative flex flex-col items-center gap-1.5 rounded-[12px] py-3 text-[12px] font-[550] transition-colors', form.kind === k ? 'bg-[var(--sel)] text-[var(--fg)]' : 'bg-[var(--field)] text-[var(--muted)] hover:bg-[var(--field-hover)]')}><Icon icon={ic} size={18} />{l}</button>)}</div>
      <Field label={tt('common.name')}><Input value={form.name} maxLength={60} placeholder={tt('admin.notifications.e_g_team_channel')} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
      <Field label={form.kind === 'email' ? tt('admin.notifications.recipients') : tt('admin.notifications.webhook_address')} hint={form.id ? tt('admin.notifications.leave_empty_to_keep_it') : form.kind === 'discord' ? tt('admin.notifications.discord_channel_settings_integrations_webhooks') : form.kind === 'slack' ? tt('admin.notifications.turn_on_incoming_webhooks_in') : form.kind === 'email' ? tt('admin.notifications.separate_with_commas_an_email') : tt('admin.notifications.json_is_sent_to_this')}>
        <Input value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} placeholder={form.id ? tt('admin.notifications.saved') : kindOf(form.kind)[3]} className="font-mono text-[13px]" /></Field>
      <div><p className="mb-2 text-sm font-medium">{tt('admin.notifications.events')}</p><div className="space-y-1">{(data?.events ?? []).map((e) => <label key={e} className="flex cursor-pointer items-center gap-3 rounded-[12px] px-3 py-2.5 transition-colors hover:bg-[var(--hover)]">
        <Checkbox checked={form.events.includes(e)} onCheckedChange={(v) => setForm({ ...form, events: v ? [...form.events, e] : form.events.filter((x) => x !== e) })} />
        <span className="min-w-0 flex-1"><span className="block text-[13px] font-[550]">{EVENT[e]?.[0] ?? e}</span><span className="block text-[12px] text-[var(--muted)]">{EVENT[e]?.[1]}</span></span></label>)}</div></div>
      <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={() => setForm(null)}>{tt('common.cancel')}</Button><Button disabled={busy || (!form.id && !form.target.trim())}>{form.id ? tt('common.save') : tt('common.add')}</Button></div></form>}</Dialog>
  </Page>;
}
