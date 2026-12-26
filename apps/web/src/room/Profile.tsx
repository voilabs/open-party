// A person's card: pointing at their avatar or name in a room opens it with their roles, ping, and what a moderator can do to them.
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Cursor01Icon, Cancel01Icon, Logout03Icon, Shield01Icon, UserBlock01Icon, UserAdd01Icon, Tick02Icon, Door01Icon, UserCheck01Icon } from '@hugeicons/core-free-icons';
import { useRouter } from 'next/navigation';
import { activityText, addFriend, dropFriend, enterLabel, enterRoom, type Activity, type Relation } from '@/lib/friends';
import { locale, tt , loc } from '@/i18n';
import { Avatar, Icon } from '@/components/ui';
import { Pop } from '@/components/ui/radix';
import { confirmAsk } from '@/components/ask';
import { api, cn } from '@/lib/utils';
import { Badge } from '@/lib/badges';

type Card = { id: string; name: string; username: string | null; image: string | null; createdAt: string; admin: boolean; roles: [string, string][]; friend?: Relation; activity?: Activity | null };
const cache = new Map<string, Promise<Card>>();
const card = (id: string) => { let p = cache.get(id); if (!p) { p = api<Card>(`/people/${id}`); cache.set(id, p); p.catch(() => cache.delete(id)); setTimeout(() => cache.delete(id), 60_000); } return p; };

/** Who is in the room right now, as the room knows them, and what the viewer may do. Room provides it. */
export type Person = { id: string; role: string; canControl: boolean; rtt?: number | null };
export const People = createContext<{ roomId: string; me?: string; isMod: boolean; isOwner: boolean; ownerId?: string; byId: Map<string, Person> } | null>(null);

/** Ping as the bars and colour a game shows. */
export function PingTag({ ms, className }: { ms?: number | null; className?: string }) {
  if (ms == null) return null;
  const lvl = ms < 80 ? 3 : ms < 160 ? 2 : 1, c = lvl === 3 ? '#4ade80' : lvl === 2 ? '#fbbf24' : '#f87171';
  return <span title={tt('room.latency_to_the_server')} className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/[.06] px-2 py-0.5 text-[11.5px] font-medium tabular-nums', className)} style={{ color: c }}>
    <span aria-hidden className="flex items-end gap-[2px]">{[5, 8, 11].map((h, i) => <i key={h} className="block w-[3px] rounded-[1px]" style={{ height: h, background: i < lvl ? c : 'rgba(255,255,255,.18)' }} />)}</span>{tt('common.ms', ms)}</span>;
}

/** Wraps an avatar or a name: hovering opens the card after a short pause, and so does a tap when `tap` is set. */
export function Profile({ uid, name, image, color, note, tap = true, side = 'left', onOpenChange, children }: { side?: 'left' | 'top'; uid: string | null | undefined; name: string | null; image?: string | null; color?: string; note?: React.ReactNode; tap?: boolean; onOpenChange?: (open: boolean) => void; children: React.ReactElement }) {
  const [open, setOpenRaw] = useState(false); const setOpen = (v: boolean) => { setOpenRaw(v); onOpenChange?.(v); }; const [data, setData] = useState<Card | null>(null); const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const room = useContext(People); const router = useRouter();
  // After a friend action the card shows the new state at once, and the next open asks the server again.
  const befriend = async (f: () => Promise<Relation | null>) => { const r = await f(); if (r && uid) { cache.delete(uid); setData((d) => d && { ...d, friend: r }); } };
  useEffect(() => { if (open && uid) card(uid).then(setData).catch(() => {}); }, [open, uid]);
  useEffect(() => () => clearTimeout(t.current), []);
  if (!uid) return children;
  const later = (v: boolean, ms: number) => { clearTimeout(t.current); t.current = setTimeout(() => setOpen(v), ms); };
  const hover = { onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === 'mouse') later(true, 350); }, onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType === 'mouse') later(false, 220); } };
  const shown = data?.name ?? name ?? '?', p = room?.byId.get(uid), self = uid === room?.me, isOwner = uid === room?.ownerId;
  // A moderator can act on members; only the owner can act on moderators. Nobody acts on the owner or on themselves.
  const may = !!room && !!p && !self && !isOwner && room.isMod && (p.role !== 'moderator' || room.isOwner);
  const run = async (path: string, init: RequestInit & { json?: unknown }, ok: string) => { try { await api(`/rooms/${room!.roomId}/members/${uid}${path}`, init); toast.success(ok); setOpen(false); } catch (e) { toast.error((e as Error).message); } };
  const btn = 'flex h-9 items-center gap-2 rounded-xl px-3 text-[13px] font-medium transition-colors hover:bg-white/[.08]';
  return <Pop.Root open={open} onOpenChange={setOpen}>
    <Pop.Trigger asChild {...hover} onClick={tap ? undefined : (e) => e.preventDefault()}>{children}</Pop.Trigger>
    <Pop.Content side={side} align={side === 'top' ? 'center' : 'start'} sideOffset={10} collisionPadding={12} onOpenAutoFocus={(e) => e.preventDefault()} {...hover}
      className="z-[90] w-[272px] rounded-[18px] border border-white/10 bg-[#18181b] p-3 text-white shadow-[0_24px_60px_-12px_rgba(0,0,0,.7)]">
      <div className="flex items-center gap-3">
        <span className="relative shrink-0"><Avatar src={data?.image ?? image} name={shown} size={44} color={color} />{p && <span title={tt('room.in_the_room')} className="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-[2.5px] border-[#18181b] bg-[#4ade80]" />}</span>
        <div className="min-w-0 flex-1"><p className="flex items-center gap-1 truncate text-[15px] font-semibold leading-tight">{shown}{data?.roles.filter(([b]) => b).map(([b, n]) => <Badge key={n} k={b} title={n} size={15} />)}</p>
          <p className="truncate text-[12.5px] text-white/50">{data?.username ? `@${data.username}` : '\u00a0'}</p></div>
        <PingTag ms={p?.rtt} />
      </div>
      {(note || isOwner || p?.role === 'moderator' || p?.canControl) && <div className="mt-2.5 flex flex-wrap gap-1.5 text-[12px] text-white/70">
        {isOwner && <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-amber-300">{tt('common.room_owner')}</span>}
        {!isOwner && p?.role === 'moderator' && <span className="rounded-full bg-white/[.07] px-2 py-0.5">{tt('common.moderator')}</span>}
        {p?.canControl && <span className="rounded-full bg-brand/15 px-2 py-0.5 text-[#8cc8f0]">{tt('common.control_allowed')}</span>}
        {note && !isOwner && <span className="px-0.5 py-0.5">{note}</span>}</div>}
      {data && (data.admin || data.roles.length > 0) && <div className="mt-2.5 flex flex-wrap gap-1.5">{data.admin && <span className="inline-flex h-6 items-center rounded-lg bg-white/[.06] px-2 text-[12px]">{tt('common.admin')}</span>}
        {data.roles.map(([b, n]) => <span key={n} className="inline-flex h-6 items-center gap-1 rounded-lg bg-white/[.06] px-2 text-[12px]">{b && <Badge k={b} size={13} />}{loc(n)}</span>)}</div>}
      {data && <p className="mt-2.5 text-[11.5px] text-white/40">{tt('room.member_since', new Date(data.createdAt).toLocaleDateString(locale, { month: 'long', year: 'numeric' }))}</p>}
      {data?.friend && data.friend !== 'self' && <div className="mt-3 grid gap-2">
        {data.friend === 'friends' && data.activity && data.activity.roomId !== room?.roomId && (() => { const a = data.activity!, l = enterLabel(a); return <div className="flex items-center gap-2.5 rounded-xl bg-white/[.05] px-3 py-2">
          <span className={cn('size-2 shrink-0 rounded-full', a.live ? 'bg-[#4ade80]' : 'bg-white/30')} /><span className="min-w-0 flex-1 truncate text-[13px] text-white/80">{activityText(a)}</span>
          {l && <button type="button" onClick={() => { setOpen(false); enterRoom(a, router.push); }} className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg bg-brand px-2.5 text-[12.5px] font-semibold text-white hover:brightness-110">{a.action === 'knock' && <Icon icon={Door01Icon} size={14} />}{l}</button>}</div>; })()}
        {data.friend === 'none' && <button type="button" onClick={() => befriend(() => addFriend(uid))} className="flex h-9 items-center justify-center gap-2 rounded-xl bg-white/[.08] text-[13px] font-semibold transition-colors hover:bg-white/[.13]"><Icon icon={UserAdd01Icon} size={16} />{tt('common.add_friend')}</button>}
        {data.friend === 'outgoing' && <button type="button" onClick={() => befriend(() => dropFriend(uid))} title={tt('room.withdraw_request')} className="group flex h-9 items-center justify-center gap-2 rounded-xl bg-white/[.05] text-[13px] font-medium text-white/60 transition-colors hover:bg-white/[.09]"><Icon icon={Tick02Icon} size={16} /><span className="group-hover:hidden">{tt('room.request_sent')}</span><span className="hidden group-hover:inline">{tt('room.withdraw_request')}</span></button>}
        {data.friend === 'incoming' && <div className="grid grid-cols-[1fr_auto] gap-1.5"><button type="button" onClick={() => befriend(() => addFriend(uid))} className="flex h-9 items-center justify-center gap-2 rounded-xl bg-brand text-[13px] font-semibold text-white hover:brightness-110"><Icon icon={Tick02Icon} size={16} />{tt('room.accept_request')}</button>
          <button type="button" onClick={() => befriend(() => dropFriend(uid))} aria-label={tt('common.decline')} title={tt('common.decline')} className="grid size-9 place-items-center rounded-xl bg-white/[.06] hover:bg-white/[.1]"><Icon icon={Cancel01Icon} size={16} /></button></div>}
        {data.friend === 'friends' && <p className="flex items-center gap-1.5 text-[12px] text-white/45"><Icon icon={UserCheck01Icon} size={14} />{tt('room.youre_friends')}<span className="flex-1" />
          <button type="button" className="rounded-md px-1.5 py-0.5 text-white/40 transition-colors hover:bg-red-500/10 hover:text-[#ff6961]" onClick={async () => { if (await confirmAsk({ title: tt('room.remove_from_your_friends', shown), description: tt('room.you_wont_see_what_theyre'), confirm: tt('room.remove'), danger: true })) befriend(() => dropFriend(uid, tt('room.removed_from_your_friends'))); }}>{tt('room.remove_friend')}</button></p>}
      </div>}
      {may && <div className="-mx-1 mt-3 grid gap-0.5 border-t border-white/10 pt-2">
        <button type="button" className={btn} onClick={() => run('', { method: 'PATCH', json: { canControl: !p!.canControl } }, p!.canControl ? tt('room.control_taken_back') : tt('room.control_given'))}><Icon icon={p!.canControl ? Cancel01Icon : Cursor01Icon} size={16} />{p!.canControl ? tt('room.take_control_back') : tt('room.give_control')}</button>
        {room!.isOwner && <button type="button" className={btn} onClick={() => run('', { method: 'PATCH', json: { role: p!.role === 'moderator' ? 'member' : 'moderator' } }, p!.role === 'moderator' ? tt('room.moderator_removed') : tt('room.made_moderator'))}><Icon icon={Shield01Icon} size={16} />{p!.role === 'moderator' ? tt('room.remove_moderator') : tt('room.make_moderator')}</button>}
        <button type="button" className={btn} onClick={async () => { if (await confirmAsk({ title: tt('room.kick_from_the_room', shown), description: tt('room.they_leave_the_room_but'), confirm: tt('room.kick') })) run('/kick', { method: 'POST' }, tt('room.kicked_from_the_room')); }}><Icon icon={Logout03Icon} size={16} />{tt('room.kick_from_room')}</button>
        <button type="button" className={cn(btn, 'text-[#ff6961] hover:bg-red-500/10')} onClick={async () => { if (await confirmAsk({ title: tt('common.ban_2', shown), description: tt('room.theyre_added_to_the_banned'), confirm: tt('common.ban'), danger: true })) run('', { method: 'DELETE' }, tt('room.banned')); }}><Icon icon={UserBlock01Icon} size={16} />{tt('common.ban')}</button>
      </div>}
    </Pop.Content>
  </Pop.Root>;
}
