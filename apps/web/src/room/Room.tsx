import { absApi } from '@/lib/runtime';
import { percent, tt, say, locale } from '@/i18n';
import { Badge as RoleBadge, Badges } from '@/lib/badges';
import { EASE as Q_EASE } from '@/components/Motion';
import { People as PeopleCtx, Profile } from './Profile';
import { fpsOptions, hours, onSale, qualityOptions, UPGRADE, useBilling } from '@/lib/billing';
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRoomLook } from './theme';
import Sidebar from '@/components/Sidebar';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { leaveRoom, putRoom } from './live';
import { reportRoom } from '@/components/Report';
import { toast } from 'sonner';
import {
  ArrowLeft01Icon, ArrowRight01Icon, Add01Icon, Cancel01Icon, Search01Icon, VolumeHighIcon,   Clock01Icon, Globe02Icon, FullScreenIcon, SparklesIcon, SmartPhone01Icon, ComputerIcon, Copy01Icon, Route01Icon, LoaderPinwheelIcon, ZoomInAreaIcon, ChartColumnIcon, Moon02Icon, Coffee02Icon, HelpCircleIcon, Settings02Icon, UserRemove01Icon, PowerIcon, KeyboardIcon, PictureInPictureOnIcon, ArrowUp01Icon, PlayIcon, TouchInteraction01Icon, ArrowDown01Icon, Wifi01Icon,
  Bookmark02Icon, PinIcon, Image01Icon, Camera01Icon,   UserGroupIcon,
  ArrowTurnBackwardIcon,
  Tick02Icon, Logout03Icon, Flag02Icon,
  PlayListIcon, InformationCircleIcon, Shield01Icon, Link01Icon, MoreVerticalIcon, Delete02Icon, UserBlock01Icon, CalendarAdd01Icon, ClapperboardIcon, CursorInWindowIcon, Film01Icon } from '@hugeicons/core-free-icons';
import { Avatar, Button, Dialog, Field, Icon, Input, Select, Switch, useMedia, useNarrow } from '@/components/ui';
import { confirmAsk } from '@/components/ask';
import { Trackpad } from './trackpad';
import { Drawer } from 'vaul';
import { Pop } from '@/components/ui/radix';
import { CM } from '@/components/ui/radix';
import { DM } from '@/components/ui/radix';
import { ScrollArea } from '@/components/ui/scroll-area';
import { AnimatePresence, motion } from 'motion/react';
import { api, cn, limitless, NOLIMIT } from '@/lib/utils';
import { useSession } from '@/lib/auth';
import { friendFace } from '@/lib/friends';
import { RoomClient, type Stats } from './client';
import RoomTour, { tourDone } from './RoomTour';
import KeyboardBar from './KeyboardBar';
import ReadyCheck, { type ReadyState } from './ReadyCheck';
import Magnifier from './Magnifier';
import { canSmooth, SmoothPicture, useSmooth } from './Smooth';
import { PollCard, PollDialog, PollPill, type PollView } from './Poll';
import { WheelCard, WheelDialog, type WheelView } from './Wheel';
import { SleepDialog, useSleep, SleepBanner } from './Sleep';
import { SOUNDS, playSound, setSoundsOn, soundFace, soundName, soundsOn } from './sounds';
import { NightDialog, Ticket, type Night } from '@/components/Night';
import Touchpad from './Touchpad';
import FsChat from './FsChat';
import { Glyph } from './Glyph';
import { Voice, useVoice } from './voice';
import { Face, VoiceBar, VoiceStrip } from './VoiceChat';
import { emojify, onlyEmoji } from '@/lib/emoji';
import { EmojiSuggest, emojiById, suggestEmoji, warmEmoji, type Em, MediaView, Paused, PinnedCard, Picker, grabFrame, mediaLabel, prepare, upload, type ChatPin, type Draft, type Media } from './ChatKit';
import { BreakBanner, BreakDialog, type BreakState } from './Break';
import { FILL, Group, PageHead, Skel } from '@/views/settings/kit';

type Member = { id: string; name: string; image?: string | null; color: string; role: string; canControl: boolean; rtt?: number | null };
type FeedEv = { k: string; at: number; name?: string; text?: string };
/** A friend of someone inside knocks: moderators get a toast to let them in or not; the first answer closes it for all. */
type Knocker = { id: string; name: string; image: string | null };
function showKnock(room: string, u: Knocker) {
  const answer = (accept: boolean) => api(`/rooms/${room}/knocks/${u.id}`, { method: 'POST', json: { accept } }).then(() => { if (accept) toast.success(tt('room.was_let_in', u.name)); }).catch((e) => toast.error((e as Error).message));
  toast(tt('room.is_knocking', u.name), { id: `knock-${u.id}`, duration: 120_000, description: tt('room.a_friend_of_someone_here'),
    action: { label: tt('room.let_in'), onClick: () => answer(true) }, cancel: { label: tt('common.decline'), onClick: () => answer(false) } });
}
type QItem = { id: string; url: string; by: string; byName: string; votes: string[] };
/** Ambient light the way YouTube does it: a wide, soft glow around the picture. The glow is a tiny canvas (AMB_W×AMB_H)
 *  stretched over the glow box by the browser; its round shape, the fade before the room's edges and the toned-down
 *  highlights are all worked out in those few hundred pixels, so no CSS filter or mask has to run when it changes. */
const AMB_W = 40, AMB_H = 24, AMB_EDGE = 90;  // canvas size; how far from the room's edges the glow has already faded to nothing
type AmbBox = { l: number; t: number; w: number; h: number; rl: number; rt: number; rr: number; rb: number };
const ambGeo = (b: AmbBox) => { const w = b.w * 1.6, h = b.h * 1.9; return { w, h, x: b.l + b.w / 2 - w / 2, y: b.t + b.h / 2 - h / 2 }; };  // reaches well past the picture
const ambStyle = (b: AmbBox): React.CSSProperties => { const g = ambGeo(b); return { left: g.x, top: g.y, width: g.w, height: g.h }; };
/** Per-pixel opacity: a round glow (full to 40% of the radius, then fading out) times a fade before each edge of the room. */
function ambMask(b: AmbBox) {
  const g = ambGeo(b), m = new Float32Array(AMB_W * AMB_H), ramp = (v: number) => Math.min(1, Math.max(0, v));
  for (let j = 0; j < AMB_H; j++) for (let i = 0; i < AMB_W; i++) {
    const u = (i + 0.5) / AMB_W, v = (j + 0.5) / AMB_H, X = g.x + u * g.w, Y = g.y + v * g.h;
    const d = Math.hypot((u - 0.5) * 2, (v - 0.5) * 2), round = d < 0.4 ? 1 : ramp(1 - (d - 0.4) / 0.6);
    const ex = Math.min(ramp((X - b.rl) / AMB_EDGE), ramp((b.rr - X) / AMB_EDGE)), ey = Math.min(ramp((Y - b.rt) / AMB_EDGE), ramp((b.rb - Y) / AMB_EDGE));
    m[j * AMB_W + i] = round * round * ex * ey;  // squared: a softer falloff
  }
  return m;
}
type Msg = { id: string; body: string; media?: Media | null; deletedAt?: string | null; createdAt: string; userId: string | null; name: string | null; image: string | null; badges?: [string, string][]; cid?: string; reply?: { id: string; name: string | null; body: string; media?: string | null; deleted?: boolean } | null };
type Pending = { cid: string; att?: string; body: string; media?: Media; replyTo?: Msg; state: 'sending' | 'failed'; reason?: string };

/** `mini`: another page is on screen and the mini player shows the picture; the room stays connected but gives the page back. */
export default function Room({ id, mini }: { id: string; mini: boolean }) {
  const router = useRouter(); const miniRef = useRef(mini); miniRef.current = mini;
  const exit = () => { leaveRoom(); if (!miniRef.current) router.push('/'); }; const { data: auth, refetch: reAuth } = useSession(); const [faces, setFaces] = useState<Record<string, string>>({});  /* pictures changed since the welcome */ const meRef = useRef<string | undefined>(undefined); meRef.current = auth?.user.id;
  const client = useMemo(() => new RoomClient(id), [id]);
  // Voice and camera: its own object beside the stream, so a restart of the picture never drops the call.
  const voice = useMemo(() => new Voice(client), [client]); const vc = useVoice(voice);
  useEffect(() => { voice.onNote = (k, text) => { if (k === 'no-mic') toast(tt('voice.no_microphone'), { description: tt('voice.you_can_still_listen') }); else if (k === 'no-cam') toast.error(tt('voice.couldnt_open_the_camera'), { description: tt('voice.check_the_browsers_permission') }); else if (k === 'muted') toast(tt('voice.turned_your_microphone_off', text ?? '')); else toast.error(text ?? tt('room.no_connection')); }; }, [voice]);
  const [room, setRoom] = useState<any>(null); const [you, setYou] = useState<any>(null);
  const [members, setMembers] = useState<Member[]>([]); const [msgs, setMsgs] = useState<Msg[]>([]); const [gone, setGone] = useState<Set<string>>(() => new Set()); const [pending, setPending] = useState<Pending[]>([]); const msgsRef = useRef<Msg[]>([]); msgsRef.current = msgs; const welcomed = useRef(false); const [ready, setReady] = useState<ReadyState | null>(null); const [pin, setPin] = useState<ChatPin | null>(null); const [poll, setPoll] = useState<PollView | null>(null); const [pollHidden, setPollHidden] = useState(''); const [pollOpen, setPollOpen] = useState(false); const [wheel, setWheel] = useState<WheelView | null>(null); const [wheelHidden, setWheelHidden] = useState(''); const [wheelOpen, setWheelOpen] = useState(false); const [sleepOpen, setSleepOpen] = useState(false); const [brk, setBrk] = useState<BreakState | null>(null); const [brkOpen, setBrkOpen] = useState(false);
  const sleep = useSleep(id!, auth?.user.id, exit);
  // A finished spin stays up for 30 s with its result, then clears itself.
  useEffect(() => { if (!wheel) return; const id = wheel.id; const t = setTimeout(() => setWheel((w) => (w?.id === id ? null : w)), Math.max(0, wheel.at + wheel.dur + 30_000 - (Date.now() + (wheel.skew ?? 0)))); return () => clearTimeout(t); }, [wheel?.id]);
  useEffect(() => { if (!poll) return; const id = poll.id; const t = setTimeout(() => setPoll((p) => (p?.id === id ? null : p)), Math.max(0, poll.deadline + 60_000 - (Date.now() + (poll.skew ?? 0)))); return () => clearTimeout(t); }, [poll?.id, poll?.deadline, poll?.skew]);  /* expired: gone for everyone, card and pill */
  const undoToasts = useRef(new Set<string | number>()); useEffect(() => () => { for (const t of undoToasts.current) toast.dismiss(t); }, [id]); /* undo belongs to this room's connection */ const [lens, setLens] = useState(false); const lensSrc = useCallback(() => (client.mode === 'ws' ? canvas.current : video.current), [client]);
  const [remind, setRemind] = useState<{ id: string; at: number } | null>(null);
  const [stats, setStats] = useState<Stats>(client.stats); const [session, setSession] = useState<{ state: string; reason?: string; code?: string; phase?: string; since?: number }>({ state: 'connecting' });
  const liveRef = useRef(false); liveRef.current = stats.state === 'live'; useEffect(() => { if (stats.state !== 'live') setLens(false); }, [stats.state]);
  useEffect(() => { if (lens) { liftKeys(); surface.current?.blur(); } }, [lens]);  // no keystrokes reach the remote browser while the lens is up
  const [title, setTitle] = useState(''); const [panel, setPanel] = useState(window.innerWidth > 900); const [tab, setTab] = useState<'chat' | 'queue' | 'control'>('chat');
  const [mode, setMode] = useState(client.mode); const [muted, setMuted] = useState(true); const [vol, setVol] = useState(1);  /* muted until the account's playback preference arrives: no burst of sound first */ const [unread, setUnread] = useState(0);
  const video = useRef<HTMLVideoElement>(null); const canvas = useRef<HTMLCanvasElement>(null); const stage = useRef<HTMLDivElement>(null); const surface = useRef<HTMLDivElement>(null); const ambient = useRef<HTMLCanvasElement>(null);
  useRoomLook(!mini);
  // The bar lines up with the stream's own edges (the stream can be narrower than the column on short screens).
  const [smooth, setSmooth] = useSmooth(); const [surfW, setSurfW] = useState(0); useLayoutEffect(() => { const el = surface.current; if (!el) return; setSurfW(el.offsetWidth); /* measured before paint: no frame with the overlay at the wrong size */ const ro = new ResizeObserver(() => setSurfW(el.offsetWidth));  /* the picture's width, not the stage's: the bar lines up with what you see */ ro.observe(el); return () => ro.disconnect(); }); const [amb, setAmb] = useState(() => localStorage.getItem('ow:ambient') !== '0');
  // Beside the chat the picture is always exactly its own shape: the stage takes the widest box of the browser's aspect that
  // fits the height, and the chat panel takes whatever width is left, so no bars appear beside the picture on any screen.
  const row = useRef<HTMLDivElement>(null); const [fitW, setFitW] = useState(0);
  // The chat panel's width: dragged by its left edge and remembered on this device; double-click goes back to automatic.
  const [chatW, setChatW] = useState<number | null>(() => { const n = Number(localStorage.getItem('ow:chatW')); return n >= 280 ? n : null; });
  // Ambient light follows the picture itself (not the whole column), so its glow starts right at the picture's edges
  // whether the picture fills the stage or not.
  const [ambBox, setAmbBox] = useState<AmbBox | null>(null);
  useEffect(() => { const sf = surface.current, cv = ambient.current, st = stage.current; if (!sf || !cv || !st) return;
    const put = () => { const p = cv.parentElement; if (!p) return;  /* not offsetParent: that is null while the canvas is still hidden */
      const a = sf.getBoundingClientRect(), b = p.getBoundingClientRect(), r = (p.closest('.room-root') ?? document.documentElement).getBoundingClientRect(); const q = Math.round;
      const n: AmbBox = { l: q(a.left - b.left), t: q(a.top - b.top), w: q(a.width), h: q(a.height), rl: q(r.left - b.left), rt: q(r.top - b.top), rr: q(r.right - b.left), rb: q(r.bottom - b.top) };
      setAmbBox((o) => (o && (Object.keys(n) as (keyof AmbBox)[]).every((k) => o[k] === n[k]) ? o : n)); };
    const ro = new ResizeObserver(put); ro.observe(sf); ro.observe(st); if (row.current) ro.observe(row.current); window.addEventListener('resize', put); put(); return () => { ro.disconnect(); window.removeEventListener('resize', put); }; }, []);
  const toggleAmb = () => setAmb((v) => { localStorage.setItem('ow:ambient', v ? '0' : '1'); return !v; });
  const [asked, setAsked] = useState(false);
  const [queue, setQueue] = useState<QItem[]>([]); const [home, setHome] = useState<{ id: string; name: string; since: number } | null>(null); const [night, setNight] = useState<Night | null>(null); const [nightOpen, setNightOpen] = useState(false); const [expiry, setExpiry] = useState<{ kind: 'idle' | 'max'; at: number } | null>(null);
  const [, tick] = useState(0); useEffect(() => { if (!expiry) return; const t = setInterval(() => { if (Date.now() > expiry.at) setExpiry(null); tick((x) => x + 1); }, 1000); return () => clearInterval(t); }, [expiry]);
  const [feed, setFeed] = useState<FeedEv[]>([]);
  const [pings, setPings] = useState<{ k: string; x: number; y: number; name: string; color: string }[]>([]);
  const [floats, setFloats] = useState<{ k: string; e: string; x: number; name: string }[]>([]);
  const membersRef = useRef<Member[]>([]); membersRef.current = members;
  const phone = useNarrow(640), tiny = useNarrow(360);
  // Phones and upright tablets stack (header, stream, controls, chat); a phone on its side keeps columns but drops the seat row.
  const upright = useMedia('(max-width: 1023px) and (orientation: portrait)'), lowH = useMedia('(max-height: 500px)'), compact = useNarrow(1024);
  const stack = phone || upright;
  // The on-screen keyboard shrinks the visible area, not the page (iOS): follow it so the stream and the message box both stay in view.
  const [vvh, setVvh] = useState(0);
  useEffect(() => { const v = window.visualViewport; if (!stack || !v || mini) { setVvh(0); return; }
    const f = () => { if (v.scale > 1.01) return; setVvh(Math.round(v.height)); if (v.offsetTop > 0) window.scrollTo(0, 0); };
    f(); v.addEventListener('resize', f); v.addEventListener('scroll', f); return () => { v.removeEventListener('resize', f); v.removeEventListener('scroll', f); }; }, [stack, mini]);
  useEffect(() => { if (stack) setPanel(true); }, [stack]);  /* chat is always on screen there: it counts as read */
  const setOpen = usePathname() === `/r/${id}/settings`;  // the room stays mounted on other pages (mini player): the account's /settings is not this
  const setSetOpen = (v: boolean) => { if (v !== setOpen) (v ? router.push(`/r/${id}/settings`) : router.replace(`/r/${id}`)); };
  const youRef = useRef<any>(null); youRef.current = you;
  const { billing } = useBilling(); const saleRef = useRef(false); saleRef.current = !!onSale(billing);  // Premium is only mentioned where it can be bought
  const [driver, setDriver] = useState<string | null>(null); const driverAt = useRef(0);
  useEffect(() => { const t = setInterval(() => { if (Date.now() - driverAt.current > 3000) setDriver(null); }, 1000); return () => clearInterval(t); }, []);

  useEffect(() => {
    client.canvas = canvas.current!; voice.start(); client.start();
    const off = client.on((m) => {
      switch (m.t) {
        case 'welcome': setFaces({}); if (m.you?.isMod) api<Knocker[]>(`/rooms/${id}/knocks`).then((ks) => ks.forEach((k) => showKnock(id, k))).catch(() => {});
          setBrk(m.brk ? { ...m.brk, skew: (m.now ?? Date.now()) - Date.now() } : null); setPin(m.pin || null); setPoll(m.poll ? { ...m.poll, skew: (m.now ?? Date.now()) - Date.now() } : null); setWheel(m.wheel ? { ...m.wheel, skew: (m.now ?? Date.now()) - Date.now() } : null); setReady(m.ready || null); setRoom(m.room); setYou(m.you); {
          // Reconnect: merge the snapshot (last 50) with what we already had, by id, in time order; new others' messages count as unread.
          const prev = msgsRef.current; const have = new Set(prev.map((x) => x.id)); const snap: Msg[] = m.messages;
          if (welcomed.current) { const n = snap.filter((x) => !have.has(x.id) && x.userId !== meRef.current).length; if (n) setUnread((u) => u + n); }
          welcomed.current = true;
          const got = new Set(snap.map((x) => x.cid).filter(Boolean)); if (got.size) setPending((p) => p.filter((x) => !got.has(x.cid)));  // delivered while we were away
          const overlap = !prev.length || !snap.length || snap.some((x) => have.has(x.id));  // no overlap = we missed more than the snapshot holds: start over from it, no silent gap
          const merged = [...(overlap ? prev : []), ...snap.filter((x) => !overlap || !have.has(x.id))].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt) || (a.id < b.id ? -1 : 1)).slice(-200);
          msgsRef.current = merged; setMsgs(merged); } setQueue(m.queue || []); setFeed(m.feed || []); if (m.transfer?.to === meRef.current) showOffer(m.transfer); setExpiry(m.expiry || null); setHome(m.home || null); setNight(m.night || null); break;
        // Someone's new picture: everything on the screen that shows them. Members and the call bring their own lists.
        case 'face': { const put = <T extends object>(x: T): T => ({ ...x, image: m.image });
          setFaces((f) => ({ ...f, [m.id]: m.image })); setMsgs((l) => l.map((x) => (x.userId === m.id ? put(x) : x))); setPin((p) => (p && p.userId === m.id ? put(p) : p));
          setReady((r) => r && { ...r, participants: r.participants.map((p) => (p.id === m.id ? put(p) : p)) }); setNight((n) => n && { ...n, answers: n.answers.map((a) => (a.id === m.id ? put(a) : a)) });
          friendFace(m.id, m.image); if (m.id === meRef.current) void reAuth(); break; }
        case 'queue': setQueue(m.items); break;
        case 'feed': setFeed((f) => [m.ev, ...f].slice(0, 100)); break;
        case 'transfer-offer': showOffer(m); break;
        case 'home': setHome((was) => { if (m.home && m.home.id !== was?.id) toast(tt('room.uses_the_internet_of', m.home.name), { id: 'home', description: tt('room.sites_see_their_address') }); return m.home; }); break;
        case 'circuit': toast(tt('room.refreshed_the_connection', m.name), { description: tt('room.sites_now_open_from_a') }); break;
        case 'transfer-closed': toast.dismiss('xfer'); if (m.declined) toast(tt('room.transfer_offer_declined')); break;
        case 'owner': setRoom((r: any) => r && { ...r, ownerId: m.ownerId }); toast(m.ownerId === meRef.current ? tt('room.you_own_this_room_now') : tt('room.now_owns_the_room', m.name)); announce(tt('room.now_owns_the_room', m.name)); break;
        case 'verify': window.dispatchEvent(new Event('op:verify')); break;  // a confirmed address is required from now on
        case 'ping-point': { const k = Math.random().toString(36).slice(2); setPings((a) => [...a.slice(-12), { k, x: m.x, y: m.y, name: m.name, color: m.color }]); setTimeout(() => setPings((a) => a.filter((p) => p.k !== k)), 2200); break; }
        case 'q-played': toast(tt('room.opened_one_from_the_queue', m.name), { description: m.url }); break;
        case 'usage': { const left = hours(m.left); if (m.level >= 4) break;  // the browser closes and says why
          toast(m.level >= 3 ? tt('room.browser_time_is_running_out', left) : tt('room.of_this_months_browser_time', m.level === 2 ? 95 : 80), { id: 'usage', description: youRef.current?.isOwner ? (saleRef.current ? tt('room.when_it_runs_out_the') : tt('room.when_it_runs_out_plain')) : tt('room.the_time_comes_from_the') }); break; }
        case 'expiry': setExpiry((cur) => m.kind ? { kind: m.kind, at: m.at } : m.only && cur && cur.kind !== m.only ? cur : null); break;
        case '_decoder-failed': toast.error(tt('room.cant_decode_the_video'), { description: tt('room.your_browser_couldnt_decode_this') }); break;
        case 'presence': setMembers(m.members); break;
        case 'session': setSession(m); break;
        case 'ready-state': setReady(m.state); break;
        case 'ready-remind': setRemind({ id: m.id, at: m.to?.includes(auth?.user.id) ? Date.now() : 0 }); break;  // at=0: not for me, just marks it sent
        case 'chat-ack': setPending((p) => p.filter((x) => x.cid !== m.cid)); break;
        case 'chat-reject': setPending((p) => p.map((x) => (x.cid === m.cid ? { ...x, state: 'failed', reason: m.reason } : x))); break;
        case 'chat': if (m.msg.cid) setPending((p) => p.filter((x) => x.cid !== m.msg.cid)); if (msgsRef.current.some((x) => x.id === m.msg.id)) break; setMsgs((x) => (x.some((y) => y.id === m.msg.id) ? x : [...x.slice(-199), m.msg])); if (m.msg.userId !== meRef.current) { setUnread((u) => u + 1); } break;
        case 'title': setTitle(m.title); break;
        case 'knock': if (youRef.current?.isMod && m.user?.id !== meRef.current) showKnock(id, m.user); break;
        case 'knock-done': toast.dismiss(`knock-${m.uid}`); break;
        case 'control-request': announce(tt('room.wants_control', m.name)); {
          const me = youRef.current; if (!me?.isMod || m.id === me.id) break;
          toast(tt('room.wants_control', m.name), { duration: 15000, action: { label: tt('room.give_control_2'), onClick: () => client.send({ t: 'hand', to: m.id }) } });
          break;
        }
        case 'busy': break;
        case 'holder': break;  // who holds the seat shows on the avatars; no toast
        case 'night': setNight(m.night); if (m.by && m.night) { const text = tt('night.planned_by', m.by); toast(text, { id: 'night', description: m.night.title }); announce(text); } break;
        case 'sound': { const face = soundFace(m.s); if (!face) break; const k = Math.random().toString(36).slice(2); setFloats((f) => [...f.slice(-24), { k, e: face, x: m.x, name: `${m.name} · ${soundName(m.s)}` }]); setTimeout(() => setFloats((f) => f.filter((y) => y.k !== k)), 2600);
          if (soundsOn() && !loud.current.muted) playSound(m.s, loud.current.vol); break; }
        case 'sound-no': toast(tt('sound.a_little_slower'), { id: 'sound' }); break;
        case 'react': { const k = Math.random().toString(36).slice(2); setFloats((f) => [...f.slice(-24), { k, e: m.e, x: m.x, name: m.name }]); setTimeout(() => setFloats((f) => f.filter((y) => y.k !== k)), 2600); break; }
        case 'driver': driverAt.current = Date.now(); setDriver(m.id); break;
        case 'room': setRoom((r: any) => ({ ...r, ...m.room })); break;
        case 'you': setYou((y: any) => ({ ...y, canControl: m.canControl, ...(typeof m.isMod === 'boolean' ? { isMod: m.isMod } : {}), ...(typeof m.isOwner === 'boolean' ? { isOwner: m.isOwner } : {}) })); setAsked(false); break;
        case 'clipboard': navigator.clipboard.writeText(m.text).then(() => toast.success(tt('room.remote_clipboard_copied')), () => toast(tt('room.remote_clipboard'), { description: m.text.slice(0, 200) })); break;
        case 'kicked': toast.error(tt('room.you_were_removed_from_the')); exit(); break;
        case 'denied': break;
        case 'error': toast.error(m.error); break;
        // Engine errors are internal (GStreamer, X display): the room recovers by itself, so say that once, in words.
        case 'stream-error': toast.loading(tt('room.reconnecting_the_stream'), { id: 'stream-recover', description: tt('room.the_browser_and_your_session'), duration: 8000 }); break;
        case 'stream': toast.dismiss('stream-recover'); break;
        case 'chat-pin': setPin(m.pin); break;
        case 'chat-del': setGone((g) => new Set(g).add(m.id)); setMsgs((x) => x.map((y) => (y.id === m.id ? { ...y, body: '', media: null, deletedAt: new Date().toISOString() } : y))); break;
        case 'break': setBrk(m.brk ? { ...m.brk, skew: (m.now ?? Date.now()) - Date.now() } : null); if (m.extended) toast(tt('room.added_2_min_to_the', m.brk.extendedBy)); else if (m.brk) toast(tt('room.called_a_break', m.brk.by)); else if (m.cancelledBy) toast(tt('room.ended_the_break', m.cancelledBy)); break;
        case 'poll': setPoll((o) => (m.poll ? { ...m.poll, skew: (m.now ?? Date.now()) - Date.now(), mine: o && o.id === m.poll.id ? o.mine : null } : null)); if (m.poll && !m.poll.closed) setPollHidden((h) => (h === m.poll.id ? h : '')); break;
        case 'wheel': setWheel(m.wheel ? { ...m.wheel, skew: (m.now ?? Date.now()) - Date.now() } : null); setWheelHidden(''); break;
        case 'poll-mine': setPoll((o) => (o && o.id === m.id ? { ...o, mine: m.choice } : o)); break;
        case 'q-removed': undoToasts.current.add(toast(tt('room.removed_from_the_queue'), { duration: 5000, onDismiss: (t) => undoToasts.current.delete(t.id), onAutoClose: (t) => undoToasts.current.delete(t.id), action: { label: tt('common.undo'), onClick: () => { if (client.send({ t: 'q-undo', token: m.token }) === false) toast.error(tt('room.no_connection_couldnt_undo')); } } })); break;
        case '_media': if (video.current) { video.current.srcObject = m.stream; video.current.play().catch(() => {}); } break;
        case '_stats': setStats(m.stats); break;
        case '_mode': setMode(m.mode); break;
        case '_fallback': toast(tt('room.switched_to_the_websocket_stream'), { description: m.why }); break;
      }
    });
    return () => { off(); voice.close(); client.close(); };
  }, [client]);
  // The film steps back while someone else in the call speaks, and comes back gently when they stop.
  const loud = useRef({ muted, vol }); loud.current = { muted, vol };
  // The planned time comes while people are already in the room: say so once.
  useEffect(() => { if (!night) return; const left = night.at - Date.now(); if (left <= 0 || left > 2 ** 31 - 1) return; const t = setTimeout(() => { toast(tt('night.starting_now', night.title), { id: 'night', icon: '🍿' }); announce(tt('night.starting_now', night.title)); if (soundsOn() && !loud.current.muted) playSound('drums', loud.current.vol); }, left); return () => clearTimeout(t); }, [night?.at, night?.title]);
  const ducked = vc.phase === 'on' && vc.prefs.duck && [...vc.speaking].some((x) => x !== vc.sid); const duckNow = useRef(1);
  useEffect(() => {
    const put = () => { const v = vol * duckNow.current; if (video.current) { video.current.muted = muted; video.current.volume = v; } client.muted = muted; client.volume = v; client.applyVolume(); };
    const to = ducked ? 0.35 : 1; put(); if (duckNow.current === to) return;
    const t = setInterval(() => { const d = to - duckNow.current; duckNow.current = Math.abs(d) < 0.02 ? to : duckNow.current + d * (ducked ? 0.35 : 0.12); put(); if (duckNow.current === to) clearInterval(t); }, 30);
    return () => clearInterval(t);
  }, [muted, vol, ducked]);
  useEffect(() => { if (room?.features?.voice === false) voice.leave(); }, [room?.features?.voice]);
  const [fs, setFs] = useState(false); const [fsChat, setFsChatS] = useState(() => localStorage.getItem('ow:fs-chat') !== '0');
  const setFsChat = (v: boolean) => { localStorage.setItem('ow:fs-chat', v ? '1' : '0'); setFsChatS(v); };
  // Theatre: the same calm as fullscreen, inside the window. Only the picture, its bar and the chat on black.
  const [theatre, setTheatreS] = useState(() => localStorage.getItem('ow:theatre') === '1'); const thea = theatre && !fs && !stack;
  const setTheatre = (v: boolean) => { localStorage.setItem('ow:theatre', v ? '1' : '0'); setTheatreS(v); };
  const side = !fs && (panel || stack);  // is the panel beside (or under) the picture
  useEffect(() => () => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); }, []);
  useEffect(() => { const f = () => setFs(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  useEffect(() => { if (!mini && (fs ? fsChat : panel && tab === 'chat')) setUnread(0); }, [panel, tab, msgs[msgs.length - 1]?.id, fs, fsChat, mini]);
  // The chat panel is visible (and not hidden by fullscreen): the overlay would only duplicate it.
  const panelTouched = useRef(false);
  useEffect(() => { if (window.innerWidth > 900) api<any>('/me/preferences').then((p) => p && !panelTouched.current && setPanel(!!p.chatPanelOpen)).catch(() => {}); }, []);
  const playTouched = useRef(false);  /* a change the user made while preferences loaded wins */
  const toggleMute = () => { playTouched.current = true; setMuted((x) => { if (x) setVol((v) => (v > 0 ? v : 0.5)); return !x; }); };
  useEffect(() => { api<any>('/me/preferences').then((p) => { if (playTouched.current) return; setVol(Math.min(100, Math.max(0, p?.defaultVolume ?? 100)) / 100); setMuted(!!p?.startMuted || (p?.defaultVolume ?? 100) === 0); }).catch(() => { if (!playTouched.current) setMuted(false); }); }, []);

  const muteRef = useRef(toggleMute); muteRef.current = toggleMute;
  useEffect(() => putRoom(id, { client, toggleMute: () => muteRef.current() }), [id, client]);
  // Leaving the page while fullscreen: the other page is not a picture.
  useEffect(() => { if (mini) { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); setFs(false); liftKeys(); unlock(); } }, [mini]);

  const canControl = !!you?.canControl;
  const vw = room?.viewW || 1920, vh = room?.viewH || 1080;
  useEffect(() => {
    const r = row.current, st = stage.current; const on = !fs && !compact && !stack && panel;
    if (!r || !st || !on) { setFitW(0); return; }
    // Default: a narrow panel (340 px, 260 on short screens). Dragged: exactly what the user chose.
    // fitW is the panel's width; any width the picture still cannot use stays empty around it (no black bars).
    const min = lowH ? 260 : 340, gap = 24 + 12;
    const fit = () => { const W = r.clientWidth; const cap = Math.max(min, Math.min(720, Math.floor(W * 0.5)));
      setFitW(chatW ? Math.min(cap, Math.max(280, chatW)) : min); };
    const ro = new ResizeObserver(fit); ro.observe(r); ro.observe(st); fit(); return () => ro.disconnect();
  }, [fs, compact, stack, panel, lowH, vw, vh, chatW]);
  const dragChat = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = row.current; if (!r || e.button !== 0) return; e.preventDefault(); const el = e.currentTarget; el.setPointerCapture(e.pointerId); let last = fitW;
    const move = (ev: PointerEvent) => { const W = r.getBoundingClientRect(); last = Math.round(Math.min(Math.max(280, W.right - 12 - ev.clientX), Math.min(720, W.width * 0.5))); setChatW(last); };
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); document.body.style.cursor = ''; localStorage.setItem('ow:chatW', String(last)); };
    document.body.style.cursor = 'col-resize'; el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  };

  // ---- input: coordinates normalised to the browser viewport; only sent with the control permission ----
  // Map to the picture itself, not the surface box: when the stage is narrower than the stream's aspect the surface keeps
  // its full height and the video is letterboxed inside it (object-contain), so the bars must be left out.
  const pos = (e: { clientX: number; clientY: number }) => {
    const r = surface.current!.getBoundingClientRect(); const k = Math.min(r.width / vw, r.height / vh); const w = vw * k, h = vh * k;
    const left = r.left + (r.width - w) / 2, top = r.top + (r.height - h) / 2;
    return { x: Math.min(1, Math.max(0, (e.clientX - left) / w)), y: Math.min(1, Math.max(0, (e.clientY - top) / h)) };
  };
  const lastMove = useRef(0);
  const touch = useRef<{ id: number; x: number; y: number; t: number; moved: boolean; timer?: number } | null>(null);
  const cancelTouch = () => { if (touch.current) clearTimeout(touch.current.timer); touch.current = null; pad.cancel(); };
  // Trackpad mode (touch screens): remembered per device.
  const [padOn, setPadOn] = useState(() => { try { return localStorage.getItem('ow:trackpad') === '1'; } catch { return false; } });
  const cursorEl = useRef<HTMLDivElement>(null);
  const pad = useMemo(() => new Trackpad(
    (type, at, button = 0, dx = 0, dy = 0) => client.send({ t: 'input', kind: 'mouse', type, ...at, button, dx, dy }),
    () => surface.current?.getBoundingClientRect() ?? new DOMRect(),
    (c) => { if (cursorEl.current) { cursorEl.current.style.left = `${c.x * 100}%`; cursorEl.current.style.top = `${c.y * 100}%`; } }), [client]);
  const isTouch = typeof window !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  const padTab = stack || (isTouch && compact && panel), padMode = padOn && (fs || !padTab);
  const togglePad = () => { cancelTouch(); setPadOn((v) => { const n = !v; try { localStorage.setItem('ow:trackpad', n ? '1' : '0'); } catch {} return n; }); };
  /** Recipient: a lasting accept/decline toast (also re-shown after a reload). Owner: a short confirmation. */
  const showOffer = (m: { id?: string; to: string; from: string; fromName?: string; until?: number }) => {
    if (m.to === meRef.current) toast(tt('room.wants_to_make_you_the', m.fromName ?? tt('common.room_owner')), { id: 'xfer', duration: Math.max(5000, (m.until ?? Date.now() + 300_000) - Date.now()),
      description: tt('room.if_you_accept_the_room'),
      action: { label: tt('common.accept'), onClick: () => api(`/rooms/${id}/transfer/accept?offer=${m.id}`, { method: 'POST' }).catch((e) => toast.error(e.message)) },
      cancel: { label: tt('common.decline'), onClick: () => api(`/rooms/${id}/transfer/decline?offer=${m.id}`, { method: 'POST' }).catch(() => {}) } });
    else if (m.from === meRef.current) toast(tt('room.transfer_offer_sent'), { description: tt('room.it_expires_if_not_accepted') });
  };
  const pinging = useRef(false);
  // A ping gesture ends wherever the button comes up (or is cancelled), even outside the stream.
  useEffect(() => { const end = () => { pinging.current = false; };
    const blur = () => { end(); cancelTouch(); }; window.addEventListener('blur', blur); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end); window.addEventListener('blur', end); return () => { window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); window.removeEventListener('blur', end); window.removeEventListener('blur', blur); }; }, []);
  // Locked mouse: it cannot leave the picture, and the remote browser gets how far it moved instead of where it is. That is what
  // games and 3D pages need. The stream shows the remote pointer itself; pad.cursor follows along for pings and for the way back.
  const [locked, setLocked] = useState(false); const lockedRef = useRef(false); const drift = useRef({ x: 0, y: 0, t: 0 });
  const canLock = !isTouch && typeof document !== 'undefined' && 'requestPointerLock' in document.documentElement;
  const unlock = () => { if (document.pointerLockElement) document.exitPointerLock(); };
  const flushMove = () => { const d = drift.current; clearTimeout(d.t); d.t = 0; const rx = Math.trunc(d.x), ry = Math.trunc(d.y); if (!rx && !ry) return; d.x -= rx; d.y -= ry; lastMove.current = performance.now();
    pad.place({ x: Math.min(1, Math.max(0, pad.cursor.x + rx / vw)), y: Math.min(1, Math.max(0, pad.cursor.y + ry / vh)) }); client.send({ t: 'input', kind: 'mouse', type: 'move', rel: true, rx, ry, ...pad.cursor }); };
  const toggleLock = async () => { if (document.pointerLockElement) return unlock(); if (!canControl || !canLock || stats.state !== 'live' || lens) return;
    try { surface.current?.focus(); await surface.current?.requestPointerLock(); } catch { toast.error(tt('room.couldnt_lock_the_mouse')); } };
  useEffect(() => { const f = () => { const on = !!surface.current && document.pointerLockElement === surface.current; lockedRef.current = on; setLocked(on); clearTimeout(drift.current.t); drift.current = { x: 0, y: 0, t: 0 }; if (on) setBarUp(false); else for (const button of buttons.current) client.send({ t: 'input', kind: 'mouse', type: 'up', button, rel: true, rx: 0, ry: 0, ...pad.cursor }); buttons.current.clear(); };
    document.addEventListener('pointerlockchange', f); return () => { document.removeEventListener('pointerlockchange', f); unlock(); }; }, [client, pad]);
  const buttons = useRef(new Set<number>());  // held while locked: Esc must not leave one pressed on the remote side
  const onLocked = (type: 'down' | 'up' | 'move', e: React.PointerEvent) => {
    // A second button pressed while one is held arrives as a move that names its button.
    if (type === 'move' && e.button >= 0) type = e.buttons & (e.button === 1 ? 4 : e.button === 2 ? 2 : 1) ? 'down' : 'up';
    if (type === 'move') { const r = surface.current!.getBoundingClientRect(), k = Math.min(r.width / vw, r.height / vh) || 1, d = drift.current; d.x += e.movementX / k; d.y += e.movementY / k;
      if (performance.now() - lastMove.current >= 12) flushMove(); else d.t ||= window.setTimeout(flushMove, 12); return; }
    flushMove(); if (type === 'down' && e.altKey && e.button === 0) { if (room?.features?.pointer !== false) client.send({ t: 'ping-point', ...pad.cursor }); return; }
    if (type === 'down') buttons.current.add(e.button); else if (!buttons.current.delete(e.button)) return;
    client.send({ t: 'input', kind: 'mouse', type, button: e.button, rel: true, rx: 0, ry: 0, ...pad.cursor });
  };
  const onPointer = (type: 'down' | 'up' | 'move') => (e: React.PointerEvent) => {
    if (lockedRef.current) return onLocked(type, e);
    const p = pos(e); const now = performance.now();
    // Viewers point with a click; drivers with Alt+click. Either way it is a ping, not input.
    // The whole gesture is consumed: neither the press nor its release reaches the remote browser.
    if (type === 'down' && (!canControl || e.altKey) && e.button === 0) { if (room?.features?.pointer === false) return; pinging.current = true; client.send({ t: 'ping-point', x: p.x, y: p.y }); return; }
    if (pinging.current) { if (type === 'up') pinging.current = false; return; }
    if (!canControl) return;
    if (e.pointerType === 'touch' && padMode) {
      if (type === 'down') { surface.current?.setPointerCapture(e.pointerId); pad.down(e.pointerId, e.clientX, e.clientY); }
      else if (type === 'move') pad.move(e.pointerId, e.clientX, e.clientY); else pad.up(e.pointerId);
      return;
    }
    pad.place(p);
    if (e.pointerType === 'touch') {  // tap = click, drag = scroll, long press = right click
      if (type === 'down' && touch.current && touch.current.id !== e.pointerId) return;  // one finger drives direct touch
      if (type === 'down') { touch.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: now, moved: false, timer: window.setTimeout(() => { if (touch.current && !touch.current.moved) { client.send({ t: 'input', kind: 'mouse', type: 'move', ...p }); client.send({ t: 'input', kind: 'mouse', type: 'down', button: 2, ...p }); client.send({ t: 'input', kind: 'mouse', type: 'up', button: 2, ...p }); touch.current = null; } }, 550) }; return; }
      const t = touch.current; if (!t || t.id !== e.pointerId) return;
      if (type === 'move') { const dx = t.x - e.clientX, dy = t.y - e.clientY; if (Math.abs(dx) + Math.abs(dy) > 8) { t.moved = true; client.send({ t: 'input', kind: 'mouse', type: 'wheel', ...p, dx: dx * 2, dy: dy * 2 }); t.x = e.clientX; t.y = e.clientY; } return; }
      clearTimeout(t.timer); if (!t.moved) { client.send({ t: 'input', kind: 'mouse', type: 'move', ...p }); client.send({ t: 'input', kind: 'mouse', type: 'down', button: 0, ...p }); client.send({ t: 'input', kind: 'mouse', type: 'up', button: 0, ...p }); }
      touch.current = null; return;
    }
    if (type === 'move' && now - lastMove.current < 12) return; lastMove.current = now;
    if (type === 'down') { surface.current?.focus(); surface.current?.setPointerCapture(e.pointerId); }
    client.send({ t: 'input', kind: 'mouse', type, button: e.button, ...p });
  };
  const onWheel = (e: React.WheelEvent) => { if (!canControl) return; const k = e.deltaMode === 1 ? 40 : 1; client.send({ t: 'input', kind: 'mouse', type: 'wheel', ...(lockedRef.current ? { rel: true, rx: 0, ry: 0, ...pad.cursor } : pos(e)), dx: e.deltaX * k, dy: e.deltaY * k }); };
  useEffect(() => {
    const el = surface.current; if (!el) return;
    const prevent = (e: WheelEvent) => e.preventDefault(); el.addEventListener('wheel', prevent, { passive: false });
    return () => el.removeEventListener('wheel', prevent);
  }, []);
  const held = useRef(new Set<string>()); const altDown = useRef(false);
  /** Lift every key we pressed remotely (blur, Shift+Esc), so nothing stays stuck down on the remote browser. */
  const byCode = useRef<Record<string, string>>({});
  const liftKeys = () => { altDown.current = false; byCode.current = {}; for (const k of held.current) client.send({ t: 'input', kind: 'key', key: k, down: false }); held.current.clear(); };
  const panelBtn = useRef<HTMLButtonElement>(null);
  const releaseCapture = () => { unlock(); liftKeys(); surface.current?.blur(); panelBtn.current?.focus(); announce(tt('room.keyboard_released')); };
  const onKey = (down: boolean) => (e: React.KeyboardEvent) => {
    if (down && e.key === 'Escape' && e.shiftKey) { e.preventDefault(); releaseCapture(); return; }
    if (!canControl) return;
    if (e.nativeEvent.isComposing || e.key === 'Process' || e.key === 'Dead' || e.key === 'Unidentified') return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'v' && !byCode.current[e.code]) return;  // a fresh Ctrl+V: let the paste event carry the local clipboard (a V already held remotely still gets its keyup)
    e.preventDefault();
    // keyup releases whatever this physical key (e.code) pressed, even if Shift changed e.key in between (Ğ → ğ).
    const name = e.key === 'Meta' ? 'Control' : e.key;
    const key = down ? (byCode.current[e.code] ??= name) : (byCode.current[e.code] ?? name);
    if (!down) delete byCode.current[e.code];
    // Alt alone is held back (it is also the ping modifier and opens the remote browser's menu bar); it goes out only with another key.
    if (key === 'Alt') { if (!down && Object.values(byCode.current).includes('Alt')) return; if (!down && held.current.has('Alt')) { held.current.delete('Alt'); client.send({ t: 'input', kind: 'key', key, down: false }); } altDown.current = down; return; }
    if (down && altDown.current && !held.current.has('Alt')) { held.current.add('Alt'); client.send({ t: 'input', kind: 'key', key: 'Alt', down: true }); }
    // Two physical keys can mean one remote key (left/right Shift): press on the first, release after the last.
    const others = Object.entries(byCode.current).some(([c, k]) => c !== e.code && k === key);
    if (down && held.current.has(key) && others) return;
    if (!down && others) return;
    if (down) held.current.add(key); else held.current.delete(key);
    client.send({ t: 'input', kind: 'key', key, down });
    if (down && mod && e.key.toLowerCase() === 'c' && room?.features?.clipboard !== false) setTimeout(() => client.send({ t: 'copy' }), 200);
  };
  // Phone keyboards and IMEs: a hidden text field catches committed text (any language, emoji) and editing keys,
  // and forwards them; the field itself always holds one sentinel char so Backspace still fires on an "empty" field.
  // Chat goes out optimistically: shown at once as sending, replaced by the server's copy (matched by cid),
  // or marked failed (offline, rate limited, no answer in 8 s) with a retry.
  const sendChat = (body: string, retry?: string, replyTo?: Msg, media?: Media) => {
    const cid = retry ?? crypto.randomUUID();  // the message's id (server dedupes retries by it) …
    const att = crypto.randomUUID();           // … and this attempt's: an older attempt's timer cannot fail a newer one
    const fail = (reason: string) => setPending((p) => p.map((x) => (x.cid === cid && x.att === att && x.state === 'sending' ? { ...x, state: 'failed', reason } : x)));
    setPending((p) => [...p.filter((x) => x.cid !== cid), { cid, att, body, media, replyTo, state: 'sending' }]);
    if (!client.send({ t: 'chat', body, cid, replyTo: replyTo?.id, media })) { fail(tt('room.no_connection')); return; }
    setTimeout(() => fail(tt('room.no_reply')), 8000);
  };
  const kbRef = useRef<HTMLTextAreaElement>(null); const [kbOn, setKbOn] = useState(false);
  const closeKb = () => { kbRef.current?.blur(); setKbOn(false); };
  // Must run inside the tap itself or phones refuse to raise their keyboard. The blur first matters: a field that kept focus
  // after the keyboard was swiped away would not bring it back.
  const openKb = () => { const el = kbRef.current; if (!el) return; el.blur(); el.focus({ preventScroll: true }); el.setSelectionRange(el.value.length, el.value.length); setKbOn(true); };
  // Android's back button hides the keyboard without a blur: notice the room growing back and switch off with it.
  useEffect(() => { const v = window.visualViewport; if (!kbOn || !v) return; let low = v.height;
    const f = () => { if (v.scale > 1.01) return; if (v.height > low + 120) closeKb(); else low = Math.min(low, v.height); };
    v.addEventListener('resize', f); return () => v.removeEventListener('resize', f); }, [kbOn]);
  // Lost control or connection: put the keyboard away so nothing typed goes nowhere.
  useEffect(() => { if (kbOn && (!canControl || stats.state !== 'live')) { kbRef.current?.blur(); setKbOn(false); } }, [canControl, stats.state, kbOn]);
  const kbKey = (k: string) => { client.send({ t: 'input', kind: 'key', key: k, down: true }); client.send({ t: 'input', kind: 'key', key: k, down: false }); };
  const onKbInput = (e: React.FormEvent<HTMLTextAreaElement>) => {
    const ev = e.nativeEvent as InputEvent; const el = e.currentTarget;
    if (ev.isComposing) return;  // wait for the composition to commit
    // Some keyboards (Android/Gboard) follow compositionend with a non-composing insert of the same text: drop it once.
    const jc = justComposed.current; justComposed.current = null;  // only the very next input can be the echo
    if (jc && Date.now() - jc.at < 120 && ev.inputType === 'insertText' && ev.data === jc.text) { e.currentTarget.value = '\u200b'; return; }
    if (ev.inputType === 'deleteContentBackward') kbKey('Backspace');
    else if (ev.inputType === 'insertLineBreak' || ev.inputType === 'insertParagraph') kbKey('Enter');
    else { const t = el.value.replace(/^\u200b/, ''); if (t) client.send({ t: 'text', text: t }); }
    el.value = '\u200b';
  };
  const justComposed = useRef<{ text: string; at: number } | null>(null);
  const onKbCompositionEnd = (e: React.CompositionEvent<HTMLTextAreaElement>) => { if (e.data) { client.send({ t: 'text', text: e.data }); justComposed.current = { text: e.data, at: Date.now() }; } e.currentTarget.value = '\u200b'; };
  const onPaste = (e: React.ClipboardEvent) => { if (!canControl) return; e.preventDefault(); if (room?.features?.clipboard === false) return; const t = e.clipboardData.getData('text/plain'); if (t) client.send({ t: 'paste', text: t }); };
  const patchRoom = async (p: object) => { try { await api(`/rooms/${id}`, { method: 'PATCH', json: p }); return true; } catch (e) { toast.error((e as Error).message); return false; } };

  // Picture-in-picture: the WebRTC <video> directly; the WebSocket canvas through a captured stream in a hidden <video>.
  const pipVideo = useRef<HTMLVideoElement | null>(null); const [pip, setPip] = useState(false);
  const canPip = typeof document !== 'undefined' && 'pictureInPictureEnabled' in document && document.pictureInPictureEnabled;
  const stopPip = () => {
    if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
    const v = pipVideo.current; if (v) { (v.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop()); v.srcObject = null; }
    setPip(false);
  };
  const togglePip = async () => {
    try {
      if (document.pictureInPictureElement) { stopPip(); return; }
      let v = video.current;
      if (mode === 'ws') {
        if (!canvas.current) return;
        v = pipVideo.current ??= Object.assign(document.createElement('video'), { muted: true, playsInline: true });
        v.srcObject = canvas.current.captureStream(30); await v.play();
      }
      if (!v) return;
      v.addEventListener('leavepictureinpicture', stopPip, { once: true });
      await v.requestPictureInPicture(); setPip(true);
    } catch (e) { stopPip(); toast.error(tt('room.couldnt_open_picture_in_picture'), { description: (e as Error).message }); }
  };
  useEffect(() => stopPip, []);
  // A transport switch or the end of the session takes the PiP source away: close it rather than freeze it.
  useEffect(() => { if (pip) stopPip(); cancelTouch(); }, [mode]);
  useEffect(() => { if (!canControl) cancelTouch(); }, [canControl]);
  useEffect(() => { if (!canControl || stats.state !== 'live' || lens || expiry) unlock(); }, [canControl, stats.state, lens, !!expiry]);  // nothing to steer, or something to answer: give the mouse back
  useEffect(() => cancelTouch, []);
  useEffect(() => { if (session.state === 'ended' || session.state === 'error' || session.state === 'recovering') { if (session.state !== 'recovering') stopPip(); setExpiry(null); } }, [session.state]);
  const togglePanel = () => { if (fsRef.current) return setFsChat(!fsChat); panelTouched.current = true; setPanel((x) => !x); };
  const toggleTheatre = () => { if (stack) return; if (fsRef.current) { setTheatre(true); toggleFull(); } else setTheatre(!theatre); };
  const write = () => { setBarUp(true); barLater(2400); setTimeout(() => document.querySelector<HTMLInputElement>('[data-fs-chat] input')?.focus(), 60); };  // the field is out of reach until the controls are up
  const keys = useRef({ togglePanel, toggleTheatre, toggleLock, write }); keys.current = { togglePanel, toggleTheatre, toggleLock, write };
  // One guarded "close browser" for every entry point: confirm, one request at a time, failures reported.
  const closing = useRef(false);
  const closeBrowser = async () => {
    if (closing.current) return false; closing.current = true;  // held from the prompt on: no second confirmation queues up
    try {
    if (!(await confirmAsk({ title: tt('room.close_the_browser'), description: tt('room.the_browser_closes_for_everyone'), confirm: tt('room.close_and_delete'), danger: true }))) return false;
    await api(`/rooms/${id}/session`, { method: 'DELETE' }); toast(tt('room.browser_closed_profile_deleted')); return true;
    } catch (e) { toast.error((e as Error).message || tt('room.couldnt_close_the_browser')); return false; } finally { closing.current = false; }
  };
  // Ambient light: sample the live picture (WebRTC video or the WebSocket canvas) a few times a second, ease towards it,
  // pull bright areas down (a white page should glow softly, not light the room) and shape it with the mask.
  const ambBoxRef = useRef<AmbBox | null>(null); ambBoxRef.current = ambBox;
  useEffect(() => {
    if (!amb) return;
    const tiny = document.createElement('canvas'); tiny.width = AMB_W; tiny.height = AMB_H; const tc = tiny.getContext('2d', { willReadFrequently: true });
    const out = document.createElement('canvas'); out.width = AMB_W; out.height = AMB_H; const oc = out.getContext('2d');
    const acc = new Float32Array(AMB_W * AMB_H * 3); let primed = false, maskFor: AmbBox | null = null, mask = new Float32Array(0);
    const t = setInterval(() => {
      if (miniRef.current || document.hidden) return; const c = ambient.current?.getContext('2d'); const b = ambBoxRef.current; if (!c || !tc || !oc || !b) return;
      const src = mode === 'ws' ? canvas.current : video.current;
      if (!src || (src instanceof HTMLVideoElement && (src.readyState < 2 || !src.videoWidth))) return;
      if (maskFor !== b) { mask = ambMask(b); maskFor = b; }
      try { tc.drawImage(src, 0, 0, AMB_W, AMB_H); } catch { return; }
      const px = tc.getImageData(0, 0, AMB_W, AMB_H), d = px.data;
      for (let k = 0, n = AMB_W * AMB_H; k < n; k++) {
        let r = d[k * 4] / 255, g = d[k * 4 + 1] / 255, bl = d[k * 4 + 2] / 255;
        const L = 0.2126 * r + 0.7152 * g + 0.0722 * bl;
        const T = L < 0.35 ? L : 0.35 + (L - 0.35) * 0.25;  // highlights squeezed hard: white ends near 0.5
        const sc = L > 0.001 ? T / L : 1; r *= sc; g *= sc; bl *= sc;
        const gray = T; r = gray + (r - gray) * 1.35; g = gray + (g - gray) * 1.35; bl = gray + (bl - gray) * 1.35;  // a little more colour
        const e = primed ? 0.35 : 1; acc[k * 3] += (r - acc[k * 3]) * e; acc[k * 3 + 1] += (g - acc[k * 3 + 1]) * e; acc[k * 3 + 2] += (bl - acc[k * 3 + 2]) * e;
        d[k * 4] = acc[k * 3] * 255; d[k * 4 + 1] = acc[k * 3 + 1] * 255; d[k * 4 + 2] = acc[k * 3 + 2] * 255; d[k * 4 + 3] = mask[k] * 255;
      }
      primed = true; oc.putImageData(px, 0, 0);
      c.clearRect(0, 0, AMB_W, AMB_H); c.filter = 'blur(1.5px)'; c.drawImage(out, 0, 0); c.filter = 'none';  // softens the steps the stretch would show
    }, 250);
    return () => clearInterval(t);
  }, [mode, amb]);
  // The page itself goes fullscreen, not the picture: menus, dialogs and toasts live in <body> and must show too.
  // iPhones have no element fullscreen: there the room just fills the window.
  const fsRef = useRef(fs); fsRef.current = fs;
  const toggleFull = () => { if (document.fullscreenElement) return void document.exitFullscreen(); if (fsRef.current) return setFs(false);
    const el = document.documentElement; if (!el.requestFullscreen) return setFs(true); el.requestFullscreen().catch(() => setFs(true)); };
  const [keysOpen, setKeysOpen] = useState(false);
  const [tour, setTour] = useState(false); const tourChecked = useRef(false); const [tourRetry, setTourRetry] = useState(0);  // a dialog was open: look again shortly
  // First visit: start the tour once the picture is actually live, so every anchor is on screen.
  useEffect(() => { if (!mini && !tourChecked.current && you?.id && stats.state === 'live') { tourChecked.current = true; if (!tourDone(you.id)) { const t = setTimeout(() => { if (tourDone(you.id)) return; if (!document.querySelector('[role="dialog"]')) setTour(true); else { tourChecked.current = false; setTourRetry((n) => n + 1); } }, 800); return () => { clearTimeout(t); tourChecked.current = false; }; } } }, [you?.id, stats.state, tourRetry, mini]);
  const [said, setSaid] = useState(''); const announce = (t: string) => setSaid((p) => (p === t ? t + '\u00a0' : t));
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target instanceof Element ? e.target : null;
      if (miniRef.current || e.repeat || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (t && (t === surface.current || t.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]'))) return;
      const k = e.key.toLowerCase();
      if (e.key === '?' || (e.shiftKey && e.code === 'Slash')) setKeysOpen(true); else if (k === 'p') keys.current.togglePanel(); else if (k === 'c') keys.current.toggleTheatre(); else if (k === 'l') void keys.current.toggleLock(); else if (k === 'enter' && fsRef.current && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); keys.current.write(); } else if (k === 'm') toggleMute(); else if (k === 'f') toggleFull(); else if (k === 'z') setLens((v) => !v && liveRef.current); else if (k === 't' && voice.state.phase === 'on') { if (voice.state.prefs.ptt && voice.state.mic) voice.talk(true); else void voice.toggleMic(); } else return;
      e.preventDefault();
    };
    const up = (e: KeyboardEvent) => { if (e.key.toLowerCase() === 't') voice.talk(false); }, blur = () => voice.talk(false);
    window.addEventListener('keydown', h); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', h); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, [voice]);
  // Screen-reader announcements: who drives, expiry, control requests — each once, not every heartbeat.
  const lastDriver = useRef<string | null>(null);
  useEffect(() => { if (driver && driver !== lastDriver.current) { lastDriver.current = driver; const m = members.find((x) => x.id === driver); if (m) announce(m.id === you?.id ? tt('room.you_have_control') : tt('room.is_using_the_browser', m.name)); } }, [driver]);
  useEffect(() => { if (expiry) announce(expiry.kind === 'idle' ? tt('room.the_browser_closes_in_two') : tt('room.the_session_is_about_to')); }, [expiry?.kind, expiry?.at]);
  // One overlay, derived from the browser's lifecycle (server) and our own connection (client). Ordered by priority.
  type Status = { key: string; kind: 'wait' | 'reconnect' | 'stop'; title: string; text?: string; action?: 'start' | 'reconnect' | 'reload' | 'ws'; since?: number };
  const ERR: Record<string, [string, string?]> = {
    waiting: [tt('room.the_browser_is_off'), tt('room.it_opens_here_when_the')],
    stream: [tt('room.couldnt_start_the_stream'), tt('room.the_browser_opened_but_the')],
    limit: [tt('room.session_limit_reached'), tt('room.the_room_owner_has_reached')],
    capacity: [tt('room.no_free_browser_right_now'), tt('room.every_browser_slot_on_the')],
    tor: [tt('room.the_internet_connection_isnt_ready'), tt('room.the_shared_browser_is_trying')],
    paused: [tt('common.new_browsers_are_paused_for'), tt('room.once_maintenance_is_over_you')],
    quota: [tt('room.this_months_browser_time_is'), saleRef.current ? tt('room.the_room_owner_has_no') : tt('room.the_room_owner_has_no_plain')],
    gone: [tt('common.this_room_has_ended')],
  };
  const PHASE: Record<string, [string, string]> = {
    worker: [tt('room.preparing_the_session'), tt('room.looking_for_a_free_browser')],
    browser: [tt('room.starting_the_browser'), tt('room.opening_a_brand_new_empty')],
    stream: [tt('room.preparing_the_stream'), tt('room.the_browser_is_open_getting')],
  };
  const status: Status | null =
    stats.state === 'kicked' ? { key: 'kicked', kind: 'stop', title: tt('room.you_were_removed_from_the') }
    : session.state === 'error' ? (session.code === 'gone' ? { key: 'gone', kind: 'stop', title: tt('common.this_room_has_ended') }
      : { key: 'err' + session.code, kind: 'stop', title: ERR[session.code || '']?.[0] ?? tt('room.couldnt_start_the_browser'), text: ERR[session.code || '']?.[1] ?? say(session.reason ?? ''), action: 'start' })
    : session.state === 'ended' || stats.state === 'ended' ? { key: 'ended', kind: 'stop', title: session.reason === 'room ended' ? tt('common.this_room_has_ended') : tt('common.the_browser_closed'), text: REASONS[session.reason || ''] || session.reason, action: session.reason === 'room ended' ? undefined : 'start' }
    : stats.state === 'reconnecting' ? { key: 'reconnecting', kind: 'reconnect', title: tt('room.connection_lost'), text: tt('room.reconnecting_to_the_room_automatically'), action: 'reconnect' }
    : session.state === 'recovering' ? { key: 'recovering', kind: 'reconnect', title: tt('common.restarting_the_browser'), text: tt('room.the_browser_closed_unexpectedly_its') }
    : stats.state === 'failed' ? { key: 'failed', kind: 'stop', title: tt('room.cant_decode_the_video'), text: tt('room.your_browser_couldnt_decode_this'), action: 'reload' }
    : stats.state === 'live' ? null
    : session.state === 'starting' ? { key: 'p' + (session.phase || ''), kind: 'wait', title: PHASE[session.phase || '']?.[0] ?? tt('room.preparing_the_session'), text: PHASE[session.phase || '']?.[1] ?? tt('room.checking_on_the_browser'), since: session.since }
    : stats.state === 'connecting' ? { key: 'connecting', kind: 'wait', title: tt('room.connecting_to_the_room'), text: tt('room.contacting_the_server'), action: 'reconnect' }
    : { key: 'neg' + stats.mode, kind: 'wait', title: stats.mode === 'ws' ? tt('room.trying_another_connection') : tt('room.connecting_to_the_stream'), text: stats.mode === 'ws' ? tt('room.waiting_for_the_first_picture') : tt('room.setting_up_picture_and_sound'), action: stats.mode === 'ws' ? 'reconnect' : 'ws' };
  useEffect(() => putRoom(id, { name: room?.name, state: !status ? 'live' : status.kind === 'stop' ? 'stop' : 'wait', label: status?.title, muted: muted || vol === 0, unread, ratio: vw / vh, people: members }), [id, room?.name, status?.key, muted, vol, unread, vw, vh, members]);
  // Elapsed time in the current overlay state: server's phase start when known, else when we entered it.
  const [stSince, setStSince] = useState<{ key: string; at: number }>({ key: '', at: Date.now() });
  if (status && stSince.key !== status.key) setStSince({ key: status.key, at: status.since ?? Date.now() });
  const [, secTick] = useState(0);
  useEffect(() => { if (!status || status.kind === 'stop') return; const t = setInterval(() => secTick((x) => x + 1), 1000); return () => clearInterval(t); }, [status?.key]);
  const elapsed = status ? Math.max(0, Math.floor((Date.now() - stSince.at) / 1000)) : 0;
  // Optimistic first: the server's own events (phases, running, error) arrive while the request is open and must win.
  const startAgain = () => { setSession({ state: 'starting', phase: 'worker', since: Date.now() }); api(`/rooms/${id}/session`, { method: 'POST' }).catch(() => {}); };
  const runAction = (a?: Status['action']) => a === 'start' ? startAgain() : a === 'reconnect' ? client.reconnectNow() : a === 'ws' ? client.setMode('ws') : location.reload();
  const ACTION: Record<string, string> = { start: tt('room.open_the_browser_again'), reconnect: tt('room.connect_now'), reload: tt('room.reload_page'), ws: tt('room.try_websocket') };

  const slim = phone && (vc.phase === 'on' || fs);  // a phone's bar has no room for words beside the call's buttons, nor has the floating one
  const driverMember = driver ? members.find((m) => m.id === driver) : null;
  const mod = !!you?.isMod;
  const newCircuit = () => api(`/rooms/${id}/circuit`, { method: 'POST' }).catch((e) => toast.error(e.message));
  // Phones get the touchpad as a tab under the picture; the bar's switch is only needed where that tab isn't (fullscreen, big tablets).
  // What the admin switched off for every room; anything not mentioned is on.
  const ft = room?.features ?? {}; const feat = (k: string) => ft[k] !== false;
  // Nothing left but people: the panel falls through to the list of who is here.
  useEffect(() => { if (room && !(tab === 'control' ? padTab : ft[tab] !== false)) setTab((['chat', 'queue'] as const).find((t) => feat(t)) ?? ('people' as any)); }, [tab, padTab, room?.features]);
  const tight = stack && vvh > 0 && vvh < 520, typing = tight && !kbOn && tab !== 'control';  /* phone keyboard up for the chat: give the messages the room */
  const iconBtn = cn('grid size-10 shrink-0 place-items-center rounded-full text-[var(--muted)] hover:bg-[var(--soft)] hover:text-[var(--fg)] transition-colors duration-150 disabled:opacity-40 disabled:hover:bg-transparent sm:size-9', stack && 'size-11 sm:size-11', fs && 'size-11 text-white hover:bg-white/20 hover:text-white sm:size-11 [&>svg]:size-[26px]', phone && fs && 'size-10 [&>svg]:size-6');

  // Avatar = seat. Mods: someone else's avatar gives them control (or takes it back if they hold it); your own toggles it.
  const seat = (m: (typeof members)[number]) => { if (!mod) return; if (m.id === you?.id) client.send({ t: 'hand', to: m.canControl ? null : m.id }); else client.send({ t: 'hand', to: m.canControl ? you?.id : m.id }); };
  const seatTitle = (m: (typeof members)[number]) => `${m.name}${m.id === room?.ownerId ? tt('room.room_owner') : ''}${m.canControl ? tt('room.has_control') : ''}${mod ? (m.id === you?.id ? (m.canControl ? tt('room.click_to_let_go_of') : tt('room.click_to_take_control')) : m.canControl ? tt('room.click_to_take_control_back') : tt('room.click_to_give_control')) : ''}`;
  // Streaming-platform style: the title, controls and header sit over the picture and fade away when the mouse rests.
  // While you hold the remote the overlay would cover the page you're using: only the top strip and the bottom quarter bring it back.
  // Fullscreen: the bar floats over the picture like a video player's. Watching, any move of the mouse brings it up. Holding the
  // remote, only the bottom edge does, so it never covers the page you are using; a short line shows where to go. An open menu keeps it.
  const [barUp, setBarUp] = useState(false); const barT = useRef<ReturnType<typeof setTimeout>>(undefined); const barY = useRef(999); const barRef = useRef(false); barRef.current = barUp;
  const barLater = (ms: number) => { clearTimeout(barT.current); barT.current = setTimeout(() => { if (barY.current < 88 || document.querySelector('[data-tour="bar"] :focus-visible, [data-fs-chat] input:focus') || document.querySelector('[data-radix-popper-content-wrapper], [role="dialog"]')) barLater(1000); else setBarUp(false); }, ms); };
  const [near, setNear] = useState(false); const nearT = useRef(0);
  const fsWake = (e: React.PointerEvent) => { if (!fs || lockedRef.current) return;
    if ((e.target as Element).closest?.('[data-fs-chat]')) { barY.current = 999; setBarUp(true); barLater(2400); return; }
    if (canControl) { setNear(true); clearTimeout(nearT.current); nearT.current = window.setTimeout(() => setNear(false), 1800); }
    const y = window.innerHeight - e.clientY; const touch = e.pointerType !== 'mouse'; barY.current = touch ? 999 : y;
    if (y > 110) { const a = document.activeElement; if (a instanceof HTMLElement && a.closest('[data-tour="bar"]')) a.blur(); }
    if (y < (barRef.current ? 110 : canControl ? (touch ? 56 : 28) : 9999)) { setBarUp(true); barLater(touch ? 3500 : canControl ? 1200 : 2400); } else if (barRef.current && !touch) barLater(350); };
  useEffect(() => { if (!fs) return; barY.current = 999; setBarUp(true); barLater(2500); return () => clearTimeout(barT.current); }, [fs]);
  const btnBase = 'inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-5 text-[15px] font-semibold transition-[background-color,transform,opacity] duration-150 active:scale-[.98] disabled:opacity-50';
  const btnPrimary = cn(btnBase, 'bg-brand text-[#06141d] hover:bg-[#7fb6dc]'); const btnSecondary = cn(btnBase, 'bg-brand/15 text-[#9cc8e6] hover:bg-brand/25');
  // Layers over the picture (connecting/ended status, floating reactions) take the picture's box and corners, not the stage's.
  const overBox: React.CSSProperties = surfW ? { width: surfW, aspectRatio: `${vw} / ${vh}`, maxHeight: '100%', left: '50%', top: '50%', transform: 'translate(-50%, -50%)' } : { inset: 0 };
  const overRound = stack || fs || thea ? 'rounded-none' : 'rounded-[20px]';
  const askControl = () => { client.send({ t: 'control-request' }); setAsked(true); setTimeout(() => setAsked(false), 15000); };
  const tabs = (['chat', 'queue', 'control'] as const).filter((t) => (t === 'control' ? padTab : feat(t)));
  const tabLabel = (t: 'chat' | 'queue' | 'control') => t === 'control' ? [tt('common.control'), null] : t === 'chat' ? [tt('common.chat'), tab !== 'chat' && unread ? unread : null] : [tt('common.queue'), queue.length || null];
  const panelInner = <>
        {!stack && <div className="flex items-center gap-3 px-4 pb-1 pt-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand/20 text-[15px] font-semibold text-brand">{(room?.name || '?').slice(0, 1).toUpperCase()}</span>
          <div className="min-w-0 flex-1"><div className="truncate text-[15px] font-semibold">{room?.name || tt('common.room')}</div><div className="flex items-center gap-1.5 text-[12px] text-[var(--muted)]"><span className="size-2 rounded-full bg-emerald-500" /><span className="shrink-0 whitespace-nowrap">{tt('room.online', members.length)}</span><HomeBadge home={home} /></div></div>
          <InviteDialog roomId={id} isMod={mod} trigger={<button className={iconBtn} title={tt('room.invite')} aria-label={tt('room.invite')}><Glyph name="invite" /></button>} />
          <button className={iconBtn} title={tt('common.room_settings')} aria-label={tt('common.room_settings')} onClick={() => setSetOpen(true)}><Glyph name="settings" /></button>
        </div>}
        <div role="tablist" className="flex gap-5 border-b border-[var(--line)] px-4">
            {tabs.map((t) => { const [label, n] = tabLabel(t); return <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn('relative flex h-11 items-center gap-1.5 text-[14px] font-medium transition-colors', tab === t ? 'text-[var(--fg)]' : 'text-[var(--muted)] hover:text-[var(--fg)]')}>
              {label}{n != null && <span className={cn('font-mono text-[11px] tabular-nums', t === 'chat' ? 'text-brand' : 'text-[var(--muted)]')}>{n}</span>}
              {tab === t && <motion.span layoutId="panel-tab" transition={{ type: 'spring', bounce: 0.15, duration: 0.35 }} className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-brand" />}</button>; })}
          </div>
        {tab !== 'control' && !(stack && typing) && night && feat('nights') && <div className="shrink-0 px-3 pt-3"><Ticket key={night.at} night={night} roomId={id!} me={auth?.user.id} mod={mod} onChange={setNight} onEdit={() => setNightOpen(true)} foldable /></div>}
        {tab === 'control' ? (canControl ? <Touchpad pad={pad} live={stats.state === 'live'} tight={tight} keys={kbOn} onKeyboard={isTouch ? openKb : undefined} />
          : <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 text-center"><p className="max-w-[30ch] text-[15px] text-[var(--muted)]">{driverMember?.canControl && driverMember.id !== you?.id ? tt('room.has_control_right_now', driverMember.name) : tt('room.take_control_first_to_use')}</p>
              <button className={cn(btnPrimary, 'h-12')} disabled={!mod && asked} onClick={mod ? () => client.send({ t: 'hand', to: you?.id }) : askControl}><Glyph name="pointer" size={16} />{mod ? tt('room.take_control') : asked ? tt('room.request_sent') : tt('room.ask_for_control')}</button></div>) : tab === 'queue' ? <Queue items={queue} me={auth?.user.id} mod={mod} canPlay={canControl} send={(m) => client.send(m)} /> : tab === 'chat'
          ? <Chat key={`${auth?.user.id}:${id}`} gone={gone} grab={() => grabFrame(mode === 'ws' ? canvas.current : video.current)} canQueue={feat('queue')} act={(m) => client.send(m)} canGo={canControl} pin={pin} mod={mod} onPin={(mid, ttl) => { if (!client.send({ t: 'chat-pin', id: mid, ttl })) toast.error(tt('room.no_connection')); }} roomId={id!} msgs={msgs} faces={faces} pending={pending} me={auth?.user.id} send={sendChat} discard={(cid) => setPending((p) => p.filter((x) => x.cid !== cid))} empty={members.length < 2 && <InviteDialog roomId={id} isMod={mod} trigger={<button className={cn(btnSecondary, 'mt-5')}><Glyph name="invite" size={16} />{tt('room.invite_your_friends')}</button>} />} />
          : <People transfer={feat('transfer')} roomId={id} members={members} you={you} ownerId={room?.ownerId} driver={driver} feed={feed} send={(m) => client.send(m)} />}
      </>;
  const people = useMemo(() => ({ roomId: id, me: you?.id, isMod: !!you?.isMod, isOwner: !!you?.isOwner, ownerId: room?.ownerId, byId: new Map(members.map((m) => [m.id, m])) }), [id, you?.id, you?.isMod, you?.isOwner, room?.ownerId, members]);
  return (<PeopleCtx.Provider value={people}>
    <div style={stack && vvh ? { height: vvh } : undefined} className={cn('room-root relative h-full text-[var(--fg)]', fs || thea ? 'bg-black' : 'bg-[var(--bg)]', 'flex overflow-hidden', stack ? 'flex-col' : 'pr-[env(safe-area-inset-right)]')}>
      {/* header: where you are, how the stream is doing, the room's own actions */}
      {stack && !fs && <header className="flex h-[calc(3.25rem+env(safe-area-inset-top))] shrink-0 items-center gap-1 px-1.5 pt-[env(safe-area-inset-top)]">
        <Link href="/" title={tt('common.rooms')} aria-label={tt('room.back_to_rooms')} className="grid size-11 shrink-0 place-items-center rounded-full text-[var(--muted)] active:bg-white/10"><Icon icon={ArrowLeft01Icon} size={22} /></Link>
        <div className="min-w-0 flex-1"><div className="truncate text-[17px] font-semibold leading-tight">{room?.name || tt('common.room')}</div><div className="flex items-center gap-1.5 text-[12px] text-[var(--muted)]"><span className="size-1.5 rounded-full bg-emerald-500" /><span className="shrink-0 whitespace-nowrap">{tt('room.online', members.length)}</span><HomeBadge home={home} /></div></div>
        <button className="grid size-11 shrink-0 place-items-center rounded-full text-[var(--muted)] active:bg-white/10" title={tt('common.room_settings')} aria-label={tt('common.room_settings')} onClick={() => setSetOpen(true)}><Glyph name="settings" size={22} /></button>
        <InviteDialog roomId={id} isMod={mod} trigger={<button className="grid size-11 shrink-0 place-items-center rounded-full text-[var(--muted)] active:bg-white/10" title={tt('room.invite')} aria-label={tt('room.invite')}><Glyph name="invite" size={22} /></button>} />
      </header>}
      <Sidebar rail short={lowH} className={cn((stack || fs || thea) && 'hidden')}>
        <button className={iconBtn} title={tt('room.quick_tour')} aria-label={tt('room.quick_tour')} onClick={() => setTour(true)}><Glyph name="help" /></button>
        <RoomSettings room={room} you={you} members={members} driver={driver} send={(m) => client.send(m)} closeBrowser={closeBrowser} mode={mode} setMode={(m) => client.setMode(m)} patch={patchRoom} cls={iconBtn} open={setOpen} setOpen={setSetOpen} hideTrigger={phone} />
        <button className={iconBtn} title={tt('common.leave_room')} aria-label={tt('common.leave_room')} onClick={exit}><Glyph name="leave" /></button>
      </Sidebar>
      <div ref={row} onPointerMove={fsWake} onPointerDownCapture={fsWake} onPointerLeave={() => { barY.current = 999; if (fs) barLater(350); }} className={cn('relative', fs ? cn('flex h-full min-h-0 flex-1 bg-black', stack && 'flex-col') : cn('flex min-h-0 flex-1', stack && 'flex-col'))}>
      <div className={cn('relative flex h-full min-w-0 flex-1 flex-col', stack && !fs && 'h-auto flex-none', stack && fs && 'h-auto')}>
        {/* browser */}
        <div className="sr-only" role="status" aria-live="polite">{said}</div>
        {isTouch && canControl && <textarea ref={kbRef} tabIndex={-1} aria-label={tt('room.text_to_type_into_the')} defaultValue={'\u200b'} autoCapitalize="off" autoCorrect="off" spellCheck={false}
          inputMode="text" className="pointer-events-none fixed left-0 top-0 h-px w-px text-[16px] opacity-0" onInput={onKbInput} onCompositionEnd={onKbCompositionEnd}
          onKeyDown={(e) => { if (['Enter', 'Backspace', 'Tab', 'Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) && !e.nativeEvent.isComposing) { e.preventDefault(); kbKey(e.key); } }}
          onBlur={() => setKbOn(false)} />}
        {kbOn && isTouch && canControl && <KeyboardBar onKey={kbKey} onClose={closeKb} />}
        {tour && !mini && you?.id && <RoomTour uid={you.id} mod={mod} touch={isTouch} onClose={() => setTour(false)} />}
        <section className={cn('relative isolate flex min-h-0 flex-1 flex-col', !fs && 'justify-center')}>
          {/* Ambient light (YouTube style): a 32×18 copy of the picture, blended over time so scene cuts fade instead of
              snapping, blurred far past the picture's edges and masked so it fades out instead of ending in a hard line. */}
          <canvas ref={ambient} width={AMB_W} height={AMB_H} aria-hidden style={ambBox ? ambStyle(ambBox) : { display: 'none' }} className={cn('pointer-events-none absolute -z-10 max-sm:hidden transition-opacity duration-1000', amb && stats.state === 'live' ? 'opacity-80' : 'opacity-0')} />
          {/* live browser */}
          <div ref={stage} style={stack && !fs ? { aspectRatio: `${vw} / ${vh}`, maxHeight: vvh ? vvh * (typing || (tight && tab === 'control') ? 0.34 : 0.45) : '45dvh' } : compact && !fs && !thea ? { aspectRatio: `${vw} / ${vh}` } : undefined} className={cn('relative flex min-h-0 flex-1 items-center justify-center overflow-clip [container-type:size]', !fs && !thea && 'mx-3 mt-3', compact && !fs && !thea && 'flex-[0_1_auto] !bg-transparent', stack && !fs && 'w-full flex-none !m-0 !rounded-none !bg-transparent')}>
          <div className="pointer-events-none absolute inset-3 z-30 flex flex-col items-center gap-2">{!!sleep.until && sleep.secs <= 60 && <SleepBanner sleep={sleep} />}  {/* sleep + break + poll stack instead of overlapping */}
            {brk && <BreakBanner key={brk.id} b={brk} mod={mod} onDone={() => setBrk((x) => (x?.id === brk.id ? null : x))} onCancel={() => { if (!client.send({ t: 'break-cancel', id: brk.id })) toast.error(tt('room.no_connection')); }} onExtend={() => { const ok = client.send({ t: 'break-extend', id: brk.id }); if (!ok) toast.error(tt('room.no_connection')); return ok; }} />}
            {poll && pollHidden !== poll.id && Date.now() + (poll.skew ?? 0) - poll.deadline < 60_000 && <PollCard below={!!brk} p={poll} mod={mod} onHide={() => setPollHidden(poll.id)}
            onVote={(i) => { if (!client.send({ t: 'poll-vote', id: poll.id, choice: i })) toast.error(tt('room.no_connection')); }} onClose={() => { if (!client.send({ t: 'poll-close', id: poll.id })) toast.error(tt('room.no_connection')); }} canClose={mod || poll.by === auth?.user.id} />}
            {wheel && wheelHidden !== wheel.id && <WheelCard key={wheel.id} w={wheel} onHide={() => setWheelHidden(wheel.id)} />}
            {poll && pollHidden === poll.id && Date.now() + (poll.skew ?? 0) - poll.deadline < 60_000 && <PollPill p={poll} onOpen={() => setPollHidden('')} />}
          </div>
          {mod && <BreakDialog open={brkOpen} onOpenChange={setBrkOpen} onStart={(mins, autoReady) => { if (!client.send({ t: 'break-start', mins, autoReady })) { toast.error(tt('room.no_connection')); return false; } return true; }} />}
          {mod && <NightDialog open={nightOpen} onOpenChange={setNightOpen} roomId={id!} night={night} onChange={setNight} />}
          <SleepDialog open={sleepOpen} onOpenChange={setSleepOpen} sleep={sleep} />
          {lens && <Magnifier source={lensSrc} onClose={() => setLens(false)} />}
          {mod && <WheelDialog open={wheelOpen} onOpenChange={setWheelOpen} names={members.map((x) => x.name).filter(Boolean)} onSpin={(opts) => { if (!client.send({ t: 'wheel-spin', opts })) { toast.error(tt('room.no_connection')); return false; } return true; }} />}
          {mod && <PollDialog open={pollOpen} onOpenChange={setPollOpen} onCreate={(q, opts, mins) => { if (!client.send({ t: 'poll-create', q, opts, mins })) { toast.error(tt('room.no_connection')); return false; } return true; }} />}
          {ready && <ReadyCheck st={ready} me={auth?.user.id} remind={remind?.id === ready.id ? remind : null} onRemind={() => client.send({ t: 'ready-remind', id: ready.id })} canCancel={mod || ready.by === auth?.user.id} answer={(a) => client.send({ t: 'ready-answer', id: ready.id, a })} cancel={() => client.send({ t: 'ready-cancel', id: ready.id })} />}
            <div ref={surface} data-tour="surface" tabIndex={lens ? -1 : 0} inert={lens || undefined} className={cn('surface-focus relative overflow-hidden rounded-[20px] bg-[var(--stage)] outline-none', (stack || fs || thea) && 'rounded-none', canControl ? 'cursor-default' : fs && !barUp ? 'cursor-none' : 'cursor-crosshair')} style={{ touchAction: 'none', aspectRatio: `${vw} / ${vh}`, flexShrink: 0, width: `min(100cqw, calc(100cqh * ${vw / vh}))` }}  /* always fits: never wider or taller than the stage, so no edge of the browser is cut off */
              onPointerDown={onPointer('down')} onPointerUp={onPointer('up')} onPointerMove={onPointer('move')} onPointerCancel={cancelTouch} onLostPointerCapture={(e) => { if (padMode && e.pointerType === 'touch') pad.up(e.pointerId); }} onWheel={onWheel} onKeyDown={onKey(true)} onKeyUp={onKey(false)} onPaste={onPaste}
              onContextMenu={(e) => e.preventDefault()} onBlur={() => { liftKeys(); cancelTouch(); }}>
              {(padMode || (padTab && tab === 'control')) && canControl && stats.state === 'live' && <div ref={cursorEl} aria-hidden className="pointer-events-none absolute z-20 -translate-x-[3px] -translate-y-[2px]" style={{ left: `${pad.cursor.x * 100}%`, top: `${pad.cursor.y * 100}%` }}><svg width="20" height="20" viewBox="0 0 20 20"><path d="M3 2l13 7-6 1.5L7.5 17z" fill="#4F97C8" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg></div>}
              <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden>{pings.map((p) => <span key={p.k} className="ping-pt absolute" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, ['--c' as any]: p.color }}><i /><i /><b>{p.name}</b></span>)}</div>
              <video ref={video} playsInline autoPlay onPlaying={() => client.markLive()} className={cn('pointer-events-none h-full w-full object-contain', mode === 'ws' && 'hidden')} />
              <canvas ref={canvas} className={cn('pointer-events-none h-full w-full object-contain', mode !== 'ws' && 'hidden')} />
              {smooth && feat('smooth') && !mini && stats.state === 'live' && <SmoothPicture key={mode} client={client} video={video} />}
            </div>
            <div style={overBox} className={cn('pointer-events-none absolute z-20 overflow-hidden', overRound)} aria-hidden>
              {floats.map((f) => <span key={f.k} className="reaction absolute bottom-6 flex flex-col items-center" style={{ left: `${8 + f.x * 84}%` }}>
                <span className="text-4xl drop-shadow-lg">{f.e}</span><span className="mt-1 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-white">{f.name}</span></span>)}
            </div>
            <QualityChip room={room} live={stats.state === 'live' && !status && !fs} isOwner={!!you?.isOwner} ownerName={members.find((m) => m.id === room?.ownerId)?.name} style={overBox} round={overRound} />
            {expiry && !status && createPortal(<div role="alertdialog" aria-modal aria-labelledby="exp-t" className="fixed inset-0 z-[70] grid place-items-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in-0">
              <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#141416] p-7 text-center text-white shadow-2xl animate-in zoom-in-95">
                <div className="mx-auto grid size-12 place-items-center rounded-xl bg-white/5 text-white/70" aria-hidden><Icon icon={expiry.kind === 'idle' ? Moon02Icon : Clock01Icon} size={22} /></div>
                <h2 id="exp-t" className="mt-5 text-xl font-semibold">{expiry.kind === 'idle' ? tt('room.still_here') : tt('room.the_session_is_almost_over')}</h2>
                <p className="mt-2 text-sm text-white/60">{expiry.kind === 'idle' ? tt('room.no_one_has_touched_the') : tt('room.this_session_is_reaching_its')} <b className="tabular-nums text-white">{tt('room.sec', Math.max(0, Math.ceil((expiry.at - Date.now()) / 1000)))}</b>{' '}{tt('room.from_now')}</p>
                {expiry.kind === 'idle'
                  ? <button autoFocus className="mt-6 h-11 w-full rounded-2xl bg-white text-sm font-semibold text-[#09090b] hover:bg-zinc-200" onClick={() => { client.send({ t: 'keepalive' }); setExpiry(null); }}>{tt('room.im_here_carry_on')}</button>
                  : <button autoFocus className="mt-6 h-11 w-full rounded-2xl bg-white text-sm font-semibold text-[#09090b] hover:bg-zinc-200" onClick={() => setExpiry(null)}>{tt('common.ok')}</button>}
              </div>
            </div>, document.body)}
            {status && <div style={overBox} className={cn('absolute grid place-items-center bg-[#09090b]/80 backdrop-blur-sm', overRound)} role="status" aria-live="polite">
              <div className="flex w-[min(90%,360px)] flex-col items-center text-center">
                {status.kind === 'stop'
                  ? <div className="grid h-14 w-14 place-items-center rounded-[18px] border border-white/10 bg-white/5 text-xl font-semibold text-white/70">!</div>
                  : <span className="h-12 w-12 animate-spin rounded-full border-2 border-white/10 border-t-brand motion-reduce:animate-none" />}
                <div className="mt-5 text-lg font-semibold text-white">{status.title}</div>
                {status.text && <p className="mt-1.5 text-sm text-white/55">{status.text}</p>}
                {status.kind !== 'stop' && <p className="mt-3 font-mono text-xs tabular-nums text-white/40">{String(Math.floor(elapsed / 60)).padStart(2, '0')}:{String(elapsed % 60).padStart(2, '0')}{elapsed >= 15 && <span className="ml-2 font-sans">{tt('room.taking_longer_than_expected')}</span>}</p>}
                {status.action && (status.kind === 'stop' || elapsed >= (status.action === 'reconnect' ? 5 : 20)) && (status.action !== 'start' || mod) &&
                  <button className="mt-6 h-10 rounded-[14px] bg-white px-4 text-sm font-medium text-[#09090b] hover:bg-zinc-200" onClick={() => runAction(status.action)}>{ACTION[status.action]}</button>}
                {status.action === 'start' && mod && <p className="mt-2 text-xs text-white/40">{tt('room.if_it_closed_because_no')}</p>}
                {status.kind === 'stop' && <button onClick={exit} className="mt-3 text-sm text-white/50 hover:text-white">{tt('room.back_to_rooms')}</button>}
              </div>
            </div>}
            {video.current?.paused && stats.state === 'live' && mode === 'webrtc' && <div className="pointer-events-none absolute inset-0 z-30 grid place-items-center">
              <button className="pointer-events-auto flex flex-col items-center gap-3 rounded-[28px] bg-black/55 px-8 py-6 text-white shadow-[0_24px_64px_rgba(0,0,0,.45)] ring-1 ring-white/10 backdrop-blur-xl transition-transform duration-150 hover:scale-[1.02] active:scale-[.98] animate-in fade-in-0 zoom-in-95" onClick={() => video.current?.play()}>
                <span className="grid size-16 place-items-center rounded-full bg-brand text-[#06141d] shadow-[0_0_0_8px_rgba(79,151,200,.18)]"><Icon icon={VolumeHighIcon} size={28} /></span>
                <span className="text-[15px] font-semibold">{tt('common.unmute')}</span>
                <span className="-mt-2 text-[12px] text-white/60">{tt('room.your_browser_needs_one_tap')}</span>
              </button></div>}
          </div>

          {/* title card over the picture: live state, room name, who holds the remote, then the actions */}
          <div data-tour="bar" onFocusCapture={() => { if (fs) { setBarUp(true); barLater(1500); } }} style={!fs && !thea && !compact && surfW ? { width: surfW + 10, alignSelf: 'center', transform: 'translateX(5px)', paddingLeft: 0, paddingRight: 0 } : undefined} className={cn('transition-opacity duration-300', fs ? cn('absolute inset-x-0 bottom-0 z-40 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] text-white transition-[opacity,translate] duration-300 max-sm:px-2', barUp ? 'opacity-100' : 'pointer-events-none translate-y-3 opacity-0'): cn('relative z-10 mt-0 flex h-14 shrink-0 items-center gap-4', stack ? cn('mt-0 gap-2 px-2', typing && !fs && 'hidden') : 'px-4 max-sm:flex-wrap'))}>
            <div className={cn('flex items-center gap-2', phone && stack ? 'gap-0' : !stack && 'max-sm:flex-wrap', 'pointer-events-auto min-w-0 flex-1')}>
            {canControl && <button className={cn(btnSecondary, phone && 'mr-1.5 px-3', slim && 'size-10 justify-center !px-0', fs && 'bg-white/15')} title={tt('room.let_go_of_control')} aria-label={tt('room.let_go_of_control')} onClick={() => client.send({ t: 'release-control' })}>{slim ? <Icon icon={Cancel01Icon} size={16} /> : tiny ? tt('room.let_go') : tt('room.let_go_of_control')}</button>}
            {!canControl && mod && <button className={cn(btnPrimary, slim && 'size-10 justify-center !px-0')} title={tt('room.take_control')} aria-label={tt('room.take_control')} onClick={() => client.send({ t: 'hand', to: you?.id })}><Glyph name="pointer" size={16} />{!slim && tt('room.take_control')}</button>}
            {!canControl && !mod && <button className={cn(btnPrimary, slim && 'size-10 justify-center !px-0')} title={tt('room.ask_for_control')} aria-label={asked ? tt('room.requested') : tt('room.ask_for_control')} disabled={asked} onClick={askControl}>
              <Glyph name="pointer" size={16} />{slim ? null : asked ? tt('room.requested') : tt('room.ask_for_control')}</button>}
            {feat('voice') && <VoiceBar voice={voice} cls={iconBtn} small={phone} mod={mod} onMute={(uid) => client.send({ t: 'vc-mute', id: uid })} />}
            {thea && !compact && members.length > 1 && <span className="ml-2 flex min-w-0 items-center gap-1.5">{members.slice(0, 8).map((m) => <button key={m.id} onClick={() => seat(m)} title={seatTitle(m)} aria-label={seatTitle(m)} className={cn('rounded-full transition-shadow', !mod && 'cursor-default', m.canControl && 'shadow-[0_0_0_3px_var(--color-brand)]')}><Face voice={voice} member={m} size={34} /></button>)}</span>}
            <span className="flex-1" />
            {(feat('reactions') || feat('sounds')) && <Reactions send={(m) => client.send(m)} cls={iconBtn} emoji={feat('reactions')} sounds={feat('sounds')} />}
            <button className={cn(iconBtn, 'max-sm:hidden', fs && '-order-2')} title={muted ? tt('room.unmute_m') : tt('room.mute_m')} aria-label={muted ? tt('room.unmute_m') : tt('room.mute_m')} aria-pressed={muted} onClick={toggleMute}><Glyph name={muted || vol === 0 ? 'muted' : vol < 0.5 ? 'volumeLow' : 'volume'} /></button>
            <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : vol} onChange={(e) => { playTouched.current = true; const v = +e.target.value; setVol(v); setMuted(v === 0); }} className={cn('hidden w-20 accent-[var(--color-brand)]', fs && '-order-1 mr-3 w-24 accent-white', stack ? 'sm:block' : 'lg:block')} aria-label={tt('room.sound')} />
            <Pop.Root><Pop.Trigger asChild><button className={cn(iconBtn, 'sm:hidden')} aria-label={tt('room.volume_2', muted || vol === 0 ? tt('room.muted') : percent(Math.round(vol * 100)))} title={tt('room.volume')}><Glyph name={muted || vol === 0 ? 'muted' : vol < 0.5 ? 'volumeLow' : 'volume'} /></button></Pop.Trigger>
              <Pop.Portal><Pop.Content side="top" sideOffset={8} className="z-50 w-56 rounded-xl border border-[var(--line)] bg-[var(--panel)] p-3 data-[state=open]:animate-in data-[state=open]:fade-in-0">
                <div className="mb-2 flex items-center justify-between text-[13px]"><span className="font-medium">{tt('room.volume')}</span><span className="font-mono tabular-nums text-[var(--muted)]">{Math.round((muted ? 0 : vol) * 100)}%</span></div>
                <div className="flex items-center gap-2"><button className={iconBtn} aria-label={muted ? tt('common.unmute') : tt('common.mute')} aria-pressed={muted} onClick={toggleMute}><Glyph name={muted || vol === 0 ? 'muted' : vol < 0.5 ? 'volumeLow' : 'volume'} /></button>
                  <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : vol} aria-label={tt('room.sound')} aria-valuetext={percent(Math.round((muted ? 0 : vol) * 100))} onChange={(e) => { playTouched.current = true; const v = +e.target.value; setVol(v); setMuted(v === 0); }} className="h-8 flex-1 accent-[var(--color-brand)]" /></div>
              </Pop.Content></Pop.Portal></Pop.Root>
            {isTouch && canControl && !(padTab && !fs && tab === 'control') && <button className={cn(iconBtn, kbOn && 'bg-[var(--soft)] text-[var(--fg)]')} title={tt('room.keyboard')} aria-label={tt('room.type_into_the_shared_browser')} disabled={stats.state !== 'live'} aria-pressed={kbOn}
              onPointerDown={(e) => e.preventDefault() /* keep the text field focused: its blur would flip kbOn before this click */}
              onClick={() => { if (kbOn) closeKb(); else openKb(); }}><Glyph name="keyboard" /></button>}
            {isTouch && canControl && !(phone && fs) && (fs || !padTab) && <button className={cn(iconBtn, padOn && 'bg-[var(--soft)] text-[var(--fg)]')} title={tt('room.touchpad')} aria-label={tt('room.touchpad')} aria-pressed={padOn} onClick={togglePad}><Glyph name="touchpad" /></button>}
            <Shortcuts cls={iconBtn} open={keysOpen} setOpen={setKeysOpen} hideTrigger onTour={() => { setKeysOpen(false); setTour(true); }} />
            <More cls={iconBtn} items={[
              { label: tt('room.ambient_light'), icon: SparklesIcon, sw: amb, on: toggleAmb },
              ...(feat('smooth') && canSmooth() ? [{ label: tt('room.smooth_motion'), icon: Film01Icon, sw: smooth, on: () => setSmooth(!smooth) }] : []),
              ...(phone && fs && isTouch && canControl ? [{ label: tt('room.touchpad'), icon: TouchInteraction01Icon, sw: padOn, on: togglePad }] : []),
              ...(compact && !stack ? [{ label: tt('room.theatre_mode'), icon: ClapperboardIcon, sw: theatre, on: toggleTheatre }] : []),
              ...(compact && canLock ? [{ label: tt('room.lock_the_mouse'), icon: CursorInWindowIcon, on: () => void toggleLock(), off: !canControl || stats.state !== 'live' }] : []),
              { label: tt('room.magnifier'), icon: ZoomInAreaIcon, sw: lens, on: () => setLens((v) => !v), off: stats.state !== 'live' },
              ...(canPip ? [{ label: tt('room.picture_in_picture'), icon: PictureInPictureOnIcon, sw: pip, on: togglePip, off: stats.state !== 'live' }] : []),
              { label: tt('room.sleep_timer'), icon: Moon02Icon, val: sleep.until ? tt('common.min', sleep.left) : tt('common.off'), on: () => setSleepOpen(true), sub: [{ label: tt('common.off'), checked: !sleep.until, on: () => sleep.set(null) }, ...[15, 30, 45, 60, 90].map((m) => ({ label: tt('room.minutes', m), on: () => { sleep.set(m); toast.success(tt('room.youll_leave_the_room_in_2', m)); } })), ], custom: { label: tt('common.private'), max: 480, on: (m: number) => { sleep.set(m); if (m > 1) toast.success(tt('room.youll_leave_the_room_in_2', m)); } } },
              { label: tt('room.stream_connection'), icon: Wifi01Icon, val: mode === 'ws' ? 'WebSocket' : 'WebRTC', on: () => {}, sub: [{ label: tt('room.webrtc_recommended'), checked: mode !== 'ws', on: () => client.setMode('webrtc') }, { label: tt('room.websocket_backup'), checked: mode === 'ws', on: () => client.setMode('ws') }] },
              ...(feat('clipboard') ? [{ label: tt('room.copy_remote_clipboard'), icon: Copy01Icon, on: () => client.send({ t: 'copy' }), off: !canControl, sep: true }] : []),
              ...(mod && feat('nights') ? [{ label: night ? tt('night.change_the_plan') : tt('night.plan_a_film_night'), icon: CalendarAdd01Icon, on: () => setNightOpen(true) }] : []),
              ...(mod && feat('polls') ? [{ label: tt('room.start_a_poll'), icon: ChartColumnIcon, on: () => setPollOpen(true) }, { label: tt('room.spin_a_wheel'), icon: LoaderPinwheelIcon, on: () => setWheelOpen(true) }] : []), ...(mod && feat('breaks') ? [{ label: tt('room.start_a_break'), icon: Coffee02Icon, on: () => {}, sub: [2, 5, 10, 15].map((m) => ({ label: tt('room.minutes', m), on: () => { if (!client.send({ t: 'break-start', mins: m, autoReady: false })) toast.error(tt('room.no_connection')); } })), custom: { label: tt('common.private'), max: 30, on: (m: number) => { if (!client.send({ t: 'break-start', mins: m, autoReady: false })) toast.error(tt('room.no_connection')); } } }] : []), ...(home && home.id === you?.id ? [{ label: tt('room.stop_using_my_internet'), icon: Route01Icon, on: () => void api(`/rooms/${id}/home`, { method: 'DELETE' }).catch((e) => toast.error(e.message)), sep: true }] : []), ...(mod && feat('route') && !home ? [{ label: tt('room.refresh_connection'), icon: Route01Icon, on: newCircuit }] : []),
              { label: tt('common.room_settings'), icon: Settings02Icon, on: () => setSetOpen(true), sep: true },
              { label: tt('room.keyboard_shortcuts'), icon: KeyboardIcon, on: () => setKeysOpen(true) },
              { label: tt('room.quick_tour'), icon: HelpCircleIcon, on: () => setTour(true) },
              ...(tiny || phone ? [{ label: tt('room.full_screen'), icon: FullScreenIcon, on: toggleFull }] : []),
              ...(room?.visibility === 'public' ? [{ label: tt('common.report_room'), icon: Flag02Icon, on: () => void reportRoom(id, room?.name), sep: true }] : []),
              { label: tt('common.leave_room'), icon: Logout03Icon, on: exit, sep: room?.visibility !== 'public' },
              ...(mod ? [{ label: tt('room.close_browser'), icon: PowerIcon, danger: true, on: closeBrowser, sep: true }] : []),
            ]} />
            {fs && feat('chat') && <button className={cn(iconBtn, 'relative')} title={fsChat ? tt('room.close_chat') : tt('room.open_chat')} aria-label={fsChat ? tt('room.close_chat') : tt('room.open_chat')} aria-pressed={fsChat} onClick={() => setFsChat(!fsChat)}><Glyph name={fsChat ? 'chat' : 'chatOff'} />{!fsChat && unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand px-1 text-[11px] font-semibold tabular-nums text-[#06141d]">{unread}</span>}</button>}
            {canLock && canControl && <button className={cn(iconBtn, 'max-lg:hidden')} title={tt('room.lock_the_mouse_l')} aria-label={tt('room.lock_the_mouse_l')} aria-pressed={locked} disabled={stats.state !== 'live'} onClick={() => void toggleLock()}><Glyph name="mouseLock" /></button>}
            {!stack && <button className={cn(iconBtn, 'max-lg:hidden', thea && 'bg-[var(--soft)] text-[var(--fg)]')} title={thea ? tt('room.leave_theatre_mode_c') : tt('room.theatre_mode_c')} aria-label={thea ? tt('room.leave_theatre_mode_c') : tt('room.theatre_mode_c')} aria-pressed={thea} onClick={toggleTheatre}><Glyph name={thea ? 'theatreOn' : 'theatre'} /></button>}
            <button className={cn(iconBtn, !fs && 'max-sm:hidden')} title={fs ? tt('room.exit_full_screen_f') : tt('common.full_screen_f')} aria-label={fs ? tt('room.exit_full_screen_f') : tt('common.full_screen_f')} onClick={toggleFull}><Glyph name={fs ? 'fullExit' : 'full'} /></button>
            <button className={cn(btnSecondary, 'relative', fs && 'hidden', stack ? 'hidden' : 'lg:hidden')} ref={panelBtn} title="Panel (P)" aria-expanded={panel} onClick={togglePanel}><Glyph name="chat" size={19} /><span className={'max-lg:hidden'}>{tt('common.chat')}</span>{!panel && unread > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 font-mono text-[11px] text-white">{unread}</span>}</button>
            </div>
          </div>
          {(fs || stack || (lowH && !thea)) && <VoiceStrip voice={voice} over={fs || (lowH && !stack)} />}
          {fs && <div aria-hidden className={cn('pointer-events-none absolute inset-0 z-30 transition-opacity duration-300', barUp ? 'opacity-100' : 'opacity-0')}><span className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/75 via-black/30 to-transparent" /><span className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/85 via-black/45 to-transparent" /></div>}
          {fs && <header className={cn('pointer-events-none absolute inset-x-0 top-0 z-40 flex items-start gap-4 px-6 pt-[max(1.25rem,env(safe-area-inset-top))] text-white transition-[opacity,translate] duration-300 max-sm:px-4', barUp ? 'opacity-100' : '-translate-y-3 opacity-0')}>
            <div className="min-w-0 flex-1 [text-shadow:0_1px_8px_rgba(0,0,0,.6)]"><h2 className="truncate text-[22px] font-bold leading-tight tracking-[-.015em] max-sm:text-[18px]">{room?.name || tt('common.room')}</h2>
              <p className="mt-1 flex items-center gap-2 truncate text-[14px] text-white/80"><span className="size-2 shrink-0 rounded-full bg-emerald-400" />{tt('room.online', members.length)}{driverMember?.canControl && driverMember.id !== you?.id && <span className="truncate">{tt('room.has_control_right_now', driverMember.name)}</span>}</p></div>
            {vc.phase !== 'on' && <span className="flex shrink-0 -space-x-2">{members.slice(0, phone ? 3 : 7).map((m) => <span key={m.id} title={m.name} className="rounded-full"><Avatar src={m.image} name={m.name} size={36} color={m.color} /></span>)}</span>}
          </header>}
          {fs && fsChat && feat('chat') && <FsChat up={barUp && !locked} still={canControl} onHold={() => { setBarUp(true); barLater(2400); }} onSend={(b) => sendChat(b)}
            items={[...msgs.slice(-30).filter((m) => !m.deletedAt).map((m) => ({ key: m.cid ?? m.id, uid: m.userId, name: m.name ?? tt('common.deleted_account'), image: m.image, body: m.body || mediaLabel(m.media?.type), mine: m.userId === auth?.user.id })),
              ...pending.map((p) => ({ key: p.cid, uid: auth?.user.id ?? null, name: auth?.user.name ?? '', image: auth?.user.image, body: p.body || mediaLabel(p.media?.type), mine: true, failed: p.state === 'failed' ? p.reason ?? tt('room.couldnt_send') : undefined, retry: () => sendChat(p.body, p.cid, p.replyTo, p.media) }))]} />}
          {fs && canControl && !locked && <span aria-hidden className={cn('pointer-events-none absolute bottom-2 left-1/2 z-30 h-1 w-20 -translate-x-1/2 rounded-full bg-white/60 mix-blend-difference transition-[opacity,scale] duration-300', near && !barUp ? 'opacity-100' : 'scale-x-50 opacity-0')} />}
          <AnimatePresence>{locked && <LockNote key="lock" />}</AnimatePresence>
          {!stack && !lowH && !fs && !thea && <div className="flex shrink-0 items-start justify-center gap-4 pb-7 pt-2">
            {members.map((m) => <Profile key={m.id} side="top" uid={m.id} name={m.name} image={m.image} color={m.color} tap={!mod} note={m.id === room?.ownerId ? tt('common.room_owner') : m.canControl ? tt('room.controlling_the_browser') : undefined}><button onClick={() => seat(m)} aria-label={seatTitle(m)} className={cn('relative rounded-full', !mod && 'cursor-default')}>
              <span className={cn('block rounded-full p-[3px] transition-shadow', m.canControl && 'shadow-[0_0_0_3px_var(--color-brand),0_0_18px_2px_rgba(79,151,200,.45)]')}><Face voice={voice} member={m} size={64} /></span>
              {m.canControl && <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute -bottom-2.5 -right-2.5 size-9 drop-shadow-[0_3px_6px_rgba(79,151,200,.55)]"><path d="M4.6 3.2c-.8-.3-1.6.5-1.3 1.3l5.2 15.1c.3.9 1.6.9 1.9 0l2.1-6.2 6.3-2.2c.9-.3.9-1.6 0-1.9z" fill="var(--color-brand)" stroke="#0b0d10" strokeWidth="3" strokeLinejoin="round" paintOrder="stroke" /></svg>}
              {m.id === room?.ownerId && <span className="absolute -right-1 -top-1 grid size-7 place-items-center rounded-full bg-gradient-to-b from-amber-300 to-amber-500 text-[#3b2600] shadow-[0_0_0_3px_var(--bg),0_4px_10px_rgba(0,0,0,.4)]"><Glyph name="crown" size={16} /></span>}
            </button></Profile>)}
            <InviteDialog roomId={id} isMod={mod} trigger={<button title={tt('room.invite')} aria-label={tt('room.invite')} className="grid size-[70px] place-items-center rounded-full border-2 border-dashed border-white/15 text-[var(--muted)] transition-colors hover:border-white/30 hover:text-[var(--fg)]"><Glyph name="invite" size={24} /></button>} />
          </div>}
        </section>
      </div>

      {/* side panel: a column beside the picture, or under it on phones */}
      {side &&
        <aside data-tour="panel" style={fitW ? { width: fitW } : undefined} className={cn('relative flex shrink-0 flex-col overflow-hidden', thea ? 'bg-[#0d0f11] animate-in fade-in-0 slide-in-from-right-6 duration-300' : 'my-3 mr-3', !fitW && cn('w-[340px]', lowH && 'w-[260px]'), stack && '!m-0 min-h-0 w-full flex-1 shrink')}>{fitW > 0 && <div role="separator" aria-orientation="vertical" aria-label={tt('room.chat_width')} title={tt('room.drag_to_resize_double_click')} onPointerDown={dragChat}
          onDoubleClick={() => { setChatW(null); localStorage.removeItem('ow:chatW'); }} className="group absolute inset-y-0 left-0 z-20 w-3 cursor-col-resize touch-none"><span className="absolute inset-y-6 left-0.5 w-[3px] rounded-full bg-transparent transition-colors group-hover:bg-brand/60 group-active:bg-brand" /></div>}{panelInner}</aside>}
      </div>

    </div>
  </PeopleCtx.Provider>);
}

/** Shown for a moment as the mouse locks: how to get it back. */
function LockNote() {
  const [on, setOn] = useState(true); useEffect(() => { const t = setTimeout(() => setOn(false), 3500); return () => clearTimeout(t); }, []);
  return <motion.div role="status" initial={{ opacity: 0, y: -16 }} animate={{ opacity: on ? 1 : 0, y: on ? 0 : -16 }} exit={{ opacity: 0, y: -16 }} transition={{ type: 'spring', bounce: 0.25, duration: 0.5 }} className="pointer-events-none absolute left-1/2 top-6 z-40 flex -translate-x-1/2 items-center gap-2.5 whitespace-nowrap rounded-full bg-[#14171a]/90 px-5 py-2.5 text-[15px] font-semibold text-white backdrop-blur-xl"><Icon icon={CursorInWindowIcon} size={18} />{tt('room.mouse_locked_press_esc')}</motion.div>;
}

const URL_RE = /https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/g;
const firstUrl = (t: string) => t.match(URL_RE)?.[0] ?? null;
const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
function linkify(t: string, mine: boolean) {
  const out: React.ReactNode[] = []; let last = 0;
  for (const m of t.matchAll(URL_RE)) { out.push(...emojify(t.slice(last, m.index))); out.push(<a key={m.index} href={m[0]} target="_blank" rel="noopener noreferrer nofollow" onClick={(e) => e.preventDefault()} title={tt('room.right_click_add_to_queue')} className={cn('cursor-context-menu underline decoration-1 underline-offset-2', mine ? 'decoration-white/60' : 'text-[#64aaff] decoration-[#64aaff]/50')}>{m[0]}</a>); last = m.index! + m[0].length; }
  out.push(...emojify(t.slice(last))); return out;
}
type OG = { title?: string; description?: string; site?: string; image?: string; error?: string };
const ogCache = new Map<string, Promise<OG>>();  /* this tab only; the server keeps nothing */
function LinkPreview({ roomId, url, mine, onShow }: { roomId: string; url: string; mine: boolean; onShow?: () => void }) {
  const [og, setOg] = useState<OG | null>(null);
  useEffect(() => { let on = true; const k = `${roomId}|${url}`; if (!ogCache.has(k)) ogCache.set(k, api<OG>(`/rooms/${roomId}/og?url=${encodeURIComponent(url)}`).catch(() => ({ error: 'x' })));
    ogCache.get(k)!.then((x) => on && setOg(x)); return () => { on = false; }; }, [url]);
  useEffect(() => { if (og?.title) onShow?.(); }, [og]);
  if (!og || og.error || !og.title) return null;
  return <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className={cn('mt-1 w-full max-w-[420px] overflow-hidden rounded-[16px] bg-[#26252a]', mine && 'self-end')}>
    {og.image && <img src={absApi(og.image)} alt="" className="aspect-[1.91/1] w-full object-cover" />}
    <div className="px-3 py-2"><p className="line-clamp-2 text-[14px] font-semibold leading-snug">{og.title}</p>
      {og.description && <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-white/55">{og.description}</p>}
      <p className="mt-1 truncate text-[12px] text-white/40">{og.site}</p></div>
  </motion.div>;
}
const CI = ({ icon, children, onSelect, disabled }: { icon: any; children: React.ReactNode; onSelect: () => void; disabled?: boolean }) =>
  <CM.Item disabled={disabled} onSelect={onSelect} className="flex h-9 cursor-default select-none items-center gap-2.5 rounded-[9px] px-2.5 outline-none data-[disabled]:opacity-40 data-[highlighted]:bg-brand data-[highlighted]:text-white"><Icon icon={icon} size={16} />{children}</CM.Item>;

function Chat({ roomId, msgs, faces, pending, me, send, discard, empty, pin, mod, onPin, act, canGo, canQueue, gone, grab }: { gone: Set<string>; grab: () => Promise<Blob | null>; canQueue: boolean; act: (m: object) => boolean; canGo: boolean; pin?: ChatPin | null; mod?: boolean; onPin?: (id: string | null, ttl?: number) => void; roomId: string; msgs: Msg[]; faces: Record<string, string>; pending: Pending[]; me?: string; send: (b: string, retry?: string, replyTo?: Msg, media?: Media) => void; discard: (cid: string) => void; empty?: React.ReactNode }) {
  // Unsent text survives reloads / panel closes / room switches (this tab only, per user and room).
  const dKey = `chatDraft:v1:${me ?? ''}:${roomId}`; const ss = { get: (k: string) => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k: string, x: string) => { try { x ? sessionStorage.setItem(k, x) : sessionStorage.removeItem(k); } catch { /* storage unavailable */ } } };
  const [v, setV] = useState(() => (ss.get(dKey) ?? '').slice(0, 1000)); const [restored, setRestored] = useState(() => !!ss.get(dKey));
  const vRef = useRef(v); vRef.current = v;
  useEffect(() => { const t = setTimeout(() => ss.set(dKey, v), 250); return () => clearTimeout(t); }, [v, dKey]);
  useEffect(() => { const flush = () => ss.set(dKey, vRef.current); window.addEventListener('pagehide', flush); return () => { flush(); window.removeEventListener('pagehide', flush); }; }, [dKey]);
  // Private bookmarks: ids for the buttons, the list on demand. Optimistic; a failed save/remove rolls back.
  const [saved, setSaved] = useState<Set<string>>(new Set()); const [savedOpen, setSavedOpen] = useState(false);
  const savedTouched = useRef(new Set<string>()); const savedChain = useRef(new Map<string, Promise<unknown>>());
  // Hydrate, but never over a toggle the user already made while it loaded.
  useEffect(() => { api<string[]>(`/rooms/${roomId}/saved/ids`).then((ids) => setSaved((cur) => { const n = new Set(ids.filter((i) => !savedTouched.current.has(i))); for (const i of savedTouched.current) if (cur.has(i)) n.add(i); return n; })).catch(() => {}); }, [roomId]);
  // One path for every save/unsave (message buttons and the Kaydedilenler list): optimistic, ordered per message,
  // and a failure only rolls back if no newer toggle of that message happened since.
  const savedRev = useRef(new Map<string, number>()); const confirmed = useRef(new Map<string, boolean>());  /* last state the server accepted */
  const setSave = (id: string, want: boolean): Promise<boolean> => {
    savedTouched.current.add(id); if (!confirmed.current.has(id)) confirmed.current.set(id, saved.has(id)); const rev = (savedRev.current.get(id) ?? 0) + 1; savedRev.current.set(id, rev);
    setSaved((x) => { const n = new Set(x); want ? n.add(id) : n.delete(id); return n; });
    const run = (savedChain.current.get(id) ?? Promise.resolve()).then(async () => {
      try { await api(`/rooms/${roomId}/saved/${id}`, { method: want ? 'PUT' : 'DELETE' }); confirmed.current.set(id, want); if (want) toast.success(tt('room.message_saved'), { description: tt('room.only_you_can_see_it') }); return true; }
      catch (e) { if (savedRev.current.get(id) === rev) { const ok = confirmed.current.get(id); setSaved((x) => { const n = new Set(x); ok ? n.add(id) : n.delete(id); return n; }); } toast.error((e as Error).message || tt('room.couldnt_save')); return false; } });
    savedChain.current.set(id, run); return run; };
  const toggleSave = (m: Msg) => { void setSave(m.id, !saved.has(m.id)); };
  const box = useRef<HTMLDivElement>(null); const [replyTo, setReplyTo] = useState<Msg | null>(null); const inputRef = useRef<HTMLInputElement>(null);
  // A picture waiting under the field (picked, pasted, dropped or grabbed from the stage) until the message goes out.
  const [att, setAtt] = useState<Draft | null>(null); const [busy, setBusy] = useState(false); const [drag, setDrag] = useState(0); const [pickOpen, setPickOpen] = useState(false); const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (att) URL.revokeObjectURL(att.preview); }, [att]);
  const take = async (f: Blob | null | undefined) => { if (!f) return; try { const d = await prepare(f); setAtt(d); inputRef.current?.focus(); } catch (e) { toast.error((e as Error).message); } };
  const shot = async () => { const b = await grab(); if (!b) return toast.error(tt('room.the_stream_has_no_picture')); await take(b); };
  const isGone = (m: Msg) => !!m.deletedAt || gone.has(m.id);
  const del = async (m: Msg, quick = false) => { if (!quick && !(await confirmAsk({ title: tt('room.delete_message'), description: m.userId === me ? tt('room.its_deleted_for_everyone_and') : tt('room.s_message_is_deleted_for', m.name || '?'), confirm: tt('common.delete'), danger: true }))) return; if (!act({ t: 'chat-del', id: m.id })) toast.error(tt('room.no_connection')); };
  const [paused, setPaused] = useState(false);
  // ":swe" right before the caret offers matching emoji; ":sweat_smile:" turns into the emoji by itself.
  const [sug, setSug] = useState<{ start: number; end: number; q: string; list: Em[]; i: number } | null>(null);
  useEffect(warmEmoji, []);
  // Where the caret goes after the text was rewritten; set in the same commit so the next keystroke lands right.
  const caretTo = useRef<number | null>(null); useLayoutEffect(() => { if (caretTo.current !== null) { inputRef.current?.setSelectionRange(caretTo.current, caretTo.current); caretTo.current = null; } }, [v]);
  /** Runs on every edit with the field's own text and caret; returns the text to keep (with a finished :name: already swapped). */
  const typed = (text: string, caret: number): string => {
    const before = text.slice(0, caret);
    const done = /(^|\s):([a-z0-9_+-]{2,40}):$/i.exec(before); const e = done && emojiById(done[2]);
    if (done && e) { const a = caret - done[2].length - 2, nv = text.slice(0, a) + e.native + text.slice(caret); setSug(null); caretTo.current = a + e.native.length; return nv; }
    const m = /(^|\s):([a-z0-9_+-]{2,30})$/i.exec(before); const list = m ? suggestEmoji(m[2]) : [];
    setSug(m && list.length ? { start: caret - m[2].length - 1, end: caret, q: m[2], list, i: 0 } : null); return text;
  };
  const pickSug = (e: Em) => { if (!sug) return; const nv = (v.slice(0, sug.start) + e.native + ' ' + v.slice(sug.end)).slice(0, 1000); const at = sug.start + e.native.length + 1;
    caretTo.current = at; setV(nv); setSug(null); inputRef.current?.focus(); };
  // History: older pages prepended locally; a "jump" window replaces the view until 'room.back_to_the_latest_messages'.
  const [older, setOlder] = useState<Msg[]>([]); const [more, setMore] = useState(msgs.length >= 50); const hadMsgs = useRef(msgs.length > 0); useEffect(() => { if (!hadMsgs.current && msgs.length) { hadMsgs.current = true; setMore(msgs.length >= 50); } }, [msgs.length]); /* history arrived after mount */ const [loadingOld, setLoadingOld] = useState(false);
  const [jump, setJump] = useState<{ messages: Msg[]; hasMore: boolean } | null>(null); const [hl, setHl] = useState('');
  const keep = useRef<number | null>(null);  // scrollHeight before a prepend, to keep the reader's place
  const live = useMemo(() => { const ids = new Set(msgs.map((x) => x.id)); return [...older.filter((x) => !ids.has(x.id)), ...msgs]; }, [older, msgs]);
  const shown = useMemo(() => (jump ? jump.messages : live).map((x) => { const f = x.userId && faces[x.userId]; return f && f !== x.image ? { ...x, image: f } : x; }), [jump, live, faces]);
  // The live list lost rows at its start (200 cap, or a reconnect gap): loaded older pages no longer join it, so drop them.
  const firstLive = msgs[0]?.id; const prevFirst = useRef(firstLive);
  useEffect(() => { if (prevFirst.current && firstLive !== prevFirst.current) { if (older.length) setOlder([]); setMore(true); } prevFirst.current = firstLive; }, [firstLive]);
  const nav = useRef(0);  // newest navigation wins: a slow older-page or jump response never restores an abandoned view
  const loadOlder = async () => {
    if (loadingOld || !shown.length) return; setLoadingOld(true); const my = ++nav.current;
    try { const r = await api<{ messages: Msg[]; hasMore: boolean }>(`/rooms/${roomId}/messages?before=${shown[0].id}`); if (my !== nav.current) return;
      keep.current = box.current?.scrollHeight ?? null;
      if (jump) setJump({ ...jump, messages: [...r.messages, ...jump.messages], hasMore: r.hasMore }); else { setOlder((o) => [...r.messages, ...o]); setMore(r.hasMore); }
    } catch (e) { toast.error((e as Error).message); } finally { setLoadingOld(false); }
  };
  useLayoutEffect(() => { const el = box.current; if (keep.current !== null && el) { el.scrollTop += el.scrollHeight - keep.current; keep.current = null; } }, [older, jump]);
  const goTo = async (mid: string) => {
    setSearchOpen(false);
    const my = ++nav.current;
    if (!live.some((x) => x.id === mid)) {
      try { const r = await api<{ messages: Msg[]; hasMore: boolean }>(`/rooms/${roomId}/messages?around=${mid}&limit=40`); if (my !== nav.current) return; setJump({ messages: r.messages, hasMore: r.hasMore }); }
      catch (e) { if (my === nav.current) toast.error((e as Error).message); return; }
    } else setJump(null);
    setHl(mid); requestAnimationFrame(() => document.getElementById(`msg-${mid}`)?.scrollIntoView({ block: 'center' })); setTimeout(() => setHl(''), 2000);
  };
  const [searchOpen, setSearchOpen] = useState(false); const [sq, setSq] = useState(''); const [found, setFound] = useState<Msg[] | null>(null); const sgen = useRef(0);
  useEffect(() => { const my = ++sgen.current; setFound(null); if (!searchOpen || !sq.trim()) return;
    const t = setTimeout(() => api<{ messages: Msg[] }>(`/rooms/${roomId}/messages?q=${encodeURIComponent(sq.trim())}&limit=30`).then((r) => my === sgen.current && setFound(r.messages.reverse())).catch(() => my === sgen.current && setFound([])), 300);
    return () => clearTimeout(t); }, [sq, searchOpen]);
  // Follow new messages only while the reader is at the bottom; reading history is never yanked away.
  const atBottom = useRef(true); const [fresh, setFresh] = useState(0); const lastId = msgs[msgs.length - 1]?.id; const seen = useRef(lastId);
  const toBottom = (smooth = false) => { const el = box.current; if (!el) return; el.scrollTo({ top: el.scrollHeight, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' }); atBottom.current = true; setFresh(0); setPaused(false); };
  useLayoutEffect(() => {
    if (lastId === seen.current) return;
    const prev = seen.current; seen.current = lastId;
    const from = msgs.findIndex((x) => x.id === prev); const added = msgs.slice(from + 1);  // several may land in one render
    const mine = added.some((x) => x.userId === me);
    if (jump) { setFresh((n) => n + added.filter((x) => x.userId !== me).length); return; }
    if (atBottom.current || mine) toBottom(); else setFresh((n) => n + added.filter((x) => x.userId !== me).length);
  }, [lastId]);
  useLayoutEffect(() => { toBottom(); }, []);
  const born = useRef(new Set(msgs.map((x) => x.id)));  /* only messages that arrive while open animate in */
  const [ctxLink, setCtxLink] = useState<string | null>(null);
  const goUrl = (u: string) => { if (!canGo) return toast.error(tt('room.you_need_control_to_open')); if (act({ t: 'go', text: u })) toast.success(tt('room.opening_in_the_browser')); else toast.error(tt('room.no_connection')); };
  const queueUrl = (u: string) => { if (act({ t: 'q-add', text: u })) toast.success(tt('room.added_to_the_queue')); else toast.error(tt('room.no_connection')); };
  const copy = (x: string, what: string) => navigator.clipboard?.writeText(x).then(() => toast.success(tt('room.copied', what)), () => toast.error(tt('common.couldnt_copy')));
  useLayoutEffect(() => { if (pending.length && atBottom.current) toBottom(); }, [pending.length]);
  return <>
    <div className="relative flex min-h-0 flex-1 flex-col"
      onDragEnter={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDrag((n) => n + 1); } }} onDragLeave={() => setDrag((n) => Math.max(0, n - 1))}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); setDrag(0); take(e.dataTransfer.files[0]); }}>
    {drag > 0 && <div className="pointer-events-none absolute inset-2 z-20 grid place-items-center rounded-2xl border-2 border-dashed border-brand/70 bg-[var(--panel)]/90 text-[15px] font-medium text-brand"><span className="flex items-center gap-2"><Icon icon={Image01Icon} size={20} />{tt('room.drop_the_image_here')}</span></div>}
    {/* Search is always a real field; saved messages sit beside it as one button with their count. */}
    <div className="flex items-center gap-2 px-3 pt-3">
      <label className="group relative flex h-10 min-w-0 flex-1 items-center rounded-full border border-transparent bg-white/[.06] transition-colors hover:bg-white/[.08] focus-within:border-brand/60 focus-within:bg-white/[.08]">
        <Icon icon={Search01Icon} size={17} className="pointer-events-none absolute left-3.5 text-[var(--muted)] group-focus-within:text-[var(--fg)]" />
        <input type="search" value={sq} onChange={(e) => { setSq(e.target.value); setSearchOpen(true); }} onFocus={() => setSearchOpen(true)} maxLength={100}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); setSq(''); setSearchOpen(false); e.currentTarget.blur(); } }}
          placeholder={tt('room.search_chat')} aria-label={tt('room.search_chat')} className="h-full w-full min-w-0 rounded-full bg-transparent pl-10 pr-10 text-[15px] placeholder:text-[var(--muted)] focus:outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden" />
        {sq && <button type="button" onClick={() => { setSq(''); setSearchOpen(false); }} aria-label={tt('room.clear_search')} title={tt('common.clear')} className="absolute right-1.5 grid size-7 place-items-center rounded-full text-[var(--muted)] hover:bg-white/10 hover:text-[var(--fg)]"><Icon icon={Cancel01Icon} size={14} /></button>}
      </label>
      <button onClick={() => setSavedOpen(true)} title={tt('room.messages_you_saved')} aria-label={saved.size ? tt('room.saved_messages', saved.size) : tt('room.saved')}
        className="relative grid size-10 shrink-0 place-items-center rounded-full border border-transparent bg-white/[.06] text-[var(--muted)] transition-colors hover:bg-white/[.1] hover:text-[var(--fg)] focus-visible:border-brand/60 focus-visible:outline-none">
        <Glyph name="bookmark" size={18} />
        {saved.size > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] font-semibold tabular-nums leading-none text-white shadow-[0_0_0_2px_var(--panel)]">{saved.size > 99 ? '99+' : saved.size}</span>}
      </button>
    </div>
    {searchOpen && sq.trim() && <div className="absolute inset-x-0 top-[56px] bottom-0 z-10 overflow-y-auto bg-[var(--panel)] p-3">
      {found === null ? <p className="p-3 text-sm text-[var(--muted)]">{tt('room.searching')}</p> : !found.length ? <p className="p-3 text-sm text-[var(--muted)]">{tt('room.no_messages_match')}</p>
        : found.map((f) => <button key={f.id} onClick={() => goTo(f.id)} className="block w-full rounded-xl px-3 py-2 text-left hover:bg-[var(--soft)]">
          <span className="text-xs text-[var(--muted)]">{f.name || '?'} · {new Date(f.createdAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}</span>
          <p className="line-clamp-2 text-sm">{hilite(f.body, sq.trim())}</p></button>)}
    </div>}
    {pin && <PinnedCard key={pin.id + pin.at} pin={pin} mod={mod} onUnpin={onPin && (() => onPin(null))} onGo={() => goTo(pin.id)} />}
    <ScrollArea type="hover" className="min-h-0 flex-1 overflow-hidden" viewportRef={box} viewportClassName="h-full w-full px-3 py-4 [overflow-anchor:auto] [&>div]:!block [&>div]:min-h-full" onViewportScroll={(e) => { const el = e.currentTarget; atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 64; if (atBottom.current && fresh) setFresh(0); if (paused === atBottom.current) setPaused(!atBottom.current); }}>
      {(jump ? jump.hasMore : more) && shown.length > 0 && <div className="flex justify-center"><button disabled={loadingOld} onClick={loadOlder} className="rounded-full bg-[var(--soft)] px-3 py-1 text-xs text-[var(--muted)] hover:text-[var(--fg)]">{loadingOld ? tt('common.loading') : tt('room.load_earlier_messages')}</button></div>}
      {!msgs.length && !jump && <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <div className="text-xl font-semibold">{empty ? tt('room.invite_your_friends') : tt('room.no_messages_yet')}</div>
        <p className="mt-1.5 text-sm text-[var(--muted)]">{empty ? tt('room.invite_someone_to_browse_and') : tt('room.write_the_first_message')}</p>{empty}</div>}
      {shown.map((m, i) => { const prev = shown[i - 1], first = prev?.userId !== m.userId || +new Date(m.createdAt) - +new Date(prev.createdAt) > 5 * 60_000, mine = m.userId === me, hm = new Date(m.createdAt).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }); return (
        <CM.Root key={m.id} onOpenChange={(o) => { if (!o) setCtxLink(null); }}><CM.Trigger asChild onContextMenu={(e) => setCtxLink((e.target as HTMLElement).closest('a')?.getAttribute('href') ?? firstUrl(m.body))}>
<motion.div id={`msg-${m.id}`} initial={born.current.has(m.id) ? false : { opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className={cn('group relative flex w-full gap-3 rounded-xl px-2 py-[3px] transition-colors hover:bg-white/[.035]', first && 'mt-3 pt-1.5 first:mt-0', hl === m.id && 'bg-brand/15 hover:bg-brand/15')}>
          <div className="w-9 shrink-0">{first ? <Profile uid={m.userId} name={m.name} image={m.image}><button type="button" aria-label={tt('room.s_profile', m.name || '?')} className="mt-0.5 block rounded-full transition-opacity hover:opacity-85"><Avatar src={m.image} name={m.name || '?'} size={36} /></button></Profile>
            : <span title={new Date(m.createdAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })} className="block pt-[3px] text-right text-[10.5px] tabular-nums leading-[18px] text-[var(--muted)] opacity-0 group-hover:opacity-100">{hm}</span>}</div>
          <div className="min-w-0 flex-1">
            {first && <div className="flex items-baseline gap-1.5 leading-5"><Profile uid={m.userId} name={m.name} image={m.image}><button type="button" className={cn('truncate text-[14px] font-semibold hover:underline', mine ? 'text-[#8cc8f0]' : 'text-[var(--fg)]')}>{m.name || '?'}</button></Profile>
              <Badges list={m.badges} size={14} /><span title={new Date(m.createdAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })} className="shrink-0 text-[11px] text-[var(--muted)]">{hm}</span></div>}
            {m.reply && <button onClick={() => goTo(m.reply!.id)} className="mb-0.5 mt-0.5 flex max-w-full items-center gap-1.5 truncate border-l-2 border-white/15 pl-2 text-left text-[12.5px] text-[var(--muted)] hover:text-[var(--fg)]"><span className="font-medium">{m.reply.name || '?'}</span><span className="truncate">{m.reply.deleted ? <i>{tt('room.message_deleted')}</i> : m.reply.body || mediaLabel(m.reply.media)}</span></button>}
            {isGone(m) ? <p className="text-[13.5px] italic leading-[21px] text-[var(--muted)]">{tt('room.message_deleted')}</p> : <>
            {m.body && (onlyEmoji(m.body) ? <p className="flex flex-wrap gap-1 py-0.5" aria-label={m.body}>{emojify(m.body.replace(/\s+/g, ''), 48)}</p>
              : <p className="whitespace-pre-wrap break-words text-[14.5px] leading-[21px] text-[var(--fg)]/90">{linkify(m.body, false)}</p>)}
            {m.media && <MediaView m={m.media} onLoad={() => { if (atBottom.current) toBottom(); }} />}</>}
            {!isGone(m) && firstUrl(m.body) && <LinkPreview roomId={roomId} url={firstUrl(m.body)!} mine={false} onShow={() => { if (atBottom.current) requestAnimationFrame(() => toBottom()); }} />}
          </div>
          {!isGone(m) && <div className="absolute -top-3.5 right-2 z-[1] flex gap-0.5 rounded-full border border-white/10 bg-[#1c1c1e] p-0.5 opacity-0 shadow-lg transition-opacity focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:hidden">
            <button onClick={() => { setReplyTo(m); inputRef.current?.focus(); }} title={tt('room.reply')} aria-label={tt('room.reply')} className="grid size-7 place-items-center rounded-full text-[var(--muted)] hover:bg-white/10 hover:text-[var(--fg)]"><Icon icon={ArrowTurnBackwardIcon} size={14} /></button>
            <button onClick={() => toggleSave(m)} aria-pressed={saved.has(m.id)} title={saved.has(m.id) ? tt('common.saved') : tt('common.save')} aria-label={saved.has(m.id) ? tt('common.saved') : tt('common.save')} className={cn('grid size-7 place-items-center rounded-full text-[var(--muted)] hover:bg-white/10 hover:text-[var(--fg)]', saved.has(m.id) && 'text-brand')}><Glyph name="bookmark" size={14} /></button>
            {mod && onPin && <button onClick={() => onPin(pin?.id === m.id ? null : m.id)} title={pin?.id === m.id ? tt('common.unpin') : tt('common.pin')} aria-label={pin?.id === m.id ? tt('common.unpin') : tt('common.pin')} className={cn('grid size-7 place-items-center rounded-full text-[var(--muted)] hover:bg-white/10 hover:text-[var(--fg)]', pin?.id === m.id && 'text-brand')}><Icon icon={PinIcon} size={14} /></button>}
            {(mine || mod) && <button onClick={(e) => del(m, e.shiftKey)} title={tt('room.delete_shift_to_skip_asking')} aria-label={tt('common.delete')} className="grid size-7 place-items-center rounded-full text-[var(--muted)] hover:bg-red-500/15 hover:text-[#ff6961]"><Icon icon={Delete02Icon} size={14} /></button>}
          </div>}</motion.div></CM.Trigger>
          <CM.Portal><CM.Content collisionPadding={8} className="z-[80] min-w-[220px] rounded-[14px] border border-white/10 bg-[#1c1c1e]/90 p-1.5 text-[14px] text-white shadow-[0_20px_50px_-12px_rgba(0,0,0,.6)] backdrop-blur-xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
            {ctxLink && <><CM.Label className="truncate px-2.5 pb-1 pt-0.5 text-[12px] text-white/45">{hostOf(ctxLink)}</CM.Label>
              {canQueue && <CI icon={PlayListIcon} onSelect={() => queueUrl(ctxLink)}>{tt('room.add_to_queue')}</CI>}
              <CI icon={Globe02Icon} disabled={!canGo} onSelect={() => goUrl(ctxLink)}>{tt('room.open_in_browser')}{!canGo && <span className="ml-auto text-[11px] text-white/40">{tt('room.needs_control')}</span>}</CI>
              <CI icon={Copy01Icon} onSelect={() => copy(ctxLink, tt('room.link'))}>{tt('room.copy_link')}</CI>
              <CM.Separator className="mx-2 my-1 h-px bg-white/10" /></>}
            <CI icon={ArrowTurnBackwardIcon} onSelect={() => { setReplyTo(m); setTimeout(() => inputRef.current?.focus(), 0); }}>{tt('room.reply')}</CI>
            {m.body && !isGone(m) && <CI icon={Copy01Icon} onSelect={() => copy(m.body, tt('room.message'))}>{tt('room.copy_text')}</CI>}
            <CI icon={Bookmark02Icon} onSelect={() => toggleSave(m)}>{saved.has(m.id) ? tt('room.remove_from_saved') : tt('common.save')}</CI>
            {mod && onPin && !isGone(m) && (pin?.id === m.id ? <CI icon={PinIcon} onSelect={() => onPin(null)}>{tt('common.unpin')}</CI>
              : <CM.Primitive.Sub><CM.Primitive.SubTrigger className="flex cursor-default select-none items-center gap-2.5 rounded-[10px] px-2.5 py-2 outline-none data-[highlighted]:bg-white/10 data-[state=open]:bg-white/10"><Icon icon={PinIcon} size={16} className="text-white/60" />{tt('common.pin')}<span className="ml-auto text-white/40">›</span></CM.Primitive.SubTrigger>
                <CM.Primitive.Portal><CM.Primitive.SubContent sideOffset={6} className="z-[81] min-w-[170px] rounded-[14px] border border-white/10 bg-[#1c1c1e]/95 p-1.5 text-[14px] text-white shadow-xl backdrop-blur-xl">
                  {([[0, tt('room.until_removed')], [60, tt('room.1_minute')], [300, tt('room.5_minutes')], [1800, tt('room.30_minutes')], [3600, tt('room.1_hour')]] as [number, string][]).map(([t, l]) => <CM.Primitive.Item key={t} onSelect={() => onPin(m.id, t)} className="cursor-default select-none rounded-[10px] px-2.5 py-2 outline-none data-[highlighted]:bg-white/10">{l}</CM.Primitive.Item>)}
                </CM.Primitive.SubContent></CM.Primitive.Portal></CM.Primitive.Sub>)}
            {(mine || mod) && !isGone(m) && <><CM.Separator className="mx-2 my-1 h-px bg-white/10" /><CM.Item onSelect={() => del(m)} className="flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[#ff6961] data-[highlighted]:bg-red-500/15 data-[highlighted]:text-[#ff6961]"><Icon icon={Delete02Icon} size={16} />{tt('room.delete_message_2')}</CM.Item></>}
          </CM.Content></CM.Portal></CM.Root>); })}
      {pending.map((p) => (
        <div key={p.cid} className="flex w-full min-w-0 flex-col py-[3px] pl-[56px] pr-2">
          {p.body && <p className={cn('whitespace-pre-wrap break-words text-[14.5px] leading-[21px]', p.state === 'sending' ? 'text-[var(--fg)]/45' : 'text-red-300')}>{p.body}</p>}
          {p.media && <div className={cn(p.state === 'sending' && 'opacity-50')}><MediaView m={p.media} /></div>}
          <p className="mt-1 text-[11px] text-[var(--muted)]">{p.state === 'sending' ? null : <>{tt('room.couldnt_send_2', p.reason ? ` (${say(p.reason)})` : '')}{' '}<button className="text-brand hover:underline" onClick={() => send(p.body, p.cid, p.replyTo, p.media)}>{tt('common.try_again')}</button> · <button className="hover:underline" onClick={() => discard(p.cid)}>{tt('common.delete')}</button></>}</p></div>))}
    </ScrollArea>
    {jump && <button onClick={() => { nav.current++; setJump(null); requestAnimationFrame(() => toBottom()); }} className="absolute bottom-2 right-3 rounded-full bg-[var(--soft)] px-3 py-1.5 text-xs font-medium shadow">{tt('room.back_to_the_latest_messages')}</button>}
    {!jump && <Paused show={paused && shown.length > 0} fresh={fresh} onResume={() => toBottom(true)} />}
    </div>
    {replyTo && <div className="mx-4 -mb-1 flex items-center gap-2 border-l-2 border-brand px-3 py-1.5 text-xs">
      <span className="min-w-0 flex-1 truncate"><span className="text-[var(--muted)]">{tt('room.replying_to')}{' '}</span><span className="font-medium">{replyTo.userId === me ? tt('room.you_3') : replyTo.name}</span>: {replyTo.body || mediaLabel(replyTo.media?.type)}</span>
      <button className="text-[var(--muted)] hover:text-[var(--fg)]" aria-label={tt('room.cancel_reply')} onClick={() => setReplyTo(null)}><Icon icon={Cancel01Icon} size={14} /></button></div>}
    <SavedDialog roomId={roomId} open={savedOpen} onOpenChange={setSavedOpen} onGo={(id) => { setSavedOpen(false); goTo(id); }} onRemove={(id) => setSave(id, false)} />
    <form className="relative px-3 pb-[max(.75rem,env(safe-area-inset-bottom))] pt-2" onSubmit={async (e) => {
      e.preventDefault(); if (busy || (!v.trim() && !att)) return;
      let media: Media | undefined;
      if (att) { setBusy(true); try { media = await upload(roomId, att); } catch (er) { setBusy(false); return void toast.error((er as Error).message); } setBusy(false); setAtt(null); }
      send(v, undefined, replyTo ?? undefined, media); setV(''); vRef.current = ''; ss.set(dKey, ''); setRestored(false); setReplyTo(null); }}>
      {sug && <EmojiSuggest q={sug.q} list={sug.list} active={sug.i} onPick={pickSug} onHover={(i) => setSug((x) => x && { ...x, i })} />}
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = ''; }} />
      <AnimatePresence initial={false}>{att && <motion.div key="att" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
        <div className="mb-2 flex items-end gap-2 rounded-2xl bg-white/[.05] p-2">
          <div className="relative"><img src={att.preview} alt="" className="max-h-28 max-w-[180px] rounded-xl object-contain" />
            {busy && <span className="absolute inset-0 grid place-items-center rounded-xl bg-black/50 text-[12px] font-medium text-white">{tt('common.loading')}</span>}</div>
          <div className="min-w-0 flex-1 pb-0.5 text-[12px] text-[var(--muted)]">{att.w}×{att.h} · {(att.blob.size / 1024 / 1024).toFixed(1)} MB</div>
          <button type="button" disabled={busy} onClick={() => setAtt(null)} aria-label={tt('room.remove_image')} title={tt('common.remove')} className="grid size-8 place-items-center rounded-full bg-white/10 text-[var(--muted)] hover:text-[var(--fg)]"><Icon icon={Cancel01Icon} size={14} /></button>
        </div></motion.div>}</AnimatePresence>
      <div className="flex h-12 items-center gap-0.5 rounded-full bg-white/[.07] p-1.5 shadow-[inset_0_0_0_1px_rgba(255,255,255,.04)] transition-[background-color,box-shadow] focus-within:bg-white/[.09] focus-within:shadow-[inset_0_0_0_1px_rgba(79,151,200,.55)]">
        <DM.Root><DM.Trigger asChild><button type="button" title={tt('common.add')} aria-label={tt('room.add_image')} className="grid size-9 shrink-0 place-items-center rounded-full text-[var(--muted)] transition-colors hover:bg-white/10 hover:text-[var(--fg)] data-[state=open]:bg-white/10 data-[state=open]:text-[var(--fg)]"><Icon icon={Add01Icon} size={20} /></button></DM.Trigger>
          <DM.Content side="top" align="start" sideOffset={10} className="z-50 min-w-[220px]">
            <DM.Item onSelect={() => fileRef.current?.click()}><Icon icon={Image01Icon} size={16} />{tt('room.upload_image')}</DM.Item>
            <DM.Item onSelect={shot}><Icon icon={Camera01Icon} size={16} />{tt('room.screenshot_of_the_stream')}</DM.Item>
            <DM.Separator /><DM.Label className="text-[11.5px] font-normal text-[var(--muted)]">{tt('room.tip_you_can_paste_or')}</DM.Label>
          </DM.Content></DM.Root>
        {restored && v && <button type="button" title={tt('room.delete_draft')} aria-label={tt('room.delete_draft')} onClick={() => { setV(''); vRef.current = ''; ss.set(dKey, ''); setRestored(false); }} className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-[var(--muted)] hover:text-[var(--fg)]">{tt('common.draft')}</button>}
        <input ref={inputRef} value={v} maxLength={1000} onChange={(e) => { const t = typed(e.target.value, e.target.selectionStart ?? e.target.value.length); setV(t.slice(0, 1000)); if (!t) setRestored(false); }} onBlur={() => setSug(null)}
          onPaste={(e) => { const f = [...e.clipboardData.files].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); take(f); } }}
          onKeyDown={(e) => {
            if (sug) { const n = sug.list.length;
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setSug({ ...sug, i: (sug.i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n }); return; }
              if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); pickSug(sug.list[sug.i]); return; }
              if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setSug(null); return; } }
            if (e.key === 'Escape' && replyTo) { e.stopPropagation(); setReplyTo(null); } else if (e.key === 'Escape' && att) { e.stopPropagation(); setAtt(null); } }}
          placeholder={att ? tt('room.add_a_caption') : tt('room.write_a_message')} aria-label={tt('room.message')} className="h-9 min-w-0 flex-1 bg-transparent px-1.5 text-[15px] outline-none !shadow-none !ring-0 focus-visible:!outline-none placeholder:text-white/35" />
        <Pop.Root open={pickOpen} onOpenChange={setPickOpen}><Pop.Trigger asChild><button type="button" title={tt('room.emoji_gif_sticker')} aria-label={tt('room.emoji_gif_and_stickers')} className="grid size-9 shrink-0 place-items-center rounded-full text-[var(--muted)] transition-colors hover:bg-white/10 hover:text-[var(--fg)] data-[state=open]:bg-white/10 data-[state=open]:text-[var(--fg)]"><Glyph name="smile" size={20} /></button></Pop.Trigger>
          <Pop.Content side="top" align="end" sideOffset={10} onCloseAutoFocus={(e) => { e.preventDefault(); inputRef.current?.focus(); }} className="z-50 w-auto overflow-hidden rounded-2xl border border-white/10 bg-[#1c1c1e]/95 p-0 text-white shadow-xl backdrop-blur-xl">
            <Picker close={() => setPickOpen(false)} onMedia={(md) => { send('', undefined, replyTo ?? undefined, md); setReplyTo(null); }}
              onEmoji={(e) => { const el = inputRef.current, a = el?.selectionStart ?? v.length, b = el?.selectionEnd ?? v.length; const nv = (v.slice(0, a) + e + v.slice(b)).slice(0, 1000); setV(nv); requestAnimationFrame(() => el?.setSelectionRange(a + e.length, a + e.length)); }} />
          </Pop.Content></Pop.Root>
        <AnimatePresence initial={false}>{(v.trim() || att) && <motion.button key="send" disabled={busy} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }} transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
          title={tt('common.send')} aria-label={tt('common.send')} className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-white shadow-[0_4px_12px_-2px_rgba(79,151,200,.6)] active:scale-90 disabled:opacity-60"><Icon icon={ArrowUp01Icon} size={18} /></motion.button>}</AnimatePresence>
      </div>
    </form></>;
}

function People({ roomId, members, you, ownerId, driver, feed, send, transfer }: { transfer: boolean; roomId: string; members: Member[]; you: any; ownerId?: string; driver: string | null; feed: FeedEv[]; send: (m: object) => void }) {
  return <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
    <MemberList transfer={transfer} roomId={roomId} members={members} you={you} ownerId={ownerId} driver={driver} send={send} />
    <Activity feed={feed} />
  </div>;
}

// Participants with their controls: mouse control (mods), moderator role and ownership transfer (owner), kick (mods).
function MemberList({ roomId, members, you, ownerId, driver, send, transfer }: { transfer: boolean; roomId: string; members: Member[]; you: any; ownerId?: string; driver: string | null; send: (m: object) => void }) {
  const act = async (uid: string, init: RequestInit & { json?: unknown }) => { try { await api(`/rooms/${roomId}/members/${uid}`, init); } catch (e) { toast.error((e as Error).message); } };
  return <div>
    {members.map((m) => (
      <div key={m.id} className="flex flex-wrap items-center gap-x-2.5 gap-y-2 rounded-2xl px-2 py-2 hover:bg-[var(--soft)]">
        <Avatar src={m.image} name={m.name} size={30} color={m.color} />
        <div className="min-w-0 flex-1"><div className="flex items-center gap-1 text-sm"><span className="truncate">{m.name}</span>{m.id === ownerId && <Glyph name="crown" size={14} className="text-amber-400" />}{m.id === you?.id && <span className="text-[var(--muted)]">{' '}{tt('room.you')}</span>}</div>
          <div className="text-xs text-[var(--muted)]">{m.id === driver ? tt('room.using_the_mouse') : m.id === ownerId ? tt('common.room_owner') : m.role === 'moderator' ? tt('common.moderator') : m.canControl ? tt('room.has_control_2') : tt('common.viewers')}</div></div>
        {you?.isMod && m.id !== ownerId && m.id !== you?.id && <>
          <Select className="order-last w-full" aria-label={tt('room.change_role')} disabled={m.role === 'moderator' && !you?.isOwner} value={m.role === 'moderator' ? 'mod' : m.canControl ? 'control' : 'viewer'}
            options={[['viewer', tt('common.viewers')], ['control', tt('room.control_permission')], ...(you?.isOwner || m.role === 'moderator' ? [['mod', tt('common.moderator')] as [string, string]] : [])]}
            onChange={(v) => act(m.id, { method: 'PATCH', json: v === 'mod' ? { role: 'moderator' } : { ...(m.role === 'moderator' ? { role: 'member' } : {}), canControl: v === 'control' } })} />
          {you?.isOwner && transfer && <Button size="iconSm" variant="ghost" title={tt('room.transfer_ownership')} aria-label={tt('room.transfer_ownership_to', m.name)} onClick={async () => {
            if (await confirmAsk({ title: tt('room.transfer_ownership_to_2', m.name), description: tt('room.if_they_accept_the_room'), confirm: tt('room.send_offer') }))
              api(`/rooms/${roomId}/transfer`, { method: 'POST', json: { userId: m.id } }).catch((e) => toast.error((e as Error).message));
          }}><Glyph name="crown" size={16} /></Button>}
          <Button size="iconSm" variant="ghost" title={tt('room.remove_from_room')} aria-label={tt('room.remove_from_the_room', m.name)} onClick={async () => { if (await confirmAsk({ title: tt('room.remove_from_the_room_2', m.name), description: tt('room.they_wont_be_able_to'), confirm: tt('room.remove'), danger: true })) act(m.id, { method: 'DELETE' }); }}><Icon icon={UserRemove01Icon} size={16} /></Button></>}
      </div>))}
  </div>;
}

function InviteDialog({ roomId, isMod, trigger }: { roomId: string; isMod: boolean; trigger: React.ReactElement }) {
  const [list, setList] = useState<any[] | null>(null); const [open, setOpen] = useState(false); const [hours, setHours] = useState('24'); const [uses, setUses] = useState('');
  const [creating, setCreating] = useState(false); const [copied, setCopied] = useState(''); const [manual, setManual] = useState(false); const [edit, setEdit] = useState(false); const [more, setMore] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const url = (c: string) => `${location.origin}/invite/${c}`;
  const isLive = (i: any) => (!i.expiresAt || +new Date(i.expiresAt) > Date.now()) && (!i.maxUses || i.uses < i.maxUses);
  const load = () => api<any[]>(`/rooms/${roomId}/invites`).then((l) => { setList(l); return l; });
  /* success is only claimed once the clipboard really took it; otherwise the link stays selected for Ctrl+C */
  const copy = async (code: string) => {
    try { if (!navigator.clipboard) throw new Error('no clipboard'); await navigator.clipboard.writeText(url(code)); setManual(false); setCopied(code); setTimeout(() => setCopied((c) => (c === code ? '' : c)), 2000); toast.success(tt('room.link_copied')); }
    catch { setManual(true); requestAnimationFrame(() => field.current?.select()); }
  };
  const create = async (andCopy = true) => {
    if (creating) return; setCreating(true);
    try { const inv = await api(`/rooms/${roomId}/invites`, { method: 'POST', json: { expiresInHours: +hours, ...(uses ? { maxUses: +uses } : {}) } }); await load(); setEdit(false); if (andCopy) await copy(inv.code); }
    catch (e) { toast.error((e as Error).message || tt('room.couldnt_create_the_invite')); } finally { setCreating(false); }
  };
  // opening the window gives a ready link: the newest working one, or a fresh one-day link when none works
  useEffect(() => { if (!open || !isMod) return; setManual(false); setEdit(false); setMore(false); load().then((l) => { if (!l.some(isLive)) void create(false); }).catch(() => setList([])); }, [open]);
  const live = (list ?? []).filter(isLive), top = live[0], rest = live.slice(1);
  const left = (i: any) => { if (!i.expiresAt) return tt('common.no_expiry'); const h = (+new Date(i.expiresAt) - Date.now()) / 3600_000; return h < 1 ? tt('room.min_left', Math.max(1, Math.round(h * 60))) : h < 48 ? tt('room.h_left', Math.round(h)) : tt('room.days_left', Math.round(h / 24)); };
  const usage = (i: any) => i.maxUses ? tt('room.uses_2', i.uses, i.maxUses) : tt('room.unlimited_uses');
  const revoke = async (i: any) => { try { await api(`/rooms/${roomId}/invites/${i.id}`, { method: 'DELETE' }); load(); } catch (e) { toast.error((e as Error).message); } };
  const pill = (on: boolean) => cn('h-8 flex-1 rounded-full text-[13px] font-medium transition-colors', on ? 'bg-[var(--fg)] text-[var(--bg)]' : 'text-[var(--muted)] hover:text-[var(--fg)]');
  return <Dialog open={open} onOpenChange={setOpen} title={tt('room.invite_your_friends')} description={isMod ? tt('room.send_this_link_anyone_who') : undefined} trigger={trigger}>
    {!isMod ? <p className="text-sm text-[var(--muted)]">{tt('room.the_room_owner_and_moderators')}</p> : <div className="space-y-3">
      <div className={cn('flex h-[52px] items-center gap-2 rounded-2xl bg-[var(--soft)] pl-4 pr-1.5 transition-shadow', manual && 'shadow-[0_0_0_2px_var(--color-brand)]')}>
        {top ? <input ref={field} readOnly value={url(top.code).replace(/^https?:\/\//, '')} onFocus={(e) => e.currentTarget.select()} aria-label={tt('common.invite_link')} className="min-w-0 flex-1 bg-transparent text-[14px] text-[var(--fg)] outline-none" />
          : <span className="flex-1 text-[14px] text-[var(--muted)]">{creating || !list ? tt('room.preparing_a_link') : tt('room.no_active_link')}</span>}
        <Button variant="brand" className="h-10 min-w-[104px] rounded-xl" disabled={!top && (creating || !list)} onClick={() => top ? copy(top.code) : create()}>{!top ? tt('common.create') : copied === top.code ? tt('common.copied') : tt('common.copy')}</Button>
      </div>
      {manual ? <p className="px-1 text-[12.5px] text-[var(--muted)]">{tt('room.the_browser_blocked_copying_the')}</p>
        : top && <div className="flex items-center justify-between gap-3 px-1 text-[12.5px] text-[var(--muted)]"><span>{left(top)} · {usage(top)}{top.uses > 0 && ` · ${tt('room.joined_2', top.uses)}`}</span><button type="button" onClick={() => revoke(top)} className="shrink-0 hover:text-red-400">{tt('room.cancel')}</button></div>}

      <div className="border-t border-[var(--line)] pt-3">
        <button type="button" aria-expanded={edit} onClick={() => setEdit(!edit)} className="flex w-full items-center justify-between rounded-xl px-1 py-1 text-[13px] font-medium text-[var(--muted)] hover:text-[var(--fg)]">{tt('room.set_up_a_new_link')}<Icon icon={ArrowDown01Icon} size={16} className={cn('transition-transform', edit && 'rotate-180')} /></button>
        {edit && <div className="mt-2 space-y-3">
          <div><p className="mb-1.5 px-1 text-[12px] text-[var(--muted)]">{tt('room.valid_for')}</p><div role="radiogroup" className="flex gap-1 rounded-full bg-[var(--soft)] p-1">{[['1', tt('room.1_hour')], ['24', tt('common.1_day')], ['168', tt('common.7_days')], ['720', tt('common.30_days')]].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={hours === v} onClick={() => setHours(v)} className={pill(hours === v)}>{l}</button>)}</div></div>
          <div><p className="mb-1.5 px-1 text-[12px] text-[var(--muted)]">{tt('room.how_many_people_can_use')}</p><div role="radiogroup" className="flex gap-1 rounded-full bg-[var(--soft)] p-1">{[['', tt('common.unlimited')], ['1', '1'], ['5', '5'], ['10', '10'], ['25', '25']].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={uses === v} onClick={() => setUses(v)} className={pill(uses === v)}>{l}</button>)}</div></div>
          <Button className="w-full" disabled={creating} aria-busy={creating} onClick={() => create()}>{creating ? tt('common.creating') : tt('room.create_and_copy')}</Button>
        </div>}
      </div>

      {rest.length > 0 && <div>
        <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="flex w-full items-center justify-between rounded-xl px-1 py-1 text-[13px] font-medium text-[var(--muted)] hover:text-[var(--fg)]">{tt('room.other_links', rest.length)}<Icon icon={ArrowDown01Icon} size={16} className={cn('transition-transform', more && 'rotate-180')} /></button>
        {more && <div className="mt-1 max-h-48 overflow-y-auto">{rest.map((i) => (
          <div key={i.id} className="flex items-center gap-2 rounded-xl px-1 py-1.5 hover:bg-[var(--soft)]">
            <div className="min-w-0 flex-1"><p className="truncate text-[13px]">/invite/{i.code.slice(0, 8)}…</p><p className="text-[11.5px] text-[var(--muted)]">{left(i)} · {usage(i)}</p></div>
            <Button size="iconSm" variant="ghost" aria-label={tt('room.copy_invite_link')} title={tt('common.copy')} onClick={() => copy(i.code)}>{copied === i.code ? <span aria-hidden className="text-brand">✓</span> : <Icon icon={Copy01Icon} size={15} />}</Button>
            <Button size="iconSm" variant="ghost" aria-label={tt('room.cancel_invite')} title={tt('room.cancel')} onClick={() => revoke(i)}><Icon icon={Cancel01Icon} size={15} /></Button></div>))}</div>}
      </div>}
    </div>}
  </Dialog>;
}


function RoomSettings({ room, you, members, driver, send, mode, setMode, patch, closeBrowser, cls, open, setOpen, hideTrigger }: { room: any; you: any; members: Member[]; driver: string | null; send: (m: object) => void; mode: 'webrtc' | 'ws'; setMode: (m: 'webrtc' | 'ws') => void; patch: (p: object) => Promise<boolean>; closeBrowser: () => Promise<boolean>; cls: string; open?: boolean; setOpen?: (v: boolean) => void; hideTrigger?: boolean }) {
  const [maxDraft, setMaxDraft] = useState(''); const [pwDraft, setPwDraft] = useState(''); const [pend, setPend] = useState<Set<string>>(new Set()); const pendRef = useRef(new Set<string>());
  type Pg = 'genel' | 'yayin' | 'uyeler' | 'davetler'; const [pg, setPg] = useState<Pg>('genel');
  useEffect(() => { if (open) { setMaxDraft(''); setPwDraft(''); } }, [open]);
  const { billing } = useBilling(); const [smooth, setSmooth] = useSmooth();
  if (!room) return null; const own = !!you?.isMod;
  // The owner's plan sets what this room can use. On a free room, choices only Premium opens carry a badge; only the owner,
  // whose plan it is, gets the upgrade link.
  const plan = room.plan as { name: 'free' | 'premium'; maxQuality: number; maxFps: number; maxMembers: number } | undefined, top = onSale(billing);
  const capped = plan?.name === 'free' ? plan : undefined, maxCap = plan?.maxMembers ?? 50;
  const upsell = !!capped && !!top && (top.maxQuality > capped.maxQuality || top.maxFps > capped.maxFps);
  // Independent pending state per setting: overlapping saves never unlock each other; repeat clicks send one request.
  const busy = (k: string) => pend.has(k);
  const guard = async (key: string, f: () => Promise<boolean>) => { if (pendRef.current.has(key)) return false; pendRef.current.add(key); setPend(new Set(pendRef.current));
    try { return await f(); } finally { pendRef.current.delete(key); setPend(new Set(pendRef.current)); } };
  const run = (key: string, p: object) => guard(key, () => patch(p));
  const maxN = Number(maxDraft); const maxOk = maxDraft !== '' && Number.isInteger(maxN) && maxN >= 1 && (limitless(maxCap) || maxN <= maxCap) && maxN !== room.maxMembers;
  const locked = (k: string) => (room.locked || []).includes(k);
  // Settings the admin locked are not shown at all; with every stream setting locked the whole page goes.
  const stream = ['viewport', 'resolution', 'quality', 'fps', 'codec'].some((k) => !locked(k));
  const trig = hideTrigger ? null : <button className={cls} title={tt('common.room_settings')} aria-label={tt('common.room_settings')} onClick={() => setOpen?.(true)}><Glyph name="settings" /></button>;
  const pages: [Pg, string, any][] = [['genel', tt('common.general'), InformationCircleIcon], ...(own ? [...(stream ? [['yayin', tt('common.stream'), ComputerIcon]] : []), ['uyeler', tt('common.members_2'), UserGroupIcon], ['davetler', tt('room.invites'), Link01Icon]] as [Pg, string, any][] : [])];
  // A page of its own (/r/:id/settings) laid over the room, beside the app's own nav; the stream keeps running underneath and Esc/back returns.
  const head: Record<Pg, [string, string]> = { genel: [tt('common.general'), tt('room.the_rooms_details_access_and')], yayin: [tt('common.stream'), tt('room.these_apply_to_everyone_in')],
    uyeler: [tt('common.members_2'), tt('room.who_joined_their_roles_and')], davetler: [tt('room.invites'), tt('room.links_that_let_people_into')] };
  // A page of its own (/r/:id/settings) laid over the room, in the same layout as the account settings; the stream keeps
  // running underneath and Esc/back returns.
  return <>{trig}{open && createPortal(<div role="dialog" aria-modal aria-label={tt('common.room_settings')} tabIndex={-1} autoFocus className="fixed inset-0 z-[70] overflow-y-auto bg-[var(--bg)] outline-none animate-in fade-in-0 duration-200 max-md:[scrollbar-width:none] max-md:[&::-webkit-scrollbar]:hidden" onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented && e.currentTarget.contains(e.target as Node)) setOpen?.(false); }}>
    <div className="mx-auto max-w-[1200px] px-4 pb-[max(3rem,env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))] sm:px-8 md:pt-12">
    <button onClick={() => setOpen?.(false)} className="-ml-2 mb-3 flex h-9 items-center gap-1 rounded-full px-2 text-[14px] text-[var(--muted)] transition-colors hover:bg-[var(--fg)]/[.05] hover:text-[var(--fg)]"><Icon icon={ArrowLeft01Icon} size={18} />{tt('common.back_to_the_room')}</button>
    <div className="flex min-w-0 items-center gap-4"><span className="grid size-14 shrink-0 place-items-center rounded-[18px] bg-brand/15 text-[24px] font-semibold text-brand">{(room.name || '?').slice(0, 1).toUpperCase()}</span>
      <div className="min-w-0"><h1 className="truncate text-3xl font-semibold tracking-tight sm:text-4xl">{room.name}</h1><p className="text-[14px] text-[var(--muted)]">{tt('common.room_settings')}</p></div></div>
    <div className="mt-8 grid gap-6 md:grid-cols-[232px_minmax(0,1fr)] md:gap-10">
    <nav aria-label={tt('room.room_settings_sections')} className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:sticky md:top-12 md:mx-0 md:flex-col md:self-start md:overflow-visible md:px-0">
      {pages.map(([k, l, ic]) => <button key={k} onClick={() => setPg(k)} aria-current={pg === k ? 'page' : undefined} className={cn('relative flex h-10 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-[12px] px-3 text-[14px] transition-colors', pg === k ? 'text-[var(--fg)]' : 'text-[var(--muted)] hover:bg-[var(--fg)]/[.04] hover:text-[var(--fg)]')}>
        {pg === k && <motion.span layoutId="rs-nav" transition={{ type: 'spring', bounce: 0.18, duration: 0.42 }} className="absolute inset-0 rounded-[12px] bg-[var(--fg)]/[.08]" />}
        <Icon icon={ic} size={18} className="relative" /><span className="relative">{l}</span></button>)}
    </nav>
    <div key={pg} className="op-page min-w-0">
      <PageHead title={head[pg][0]} desc={head[pg][1]} />

      {pg === 'genel' && <>
        <Card title={tt('room.room_details')}>
          <Row t={tt('common.room_owner')}><span className="text-[14px] text-[var(--muted)]">{members.find((m) => m.id === room.ownerId)?.name ?? tt('common.room_owner')}</span></Row>
          <Row t={tt('room.in_the_room_now')}><span className="flex items-center gap-1.5 text-[14px] text-[var(--muted)]"><span className="size-2 rounded-full bg-emerald-500" />{tt('room.online', members.length)}</span></Row>
          <Row t={tt('room.people_limit')}><span className="text-[14px] text-[var(--muted)]">{limitless(room.maxMembers) ? tt('room.no_limit') : tt('room.up_to_people', room.maxMembers)}</span></Row>
        </Card>
        <Card title={tt('room.my_connection')}><Row t={tt('room.stream_connection')} d={tt('room.only_affects_how_you_watch')}>
          <Select value={mode} onChange={(v) => setMode(v as any)} options={[['webrtc', 'WebRTC'], ['ws', 'WebSocket (TCP)']]} /></Row>
          {room.features?.smooth !== false && canSmooth() && <Row t={tt('room.smooth_motion')} d={tt('room.smooth_motion_desc')}><Switch checked={smooth} onCheckedChange={setSmooth} aria-label={tt('room.smooth_motion')} /></Row>}</Card>
        {own ? <>
          <Card title={tt('common.access')}>
            <Row t={tt('room.visibility')} d={tt('room.public_rooms_are_listed_on')}><Select disabled={busy('vis')} value={room.visibility} onChange={(v) => run('vis', { visibility: v })} options={[['private', tt('common.private')], ...(room.features?.public === false && room.visibility !== 'public' ? [] : [['public', tt('common.public')] as [string, string]])]} /></Row>
            <form onSubmit={async (e) => { e.preventDefault(); if (maxOk && (await run('max', { maxMembers: maxN }))) { setMaxDraft(''); toast(tt('room.people_limit_saved')); } }}>
              <Row t={tt('room.max_people')} d={limitless(maxCap) ? (maxDraft !== '' && !maxOk && maxN !== room.maxMembers ? tt('room.enter_a_whole_number_of') : limitless(room.maxMembers) ? tt('room.no_limit_type_a_number') : tt('room.press_the_button_to_remove')) : maxDraft !== '' && !maxOk && maxN !== room.maxMembers ? tt('room.enter_a_whole_number_from', maxCap) : tt('room.from_1_to', maxCap)}>
                <Input type="number" inputMode="numeric" className="w-24" min={1} max={limitless(maxCap) ? undefined : maxCap} placeholder={limitless(room.maxMembers) ? tt('common.unlimited') : String(room.maxMembers)} value={maxDraft} disabled={busy('max')} onChange={(e) => setMaxDraft(e.target.value)} aria-label={tt('room.max_people')} />
                <Button size="sm" type="submit" disabled={!maxOk || busy('max')}>{tt('common.save')}</Button>{limitless(maxCap) && !limitless(room.maxMembers) && <Button size="sm" variant="ghost" type="button" disabled={busy('max')} onClick={async () => { if (await run('max', { maxMembers: NOLIMIT })) { setMaxDraft(''); toast(tt('room.limit_on_people_removed')); } }}>{tt('room.remove_limit')}</Button>}</Row></form>
            {(room.hasPassword || room.features?.passwords !== false) && <form onSubmit={async (e) => { e.preventDefault(); if (pwDraft && (await run('pw', { password: pwDraft }))) { setPwDraft(''); toast(room.hasPassword ? tt('room.password_changed') : tt('room.room_locked_with_a_password')); } }}>
              <Row t={tt('common.room_password')} d={room.hasPassword ? tt('room.a_password_is_set_and') : tt('room.no_password')}>
                {room.features?.passwords !== false && <><Input type="password" autoComplete="new-password" className="w-44" placeholder={room.hasPassword ? tt('common.new_password') : tt('room.set_password')} value={pwDraft} disabled={busy('pw')} onChange={(e) => setPwDraft(e.target.value)} aria-label={tt('common.room_password')} />
                <Button size="sm" type="submit" disabled={!pwDraft || busy('pw')}>{tt('common.save')}</Button></>}
                {room.hasPassword && <Button size="sm" type="button" variant="ghost" disabled={busy('pw')} onClick={async () => { if (await run('pw', { password: null })) { setPwDraft(''); toast(tt('room.password_removed')); } }}>{tt('common.remove')}</Button>}</Row></form>}
          </Card>
          {(room.features?.pointer !== false || room.pointer === false) && <Card title={tt('room.in_the_room_people_can')}>
            <Row t={tt('room.look_here_pointer')} d={tt('room.look_here_pointer_desc')}><Switch checked={room.pointer !== false} disabled={busy('pointer')} onCheckedChange={(v) => run('pointer', { pointer: v })} aria-label={tt('room.look_here_pointer')} /></Row></Card>}
          <Card title={tt('room.danger_zone')} danger><Row t={tt('room.close_browser')} d={tt('room.this_cant_be_undone_the')}>
            <Button variant="outline" className="border-red-500/40 text-red-400 hover:bg-red-500/10" disabled={busy('close')} onClick={async () => { if (await guard('close', closeBrowser)) setOpen?.(false); }}><Icon icon={PowerIcon} size={16} />{tt('common.close')}</Button></Row></Card>
        </> : <p className="px-1 text-[14px] text-[var(--muted)]">{tt('room.the_room_owner_and_moderators_2')}</p>}
      </>}
      {pg === 'yayin' && own && stream && <Card title={tt('common.picture')}>
        {!locked('viewport') && <Row t={tt('common.screen')}><div className="flex rounded-[10px] bg-[rgba(118,118,128,.24)] p-0.5">{([['desktop', tt('common.desktop'), ComputerIcon], ['mobile', tt('common.mobile'), SmartPhone01Icon]] as const).map(([v, l, ic]) =>
          <button key={v} disabled={busy('display')} onClick={() => run('display', { viewport: v })} className={cn('flex h-8 items-center gap-1.5 rounded-[8px] px-3 text-[13px] font-medium transition-colors', room.viewport === v ? 'bg-[#636366] text-white' : 'text-[var(--muted)] hover:text-[var(--fg)]')}><Icon icon={ic} size={15} />{l}</button>)}</div></Row>}
        {!locked('resolution') && <Row t={tt('room.resolution')}><Select disabled={busy('display')} value={`${room.viewW}x${room.viewH}`} onChange={(v) => { const [w, h] = v.split('x').map(Number); run('display', { viewW: w, viewH: h }); }}
          options={[['1920x1080', '1920×1080'], ['1600x900', '1600×900'], ['1366x768', '1366×768'], ['1280x720', '1280×720'], ['1024x768', '1024×768']]} /></Row>}
        {!locked('quality') && <Row t={tt('room.stream_quality')}><Select disabled={busy('quality')} value={room.quality} onChange={(v) => run('quality', { quality: +v })} options={qualityOptions(plan?.maxQuality, top?.maxQuality)} /></Row>}
        {!locked('fps') && <Row t="FPS"><Select disabled={busy('fps')} value={room.fps} onChange={(v) => run('fps', { fps: +v })} options={fpsOptions(plan?.maxFps, top?.maxFps)} /></Row>}
        {upsell && (!locked('quality') || !locked('fps')) && <p className="px-1 pt-1 text-[14px] text-[var(--muted)]">{you?.isOwner ? <>{tt('room.options_like_1080p_and_60')} <Link href={UPGRADE} className="text-brand hover:underline">{tt('common.upgrade_to_premium')}</Link></> : tt('room.higher_quality_and_frame_rates')}</p>}
        {!locked('codec') && <Row t="Codec"><Select disabled={busy('codec')} value={room.codec} onChange={(v) => run('codec', { codec: v })} options={[['h264', 'H.264'], ['vp8', 'VP8']]} /></Row>}
      </Card>}
      {pg === 'uyeler' && own && <MembersPage room={room} you={you} live={members} />}
      {pg === 'davetler' && own && <InvitesPage roomId={room.id} />}
    </div></div></div>
  </div>, document.body)}</>;
}

/** Module level on purpose: defined inside RoomSettings it would remount on every render and close an open select. */
const Row = ({ t, d, children }: { t: string; d?: string; children: React.ReactNode }) => <div className="flex flex-col gap-3 py-4 @lg:flex-row @lg:items-center @lg:justify-between @lg:gap-6"><div className="min-w-0"><p className="text-[14px] font-medium">{t}</p>{d && <p className="mt-0.5 text-[13px] leading-snug text-[var(--muted)]">{d}</p>}</div><div className={cn('flex flex-wrap items-center gap-2 @lg:shrink-0', FILL)}>{children}</div></div>;
/** A group of rows, the same card as the account settings (views/settings/kit Group), with a line between rows. */
function Card({ title, sub, danger, right, children }: { title: string; sub?: string; danger?: boolean; right?: React.ReactNode; children: React.ReactNode }) {
  return <Group title={title} desc={sub} danger={danger} action={right}><div className="-my-4 divide-y divide-[var(--line)]">{children}</div></Group>;
}

type RoomMember = { userId: string; role: string; canControl: boolean; banned: boolean; name: string; username?: string | null; image?: string | null };
function MembersPage({ room, you, live }: { room: any; you: any; live: Member[] }) {
  const [list, setList] = useState<RoomMember[] | null>(null);
  const load = () => api<RoomMember[]>(`/rooms/${room.id}/members`).then(setList).catch((e) => toast.error((e as Error).message));
  useEffect(() => { load(); }, [room.id, live.length]);
  const act = async (uid: string, init: RequestInit & { json?: unknown }, ok?: string) => { try { await api(`/rooms/${room.id}/members/${uid}`, init); if (ok) toast.success(ok); load(); } catch (e) { toast.error((e as Error).message); } };
  const online = new Set(live.map((m) => m.id)); const all = list ?? []; const active = all.filter((m) => !m.banned).sort((a, b) => (b.userId === room.ownerId ? 1 : 0) - (a.userId === room.ownerId ? 1 : 0) || +online.has(b.userId) - +online.has(a.userId));
  const banned = all.filter((m) => m.banned);
  const roleOf = (m: RoomMember) => m.userId === room.ownerId ? tt('common.room_owner') : m.role === 'moderator' ? tt('common.moderator') : m.canControl ? tt('room.control_permission') : tt('common.viewers');
  const item = 'flex h-9 cursor-default select-none items-center gap-2.5 rounded-[8px] px-2.5 text-[14px] outline-none data-[highlighted]:bg-white/10 data-[disabled]:opacity-40';
  return <>
    <Card title={tt('room.members', active.length)}>
      {list === null && <div className="py-4"><Skel rows={3} h={44} /></div>}
      {active.map((m) => { const isOwner = m.userId === room.ownerId, me = m.userId === you?.id, cur = m.role === 'moderator' ? 'mod' : m.canControl ? 'control' : 'viewer';
        const canEdit = !isOwner && !me && (you?.isOwner || m.role !== 'moderator');
        return <div key={m.userId} className="flex items-center gap-3 py-3">
          <span className="relative"><Avatar src={m.image} name={m.name} size={44} /><span className={cn('absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full ring-[3px] ring-[var(--panel)]', online.has(m.userId) ? 'bg-emerald-500' : 'bg-zinc-500')} /></span>
          <div className="min-w-0 flex-1"><p className="flex items-center gap-1.5 truncate text-[15px] font-semibold">{m.name}{isOwner && <Glyph name="crown" size={15} className="text-amber-400" />}{m.role === 'moderator' && <Icon icon={Shield01Icon} size={15} className="text-amber-400" />}{me && <span className="text-[13px] font-normal text-[var(--muted)]">{tt('room.you')}</span>}</p>
            <p className="text-[13px] text-[var(--muted)]">{roleOf(m)}{m.username ? ` · @${m.username}` : ''}</p></div>
          {canEdit && <DM.Root><DM.Trigger asChild><button aria-label={tt('room.options_for', m.name)} className="grid size-9 place-items-center rounded-full text-[var(--muted)] transition-colors hover:bg-white/10 hover:text-[var(--fg)] data-[state=open]:bg-white/10"><Icon icon={MoreVerticalIcon} size={18} /></button></DM.Trigger>
            <DM.Portal><DM.Content align="end" sideOffset={4} className="z-[80] min-w-[200px] rounded-[12px] border border-white/10 bg-[#1c1c1e]/95 p-1.5 text-white shadow-[0_20px_50px_-12px_rgba(0,0,0,.6)] backdrop-blur-xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
              <DM.Sub><DM.SubTrigger className={item}><Icon icon={Shield01Icon} size={16} />{tt('room.change_role')}<Icon icon={ArrowRight01Icon} size={14} className="ml-auto opacity-60" /></DM.SubTrigger>
                <DM.Portal><DM.SubContent sideOffset={6} className="z-[81] min-w-[180px] rounded-[12px] border border-white/10 bg-[#1c1c1e]/95 p-1.5 text-white shadow-xl backdrop-blur-xl">
                  <DM.RadioGroup value={cur} onValueChange={(v) => { if (v !== cur) act(m.userId, { method: 'PATCH', json: v === 'mod' ? { role: 'moderator' } : { ...(m.role === 'moderator' ? { role: 'member' } : {}), canControl: v === 'control' } }, tt('room.role_updated')); }}>
                    {([['viewer', tt('common.viewers')], ['control', tt('room.control_permission')], ...(you?.isOwner ? [['mod', tt('common.moderator')]] : [])] as [string, string][]).map(([v, l]) =>
                      <DM.RadioItem key={v} value={v} className={item}><span className="w-4">{cur === v && <Icon icon={Tick02Icon} size={15} className="text-brand" />}</span>{l}</DM.RadioItem>)}
                  </DM.RadioGroup></DM.SubContent></DM.Portal></DM.Sub>
              {you?.isOwner && room.features?.transfer !== false && <DM.Item className={item} onSelect={async () => { if (await confirmAsk({ title: tt('room.transfer_ownership_to_2', m.name), description: tt('room.if_they_accept_the_room'), confirm: tt('room.send_offer') }))
                api(`/rooms/${room.id}/transfer`, { method: 'POST', json: { userId: m.userId } }).then(() => toast.success(tt('room.offer_sent'))).catch((e) => toast.error((e as Error).message)); }}><Glyph name="crown" size={16} />{tt('room.transfer_ownership')}</DM.Item>}
              <DM.Separator className="mx-2 my-1 h-px bg-white/10" />
              <DM.Item className={cn(item, 'text-[#ff6961]')} onSelect={async () => { if (await confirmAsk({ title: tt('room.remove_from_the_room_2', m.name), description: tt('room.theyre_added_to_the_banned'), confirm: tt('room.remove') })) act(m.userId, { method: 'DELETE' }, tt('room.removed_from_the_room')); }}><Icon icon={UserBlock01Icon} size={16} />{tt('room.remove_from_room')}</DM.Item>
            </DM.Content></DM.Portal></DM.Root>}
        </div>; })}
    </Card>
    <Card title={tt('common.banned_2')}>
      {!banned.length ? <div className="py-2"><p className="text-[15px] font-semibold">{tt('room.no_one_is_banned')}</p><p className="text-[13px] text-[var(--muted)]">{tt('room.people_you_remove_from_the')}</p></div>
        : banned.map((m) => <div key={m.userId} className="flex items-center gap-3 py-3"><Avatar src={m.image} name={m.name} size={36} /><p className="min-w-0 flex-1 truncate text-[15px]">{m.name}</p>
          <Button size="sm" variant="ghost" onClick={async () => { try { await api(`/rooms/${room.id}/bans/${m.userId}`, { method: 'DELETE' }); toast.success(tt('common.ban_removed')); load(); } catch (e) { toast.error((e as Error).message); } }}>{tt('common.unban')}</Button></div>)}
    </Card>
  </>;
}

function InvitesPage({ roomId }: { roomId: string }) {
  const [list, setList] = useState<any[] | null>(null); const [hours, setHours] = useState('24'); const [uses, setUses] = useState(''); const [creating, setCreating] = useState(false);
  const load = () => api<any[]>(`/rooms/${roomId}/invites`).then(setList).catch((e) => toast.error((e as Error).message));
  useEffect(() => { load(); }, [roomId]);
  const url = (c: string) => `${location.origin}/invite/${c}`;
  const copy = (c: string) => navigator.clipboard?.writeText(url(c)).then(() => toast.success(tt('room.link_copied')), () => toast.error(tt('common.couldnt_copy')));
  const left = (i: any) => { if (!i.expiresAt) return tt('common.no_expiry'); const ms = new Date(i.expiresAt).getTime() - Date.now(); if (ms <= 0) return tt('room.full'); const h = Math.round(ms / 3600_000); return h < 1 ? tt('common.min', Math.max(1, Math.round(ms / 60_000))) : h < 48 ? tt('room.h', h) : tt('room.days', Math.round(h / 24)); };
  const create = async () => { if (creating) return; setCreating(true);
    try { const inv = await api<any>(`/rooms/${roomId}/invites`, { method: 'POST', json: { expiresInHours: +hours, ...(uses ? { maxUses: +uses } : {}) } }); await load(); copy(inv.code); }
    catch (e) { toast.error((e as Error).message || tt('room.couldnt_create_the_invite')); } finally { setCreating(false); } };
  return <>
    <Card title={tt('room.new_invite_link')}><div className="flex flex-wrap items-center gap-2 py-4">
      <Select className="@max-lg:w-full" value={hours} onChange={setHours} options={[['1', tt('room.valid_for_1_hour')], ['24', tt('room.valid_for_1_day')], ['168', tt('room.valid_for_7_days')], ['720', tt('room.valid_for_30_days')]]} />
      <Input className="@lg:w-36" type="number" min={1} placeholder={tt('room.unlimited_uses')} value={uses} onChange={(e) => setUses(e.target.value)} aria-label={tt('room.use_limit')} />
      <Button className="@max-lg:w-full" disabled={creating} onClick={create}><Icon icon={Add01Icon} size={16} />{creating ? tt('common.creating') : tt('room.create_and_copy')}</Button></div></Card>
    <section className="mb-5 overflow-hidden rounded-[22px] border border-[var(--line)] bg-[var(--panel)]">
      <h3 className="px-5 pt-5 text-[15px] font-semibold sm:px-6">{tt('room.active_invites')}</h3>
      <div className="mt-3 grid grid-cols-[1fr_90px_80px_40px] items-center gap-3 border-y border-[var(--line)] px-6 py-2.5 text-[12px] font-medium text-[var(--muted)] max-sm:grid-cols-[1fr_60px_66px_40px] max-sm:gap-2 max-sm:pl-4 max-sm:pr-2"><span>{tt('room.link')}</span><span>{tt('room.left')}</span><span>{tt('room.uses')}</span><span /></div>
      {list === null ? <div className="p-5"><Skel rows={2} h={36} /></div> : !list.length ? <p className="px-6 py-5 text-[14px] text-[var(--muted)]">{tt('room.no_active_invites')}</p>
        : list.map((i) => <div key={i.id} className="grid grid-cols-[1fr_90px_80px_40px] items-center gap-3 border-t border-[var(--line)] px-6 first:border-t-0 max-sm:grid-cols-[1fr_60px_66px_40px] max-sm:gap-2 max-sm:pl-4 max-sm:pr-2 py-3 text-[14px]">
          <button onClick={() => copy(i.code)} title={tt('common.copy')} className="min-w-0 truncate text-left font-mono text-[13px] hover:text-brand"><span className="max-sm:hidden">{url(i.code)}</span><span className="sm:hidden">{i.code}</span></button>
          <span>{left(i)}</span><span className="tabular-nums">{i.uses}{i.maxUses ? `/${i.maxUses}` : ''}</span>
          <button aria-label={tt('room.cancel_invite')} title={tt('room.cancel')} className="grid size-8 place-items-center rounded-full text-[var(--muted)] hover:bg-white/10 hover:text-[#ff6961]" onClick={async () => { try { await api(`/rooms/${roomId}/invites/${i.id}`, { method: 'DELETE' }); load(); } catch (e) { toast.error((e as Error).message); } }}><Icon icon={Delete02Icon} size={16} /></button></div>)}
    </section>
    <p className="px-1 text-[13px] text-[var(--muted)]">{tt('room.click_a_link_to_copy')}</p>
  </>;
}

const EMOJI = ['👍', '😂', '❤️', '🔥', '😮', '👏', '🎉', '😢'];
function Reactions({ send, cls, emoji, sounds }: { send: (m: object) => void; cls: string; emoji: boolean; sounds: boolean }) {
  const [hear, setHear] = useState(soundsOn); const label = emoji && sounds ? tt('sound.reactions_and_sounds') : emoji ? tt('room.send_a_reaction') : tt('admin.settings.sound_effects');
  return <Pop.Root>
    <Pop.Trigger asChild><button className={cls} title={label} aria-label={label}><Glyph name="smile" /></button></Pop.Trigger>
    <Pop.Portal><Pop.Content side="top" sideOffset={10} collisionPadding={8} className="z-50 w-[344px] max-w-[calc(100vw-16px)] rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-1.5 shadow-[0_12px_32px_-12px_rgba(0,0,0,.4)] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95">
      {emoji && <div className="grid grid-cols-8">{EMOJI.map((e) => <button key={e} onClick={() => send({ t: 'react', e })} className="grid h-10 w-full place-items-center rounded-xl text-2xl transition-transform hover:scale-125 hover:bg-[var(--soft)] active:scale-95">{e}</button>)}</div>}
      {sounds && <div className={cn('grid grid-cols-4 gap-1', emoji && 'mt-1.5 border-t border-[var(--line)] pt-1.5')}>
        {SOUNDS.map(([id, face, name]) => <button key={id} onClick={() => send({ t: 'sound', s: id })} className="group flex h-14 w-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors hover:bg-[var(--soft)]">
          <span className="text-xl transition-transform group-hover:-rotate-12 group-hover:scale-125 group-active:scale-90">{face}</span><span className="max-w-[74px] truncate text-[11px] text-[var(--muted)]">{tt(name)}</span></button>)}
        <label className="col-span-4 flex h-10 cursor-pointer items-center justify-between gap-3 px-2 text-[13px]">{tt('sound.hear_sound_effects')}<Switch checked={hear} onCheckedChange={(v) => { setHear(v); setSoundsOn(v); }} /></label></div>}
    </Pop.Content></Pop.Portal>
  </Pop.Root>;
}

function Queue({ items, me, mod, canPlay, send }: { items: QItem[]; me?: string; mod: boolean; canPlay: boolean; send: (m: object) => void }) {
  const [v, setV] = useState('');
  const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
  return <>
    <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 pb-2">
      {!items.length && <div className="flex h-full flex-col items-center justify-center px-6 text-center">
        <div className="text-xl font-semibold">{tt('room.the_queue_is_empty')}</div><p className="mt-1.5 text-sm text-[var(--muted)]">{tt('room.add_a_link_or_a_2')}</p></div>}
      {items.map((it, i) => { const voted = !!me && it.votes.includes(me); return (
        <div key={it.id} className="group flex items-center gap-3 rounded-2xl border border-[var(--line)] p-3">
          <button onClick={() => send({ t: 'q-vote', id: it.id })} title={voted ? tt('room.take_back_vote') : tt('room.vote')} className={cn('flex w-10 shrink-0 flex-col items-center rounded-xl py-1 text-xs tabular-nums transition-colors', voted ? 'bg-brand/10 text-brand' : 'bg-[var(--soft)] text-[var(--muted)] hover:text-[var(--fg)]')}>
            <Icon icon={ArrowUp01Icon} size={16} />{it.votes.length}</button>
          <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{i === 0 && <span className="mr-1.5 rounded-md bg-[var(--fg)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--bg)]">{tt('room.next')}</span>}{host(it.url)}</div>
            <div className="truncate text-xs text-[var(--muted)]" title={it.url}>{it.byName} · {it.url}</div></div>
          {canPlay && <button onClick={() => send({ t: 'q-play', id: it.id })} title={tt('room.open_now')} className="grid h-8 w-8 place-items-center rounded-xl bg-[var(--fg)] text-[var(--bg)] hover:opacity-90"><Icon icon={PlayIcon} size={14} /></button>}
          {(mod || it.by === me) && <button onClick={() => send({ t: 'q-remove', id: it.id })} title={tt('common.remove')} aria-label={tt('room.remove_from_queue', it.url)} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-[var(--muted)] hover:bg-[var(--soft)] focus-visible:opacity-100 sm:h-8 sm:w-8 [@media(hover:hover)_and_(not_(any-pointer:coarse))]:opacity-0 [@media(hover:hover)_and_(not_(any-pointer:coarse))]:group-hover:opacity-100"><Icon icon={Cancel01Icon} size={14} /></button>}
        </div>); })}
    </div>
    <form className="flex gap-2 p-3" onSubmit={(e) => { e.preventDefault(); if (v.trim()) { send({ t: 'q-add', text: v }); setV(''); } }}>
      <Input value={v} maxLength={2000} onChange={(e) => setV(e.target.value)} placeholder={tt('room.add_a_link_or_a')} className="h-10 rounded-full bg-[var(--soft)] px-4" />
      <Button size="icon" className="h-10 w-10 shrink-0 rounded-full" title={tt('room.add_to_queue')}><Icon icon={Add01Icon} size={16} /></Button>
    </form></>;
}

function Shortcuts({ cls, open, setOpen, hideTrigger, onTour }: { cls: string; open: boolean; setOpen: (v: boolean) => void; hideTrigger?: boolean; onTour: () => void }) {
  const rows: [string[], string][] = [[['?'], tt('room.open_this_list')], [['P'], tt('room.open_close_panel')], [['M'], tt('room.mute_unmute')], [['F'], tt('room.full_screen')], [['C'], tt('room.theatre_mode')], [['L'], tt('room.lock_the_mouse')], [['Z'], tt('room.magnifier')], [['T'], tt('voice.microphone_on_off')], [['Shift', 'Esc'], tt('room.release_the_keyboard_from_the')], [['Ctrl', 'V'], tt('room.paste_your_clipboard_into_the')], [['Alt', tt('room.click')], tt('room.point_something_out_to_everyone')]];
  return <Dialog open={open} onOpenChange={setOpen} title={tt('room.keyboard_shortcuts')} description={tt('room.once_you_click_the_shared')}
    trigger={hideTrigger ? undefined : <button className={cls} title={tt('room.shortcuts')} aria-label={tt('room.keyboard_shortcuts')}><Icon icon={KeyboardIcon} size={18} /></button>}>
    <ul className="divide-y divide-[var(--line)]">{rows.map(([keys, label]) => <li key={label} className="flex items-center justify-between py-2.5 text-sm"><span>{label}</span>
      <span className="flex gap-1">{keys.map((k) => <kbd key={k} className="min-w-7 rounded-lg border border-[var(--line)] bg-[var(--soft)] px-2 py-0.5 text-center font-sans text-xs">{k}</kbd>)}</span></li>)}</ul>
    <Button variant="outline" size="sm" className="mt-4 w-full" onClick={onTour}>{tt('room.show_the_tour_again')}</Button>
  </Dialog>;
}

const FEED: Record<string, (e: FeedEv) => string> = {
  join: (e) => tt('room.joined', e.name), leave: (e) => tt('room.left_2', e.name), grant: (e) => tt('room.was_given_control_permission', e.name), revoke: (e) => tt('room.lost_control_permission', e.name),
  mod: (e) => tt('room.became_a_moderator', e.name), unmod: (e) => tt('room.is_no_longer_a_moderator', e.name), owner: (e) => tt('room.became_the_room_owner', e.name), circuit: (e) => tt('room.refreshed_the_connection', e.name),
  'q-played': (e) => tt('room.opened_one_from_the_queue', e.name), started: () => tt('room.browser_started'), ended: (e) => tt('room.browser_closed', e.text ? ` · ${REASONS[e.text] || e.text}` : ''), crashed: () => tt('room.the_browser_crashed_recovering'), break: (e) => tt('room.called_a_break_2', e.name, e.text), 'break-ext': (e) => tt('room.extended_the_break', e.name), poll: (e) => tt('room.started_a_poll', e.name), wheel: (e) => tt('room.spun_the_wheel_2', e.name, e.text ?? ''),
};
function Activity({ feed }: { feed: FeedEv[] }) {
  if (!feed.length) return null;
  const host = (u?: string) => { if (!u) return ''; try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u.replace(/^www\./, ''); } };
  return <section className="mt-4 border-t border-[var(--line)] px-2 pt-4" aria-label={tt('room.room_activity')}>
    <h3 className="mb-2 text-xs font-medium text-[var(--muted)]">{tt('room.activity_last_24_hours')}</h3>
    <ol className="relative space-y-2.5 border-l border-[var(--line)] pl-4">{feed.slice(0, 40).map((e, i) => (
      <li key={e.at + e.k + i} className="relative text-[13px] leading-snug">
        <span className={cn('absolute -left-[21px] top-1.5 h-2 w-2 rounded-full ring-4 ring-[var(--panel)]', e.k === 'crashed' ? 'bg-red-500' : e.k === 'owner' ? 'bg-amber-400' : e.k === 'join' || e.k === 'started' ? 'bg-brand' : 'bg-[var(--mist)]')} />
        {(FEED[e.k] ?? (() => e.k))(e)}{e.k === 'q-played' && host(e.text) && <span className="text-[var(--muted)]"> · {host(e.text)}</span>}
        <time className="block text-[11px] text-[var(--muted)]">{new Date(e.at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</time>
      </li>))}</ol>
  </section>;
}

const REASONS: Record<string, string> = { quota: tt('room.the_room_owners_browser_time'), idle: tt('room.looks_like_you_dozed_off'), 'max duration': tt('room.the_session_reached_its_maximum'), 'no viewers': tt('room.the_browser_closed_because_no'), 'stopped by owner': tt('room.an_admin_closed_the_browser'), 'browser crashed': tt('room.the_browser_crashed'), 'browser gone': tt('room.the_browser_process_ended_unexpectedly'), 'worker unhealthy': tt('room.the_server_running_the_browser'), 'stream failed': tt('room.couldnt_start_the_stream_2'), 'killed by admin': tt('room.the_server_admin_closed_the'), 'ended by admin': tt('room.the_server_admin_ended_the'), 'room ended': tt('room.this_room_has_ended'), 'session lost': tt('room.the_server_lost_track_of'), 'worker lost': tt('room.couldnt_reach_the_server_running') };

type SubOpt = { label: string; on: () => void; checked?: boolean };
type MoreItem = { label: string; icon: any; on: () => void; off?: boolean; danger?: boolean; sw?: boolean; val?: string; sep?: boolean; keep?: boolean; sub?: SubOpt[]; custom?: { label: string; max: number; on: (mins: number) => void } };
/** Settings menu, iOS style: grouped rows, a custom scroll area, and rows with › slide to their own page. */
function More({ cls, items }: { cls: string; items: MoreItem[] }) {
  const [open, setOpen] = useState(false); const [page, setPage] = useState<string | null>(null);
  const sub = items.find((it) => it.label === page); const [cv, setCv] = useState('');
  const cn_ = Number(cv); const cOk = /^\d+$/.test(cv) && cn_ >= 1 && cn_ <= (sub?.custom?.max ?? 0);
  const row = 'flex h-10 max-sm:h-12 max-sm:text-[16px] w-full items-center gap-3 rounded-[12px] px-2 text-left text-[14px] transition-colors hover:bg-white/[.08] disabled:opacity-40';
  const sheet = useMedia('(max-width: 1023px) and (orientation: portrait)');
  const ease = [0.22, 1, 0.36, 1] as const;
  const body = <>
      <AnimatePresence mode="popLayout" initial={false}>
        {sub?.sub ? <motion.div key={sub.label} initial={{ x: 16, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 16, opacity: 0 }} transition={{ duration: 0.18, ease }} className="p-1.5">
            <button onClick={() => setPage(null)} className="flex h-11 w-full items-center gap-1 rounded-[14px] px-2 text-[14px] text-brand hover:bg-white/[.08]"><Icon icon={ArrowLeft01Icon} size={18} />{tt('common.back')}<span className="ml-auto mr-2 font-medium text-white">{sub.label}</span></button>
            <div className="mx-3 my-1.5 h-px bg-white/10" />
            {sub.sub.map((o) => <button key={o.label} onClick={() => { o.on(); setOpen(false); setPage(null); }} className={row}>
              <span className="min-w-0 flex-1 truncate">{o.label}</span>{o.checked && <Icon icon={Tick02Icon} size={18} className="text-brand" />}</button>)}
            {sub.custom && <form className="mt-1 flex items-center gap-2 rounded-[14px] bg-white/[.06] p-1.5 pl-3" onSubmit={(e) => { e.preventDefault(); if (!cOk) return; sub.custom!.on(cn_); setCv(''); setOpen(false); setPage(null); }}>
              <span className="text-[14px] text-white/60">{sub.custom.label}</span>
              <input autoFocus={!sheet} inputMode="numeric" value={cv} onChange={(e) => setCv(e.target.value.replace(/\D/g, '').slice(0, 3))} placeholder={`1–${sub.custom.max}`} aria-label={tt('room.minutes_2', sub.custom.label)} className="h-8 w-14 min-w-0 rounded-lg bg-black/30 px-2 text-center text-[14px] tabular-nums outline-none placeholder:text-white/30 focus:ring-2 focus:ring-brand" />
              <span className="text-[13px] text-white/50">{tt('room.min')}</span>
              <button disabled={!cOk} className="ml-auto h-8 rounded-full bg-brand px-3 text-[13px] font-semibold text-[#06141d] transition-opacity disabled:opacity-30">{tt('room.start')}</button>
            </form>}
          </motion.div>
          : <motion.div key="root" initial={{ x: -16, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -16, opacity: 0 }} transition={{ duration: 0.18, ease }}>
            <ScrollArea type="hover" className="max-h-[min(70dvh,560px,calc(var(--radix-popover-content-available-height,100dvh)-8px))] overflow-hidden" viewportClassName="max-h-[inherit] p-1.5" scrollbarClassName="w-1.5 border-l-0 py-2 pl-0 pr-0.5">
                {items.map((it) => <Fragment key={it.label}>
                  {it.sep && <div className="mx-3 my-1.5 h-px bg-white/10" />}
                  <button disabled={it.off} role={it.sw !== undefined ? 'menuitemcheckbox' : 'menuitem'} aria-checked={it.sw} aria-haspopup={it.sub ? 'menu' : undefined}
                    onClick={() => { if (it.sub) { setPage(it.label); return; } if (!it.keep && it.sw === undefined) setOpen(false); it.on(); }}
                    className={cn(row, it.danger && 'text-[#ff453a]')}>
                    <span className={cn('grid size-7 shrink-0 place-items-center rounded-[8px]', it.danger ? 'bg-[#ff453a]/15' : 'bg-white/[.08]')}><Icon icon={it.icon} size={16} /></span>
                    <span className="min-w-0 flex-1 truncate">{it.label}</span>
                    {it.val && <span className="text-[14px] text-white/50">{it.val}</span>}
                    {it.sub && <Icon icon={ArrowRight01Icon} size={16} className="-ml-1 text-white/40" />}
                    {it.sw !== undefined && <span aria-hidden className={cn('relative h-[26px] w-[44px] shrink-0 rounded-full transition-colors duration-200', it.sw ? 'bg-brand' : 'bg-[rgba(120,120,128,.32)]')}>
                      <span className={cn('absolute left-[2px] top-[2px] size-[22px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,.15),0_3px_1px_rgba(0,0,0,.06)] transition-transform duration-200 ease-[cubic-bezier(.22,1,.36,1)]', it.sw && 'translate-x-[18px]')} /></span>}
                  </button></Fragment>)}
            </ScrollArea>
          </motion.div>}
      </AnimatePresence>
  </>;
  const change = (v: boolean) => { setOpen(v); if (!v) setPage(null); };
  const trig = <button className={cls} title={tt('room.more')} aria-label={tt('room.more')}><Glyph name="more" /></button>;
  if (sheet) return <Drawer.Root open={open} onOpenChange={change}>
    <Drawer.Trigger asChild>{trig}</Drawer.Trigger>
    <Drawer.Portal><Drawer.Overlay className="fixed inset-0 z-50 bg-black/50" />
      <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-lg overflow-hidden rounded-t-[24px] bg-[#1e1e20] pb-[env(safe-area-inset-bottom)] text-white outline-none">
        <div className="mx-auto my-2.5 h-1 w-10 rounded-full bg-white/25" /><Drawer.Title className="sr-only">{tt('room.more')}</Drawer.Title><Drawer.Description className="sr-only">{tt('room.room_options')}</Drawer.Description>
        <div className="relative overflow-hidden px-1.5">{body}</div>
      </Drawer.Content></Drawer.Portal>
  </Drawer.Root>;
  return <Pop.Root open={open} onOpenChange={change}>
    <Pop.Trigger asChild>{trig}</Pop.Trigger>
    <Pop.Portal><Pop.Content side="top" align="end" sideOffset={12} collisionPadding={8} className="z-50 w-72 overflow-hidden rounded-[18px] border-0 p-0 bg-[rgba(30,30,32,.94)] text-white shadow-[0_24px_64px_rgba(0,0,0,.5)] ring-1 ring-white/10 backdrop-blur-2xl data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-2">
      {body}
    </Pop.Content></Pop.Portal>
  </Pop.Root>;
}

/** Search hit with the matched part emphasised (plain text, no HTML injection). */
function hilite(text: string, q: string) {
  const i = text.toLocaleLowerCase(locale).indexOf(q.toLocaleLowerCase(locale)); if (i < 0 || !q) return text;
  return <>{text.slice(0, i)}<mark className="rounded bg-brand/25 text-inherit">{text.slice(i, i + q.length)}</mark>{text.slice(i + q.length)}</>;
}

type Saved = { id: string; body: string; createdAt: string; name: string | null; savedAt: string };
function SavedDialog({ roomId, open, onOpenChange, onGo, onRemove }: { roomId: string; open: boolean; onOpenChange: (v: boolean) => void; onGo: (id: string) => void; onRemove: (id: string) => Promise<boolean> }) {
  const [items, setItems] = useState<Saved[] | null>(null); const [next, setNext] = useState<string | null>(null); const [busy, setBusy] = useState(false); const gen = useRef(0);
  const [err, setErr] = useState(''); const [q, setQ] = useState(''); const [dq, setDq] = useState('');
  useEffect(() => { const t = setTimeout(() => setDq(q.trim()), 300); return () => clearTimeout(t); }, [q]);
  const loadRef = useRef<() => void>(() => {}); useEffect(() => { loadRef.current = () => load(); });  /* latest query, not the render that started the removal */
  const load = async (cursor?: string) => { const my = cursor ? gen.current : ++gen.current; setBusy(true);
    try { const p = new URLSearchParams({ ...(cursor && { cursor }), ...(dq && { q: dq }) }); const r = await api<{ items: Saved[]; next: string | null }>(`/rooms/${roomId}/saved?${p}`); if (my !== gen.current) return; setErr('');
      const got = r.items.filter((x) => !removing.current.has(x.id) && !gone.current.has(x.id)); setItems((p) => (cursor && p ? [...p, ...got.filter((x) => !p.some((y) => y.id === x.id))] : got)); setNext(r.next); }
    catch (e) { if (my !== gen.current) return; if (cursor) toast.error((e as Error).message); else setErr((e as Error).message || tt('common.couldnt_load')); } finally { if (my === gen.current) setBusy(false); } };
  useEffect(() => { if (open) { setItems(null); setNext(null); setErr(''); load(); } else gone.current.clear(); }, [open, dq]);
  useEffect(() => { if (!open) setQ(''); }, [open]);
  const hl = (t: string) => { if (!dq) return t; const i = t.toLocaleLowerCase(locale).indexOf(dq.toLocaleLowerCase(locale)); return i < 0 ? t : <>{t.slice(0, i)}<mark className="rounded bg-brand/25 text-inherit">{t.slice(i, i + dq.length)}</mark>{t.slice(i + dq.length)}</>; };
  const removing = useRef(new Set<string>()); const gone = useRef(new Set<string>());  /* removed this session: a fetch that raced the DELETE can't bring it back */  /* removals in flight: a list fetched meanwhile must not show them */
  const view = useRef({ dq: '', next: null as string | null }); view.current = { dq, next };
  const remove = async (it: Saved) => { const g = gen.current; removing.current.add(it.id); setItems((p) => p && p.filter((x) => x.id !== it.id));
    const ok = await onRemove(it.id); if (ok) gone.current.add(it.id); removing.current.delete(it.id); if (ok) setItems((p) => p && p.filter((x) => x.id !== it.id)); else setItems((p) => { if (!p) return p;
      /* Put it back without reloading (loaded pages stay): only if it matches the search shown now and falls inside the loaded range. */
      const cmp = (a: Saved, b: Saved) => +new Date(b.savedAt) - +new Date(a.savedAt) || (b.id < a.id ? -1 : b.id > a.id ? 1 : 0);  /* same order as the server */
      const term = view.current.dq.toLocaleLowerCase(locale); if (term && !`${it.body} ${it.name ?? ''}`.toLocaleLowerCase(locale).includes(term)) return p;
      const last = p[p.length - 1]; if (g !== gen.current && view.current.next && last && cmp(it, last) > 0) return p;  /* belongs to a page not loaded yet */
      return [it, ...p.filter((x) => x.id !== it.id)].sort(cmp); }); };
  return <Dialog open={open} onOpenChange={onOpenChange} title={tt('room.saved')} description={tt('room.messages_you_saved_in_this')}>
    <div className="relative mb-3"><Input value={q} onChange={(e) => setQ(e.target.value)} maxLength={100} placeholder={tt('room.search_saved')} aria-label={tt('room.search_saved_messages')} />
      {q && <button aria-label={tt('room.clear_search')} onClick={() => setQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)] hover:text-[var(--fg)]">✕</button>}</div>
    <div className="max-h-[60dvh] space-y-2 overflow-y-auto">
      {err && !items ? <div className="py-6 text-center text-sm"><p className="text-[var(--muted)]">{tt('room.couldnt_load_saved_messages', err)}</p><Button variant="outline" size="sm" className="mt-3" onClick={() => { setErr(''); load(); }}>{tt('common.try_again')}</Button></div>
      : items === null ? Array.from({ length: 3 }, (_, i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-[var(--soft)]" />)
        : !items.length ? <p className="py-6 text-center text-sm text-[var(--muted)]">{dq ? tt('room.no_results') : tt('room.you_havent_saved_any_messages')}</p>
        : items.map((it) => <div key={it.id} className="group flex items-start gap-2 rounded-xl border border-[var(--line)] p-3 text-sm">
          <button className="min-w-0 flex-1 text-left" onClick={() => onGo(it.id)} title={tt('room.go_to_message')}><div className="text-[11px] text-[var(--muted)]">{hl(it.name ?? tt('room.deleted_user'))} · {new Date(it.createdAt).toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' })}</div>
            <div className="line-clamp-3 break-words">{hl(it.body)}</div></button>
          <button aria-label={tt('room.remove_from_saved_2')} title={tt('room.remove_from_saved_2')} onClick={() => remove(it)} className="shrink-0 text-[var(--muted)] hover:text-red-500">✕</button></div>)}
      {next && <Button variant="outline" className="w-full" disabled={busy || q.trim() !== dq} onClick={() => load(next)}>{busy ? tt('common.loading') : tt('room.more')}</Button>}
    </div></Dialog>;
}

/** For a few seconds after the picture starts: whose Premium gives the room its 1080p / 60 FPS, or, to a free room's owner,
 *  where a sharper picture for the friends comes from. Other viewers of a free room see nothing. */
function QualityChip({ room, live, isOwner, ownerName, style, round }: { room: any; live: boolean; isOwner: boolean; ownerName?: string; style: React.CSSProperties; round?: string }) {
  const plan = room?.plan as { name: 'free' | 'premium'; role?: { name: string; color: string; badge?: string } | null } | undefined;
  const { billing } = useBilling(); const top = onSale(billing);
  // `height` is what really comes: a browser window lower than the chosen quality gives no more lines than it has.
  const q = room?.height ?? room?.quality ?? 720, fps = room?.fps ?? 30, premium = !!top && plan?.name === 'premium' && (q > 720 || fps > 30), freeOwner = plan?.name === 'free' && isOwner && (top?.maxQuality ?? 0) > q;
  const [show, setShow] = useState(false);
  useEffect(() => { if (!live || !(premium || freeOwner)) { setShow(false); return; } setShow(true); const t = setTimeout(() => setShow(false), 9000); return () => clearTimeout(t); }, [live, premium, freeOwner, q, fps]);
  return <div style={style} className={cn('pointer-events-none absolute z-20', round)}><AnimatePresence>{show && <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} transition={{ duration: 0.35, ease: Q_EASE }}
    className="pointer-events-auto absolute bottom-3 left-3 flex items-center gap-2 rounded-full border border-white/10 bg-black/60 py-1.5 pl-2.5 pr-2 text-[12.5px] text-white shadow-lg backdrop-blur-md">
    {premium ? <>{plan?.role?.badge ? <RoleBadge k={plan.role.badge} size={15} /> : <span className="size-2 rounded-full" style={{ background: plan?.role?.color ?? '#E0A100' }} />}
      <span className="font-semibold tabular-nums">{q}p · {fps} FPS</span><span className="pr-1 text-white/60">{ownerName ? tt('room.premium_from', ownerName) : tt('room.premium_room')}</span></>
      : <><span className="font-semibold tabular-nums">{q}p · {fps} FPS</span><Link href={UPGRADE} className="text-white/70 underline-offset-2 transition-colors hover:text-white hover:underline">{tt('room.get_1080p_with_premium')}</Link></>}
    <button onClick={() => setShow(false)} aria-label={tt('common.close')} className="grid size-5 place-items-center rounded-full text-white/50 transition-colors hover:bg-white/10 hover:text-white"><Icon icon={Cancel01Icon} size={12} /></button>
  </motion.div>}</AnimatePresence></div>;
}

/** Beside the head count while the room's browser goes out through the owner's own connection: everyone sees it. */
function HomeBadge({ home }: { home: { name: string } | null }) {
  return <AnimatePresence>{home && <motion.span key="home" title={`${tt('room.uses_the_internet_of', home.name)}. ${tt('room.sites_see_their_address')}`} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ type: 'spring', bounce: 0.3, duration: 0.5 }}
    className="ml-1 inline-flex min-w-0 items-center gap-1 text-[#9cc8e6]"><Icon icon={Route01Icon} size={13} className="shrink-0" /><span className="truncate">{tt('room.internet_of', home.name)}</span></motion.span>}</AnimatePresence>;
}
