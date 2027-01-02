// Smooth motion for one viewer: a canvas over the stream that also shows the pictures in between (smoothgl.ts). The stream, its
// sound and everyone else's picture stay as they are; the server sends, and the room's browser draws, no picture more.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { tt } from '@/i18n';
import type { RoomClient } from './client';
import { Between } from './smoothgl';

let can: boolean | undefined;
/** This browser tells when each picture of a video comes and has the graphics for it. */
export function canSmooth() {
  if (can !== undefined) return can; if (typeof document === 'undefined') return false;
  const g = 'requestVideoFrameCallback' in HTMLVideoElement.prototype ? document.createElement('canvas').getContext('webgl2') : null;
  can = !!g && !!g.getExtension('EXT_color_buffer_float') && !!g.getExtension('OES_texture_float_linear'); g?.getExtension('WEBGL_lose_context')?.loseContext(); return can;
}
const KEY = 'ow:smooth', heard = new Set<() => void>();
const save = (v: boolean) => { localStorage.setItem(KEY, v ? '1' : '0'); for (const f of heard) f(); };
/** Chosen on this device, for every room. */
export function useSmooth(): [boolean, (v: boolean) => void] {
  const on = useSyncExternalStore((f) => { heard.add(f); return () => { heard.delete(f); }; }, () => localStorage.getItem(KEY) === '1' && canSmooth(), () => false); return [on, save];
}

const STEER = 1200;   // ms after the last click or key in which nothing is held back: the picture answers at once
export function SmoothPicture({ client, video }: { client: RoomClient; video: React.RefObject<HTMLVideoElement | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current, v = video.current; if (!cv) return; let b: Between; let raf = 0, call = 0, off = false;
    const giveUp = () => { if (off) return; save(false); toast(tt('room.smooth_motion'), { description: tt('room.smooth_motion_too_slow') }); };
    try { b = new Between(cv); } catch (e) { console.warn('[smooth]', e); giveUp(); return; }
    // One refresh of this screen, and how often a picture is drawn: every refresh up to 75 a second, every second or third above.
    let tick = 16.7, seen = 0, shown = 0; const step = () => tick * Math.max(1, Math.ceil(12 / tick));
    let last = 0, gap = 0, base = 0, phase = -1, slow = 0;
    const take = (src: TexImageSource, w: number, h: number, at: number) => {
      const now = performance.now(), g = at - last; last = at; if (b.late()) { if (++slow > 60) return giveUp(); } else if (slow) slow--;
      const between = g > Math.max(20, step() * 1.4) && g < 75 && now - client.steeredAt > STEER;
      const due = base + g; base = Math.abs(due - now) < 12 ? due + (now - due) * 0.2 : now; gap = between ? g : 0; phase = -1;
      b.feed(src, w, h, between); if (cv.style.visibility) cv.style.visibility = '';
    };
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw); if (seen && t - seen < 40) tick += (t - seen - tick) * 0.05; seen = t; if (!last) return;
      const s = step(), to = gap ? Math.min(1, Math.max(0, (performance.now() - base + s) / gap)) : 1;
      if (to === phase || (phase >= 0 && t - shown < s - tick / 2)) return; phase = to; shown = t; b.draw(to);
    };
    if (client.mode === 'ws') client.onPicture = (c, at) => take(c, c.width, c.height, at);
    else if (v) { const next = (now: number, m: VideoFrameCallbackMetadata) => { if (off) return; call = v.requestVideoFrameCallback(next); take(v, v.videoWidth, v.videoHeight, m.rtpTimestamp !== undefined ? m.rtpTimestamp / 90 : m.expectedDisplayTime || now); }; call = v.requestVideoFrameCallback(next); }
    const lost = (e: Event) => { e.preventDefault(); giveUp(); }; cv.addEventListener('webglcontextlost', lost); raf = requestAnimationFrame(draw);
    return () => { off = true; cancelAnimationFrame(raf); if (v && call) v.cancelVideoFrameCallback(call); client.onPicture = undefined; cv.removeEventListener('webglcontextlost', lost); b.close(); };
  }, [client, video]);
  return <canvas ref={ref} aria-hidden style={{ visibility: 'hidden' }} className="pointer-events-none absolute inset-0 h-full w-full object-contain" />;
}
