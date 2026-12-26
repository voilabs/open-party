import { absApi } from '@/lib/runtime';
// The chat's picture side: showing a message's picture/GIF/sticker, the picker, attachments before sending, the pinned card.
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowDown01Icon, ArrowUp01Icon, Cancel01Icon, PinIcon, Search01Icon } from '@hugeicons/core-free-icons';
import { tt } from '@/i18n';
import { Avatar, Icon } from '@/components/ui';
import { createPortal } from 'react-dom';
import { api, cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Emoji } from '@/lib/emoji';

export type Media = { type: 'image' | 'gif' | 'sticker'; url: string; w: number; h: number };
export type Draft = { blob: Blob; preview: string; w: number; h: number };
export const mediaLabel = (t?: string | null) => (t === 'gif' ? 'GIF' : t === 'sticker' ? tt('room.sticker') : t ? tt('room.image') : '');

const stickerUrl = (c: string) => `https://fonts.gstatic.com/s/e/notoemoji/latest/${c}/512.webp`;
const STICKERS = ['1f602', '1f923', '1f60d', '1f970', '1f60e', '1f914', '1f62d', '1f621', '1f631', '1f973', '1f480', '1f525', '2764_fe0f', '1f44d', '1f44f', '1f64f',
  '1f440', '1f389', '1f4af', '1f37f', '1f47b', '1f921', '1f92f', '1f634', '1f97a', '1f60f', '1f644', '1f92b', '1f971', '1f62c', '1f913', '1f600'];

/** Pictures larger than this are re-encoded before upload; GIFs are sent as they are so they keep moving. */
const MAX_SIDE = 2560, MAX_BYTES = 8 * 1024 * 1024;
export async function prepare(file: Blob): Promise<Draft> {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) throw new Error(tt('common.upload_a_png_jpeg_webp'));
  const bmp = await createImageBitmap(file); let { width: w, height: h } = bmp; let blob = file;
  if (file.type !== 'image/gif' && (Math.max(w, h) > MAX_SIDE || file.size > 2 * 1024 * 1024)) {
    const k = Math.min(1, MAX_SIDE / Math.max(w, h)); w = Math.round(w * k); h = Math.round(h * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(bmp, 0, 0, w, h);
    blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error(tt('room.couldnt_prepare_the_image')))), 'image/webp', 0.88));
  }
  bmp.close?.();
  if (blob.size > MAX_BYTES) throw new Error(tt('room.the_file_is_larger_than'));
  return { blob, preview: URL.createObjectURL(blob), w, h };
}
/** The stage as it is right now: the WebRTC video, or the canvas the WebSocket fallback draws on. */
export async function grabFrame(src: HTMLVideoElement | HTMLCanvasElement | null): Promise<Blob | null> {
  if (!src) return null; const w = src instanceof HTMLVideoElement ? src.videoWidth : src.width, h = src instanceof HTMLVideoElement ? src.videoHeight : src.height;
  if (!w || !h) return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(src, 0, 0, w, h);
  return new Promise((ok) => c.toBlob(ok, 'image/webp', 0.9));
}
export async function upload(roomId: string, d: Draft): Promise<Media> {
  const fd = new FormData(); fd.append('file', d.blob, `chat.${d.blob.type.split('/')[1] || 'png'}`);
  const r = await api<{ url: string }>(`/rooms/${roomId}/media`, { method: 'POST', body: fd });
  return { type: 'image', url: r.url, w: d.w, h: d.h };
}

/** Fits a picture into the chat column without the layout jumping once it loads. */
function fit(m: { w: number; h: number }, maxW: number, maxH: number) { const k = Math.min(1, maxW / m.w, maxH / m.h); return { width: Math.round(m.w * k), height: Math.round(m.h * k) }; }

export function MediaView({ m, onLoad }: { m: Media; onLoad?: () => void }) {
  const [open, setOpen] = useState(false); const [bad, setBad] = useState(false);
  if (bad) return <p className="mt-1 text-[12.5px] italic text-[var(--muted)]">{tt('room.image_couldnt_load')}</p>;
  if (m.type === 'sticker') return <img src={absApi(m.url)} alt={tt('room.sticker')} width={112} height={112} loading="lazy" onLoad={onLoad} onError={() => setBad(true)} className="mt-1 size-28 select-none object-contain" draggable={false} />;
  const s = fit(m, 280, 260);
  return <>
    <button type="button" onClick={() => setOpen(true)} aria-label={tt('room.enlarge')} className="mt-1 block max-w-full overflow-hidden rounded-xl bg-white/[.04] transition-opacity hover:opacity-90" style={{ width: s.width, aspectRatio: `${m.w} / ${m.h}` }}>
      <img src={absApi(m.url)} alt={m.type === 'gif' ? 'GIF' : tt('room.image')} loading="lazy" onLoad={onLoad} onError={() => setBad(true)} className="h-full w-full object-cover" draggable={false} />
    </button>
    {open && <Lightbox src={m.url} onClose={() => setOpen(false)} />}
  </>;
}

/** The picture over everything, at the largest size the window allows; a click outside it or Esc closes it. */
function Lightbox({ src, onClose }: { src: string; onClose: () => void }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true); }, [onClose]);
  return createPortal(<motion.div role="dialog" aria-modal aria-label={tt('room.image')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose}
    className="fixed inset-0 z-[200] flex flex-col items-center justify-center gap-3 bg-black/85 p-6 backdrop-blur-sm">
    <button type="button" onClick={onClose} aria-label={tt('common.close')} className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"><Icon icon={Cancel01Icon} size={18} /></button>
    <motion.img src={absApi(src)} alt="" initial={{ scale: 0.96 }} animate={{ scale: 1 }} onClick={(e) => e.stopPropagation()} className="max-h-[calc(100vh-110px)] max-w-[calc(100vw-48px)] rounded-xl object-contain shadow-2xl" />
    <a href={src} target="_blank" rel="noreferrer noopener" onClick={(e) => e.stopPropagation()} className="rounded-full bg-white/10 px-3.5 py-1.5 text-[13px] text-white/85 hover:bg-white/20 hover:text-white">{tt('room.open_original')}</a>
  </motion.div>, document.body);
}

type Gif = { id: string; url: string; preview: string; w: number; h: number; title: string };
export type Em = { id: string; name: string; native: string; kw: string };
type Cat = { id: string; emojis: Em[] };
// The full emoji set comes as its own file the first time the picker opens.
let emojiData: Promise<Cat[]> | null = null;
export const loadEmoji = (): Promise<Cat[]> => (emojiData ??= import('@emoji-mart/data/sets/14/native.json').then((m: any) => {
  const d = m.default ?? m;
  return d.categories.map((c: any) => ({ id: c.id, emojis: c.emojis.map((id: string) => d.emojis[id]).filter(Boolean)
    .map((e: any) => ({ id: e.id, name: e.name, native: e.skins[0].native, kw: [e.id, e.name, ...(e.keywords ?? [])].join(' ').toLowerCase() })) }));
}));
const CATS: Record<string, [string, string]> = { recent: ['🕘', 'room.recently_used'], people: ['😀', 'room.smileys_people'], nature: ['🐻', 'room.animals_nature'], foods: ['🍔', 'room.food_drink'],
  activity: ['⚽', 'room.activities'], places: ['🚗', 'room.travel_places'], objects: ['💡', 'room.objects'], symbols: ['💟', 'room.symbols'], flags: ['🏳️', 'room.flags'] };
const recent = { get: (k: string): string[] => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } },
  add: (k: string, v: string, n = 24) => { try { localStorage.setItem(k, JSON.stringify([v, ...recent.get(k).filter((x) => x !== v)].slice(0, n))); } catch { /* storage off */ } } };

// A flat list kept once the set has loaded, so typing never waits on it (an async lookup would race the next keystroke).
let flat: Em[] | null = null; let byId: Map<string, Em> | null = null;
export const warmEmoji = () => { if (!flat) loadEmoji().then((c) => { flat = c.flatMap((x) => x.emojis); byId = new Map(flat.map((e) => [e.id, e])); }).catch(() => {}); };
/** Emoji whose short name starts with the typed text first, then those that contain it, then keyword matches. Empty until loaded. */
export function suggestEmoji(q: string, n = 8): Em[] {
  if (!flat) { warmEmoji(); return []; } q = q.toLowerCase(); const tiers: Em[][] = [[], [], []];
  for (const e of flat) { const t = e.id.startsWith(q) ? 0 : e.id.includes(q) ? 1 : e.kw.includes(q) ? 2 : -1; if (t >= 0) tiers[t].push(e); }
  return tiers.flat().slice(0, n);
}
export const emojiById = (id: string) => byId?.get(id.toLowerCase()) ?? null;

/** The list over the message field while a :name is being typed. */
export function EmojiSuggest({ q, list, active, onPick, onHover }: { q: string; list: Em[]; active: number; onPick: (e: Em) => void; onHover: (i: number) => void }) {
  return <div role="listbox" aria-label={tt('room.emoji_suggestions')} className="absolute inset-x-3 bottom-full z-30 mb-2 overflow-hidden rounded-2xl border border-white/10 bg-[#1c1c1e]/95 p-1.5 text-white shadow-[0_16px_40px_-10px_rgba(0,0,0,.7)] backdrop-blur-xl">
    <p className="px-2 pb-1 pt-0.5 text-[11.5px] font-semibold text-white/45">{tt('room.emoji_matching', q)}</p>
    {list.map((e, i) => { const at = e.id.indexOf(q.toLowerCase());
      return <button key={e.id} type="button" role="option" aria-selected={i === active} onMouseDown={(ev) => { ev.preventDefault(); onPick(e); }} onMouseEnter={() => onHover(i)}
        className={cn('flex h-9 w-full items-center gap-2.5 rounded-[10px] px-2 text-left text-[13.5px]', i === active ? 'bg-white/10' : '')}>
        <Emoji e={e.native} size={22} className="block shrink-0" />
        <span className="truncate text-white/80">:{at >= 0 ? <>{e.id.slice(0, at)}<b className="font-semibold text-white">{e.id.slice(at, at + q.length)}</b>{e.id.slice(at + q.length)}</> : e.id}:</span>
        {i === active && <span className="ml-auto shrink-0 text-[11px] text-white/35">Enter</span>}</button>; })}
  </div>;
}

/** Emoji, GIF and sticker tabs: a search field, the set in sections, a category bar and a preview line, as chat apps have it. */
export function Picker({ onEmoji, onMedia, close }: { onEmoji: (e: string) => void; onMedia: (m: Media) => void; close: () => void }) {
  const [tab, setTab] = useState<'emoji' | 'gifs' | 'stickers'>('emoji'); const [on, setOn] = useState(false);
  useEffect(() => { api<{ enabled: boolean }>('/gifs?kind=gifs&q=').then((r) => setOn(r.enabled)).catch(() => {}); }, []);
  const tabs: [typeof tab, string][] = [['emoji', 'Emoji'], ...(on ? [['gifs', 'GIF'] as [typeof tab, string]] : []), ['stickers', tt('room.sticker')]];
  return <div className="flex h-[420px] w-[352px] max-w-[calc(100vw-24px)] flex-col">
    <div className="flex shrink-0 gap-5 border-b border-white/10 px-4">{tabs.map(([k, l]) => <button key={k} type="button" onClick={() => setTab(k)}
      className={cn('relative h-11 text-[13.5px] font-semibold transition-colors', tab === k ? 'text-white' : 'text-white/45 hover:text-white/80')}>{l}
      {tab === k && <motion.span layoutId="picker-tab" className="absolute inset-x-0 -bottom-px h-0.5 rounded-full bg-brand" />}</button>)}</div>
    {tab === 'emoji' ? <EmojiTab onPick={(e) => { recent.add('emojiRecent:v1', e); onEmoji(e); }} />
      : tab === 'stickers' ? <StickerTab on={on} pick={(m) => { recent.add('stickerRecent:v1', m.url, 16); onMedia(m); close(); }} />
      : <GifTab pick={(m) => { onMedia(m); close(); }} />}
  </div>;
}

function Search({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return <label className="mx-3 mt-3 flex h-9 shrink-0 cursor-text items-center gap-2 rounded-lg bg-white/[.06] px-2.5 transition-colors focus-within:bg-white/[.09]">
    <Icon icon={Search01Icon} size={15} className="text-white/40" />
    <input autoFocus value={value} onChange={(e) => onChange(e.target.value)} maxLength={60} placeholder={placeholder} className="h-full min-w-0 flex-1 border-0 bg-transparent p-0 text-[14px] text-white outline-none !shadow-none !ring-0 placeholder:text-white/35 focus:outline-none focus-visible:!outline-none" />
    {value && <button type="button" onClick={() => onChange('')} aria-label={tt('common.clear')} className="text-white/40 hover:text-white"><Icon icon={Cancel01Icon} size={13} /></button>}</label>;
}
const head = 'sticky top-0 z-[1] bg-[#1c1c1e]/95 px-1 pb-1 pt-2 text-[11.5px] font-semibold text-white/50 backdrop-blur';

function EmojiTab({ onPick }: { onPick: (e: string) => void }) {
  const [cats, setCats] = useState<Cat[] | null>(null); const [q, setQ] = useState(''); const [hover, setHover] = useState<Em | null>(null); const [cur, setCur] = useState('people');
  const vp = useRef<HTMLDivElement>(null); const rec = useState(() => recent.get('emojiRecent:v1'))[0];
  useEffect(() => { loadEmoji().then(setCats).catch(() => setCats([])); }, []);
  const all = useMemo(() => cats?.flatMap((c) => c.emojis) ?? [], [cats]);
  const dq = useDeferredValue(q.trim().toLowerCase()); const found = useMemo(() => (dq ? all.filter((e) => e.kw.includes(dq)).slice(0, 160) : null), [dq, all]);
  useEffect(() => { vp.current?.scrollTo({ top: 0 }); }, [dq]);
  const sections: Cat[] = useMemo(() => { if (!cats) return []; const by = new Map(all.map((e) => [e.native, e]));
    return [...(rec.length ? [{ id: 'recent', emojis: rec.map((n) => by.get(n) ?? { id: n, name: n, native: n, kw: '' }) }] : []), ...cats]; }, [cats, all, rec]);
  const jump = (id: string) => { const el = vp.current?.querySelector<HTMLElement>(`[data-cat="${id}"]`); if (el && vp.current) vp.current.scrollTo({ top: el.offsetTop - 4 }); };
  const onScroll = () => { const v = vp.current; if (!v) return; let c = sections[0]?.id; for (const el of v.querySelectorAll<HTMLElement>('[data-cat]')) if (el.offsetTop - 8 <= v.scrollTop) c = el.dataset.cat!; if (c && c !== cur) setCur(c); };
  const cell = (e: Em) => <button key={e.id} type="button" onClick={() => onPick(e.native)} onMouseEnter={() => setHover(e)} aria-label={e.name}
    className="grid aspect-square place-items-center rounded-lg transition-colors hover:bg-white/10"><Emoji e={e.native} size={26} className="transition-transform hover:scale-110" /></button>;
  return <>
    <Search value={q} onChange={setQ} placeholder={tt('room.search_emoji')} />
    {!q && cats && <div className="mx-3 mt-2 flex shrink-0 justify-between">{sections.map((c) => <button key={c.id} type="button" onClick={() => jump(c.id)} title={tt(CATS[c.id]?.[1] ?? c.id)} aria-label={tt(CATS[c.id]?.[1] ?? c.id)}
      className={cn('grid size-8 place-items-center rounded-lg text-[17px] transition-[background-color,filter,opacity]', cur === c.id ? 'bg-white/10' : 'opacity-50 grayscale hover:opacity-100 hover:grayscale-0')}><Emoji e={CATS[c.id]?.[0] ?? '❓'} size={18} className="block" /></button>)}</div>}
    <ScrollArea className="mt-1 min-h-0 flex-1" viewportRef={vp} onViewportScroll={onScroll} viewportClassName="px-2 pb-2">
      {!cats ? <p className="p-6 text-center text-[13px] text-white/45">{tt('common.loading')}</p>
        : found ? (found.length ? <div className="grid grid-cols-8 gap-0.5 pt-1">{found.map(cell)}</div> : <p className="p-6 text-center text-[13px] text-white/45">{tt('room.no_results_2')}</p>)
        : sections.map((c) => <section key={c.id} data-cat={c.id} className="relative">
            <p className={head}>{tt(CATS[c.id]?.[1] ?? c.id)}</p>
            <div className="grid grid-cols-8 gap-0.5 [content-visibility:auto]">{c.emojis.map(cell)}</div></section>)}
    </ScrollArea>
    <div className="flex h-12 shrink-0 items-center gap-2.5 border-t border-white/10 px-3.5">{hover ? <><Emoji e={hover.native} size={28} className="block" /><span className="truncate text-[13px] font-medium text-white/80">:{hover.id}:</span></>
      : <span className="text-[12.5px] text-white/40">{tt('room.hover_over_an_emoji')}</span>}</div>
  </>;
}

function StickerTab({ on, pick }: { on: boolean; pick: (m: Media) => void }) {
  const [q, setQ] = useState(''); const [gifs, setGifs] = useState<Gif[] | null>(null); const rec = useState(() => recent.get('stickerRecent:v1'))[0];
  useEffect(() => { if (!on) return; setGifs(null); let live = true;
    const t = setTimeout(() => api<{ items: Gif[] }>(`/gifs?kind=stickers&q=${encodeURIComponent(q.trim())}`).then((r) => live && setGifs(r.items)).catch(() => live && setGifs([])), q ? 300 : 0);
    return () => { live = false; clearTimeout(t); }; }, [q, on]);
  const own = (u: string) => pick({ type: 'sticker', url: u, w: 512, h: 512 });
  const tile = (u: string, k: string, onClick: () => void) => <button key={k} type="button" onClick={onClick} className="grid aspect-square place-items-center rounded-xl bg-white/[.03] p-1.5 transition-colors hover:bg-white/10"><img src={u} alt="" loading="lazy" className="size-full object-contain" draggable={false} /></button>;
  return <>
    {on && <Search value={q} onChange={setQ} placeholder={tt('room.search_stickers')} />}
    <ScrollArea className="mt-1 min-h-0 flex-1" viewportClassName="px-2 pb-2">
      {!q && rec.length > 0 && <section><p className={head}>{tt('room.recently_used')}</p><div className="grid grid-cols-4 gap-1.5">{rec.map((u) => tile(u, u, () => pick({ type: 'sticker', url: u, w: 512, h: 512 })))}</div></section>}
      {!q && <section><p className={head}>{tt('room.built_in_stickers')}</p><div className="grid grid-cols-4 gap-1.5">{STICKERS.map((c) => tile(stickerUrl(c), c, () => own(stickerUrl(c))))}</div></section>}
      {on && <section><p className={head}>{q ? tt('room.results') : 'GIPHY'}</p>
        {gifs === null ? <p className="p-4 text-center text-[13px] text-white/45">{tt('common.loading')}</p> : !gifs.length ? <p className="p-4 text-center text-[13px] text-white/45">{tt('room.no_results_2')}</p>
          : <div className="grid grid-cols-4 gap-1.5">{gifs.map((g) => tile(g.preview, g.id, () => pick({ type: 'sticker', url: g.url, w: g.w, h: g.h })))}</div>}</section>}
    </ScrollArea>
    {on && <p className="shrink-0 border-t border-white/10 px-3 py-1.5 text-right text-[10.5px] text-white/35">Powered by GIPHY</p>}
  </>;
}

function GifTab({ pick }: { pick: (m: Media) => void }) {
  const [q, setQ] = useState(''); const [gifs, setGifs] = useState<Gif[] | null>(null);
  useEffect(() => { setGifs(null); let live = true;
    const t = setTimeout(() => api<{ items: Gif[] }>(`/gifs?kind=gifs&q=${encodeURIComponent(q.trim())}`).then((r) => live && setGifs(r.items)).catch(() => live && setGifs([])), q ? 300 : 0);
    return () => { live = false; clearTimeout(t); }; }, [q]);
  return <>
    <Search value={q} onChange={setQ} placeholder={tt('room.search_giphy')} />
    <ScrollArea className="mt-2 min-h-0 flex-1" viewportClassName="px-2 pb-2">
      {gifs === null ? <p className="p-6 text-center text-[13px] text-white/45">{tt('common.loading')}</p> : !gifs.length ? <p className="p-6 text-center text-[13px] text-white/45">{tt('room.no_results_2')}</p>
        : <div className="columns-2 gap-1.5">{gifs.map((g) => <button key={g.id} type="button" title={g.title} onClick={() => pick({ type: 'gif', url: g.url, w: g.w, h: g.h })}
          className="mb-1.5 block w-full overflow-hidden rounded-lg bg-white/[.05] transition-opacity hover:opacity-80" style={{ aspectRatio: `${g.w} / ${g.h}` }}><img src={g.preview} alt={g.title} loading="lazy" className="size-full object-cover" /></button>)}</div>}
    </ScrollArea>
    <p className="shrink-0 border-t border-white/10 px-3 py-1.5 text-right text-[10.5px] text-white/35">Powered by GIPHY</p>
  </>;
}

export type ChatPin = { id: string; body: string; name: string; image?: string | null; userId?: string; media?: Media | null; by: string; at: number; until?: number | null };
/** The pinned message as a card over the chat, the way a stream chat shows it: collapsible, with who pinned it and for how long. */
export function PinnedCard({ pin, mod, onUnpin, onGo }: { pin: ChatPin; mod?: boolean; onUnpin?: () => void; onGo: () => void }) {
  const [small, setSmall] = useState(false); const [now, setNow] = useState(Date.now()); const bar = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!pin.until) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [pin.until]);
  if (pin.until && now >= pin.until) return null;
  const left = pin.until ? Math.max(0, pin.until - now) : 0, total = pin.until ? pin.until - pin.at : 1;
  const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);
  return <div className="relative mx-3 mt-2 overflow-hidden rounded-2xl border border-white/10 bg-[#1f1f23] shadow-[0_10px_30px_-12px_rgba(0,0,0,.6)]">
    <div className="flex items-center gap-2 px-3 pt-2 text-[11.5px] text-white/50">
      <Icon icon={PinIcon} size={13} className="text-brand" /><span className="min-w-0 flex-1 truncate">{tt('room.pinned_by', pin.by)}{pin.until ? ` · ${mm}:${String(ss).padStart(2, '0')}` : ''}</span>
      <button type="button" onClick={() => setSmall(!small)} aria-label={small ? tt('room.expand') : tt('room.collapse')} title={small ? tt('room.expand') : tt('room.collapse')} className="grid size-6 place-items-center rounded-md hover:bg-white/10 hover:text-white"><Icon icon={small ? ArrowDown01Icon : ArrowUp01Icon} size={14} /></button>
      {mod && onUnpin && <button type="button" onClick={onUnpin} aria-label={tt('common.unpin')} title={tt('common.unpin')} className="grid size-6 place-items-center rounded-md hover:bg-white/10 hover:text-white"><Icon icon={Cancel01Icon} size={13} /></button>}
    </div>
    <button type="button" onClick={onGo} title={tt('room.go_to_message')} className="flex w-full items-start gap-2.5 px-3 pb-2.5 pt-1.5 text-left">
      <Avatar src={pin.image} name={pin.name} size={small ? 20 : 28} />
      <div className="min-w-0 flex-1"><span className="text-[13px] font-semibold">{pin.name}</span>
        {pin.body && <p className={cn('break-words text-[13.5px] leading-[19px] text-white/85', small ? 'truncate' : 'line-clamp-3')}>{pin.body}</p>}
        {!pin.body && pin.media && <p className="text-[13px] italic text-white/55">{mediaLabel(pin.media.type)}</p>}
      </div>
      {pin.media && !small && <img src={absApi(pin.media.url)} alt="" className="size-12 shrink-0 rounded-lg object-cover" />}
    </button>
    {pin.until && <div ref={bar} className="absolute inset-x-0 bottom-0 h-[2px] bg-white/5"><div className="h-full bg-brand transition-[width] duration-1000 ease-linear" style={{ width: `${(left / total) * 100}%` }} /></div>}
  </div>;
}

/** Shown while the reader is scrolled up: chat is paused, new messages wait below. */
export function Paused({ show, fresh, onResume }: { show: boolean; fresh: number; onResume: () => void }) {
  return <AnimatePresence>{show && <motion.button key="paused" type="button" onClick={onResume} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ type: 'spring', bounce: 0.2, duration: 0.3 }}
    className={cn('absolute bottom-3 left-1/2 z-[2] flex h-9 -translate-x-1/2 items-center gap-2 rounded-full pl-3 pr-3.5 text-[13px] font-medium shadow-[0_10px_30px_-8px_rgba(0,0,0,.7)] backdrop-blur-xl', fresh ? 'bg-brand text-white' : 'bg-[#26262b]/95 text-white/85 ring-1 ring-white/10')}>
    <Icon icon={ArrowDown01Icon} size={16} />{fresh ? tt('room.new_messages', fresh > 99 ? '99+' : fresh) : tt('room.chat_paused')}</motion.button>}</AnimatePresence>;
}
