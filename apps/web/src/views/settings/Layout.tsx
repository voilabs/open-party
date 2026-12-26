"use client";
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';
import { CreditCardIcon, Database01Icon, LockPasswordIcon, Settings03Icon, UserCircleIcon } from '@hugeicons/core-free-icons';
import { tt } from '@/i18n';
import { Icon } from '@/components/ui';
import { cn } from '@/lib/utils';

export const SECTIONS = [
  ['/settings/profile', UserCircleIcon, tt('common.profile')], ['/settings/security', LockPasswordIcon, tt('common.security_and_devices')],
  ['/settings/subscription', CreditCardIcon, tt('settings.layout.billing')],
  ['/settings/preferences', Settings03Icon, tt('common.preferences')], ['/settings/data', Database01Icon, tt('common.data_and_account')],
] as const;

/** Account settings: the sections on the left (a scrolling strip on phones), the open one on the right. */
export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  return <>
    <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{tt('common.account')}</h1>
    <div className="mt-8 grid gap-6 md:grid-cols-[232px_minmax(0,1fr)] md:gap-10">
      <nav aria-label={tt('settings.layout.account_sections')} className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:sticky md:top-12 md:mx-0 md:flex-col md:self-start md:overflow-visible md:px-0">
        {SECTIONS.map(([to, ic, label]) => { const on = path === to || path.startsWith(`${to}/`);
          return <Link key={to} href={to} aria-current={on ? 'page' : undefined} className={cn('relative flex h-10 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-[12px] px-3 text-[14px] transition-colors', on ? 'text-[var(--fg)]' : 'text-[var(--muted)] hover:text-[var(--fg)] hover:bg-[var(--fg)]/[.04]')}>
            {on && <motion.span layoutId="settings-nav" transition={{ type: 'spring', bounce: 0.18, duration: 0.42 }} className="absolute inset-0 rounded-[12px] bg-[var(--fg)]/[.08]" />}
            <Icon icon={ic} size={18} className="relative" /><span className="relative">{label}</span></Link>; })}
      </nav>
      <div className="min-w-0">{children}</div>
    </div>
  </>;
}
