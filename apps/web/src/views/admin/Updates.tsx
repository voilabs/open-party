"use client";
// Updating the machines without signing in to them. Süper Admin only. Each machine does the work itself (install.sh, `agent`);
// this page asks and shows how far it is. The main server goes away for a moment while its own turn comes, which is normal here.
import { useState } from 'react';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { Alert02Icon, CheckmarkCircle02Icon, CloudDownloadIcon, Copy01Icon, RefreshIcon, Route01Icon, ServerStack01Icon } from '@hugeicons/core-free-icons';
import { say, tt } from '@/i18n';
import { Button, Icon } from '@/components/ui';
import { confirmAsk } from '@/components/ask';
import { api, cn } from '@/lib/utils';
import { Card, Failed, Line, Loading, Page, Tag, usePoll, when } from './kit';

type Version = { revision: string; created: string };
type Machine = { id: string; name?: string; turn?: boolean; names: string[]; live: number; up: boolean; asked: boolean; supported: boolean; alive: boolean; pending: boolean; phase: 'idle' | 'working' | 'done' | 'failed'; step: string; error: string; built: boolean; version: Version | null };
type Data = { latest: Version | null; machines: Machine[] };
const STEPS = ['backup', 'download', 'start'] as const;
const EASE = [0.22, 1, 0.36, 1] as const;

const busy = (m: Machine) => m.pending || (m.alive && m.phase === 'working') || (!m.up && m.asked);
/** A TURN server has only our files, not an image: right after a change they are newer than the images still being built. */
const old = (m: Machine, l: Version | null) => !!l && !!m.version && m.version.revision !== l.revision && !(m.turn && Date.parse(m.version.created) > Date.parse(l.created));
const nameOf = (m: Machine) => m.id === 'main' ? tt('admin.updates.main_server') : m.name ?? m.id;
const versionOf = (v: Version) => tt('admin.updates.version', when(v.created), v.revision.slice(0, 7));

/** Backup, download, restart: three bars, the current one breathing. */
function Progress({ m }: { m: Machine }) {
  const at = m.pending ? -1 : !m.up ? 2 : STEPS.indexOf(m.step as (typeof STEPS)[number]);
  const text = at < 0 ? tt('admin.updates.waiting') : [tt('admin.updates.step_backup'), tt('admin.updates.step_download'), tt('admin.updates.step_start')][at];
  return <div className="w-full pt-1" role="status">
    <div className="flex gap-1.5">{STEPS.map((s, i) => <span key={s} className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--hover)]">
      <motion.span className="block h-full rounded-full bg-[var(--accent)]" initial={false} animate={i < at ? { width: '100%', opacity: 1 } : i === at ? { width: ['15%', '85%'], opacity: [0.6, 1] } : { width: '0%', opacity: 1 }}
        transition={i === at ? { duration: 1.6, repeat: Infinity, repeatType: 'mirror', ease: 'easeInOut' } : { duration: 0.4, ease: EASE }} /></span>)}</div>
    <AnimatePresence mode="wait" initial={false}><motion.p key={text} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }} className="mt-2 text-[12.5px] text-[var(--muted)]">{text}</motion.p></AnimatePresence>
  </div>;
}
/** What to run once on a machine whose service is not there yet. */
function Once({ m }: { m: Machine }) {
  const cmd = m.supported ? 'sudo /opt/openparty/openparty remote on' : 'sudo /opt/openparty/openparty update';
  const copy = () => navigator.clipboard.writeText(cmd).then(() => toast.success(tt('common.copied')), () => toast.error(tt('common.couldnt_copy')));
  return <div className="w-full pt-1"><p className="text-[12.5px] leading-relaxed text-[var(--muted)]">{m.supported ? tt('admin.updates.service_off') : tt('admin.updates.not_supported')}</p>
    <div className="mt-2 flex items-center gap-2 rounded-[12px] bg-[var(--field)] py-1.5 pl-3.5 pr-1.5"><code className="min-w-0 flex-1 text-[12.5px] [overflow-wrap:anywhere]">{cmd}</code>
      <Button size="iconSm" variant="ghost" aria-label={tt('common.copy')} title={tt('common.copy')} onClick={copy}><Icon icon={Copy01Icon} size={15} /></Button></div></div>;
}

export function Updates() {
  const { data, err, load } = usePoll<Data>(() => api('/admin/updates'), 4000); const [sending, setSending] = useState(false); const [checking, setChecking] = useState(false);
  if (!data) return <Page title={tt('admin.updates.title')}><Card flush>{err ? <Failed why={say(err)} retry={load} /> : <Loading n={3} />}</Card></Page>;
  const { latest, machines } = data, ready = machines.filter((m) => m.alive && !busy(m)), due = ready.filter((m) => old(m, latest)), running = machines.some(busy);
  // The API itself is restarting: the last answer still says "working", and the next one will come from the new version.
  const away = !!err && machines.some((m) => m.id === 'main' && busy(m));

  const check = async () => { setChecking(true); try { const r = await api<Data>('/admin/updates?check=1'); await load(); if (!r.latest) toast.error(tt('admin.updates.cant_check')); else if (!r.machines.some((m) => old(m, r.latest))) toast.success(tt('admin.updates.nothing_new')); } catch (e) { toast.error(say((e as Error).message)); } finally { setChecking(false); } };
  const update = async (list: Machine[]) => {
    const live = list.reduce((a, m) => a + m.live, 0), main = list.some((m) => m.id === 'main'), turn = list.some((m) => m.turn), node = list.some((m) => m.id !== 'main' && !m.turn);
    if (!(await confirmAsk({ title: list.length > 1 ? tt('admin.updates.ask_many', list.length) : tt('admin.updates.ask_one', nameOf(list[0])),
      description: [live ? tt('admin.updates.ask_rooms', live) : '', main ? tt('admin.updates.ask_main') : node ? tt('admin.updates.ask_node') : '', turn ? tt('admin.updates.ask_turn') : ''].filter(Boolean).join(' '), confirm: tt('admin.updates.update'), danger: live > 0 }))) return;
    setSending(true); try { await api('/admin/updates', { method: 'POST', json: { ids: list.map((m) => m.id) } }); toast.success(tt('admin.updates.asked')); } catch (e) { toast.error(say((e as Error).message)); } finally { setSending(false); await load(); }
  };

  const [icon, tone, head, sub] = running ? [RefreshIcon, 'text-[var(--accent)]', tt('admin.updates.running'), away ? tt('admin.updates.away') : tt('admin.updates.running_desc')]
    : due.length ? [CloudDownloadIcon, 'text-[var(--accent)]', tt('admin.updates.new_ready'), versionOf(latest!)]
    : !latest ? [Alert02Icon, 'text-[var(--muted)]', tt('admin.updates.unknown'), tt('admin.updates.unknown_desc')]
    : machines.some((m) => old(m, latest)) ? [CloudDownloadIcon, 'text-[var(--accent)]', tt('admin.updates.new_ready'), versionOf(latest)]
    : machines.every((m) => m.version) ? [CheckmarkCircle02Icon, 'text-emerald-400', tt('admin.updates.up_to_date'), versionOf(latest)]
    : [CloudDownloadIcon, 'text-[var(--muted)]', tt('admin.updates.newest'), versionOf(latest)];
  return <Page title={tt('admin.updates.title')} desc={tt('admin.updates.desc')}>
    <section className="a-card flex flex-wrap items-center gap-4 p-5">
      <motion.span key={head} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', bounce: 0.3, duration: 0.5 }} className={cn('grid size-11 place-items-center rounded-[14px] bg-[var(--hover)]', tone)}>
        <motion.span animate={running ? { rotate: 360 } : { rotate: 0 }} transition={running ? { duration: 1.6, repeat: Infinity, ease: 'linear' } : { duration: 0 }} className="grid"><Icon icon={icon} size={20} /></motion.span></motion.span>
      <div className="min-w-0 flex-1 basis-60"><p className="font-[600]">{head}</p><p className="mt-0.5 text-[13px] text-[var(--muted)]">{sub}</p></div>
      <div className="flex flex-wrap gap-2"><Button variant="soft" size="sm" disabled={checking || running} onClick={check}>{checking ? tt('admin.updates.checking') : tt('admin.updates.check')}</Button>
        {due.length > 1 && <Button size="sm" disabled={sending} onClick={() => update(due)}>{tt('admin.updates.update_all')}</Button>}</div>
    </section>
    <Card flush title={tt('admin.updates.machines')}>{machines.map((m, i) => { const on = busy(m), late = old(m, latest);
      return <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05, duration: 0.28, ease: EASE }}><Line>
        <Icon icon={m.turn ? Route01Icon : ServerStack01Icon} size={18} className="text-[var(--muted)]" />
        <div className="min-w-0 flex-1 basis-52"><p className="text-[13.5px] font-[550]">{nameOf(m)}{m.turn && <span className="ml-1.5 font-normal text-[var(--muted)]">{tt('admin.workers.code_turn')}</span>}{m.names.length > 0 && <span className="ml-1.5 font-normal text-[var(--muted)]">{tt('admin.updates.with', m.names.join(', '))}</span>}</p>
          <p className="mt-0.5 text-[12.5px] text-[var(--muted)]">{m.version ? versionOf(m.version) : m.built ? tt('admin.updates.built_here') : tt('admin.updates.version_unknown')}</p></div>
        {on ? <Tag tone="brand">{tt('admin.updates.updating')}</Tag> : !m.up ? <Tag tone="bad">{tt('common.no_response')}</Tag> : m.phase === 'failed' && m.alive ? <Tag tone="bad">{tt('admin.updates.failed')}</Tag>
          : late ? <Tag tone="warn">{tt('admin.updates.old')}</Tag> : m.version && latest ? <Tag tone="ok">{tt('admin.updates.current')}</Tag> : null}
        {m.alive && !on && (late || m.built || m.phase === 'failed' || !latest || !m.version) && <Button size="sm" variant={late ? undefined : 'soft'} disabled={sending} onClick={() => update([m])}>{m.phase === 'failed' ? tt('common.try_again') : tt('admin.updates.update')}</Button>}
        {on ? <Progress m={m} /> : m.up && !m.alive ? <Once m={m} /> : null}
        <AnimatePresence initial={false}>{!on && m.alive && m.phase === 'failed' && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="w-full overflow-hidden">
          <p className="pt-1 text-[12.5px] leading-relaxed text-[var(--muted)]">{tt('admin.updates.failed_desc')}</p>{m.error && <pre className="mt-2 whitespace-pre-wrap rounded-[12px] bg-[var(--field)] px-3.5 py-2.5 text-[12px] [overflow-wrap:anywhere]">{m.error}</pre>}</motion.div>}</AnimatePresence>
      </Line></motion.div>; })}</Card>
    <p className="px-1 text-[12.5px] leading-relaxed text-[var(--muted)]">{tt('admin.updates.turn_note')}</p>
  </Page>;
}
