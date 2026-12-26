import { tt } from '@/i18n';
import { useEffect, useRef, useState } from 'react';

/** 'room.magnifier': a personal lens over the shared picture. Reads the local <video>/<canvas> only, so nobody else sees anything,
 *  and it sits on a pointer-capturing layer so gestures under the lens never reach the remote browser. */
export default function Magnifier({ source, onClose }: { source: () => HTMLVideoElement | HTMLCanvasElement | null; onClose: () => void }) {
  const layer = useRef<HTMLDivElement>(null); const lens = useRef<HTMLCanvasElement>(null);
  const [frozen, setFrozen] = useState<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(() => Math.min(4, Math.max(2, Number(localStorage.lensZoom) || 2)));
  const pos = useRef<{ x: number; y: number } | null>(null); const SIZE = 220;
  useEffect(() => { localStorage.lensZoom = String(zoom); }, [zoom]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  useEffect(() => {
    let raf = 0, last = 0; const ctx = lens.current?.getContext('2d');
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw); if (t - last < 33 || !ctx || !layer.current || !pos.current) return; last = t;
      const src: HTMLVideoElement | HTMLCanvasElement | null = frozen ?? source(); if (!src) return;
      const sw = src instanceof HTMLVideoElement ? src.videoWidth : src.width, sh = src instanceof HTMLVideoElement ? src.videoHeight : src.height; if (!sw || !sh) return;
      // object-contain: the picture is letterboxed inside the element; map the pointer into source pixels.
      const box = source(); if (!box) return; const r = box.getBoundingClientRect(); const s = Math.min(r.width / sw, r.height / sh); const ox = r.left + (r.width - sw * s) / 2, oy = r.top + (r.height - sh * s) / 2;
      const sx = (pos.current.x - ox) / s, sy = (pos.current.y - oy) / s; const span = SIZE / s / zoom;
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, SIZE, SIZE);
      ctx.drawImage(src, sx - span / 2, sy - span / 2, span, span, 0, 0, SIZE, SIZE);
    };
    raf = requestAnimationFrame(draw); return () => cancelAnimationFrame(raf);
  }, [zoom, source, frozen]);
  const freeze = () => { if (frozen) return setFrozen(null); const s = source(); if (!s) return;
    const w = s instanceof HTMLVideoElement ? s.videoWidth : s.width, h = s instanceof HTMLVideoElement ? s.videoHeight : s.height; if (!w || !h) return;
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(s, 0, 0); setFrozen(c); };
  const move = (e: React.PointerEvent) => { const b = layer.current!.getBoundingClientRect(); pos.current = { x: e.clientX, y: e.clientY };
    const el = lens.current!; el.style.display = 'block'; el.style.transform = `translate(${e.clientX - b.left - SIZE / 2}px, ${e.clientY - b.top - SIZE / 2}px)`; };
  return <div ref={layer} className="absolute inset-0 z-20 cursor-none touch-none" onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); move(e); }} onPointerMove={move} onPointerLeave={(e) => { if (e.pointerType === 'mouse') { pos.current = null; lens.current!.style.display = 'none'; } }}
    onWheel={(e) => { e.stopPropagation(); setZoom((z) => Math.min(4, Math.max(2, z + (e.deltaY < 0 ? 1 : -1)))); }} onContextMenu={(e) => e.preventDefault()}>
    <canvas ref={lens} width={SIZE} height={SIZE} style={{ display: 'none' }} className="pointer-events-none absolute left-0 top-0 rounded-full border-2 border-white/80 shadow-2xl" />
    <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/70 p-1 text-xs text-white" onPointerDown={(e) => e.stopPropagation()} onPointerMove={(e) => e.stopPropagation()} style={{ cursor: 'default' }}>
      {[2, 3, 4].map((z) => <button key={z} aria-pressed={zoom === z} onClick={() => setZoom(z)} className={`h-8 min-w-10 rounded-full px-2 ${zoom === z ? 'bg-white text-black' : 'hover:bg-white/15'}`}>{z}×</button>)}
      <button aria-pressed={!!frozen} onClick={freeze} className={`h-8 rounded-full px-3 ${frozen ? 'bg-sky-400 text-black' : 'hover:bg-white/15'}`}>{frozen ? tt('room.resume') : tt('room.freeze')}</button>
      <button onClick={onClose} className="h-8 rounded-full px-3 hover:bg-white/15">{tt('common.close')}</button>
    </div>
  </div>;
}
