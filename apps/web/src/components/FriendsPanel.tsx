// Friends on the right edge, the way a game's social panel works: a thin strip of avatars that opens into a list while the
// pointer is over it. Pointing at a friend opens their card (what they are doing, knock or join, unfriend).
// On phones the same list, already open, slides in from a button.
import { forwardRef, useState } from 'react';
import { Cancel01Icon, Tick02Icon, UserAdd01Icon, UserMultiple02Icon } from '@hugeicons/core-free-icons';
import { tt } from '@/i18n';
import { Avatar, Icon, Input } from '@/components/ui';
import { Pop } from '@/components/ui/radix';
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle, DrawerTrigger } from '@/components/ui/drawer';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { Profile } from '@/room/Profile';
import { activityText, addByName, addFriend, dropFriend, useFriends, type Friend } from '@/lib/friends';

const mini = 'grid size-8 shrink-0 place-items-center rounded-full transition-colors';

function AddFriend({ onOpenChange, big }: { onOpenChange: (v: boolean) => void; big?: boolean }) {
  const d = useFriends();
  const [open, setOpenRaw] = useState(false); const setOpen = (v: boolean) => { setOpenRaw(v); onOpenChange(v); };
  const [name, setName] = useState(''); const [busy, setBusy] = useState(false);
  const send = async (e: React.FormEvent) => { e.preventDefault(); if (!name.trim() || busy) return; setBusy(true); if (await addByName(name)) { setName(''); setOpen(false); } setBusy(false); };
  return <Pop.Root open={open} onOpenChange={setOpen}>
    <Pop.Trigger asChild><button className={big ? 'grid size-10 shrink-0 place-items-center rounded-[14px] text-[var(--muted)] transition-colors duration-150 hover:bg-white/[.06] hover:text-[var(--fg)] data-[state=open]:bg-white data-[state=open]:text-[#0f1113]' : cn(mini, 'text-[var(--muted)] hover:bg-[var(--fg)]/[.08] hover:text-[var(--fg)] data-[state=open]:bg-[var(--fg)]/[.1]')} title={tt('common.add_friend')} aria-label={tt('common.add_friend')}><Icon icon={UserAdd01Icon} size={17} /></button></Pop.Trigger>
    <Pop.Content side="left" align="end" sideOffset={14} className="z-[95] w-72 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-3 text-[var(--fg)]">
      <form onSubmit={send}><label htmlFor="fr-name" className="text-[14px] font-semibold">{tt('common.add_friend')}</label>
        <p className="mb-2.5 text-[12.5px] leading-snug text-[var(--muted)]">{tt('common.type_a_username_to_send')}</p>
        <div className="flex gap-1.5"><Input id="fr-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={tt('common.username')} autoComplete="off" className="h-9 flex-1" />
          <button disabled={!name.trim() || busy} className="h-9 rounded-xl bg-brand px-3 text-[13px] font-semibold text-white disabled:opacity-50">{tt('common.send')}</button></div></form>
      {!!d?.outgoing.length && <div className="mt-3 border-t border-[var(--line)] pt-2.5"><p className="mb-1 text-[12px] font-medium text-[var(--muted)]">{tt('common.sent_requests', d.outgoing.length)}</p>
        <ul className="grid gap-0.5">{d.outgoing.map((f) => <li key={f.id} className="flex items-center gap-2.5 rounded-lg py-1"><Avatar src={f.image} name={f.name} size={26} /><span className="min-w-0 flex-1 truncate text-[13px]">{f.name}</span>
          <button onClick={() => dropFriend(f.id)} className="rounded-md px-2 py-0.5 text-[12px] text-[var(--muted)] hover:bg-[var(--fg)]/[.08] hover:text-[var(--fg)]">{tt('common.withdraw')}</button></li>)}</ul></div>}
    </Pop.Content></Pop.Root>;
}

/** The list itself. `open` shows names and buttons; closed, only the avatar column (RAIL px) is visible. */
function List({ open, here, hold }: { open: boolean; here?: string; hold: (v: boolean) => void }) {
  const d = useFriends(); const [showOut, setShowOut] = useState(false);
  const active = d?.friends.filter((f) => f.activity) ?? [], idle = d?.friends.filter((f) => !f.activity) ?? [];
  const fade = cn('transition-opacity duration-150', open ? 'opacity-100' : 'pointer-events-none opacity-0');
  const head = (t: string) => <div className="flex h-7 items-center px-[18px]"><span className={cn('whitespace-nowrap text-[11.5px] font-medium text-[var(--muted)]', fade)}>{t}</span>
    {!open && <span className="absolute left-[22px] h-px w-6 bg-[var(--line)]" />}</div>;
  const row = (f: Friend, kind: 'in' | 'on' | 'off' | 'out', extra?: React.ReactNode) => {
    const a = f.activity, inHere = !!here && a?.roomId === here;
    const sub = kind === 'in' ? tt('common.wants_to_add_you') : kind === 'out' ? tt('common.waiting_for_an_answer') : inHere ? tt('common.in_this_room') : kind === 'on' ? activityText(a) : f.username ? `@${f.username}` : tt('common.offline');
    return <li key={f.id}>
      <Profile uid={f.id} name={f.name} image={f.image} side="left" onOpenChange={hold}>
        <div tabIndex={0} role="button" aria-label={`${f.name}, ${sub}`} className="group flex h-12 w-full cursor-default items-center gap-3 rounded-xl px-[14px] outline-none transition-colors hover:bg-[var(--fg)]/[.06] focus-visible:bg-[var(--fg)]/[.06]">
          <span className={cn('relative shrink-0', kind === 'off' && 'opacity-45 grayscale')}><Avatar src={f.image} name={f.name} size={36} />
            {(kind === 'on' || kind === 'off') && <span className={cn('absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-[2.5px] border-[var(--bg)]', kind === 'on' ? (a?.live ? 'bg-emerald-500' : 'bg-amber-400') : 'bg-[#52575c]')} />}
            {kind === 'in' && !open && <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-brand text-[10px] font-bold text-white">+</span>}</span>
          <span className={cn('min-w-0 flex-1', fade)}><span className={cn('block truncate text-[14px] font-medium leading-tight', kind === 'off' && 'text-[var(--fg)]/60')}>{f.name}</span>
            <span className={cn('block truncate text-[12.5px]', kind === 'on' ? 'text-emerald-400/90' : 'text-[var(--muted)]')}>{sub}</span></span>
          {extra && <span className={cn('flex shrink-0 items-center gap-1', fade)}>{extra}</span>}
        </div>
      </Profile></li>;
  };
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  if (!d) return <div className="grid gap-1 px-[14px] pt-1" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="size-9 animate-pulse rounded-full bg-[var(--fg)]/[.06]" />)}</div>;
  return <>
    {d.incoming.length > 0 && <section className="relative">{head(tt('common.requests', d.incoming.length))}<ul>{d.incoming.map((f) => row(f, 'in', <>
      <button onClick={(e) => { stop(e); addFriend(f.id); }} className={cn(mini, 'size-7 bg-brand text-white hover:brightness-110')} title={tt('common.accept')} aria-label={tt('common.accept_s_request', f.name)}><Icon icon={Tick02Icon} size={15} /></button>
      <button onClick={(e) => { stop(e); dropFriend(f.id); }} className={cn(mini, 'size-7 bg-[var(--fg)]/[.08] text-[var(--muted)] hover:text-[var(--fg)]')} title={tt('common.decline')} aria-label={tt('common.decline_s_request', f.name)}><Icon icon={Cancel01Icon} size={14} /></button></>))}</ul></section>}
    {active.length > 0 && <section className="relative">{head(tt('common.online_2', active.length))}<ul>{active.map((f) => row(f, 'on'))}</ul></section>}
    {idle.length > 0 && <section className="relative">{head(tt('common.offline_2', idle.length))}<ul>{idle.map((f) => row(f, 'off'))}</ul></section>}
    {d.outgoing.length > 0 && open && <section className="relative"><button onClick={() => setShowOut(!showOut)} className="flex h-7 items-center whitespace-nowrap px-[18px] text-[11.5px] font-medium text-[var(--muted)] hover:text-[var(--fg)]">{tt('common.sent_requests', d.outgoing.length)} {showOut ? '▾' : '▸'}</button>
      {showOut && <ul>{d.outgoing.map((f) => row(f, 'out', <button onClick={(e) => { stop(e); dropFriend(f.id); }} className={cn(mini, 'size-7 text-[var(--muted)] hover:bg-[var(--fg)]/[.08] hover:text-[var(--fg)]')} title={tt('common.withdraw')} aria-label={tt('common.withdraw_request_to', f.name)}><Icon icon={Cancel01Icon} size={14} /></button>))}</ul>}</section>}
    {!d.friends.length && !d.incoming.length && open && <div className="mx-3 mt-2 rounded-2xl border border-dashed border-[var(--fg)]/15 px-4 py-6 text-center">
      <p className="whitespace-normal text-[13.5px] font-semibold">{tt('common.no_friends_yet')}</p><p className="mt-1 whitespace-normal text-[12.5px] leading-snug text-[var(--muted)]">{tt('common.add_someone_by_username_with')}</p></div>}
  </>;
}

/** The right dock, the left one mirrored: avatars only. Pointing at one opens the card (what they are doing, knock, join,
 *  accept). The + at the bottom adds someone by username and lists the requests you sent. */
export function FriendsRail({ className, here }: { className?: string; here?: string }) {
  const d = useFriends(); const on = d?.friends.filter((f) => f.activity) ?? [], off = d?.friends.filter((f) => !f.activity) ?? [];
  const face = (f: Friend, kind: 'in' | 'on' | 'off') => { const a = f.activity, live = kind === 'on' && a?.live;
    return <Profile key={f.id} uid={f.id} name={f.name} image={f.image} side="left">
      <button aria-label={`${f.name}, ${kind === 'in' ? tt('common.wants_to_add_you') : kind === 'on' ? (here && a?.roomId === here ? tt('common.in_this_room') : activityText(a)) : tt('common.offline')}`}
        className={cn('relative grid size-10 shrink-0 place-items-center rounded-full outline-none transition-transform duration-150 hover:scale-[1.06] focus-visible:ring-2 focus-visible:ring-brand', kind === 'off' && 'opacity-40 grayscale hover:opacity-80 hover:grayscale-0')}>
        <Avatar src={f.image} name={f.name} size={40} />
        {kind === 'on' && <span className={cn('absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-[2.5px] border-[var(--bg)]', live ? 'bg-emerald-500' : 'bg-emerald-500/70')} />}
        {kind === 'in' && <span className="absolute -right-1 -top-1 grid size-[18px] place-items-center rounded-full border-2 border-[var(--bg)] bg-white text-[11px] font-bold leading-none text-[#0f1113]">+</span>}
      </button></Profile>; };
  const Sep = () => <div className="my-2 h-px w-7 shrink-0 bg-white/[.06]" />;
  return <aside aria-label={tt('common.friends')} className={cn('flex shrink-0 py-2 pr-[max(6px,env(safe-area-inset-right))]', className)}>
    <div className="flex h-full w-[60px] flex-col items-center py-2.5">
      <span title={on.length ? tt('common.online', on.length) : tt('common.friends')} className="relative grid size-10 shrink-0 place-items-center rounded-[14px] text-[var(--muted)]"><Icon icon={UserMultiple02Icon} size={20} />
        {on.length > 0 && <span className="absolute -bottom-0.5 right-0 rounded-full bg-white px-1 text-[10px] font-bold leading-[14px] text-[#0f1113]">{on.length}</span>}</span>
      <Sep />
      <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-2 overflow-y-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {!d ? [0, 1, 2].map((i) => <span key={i} className="size-10 shrink-0 animate-pulse rounded-full bg-white/[.05]" />) : <>
          {d.incoming.map((f) => face(f, 'in'))}{d.incoming.length > 0 && (on.length > 0 || off.length > 0) && <Sep />}
          {on.map((f) => face(f, 'on'))}{on.length > 0 && off.length > 0 && <Sep />}
          {off.map((f) => face(f, 'off'))}
        </>}
      </div>
      <Sep />
      <AddFriend onOpenChange={() => {}} big />
    </div>
  </aside>;
}

/** The friends list, sliding in from the right: the dock's Friends button on wide screens, the header's on phones.
 *  Props from a wrapping tooltip reach the button itself. */
export const FriendsButton = forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement> & { here?: string }>(function FriendsButton({ className, children, here, ...rest }, ref) {
  const [open, setOpen] = useState(false); const d = useFriends(); const n = d?.incoming.length ?? 0, on = d?.friends.filter((f) => f.activity).length ?? 0;
  return <Drawer direction="right" open={open} onOpenChange={setOpen}>
    <DrawerTrigger asChild><button ref={ref} {...rest} className={cn('relative', className)} aria-label={n ? tt('common.friends_new_requests', n) : tt('common.friends')}>{children ?? <Icon icon={UserMultiple02Icon} size={21} />}
      {n > 0 && <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full border-2 border-[var(--bg)] bg-brand px-1 text-[10.5px] font-semibold leading-none text-white">{n}</span>}</button></DrawerTrigger>
    <DrawerContent className="!w-[min(340px,90vw)] border-l border-[var(--line)] bg-[var(--panel)] p-0"><DrawerTitle className="sr-only">{tt('common.friends')}</DrawerTitle><DrawerDescription className="sr-only">{tt('common.friend_list')}</DrawerDescription>
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 pb-3 pt-[calc(1rem+env(safe-area-inset-top))]">
        <div className="min-w-0"><div className="text-[17px] font-semibold">{tt('common.friends')}</div><div className="text-[13px] text-[var(--muted)]">{!d ? '\u00a0' : on ? tt('common.online', on) : d.friends.length ? tt('common.no_one_is_online_right') : tt('common.add_a_friend_by_username')}</div></div>
        <AddFriend onOpenChange={() => {}} /></div>
      <div className="mx-4 h-px shrink-0 bg-[var(--line)]" />
      <ScrollArea className="min-h-0 flex-1" viewportClassName="px-1.5 pb-4 pt-2"><List open here={here} hold={() => {}} /></ScrollArea></DrawerContent>
  </Drawer>;
});
