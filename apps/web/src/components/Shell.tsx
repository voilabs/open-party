import { usePathname } from 'next/navigation';
import { House, Compass, GearSix, ShieldCheck } from '@phosphor-icons/react';
import { tt } from '@/i18n';
import Link from 'next/link';
import { Compass01Icon, Home01Icon, Settings02Icon, Shield01Icon } from '@hugeicons/core-free-icons';
import { useSession } from '@/lib/auth';
import { Avatar, Icon, Logo } from '@/components/ui';
import { useConfig } from '@/lib/config';
import { cn } from '@/lib/utils';
import Sidebar from '@/components/Sidebar';
import { Notice } from '@/components/Notice';
import { useLive } from '@/room/live';
import { useRoomLook } from '@/room/theme';
import { FriendsButton } from '@/components/FriendsPanel';

/** Every app page: sidebar on a desktop, a logo bar and a tab bar on a phone. */
export default function Shell({ children }: { children: React.ReactNode }) {
  useRoomLook();  // every app page looks like the room
  const { data } = useSession(); const pathname = usePathname(); const live = useLive(); const u = data?.user as any; const staff = !!useConfig()?.staff;
  return (
    <div className="flex min-h-full bg-[var(--bg)]">
      <Sidebar className="sticky top-0 h-dvh max-md:hidden" />
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between bg-[color-mix(in_srgb,var(--bg)_85%,transparent)] px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md md:hidden">
          <Link href="/" aria-label={tt('common.open_party_rooms')}><Logo className="h-6" /></Link>
          <span className="flex items-center"><FriendsButton className="grid size-11 place-items-center rounded-full text-[var(--muted)]" /><Link href="/settings" aria-label={tt('common.my_account')} className="grid size-11 place-items-center"><Avatar src={u?.image} name={u?.name || '?'} size={34} /></Link></span>
        </header>
        {/* room for the mini player, so it never covers the last row */}
        <main className={cn('mx-auto max-w-[1200px] px-4 pt-6 sm:px-8 md:pt-12', live ? 'pb-[320px]' : 'pb-28 md:pb-12')}><Notice />{children}</main>
      </div>
      {/* phones: bottom tab bar, so every destination (admin included) stays one tap away */}
      <nav aria-label={tt('common.main_navigation')} className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 flex justify-around rounded-[22px] border border-[var(--line)] bg-[color-mix(in_srgb,var(--panel)_92%,transparent)] p-1.5 shadow-[0_12px_32px_-12px_rgba(0,0,0,.35)] backdrop-blur-md md:hidden">
        {[['/', House, tt('common.rooms'), true], ['/discover', Compass, tt('common.discover'), false], ['/settings', GearSix, tt('common.account'), false], ...(u?.role === 'admin' || staff ? [['/admin', ShieldCheck, tt('common.admin_2'), false]] : [])].map(([to, ic, label, end]) => { const isActive = end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`); const I = ic as any;
          return <Link key={to as string} href={to as string} aria-current={isActive ? 'page' : undefined} className={cn('flex h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] transition-colors', isActive ? 'bg-[var(--fg)]/[.08] text-[var(--fg)]' : 'text-[var(--muted)]')}>
            <I size={21} weight={isActive ? 'fill' : 'regular'} />{label as string}</Link>; })}
      </nav>
    </div>
  );
}
