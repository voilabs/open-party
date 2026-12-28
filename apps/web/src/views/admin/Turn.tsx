"use client";
// The TURN server everyone's picture and sound goes through. Süper Admin only: these are secrets of the whole installation.
// The secret is write-only: the page only learns whether one is set.
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AnimatePresence, motion } from 'motion/react';
import { Alert02Icon, ArrowDown01Icon, CheckmarkCircle02Icon, Copy01Icon, MagicWand01Icon, Route01Icon } from '@hugeicons/core-free-icons';
import { say, tt } from '@/i18n';
import { Button, Icon, Input } from '@/components/ui';
import { Textarea } from '@/components/ui/textarea';
import { confirmAsk } from '@/components/ask';
import { api, cn } from '@/lib/utils';
import { Card, Failed, Line, Loading, Page, SaveTop, usePoll } from './kit';

type Cfg = { urls: string[]; streamerUrls: string[]; secret: { set: boolean }; env: { urls: string[]; secret: boolean }; ready: boolean };
type Probe = { url: string; ok: boolean; ms: number; busy: boolean };
const URL_RE = /^turns?:([a-z0-9]([a-z0-9.-]*[a-z0-9])?|\[[0-9a-f:.]+\])(:[1-9]\d{0,4})?(\?transport=(udp|tcp))?$/i;
const list = (v: string) => v.split(/[\s,]+/).filter(Boolean);
/** Just a host name typed: the two addresses every TURN server answers on. */
const complete = (v: string) => { const l = list(v); return l.length === 1 && /^[a-z0-9.-]+(:\d+)?$/i.test(l[0]) ? ['udp', 'tcp'].map((t) => `turn:${l[0].includes(':') ? l[0] : `${l[0]}:3478`}?transport=${t}`).join('\n') : l.join('\n'); };

/** Ask one address for a relay, the way a viewer's browser does. */
async function probe(server: RTCIceServer, url: string): Promise<{ ok: boolean; ms: number }> {
  const at = performance.now(), pc = new RTCPeerConnection({ iceServers: [{ ...server, urls: url }], iceTransportPolicy: 'relay' });
  try { pc.createDataChannel('t');
    const ok = new Promise<boolean>((done) => { pc.onicecandidate = (e) => { if (e.candidate?.type === 'relay' || / typ relay /.test(e.candidate?.candidate ?? '')) done(true); else if (!e.candidate) done(false); }; setTimeout(() => done(false), 8000); });
    await pc.setLocalDescription(await pc.createOffer()); return { ok: await ok, ms: Math.round(performance.now() - at) };
  } catch { return { ok: false, ms: 0 }; } finally { pc.close(); }
}
const Row = ({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) => <Line className="items-start"><div className="w-full min-w-0 sm:w-56 sm:shrink-0"><p className="text-[13.5px] font-medium">{label}</p>{hint && <p className="mt-0.5 text-[12.5px] leading-snug text-[var(--muted)]">{hint}</p>}</div><div className="min-w-0 flex-1 basis-60">{children}</div></Line>;

export function Turn() {
  const { data: s, err, load } = usePoll<Cfg>(() => api('/admin/turn'), 0);
  const [f, setF] = useState({ urls: '', streamerUrls: '', secret: '' }); const [plain, setPlain] = useState(false); const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false); const [got, setGot] = useState<Probe[] | null>(null);
  const reset = () => { if (s) { setF({ urls: s.urls.join('\n'), streamerUrls: s.streamerUrls.join('\n'), secret: '' }); setPlain(false); if (s.streamerUrls.length) setMore(true); } };
  useEffect(() => { reset(); }, [s]);
  if (!s) return <Page title={tt('admin.turn.title')}><Card flush>{err ? <Failed why={say(err)} retry={load} /> : <Loading n={3} />}</Card></Page>;

  const patch: Record<string, string | null> = {};
  for (const k of ['urls', 'streamerUrls'] as const) if (list(f[k]).join() !== s[k].join()) patch[k] = list(f[k]).join(',') || null;
  if (f.secret.trim()) patch.secret = f.secret.trim();
  const dirty = Object.keys(patch).length > 0;
  const wrong = [...list(f.urls), ...list(f.streamerUrls)].find((u) => !URL_RE.test(u));
  const bad = wrong ? tt('admin.turn.not_an_address', wrong) : f.secret.trim() && !/^[A-Za-z0-9_\-+/=.~]{16,200}$/.test(f.secret.trim()) ? tt('admin.turn.secret_rule') : '';
  const put = async (p: Record<string, string | null>, done: string) => { setBusy(true); try { await api('/admin/turn', { method: 'PUT', json: p }); toast.success(done); setGot(null); await load(); return true; } catch (e) { toast.error(say((e as Error).message)); return false; } finally { setBusy(false); } };
  const test = async () => { try { const { iceServers: [srv] } = await api<{ iceServers: RTCIceServer[] }>('/admin/turn/test', { method: 'POST' }); const urls = [srv?.urls ?? []].flat();
    setGot(urls.map((url) => ({ url, ok: false, ms: 0, busy: true })));
    await Promise.all(urls.map(async (url, i) => { const r = await probe(srv, url); setGot((g) => g && g.map((x, k) => (k === i ? { ...x, ...r, busy: false } : x))); })); } catch (e) { toast.error(say((e as Error).message)); } };
  const testing = !!got?.some((x) => x.busy);
  const make = () => { const b = crypto.getRandomValues(new Uint8Array(32)); setF((o) => ({ ...o, secret: [...b].map((x) => x.toString(16).padStart(2, '0')).join('') })); setPlain(true); };
  const copy = () => navigator.clipboard.writeText(f.secret).then(() => toast.success(tt('common.copied')), () => toast.error(tt('common.couldnt_copy')));
  const live = s.urls.length ? s.urls : s.env.urls, host = live[0]?.replace(/^turns?:/, '').replace(/[?].*$/, '');

  return <Page title={tt('admin.turn.title')} desc={tt('admin.turn.desc')}>
    <SaveTop open={dirty} busy={busy} bad={!!bad} text={bad || tt('admin.turn.unsaved')} onDrop={reset} onSave={async () => { if (!bad) await put(patch, tt('admin.turn.saved')); }} />
    <div className="space-y-4">
      <section className="a-card flex flex-wrap items-center gap-4 p-5">
        <span className={cn('grid size-11 place-items-center rounded-[14px]', s.ready ? 'bg-emerald-500/15 text-emerald-400' : 'bg-[var(--hover)] text-[var(--muted)]')}><Icon icon={Route01Icon} size={20} /></span>
        <div className="min-w-0 flex-1 basis-60"><p className="font-[600] [overflow-wrap:anywhere]">{s.ready ? tt('admin.turn.in_use', host) : tt('admin.turn.not_set')}</p>
          <p className="mt-0.5 text-[13px] text-[var(--muted)]">{!s.ready ? tt('admin.turn.not_set_desc') : s.urls.length || s.secret.set ? tt('admin.turn.from_panel') : tt('admin.turn.from_env')}</p></div>
        <Button variant="soft" size="sm" disabled={!s.ready || testing || dirty} onClick={test} title={dirty ? tt('common.save_first') : undefined}>{testing ? tt('common.testing') : tt('common.test_connection')}</Button>
      </section>
      <AnimatePresence>{got && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}><Card title={testing ? tt('common.testing') : got.length && got.every((x) => x.ok) ? tt('admin.turn.test_ok') : got.some((x) => x.ok) ? tt('admin.turn.test_some') : tt('admin.turn.test_bad')} desc={tt('admin.turn.test_desc')}>
        {got.map((x, i) => <motion.div key={x.url} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * .08 }}><Line>
          {x.busy ? <span className="size-[17px] animate-pulse rounded-full bg-[var(--hover)]" /> : <motion.span initial={{ scale: .5 }} animate={{ scale: 1 }}><Icon icon={x.ok ? CheckmarkCircle02Icon : Alert02Icon} size={17} className={x.ok ? 'text-emerald-400' : 'text-[#EB5757]'} /></motion.span>}
          <span className="min-w-0 flex-1 font-mono text-[12.5px] [overflow-wrap:anywhere]">{x.url}</span><span className="text-[12.5px] text-[var(--muted)]">{x.busy ? '' : x.ok ? tt('admin.turn.relay_ready', x.ms) : tt('admin.turn.no_relay')}</span></Line></motion.div>)}</Card></motion.div>}</AnimatePresence>
      <Card title={tt('admin.turn.settings')} desc={tt('admin.turn.settings_desc')}>
        <Row label={tt('admin.turn.addresses')} hint={tt('admin.turn.addresses_hint')}><Textarea rows={3} spellCheck={false} aria-label={tt('admin.turn.addresses')} value={f.urls} onChange={(e) => setF({ ...f, urls: e.target.value })} onBlur={() => setF((o) => ({ ...o, urls: complete(o.urls) }))}
          placeholder={s.env.urls.length ? s.env.urls.join('\n') : 'turn:turn.example.com:3478?transport=udp\nturn:turn.example.com:3478?transport=tcp'} className="font-mono text-[13px]" /></Row>
        <Row label={tt('admin.turn.secret')} hint={tt('admin.turn.secret_hint')}><div className="flex flex-wrap gap-2"><Input type={plain ? 'text' : 'password'} autoComplete="new-password" aria-label={tt('admin.turn.secret')} value={f.secret} onChange={(e) => setF({ ...f, secret: e.target.value })} placeholder={s.secret.set ? tt('admin.turn.secret_saved') : s.env.secret ? tt('admin.turn.secret_env') : tt('admin.turn.secret_empty')} className="h-9 min-w-40 flex-1 font-mono text-[13px]" />
          {plain && f.secret && <Button variant="outline" size="sm" onClick={copy}><Icon icon={Copy01Icon} size={15} />{tt('common.copy')}</Button>}
          <Button variant="soft" size="sm" onClick={make}><Icon icon={MagicWand01Icon} size={15} />{tt('admin.turn.make_new')}</Button>
          {s.secret.set && <Button variant="ghost" size="sm" disabled={busy} onClick={async () => { if (await confirmAsk({ title: tt('admin.turn.remove_secret'), description: s.env.secret ? tt('admin.turn.remove_secret_env') : tt('admin.turn.remove_secret_none'), confirm: tt('common.delete'), danger: true })) await put({ secret: null }, tt('admin.turn.secret_removed')); }}>{tt('common.delete')}</Button>}</div>
          <AnimatePresence initial={false}>{plain && f.secret && <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden text-[12.5px] leading-relaxed text-[var(--muted)]"><span className="block pt-2">{tt('admin.turn.new_secret_note')}</span></motion.p>}</AnimatePresence></Row>
        <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="mx-4 mt-1 inline-flex items-center gap-1.5 rounded-[10px] py-2 text-[13px] font-[500] text-[var(--muted)] transition-colors hover:text-[var(--fg)]"><motion.span animate={{ rotate: more ? 180 : 0 }} className="inline-flex"><Icon icon={ArrowDown01Icon} size={15} /></motion.span>{tt('admin.turn.advanced')}</button>
        <AnimatePresence initial={false}>{more && <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: .22, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
          <Row label={tt('admin.turn.streamer_addresses')} hint={tt('admin.turn.streamer_addresses_hint')}><Textarea rows={2} spellCheck={false} aria-label={tt('admin.turn.streamer_addresses')} value={f.streamerUrls} onChange={(e) => setF({ ...f, streamerUrls: e.target.value })} onBlur={() => setF((o) => ({ ...o, streamerUrls: complete(o.streamerUrls) }))} placeholder={tt('admin.turn.same_addresses')} className="font-mono text-[13px]" /></Row></motion.div>}</AnimatePresence>
      </Card>
    </div>
  </Page>;
}
