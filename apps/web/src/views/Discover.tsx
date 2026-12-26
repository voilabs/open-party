import { cached, remember } from '@/lib/cache';
import { tt, locale } from '@/i18n';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { LockIcon, Search01Icon, Compass01Icon, RefreshIcon, Flag02Icon } from '@hugeicons/core-free-icons';
import { reportRoom } from '@/components/Report';
import { Avatar, Button, Input, Switch, Icon } from '@/components/ui';
import { ask } from '../components/ask';
import { api, seats as seatText } from '@/lib/utils';

type D = { id: string; name: string; hasPassword: boolean; live: boolean; maxMembers: number; members: number; owner: string; ownerImage: string | null; isMember: boolean; availableSeats: number };
type Page = { enabled: boolean; items: D[]; next: string | null };

export default function Discover() {
  const router = useRouter(); const sp = useSearchParams(); const pathname = usePathname(); const setSp = (n: URLSearchParams | Record<string, string>) => { const q = new URLSearchParams(n).toString(); router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false }); };
  const q = sp.get('q') ?? ''; const live = sp.get('live') === '1'; const seats = sp.get('seats') === '1';
  const [text, setText] = useState(q);
  const [items, setItems] = useState<D[] | null>(null); const [next, setNext] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(true); const [err, setErr] = useState(''); const [more, setMore] = useState(false);
  const [joining, setJoining] = useState(''); const joiningRef = useRef(''); const [posting, setPosting] = useState(false);
  const gen = useRef(0); const firstLen = useRef(0); const pagedRef = useRef(false); const alive = useRef(true); useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // Always start from the live URL, so a late debounced search cannot undo a filter toggled meanwhile.
  const setParam = (k: string, v: string) => { const n = new URLSearchParams(window.location.search); v ? n.set(k, v) : n.delete(k); setSp(n); };
  useEffect(() => { const t = setTimeout(() => { if (text.trim() !== (new URLSearchParams(window.location.search).get('q') ?? '')) setParam('q', text.trim()); }, 300); return () => clearTimeout(t); }, [text]);
  const fetchPage = (cursor?: string) => {
    const my = ++gen.current; const p = new URLSearchParams({ q, ...(live && { live: 'true' }), ...(seats && { seats: 'true' }), ...(cursor && { cursor }) });
    return api<Page>(`/rooms/discover?${p}`).then((d) => { if (my !== gen.current) return; setEnabled(d.enabled); if (!cursor) { firstLen.current = d.items.length; pagedRef.current = false; } else pagedRef.current = true; setItems((prev) => (cursor && prev ? [...prev, ...d.items.filter((x) => !prev.some((p) => p.id === x.id))] : d.items)); if (!cursor) remember(`discover?${p}`, d); setNext(d.next); setErr(''); })
      .catch((e) => { if (my === gen.current) setErr(e.message); });
  };
  // A search seen before shows its last answer at once while the fresh one loads.
  const load = () => { const p = new URLSearchParams({ q, ...(live && { live: 'true' }), ...(seats && { seats: 'true' }) }); const c = cached<Page>(`discover?${p}`);
    setItems(c ? c.items : null); if (c) { setEnabled(c.enabled); setNext(c.next); firstLen.current = c.items.length; } setErr(''); setRErr(false); setAt(null); setFresh([]); fetchPage(); };
  const loadRef = useRef(load); loadRef.current = load;  // a slow join's error refreshes with the filters current *then*
  useEffect(load, [q, live, seats]);
  // Live refresh: first page re-fetched in the background and merged by id (no skeleton flash, loaded pages kept).
  const [refreshing, setRefreshing] = useState(false); const [at, setAt] = useState<Date | null>(null); const [rErr, setRErr] = useState(false);
  const busyRef = useRef({ more: false, refreshing: false }); busyRef.current.more = more;
  const itemsRef = useRef(items); itemsRef.current = items;
  const [fresh, setFresh] = useState<D[]>([]);  // rooms a background refresh found: shown on request, so cards don't jump while reading
  const refresh = async (manual = true) => {
    if (busyRef.current.refreshing || busyRef.current.more || joiningRef.current) return; busyRef.current.refreshing = true; setRefreshing(true);
    const my = gen.current; const p = new URLSearchParams({ q, ...(live && { live: 'true' }), ...(seats && { seats: 'true' }) });
    try { const d = await api<Page>(`/rooms/discover?${p}`); if (my !== gen.current) return;  // filters changed meanwhile: that load wins
      setEnabled(d.enabled); setRErr(false); setErr(''); setAt(new Date());
      // The first page is authoritative (server order: live first; gone/private/full rooms drop out). Pages loaded beyond it stay.
      const prev = itemsRef.current ?? [];
      if (itemsRef.current === null) { firstLen.current = d.items.length; pagedRef.current = false; setFresh([]); setItems(d.items); setNext(d.next); }  // recovering from a failed first load
      else if (pagedRef.current) {
        // Several pages loaded: offsets may have shifted, so never splice. Update the cards we have in place;
        // a manual refresh starts over from page one so nothing can be skipped.
        if (manual) { firstLen.current = d.items.length; pagedRef.current = false; setFresh([]); setItems(d.items); setNext(d.next); return; }  // start over from this page one
        const byId = new Map(d.items.map((x) => [x.id, x])); setItems(prev.map((x) => byId.get(x.id) ?? x));
        setFresh(d.items.filter((x) => !prev.some((y) => y.id === x.id)));
      } else {
        // Only page one is loaded: it is authoritative (server order; removed rooms drop out).
        const known = new Set(prev.map((x) => x.id)); const page = manual ? d.items : d.items.filter((x) => known.has(x.id));
        setFresh(manual ? [] : d.items.filter((x) => !known.has(x.id))); firstLen.current = page.length; setItems(page); setNext(d.next);
      }
    }
    catch { if (my === gen.current) setRErr(true); } finally { busyRef.current.refreshing = false; setRefreshing(false); }
  };
  const refreshRef = useRef(refresh); refreshRef.current = refresh;
  useEffect(() => { let hidden = 0;
    const t = setInterval(() => { if (document.visibilityState === 'visible') refreshRef.current(false); }, 30_000);
    const v = () => { if (document.visibilityState === 'hidden') hidden = Date.now(); else if (hidden && Date.now() - hidden > 30_000) refreshRef.current(false); };
    document.addEventListener('visibilitychange', v); return () => { clearInterval(t); document.removeEventListener('visibilitychange', v); }; }, []);
  async function join(r: D) {
    // One join at a time, held from the password prompt to navigation: rapid clicks across cards give one prompt, one POST.
    // After a successful navigation the guard stays held: this page is going away.
    if (joiningRef.current) return; joiningRef.current = r.id; setJoining(r.id); let left = false;
    try {
      if (r.isMember) { left = true; return router.push(`/r/${r.id}`); }
      let password: string | undefined;
      if (r.hasPassword) { const p = await ask({ title: r.name, description: tt('common.this_room_has_a_password'), confirm: tt('common.join'), input: { label: tt('common.room_password'), type: 'password' } }); if (p === null) return; password = p; }
      setPosting(true);
      await api(`/rooms/${r.id}/join`, { method: 'POST', json: { password } }); if (!alive.current) return; left = true; router.push(`/r/${r.id}`);
    } catch (e) { toast.error((e as Error).message); loadRef.current(); } finally { if (!left) { joiningRef.current = ''; setJoining(''); setPosting(false); } }
  }
  const filtered = !!(q || live || seats);
  return (
    <>
      <h1 className="text-[32px] font-semibold tracking-tight">{tt('discover.discover_public_rooms')}</h1>
      <p className="mt-1 text-sm text-[var(--muted)]">{tt('discover.live_rooms_come_first_rooms')}</p>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1"><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted)]"><Icon icon={Search01Icon} size={16} /></span>
          <Input className="pl-9" placeholder={tt('discover.search_by_room_or_owner')} value={text} onChange={(e) => setText(e.target.value)} maxLength={80} aria-label={tt('discover.search_rooms')} /></label>
        <label className="flex items-center gap-2 text-sm"><Switch checked={live} onCheckedChange={(v: boolean) => setParam('live', v ? '1' : '')} />{tt('discover.live_only')}</label>
        <label className="flex items-center gap-2 text-sm"><Switch checked={seats} onCheckedChange={(v: boolean) => setParam('seats', v ? '1' : '')} />{tt('discover.has_space')}</label>
        <div className="flex items-center gap-2 sm:ml-1">
          <Button size="iconSm" variant="ghost" aria-label={tt('discover.refresh_rooms')} title={tt('discover.refresh_rooms')} disabled={refreshing || items === null} onClick={() => refresh(true)}><Icon icon={RefreshIcon} size={16} className={refreshing ? 'animate-spin' : ''} /></Button>
          {at && <span className="whitespace-nowrap text-xs text-[var(--muted)]">{tt('discover.last_updated', at.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }))}</span>}</div>
      </div>
      <div aria-live="polite" className="sr-only">{fresh.length ? tt('discover.new_rooms', fresh.length) : ''}</div>
      {fresh.length > 0 && items && <div className="sticky top-16 z-10 mt-3 flex justify-center"><button disabled={refreshing || more} className="rounded-full disabled:opacity-60 bg-brand px-4 py-1.5 text-sm font-medium text-white shadow-lg"
        onClick={() => { refresh(true); window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }}>{tt('discover.new_rooms_2', fresh.length)}</button></div>}
      {rErr && items && <div role="status" className="mt-3 flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm">{tt('discover.couldnt_refresh_rooms')}<button className="font-medium underline" onClick={() => refresh(true)}>{tt('common.try_again')}</button><span className="flex-1" /><button aria-label={tt('common.close')} className="text-[var(--muted)]" onClick={() => setRErr(false)}>✕</button></div>}
      {!enabled ? <Empty title={tt('discover.public_rooms_are_turned_off')} text={tt('discover.this_servers_admin_has_turned')} />
        : err && !items ? <Empty title={tt('common.couldnt_load_rooms')} text={err} action={<Button variant="outline" onClick={load}>{tt('common.try_again')}</Button>} />
        : items === null ? <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <div key={i} className="h-[132px] animate-pulse rounded-2xl bg-[var(--soft)]" />)}</div>
        : items.length === 0 && fresh.length === 0 ? (filtered ? <Empty title={tt('discover.no_results')} text={tt('discover.change_your_search_or_filters')} action={<Button variant="outline" onClick={() => { setText(''); setSp({}); }}>{tt('discover.clear_filters')}</Button>} />
          : <Empty title={tt('discover.no_public_rooms_yet')} text={tt('discover.set_a_rooms_visibility_to')} />)
        : <>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((r) => { const full = r.availableSeats <= 0 && !r.isMember; return (
              <div key={r.id} className="card flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <Avatar src={r.ownerImage} name={r.owner} size={36} />
                  <div className="min-w-0 flex-1"><p className="flex items-center gap-1.5 truncate font-semibold">{r.name}{r.hasPassword && <span title={tt('common.password_protected')} className="text-[var(--muted)]"><Icon icon={LockIcon} size={13} /></span>}</p>
                    <p className="truncate text-sm text-[var(--muted)]">{r.owner}</p></div>
                  <span className={r.live ? 'rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand' : 'rounded-full bg-[var(--soft)] px-2 py-0.5 text-xs text-[var(--muted)]'}>{r.live ? tt('discover.live') : tt('discover.idle')}</span>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <span className="mr-auto text-sm text-[var(--muted)]">{tt('common.members', seatText(r.members, r.maxMembers))}</span>
                  <Button size="iconSm" variant="ghost" className="mr-1" title={tt('common.report_room')} aria-label={tt('discover.report', r.name)} onClick={() => reportRoom(r.id, r.name)}><Icon icon={Flag02Icon} size={16} /></Button>
                  <Button size="sm" variant={r.isMember || r.live ? 'primary' : 'outline'} disabled={full || !!joining} aria-busy={joining === r.id} onClick={() => join(r)}>{r.isMember ? tt('common.go_to_room') : full ? tt('common.full') : joining === r.id && posting ? tt('common.joining') : tt('common.join')}</Button>
                </div>
              </div>); })}
          </div>
          {next && <div className="mt-6 flex justify-center"><Button variant="outline" disabled={more || refreshing} onClick={async () => { setMore(true); await fetchPage(next); setMore(false); }}>{more ? tt('common.loading') : tt('discover.show_more')}</Button></div>}
          {err && <p className="mt-3 text-center text-sm text-red-500">{err}</p>}
        </>}
    </>
  );
}

function Empty({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return <div className="mt-10 flex flex-col items-center rounded-2xl border border-dashed border-[var(--line)] px-6 py-14 text-center">
    <span className="text-[var(--muted)]"><Icon icon={Compass01Icon} size={28} /></span>
    <p className="mt-3 font-medium">{title}</p><p className="mt-1 max-w-sm text-sm text-[var(--muted)]">{text}</p>{action && <div className="mt-4">{action}</div>}</div>;
}
