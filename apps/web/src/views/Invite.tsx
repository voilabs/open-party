"use client";
// An invite opens on top of the room it leads to: a blurred mock of that room behind, a dialog in front that asks whether to join.
import { tt, locale, say } from '@/i18n';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { Clock01Icon, LockPasswordIcon, CursorPointer01Icon, UserMultiple02Icon, ArrowLeft01Icon, Alert02Icon } from '@hugeicons/core-free-icons';
import { useSession } from '@/lib/auth';
import { Button, Icon, Input, Logo } from '@/components/ui';
import { EASE, Fade } from '@/components/Motion';
import { api, cn, seats } from '@/lib/utils';
import { nightWhen } from '@/components/Night';

type Info = { room: { id: string; name: string; hasPassword: boolean; owner: string; members: number; maxMembers: number; defaultCanControl: boolean; live: boolean; member: boolean; night?: { title: string; at: number; coming: number } | null }; invite: { expiresAt: string | null; usesLeft: number | null } };

function left(iso: string | null) {
  if (!iso) return tt('common.no_expiry');
  const m = Math.round((+new Date(iso) - Date.now()) / 60000);
  return m < 60 ? tt('invite.valid_for_min', Math.max(1, m)) : m < 1440 ? tt('invite.valid_for_h', Math.round(m / 60)) : tt('invite.valid_for_days', Math.round(m / 1440));
}
const HUES = ['#4F97C8', '#E0A100', '#D9668A', '#3FA77A', '#8A7CF0'];
const initial = (s: string) => s.trim().slice(0, 1).toLocaleUpperCase(locale) || '?';

export default function Invite() {
  const { code } = useParams<{ code: string }>(); const router = useRouter(); const { data, isPending } = useSession();
  const [info, setInfo] = useState<Info | null>(null); const [err, setErr] = useState(''); const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false); const [formErr, setFormErr] = useState('');
  useEffect(() => { api<Info>(`/invites/${code}`).then(setInfo).catch((e) => setErr(say(e.message))); }, [code]);
  const accept = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return;
    if (info?.room.member) { router.push(`/r/${info.room.id}`); return; }  // already in: no password, no invite use
    setBusy(true); setFormErr('');
    try { const r = await api<{ roomId: string }>(`/invites/${code}/accept`, { method: 'POST', json: { password: pw || undefined } }); router.push(`/r/${r.roomId}`); }
    catch (e) { setFormErr(say((e as Error).message)); setBusy(false); }
  };
  const r = info?.room; const full = !!r && !r.member && r.members >= r.maxMembers;
  return (
    <div className="relative min-h-dvh overflow-hidden bg-[var(--bg)]">
      <RoomMock name={r?.name} people={r ? Math.min(Math.max(r.members, 2), 5) : 3} />
      <motion.div aria-hidden initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }} className="absolute inset-0 bg-[var(--bg)]/45 backdrop-blur-[8px]" />
      <div className="relative z-10 flex min-h-dvh items-center justify-center px-4 py-10">
        <motion.div role="dialog" aria-modal aria-labelledby="inv-title" initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', bounce: 0.22, duration: 0.6, delay: 0.1 }}
          className="w-full max-w-[420px] overflow-hidden rounded-[28px] border border-[var(--line)] bg-[var(--panel)] shadow-[0_30px_80px_-20px_rgba(0,0,0,.55)]">
          <Fade k={err ? 'err' : r ? 'ok' : 'load'}>
            {err ? <div className="p-8 text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-red-500/10 text-red-500"><Icon icon={Alert02Icon} size={24} /></div>
              <h1 id="inv-title" className="mt-5 text-xl font-semibold tracking-tight">{tt('invite.this_invite_cant_be_used')}</h1>
              <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{tt('invite.the_link_may_have_expired', err)}</p>
              <Link href="/"><Button variant="outline" className="mt-6 h-11 w-full"><Icon icon={ArrowLeft01Icon} size={16} />{tt('invite.back_to_my_rooms')}</Button></Link>
            </div>
            : !r ? <div className="space-y-4 p-8" aria-label={tt('invite.loading')}><div className="mx-auto size-16 animate-pulse rounded-[20px] bg-[var(--fg)]/[.07]" /><div className="mx-auto h-4 w-40 animate-pulse rounded bg-[var(--fg)]/[.07]" /><div className="mx-auto h-7 w-56 animate-pulse rounded bg-[var(--fg)]/[.07]" /><div className="h-24 animate-pulse rounded-2xl bg-[var(--fg)]/[.05]" /></div>
            : <>
              <div className="px-8 pb-6 pt-8 text-center">
                <div className="relative mx-auto w-fit">
                  <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', bounce: 0.4, duration: 0.6, delay: 0.25 }}
                    className="grid size-16 place-items-center rounded-[20px] bg-brand/15 text-2xl font-semibold text-brand">{initial(r.name)}</motion.div>
                  {r.live && <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-[var(--panel)]"><span className="live-dot size-2.5 rounded-full bg-emerald-500" /></span>}
                </div>
                <p className="mt-5 text-[14px] text-[var(--muted)]"><b className="font-medium text-[var(--fg)]">{r.owner}</b>{' '}{tt('invite.is_inviting_you')}</p>
                <h1 id="inv-title" className="mt-1 text-[26px] font-semibold leading-tight tracking-tight">{r.name}</h1>
                <p className="mt-2 text-[14px] text-[var(--muted)]">{r.member ? tt('invite.you_are_already_in') : tt('invite.accept_question')}</p>
              </div>
              {r.night && <motion.div initial={{ opacity: 0, y: 8, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ type: 'spring', bounce: 0.4, duration: 0.6, delay: 0.35 }} className="mx-6 mb-2 rounded-2xl bg-[#FFD97A] px-4 py-3 text-center text-[#1d2733]">
                <div className="text-[13px]">{nightWhen(r.night.at)}</div><div className="text-[16px] font-semibold leading-tight [overflow-wrap:anywhere]">{r.night.title}</div>{r.night.coming > 0 && <div className="mt-0.5 text-[12.5px] opacity-70">{tt('night.coming', r.night.coming)}</div>}</motion.div>}
              <dl className="mx-6 grid grid-cols-2 gap-2 text-[13px]">
                {([
                  [UserMultiple02Icon, tt('invite.people'), seats(r.members, r.maxMembers), full],
                  [CursorPointer01Icon, tt('common.control'), r.defaultCanControl ? tt('invite.everyone_can_use_it') : tt('invite.permission_needed'), false],
                  [LockPasswordIcon, tt('common.access'), r.hasPassword ? tt('common.password_protected') : tt('common.no_password'), false],
                  [Clock01Icon, tt('invite.invite'), left(info!.invite.expiresAt) + (info!.invite.usesLeft !== null ? tt('invite.uses_left', info!.invite.usesLeft) : ''), false],
                ] as const).map(([ic, k, v, warn], i) => (
                  <motion.div key={k} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay: 0.3 + i * 0.05, ease: EASE }} className="flex items-start gap-2.5 rounded-2xl bg-[var(--fg)]/[.04] p-3">
                    <Icon icon={ic} size={16} className="mt-0.5 shrink-0 text-[var(--muted)]" />
                    <div className="min-w-0"><dt className="text-[11.5px] text-[var(--muted)]">{k}</dt><dd className={cn('truncate font-medium', warn && 'text-red-500')}>{v}</dd></div>
                  </motion.div>))}
              </dl>
              <div className="p-6">
                {full ? <><p className="rounded-2xl bg-red-500/10 px-4 py-3 text-center text-[13.5px] text-red-500">{tt('invite.the_room_is_full_try')}</p>
                  <Link href="/"><Button variant="ghost" className="mt-2 h-11 w-full">{tt('invite.not_now')}</Button></Link></>
                : !isPending && !data ? <div className="space-y-2"><Link href={`/login?next=/invite/${code}`}><Button className="h-11 w-full">{tt('invite.log_in_to_join')}</Button></Link>
                  <Link href={`/register?next=/invite/${code}`}><Button variant="ghost" className="h-11 w-full">{tt('invite.create_account_to_join')}</Button></Link></div>
                : <form onSubmit={accept} className="space-y-3">
                    {r.hasPassword && !r.member && <label className="block space-y-1.5 text-sm"><span className="text-[var(--muted)]">{tt('common.room_password')}</span>
                      <Input type="password" required autoFocus value={pw} onChange={(e) => { setPw(e.target.value); setFormErr(''); }} aria-invalid={!!formErr} aria-describedby="inv-err" /></label>}
                    {formErr && <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} id="inv-err" role="alert" className="text-sm text-red-500">{formErr}</motion.p>}
                    <div className="grid grid-cols-[1fr_1.4fr] gap-2">
                      <Link href="/"><Button type="button" variant="outline" className="h-11 w-full">{tt('invite.not_now')}</Button></Link>
                      <Button className="h-11 w-full" disabled={busy}>{busy ? tt('common.joining') : r.member ? tt('common.back_to_the_room') : tt('invite.accept')}</Button>
                    </div>
                  </form>}
              </div>
            </>}
          </Fade>
        </motion.div>
      </div>
      <div className="absolute left-5 top-5 z-10"><Logo /></div>
    </div>
  );
}

/** A room, drawn without content: the shared browser, the people under it and the chat beside it. It only sets the scene. */
function RoomMock({ name, people }: { name?: string; people: number }) {
  const bar = 'rounded-full bg-[var(--fg)]/[.08]';
  return <div aria-hidden className="pointer-events-none absolute inset-0 flex gap-4 p-4 sm:p-6">
    <div className="hidden w-14 shrink-0 flex-col items-center gap-3 pt-14 md:flex">{[0, 1, 2, 3].map((i) => <span key={i} className="size-10 rounded-2xl bg-[var(--fg)]/[.06]" />)}</div>
    <div className="flex min-w-0 flex-1 flex-col gap-4 pt-10">
      <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, ease: EASE }} className="relative flex-1 overflow-hidden rounded-[22px] border border-brand/40 bg-[#f4f5f7]">
        <div className="flex h-10 items-center gap-2 bg-[#e6e8eb] px-3"><span className="h-6 w-36 rounded-lg bg-white" /><span className="h-6 w-6 rounded-md bg-black/5" /></div>
        <div className="flex h-10 items-center gap-3 border-b border-black/5 bg-white px-3"><span className="size-4 rounded-full bg-black/10" /><span className="size-4 rounded-full bg-black/10" /><span className="h-6 flex-1 rounded-lg bg-black/[.05]" /></div>
        <div className="grid h-[calc(100%-5rem)] place-items-center"><div className="w-[min(70%,560px)] space-y-6">
          <div className="mx-auto h-10 w-1/2 rounded-xl bg-black/[.08]" /><div className="h-12 rounded-full bg-black/[.05]" />
          <div className="grid grid-cols-4 gap-6">{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <div key={i} className="space-y-2"><div className="mx-auto size-10 rounded-xl" style={{ background: `${HUES[i % 5]}33` }} /><div className="mx-auto h-2 w-12 rounded bg-black/[.07]" /></div>)}</div>
        </div></div>
      </motion.div>
      <div className="flex h-14 items-center gap-3">
        <span className="h-10 w-32 rounded-2xl bg-brand/30" />
        <div className="mx-auto flex -space-x-2">{Array.from({ length: people }, (_, i) => <motion.span key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.08, duration: 0.4, ease: EASE }} className="size-10 rounded-full border-[3px] border-[var(--bg)]" style={{ background: HUES[i % 5] }} />)}</div>
        <span className="h-8 w-40 rounded-full bg-[var(--fg)]/[.06]" />
      </div>
    </div>
    <div className="hidden w-[320px] shrink-0 flex-col gap-4 pt-4 lg:flex">
      <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-full bg-brand/20 text-sm font-semibold text-brand">{initial(name ?? '')}</span><div className="space-y-1.5"><div className="h-3 w-32 rounded bg-[var(--fg)]/[.12]" /><div className="h-2 w-16 rounded bg-emerald-500/40" /></div></div>
      <div className="mt-6 space-y-5">{[0.7, 0.5, 0.85, 0.4, 0.65, 0.55].map((w, i) => <motion.div key={i} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.1, duration: 0.45, ease: EASE }} className="flex gap-3">
        <span className="size-9 shrink-0 rounded-full" style={{ background: `${HUES[i % 5]}aa` }} /><div className="flex-1 space-y-2 pt-1"><div className={cn(bar, 'h-2.5 w-20')} /><div className={cn(bar, 'h-3')} style={{ width: `${w * 100}%` }} /></div></motion.div>)}</div>
      <div className="mt-auto h-12 rounded-2xl bg-[var(--fg)]/[.06]" />
    </div>
  </div>;
}
