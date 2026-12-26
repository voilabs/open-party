import { cached, remember } from '@/lib/cache';
import { tt, locale } from '@/i18n';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { LockIcon, Globe02Icon, UserGroupIcon, Delete02Icon, PinIcon, PinOffIcon, CalendarAdd01Icon, ArrowRight01Icon, Add01Icon } from '@hugeicons/core-free-icons';
import { ask, confirmAsk } from '@/components/ask';
import { CreateRoom } from '@/components/CreateRoom';
import { Button, Input, Icon } from '@/components/ui';
import { api, seats } from '@/lib/utils';
import { Birds } from '@/components/Birds';
import { useLive, leaveRoom } from '@/room/live';
import { NightDialog, Ticket, type Night } from '@/components/Night';
import { useSession } from '@/lib/auth';

type R = { night?: Night | null; pinnedAt?: number | null; id: string; name: string; visibility: 'public' | 'private'; hasPassword: boolean; live: boolean; viewers?: number; role?: string; title?: string | null; maxMembers: number; owner?: string; members?: number };

export default function Dashboard() {
  const router = useRouter(); const here = useLive();
  const [rooms, setRooms] = useState<R[] | null>(() => cached<R[]>('rooms') ?? null); const [pub, setPub] = useState<R[]>(() => cached<R[]>('rooms/public') ?? []); const [link, setLink] = useState(''); const [q, setQ] = useState('');
  const sp = useSearchParams(); const pathname = usePathname(); const filter = (['live', 'idle', 'owned', 'pinned'] as const).find((f) => f === sp.get('filter')) ?? 'all';
  const setFilter = (f: string) => { const n = new URLSearchParams(sp.toString()); if (f === 'all') n.delete('filter'); else n.set('filter', f); router.push(n.size ? `${pathname}?${n}` : pathname, { scroll: false }); };
  const match = (r: R, f: string) => f === 'all' || (f === 'live' ? r.live : f === 'idle' ? !r.live : f === 'pinned' ? !!r.pinnedAt : r.role === 'owner');
  const shown = rooms && [...rooms].filter((r) => match(r, filter)).filter((r) => !q || (r.name + ' ' + (r.title ?? '')).toLocaleLowerCase(locale).includes(q.toLocaleLowerCase(locale))).sort((a, b) => (b.pinnedAt ?? 0) - (a.pinnedAt ?? 0) || +b.live - +a.live || (b.viewers ?? 0) - (a.viewers ?? 0));
  const [loadErr, setLoadErr] = useState(''); const { data: auth } = useSession(); const [plan, setPlan] = useState<R | null>(null); const [planOpen, setPlanOpen] = useState(false);
  const setNight = (id: string, night: Night | null) => setRooms((rs) => rs && rs.map((x) => (x.id === id ? { ...x, night } : x))); const edit = (r: R) => { setPlan(r); setPlanOpen(true); };
  const nights = (rooms ?? []).filter((r) => r.night).sort((a, b) => a.night!.at - b.night!.at);
  // Optimistic pins: the newest action per room wins (older responses and older undo toasts are ignored),
  // and a pending value survives the 15 s refresh until its request settles.
  const pinRev = useRef(new Map<string, number>()); const pending = useRef(new Map<string, number | null>());
  const pin = async (r: R, on: boolean, quiet = false) => {
    const rev = (pinRev.current.get(r.id) ?? 0) + 1; pinRev.current.set(r.id, rev);
    const prev = r.pinnedAt ?? null; const optimistic = on ? Date.now() : null;
    pending.current.set(r.id, optimistic);
    setRooms((rs) => rs && rs.map((x) => x.id === r.id ? { ...x, pinnedAt: optimistic } : x));
    try { const res = await api<{ pinnedAt: number | null }>(`/rooms/${r.id}/pin`, { method: 'PUT', json: { pinned: on } });
      if (pinRev.current.get(r.id) !== rev) return;
      pending.current.delete(r.id); setRooms((rs) => rs && rs.map((x) => x.id === r.id ? { ...x, pinnedAt: res.pinnedAt } : x));
      if (!quiet) toast(on ? tt('dashboard.pinned', r.name) : tt('dashboard.unpinned'), { id: `pin-${r.id}`, action: { label: tt('common.undo'), onClick: () => { if (pinRev.current.get(r.id) === rev) pin({ ...r, pinnedAt: res.pinnedAt }, !on, true); } } }); }
    catch (e) { if (pinRev.current.get(r.id) !== rev) return; pending.current.delete(r.id);
      setRooms((rs) => rs && rs.map((x) => x.id === r.id ? { ...x, pinnedAt: prev } : x)); toast.error((e as Error).message || tt('dashboard.couldnt_pin')); }
  };
  const load = () => { setLoadErr(''); api<R[]>('/rooms').then((rs) => setRooms(remember('rooms', rs).map((x) => pending.current.has(x.id) ? { ...x, pinnedAt: pending.current.get(x.id) } : x))).catch((e) => setLoadErr(e.message)); api<R[]>('/rooms/public').then((p) => setPub(remember('rooms/public', p.slice(0, 6)))).catch(() => {}); };
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, []);
  const join = (e: React.FormEvent) => { e.preventDefault(); const m = link.match(/invite\/([A-Za-z0-9_-]+)/) || link.match(/^([A-Za-z0-9_-]{16,40})$/); const r = link.match(/\/r\/([0-9a-f-]{36})/); if (m) router.push(`/invite/${m[1]}`); else if (r) router.push(`/r/${r[1]}`); else toast.error(tt('common.that_doesnt_look_like_an')); };
  const end = async (r: R) => { if (!(await confirmAsk({ title: tt('common.end', r.name), description: tt('common.the_browser_closes_and_the'), confirm: tt('common.end_2'), danger: true }))) return;
    try { await api(`/rooms/${r.id}`, { method: 'DELETE' }); if (here?.id === r.id) leaveRoom(); } catch (e) { toast.error((e as Error).message); } load(); };
  const openPublic = async (r: R) => { try { let password; if (r.hasPassword) { const p = await ask({ title: r.name, description: tt('common.this_room_has_a_password'), confirm: tt('common.join'), input: { label: tt('common.room_password'), type: 'password' } }); if (p === null) return; password = p; } await api(`/rooms/${r.id}/join`, { method: 'POST', json: { password } }); router.push(`/r/${r.id}`); } catch (e) { toast.error((e as Error).message); } };
  const tools = !!rooms && (rooms.length > 3 || !!q || filter !== 'all' || rooms.some((r) => r.pinnedAt));
  return (
    <>
      <h1 className="sr-only">{tt('common.rooms')}</h1>
      <div className="grid gap-4 lg:grid-cols-[1.55fr_1fr]">
        <section className="card relative isolate flex min-h-[212px] flex-col items-start justify-center overflow-hidden p-6 sm:p-8">
          <h2 className="max-w-[14ch] text-balance text-[28px] leading-[1.08] sm:text-[36px]">{tt('dashboard.what_are_we_watching_tonight')}</h2>
          <p className="mt-2.5 max-w-[34ch] text-[16px] leading-snug text-[var(--muted)] max-sm:max-w-[24ch]">{tt('dashboard.open_a_room_send_the')}</p>
          <CreateRoom onDone={(id) => router.push(`/r/${id}`)} trigger={<Button className="mt-5 h-11 px-5 text-[15px]"><Icon icon={Add01Icon} size={18} />{tt('dashboard.open_a_new_room')}</Button>} />
          <Birds className="absolute -bottom-1 right-6 -z-10 w-[32%] max-w-[250px] text-[var(--fg)] max-sm:-right-5 max-sm:w-[38%]" />
        </section>
        <form onSubmit={join} className="card flex flex-col justify-center p-6 sm:p-8">
          <label htmlFor="join" className="text-[20px] font-semibold tracking-[-.02em]">{tt('dashboard.got_an_invite_link')}</label>
          <p className="mt-1 text-[15px] text-[var(--muted)]">{tt('dashboard.paste_it_here_and_go')}</p>
          <Input id="join" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://…/invite/…" className="mt-4 h-11" />
          <Button variant="soft" className="mt-2.5 h-11 text-[15px]">{tt('common.join_room')}<Icon icon={ArrowRight01Icon} size={18} /></Button>
        </form>
      </div>
      {nights.length > 0 && <section className="mt-12"><h2 className="text-2xl font-semibold tracking-tight">{tt('night.coming_up')}</h2>
        <div className="mt-5 grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">{nights.map((r) => <Ticket key={r.id} night={r.night!} roomId={r.id} room={r.name} me={auth?.user.id} mod={r.role !== 'member'} onChange={(n) => setNight(r.id, n)} onEdit={() => edit(r)} />)}</div></section>}
      {plan && <NightDialog open={planOpen} onOpenChange={setPlanOpen} roomId={plan.id} night={rooms?.find((x) => x.id === plan.id)?.night ?? null} onChange={(n) => setNight(plan.id, n)} />}
      <h2 className="mt-12 text-2xl font-semibold tracking-tight">{tt('dashboard.your_rooms')}</h2>
      {rooms === null && !loadErr && <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true" aria-label={tt('dashboard.loading_rooms')}>{[0, 1, 2].map((i) => <div key={i} className="card h-[196px] animate-pulse" />)}</div>}
      {loadErr && <div className="card mt-5 flex flex-col items-center px-6 py-14 text-center"><p className="font-medium">{tt('common.couldnt_load_rooms')}</p><p className="mt-1 text-sm text-[var(--muted)]">{loadErr}</p><Button variant="outline" className="mt-5" onClick={load}>{tt('common.try_again')}</Button></div>}
      {rooms?.length === 0 && filter === 'all' && !q && <div className="mt-5 flex flex-col items-center rounded-[28px] border border-dashed border-[var(--fg)]/15 px-6 py-16 text-center">
        <p className="text-xl font-semibold tracking-tight">{tt('dashboard.no_rooms_yet')}</p><p className="mt-1.5 max-w-sm text-[15px] text-[var(--muted)]">{tt('dashboard.open_a_room_and_share')}</p></div>}
      {tools && <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tt('dashboard.search_rooms')} aria-label={tt('dashboard.search_rooms')} className="h-10 rounded-full px-4 sm:max-w-xs" />
        <div role="group" aria-label={tt('dashboard.room_filter')} className="-mx-4 flex gap-1.5 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:mx-0 sm:px-0">
          {([['all', tt('common.all')], ['live', tt('common.live')], ['idle', tt('common.asleep')], ['owned', tt('dashboard.mine')], ['pinned', tt('dashboard.pinned_2')]] as const).map(([f, label]) =>
            <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className={`h-9 shrink-0 rounded-full border px-3.5 text-sm transition-colors ${filter === f ? 'border-brand/40 bg-brand/10 text-brand' : 'border-[var(--line)] text-[var(--muted)] hover:text-[var(--fg)]'}`}>
              {label} <span className="tabular-nums opacity-70">{rooms!.filter((r) => match(r, f)).length}</span></button>)}</div></div>}
      {(q || filter !== 'all') && shown?.length === 0 && <div className="mt-8 flex flex-wrap items-center gap-3 text-sm text-[var(--muted)]"><span>{q ? tt('dashboard.no_rooms_match', q) : filter === 'pinned' ? tt('dashboard.you_have_no_pinned_rooms') : tt('dashboard.no_rooms_match_this_filter')}</span><Button size="sm" variant="outline" onClick={() => { setQ(''); setFilter('all'); }}>{tt('dashboard.show_all_rooms')}</Button></div>}
      <div className={`${tools ? 'mt-4' : 'mt-5'} grid gap-4 sm:grid-cols-2 xl:grid-cols-3`}>
        {shown?.map((r) => { const inside = here?.id === r.id; return (
          <article key={r.id} className="card group flex min-w-0 flex-col p-5 transition-colors hover:border-[var(--fg)]/20 sm:p-6">
            <div className="flex items-center justify-between gap-3 text-[13px] text-[var(--muted)]">
              <span className={`inline-flex items-center gap-1.5 ${r.live ? 'text-brand' : ''}`}><span className={`size-1.5 rounded-full ${r.live ? 'bg-brand' : 'bg-[var(--muted)]/50'}`} />{inside ? tt('dashboard.youre_here') : r.live ? tt('common.live') : tt('common.asleep')}</span>
              <span className="flex items-center gap-2">{r.hasPassword && <Icon icon={LockIcon} size={14} />}{r.visibility === 'public' && <Icon icon={Globe02Icon} size={14} />}{r.role === 'owner' ? tt('common.owner') : r.role === 'moderator' ? tt('common.moderator') : tt('dashboard.member')}</span></div>
            <Link href={`/r/${r.id}`} className="mt-4 min-w-0 rounded-lg"><span className="block truncate text-xl font-semibold tracking-tight">{r.name}</span><span className="mt-1 block truncate text-sm text-[var(--muted)]">{r.live ? r.title || tt('dashboard.browser_on') : tt('dashboard.starts_when_you_enter')}</span></Link>
            <div className="mt-7 flex items-center gap-1.5">
              {r.live && <span className="flex items-center gap-1 text-sm text-[var(--muted)]"><Icon icon={UserGroupIcon} size={15} />{r.viewers}</span>}<span className="flex-1" />
              <Button size="iconSm" variant="ghost" aria-pressed={!!r.pinnedAt} title={r.pinnedAt ? tt('common.unpin') : tt('common.pin')} aria-label={r.pinnedAt ? tt('common.unpin') : tt('common.pin')} className={r.pinnedAt ? 'text-brand' : ''} onClick={() => pin(r, !r.pinnedAt)}><Icon icon={r.pinnedAt ? PinOffIcon : PinIcon} size={16} /></Button>
              {r.role !== 'member' && !r.night && <Button size="iconSm" variant="ghost" title={tt('night.plan_a_film_night')} aria-label={tt('night.plan_a_film_night')} onClick={() => edit(r)}><Icon icon={CalendarAdd01Icon} size={16} /></Button>}
              {r.role === 'owner' && <Button size="iconSm" variant="ghost" title={tt('dashboard.end_room')} aria-label={tt('dashboard.end_room')} onClick={() => end(r)}><Icon icon={Delete02Icon} size={16} /></Button>}
              <Button size="sm" className="ml-1" variant={r.live ? 'primary' : 'outline'} onClick={() => router.push(`/r/${r.id}`)}>{inside ? tt('common.back_to_the_room') : r.live ? tt('common.join') : tt('common.open')}</Button></div>
          </article>); })}
      </div>
      {pub.length > 0 && <section className="mt-16"><div className="flex items-end justify-between gap-4"><h2 className="text-2xl font-semibold tracking-tight">{tt('common.public_rooms_2')}</h2><Link href="/discover" className="text-sm text-brand hover:underline">{tt('dashboard.see_all')}</Link></div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{pub.map((r) => <button key={r.id} onClick={() => openPublic(r)} className="card min-w-0 p-5 text-left transition-colors hover:border-[var(--fg)]/20">
          <span className="flex items-center gap-2 font-semibold">{r.live && <span className="size-1.5 shrink-0 rounded-full bg-brand" title={tt('common.live')} />}<span className="truncate">{r.name}</span>{r.hasPassword && <Icon icon={LockIcon} size={13} className="shrink-0" />}</span>
          <span className="mt-1 block truncate text-sm text-[var(--muted)]">{tt('dashboard.people', r.owner, seats(r.members ?? 0, r.maxMembers))}</span></button>)}</div></section>}
    </>
  );
}
