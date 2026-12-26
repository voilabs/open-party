import { tt, percent } from '@/i18n';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Mic01Icon, MicOff01Icon } from '@hugeicons/core-free-icons';
import { Avatar, Icon, Select, Switch } from '@/components/ui';
import { Pop } from '@/components/ui/radix';
import { cn } from '@/lib/utils';
import { Glyph } from './Glyph';
import { useVoice, type Voice, type VoicePeer } from './voice';

const SPRING = { type: 'spring', bounce: 0.28, duration: 0.45 } as const;

function Cam({ stream, mine }: { stream: MediaStream | null; mine: boolean }) {
  const el = useRef<HTMLVideoElement>(null);
  useEffect(() => { if (el.current && el.current.srcObject !== stream) { el.current.srcObject = stream; void el.current.play().catch(() => {}); } }, [stream]);
  // Muted: the voice plays through its own element, where each person has a volume.
  return <video ref={el} muted autoPlay playsInline className={cn('size-full object-cover', mine && '-scale-x-100')} />;
}

/** Someone's face: their photo, or their camera while it is on, with a ring that opens while they speak. */
export function Face({ voice, member, size }: { voice: Voice; member: { id: string; name: string; image?: string | null; color: string }; size: number }) {
  const s = useVoice(voice), still = useReducedMotion(); const p = s.peers.find((x) => x.id === member.id);
  const mine = !!p && p.sid === s.sid, on = s.phase === 'on', speaking = !!p && s.speaking.has(p.sid), cam = on && !!p?.cam && (mine || s.linked.has(p.sid));
  const box = cam ? Math.round(size * 1.6) : size;
  return <motion.span animate={{ width: box, height: box }} initial={false} transition={still ? { duration: 0 } : SPRING} className="relative block shrink-0">
    <motion.span aria-hidden initial={false} animate={speaking ? { scale: 1.09, opacity: 1 } : { scale: 0.94, opacity: 0 }} transition={still ? { duration: 0 } : { type: 'spring', bounce: 0.4, duration: 0.3 }} className="absolute inset-0 rounded-full border-[3px] border-emerald-400" />
    <span className="absolute inset-0 overflow-hidden rounded-full" style={{ background: member.color }}>{cam ? <Cam stream={mine ? s.local : voice.stream(p!.sid)} mine={mine} /> : <Avatar src={member.image} name={member.name} size={size} color={member.color} />}</span>
    <AnimatePresence>{p && !p.mic && <motion.span key="off" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={SPRING} title={tt('voice.microphone_off')} className="absolute -left-0.5 bottom-0 grid place-items-center rounded-full bg-rose-500 text-white shadow-[0_0_0_3px_var(--bg)]" style={{ width: Math.max(18, size * 0.34), height: Math.max(18, size * 0.34) }}><Icon icon={MicOff01Icon} size={Math.max(11, size * 0.2)} /></motion.span>}
      {p?.mic && <motion.span key="on" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={SPRING} title={tt('voice.in_the_call')} className="absolute -left-0.5 bottom-0 grid place-items-center rounded-full bg-emerald-500 text-white shadow-[0_0_0_3px_var(--bg)]" style={{ width: Math.max(18, size * 0.34), height: Math.max(18, size * 0.34) }}><Icon icon={Mic01Icon} size={Math.max(11, size * 0.2)} /></motion.span>}</AnimatePresence>
  </motion.span>;
}

/** The people in the call, for layouts without the row of seats: over the picture's corner in fullscreen, above the chat on phones. */
export function VoiceStrip({ voice, over }: { voice: Voice; over?: boolean }) {
  const s = useVoice(voice); if (!s.peers.length || s.phase !== 'on') return null;
  return <motion.div layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={SPRING} className={cn('flex gap-3', over ? 'pointer-events-none absolute right-5 top-5 z-30 max-w-[60%] flex-wrap justify-end' : 'shrink-0 items-center overflow-x-auto px-4 py-2')}>
    {s.peers.map((p) => <span key={p.sid} title={p.name}><Face voice={voice} member={p} size={over ? (s.peers.length > 8 ? 40 : 52) : 44} /></span>)}
  </motion.div>;
}

/** The call's controls in the room's bar: one button to join, then microphone, camera, settings and hang up. */
export function VoiceBar({ voice, cls, small, mod, onMute }: { voice: Voice; cls: string; small?: boolean; mod: boolean; onMute: (id: string) => void }) {
  const s = useVoice(voice);
  if (s.phase !== 'on') return <button disabled={s.phase === 'joining'} onClick={() => void voice.join()} title={tt('voice.join_the_voice_chat')} aria-label={s.peers.length ? tt('voice.join_people_talking', s.peers.length) : tt('voice.join_the_voice_chat')}
    className={cn('inline-flex h-10 shrink-0 items-center gap-2 rounded-full text-[15px] font-semibold transition-[background-color,transform] duration-150 active:scale-[.98] disabled:opacity-60', small ? 'px-3' : 'px-4', s.peers.length ? 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30' : 'bg-[var(--soft)] text-[var(--fg)] hover:bg-white/15')}>
    <Glyph name="headphones" size={19} />{!small && <span>{s.phase === 'joining' ? tt('common.connecting') : tt('voice.voice')}</span>}
    {s.peers.length > 0 && <span className="flex -space-x-2">{s.peers.slice(0, small ? 2 : 3).map((p) => <span key={p.sid} className="rounded-full ring-2 ring-[var(--bg)]"><Avatar src={p.image} name={p.name} size={22} color={p.color} /></span>)}</span>}
  </button>;
  const ptt = s.prefs.ptt, open = s.mic && (!ptt || s.talking);
  const hold = { onPointerDown: (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); voice.talk(true); }, onPointerUp: () => voice.talk(false), onPointerCancel: () => voice.talk(false), onContextMenu: (e: React.MouseEvent) => e.preventDefault() };
  return <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING} role="group" aria-label={tt('voice.voice_chat')} className="flex shrink-0 items-center rounded-full bg-emerald-500/15 p-0.5 max-sm:ml-1.5">
    {ptt && s.mic ? <button {...hold} className={cn(cls, 'touch-none select-none', open && 'bg-emerald-500 text-white hover:bg-emerald-500 hover:text-white')} title={tt('voice.hold_to_talk_t')} aria-label={tt('voice.hold_to_talk_t')} aria-pressed={open}><Glyph name="mic" /></button>
      : <button className={cn(cls, open ? 'text-emerald-300' : 'bg-rose-500/20 text-rose-300')} title={s.mic ? tt('voice.turn_the_microphone_off_t') : tt('voice.turn_the_microphone_on_t')} aria-label={s.mic ? tt('voice.turn_the_microphone_off_t') : tt('voice.turn_the_microphone_on_t')} aria-pressed={s.mic} onClick={() => void voice.toggleMic()}><Glyph name={s.mic ? 'mic' : 'micOff'} /></button>}
    <button className={cn(cls, s.cam && 'text-emerald-300')} title={s.cam ? tt('voice.turn_the_camera_off') : tt('voice.turn_the_camera_on')} aria-label={s.cam ? tt('voice.turn_the_camera_off') : tt('voice.turn_the_camera_on')} aria-pressed={s.cam} onClick={() => void voice.setCam(!s.cam)}><Glyph name={s.cam ? 'cam' : 'camOff'} /></button>
    <Pop.Root><Pop.Trigger asChild><button className={cls} title={tt('voice.voice_settings')} aria-label={tt('voice.voice_settings')}><Glyph name="settings" /></button></Pop.Trigger>
      <Pop.Portal><Pop.Content side="top" sideOffset={10} collisionPadding={12} className="z-50 max-h-[min(70dvh,560px)] w-[min(92vw,340px)] overflow-y-auto rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-4 text-[var(--fg)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"><Settings voice={voice} mod={mod} onMute={onMute} /></Pop.Content></Pop.Portal></Pop.Root>
    <button className={cn(cls, 'text-rose-300 hover:bg-rose-500/25 hover:text-rose-200')} title={tt('voice.leave_the_voice_chat')} aria-label={tt('voice.leave_the_voice_chat')} onClick={() => voice.leave()}><Glyph name="hang" /></button>
  </motion.div>;
}

const isMe = (p: VoicePeer, sid: string) => p.sid === sid;
function Settings({ voice, mod, onMute }: { voice: Voice; mod: boolean; onMute: (id: string) => void }) {
  const s = useVoice(voice), [devs, setDevs] = useState<MediaDeviceInfo[]>([]); const p = s.prefs;
  useEffect(() => { const f = () => void navigator.mediaDevices.enumerateDevices().then(setDevs).catch(() => {}); f(); navigator.mediaDevices.addEventListener('devicechange', f); return () => navigator.mediaDevices.removeEventListener('devicechange', f); }, [s.cam, s.hasMic]);
  // The list uses "default" for the empty choice: a select has no empty value.
  const pick = (kind: MediaDeviceKind, label: string, key: 'micId' | 'camId' | 'outId') => { const l = devs.filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'default' && d.label); if (!l.length) return null;
    return <div><div className="mb-1 text-[13px] text-[var(--muted)]">{label}</div><Select className="w-full" aria-label={label} value={l.some((d) => d.deviceId === p[key]) ? p[key] : 'auto'} onChange={(v) => void voice.setPrefs({ [key]: v === 'auto' ? '' : v })} options={[['auto', tt('voice.device_default')], ...l.map((d) => [d.deviceId, d.label] as [string, string])]} /></div>; };
  const sw = (key: 'ptt' | 'duck' | 'clean', t: string) => <div className="flex min-h-10 items-center justify-between gap-4 text-[14px]"><span>{t}</span><Switch checked={p[key]} onCheckedChange={(v) => void voice.setPrefs({ [key]: v })} /></div>;
  const others = s.peers.filter((x) => !isMe(x, s.sid)); const canPickOut = typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;
  return <div className="flex flex-col gap-4">
    {others.length > 0 && <div className="flex flex-col gap-2.5">{others.map((x) => { const v = p.vol[x.id] ?? 1; return <div key={x.sid} className="flex items-center gap-2.5">
      <Avatar src={x.image} name={x.name} size={30} color={x.color} />
      <div className="min-w-0 flex-1"><div className="flex justify-between gap-2 text-[14px]"><span className="truncate">{x.name}</span><span className="font-mono text-[12px] tabular-nums text-[var(--muted)]">{s.linked.has(x.sid) ? percent(Math.round(v * 100)) : tt('common.connecting')}</span></div>
        <input type="range" min={0} max={1} step={0.05} value={v} aria-label={tt('voice.volume_of', x.name)} onChange={(e) => void voice.setPrefs({ vol: { ...p.vol, [x.id]: +e.target.value } })} className="h-6 w-full accent-[var(--color-brand)]" /></div>
      {mod && x.mic && <button onClick={() => onMute(x.id)} title={tt('voice.turn_off_microphone_of', x.name)} aria-label={tt('voice.turn_off_microphone_of', x.name)} className="grid size-9 shrink-0 place-items-center rounded-full text-[var(--muted)] hover:bg-rose-500/20 hover:text-rose-300"><Icon icon={MicOff01Icon} size={16} /></button>}
    </div>; })}</div>}
    <div className="flex flex-col gap-3">{pick('audioinput', tt('voice.microphone'), 'micId')}{pick('videoinput', tt('voice.camera'), 'camId')}{canPickOut && pick('audiooutput', tt('voice.speaker'), 'outId')}</div>
    <div>{sw('duck', tt('voice.lower_the_film_while_someone'))}{sw('ptt', tt('voice.push_to_talk_hold_t'))}{sw('clean', tt('voice.reduce_background_noise'))}</div>
    <p className="text-[13px] leading-snug text-[var(--muted)]">{tt('voice.nothing_is_recorded')}</p>
  </div>;
}
