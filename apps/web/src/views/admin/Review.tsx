import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft02Icon, ViewIcon, VolumeHighIcon, VolumeMute02Icon } from '@hugeicons/core-free-icons';
import { tt } from '@/i18n';
import { confirmAsk } from '@/components/ask';
import { REASONS } from '@/components/Report';
import { Avatar, Button, Icon } from '@/components/ui';
import { RoomClient } from '@/room/client';
import { api, cn, seats } from '@/lib/utils';
import { Back, ago, Card, Failed, Facts, Loading, Page, Tag, usePoll, when } from './kit';

type Report = { id: string; reason: string; detail: string | null; createdAt: string; reporter: string | null };
type Info = { id: string; name: string; createdAt: string; owner: { id: string; name: string; image: string | null } | null; members: number; maxMembers: number; hasPassword: boolean; quality: number; fps: number; live: boolean; viewers: number; title: string | null; reports: Report[] };
type Msg = { id: string; body: string; createdAt: string; userId: string | null; name: string | null; image: string | null; reply?: { id: string; name: string | null; body: string } | null };
type Person = { id: string; name: string; image: string | null; color?: string; role?: string };

/** A reported public room, seen from outside: its browser and chat as they are, without joining.
 *  The server opens this only while a report about the room is waiting, and closes it the moment the last one is resolved. */
export function Review() {
  const { id = '' } = useParams<{ id: string }>(); const router = useRouter(); const { data: info, err, load } = usePoll<Info>(() => api(`/admin/rooms/${id}/review`), 30_000, [id]);
  const back = <Back to="/admin/reports" label={tt('common.reports')} />;
  // A refresh that comes back 404 means the review closed (resolved elsewhere, room ended or made private).
  if (!info) return <Page back={back} title={tt('admin.review.room_review')}><Card flush>{err ? <Failed why={err} retry={load} /> : <Loading n={3} />}</Card></Page>;
  if (err && /incelenemez|not found|bulunamadı/i.test(err)) return <Page back={back} title={info.name}><Card><p className="text-[14px]">{tt('admin.review.review_closed_this_room_has')}</p></Card></Page>;
  const why = Object.fromEntries(REASONS);
  const run = async (f: () => Promise<unknown>, done: string) => { try { await f(); toast.success(done); } catch (e) { toast.error((e as Error).message); } load(); };
  const resolveAll = () => run(async () => { for (const r of info.reports) await api(`/admin/reports/${r.id}/resolve`, { method: 'POST' }); router.push('/admin/reports'); }, tt('admin.review.reports_resolved'));
  const end = async () => { if (await confirmAsk({ title: tt('common.close_this_room'), description: tt('common.closes_and_its_chat_is', info.name), confirm: tt('common.close_room'), danger: true }))
    run(async () => { await api(`/admin/rooms/${info.id}`, { method: 'DELETE' }); for (const r of info.reports) await api(`/admin/reports/${r.id}/resolve`, { method: 'POST' }); router.push('/admin/reports'); }, tt('common.room_closed')); };
  return <Page back={back} title={info.name} desc={tt('admin.review.youre_watching_without_joining_people')}
    actions={<div className="flex flex-wrap gap-2"><Button variant="danger" onClick={end}>{tt('common.close_room')}</Button><Button variant="outline" onClick={resolveAll}>{info.reports.length > 1 ? tt('admin.review.resolve_all') : tt('common.resolve')}</Button></div>}>
    <Watch id={info.id} onClosed={load} />
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card title={tt('admin.review.open_reports')} flush>{info.reports.map((r) => <div key={r.id} className="border-t border-[var(--line)] px-5 py-4 first:border-t-0">
        <div className="flex flex-wrap items-center gap-2"><Tag tone="warn">{why[r.reason] ?? r.reason}</Tag><span className="text-sm text-[var(--muted)]">{tt('admin.review.reported_by', r.reporter ?? tt('common.deleted_account'), when(r.createdAt))}</span></div>
        {r.detail && <p className="mt-2 max-w-[70ch] whitespace-pre-wrap [overflow-wrap:anywhere]">{r.detail}</p>}</div>)}</Card>
      <Card title={tt('common.room')}><Facts rows={[
        [tt('admin.review.owner'), info.owner ? <Link href={`/admin/users/${info.owner.id}`} className="hover:underline">{info.owner.name}</Link> : '—'],
        [tt('common.status'), info.live ? tt('common.live_watching', info.viewers) : tt('common.asleep')],
        ...(info.title ? [[tt('admin.review.open_tab'), info.title] as [string, string]] : []),
        [tt('common.members_2'), tt('common.members', seats(info.members, info.maxMembers))],
        [tt('common.stream'), `${info.quality}p, ${info.fps} FPS${info.hasPassword ? ` · ${tt('common.has_a_password')}` : ''}`],
        [tt('admin.review.opened'), ago(info.createdAt)]]} /></Card>
    </div>
  </Page>;
}

function Watch({ id, onClosed }: { id: string; onClosed: () => void }) {
  const video = useRef<HTMLVideoElement>(null), canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null);
  const [client] = useState(() => new RoomClient(id, true)); const [state, setState] = useState('connecting'); const [mode, setMode] = useState(client.mode);
  const [msgs, setMsgs] = useState<Msg[]>([]); const [people, setPeople] = useState<Person[]>([]); const [title, setTitle] = useState<string | null>(null); const [muted, setMuted] = useState(true);
  useEffect(() => {
    client.canvas = canvas.current!; client.muted = true;
    const off = client.on((m) => { switch (m.t) {
      case 'welcome': setMsgs(m.messages ?? []); setPeople(m.members ?? []); setTitle(m.title ?? null); break;
      case 'presence': setPeople(m.members ?? []); break;
      case 'chat': setMsgs((x) => x.some((y) => y.id === m.msg.id) ? x : [...x, m.msg].slice(-300)); break;
      case 'title': setTitle(m.title); break;
      case 'session': if (m.state !== 'running') setState(m.state); break;
      case '_stats': setState(m.stats.state); if (m.stats.state === 'closed') onClosed(); break;
      case '_mode': setMode(m.mode); break;
      case '_media': if (video.current) { video.current.srcObject = m.stream; video.current.play().catch(() => {}); } break;
    } });
    client.start(); return () => { off(); client.close(); };
  }, [client]);
  useLayoutEffect(() => { const el = box.current; if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 120) el.scrollTop = el.scrollHeight; }, [msgs]);
  const toggleMute = () => { const m = !muted; setMuted(m); client.muted = m; client.applyVolume(); if (video.current) video.current.muted = m; };
  const label: Record<string, string> = { connecting: tt('common.connecting'), reconnecting: tt('admin.review.reconnecting'), negotiating: tt('admin.review.waiting_for_the_picture'), starting: tt('admin.review.starting_the_browser'), idle: tt('admin.review.the_browser_is_off_the'),
    ended: tt('common.the_browser_closed'), closed: tt('admin.review.review_closed'), recovering: tt('common.restarting_the_browser'), failed: tt('admin.review.the_picture_couldnt_be_decoded'), error: tt('admin.review.the_browser_couldnt_start') };
  return <section aria-label={tt('admin.review.live_view')} className="card grid min-w-0 overflow-hidden lg:grid-cols-[minmax(0,1fr)_340px]">
    <div className="relative bg-black">
      <div className="relative aspect-video w-full">
        <video ref={video} muted playsInline autoPlay onPlaying={() => client.markLive()} className={cn('size-full object-contain', mode === 'ws' && 'hidden')} />
        <canvas ref={canvas} className={cn('absolute inset-0 size-full object-contain', mode !== 'ws' && 'hidden')} />
        {state !== 'live' && <div role="status" className="absolute inset-0 grid place-items-center bg-black/80 p-6 text-center text-[14px] font-medium text-white">{label[state] ?? tt('common.connecting')}</div>}
      </div>
      <div className="flex items-center gap-3 border-t border-white/10 px-4 py-2.5 text-[13px] text-white/80">
        <span className="inline-flex items-center gap-1.5 text-white/60"><Icon icon={ViewIcon} size={16} />{tt('admin.review.watch_only')}</span>
        <span className="min-w-0 flex-1 truncate" title={title ?? undefined}>{title}</span>
        <button onClick={toggleMute} className="grid size-9 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white" aria-pressed={muted} aria-label={muted ? tt('common.unmute') : tt('common.mute')} title={muted ? tt('common.unmute') : tt('common.mute')}><Icon icon={muted ? VolumeMute02Icon : VolumeHighIcon} size={18} /></button>
      </div>
    </div>
    <div className="flex min-h-0 flex-col border-[var(--line)] max-lg:border-t lg:h-0 lg:min-h-full lg:border-l">
      <div className="border-b border-[var(--line)] px-4 py-3"><p className="text-sm font-medium">{tt('admin.review.inside', people.length)}</p>
        {!!people.length && <div className="mt-2 flex flex-wrap gap-1.5">{people.map((p) => <span key={p.id} title={p.name}><Avatar src={p.image} name={p.name} size={26} color={p.color} /></span>)}</div>}</div>
      <div ref={box} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 max-lg:max-h-[420px]" aria-live="polite" aria-label={tt('common.chat')}>
        {!msgs.length ? <p className="py-10 text-center text-sm text-[var(--muted)]">{tt('admin.review.no_messages_in_the_chat')}</p> : msgs.map((m) => <div key={m.id} className="flex gap-2.5">
          <Avatar src={m.image} name={m.name ?? '?'} size={28} />
          <div className="min-w-0"><p className="text-[13px]"><span className="font-medium">{m.name ?? tt('common.deleted_account')}</span> <span className="text-[var(--muted)]">{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span></p>
            {m.reply && <p className="mt-0.5 truncate border-l-2 border-[var(--line)] pl-2 text-[13px] text-[var(--muted)]">{m.reply.name}: {m.reply.body}</p>}
            <p className="whitespace-pre-wrap text-[14px] [overflow-wrap:anywhere]">{m.body}</p></div></div>)}
      </div>
      <p className="border-t border-[var(--line)] px-4 py-3 text-[13px] text-[var(--muted)]">{tt('admin.review.you_cant_write_in_this')}</p>
    </div>
  </section>;
}
