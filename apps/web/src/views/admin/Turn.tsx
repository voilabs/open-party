"use client";
// The TURN servers everyone's picture and sound goes through: their cards on the Servers page, and the page with their settings behind them.
// Süper Admin only: these are secrets of the whole installation.
// The secret is write-only: the page only learns whether one is set. TURN machines set up with install.sh fetch it by themselves,
// so changing it is one button; the main server also tries each address and says when the secret there is another one.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { Add01Icon, Alert02Icon, ArrowDown01Icon, ArrowRight01Icon, CheckmarkCircle02Icon, Copy01Icon, MagicWand01Icon, RefreshIcon, Route01Icon } from '@hugeicons/core-free-icons';
import { locale, say, tt } from '@/i18n';
import { Button, Dialog, Icon, Input } from '@/components/ui';
import { Textarea } from '@/components/ui/textarea';
import { confirmAsk } from '@/components/ask';
import { api, cn } from '@/lib/utils';
import { ago, Back, Card, Empty, Failed, gb, lasted, Line, Loading, Meter, Page, SaveTop, Tag, usePoll, type Tone } from './kit';
import { Copyable, setupCommand } from './ServerCode';

type Cfg = { urls: string[]; streamerUrls: string[]; secret: { set: boolean }; env: { urls: string[]; secret: boolean }; ready: boolean; pending: boolean;
  check: { url: string; state: State }[]; servers: Server[] };
type State = 'ok' | 'secret' | 'refused' | 'silent' | 'skipped';
type Load = { cpus: number; load: number; mem: number; free: number; rx: number; tx: number; up: number; rate?: number };
type Machine = { id: string; name: string; at: number; alive: boolean; running: boolean; has: boolean; load: Load | null; join: 'new' | 'closed' | 'full' | 'known' | null };
/** One TURN server: a name from the addresses, the machine behind it when it reports to us, or a machine whose address is not in use. */
type Server = { host: string; addresses: { url: string; state: State | null }[]; machine: Machine | null };
type Probe = { url: string; ok: boolean; ms: number; busy: boolean; secret?: boolean };
const STATE: Record<State, [Tone, string]> = { ok: ['ok', tt('admin.turn.state_ok')], secret: ['bad', tt('admin.turn.state_secret')], refused: ['warn', tt('admin.turn.state_refused')], silent: ['off', tt('admin.turn.state_silent')], skipped: ['off', tt('admin.turn.state_skipped')] };
const URL_RE = /^turns?:([a-z0-9]([a-z0-9.-]*[a-z0-9])?|\[[0-9a-f:.]+\])(:[1-9]\d{0,4})?(\?transport=(udp|tcp))?$/i;
const list = (v: string) => v.split(/[\s,]+/).filter(Boolean);
/** Just a host name typed: the two addresses every TURN server answers on. */
const complete = (v: string) => { const l = list(v); return l.length === 1 && /^[a-z0-9.-]+(:\d+)?$/i.test(l[0]) ? ['udp', 'tcp'].map((t) => `turn:${l[0].includes(':') ? l[0] : `${l[0]}:3478`}?transport=${t}`).join('\n') : l.join('\n'); };

/** Ask one address for a relay, the way a viewer's browser does. */
async function probe(server: RTCIceServer, url: string): Promise<{ ok: boolean; ms: number; secret?: boolean }> {
  const at = performance.now(), pc = new RTCPeerConnection({ iceServers: [{ ...server, urls: url }], iceTransportPolicy: 'relay' }); let secret = false;
  pc.onicecandidateerror = (e) => { if ((e as RTCPeerConnectionIceErrorEvent).errorCode === 401) secret = true; };   // it answered, and refused our credentials
  try { pc.createDataChannel('t');
    const ok = new Promise<boolean>((done) => { pc.onicecandidate = (e) => { if (e.candidate?.type === 'relay' || / typ relay /.test(e.candidate?.candidate ?? '')) done(true); else if (!e.candidate) done(false); }; setTimeout(() => done(false), 8000); });
    await pc.setLocalDescription(await pc.createOffer()); const got = await ok; return { ok: got, ms: Math.round(performance.now() - at), secret: !got && secret };
  } catch { return { ok: false, ms: 0 }; } finally { pc.close(); }
}
const Row = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => <Line className="items-start"><div className="w-full min-w-0 sm:w-56 sm:shrink-0"><p className="text-[13.5px] font-medium">{label}</p>{hint && <p className="mt-0.5 text-[12.5px] leading-snug text-[var(--muted)]">{hint}</p>}</div><div className="min-w-0 flex-1 basis-60">{children}</div></Line>;

/** One word for how a TURN server is doing: what the machine says first, then what its addresses answered. */
function verdict({ addresses: a, machine: m }: Server): [Tone, string] {
  if (m?.alive && !m.running) return ['bad', tt('admin.turn.machine_stopped')];
  if (a.some((x) => x.state === 'secret')) return m?.alive && !m.has ? ['brand', tt('admin.turn.machine_taking')] : ['bad', tt('admin.turn.state_secret')];
  if (!a.length) return m?.alive && m.join === 'new' ? ['brand', tt('admin.turn.joining')] : m?.alive && m.join === 'closed' ? ['warn', tt('admin.turn.port_closed')] : ['warn', tt('admin.turn.no_address')];
  const asked = a.filter((x) => x.state && x.state !== 'skipped'), ok = asked.filter((x) => x.state === 'ok').length;
  if (!asked.length) return m?.alive ? ['ok', tt('common.healthy')] : ['off', tt('admin.turn.state_skipped')];
  return ok === asked.length ? ['ok', tt('common.healthy')] : ok ? ['warn', tt('admin.turn.test_some')] : m?.alive ? ['warn', tt('admin.turn.state_silent')] : ['bad', tt('common.no_response')];
}
const speed = (bits: number) => tt('admin.turn.mbps', (bits / 1e6).toLocaleString(locale, { maximumFractionDigits: bits < 1e7 ? 1 : 0 }));
const GLOW: Partial<Record<Tone, string>> = { ok: 'bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,.15)]', bad: 'bg-[var(--red)]', warn: 'bg-[#F2C94C]', brand: 'bg-[var(--accent)]' };
/** The TURN servers as cards, like the streaming servers' ones. `to`: the cards lead there. */
export function TurnCards({ servers, to, act, busy }: { servers: Server[]; to?: string; act?: (x: Server) => void; busy?: boolean }) {
  const used = servers.filter((x) => x.addresses.length).length;
  return <div className="grid gap-4 xl:grid-cols-2">{servers.map((x, i) => { const [tone, label] = verdict(x), m = x.machine, l = m?.alive ? m.load : null;
    const body = <>
      <div className="flex flex-wrap items-center gap-3"><span className={cn('size-2.5 shrink-0 rounded-full', GLOW[tone] ?? 'bg-[var(--subtle)]')} /><h2 className="min-w-0 font-mono text-[15px] font-[600] [overflow-wrap:anywhere]">{x.host || m?.name}</h2>
        {x.host && m && m.name !== x.host && <span className="text-[12.5px] text-[var(--muted)] [overflow-wrap:anywhere]">{m.name}</span>}<motion.span key={label} initial={{ scale: .9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="ml-auto"><Tag tone={tone}>{label}</Tag></motion.span></div>
      {l ? <div className="mt-6 grid gap-4 sm:grid-cols-3"><Meter label={tt('common.processor')} text={tt('admin.workers.cores', l.load.toFixed(1), l.cpus)} part={l.load / l.cpus} /><Meter label={tt('common.memory')} text={tt('admin.workers.text', gb(l.mem - l.free), gb(l.mem))} part={1 - l.free / l.mem} />
          <div className="text-[13px]"><span className="text-[var(--muted)]">{tt('admin.turn.traffic')}</span><p className="metric mt-0.5 font-[550]">{l.rate === undefined ? '–' : speed(l.rate)}</p></div></div>
        : <p className="mt-6 text-[13px] text-[var(--muted)]">{!m ? tt('admin.turn.no_machine') : m.alive ? tt('admin.turn.no_load') : tt('admin.turn.machine_seen', ago(m.at))}</p>}
      {x.addresses.length > 0 && <ul className="mt-5 space-y-2">{x.addresses.map((a) => <li key={a.url} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"><span className="min-w-0 font-mono text-[12px] text-[var(--muted)] [overflow-wrap:anywhere]">{a.url}</span>{a.state && <Tag tone={STATE[a.state][0]}>{STATE[a.state][1]}</Tag>}</li>)}</ul>}
      <div className="mt-auto flex items-center gap-3 pt-6 text-[12.5px] text-[var(--muted)]">{l && <span>{tt('admin.turn.up', lasted(l.up * 1000))}</span>}
        {act && (x.addresses.length ? used > 1 && <Button size="sm" variant="ghost" className="ml-auto" disabled={busy} onClick={() => act(x)}>{tt('admin.turn.stop_using')}</Button> : m?.alive && <Button size="sm" className="ml-auto" disabled={busy} onClick={() => act(x)}>{tt('admin.turn.use_this')}</Button>)}
        {to && <span className="ml-auto inline-flex items-center gap-1 font-[500] text-[var(--fg)] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{tt('admin.workers.details')}<Icon icon={ArrowRight01Icon} size={14} /></span>}</div></>;
    return <motion.div key={x.host || m?.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .05, duration: .3, ease: [0.22, 1, 0.36, 1] }}>
      {to ? <Link href={to} className="a-card group flex h-full flex-col p-6 transition-colors hover:bg-[var(--soft)]">{body}</Link> : <section className="a-card flex h-full flex-col p-6">{body}</section>}</motion.div>; })}</div>;
}
/** The TURN part of the Servers page. */
export function TurnSection() {
  const { data: s, err, load } = usePoll<Cfg>(() => api('/admin/turn'), 10_000); const router = useRouter(); const [add, setAdd] = useState(false);
  return <section className="space-y-3 pt-4"><div className="flex flex-wrap items-end justify-between gap-3"><div className="min-w-0"><h2 className="text-[15px] font-[600]">{tt('admin.turn.title')}</h2><p className="mt-0.5 text-[13px] text-[var(--muted)]">{tt('admin.turn.desc')}</p></div>
      <div className="flex flex-wrap gap-2"><Button size="sm" variant="soft" onClick={() => router.push('/admin/servers/turn')}>{tt('admin.turn.open_settings')}</Button><Button size="sm" onClick={() => setAdd(true)}><Icon icon={Add01Icon} size={15} />{tt('admin.turn.add')}</Button></div></div>
    <AddTurn open={add} onOpenChange={(v) => { setAdd(v); if (!v) void load(); }} />
    {!s ? err ? <Card flush><Failed why={say(err)} retry={load} /></Card> : <div className="a-card h-48 animate-pulse" /> : s.servers.length ? <TurnCards servers={s.servers} to="/admin/servers/turn" /> : <Card flush><Empty>{tt('admin.turn.not_set')} {tt('admin.turn.not_set_desc')}</Empty></Card>}</section>;
}

/** Adds a TURN server: one command for the new machine, and from there it goes into use by itself; the dialog follows it. */
export function AddTurn({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return <Dialog open={open} onOpenChange={onOpenChange} title={tt('admin.turn.add')} description={tt('admin.turn.add_desc')}>{open && <Adding close={() => onOpenChange(false)} />}</Dialog>;
}
function Adding({ close }: { close: () => void }) {
  const [code, setCode] = useState(''); const [err, setErr] = useState(''); const [has, setHas] = useState(false); const [before, setBefore] = useState<string[] | null>(null);
  const { data } = usePoll<Cfg>(() => api('/admin/turn'), 3000); const all = data?.servers.flatMap((x) => x.machine ? [{ ...x.machine, used: x.addresses.length > 0 }] : []) ?? [];
  const make = async () => { setErr(''); try { setBefore((await api<Cfg>('/admin/turn')).servers.flatMap((x) => x.machine?.id ?? [])); setCode((await api<{ code: string }>('/admin/workers/code', { method: 'POST', json: { kind: 'turn' } })).code); } catch (e) { setErr(say((e as Error).message)); } };
  const asked = useRef(false); useEffect(() => { if (!asked.current) { asked.current = true; void make(); } }, []);
  const m = before && all.find((x) => !before.includes(x.id)), at = !m ? 0 : m.used ? 2 : 1, stuck = at === 1 && (m!.join === 'closed' || m!.join === 'full');
  const text = at === 2 ? tt('admin.turn.add_done', m!.name) : !m ? tt('admin.turn.add_waiting') : m.join === 'closed' ? tt('admin.turn.add_closed', m.name) : m.join === 'full' ? tt('server.turn_too_many') : tt('admin.turn.add_trying', m.name);
  if (err) return <div className="space-y-3"><p className="text-[13px]">{err}</p><Button variant="soft" onClick={make}>{tt('common.try_again')}</Button></div>;
  return <div className="space-y-4">
    {!code ? <div className="h-28 animate-pulse rounded-[12px] bg-[var(--field)]" /> : <motion.div key={String(has)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .25, ease: [0.22, 1, 0.36, 1] }} className="space-y-4">
      {has ? <><Copyable label={tt('admin.turn.connect_update')} text="sudo /opt/openparty/openparty update" /><Copyable label={tt('admin.turn.connect_command')} text={`sudo /opt/openparty/openparty connect ${code}`} /></>
        : <Copyable label={tt('admin.workers.code_command')} text={setupCommand('turn', code)} />}
      <p className="text-[12.5px] leading-relaxed text-[var(--muted)]">{tt('admin.turn.add_ports')}</p></motion.div>}
    <div role="status" className="flex items-center gap-3 rounded-[14px] bg-[var(--soft)] p-3.5">
      <motion.span key={`${at}${stuck}`} initial={{ scale: .6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', bounce: .4, duration: .5 }} className={cn('grid shrink-0', at === 2 ? 'text-emerald-400' : stuck ? 'text-amber-500' : 'text-[var(--accent)]')}>
        {at === 2 ? <Icon icon={CheckmarkCircle02Icon} size={20} /> : stuck ? <Icon icon={Alert02Icon} size={20} /> : <motion.span className="grid" animate={{ rotate: 360 }} transition={{ duration: 1.6, repeat: Infinity, ease: 'linear' }}><Icon icon={RefreshIcon} size={20} /></motion.span>}</motion.span>
      <p className="min-w-0 flex-1 text-[13px] leading-snug [overflow-wrap:anywhere]">{text}</p></div>
    {at === 2 ? <Button className="w-full" onClick={close}>{tt('common.done')}</Button> : <>
      <button type="button" onClick={() => setHas(!has)} className="text-[13px] font-[500] text-[var(--muted)] underline-offset-4 transition-colors hover:text-[var(--fg)] hover:underline">{has ? tt('admin.turn.add_new_instead') : tt('admin.turn.add_existing')}</button>
      <p className="rounded-[12px] bg-amber-500/10 p-3 text-[12.5px] leading-relaxed">{tt('admin.workers.code_warning')}</p></>}</div>;
}

export function Turn() {
  const { data: s, err, load } = usePoll<Cfg>(() => api('/admin/turn'), 5000); const [own, setOwn] = useState(false); const [add, setAdd] = useState(false);
  const [f, setF] = useState({ urls: '', streamerUrls: '', secret: '' }); const [plain, setPlain] = useState(false); const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false); const [got, setGot] = useState<Probe[] | null>(null);
  const reset = () => { if (s) { setF({ urls: s.urls.join('\n'), streamerUrls: s.streamerUrls.join('\n'), secret: '' }); setPlain(false); setOwn(false); if (s.streamerUrls.length) setMore(true); } };
  const saved = s && JSON.stringify([s.urls, s.streamerUrls]);   // the page refreshes itself: what is being typed stays
  useEffect(() => { reset(); }, [saved]);
  const back = <Back to="/admin/servers" label={tt('common.servers')} />;
  if (!s) return <Page back={back} title={tt('admin.turn.title')}><Card flush>{err ? <Failed why={say(err)} retry={load} /> : <Loading n={3} />}</Card></Page>;

  const patch: Record<string, string | null> = {};
  for (const k of ['urls', 'streamerUrls'] as const) if (list(f[k]).join() !== s[k].join()) patch[k] = list(f[k]).join(',') || null;
  if (f.secret.trim()) patch.secret = f.secret.trim();
  const dirty = Object.keys(patch).length > 0;
  const wrong = [...list(f.urls), ...list(f.streamerUrls)].find((u) => !URL_RE.test(u));
  const bad = wrong ? tt('admin.turn.not_an_address', wrong) : f.secret.trim() && !/^[A-Za-z0-9_\-+/=.~]{16,200}$/.test(f.secret.trim()) ? tt('admin.turn.secret_rule') : '';
  const put = async (p: Record<string, string | null>, done: string) => { setBusy(true); try { await api('/admin/turn', { method: 'PUT', json: p }); toast.success(done); setGot(null); setF((o) => ({ ...o, secret: '' })); setPlain(false); setOwn(false); await load(); return true; } catch (e) { toast.error(say((e as Error).message)); return false; } finally { setBusy(false); } };
  /** Puts a machine's address into use, or takes a server's out. */
  const act = async (x: Server) => {
    if (x.host && !(await confirmAsk({ title: tt('admin.turn.stop_ask', x.host), description: tt('admin.turn.stop_desc'), confirm: tt('admin.turn.stop_using'), danger: true }))) return;
    setBusy(true); try { await api('/admin/turn/servers', { method: 'POST', json: x.host ? { drop: x.host.replace(/^\[|\]$/g, '') } : { use: x.machine!.id } }); toast.success(tt('admin.turn.saved')); } catch (e) { toast.error(say((e as Error).message)); } await load(); setBusy(false); };
  const test = async () => { try { const { iceServers: [srv] } = await api<{ iceServers: RTCIceServer[] }>('/admin/turn/test', { method: 'POST' }); const urls = [srv?.urls ?? []].flat();
    setGot(urls.map((url) => ({ url, ok: false, ms: 0, busy: true })));
    await Promise.all(urls.map(async (url, i) => { const r = await probe(srv, url); setGot((g) => g && g.map((x, k) => (k === i ? { ...x, ...r, busy: false } : x))); })); } catch (e) { toast.error(say((e as Error).message)); } };
  const testing = !!got?.some((x) => x.busy);
  const fresh = () => [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, '0')).join('');
  const make = () => { setF((o) => ({ ...o, secret: fresh() })); setPlain(true); };
  const machines = s.servers.flatMap((x) => x.machine ?? []);
  const listening = machines.some((m) => m.alive), mismatch = s.check.some((x) => x.state === 'secret'), stuck = s.pending && !machines.some((m) => m.alive && m.running);
  const change = async () => { if (await confirmAsk({ title: tt('admin.turn.change_ask'), description: tt('admin.turn.change_desc'), confirm: tt('admin.turn.change') })) await put({ secret: fresh() }, tt('admin.turn.change_started')); };
  const useNow = async () => { if (!(await confirmAsk({ title: tt('admin.turn.use_now'), description: tt('admin.turn.use_now_desc'), confirm: tt('admin.turn.use_now'), danger: true }))) return; try { await api('/admin/turn/use', { method: 'POST' }); } catch (e) { toast.error(say((e as Error).message)); } await load(); };
  const copy = () => navigator.clipboard.writeText(f.secret).then(() => toast.success(tt('common.copied')), () => toast.error(tt('common.couldnt_copy')));
  const live = s.urls.length ? s.urls : s.env.urls, host = [...new Set(live.map((u) => u.replace(/^turns?:/, '').replace(/[?].*$/, '')))].join(', ');

  return <Page back={back} title={tt('admin.turn.title')} desc={tt('admin.turn.desc')} actions={<Button onClick={() => setAdd(true)}><Icon icon={Add01Icon} />{tt('admin.turn.add')}</Button>}>
    <AddTurn open={add} onOpenChange={(v) => { setAdd(v); if (!v) void load(); }} />
    <SaveTop open={dirty} busy={busy} bad={!!bad} text={bad || tt('admin.turn.unsaved')} onDrop={reset} onSave={async () => { if (!bad) await put(patch, tt('admin.turn.saved')); }} />
    <div className="space-y-4">
      <section className="a-card flex flex-wrap items-center gap-4 p-5">
        <span className={cn('grid size-11 place-items-center rounded-[14px]', s.ready ? 'bg-emerald-500/15 text-emerald-400' : 'bg-[var(--hover)] text-[var(--muted)]')}><Icon icon={Route01Icon} size={20} /></span>
        <div className="min-w-0 flex-1 basis-60"><p className="font-[600] [overflow-wrap:anywhere]">{s.ready ? tt('admin.turn.in_use', host) : tt('admin.turn.not_set')}</p>
          <p className="mt-0.5 text-[13px] text-[var(--muted)]">{!s.ready ? tt('admin.turn.not_set_desc') : s.urls.length || s.secret.set ? tt('admin.turn.from_panel') : tt('admin.turn.from_env')}</p></div>
        <Button variant="soft" size="sm" disabled={!s.ready || testing || dirty} onClick={test} title={dirty ? tt('common.save_first') : undefined}>{testing ? tt('common.testing') : tt('common.test_connection')}</Button>
      </section>
      <AnimatePresence initial={false}>{(s.pending || mismatch) && <motion.section key={s.pending ? 'pending' : 'mismatch'} role="status" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .25, ease: [0.22, 1, 0.36, 1] }} className="a-card flex flex-wrap items-center gap-4 p-5">
        <span className={cn('grid size-11 place-items-center rounded-[14px]', s.pending ? 'bg-[var(--hover)] text-[var(--accent)]' : 'bg-[#EB5757]/15 text-[#EB5757]')}><motion.span className="grid" animate={s.pending && !stuck ? { rotate: 360 } : { rotate: 0 }} transition={s.pending && !stuck ? { duration: 1.6, repeat: Infinity, ease: 'linear' } : { duration: 0 }}><Icon icon={s.pending ? RefreshIcon : Alert02Icon} size={20} /></motion.span></span>
        <div className="min-w-0 flex-1 basis-60"><p className="font-[600]">{s.pending ? tt('admin.turn.pending') : tt('admin.turn.mismatch')}</p><p className="mt-0.5 text-[13px] text-[var(--muted)]">{s.pending ? (stuck ? tt('admin.turn.pending_stuck') : tt('admin.turn.pending_desc')) : `${tt('admin.turn.mismatch_desc')} ${machines.some((m) => m.alive && !m.has) ? tt('admin.turn.mismatch_auto') : tt('admin.turn.mismatch_manual')}`}</p></div>
        {s.pending && <Button variant="ghost" size="sm" onClick={useNow}>{tt('admin.turn.use_now')}</Button>}</motion.section>}</AnimatePresence>
      <AnimatePresence>{got && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Card title={testing ? tt('common.testing') : got.length && got.every((x) => x.ok) ? tt('admin.turn.test_ok') : got.some((x) => x.ok) ? tt('admin.turn.test_some') : tt('admin.turn.test_bad')} desc={tt('admin.turn.test_desc')}>
        {got.map((x, i) => <motion.div key={x.url} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * .08 }}><Line>
          {x.busy ? <span className="size-[17px] animate-pulse rounded-full bg-[var(--hover)]" /> : <motion.span initial={{ scale: .5 }} animate={{ scale: 1 }}><Icon icon={x.ok ? CheckmarkCircle02Icon : Alert02Icon} size={17} className={x.ok ? 'text-emerald-400' : 'text-[#EB5757]'} /></motion.span>}
          <span className="min-w-0 flex-1 font-mono text-[12.5px] [overflow-wrap:anywhere]">{x.url}</span><span className="text-[12.5px] text-[var(--muted)]">{x.busy ? '' : x.ok ? tt('admin.turn.relay_ready', x.ms) : x.secret ? tt('admin.turn.wrong_secret') : tt('admin.turn.no_relay')}</span></Line></motion.div>)}</Card></motion.div>}</AnimatePresence>
      {s.servers.length > 0 && <TurnCards servers={s.servers} act={act} busy={busy || dirty} />}
      <Card title={tt('admin.turn.settings')} desc={tt('admin.turn.settings_desc')}>
        <Row label={tt('admin.turn.addresses')} hint={tt('admin.turn.addresses_hint')}><Textarea rows={3} spellCheck={false} aria-label={tt('admin.turn.addresses')} value={f.urls} onChange={(e) => setF({ ...f, urls: e.target.value })} onBlur={() => setF((o) => ({ ...o, urls: complete(o.urls) }))}
          placeholder={s.env.urls.length ? s.env.urls.join('\n') : 'turn:turn.example.com:3478?transport=udp\nturn:turn.example.com:3478?transport=tcp'} className="font-mono text-[13px]" /></Row>
        <Row label={tt('admin.turn.secret')} hint={listening ? tt('admin.turn.machines_desc') : tt('admin.turn.secret_hint')}>{listening && !own ? <div className="flex flex-wrap gap-2"><Button size="sm" disabled={busy || s.pending || dirty} onClick={change}><Icon icon={RefreshIcon} size={15} />{tt('admin.turn.change')}</Button><Button size="sm" variant="ghost" onClick={() => setOwn(true)}>{tt('admin.turn.own_secret')}</Button></div> : <>
          <div className="flex flex-wrap gap-2"><Input type={plain ? 'text' : 'password'} autoComplete="new-password" aria-label={tt('admin.turn.secret')} value={f.secret} onChange={(e) => setF({ ...f, secret: e.target.value })} placeholder={s.secret.set ? tt('admin.turn.secret_saved') : s.env.secret ? tt('admin.turn.secret_env') : tt('admin.turn.secret_empty')} className="h-9 min-w-40 flex-1 font-mono text-[13px]" />
          {plain && f.secret && <Button variant="outline" size="sm" onClick={copy}><Icon icon={Copy01Icon} size={15} />{tt('common.copy')}</Button>}
          <Button variant="soft" size="sm" onClick={make}><Icon icon={MagicWand01Icon} size={15} />{tt('admin.turn.make_new')}</Button>
          {s.secret.set && <Button variant="ghost" size="sm" disabled={busy} onClick={async () => { if (await confirmAsk({ title: tt('admin.turn.remove_secret'), description: s.env.secret ? tt('admin.turn.remove_secret_env') : tt('admin.turn.remove_secret_none'), confirm: tt('common.delete'), danger: true })) await put({ secret: null }, tt('admin.turn.secret_removed')); }}>{tt('common.delete')}</Button>}</div>
          <AnimatePresence initial={false}>{plain && f.secret && !listening && <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden text-[12.5px] leading-relaxed text-[var(--muted)]"><span className="block pt-2">{tt('admin.turn.new_secret_note')}</span></motion.p>}</AnimatePresence></>}</Row>
        <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="mx-4 mt-1 inline-flex items-center gap-1.5 rounded-[10px] py-2 text-[13px] font-[500] text-[var(--muted)] transition-colors hover:text-[var(--fg)]"><motion.span animate={{ rotate: more ? 180 : 0 }} className="inline-flex"><Icon icon={ArrowDown01Icon} size={15} /></motion.span>{tt('admin.turn.advanced')}</button>
        <AnimatePresence initial={false}>{more && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: .22, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
          <Row label={tt('admin.turn.streamer_addresses')} hint={tt('admin.turn.streamer_addresses_hint')}><Textarea rows={2} spellCheck={false} aria-label={tt('admin.turn.streamer_addresses')} value={f.streamerUrls} onChange={(e) => setF({ ...f, streamerUrls: e.target.value })} onBlur={() => setF((o) => ({ ...o, streamerUrls: complete(o.streamerUrls) }))} placeholder={tt('admin.turn.same_addresses')} className="font-mono text-[13px]" /></Row></motion.div>}</AnimatePresence>
      </Card>
    </div>
  </Page>;
}
