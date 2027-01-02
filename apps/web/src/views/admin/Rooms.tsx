import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Globe02Icon, LockIcon } from '@hugeicons/core-free-icons';
import { tt } from '@/i18n';
import { confirmAsk } from '@/components/ask';
import { REASONS } from '@/components/Report';
import { Button, Icon } from '@/components/ui';
import { api, cn, seats } from '@/lib/utils';
import { ListBar, ago, Card, Empty, Failed, Line, Loading, Page, Pills, SearchBox, Table, Tag, Td, Tr, usePoll, when, DataList } from './kit';

type Room = { id: string; visibility: 'public' | 'private'; createdAt: string; live: boolean; page?: string | null; name?: string; owner?: string; ownerId?: string; viewers?: number; members?: number; maxMembers?: number; reports?: number; hasPassword?: boolean; quality?: number; fps?: number };
type Show = 'all' | 'public' | 'private' | 'live';
/** The page open in the room: the site first, the whole address on hover. */
function Open({ url }: { url: string }) {
  let host = url, rest = ''; try { const u = new URL(url); host = u.host.replace(/^www\./, ''); rest = url.slice(url.indexOf(u.host) + u.host.length).replace(/^\/$/, ''); } catch { /* shown as it is */ }
  return <a href={url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" title={url} aria-label={tt('admin.rooms.open_page', host)} className="mt-0.5 block max-w-[22ch] truncate text-[12.5px] text-[var(--muted)] hover:underline sm:max-w-[44ch]"><span className="font-[500] text-[var(--fg)]">{host}</span>{rest}</a>;
}
export function Rooms() {
  const { data, err, load } = usePoll<Room[]>(() => api('/admin/rooms'), 15_000); const [show, setShow] = useState<Show>('all'); const [q, setQ] = useState(''); const all = data ?? [];
  const is = (r: Room, s: Show) => s === 'all' || (s === 'live' ? r.live : r.visibility === s); const k = q.trim().toLocaleLowerCase();
  const rows = all.filter((r) => is(r, show) && (!k || `${r.name ?? ''} ${r.owner ?? ''} ${r.id} ${r.page ?? ''}`.toLocaleLowerCase().includes(k)));
  const end = async (r: Room) => { if (!(await confirmAsk({ title: r.name ? tt('common.end', r.name) : tt('admin.rooms.end_this_private_room'), description: tt('common.the_browser_closes_and_the'), confirm: tt('common.end_2'), danger: true }))) return; try { await api(`/admin/rooms/${r.id}`, { method: 'DELETE' }); toast.success(tt('common.this_room_has_ended')); } catch (e) { toast.error((e as Error).message); } load(); };
  return <Page title={tt('common.rooms')} desc={tt('admin.rooms.private_room_and_its_page')}>
    <DataList label={tt('common.rooms')} rows={data ? rows : null} err={err} retry={load}
      tabs={<Pills<Show> label={tt('admin.rooms.filter_rooms')} value={show} onChange={setShow} options={([['all', tt('common.all')], ['live', tt('common.live')], ['public', tt('common.public')], ['private', tt('common.private')]] as [Show, string][]).map(([v, l]) => [v, l, all.filter((r) => is(r, v)).length])} />}
      bar={<SearchBox value={q} onChange={setQ} label={tt('admin.rooms.search_by_room_owner_or')} />}
      empty={all.length ? tt('admin.rooms.no_rooms_match_this_filter') : tt('admin.rooms.no_open_rooms')}
      head={[[tt('common.room')], [tt('common.owner'), 'max-md:hidden'], [tt('common.members_2'), 'max-lg:hidden'], [tt('common.stream'), 'max-lg:hidden'], [tt('common.status')], ['', 'text-right']]}
      row={(r) => { const pub = r.visibility === 'public'; return <Tr key={r.id}>
      <Td><span className="flex min-w-0 items-center gap-3"><span className={cn('grid size-9 shrink-0 place-items-center rounded-xl', r.live ? 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400' : 'bg-[var(--fg)]/[.06] text-[var(--muted)]')}><Icon icon={pub ? Globe02Icon : LockIcon} size={18} /></span>
        <span className="min-w-0"><span className={cn('block max-w-[28ch] truncate font-medium', !pub && 'text-[var(--muted)]')}>{pub ? r.name : tt('common.private_room')}</span><span className="block text-[12.5px] text-[var(--muted)]">{pub ? ago(r.createdAt) : <><span className="font-mono">{r.id.slice(0, 8)}</span> · {ago(r.createdAt)}</>}</span><Link href={`/admin/users/${r.ownerId}`} className="block truncate text-[12.5px] text-[var(--muted)] hover:underline md:hidden">{r.owner}</Link>{r.page ? <Open url={r.page} /> : r.page === '' && <span className="mt-0.5 block text-[12.5px] text-[var(--muted)]">{tt('admin.rooms.no_page_open')}</span>}</span></span></Td>
      <Td className="max-md:hidden"><Link href={`/admin/users/${r.ownerId}`} className="hover:underline">{r.owner}</Link></Td>
      <Td className="whitespace-nowrap tabular-nums max-lg:hidden">{pub ? seats(r.members ?? 0, r.maxMembers ?? 0) : '–'}</Td>
      <Td className="whitespace-nowrap text-[13px] text-[var(--muted)] max-lg:hidden">{pub ? `${r.quality}p · ${r.fps} FPS${r.hasPassword ? ` · ${tt('common.has_a_password')}` : ''}` : '–'}</Td>
      <Td><span className="flex flex-wrap gap-1.5"><Tag tone={r.live ? 'ok' : 'off'}>{r.live ? pub ? tt('common.live_watching', r.viewers) : tt('common.live') : tt('common.asleep')}</Tag>{!!r.reports && <Link href={`/admin/rooms/${r.id}`} title={tt('admin.rooms.review_the_reported_room')}><Tag tone="bad">{tt('common.reports_2', r.reports)}</Tag></Link>}</span></Td>
      <Td className="text-right"><Button size="sm" variant="outline" onClick={() => end(r)}>{tt('common.end_2')}</Button></Td></Tr>; }} />
  </Page>;
}

export function Reports() {
  const { data, err, load } = usePoll<any[]>(() => api('/admin/reports'), 30_000); const [show, setShow] = useState<'open' | 'done'>('open'); const why = Object.fromEntries(REASONS); const all = data ?? []; const rows = all.filter((r) => !!r.resolvedAt === (show === 'done'));
  const run = async (f: () => Promise<unknown>, done: string) => { try { await f(); toast.success(done); } catch (e) { toast.error((e as Error).message); } load(); };
  const resolve = (id: string) => api(`/admin/reports/${id}/resolve`, { method: 'POST' });
  return <Page title={tt('common.reports')} desc={tt('admin.rooms.what_users_sent_in_about')}>
    <DataList label={tt('common.reports')} rows={data ? rows : null} err={err} retry={load} skeleton={3}
      tabs={<Pills<'open' | 'done'> label={tt('admin.rooms.filter_reports')} value={show} onChange={setShow} options={[['open', tt('admin.rooms.waiting'), all.filter((r) => !r.resolvedAt).length], ['done', tt('admin.rooms.closed'), all.filter((r) => r.resolvedAt).length]]} />}
      empty={show === 'open' ? tt('admin.rooms.no_reports_waiting') : tt('admin.rooms.no_closed_reports')}
      head={[[tt('admin.rooms.room_and_reason')], [tt('admin.rooms.reported_by'), 'max-md:hidden'], [tt('common.time'), 'max-lg:hidden'], ['', 'text-right']]}
      row={(r) => <Tr key={r.id}>
        <Td><span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5"><span className="font-[600] [overflow-wrap:anywhere]">{r.roomName}</span><Tag tone={r.resolvedAt ? 'off' : 'warn'}>{why[r.reason] ?? r.reason}</Tag>{!r.open && <Tag>{tt('admin.rooms.room_closed')}</Tag>}</span>
          {r.detail && <span className="mt-1.5 block max-w-[60ch] whitespace-pre-wrap text-[12.5px] text-[var(--muted)] [overflow-wrap:anywhere]">{r.detail}</span>}</Td>
        <Td className="max-md:hidden">{r.reporter ?? <span className="text-[var(--muted)]">{tt('common.deleted_account')}</span>}</Td>
        <Td className="whitespace-nowrap text-[var(--muted)] max-lg:hidden">{when(r.createdAt)}{r.resolvedAt && <span className="block text-[12px]">{tt('admin.rooms.closed_2', when(r.resolvedAt))}</span>}</Td>
        <Td><div className="flex flex-wrap justify-end gap-1.5">{!r.resolvedAt && r.open && r.ownerId && <Link href={`/admin/rooms/${r.roomId}`} className="inline-flex h-[34px] items-center rounded-[10px] bg-[var(--fg)] px-3 text-[12.5px] font-[600] text-[var(--bg)] transition-opacity hover:opacity-90">{tt('admin.rooms.review')}</Link>}
          {r.ownerId && <Link href={`/admin/users/${r.ownerId}`} className="inline-flex h-[34px] items-center rounded-[10px] bg-[var(--soft)] px-3 text-[12.5px] font-[500] transition-colors hover:bg-[var(--sel)]">{tt('common.room_owner')}</Link>}
          {r.open && <Button size="sm" variant="danger" onClick={async () => { if (await confirmAsk({ title: tt('common.close_this_room'), description: tt('common.closes_and_its_chat_is', r.roomName), confirm: tt('common.close_room'), danger: true })) run(async () => { await api(`/admin/rooms/${r.roomId}`, { method: 'DELETE' }); if (!r.resolvedAt) await resolve(r.id); }, tt('common.room_closed')); }}>{tt('common.close_room')}</Button>}
          {!r.resolvedAt && <Button size="sm" variant="outline" onClick={() => run(() => resolve(r.id), tt('admin.rooms.report_closed'))}>{tt('common.resolve')}</Button>}</div></Td></Tr>} />
  </Page>;
}
