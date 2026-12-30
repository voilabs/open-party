"use client";
// How the rooms' browsers reach the internet, so whose address sites see: Tor's, this server's, a proxy's or the TURN machine's.
// Süper Admin only. A new way is tried by the server first; until it works, rooms stay on the one they have (exit.ts on the server).
import { useEffect, useState } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { Alert02Icon, CheckmarkCircle02Icon, CloudIcon, Globe02Icon, HierarchySquare01Icon, IncognitoIcon, RefreshIcon, Route01Icon, ServerStack01Icon } from '@hugeicons/core-free-icons';
import { say, tt } from '@/i18n';
import { Button, Icon, Input, Select } from '@/components/ui';
import { confirmAsk } from '@/components/ask';
import { api, cn } from '@/lib/utils';
import { Card, Failed, Line, Loading, Page, Tag, usePoll, type Tone } from './kit';
import { Copyable } from './ServerCode';

type Mode = 'tor' | 'direct' | 'warp' | 'proxy' | 'turn';
type Choice = { mode: Mode; kind?: 'socks5' | 'http'; host?: string; port?: number; user?: string; pass?: boolean };
type Cfg = { now: Choice; next: Choice | null; tried: { state: string; at: number } | null; turnHost: string; port: number;
  servers: { id: string; up: boolean; ready: boolean; tor?: boolean; state?: string; ip?: string; ms?: number }[]; machines: { id: string; name: string; alive: boolean; can: boolean; has: boolean }[] };
const MODES: [Mode, any, string, string][] = [
  ['tor', IncognitoIcon, tt('admin.exit.tor'), tt('admin.exit.tor_desc')], ['warp', CloudIcon, tt('admin.exit.warp'), tt('admin.exit.warp_desc')],
  ['turn', Route01Icon, tt('admin.exit.turn'), tt('admin.exit.turn_desc')],
  ['proxy', HierarchySquare01Icon, tt('admin.exit.proxy'), tt('admin.exit.proxy_desc')],
  ['direct', Globe02Icon, tt('admin.exit.direct'), tt('admin.exit.direct_desc')]];
const nameOf = (m: Mode) => MODES.find((x) => x[0] === m)![2];
const ease = [0.22, 1, 0.36, 1] as const, open = { initial: { height: 0, opacity: 0 }, animate: { height: 'auto', opacity: 1 }, exit: { height: 0, opacity: 0 }, transition: { duration: .22, ease } };
/** Why a way out does not work, in words that say what to do. */
const why = (mode: Mode, state?: string, port?: number) => state === 'login' ? (mode === 'turn' ? tt('admin.exit.why_key') : tt('admin.exit.why_login')) : state === 'silent' ? (mode === 'turn' ? tt('admin.exit.why_port', port ?? '') : mode === 'warp' ? tt('admin.exit.why_warp') : tt('admin.exit.why_silent'))
  : state === 'self' ? tt('admin.exit.why_self') : state === 'setup' ? tt('admin.exit.why_setup') : state === 'cert' ? tt('admin.exit.why_cert') : state === 'site' ? tt('admin.exit.why_site') : state === 'old' ? tt('admin.exit.why_old') : state === 'server' ? tt('admin.exit.why_server') : tt('admin.exit.checking');
const Field = ({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) => <label className={cn('block min-w-0', className)}><span className="mb-1.5 block text-[12.5px] font-[500] text-[var(--muted)]">{label}</span>{children}</label>;

/** A pasted address like socks5://name:password@host:1080 fills the whole form. */
function pasted(text: string) {
  const m = text.trim().match(/^(?:(socks5h?|https?):\/\/)?(?:([^:@/\s]+)(?::([^@/\s]*))?@)?([a-z0-9.-]+):(\d{1,5})\/?$/i); if (!m) return null; const de = (x = '') => { try { return decodeURIComponent(x); } catch { return x; } };
  return { ...(m[1] ? { kind: (/^http/i.test(m[1]) ? 'http' : 'socks5') as 'http' | 'socks5' } : {}), host: m[4], port: m[5], ...(m[2] ? { user: de(m[2]), pass: de(m[3]) } : {}) };
}

export function Exit() {
  const { data: s, err, load } = usePoll<Cfg>(() => api('/admin/exit'), 4000); const [pick, setPick] = useState<Mode | null>(null); const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ kind: 'socks5' as 'socks5' | 'http', host: '', port: '', user: '', pass: '' }); const [at, setAt] = useState(''); const [terms, setTerms] = useState(false);
  const known = s && ([s.next, s.now].find((c) => c?.mode === 'proxy') ?? null), turn = s && ([s.next, s.now].find((c) => c?.mode === 'turn') ?? null), key = JSON.stringify([known, turn]);
  useEffect(() => { if (known) setF({ kind: known.kind ?? 'socks5', host: known.host ?? '', port: String(known.port ?? ''), user: known.user ?? '', pass: '' }); if (turn) setAt(`${turn.host}:${turn.port}`); }, [key]);   // the page refreshes itself: what is being typed stays
  if (!s) return <Page title={tt('admin.exit.title')}><Card flush>{err ? <Failed why={say(err)} retry={load} /> : <Loading n={3} />}</Card></Page>;

  const cur = pick ?? s.next?.mode ?? s.now.mode, chosen = s.next ?? s.now, machine = s.machines.find((m) => m.alive && m.can);
  const same = cur === chosen.mode && (cur === 'proxy' ? f.kind === known?.kind && f.host.trim() === known?.host && f.port === String(known?.port) && f.user.trim() === (known?.user ?? '') && !f.pass : cur === 'turn' ? at.trim() === `${turn?.host}:${turn?.port}` : true);
  const [host, port] = at.trim().split(':'), ready = cur === 'proxy' ? !!f.host.trim() && /^\d+$/.test(f.port) : cur === 'warp' ? terms : cur !== 'turn' || (!!machine && !!(host || s.turnHost) && (!port || /^\d+$/.test(port)));
  const drop = async () => { setBusy(true); try { await api('/admin/exit/next', { method: 'DELETE' }); toast.success(tt('admin.exit.dropped')); setPick(null); } catch (e) { toast.error(say((e as Error).message)); } await load(); setBusy(false); };
  const put = async (body: object) => { setBusy(true); try { const r = await api<Cfg>('/admin/exit', { method: 'PUT', json: body }); if (!r.next) toast.success(tt('admin.exit.now_on', nameOf(r.now.mode))); setPick(null); setF((o) => ({ ...o, pass: '' })); } catch (e) { toast.error(say((e as Error).message)); } await load(); setBusy(false); };
  const save = async () => {
    if (cur === 'direct' && !(await confirmAsk({ title: tt('admin.exit.direct_ask'), description: tt('admin.exit.direct_ask_desc'), confirm: tt('admin.exit.direct_yes'), danger: true }))) return;
    await put(cur === 'proxy' ? { mode: cur, kind: f.kind, host: f.host.trim(), port: Number(f.port), user: f.user.trim(), ...(f.pass ? { pass: f.pass } : {}) } : cur === 'turn' ? { mode: cur, ...(host ? { host } : {}), ...(port ? { port: Number(port) } : {}) } : cur === 'warp' ? { mode: cur, terms } : { mode: cur });
  };
  const split = (v: string) => { const p = pasted(v); if (p) setF((o) => ({ ...o, ...p })); return !!p; };
  const up = s.servers.filter((x) => x.up), works = up.some((x) => x.ready), ips = [...new Set(s.servers.map((x) => x.ip).filter(Boolean))] as string[], bad = up.find((x) => !x.ready && x.state && x.state !== 'ok');
  const row = (x: Cfg['servers'][number]): [Tone, string] => !x.up ? ['off', tt('admin.exit.server_away')] : x.tor ? x.ready ? ['ok', tt('admin.exit.always_tor')] : ['bad', tt('admin.exit.tor_wait')] : x.ready ? ['ok', x.ms !== undefined ? tt('admin.exit.works_ms', x.ms) : tt('admin.exit.works')] : ['bad', x.state && x.state !== 'ok' ? why(s.now.mode, x.state, s.now.port) : s.now.mode === 'tor' ? tt('admin.exit.tor_wait') : tt('admin.exit.checking')];
  const keyed = !!s.next && s.next.mode === 'turn' && !s.machines.some((m) => m.alive && m.has);

  return <Page title={tt('admin.exit.title')} desc={tt('admin.exit.desc')}><div className="space-y-4">
    <section className="a-card flex flex-wrap items-center gap-4 p-5">
      <motion.span key={`${s.now.mode}${works}`} initial={{ scale: .8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', bounce: .4, duration: .5 }} className={cn('grid size-11 place-items-center rounded-[14px]', works ? 'bg-emerald-500/15 text-emerald-400' : 'bg-[#EB5757]/15 text-[#EB5757]')}><Icon icon={MODES.find((x) => x[0] === s.now.mode)![1]} size={20} /></motion.span>
      <div className="min-w-0 flex-1 basis-60"><p className="font-[600] [overflow-wrap:anywhere]">{tt('admin.exit.now_on', nameOf(s.now.mode))}</p>
        <p className="mt-0.5 text-[13px] text-[var(--muted)] [overflow-wrap:anywhere]">{ips.length && works ? tt('admin.exit.sites_see', ips.join(', ')) : works ? tt('admin.exit.sites_see_tor') : !up.length ? tt('admin.exit.no_server') : bad ? why(s.now.mode, bad.state, s.now.port) : s.now.mode === 'tor' ? tt('admin.exit.tor_wait') : tt('admin.exit.checking')}</p></div>
      <Tag tone={works ? 'ok' : 'bad'}>{works ? tt('admin.exit.works') : tt('admin.exit.down')}</Tag>
    </section>
    <AnimatePresence initial={false}>{s.next && <motion.section key="next" role="status" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .25, ease }} className="a-card flex flex-wrap items-center gap-4 p-5">
      <span className={cn('grid size-11 place-items-center rounded-[14px]', s.tried && !keyed ? 'bg-amber-500/15 text-amber-400' : 'bg-[var(--hover)] text-[var(--accent)]')}>{s.tried && !keyed ? <Icon icon={Alert02Icon} size={20} /> : <motion.span className="grid" animate={{ rotate: 360 }} transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}><Icon icon={RefreshIcon} size={20} /></motion.span>}</span>
      <div className="min-w-0 flex-1 basis-60"><p className="font-[600]">{tt('admin.exit.trying', nameOf(s.next.mode))}</p><p className="mt-0.5 text-[13px] text-[var(--muted)]">{keyed ? tt('admin.exit.key_going') : why(s.next.mode, s.tried?.state, s.next.port)} {tt('admin.exit.until_then', nameOf(s.now.mode))}</p></div>
      <Button variant="ghost" size="sm" disabled={busy} onClick={drop}>{tt('common.cancel')}</Button></motion.section>}</AnimatePresence>
    <Card title={tt('admin.exit.choose')} desc={tt('admin.exit.choose_desc')}>
      <div role="radiogroup" aria-label={tt('admin.exit.choose')} className="grid gap-2 sm:grid-cols-2">{MODES.map(([m, icon, name, text], i) => { const on = cur === m; return <motion.button key={m} type="button" role="radio" aria-checked={on} onClick={() => setPick(m)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .04, duration: .25, ease }} whileTap={{ scale: .985 }}
        className={cn('relative flex items-start gap-3 rounded-[16px] p-4 text-left sm:last:odd:col-span-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand', on ? 'text-[var(--fg)]' : 'bg-[var(--soft)] hover:bg-[var(--hover)]')}>
        {on && <motion.span layoutId="exit-pick" transition={{ type: 'spring', bounce: .15, duration: .45 }} className="absolute inset-0 rounded-[16px] bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] ring-2 ring-inset ring-[var(--accent)]" />}
        <Icon icon={icon} size={20} className={cn('relative mt-0.5 shrink-0', on ? 'text-[var(--accent)]' : 'text-[var(--muted)]')} />
        <span className="relative min-w-0"><span className="flex flex-wrap items-center gap-2 text-[14px] font-[600]">{name}{m === s.now.mode && <Icon icon={CheckmarkCircle02Icon} size={15} className="text-emerald-400" />}</span><span className="mt-0.5 block text-[12.5px] leading-snug text-[var(--muted)]">{text}</span></span></motion.button>; })}</div>
      <AnimatePresence initial={false} mode="wait">
        {cur === 'proxy' && <motion.div key="proxy" {...open} className="overflow-hidden"><div className="grid gap-3 px-0.5 pb-1 pt-4 sm:grid-cols-12">
          <Field label={tt('admin.exit.kind')} className="sm:col-span-3"><Select value={f.kind} onChange={(v) => setF({ ...f, kind: v as 'http' })} options={[['socks5', 'SOCKS5'], ['http', 'HTTP']]} aria-label={tt('admin.exit.kind')} className="w-full min-w-0" /></Field>
          <Field label={tt('admin.exit.host')} className="sm:col-span-6"><Input value={f.host} spellCheck={false} onChange={(e) => setF({ ...f, host: e.target.value })} onBlur={() => split(f.host)} onPaste={(e) => { if (split(e.clipboardData.getData('text'))) e.preventDefault(); }} placeholder="proxy.example.com" className="font-mono text-[13px]" /></Field>
          <Field label={tt('admin.exit.port')} className="sm:col-span-3"><Input value={f.port} inputMode="numeric" maxLength={5} onChange={(e) => setF({ ...f, port: e.target.value.replace(/\D/g, '') })} placeholder="1080" className="font-mono text-[13px]" /></Field>
          <Field label={tt('admin.exit.user')} className="sm:col-span-6"><Input value={f.user} autoComplete="off" spellCheck={false} onChange={(e) => setF({ ...f, user: e.target.value })} placeholder={tt('admin.exit.optional')} /></Field>
          <Field label={tt('admin.exit.pass')} className="sm:col-span-6"><Input type="password" autoComplete="new-password" value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} placeholder={known?.pass && f.user.trim() === known.user && f.host.trim() === known.host ? tt('admin.exit.pass_saved') : tt('admin.exit.optional')} /></Field>
          <p className="text-[12.5px] leading-relaxed text-[var(--muted)] sm:col-span-12">{tt('admin.exit.proxy_note')}</p></div></motion.div>}
        {cur === 'turn' && <motion.div key="turn" {...open} className="overflow-hidden"><div className="space-y-4 px-0.5 pb-1 pt-4">
          {s.machines.length ? <div>{s.machines.map((m) => <Line key={m.id} className="px-2 py-2"><Icon icon={ServerStack01Icon} size={18} className="text-[var(--muted)]" /><span className="min-w-0 flex-1 text-[13.5px] font-[550] [overflow-wrap:anywhere]">{m.name}</span><Tag tone={!m.alive ? 'bad' : !m.can ? 'warn' : 'ok'}>{!m.alive ? tt('admin.turn.machine_away') : !m.can ? tt('admin.exit.machine_old') : tt('admin.exit.machine_ready')}</Tag></Line>)}</div>
            : <p className="rounded-[12px] bg-amber-500/10 p-3 text-[12.5px] leading-relaxed">{tt('admin.exit.no_machine')}</p>}
          {s.machines.length > 0 && !machine && <Copyable label={tt('admin.exit.update_first')} text="sudo /opt/openparty/openparty update" />}
          <Field label={tt('admin.exit.turn_address')}><Input value={at} spellCheck={false} onChange={(e) => setAt(e.target.value)} placeholder={`${s.turnHost || 'turn.example.com'}:${s.port}`} className="font-mono text-[13px]" /></Field>
          <Copyable label={tt('admin.exit.open_port', port || s.port)} text={`sudo ufw allow ${port || s.port}/tcp`} />
          <p className="text-[12.5px] leading-relaxed text-[var(--muted)]">{tt('admin.exit.turn_note')}</p></div></motion.div>}
        {cur === 'warp' && <motion.div key="warp" {...open} className="overflow-hidden"><div className="space-y-3 px-0.5 pb-1 pt-4">
          <p className="text-[12.5px] leading-relaxed text-[var(--muted)]">{tt('admin.exit.warp_note')}</p>
          {!same && <><a href="https://www.cloudflare.com/application/terms/" target="_blank" rel="noreferrer" className="inline-block text-[13px] font-[500] text-[var(--accent)] underline-offset-4 hover:underline">{tt('admin.exit.warp_terms')}</a>
            <label className="flex cursor-pointer items-start gap-2.5 text-[13.5px] leading-snug"><Checkbox checked={terms} onCheckedChange={(v) => setTerms(v === true)} className="mt-0.5" />{tt('admin.exit.warp_accept')}</label></>}</div></motion.div>}
        {cur === 'direct' && <motion.div key="direct" {...open} className="overflow-hidden"><p className="mt-4 rounded-[12px] bg-amber-500/10 p-3 text-[12.5px] leading-relaxed">{tt('admin.exit.direct_note')}</p></motion.div>}
      </AnimatePresence>
      <AnimatePresence initial={false}>{!same && <motion.div key="save" {...open} className="overflow-hidden"><div className="flex flex-wrap justify-end gap-2 pt-4"><Button variant="ghost" size="sm" disabled={busy} onClick={() => setPick(null)}>{tt('common.cancel')}</Button><Button size="sm" disabled={busy || !ready} onClick={save}>{busy ? tt('admin.exit.testing') : cur === 'tor' ? tt('admin.exit.use_tor') : tt('admin.exit.try_and_use')}</Button></div></motion.div>}</AnimatePresence>
    </Card>
    {s.servers.length > 0 && <Card flush title={tt('admin.exit.servers')} desc={tt('admin.exit.servers_desc')}>{s.servers.map((x, i) => { const [tone, text] = row(x); return <motion.div key={x.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .05 }}><Line><Icon icon={ServerStack01Icon} size={18} className="text-[var(--muted)]" />
      <div className="min-w-0 flex-1 basis-40"><p className="text-[13.5px] font-[550] [overflow-wrap:anywhere]">{x.id}</p>{x.ip && <p className="mt-0.5 font-mono text-[12.5px] text-[var(--muted)]">{x.ip}</p>}</div><motion.span key={text} initial={{ scale: .9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}><Tag tone={tone}>{text}</Tag></motion.span></Line></motion.div>; })}</Card>}
  </div></Page>;
}
