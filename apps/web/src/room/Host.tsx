import { tt } from '@/i18n';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowExpand01Icon, Cancel01Icon, VolumeHighIcon, VolumeMute02Icon } from '@hugeicons/core-free-icons';
import { Avatar, Icon } from '@/components/ui';
import { useSession } from '@/lib/auth';
import { useTerms } from '@/lib/legal';
import { cn } from '@/lib/utils';
import Room from './Room';
import { enterRoom, leaveRoom, useLive } from './live';

/** Keeps the room you entered alive while you look at other pages: full page on /r/…, a mini player everywhere else. */
export default function RoomHost() {
  const at = /^\/r\/([^/]+)/.exec(usePathname())?.[1]; const { data } = useSession(); const agreed = useTerms(); const live = useLive();
  useLayoutEffect(() => { if (at) enterRoom(at); }, [at]);  // before the room's own effects, which write into it
  const uid = data?.user.id; const was = useRef(uid);
  useEffect(() => { if (was.current && was.current !== uid) leaveRoom(); was.current = uid; }, [uid]);  // signed out or switched account
  const id = at ?? live?.id; const on = !!uid && agreed === true && !!id;
  // Keyed by room: jumping straight from one room to another gives each its own connection.
  return <>{on && <div className={at ? 'h-full' : 'hidden'}><Room key={id} id={id} mini={!at} /></div>}
    <AnimatePresence>{on && !at && <Mini key={id} />}</AnimatePresence></>;
}

const btn = 'grid size-9 shrink-0 place-items-center rounded-full text-[var(--muted)] transition-colors hover:bg-[var(--fg)]/[.08] hover:text-[var(--fg)] max-md:size-11';

function Mini() {
  const live = useLive(); const router = useRouter(); const still = useReducedMotion(); const area = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null), canvas = useRef<HTMLCanvasElement>(null); const c = live?.client;
  // The room's own <video> keeps playing the sound; this one only mirrors the picture (or copies the canvas on the WebSocket path).
  useEffect(() => { if (!c) return; let raf = 0;
    const show = () => { if (video.current) { video.current.srcObject = c.stream; void video.current.play().catch(() => {}); } };
    const draw = () => { raf = requestAnimationFrame(draw); const s = c.canvas, d = canvas.current; if (!d) return; d.hidden = c.mode !== 'ws'; if (c.mode !== 'ws' || !s?.width) return;
      if (d.width !== s.width || d.height !== s.height) { d.width = s.width; d.height = s.height; } d.getContext('2d')?.drawImage(s, 0, 0); };
    show(); draw(); const off = c.on((m) => { if (m.t === '_media') show(); });
    return () => { off(); cancelAnimationFrame(raf); }; }, [c]);
  if (!live) return null;
  const back = () => router.push(`/r/${live.id}`);
  return <div ref={area} className="pointer-events-none fixed inset-x-3 bottom-[calc(92px+env(safe-area-inset-bottom))] top-16 z-[35] flex items-end justify-end md:inset-5">
    <motion.section aria-label={tt('room.mini_player', live.name ?? tt('common.room'))} drag={!still} dragConstraints={area} dragMomentum={false} dragElastic={0.12}
      initial={still ? false : { y: 16, scale: 0.96, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ scale: 0.96, opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="pointer-events-auto w-[min(56vw,208px)] touch-none overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--panel)] text-[var(--fg)] shadow-[0_24px_60px_-16px_rgba(0,0,0,.55)] md:w-[340px]">
      <motion.div onTap={back} className="relative cursor-pointer bg-black" style={{ aspectRatio: live.ratio }}>
        <video ref={video} muted playsInline autoPlay className="pointer-events-none size-full object-contain" />
        <canvas ref={canvas} hidden className="pointer-events-none absolute inset-0 size-full object-contain" />
        {live.state !== 'live' && <div className="absolute inset-0 grid place-items-center bg-black/75 p-3 text-center text-[14px] font-medium text-white" role="status">{live.label ?? tt('common.connecting')}</div>}
        <div className="absolute left-2 top-2 flex -space-x-2 max-md:hidden">{live.people.slice(0, 4).map((p) => <span key={p.id} className="rounded-full ring-2 ring-black/40"><Avatar src={p.image} name={p.name} size={26} color={p.color} /></span>)}</div>
      </motion.div>
      <div className="flex items-center gap-0.5 p-1.5 md:p-2">
        <button onClick={back} className="min-w-0 flex-1 pl-2 text-left max-md:hidden"><span className="block truncate text-[15px] font-medium leading-tight">{live.name ?? tt('common.room')}</span>
          <span className="block truncate text-[13px] text-[var(--muted)]">{live.unread ? tt('room.new_messages', live.unread) : tt('room.people_inside', live.people.length)}</span></button>
        <button className={btn} title={tt('common.back_to_the_room')} aria-label={tt('common.back_to_the_room')} onClick={back}><Icon icon={ArrowExpand01Icon} size={18} /></button>
        <button className={btn} title={live.muted ? tt('common.unmute') : tt('common.mute')} aria-label={live.muted ? tt('common.unmute') : tt('common.mute')} aria-pressed={live.muted} onClick={() => live.toggleMute?.()}><Icon icon={live.muted ? VolumeMute02Icon : VolumeHighIcon} size={18} /></button>
        {live.unread > 0 && <span className="rounded-full bg-brand/15 px-2 text-[12px] font-medium tabular-nums text-brand md:hidden">{live.unread}</span>}
        <button className={cn(btn, 'max-md:ml-auto')} title={tt('common.leave_room')} aria-label={tt('common.leave_room')} onClick={leaveRoom}><Icon icon={Cancel01Icon} size={18} /></button>
      </div>
    </motion.section></div>;
}
