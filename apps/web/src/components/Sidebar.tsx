import { House, Compass, GearSix, UsersThree, type Icon as Ph } from '@phosphor-icons/react';
import { FriendsButton } from '@/components/FriendsPanel';
import { tt, locale } from '@/i18n';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { DM } from '@/components/ui/radix';
import { T } from '@/components/ui/radix';
import { motion } from 'motion/react';
import { Add01Icon, Compass01Icon, Home01Icon, Logout03Icon, Moon02Icon, MoreHorizontalIcon, PinIcon, Settings02Icon, Shield01Icon, UserMultiple02Icon, SidebarLeft01Icon, Sun03Icon, VolumeHighIcon, VolumeMute02Icon } from '@hugeicons/core-free-icons';
import { authClient, useSession } from '@/lib/auth';
import { useConfig } from '@/lib/config';
import { api, cn, setTheme } from '@/lib/utils';
import { Avatar, Icon, Logo, useNarrow } from '@/components/ui';
import { Birds } from '@/components/Birds';
import { CreateRoom } from '@/components/CreateRoom';
import { leaveRoom, useLive } from '@/room/live';
import { forgetFriends, useFriends } from '@/lib/friends';

type R = { id: string; name: string; live: boolean; viewers?: number; pinnedAt?: number | null };
// Last known list, so moving between pages doesn't flash an empty sidebar. Dropped on sign-out.
let cache: { user: string; rooms: R[] } | null = null;

export const Tip = ({ label, on, children }: { label: string; on: boolean; children: React.ReactElement }) => !on ? children : <T.Root><T.Trigger asChild>{children}</T.Trigger>
  <T.Portal><T.Content side="right" sideOffset={14} className="z-[80]">{label}</T.Content></T.Portal></T.Root>;
export const rowCls = (rail: boolean | undefined, active: boolean) => cn('relative flex shrink-0 items-center rounded-xl text-[15px] transition-colors duration-150', rail ? 'size-11 justify-center' : 'h-10 gap-3 px-3', active ? 'bg-[var(--fg)]/[.08] font-medium text-[var(--fg)]' : 'text-[var(--muted)] hover:bg-[var(--fg)]/[.05] hover:text-[var(--fg)]');
export const quiet = 'grid size-9 shrink-0 place-items-center rounded-[10px] text-[var(--muted)] transition-colors hover:bg-[var(--fg)]/[.07] hover:text-[var(--fg)]';
const item = 'flex h-10 cursor-pointer select-none items-center gap-3 rounded-[10px] px-3 text-[15px] outline-none data-[highlighted]:bg-[var(--fg)]/[.08]';
const forgetRooms = () => { cache = null; };
/** Wide or narrow, remembered for the app and the admin panel together. */
export function useRail() {
  const [small, setSmall] = useState(() => localStorage.getItem('ow:sidebar') === 'rail'); const tight = useNarrow(1024);
  return { small, tight, toggle: () => { localStorage.setItem('ow:sidebar', small ? 'wide' : 'rail'); setSmall(!small); } };
}
export function AccountMenu({ rail, room }: { rail?: boolean; room?: boolean }) {
  const { data } = useSession(); const router = useRouter(); const u = data?.user as any; const staff = !!useConfig()?.staff; const [dark, setDark] = useState(document.documentElement.classList.contains('dark'));
  return <DM.Root>
        <DM.Trigger asChild><button aria-label={tt('common.account_menu')} className={cn('mt-2 flex shrink-0 items-center rounded-2xl text-left transition-colors hover:bg-[var(--fg)]/[.05] data-[state=open]:bg-[var(--fg)]/[.08]', rail ? 'size-11 justify-center' : 'gap-3 p-2')}>
          <Avatar src={u?.image} name={u?.name || '?'} size={36} />
          {!rail && <><span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium leading-tight">{u?.name}</span><span className="block truncate text-[13px] text-[var(--muted)]">{u?.username ? `@${u.username}` : u?.email}</span></span><Icon icon={MoreHorizontalIcon} size={18} className="text-[var(--muted)]" /></>}
        </button></DM.Trigger>
        <DM.Portal><DM.Content side={rail ? 'right' : 'top'} align={rail ? 'end' : 'start'} sideOffset={10} collisionPadding={12} className="z-[80] w-60 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-1.5 text-[var(--fg)] shadow-[0_16px_48px_-12px_rgba(0,0,0,.45)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
          <DM.Item className={item} onSelect={() => router.push('/settings')}><Icon icon={Settings02Icon} />{tt('common.account_settings')}</DM.Item>
          {(u?.role === 'admin' || staff) && <DM.Item className={item} onSelect={() => router.push('/admin')}><Icon icon={Shield01Icon} />{tt('common.admin_panel')}</DM.Item>}
          <DM.Separator className="mx-2 my-1.5 h-px bg-[var(--line)]" />
          <DM.Item className={item} onSelect={async () => { forgetRooms(); forgetFriends(); leaveRoom(); await authClient.signOut(); router.push('/login'); }}><Icon icon={Logout03Icon} />{tt('common.sign_out')}</DM.Item>
        </DM.Content></DM.Portal>
      </DM.Root>;
}
/** The room you are in, on every page until you leave it. */
function Here() {
  const live = useLive(); const router = useRouter(); if (!live) return null; const n = live.people.length;
  const key = 'grid h-9 place-items-center rounded-[10px] bg-[var(--fg)]/[.07] transition-colors hover:bg-[var(--fg)]/[.13]';
  return <motion.section aria-label={tt('common.the_room_youre_in')} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.2 }} className="mt-4 shrink-0 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3">
    <Link href={`/r/${live.id}`} className="block rounded-lg"><span className="flex items-center gap-2 text-[13px] text-[var(--muted)]"><span className={cn('size-1.5 rounded-full', live.state === 'live' ? 'bg-emerald-500' : live.state === 'wait' ? 'bg-amber-500' : 'bg-[var(--muted)]')} />{live.state === 'live' ? tt('common.youre_here_now') : live.label ?? tt('common.connecting')}</span>
      <span className="mt-0.5 block truncate text-[16px] font-semibold leading-snug">{live.name ?? tt('common.room')}</span></Link>
    <div className="mt-2 flex h-7 items-center"><span className="flex -space-x-1.5">{live.people.slice(0, 5).map((p) => <span key={p.id} title={p.name} className="rounded-full ring-2 ring-[var(--panel)]"><Avatar src={p.image} name={p.name} size={26} color={p.color} /></span>)}</span>
      {n > 5 && <span className="ml-2 text-[13px] text-[var(--muted)]">+{n - 5}</span>}{live.unread > 0 && <span className="ml-auto rounded-full bg-brand/15 px-2 py-0.5 text-[12px] font-medium text-brand">{tt('common.new_2', live.unread)}</span>}</div>
    <div className="mt-3 grid grid-cols-[1fr_36px_36px] gap-1.5"><button className={cn(key, 'text-[14px] font-medium')} onClick={() => router.push(`/r/${live.id}`)}>{tt('common.back_to_the_room')}</button>
      <button className={key} title={live.muted ? tt('common.unmute') : tt('common.mute')} aria-label={live.muted ? tt('common.unmute') : tt('common.mute')} aria-pressed={live.muted} onClick={() => live.toggleMute?.()}><Icon icon={live.muted ? VolumeMute02Icon : VolumeHighIcon} size={17} /></button>
      <button className={key} title={tt('common.leave_room')} aria-label={tt('common.leave_room')} onClick={leaveRoom}><Icon icon={Logout03Icon} size={17} /></button></div>
  </motion.section>;
}

/** A floating dock: rounded, a little lighter than the page, a white bar beside the current page (a short one on hover).
 *  The right-hand friends dock (FriendsPanel) uses the same shell. */
export const dockCls = 'flex h-full w-[60px] flex-col items-center py-2.5';
export const tileCls = (active: boolean) => cn('peer relative grid size-10 shrink-0 place-items-center rounded-[14px] transition-[background-color,color,border-radius] duration-150',
  active ? 'bg-white text-[#0f1113]' : 'text-[var(--muted)] hover:bg-white/[.06] hover:text-[var(--fg)]');
/** The bar on the dock's edge: tall for the current page, short on hover. */
const Mark = (_: { on: boolean }) => null;
const Sep = () => <div className="my-2 h-px w-7 shrink-0 bg-white/[.06]" />;

/** App navigation, always the dock. Inside a room `children` adds the room's own buttons above the account. */
export default function Sidebar({ rail: forced, short, className, children }: { rail?: boolean; short?: boolean; className?: string; children?: React.ReactNode }) {
  const { data } = useSession(); const router = useRouter(); const pathname = usePathname(); const u = data?.user as any; const live = useLive(); const staff = !!useConfig()?.staff;
  const [rooms, setRooms] = useState<R[]>(cache && cache.user === u?.id ? cache.rooms : []);
  useEffect(() => { if (!u?.id) return; let on = true;
    const load = () => { if (document.visibilityState === 'visible') api<R[]>('/rooms').then((r) => { if (!on) return; cache = { user: u.id, rooms: r }; setRooms(r); }).catch(() => {}); };
    load(); const t = setInterval(load, 20000); return () => { on = false; clearInterval(t); }; }, [u?.id, pathname]);
  const list = [...rooms].sort((a, b) => +(b.id === live?.id) - +(a.id === live?.id) || (b.pinnedAt ?? 0) - (a.pinnedAt ?? 0) || +b.live - +a.live).slice(0, 12);
  const links = [['/', House, tt('common.rooms')], ['/discover', Compass, tt('common.discover')], ['/settings', GearSix, tt('common.account')]] as [string, Ph, string][];  // the admin panel is in the account menu
  return <T.Provider delayDuration={150}>
    <aside aria-label={tt('common.app_menu')} className={cn('flex shrink-0 py-2 pl-[max(6px,env(safe-area-inset-left))]', className)}>
      <div className={dockCls}>
        <Tip label={tt('common.rooms')} on><Link href="/" aria-label={tt('common.open_party_rooms')} className="grid size-10 shrink-0 place-items-center rounded-[14px]"><Birds className="w-9" /></Link></Tip>
        {!short && <><Sep /><nav aria-label={tt('common.main_navigation')} className="flex w-full flex-col items-center gap-1.5">
          {(forced ? links.slice(0, 2) : links).map(([to, ic, l]) => { const on = to === '/' ? pathname === '/' : pathname.startsWith(to);
            return <div key={to} className="group/t relative flex w-full justify-center"><Mark on={on} /><Tip label={l} on><Link href={to} aria-current={on ? 'page' : undefined} aria-label={l} className={tileCls(on)}>{(() => { const I = ic; return <I size={22} weight={on || forced ? 'fill' : 'regular'} />; })()}</Link></Tip></div>; })}
          {!forced && <div className="group/t relative flex w-full justify-center"><Tip label={tt('common.friends')} on><FriendsButton here={live?.id} className={tileCls(false)}><UsersThree size={22} /></FriendsButton></Tip></div>}
        </nav></>}
        <Sep />
        <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-1.5 overflow-y-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {list.map((r) => { const here = r.id === live?.id, active = pathname.startsWith(`/r/${r.id}`);
            return <div key={r.id} className="group/t relative flex w-full justify-center"><Mark on={active} />
              <Tip label={here ? tt('common.youre_here', r.name) : r.live ? tt('common.live_2', r.name) : r.name} on>
                <Link href={`/r/${r.id}`} aria-current={active ? 'page' : undefined} aria-label={r.name}
                  className={cn('relative grid size-10 shrink-0 place-items-center text-[15px] font-semibold transition-[border-radius,background-color] duration-200',
                    active ? 'rounded-[14px] bg-white text-[#0f1113]' : here ? 'rounded-[14px] bg-white/[.14] text-[var(--fg)]' : 'rounded-[14px] bg-white/[.05] text-[var(--muted)] hover:bg-white/[.1] hover:text-[var(--fg)]')}>
                  {(r.name || '?').slice(0, 1).toLocaleUpperCase(locale)}
                  {r.live && <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-[2.5px] border-[var(--bg)] bg-emerald-500" />}
                </Link></Tip></div>; })}
          <Tip label={tt('common.new_room')} on><span className="flex"><CreateRoom onDone={(id) => router.push(`/r/${id}`)} trigger={<button aria-label={tt('common.new_room')} className="grid size-10 shrink-0 place-items-center rounded-[14px] text-[var(--muted)] transition-colors duration-150 hover:bg-white/[.06] hover:text-[var(--fg)]"><Icon icon={Add01Icon} size={19} /></button>} /></span></Tip>
        </div>
        {children && <><Sep /><div className="flex shrink-0 flex-col items-center gap-1">{children}</div></>}
        <AccountMenu rail room={forced} />
      </div>
    </aside>
  </T.Provider>;
}
