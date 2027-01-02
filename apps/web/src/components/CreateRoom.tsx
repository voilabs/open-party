import { tt } from '@/i18n';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Add01Icon, ArrowDown01Icon, Link01Icon } from '@hugeicons/core-free-icons';
import { Button, Dialog, Field, Input, Select, Switch, Icon } from '@/components/ui';
import { useConfig } from '@/lib/config';
import { bestFps, fpsOptions, onSale, qualityOptions, UPGRADE, useBilling } from '@/lib/billing';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from '@/lib/auth';
import { api, limitless } from '@/lib/utils';
import { RegionPick } from '@/lib/regions';
import { Fade, Swap } from '@/components/Motion';

export function CreateRoom({ onDone, trigger }: { onDone: (id: string) => void; trigger?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const cfg = useConfig(); const locked = cfg?.locked ?? [], ft = cfg?.features ?? {}; const meU = useSession().data?.user as any; const admin = meU?.role === 'admin'; const closed = cfg?.roomCreationEnabled === false && !admin;
  // Your own roles set this room's limits: above them a choice a role on sale gives carries a badge, and the server caps it anyway.
  const { billing } = useBilling(); const mine = billing ? billing.mine ?? billing.plans[billing.plan] : undefined, top = onSale(billing); const up = !!billing && !!mine && !!top && (top.maxQuality > mine.maxQuality || top.maxFps > mine.maxFps);
  // A new room starts at the best picture the owner's plan gives (Premium: 1080p / 60 FPS); a lower saved preference still wins.
  useEffect(() => { if (!mine) return; setF((f) => ({ ...f, quality: touched.current.quality ? f.quality : Math.min([1080, 720, 480].find((q) => q <= mine.maxQuality) ?? 480, pref.current ?? 1080), fps: touched.current.fps ? f.fps : bestFps(mine.maxFps) })); }, [mine?.maxQuality, mine?.maxFps]);
  useEffect(() => {
    // Defaults come from the user's saved preferences, capped by what the operator allows.
    Promise.all([api<any>('/config'), api<any>('/me/preferences').catch(() => null)]).then(([c, p]) => {
      if (p && p.defaultQuality && p.defaultQuality < 720) pref.current = p.defaultQuality;
      if (p) setF((f) => ({ ...f, quality: touched.current.quality ? f.quality : ([1080, 720, 480].find((q) => q <= Math.min(pref.current ?? f.quality, f.quality, c.maxQuality ?? 1080)) ?? 480), viewport: touched.current.viewport ? f.viewport : p.defaultViewport ?? f.viewport }));
    }).catch(() => {});
  }, []);
  const [f, setF] = useState({ name: '', region: '', visibility: 'private', password: '', maxMembers: '' as number | '', quality: 720, fps: 30, codec: 'h264', viewport: 'desktop', defaultCanControl: false });
  const cap = mine?.maxMembers ?? cfg?.roomMaxMembers ?? 50;
  const touched = useRef<Record<string, boolean>>({}); const pref = useRef<number | null>(null); const s = (k: string, v: any) => { touched.current[k] = true; setF({ ...f, [k]: v }); };
  // The dialog has two faces, like the start of a call: make a room, or paste a link to someone else's.
  const [mode, setMode] = useState<'create' | 'join'>('create'); const [link, setLink] = useState(''); const router = useRouter();
  useEffect(() => { if (!open) setMode('create'); }, [open]);
  const join = (e: React.FormEvent) => { e.preventDefault(); const m = link.match(/invite\/([A-Za-z0-9_-]+)/) || link.trim().match(/^([A-Za-z0-9_-]{16,40})$/); const r = link.match(/\/r\/([0-9a-f-]{36})/);
    if (m) { setOpen(false); router.push(`/invite/${m[1]}`); } else if (r) { setOpen(false); router.push(`/r/${r[1]}`); } else toast.error(tt('common.that_doesnt_look_like_an')); };
  const foot = 'inline-flex items-center gap-1.5 text-[14px] font-medium text-brand hover:underline underline-offset-4';
  const pub = ft.public !== false;
  return (
    <Dialog open={open} onOpenChange={setOpen} title={mode === 'join' ? tt('common.join_room') : tt('common.new_room')} trigger={trigger ?? <Button><Icon icon={Add01Icon} />{tt('common.new_room')}</Button>}>
      <Fade k={closed && mode !== 'join' ? 'closed' : mode}>{mode === 'join' ? <form className="space-y-5" onSubmit={join}>
        <Field label={tt('common.invite_link')}><Input autoFocus value={link} onChange={(e) => setLink(e.target.value)} placeholder={`${location.host}/invite/…`} className="h-11" /></Field>
        <div className="flex items-center justify-between gap-3">{closed ? <span /> : <button type="button" className={foot} onClick={() => setMode('create')}><Icon icon={Add01Icon} size={16} />{tt('common.create_new_room')}</button>}
          <Button className="h-10 px-5" disabled={!link.trim()}>{tt('common.join')}</Button></div>
      </form>
      : closed ? <div className="space-y-5"><p className="text-[15px] text-[var(--muted)]">{tt('common.opening_new_rooms_is_off')}</p>
        <button type="button" className={foot} onClick={() => setMode('join')}><Icon icon={Link01Icon} size={16} />{tt('common.join_with_link')}</button></div>
      : <form className="space-y-5" onSubmit={async (e) => { e.preventDefault(); try { const r = await api('/rooms', { method: 'POST', json: { ...f, maxMembers: f.maxMembers || undefined, region: f.region || undefined, password: f.password || undefined, name: f.name || undefined } }); setOpen(false); onDone(r.id); } catch (err) { toast.error((err as Error).message); } }}>
        <div><div className="mb-1.5 flex items-center justify-between gap-2"><label htmlFor="room-name" className="text-sm font-medium">{tt('common.room_name')}</label>
            {open && <RegionPick value={f.region} onChange={(v) => setF((x) => ({ ...x, region: v }))} onUpgrade={() => setOpen(false)} />}</div>
          <Input id="room-name" autoFocus value={f.name} maxLength={60} placeholder={meU?.name ? tt('common.s_room', meU.name) : tt('common.movie_night')} onChange={(e) => s('name', e.target.value)} className="h-11 text-[15px]" /></div>
        {pub && <label className="flex cursor-pointer items-start gap-3.5 rounded-2xl bg-[var(--soft)] p-4">
          <span className="min-w-0 flex-1"><span className="block text-[15px] font-medium">{tt('common.make_it_public')}</span>
            <span className="mt-0.5 block text-[13px] leading-snug text-[var(--muted)]"><Swap k={f.visibility}>{f.visibility === 'public' ? tt('common.shows_up_in_discover_anyone') : tt('common.only_people_you_invite_can')}</Swap></span></span>
          <Switch checked={f.visibility === 'public'} onCheckedChange={(v) => s('visibility', v ? 'public' : 'private')} /></label>}
        <details className="group">
          <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 text-sm text-[var(--muted)] hover:text-[var(--fg)] [&::-webkit-details-marker]:hidden"><Icon icon={ArrowDown01Icon} size={15} className="-rotate-90 transition-transform group-open:rotate-0" />{tt('common.advanced_settings')}</summary>
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label={tt('common.max_people')}><Input type="number" min={1} max={limitless(cap) ? undefined : cap} value={f.maxMembers} placeholder={limitless(cap) ? tt('common.unlimited') : tt('common.up_to', cap)} onChange={(e) => s('maxMembers', e.target.value === '' ? '' : +e.target.value)} /></Field>
              {ft.passwords !== false && <Field label={tt('common.password_optional')}><Input type="password" minLength={4} value={f.password} onChange={(e) => s('password', e.target.value)} /></Field>}
              {!locked.includes('quality') && <Field label={tt('common.quality')}><Select className="w-full" value={f.quality} onChange={(v) => s('quality', +v)} options={qualityOptions(mine?.maxQuality, top?.maxQuality)} /></Field>}
              {!locked.includes('fps') && <Field label={tt('common.smoothness')}><Select className="w-full" value={f.fps} onChange={(v) => s('fps', +v)} options={fpsOptions(mine?.maxFps, top?.maxFps, true)} /></Field>}
              {!locked.includes('codec') && <Field label={tt('common.video_format')}><Select className="w-full" value={f.codec} onChange={(v) => s('codec', v)} options={[['h264', 'H.264'], ['vp8', 'VP8']]} /></Field>}
              {!locked.includes('viewport') && <Field label={tt('common.screen')}><Select className="w-full" value={f.viewport} onChange={(v) => s('viewport', v)} options={[['desktop', tt('common.desktop')], ['mobile', tt('common.mobile')]]} /></Field>}
            </div>
            {up && (!locked.includes('quality') || !locked.includes('fps')) && <p className="text-sm text-[var(--muted)]">{tt('common.higher_quality_and_frame_rates')} <Link href={UPGRADE} onClick={() => setOpen(false)} className="text-brand hover:underline">{tt('common.upgrade_to_premium')}</Link></p>}
            <label className="flex items-center justify-between gap-4 text-sm">{tt('common.guests_can_control_the_browser')}{' '}<Switch checked={f.defaultCanControl} onCheckedChange={(v) => s('defaultCanControl', v)} /></label>
          </div></details>
        <div className="flex items-center justify-between gap-3 pt-1"><button type="button" className={foot} onClick={() => setMode('join')}><Icon icon={Link01Icon} size={16} />{tt('common.join_with_link')}</button>
          <Button className="h-10 px-6">{tt('common.create')}</Button></div>
      </form>}</Fade>
    </Dialog>
  );
}
