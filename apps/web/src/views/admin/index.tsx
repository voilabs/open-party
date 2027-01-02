import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Navigate } from '@/lib/router';
import { T } from '@/components/ui/radix';
import * as D from '@radix-ui/react-dialog';
import { DM } from '@/components/ui/radix';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowsClockwise, Package, Translate, EnvelopeSimple, BellRinging, Megaphone, Scales, Buildings, ClockCounterClockwise, CloudArrowUp, CreditCard, Flag, GearSix, GlobeHemisphereWest, HardDrives, House, ListChecks, MonitorPlay, Pulse, Receipt, ShieldCheck, SquaresFour, UserCheck, Users, Wallet } from '@phosphor-icons/react';
import { PolarLogo } from '@/components/brand/PolarLogo';
import { CloudServerIcon, Activity01Icon, ArrowDown01Icon, ArrowLeft02Icon, ArrowRight01Icon, Building03Icon, ChartLineData01Icon, Clock01Icon, CreditCardIcon, DashboardSpeed01Icon, DashboardSquare01Icon, Flag02Icon, Home01Icon, Invoice01Icon, Key01Icon, LicenseIcon, Link04Icon, Menu01Icon, Notification03Icon, Search01Icon, ServerStack01Icon, SidebarLeft01Icon, SlidersHorizontalIcon, UserMultiple02Icon, UserShield01Icon, UserStar01Icon, Video01Icon, Wallet01Icon, Settings02Icon } from '@hugeicons/core-free-icons';
import { tt } from '@/i18n';
import { Birds } from '@/components/Birds';
import { Splash } from '@/components/Splash';
import { AccountMenu, quiet, Tip, useRail } from '@/components/Sidebar';
import { useRoomLook } from '@/room/theme';
import { Dialog, Icon, Logo } from '@/components/ui';
import { ScrollArea } from '@/components/ui/scroll-area';
import { api, applyTheme, cn } from '@/lib/utils';
import { SaveBar, SettingsProvider } from './Settings';
import { Fade } from '@/components/Motion';

type Leaf = { to: string; icon: any; label: string; perm?: string };
/** A page, or a page with sub-pages that opens and closes in the menu. */
type Item = Leaf & { kids?: Leaf[] };
type Group = { label: string | null; items: Item[]; settings?: boolean };
const leaf = (to: string, icon: any, label: string, perm?: string): Leaf => ({ to, icon, label, perm });
// Grouped by what the admin is doing: people, money and roles, the machines, how rooms behave, the site itself.
// Each page names the permission it needs (perms.ts on the server); a full admin has them all.
const ALL: Group[] = [
  { label: null, items: [leaf('/admin', SquaresFour, tt('common.overview'), 'overview')] },
  { label: tt('common.community'), items: [leaf('/admin/users', Users, tt('common.users_2'), 'users.view'), leaf('/admin/roles', ShieldCheck, tt('common.roles_and_permissions'), 'roles.view'), leaf('/admin/rooms', House, tt('common.rooms'), 'rooms'), leaf('/admin/reports', Flag, tt('common.reports'), 'reports')] },
  { label: tt('common.revenue'), items: [leaf('/admin/finance', Wallet, tt('common.income_and_costs'), 'billing.view'),
    { ...leaf('/admin/billing', CreditCard, tt('admin.index.payments'), 'billing.view'), kids: [leaf('/admin/billing', PolarLogo, tt('common.polar'), 'billing.view'), leaf('/admin/products', Package, tt('common.products'), 'billing.view'), leaf('/admin/subscribers', UserCheck, tt('common.subscribers'), 'billing.view'), leaf('/admin/billing-events', Receipt, tt('common.payment_events'), 'billing.view')] }] },
  { label: tt('common.infrastructure'), items: [
    { ...leaf('/admin/sessions', Pulse, tt('common.sessions_2'), 'sessions'), kids: [leaf('/admin/sessions', Pulse, tt('common.live_sessions'), 'sessions'), leaf('/admin/history', ClockCounterClockwise, tt('common.session_history'), 'sessions')] },
    leaf('/admin/servers', HardDrives, tt('common.servers'), 'servers'), leaf('/admin/exit', GlobeHemisphereWest, tt('admin.exit.title'), 'super'), leaf('/admin/updates', ArrowsClockwise, tt('admin.updates.title'), 'super'), leaf('/admin/log', ListChecks, tt('common.activity_log'), 'log')] },
  // The site's own settings, last, as a group like the others. Room features, limits and access are the Kullanıcı role's values: the roles page. The picture has a page of its own, with every role on it.
  { label: tt('common.settings'), items: [leaf('/admin/site', Megaphone, tt('common.general'), 'settings'), leaf('/admin/streaming', MonitorPlay, tt('common.stream'), 'settings'), leaf('/admin/languages', Translate, tt('common.languages_and_translations'), 'settings'), leaf('/admin/mail', EnvelopeSimple, tt('common.email'), 'settings'), leaf('/admin/notifications', BellRinging, tt('admin.notifications.title'), 'settings'), leaf('/admin/legal', Scales, tt('common.legal_details'), 'settings'), leaf('/admin/storage', CloudArrowUp, tt('common.file_storage'), 'settings')] }];
/** A menu icon: Phosphor outline at rest, filled while its page is open. */
const NavIcon = ({ i: I, on: a, size = 16, className }: { i: any; on?: boolean; size?: number; className?: string }) => <I size={size} weight={a ? 'fill' : 'regular'} className={cn('shrink-0', className)} />;
export type Me = { admin: boolean; perms: string[]; super?: boolean };
/** The signed-in account's panel rights, for pages that hide what it may not do. */
export const MeCtx = createContext<Me>({ admin: false, perms: [] });
export const useMe = () => useContext(MeCtx);
export const can = (me: Me, p: string) => (p === 'super' ? !!me.super : me.admin || me.perms.includes(p));
// Pages whose path is not in the menu, mapped to the permission of the page they belong to.
const EXTRA: [RegExp, string][] = [[/^\/admin\/users\/.+/, 'users.view'], [/^\/admin\/roles\/.+/, 'roles.view'], [/^\/admin\/rooms\/.+/, 'rooms'], [/^\/admin\/servers\/.+/, 'servers'], [/^\/admin\/plans$/, 'roles.manage'], [/^\/admin\/(features|limits|access)$/, 'roles.view']];
type Badges = { reports: number; billing: number; revenue: boolean };
const on = (to: string, path: string) => (to === '/admin' ? path === '/admin' : path === to || path.startsWith(`${to}/`));
const within = (it: Item, path: string) => (it.kids ? it.kids.some((k) => on(k.to, path)) : on(it.to, path));
const OPEN_KEY = 'ow:admin-open';
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const KEY = isMac ? '⌘K' : 'Ctrl K';
const Count = ({ n }: { n: number }) => n > 0 ? <span className="ml-auto rounded-full bg-[var(--sel)] px-1.5 text-[11px] font-[500] leading-[18px] tabular-nums text-[var(--fg)]">{n}</span> : null;

/** The panel around every /admin page (app/(app)/admin/layout.tsx); the page itself comes in as children. */
export default function Admin({ children }: { children: React.ReactNode }) {
  useRoomLook();
  const [me, setMe] = useState<Me | null | false>(null);
  useEffect(() => { api<Me>('/admin/me').then((r) => setMe(r.perms.length ? r : false)).catch(() => setMe(false)); }, []);
  if (me === false) return <Navigate to="/" replace />;
  if (!me) return <Splash label={tt('common.loading')} />;
  return <MeCtx.Provider value={me}><Panel me={me}>{children}</Panel></MeCtx.Provider>;
}

function Panel({ me, children }: { me: Me; children: React.ReactNode }) {
  const pathname = usePathname(); const [menu, setMenu] = useState(false); const [find, setFind] = useState(false);
  const [bd, setBd] = useState<Badges>({ reports: 0, billing: 0, revenue: false }); const alerts = bd.reports + bd.billing;
  // Open reports and payment events that failed show next to their link on every page.
  useEffect(() => { let live = true; const l = () => api<Badges>('/admin/badges').then((r) => live && setBd(r)).catch(() => {}); l(); const t = setInterval(l, 60_000); return () => { live = false; clearInterval(t); }; }, [pathname]);
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => { setMenu(false); setFind(false); scroller.current?.scrollTo(0, 0); }, [pathname]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setFind((v) => !v); } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, []);
  // The revenue page needs the Polar token's metrics:read: without it the link is not there at all.
  // Staff see only the pages their roles open; a page with every sub-page hidden goes too.
  const ok = (x: Leaf) => !x.perm || can(me, x.perm) || (x.perm === 'billing.view' && can(me, 'billing.manage')) || (x.perm === 'roles.view' && can(me, 'settings'));
  const groups = useMemo(() => ALL.map((g) => ({ ...g, items: g.items.filter(ok).map((it) => (it.kids ? { ...it, kids: it.kids.filter((k) => ok(k)) } : it)).filter((it) => !it.kids || it.kids.length) })).filter((g) => g.items.length), [bd.revenue, me]);
  const setItems = groups.find((g) => g.settings)?.items ?? [];
  const pages = groups.flatMap((g) => g.items.flatMap((it) => it.kids ? [it, ...it.kids] : [it]));
  const allowed = (pathname !== '/admin/servers/turn' || !!me.super) && (pages.some((x) => on(x.to, pathname)) || EXTRA.some(([re, p]) => re.test(pathname) && (p === 'roles.view' ? can(me, 'settings') : can(me, p) || (p === 'users.view' && can(me, 'users.roles')))));
  const badge = (to: string) => (to === '/admin/reports' ? bd.reports : to === '/admin/billing-events' ? bd.billing : 0);
  if (!allowed && pages[0]) return <Navigate to={pages[0].to} replace />;
  const side = <>
    <div className="flex h-12 shrink-0 items-center gap-1 px-3">
      <Link href="/admin" className="flex min-w-0 flex-1 items-center gap-2 rounded-[10px] px-1.5 py-1 hover:bg-[var(--hover)]"><span className="grid size-5 shrink-0 place-items-center rounded-[7px] bg-[var(--accent)]"><Birds className="w-3.5 brightness-0 invert" /></span><span className="truncate text-[13px] font-[600]">open party</span><span className="text-[11px] text-[var(--subtle)]">{tt('common.admin_2')}</span></Link>
      <Bell bd={bd} />
    </div>
    <div className="shrink-0 px-3 pb-2"><button type="button" onClick={() => setFind(true)} className="flex h-9 w-full items-center gap-2.5 rounded-[12px] bg-[var(--hover)] px-3 text-[12.5px] text-[var(--muted)] transition-colors hover:bg-[var(--soft)] hover:text-[var(--fg)]">
      <Icon icon={Search01Icon} size={14} /><span className="flex-1 truncate text-left">{tt('common.search')}</span><kbd className="font-sans text-[11px] text-[var(--subtle)]">{KEY}</kbd></button></div>
    <ScrollArea className="min-h-0 flex-1" scrollbarClassName="w-2 py-1 pr-0.5" viewportClassName="[mask-image:linear-gradient(to_bottom,#000_calc(100%-20px),transparent)]"><nav aria-label={tt('common.admin_2')} className="px-3 pb-5"><WideNav groups={groups} path={pathname} badge={badge} /></nav></ScrollArea>
    <div className="shrink-0 space-y-0.5 px-3 pb-2">
      <Link href="/" className={rowCls(false)}><Icon icon={ArrowLeft02Icon} size={16} className="text-[var(--muted)]" /><span className="flex-1 truncate">{tt('admin.index.back_to_the_app')}</span></Link></div>
    <div className="shrink-0 px-3 py-2"><AccountMenu rail={false} /></div></>;
  return <T.Provider delayDuration={200}><SettingsProvider><div className="admin flex h-dvh flex-col overflow-hidden bg-[var(--side)] text-[var(--fg)] md:flex-row">
    {/* phone: a thin bar with the menu; the menu itself opens as a sheet */}
    <header className="z-40 flex h-12 shrink-0 items-center gap-2 bg-[var(--side)] px-2 pt-[env(safe-area-inset-top)] md:hidden">
      <button type="button" onClick={() => setMenu(true)} aria-label={tt('admin.index.menu')} aria-haspopup="dialog" className="relative grid size-8 place-items-center rounded-md text-[var(--muted)] hover:bg-[var(--hover)]"><Icon icon={Menu01Icon} size={18} />{alerts > 0 && <span className="absolute right-1 top-1 size-1.5 rounded-full bg-[var(--red)]" />}</button>
      <span className="grid size-5 place-items-center rounded-[5px] bg-[var(--accent)]"><Birds className="w-3.5 brightness-0 invert" /></span><span className="flex-1 text-[13px] font-[600]">open party</span>
      <button type="button" onClick={() => setFind(true)} aria-label={tt('common.search')} className="grid size-8 place-items-center rounded-md text-[var(--muted)] hover:bg-[var(--hover)]"><Icon icon={Search01Icon} size={17} /></button><Bell bd={bd} />
    </header>
    {/* The frame and the menu are the lifted tone; the page is a rounded panel in the plain background and scrolls by itself. */}
    <aside aria-label={tt('admin.index.admin_menu')} className="hidden h-dvh w-[248px] shrink-0 flex-col md:flex">{side}</aside>
    <main className="min-h-0 min-w-0 flex-1 md:py-2 md:pr-2">
      <ScrollArea className="h-full overflow-hidden bg-[var(--bg)] md:rounded-[28px]" viewportRef={scroller} scrollbarClassName="w-2.5 py-3 pr-1">
        <div className="px-4 pb-28 pt-5 sm:px-6 lg:px-12 lg:pt-9">
          <SetItems.Provider value={setItems}>{children}</SetItems.Provider></div></ScrollArea></main>
    <SaveBar rail={false} />
    <Palette open={find} setOpen={setFind} groups={groups} />
    <D.Root open={menu} onOpenChange={setMenu}><D.Portal><D.Overlay className="fixed inset-0 z-[70] bg-black/60 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
      <D.Content aria-describedby={undefined} className="admin fixed inset-y-0 left-0 z-[71] flex w-[272px] max-w-[85vw] flex-col bg-[var(--side)] pt-[env(safe-area-inset-top)] outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-left"><D.Title className="sr-only">{tt('admin.index.admin_menu')}</D.Title>{side}</D.Content></D.Portal></D.Root>
  </div></SettingsProvider></T.Provider>;
}

/** The settings list of the menu, for the site settings page (it draws them as its own left column). */
const SetItems = createContext<Item[]>([]);

/** The site settings page inside its settings frame. */
export function SiteSettings({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}


/** Things waiting for the admin: open reports and payment events that failed, each a link. */
function Bell({ bd }: { bd: Badges }) {
  const router = useRouter(); const n = bd.reports + bd.billing;
  return <DM.Root><DM.Trigger aria-label={n ? tt('common.reports_2', n) : tt('admin.index.no_notifications')} className="relative grid size-7 shrink-0 place-items-center rounded-md text-[var(--muted)] outline-none transition-colors hover:bg-[var(--hover)] hover:text-[var(--fg)] focus-visible:ring-2 focus-visible:ring-[var(--accent)] data-[state=open]:bg-[var(--hover)]">
    <Icon icon={Notification03Icon} size={16} />{n > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-[var(--accent)] px-1 text-[9.5px] font-semibold leading-none text-white">{n > 99 ? '99+' : n}</span>}</DM.Trigger>
    <DM.Portal><DM.Content align="end" side="bottom" sideOffset={8} className="admin z-[80] w-80 rounded-2xl border border-[var(--edge)] bg-[var(--pop)] p-1 shadow-[0_16px_40px_-12px_rgba(0,0,0,.25)]">
      <DM.Label className="px-3 pb-1.5 pt-2 text-[13px] font-semibold">{tt('admin.index.waiting')}</DM.Label>
      {!n ? <p className="px-3 pb-4 pt-1 text-[13.5px] text-[var(--muted)]">{tt('admin.index.nothing_is_waiting')}</p> : <>
        {bd.reports > 0 && <DM.Item onSelect={() => router.push('/admin/reports')} className="flex cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 outline-none data-[highlighted]:bg-[var(--hover)]"><span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-amber-500/12 text-amber-400"><Icon icon={Flag02Icon} size={16} /></span><span className="text-[13.5px]"><span className="block font-medium">{tt('common.reports_waiting_for_review', bd.reports)}</span><span className="text-[var(--muted)]">{tt('common.reports')}</span></span></DM.Item>}
        {bd.billing > 0 && <DM.Item onSelect={() => router.push('/admin/billing-events?failed=1')} className="flex cursor-pointer items-start gap-3 rounded-md px-3 py-2.5 outline-none data-[highlighted]:bg-[var(--hover)]"><span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-red-500/12 text-red-400"><Icon icon={Invoice01Icon} size={16} /></span><span className="text-[13.5px]"><span className="block font-medium">{tt('common.payment_events_could_not_be', bd.billing)}</span><span className="text-[var(--muted)]">{tt('common.payment_events')}</span></span></DM.Item>}</>}
    </DM.Content></DM.Portal></DM.Root>;
}

const rowCls = (active: boolean) => cn('relative flex h-9 w-full items-center gap-2.5 rounded-[12px] px-3 text-[13px] font-[500] transition-colors duration-150',
  active ? 'bg-[var(--soft)] text-[var(--fg)]' : 'text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--fg)]');

/** Category names are fixed headings; a page with sub-pages opens and closes, and the one holding the current page is open. */
function WideNav({ groups, path, badge }: { groups: Group[]; path: string; badge: (to: string) => number }) {
  const [open, setOpen] = useState<Record<string, boolean>>(() => { try { return JSON.parse(localStorage.getItem(OPEN_KEY) || '{}'); } catch { return {}; } });
  const flip = (k: string, v: boolean) => setOpen((o) => { const n = { ...o, [k]: v }; try { localStorage.setItem(OPEN_KEY, JSON.stringify(n)); } catch { /* storage blocked */ } return n; });
  // A group opens on its own when one of its pages is opened, and then stays open: closing it again on the way out
  // made the whole menu jump on every page change. Only the person closes it.
  useEffect(() => { for (const g of groups) for (const it of g.items) if (it.kids && open[it.to] === undefined && within(it, path)) flip(it.to, true); }, [path]);
  const link = (x: Leaf, sub?: boolean) => { const a = on(x.to, path) && !(sub && x.to === '/admin/billing' && path !== '/admin/billing');
    return <Link key={x.to} href={x.to} aria-current={a ? 'page' : undefined} className={cn(rowCls(a), sub && 'pl-6')}><NavIcon i={x.icon} on={a} size={sub ? 15 : 16} className={a ? 'text-[var(--fg)]' : 'text-[var(--muted)]'} /><span className="min-w-0 flex-1 truncate">{x.label}</span><Count n={badge(x.to)} /></Link>; };
  return <div className="flex flex-col">{groups.filter((g) => !g.settings).map((g, gi) => <div key={gi} className={cn(gi > 0 && 'mt-5')}>
    {g.label && <p className="mb-1 px-2 text-[12px] font-[500] text-[var(--subtle)]">{g.label}</p>}
    <div className="flex flex-col gap-0.5">{g.items.map((it) => { if (!it.kids) return link(it);
      const here = within(it, path), shown = open[it.to] ?? here, total = it.kids.reduce((a, k) => a + badge(k.to), 0);
      return <div key={it.to}>
        <button type="button" aria-expanded={shown} aria-controls={`sub-${it.to}`} onClick={() => flip(it.to, !shown)} className={rowCls(here && !shown)}>
          <NavIcon i={it.icon} on={here} className={here ? 'text-[var(--fg)]' : 'text-[var(--muted)]'} /><span className="min-w-0 flex-1 truncate text-left">{it.label}</span>{!shown && <Count n={total} />}
          <Icon icon={ArrowDown01Icon} size={15} className={cn('shrink-0 text-[var(--muted)] transition-transform duration-200', !shown && '-rotate-90')} /></button>
        <AnimatePresence initial={false}>{shown && <motion.div id={`sub-${it.to}`} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.18, ease: 'easeOut' }} className="overflow-hidden">
          <div className="mt-0.5 flex flex-col gap-0.5 pb-1">{it.kids.map((k) => link(k, true))}</div></motion.div>}</AnimatePresence>
      </div>; })}</div>
  </div>)}</div>;
}

/** Narrow sidebar: one icon per page; a page with sub-pages lists them beside it. */
function RailNav({ groups, path, badge }: { groups: Group[]; path: string; badge: (to: string) => number }) {
  const router = useRouter(); const icon = (active: boolean) => cn('relative grid size-10 place-items-center rounded-full transition-colors', active ? 'bg-[var(--hover)] text-[var(--fg)]' : 'text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--fg)]');
  return <>{groups.map((g, gi) => <div key={gi} className={cn('flex flex-col items-center gap-1', gi > 0 && 'mt-2 border-t border-[var(--line)] pt-2')}>{g.items.map((it) => { const total = (it.kids ?? [it]).reduce((a, k) => a + badge(k.to), 0), dot = total > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-red-500" />;
    if (!it.kids) return <Tip key={it.to} label={it.label} on><Link href={it.to} aria-label={it.label} className={icon(on(it.to, path))}><NavIcon i={it.icon} on={on(it.to, path)} size={19} />{dot}</Link></Tip>;
    return <DM.Root key={it.to}><Tip label={it.label} on><DM.Trigger aria-label={it.label} className={cn(icon(within(it, path)), 'outline-none focus-visible:ring-2 focus-visible:ring-brand')}><NavIcon i={it.icon} on={within(it, path)} size={19} />{dot}</DM.Trigger></Tip>
      <DM.Portal><DM.Content side="right" align="start" sideOffset={10} className="z-[80] min-w-52 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-1.5 shadow-[0_16px_40px_-12px_rgba(0,0,0,.35)] animate-in fade-in-0 zoom-in-95">
        <DM.Label className="px-2.5 pb-1 pt-1.5 text-[12px] font-medium text-[var(--muted)]">{it.label}</DM.Label>
        {it.kids.map((k) => <DM.Item key={k.to} onSelect={() => router.push(k.to)} className={cn('flex h-9 cursor-pointer select-none items-center gap-2.5 rounded-lg px-2.5 text-[14px] outline-none data-[highlighted]:bg-[var(--fg)]/[.07]', on(k.to, path) && 'font-medium')}><NavIcon i={k.icon} on={on(k.to, path)} size={17} /><span className="flex-1">{k.label}</span><Count n={badge(k.to)} /></DM.Item>)}
      </DM.Content></DM.Portal></DM.Root>; })}</div>)}</>;
}

/** Ctrl K / ⌘K: a command palette in the usual shape, a search line on top, results by category, keys at the bottom. */
function Palette({ open, setOpen, groups }: { open: boolean; setOpen: (v: boolean) => void; groups: Group[] }) {
  const [q, setQ] = useState(''); const [at, setAt] = useState(0); const router = useRouter(); const list = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) { setQ(''); setAt(0); } }, [open]);
  const fold = (x: string) => x.toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/\p{M}/gu, '');
  const sections = useMemo(() => { const f = fold(q.trim());
    const all: [string, Leaf[]][] = groups.map((g) => [g.label ?? tt('common.general'), g.items.flatMap((it) => it.kids ? it.kids.map((k) => ({ ...k, label: k.to === it.to ? `${it.label}: ${k.label}` : k.label })) : [it])]);
    all[0][1] = [...all[0][1], leaf('/', ArrowLeft02Icon, tt('admin.index.back_to_the_app'))];
    return all.map(([g, items]) => [g, items.filter((x) => !f || fold(`${x.label} ${g}`).includes(f))] as [string, Leaf[]]).filter(([, items]) => items.length); }, [q, groups]);
  const flat = sections.flatMap(([, items]) => items);
  useEffect(() => { list.current?.querySelector(`[data-i="${at}"]`)?.scrollIntoView({ block: 'nearest' }); }, [at]);
  const pick = (i: number) => { const h = flat[i]; if (h) { setOpen(false); router.push(h.to); } };
  const key = (e: React.KeyboardEvent) => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt((a) => (a + 1) % Math.max(1, flat.length)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a) => (a - 1 + flat.length) % Math.max(1, flat.length)); } else if (e.key === 'Enter') { e.preventDefault(); pick(at); } };
  let n = -1;
  return <D.Root open={open} onOpenChange={setOpen}><D.Portal>
    <D.Overlay className="fixed inset-0 z-[70] bg-black/60 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
    <D.Content aria-describedby={undefined} onKeyDown={key} className="admin fixed left-1/2 top-[10vh] z-[71] flex max-h-[min(560px,76vh)] w-[min(94vw,620px)] -translate-x-1/2 flex-col overflow-hidden rounded-[20px] border border-[var(--edge)] bg-[var(--pop)] shadow-[0_24px_60px_-16px_rgba(0,0,0,.3)] outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[.98]">
      <D.Title className="sr-only">{tt('admin.index.go_to_page')}</D.Title>
      <div className="flex h-12 shrink-0 items-center gap-3 border-b border-[var(--line)] px-4"><Icon icon={Search01Icon} size={18} className="text-[var(--muted)]" />
        <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} placeholder={tt('admin.index.search_pages_2')} aria-label={tt('admin.index.search_pages')} role="combobox" aria-expanded aria-controls="palette-list" aria-activedescendant={flat.length ? `pal-${at}` : undefined}
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[var(--muted)]" />
        <kbd className="rounded border border-[var(--line)] px-1.5 font-sans text-[11px] leading-[18px] text-[var(--muted)]">Esc</kbd></div>
      <div ref={list} id="palette-list" role="listbox" aria-label={tt('admin.index.pages')} className="min-h-0 flex-1 overflow-y-auto p-2">
        {sections.length ? sections.map(([g, items]) => <div key={g} role="group" aria-label={g} className="pb-1">
          <p className="px-2.5 pb-1 pt-2 text-[12px] font-medium text-[var(--muted)]">{g}</p>
          {items.map((x) => { const i = ++n; return <div key={x.to + x.label} id={`pal-${i}`} data-i={i} role="option" aria-selected={i === at} onMouseMove={() => i !== at && setAt(i)} onClick={() => pick(i)}
            className={cn('flex h-10 cursor-pointer items-center gap-3 rounded-xl px-3 text-[13px]', i === at ? 'bg-[var(--sel)] text-[var(--fg)]' : 'text-[var(--fg)]')}>
            <NavIcon i={x.icon} size={18} className="text-[var(--muted)]" /><span className="flex-1 truncate">{x.label}</span>{i === at && <span className="text-[12px] text-[var(--muted)]">{tt('common.open')} ↵</span>}</div>; })}</div>)
          : <p className="px-3 py-10 text-center text-[14.5px] text-[var(--muted)]">{tt('admin.index.no_page_matches', q.trim())}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-4 border-t border-[var(--line)] px-4 py-2 text-[12px] text-[var(--muted)] max-sm:hidden">
        <span className="flex items-center gap-1.5"><kbd className="rounded border border-[var(--line)] px-1 font-sans">↑</kbd><kbd className="rounded border border-[var(--line)] px-1 font-sans">↓</kbd>{tt('admin.index.move')}</span>
        <span className="flex items-center gap-1.5"><kbd className="rounded border border-[var(--line)] px-1 font-sans">↵</kbd>{tt('admin.index.open')}</span>
        <span className="flex items-center gap-1.5"><kbd className="rounded border border-[var(--line)] px-1 font-sans">Esc</kbd>{tt('admin.index.close')}</span>
        <span className="ml-auto flex items-center gap-1.5"><kbd className="rounded border border-[var(--line)] px-1 font-sans">{KEY}</kbd>{tt('admin.index.opens_from_anywhere')}</span></div>
    </D.Content></D.Portal></D.Root>;
}
