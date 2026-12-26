/** Trackpad mode for touch screens: the finger moves a cursor relatively (like a laptop touchpad) instead of
 *  clicking where it lands. Tap = click, double-tap-and-hold = drag, two fingers = scroll, long press = right click. */
type Send = (type: 'move' | 'down' | 'up' | 'wheel', at: { x: number; y: number }, button?: number, dx?: number, dy?: number) => void;
type Phase = 'idle' | 'pending' | 'move' | 'second' | 'drag' | 'scroll' | 'consumed';
const clamp = (v: number) => Math.min(1, Math.max(0, v));
export const SENS = 1.35, SLOP = 6, TAP_MS = 250, DBL_MS = 300, DBL_PX = 24, LONG_MS = 550, HOLD_MS = 180;

export class Trackpad {
  cursor = { x: 0.5, y: 0.5 };
  private fingers = new Map<number, { x: number; y: number }>();
  private phase: Phase = 'idle';
  private start = { x: 0, y: 0 }; private last = { x: 0, y: 0 }; private started = 0;
  private lastTap: { x: number; y: number; at: number } | null = null;
  private timer = 0; private holdTimer = 0; private held = false; private centroid = { x: 0, y: 0 };
  constructor(private send: Send, private rect: () => DOMRect, private onCursor: (c: { x: number; y: number }) => void) {}

  private mouse(type: 'move' | 'down' | 'up' | 'wheel', button = 0, dx = 0, dy = 0) { this.send(type, this.cursor, button, dx, dy); }
  private moveBy(dx: number, dy: number) {
    const r = this.rect(); if (!r.width) return;
    const k = SENS * Math.min(1.5, 0.6 + Math.hypot(dx, dy) * 0.07);  // slow = precise, fast = far, as on a laptop
    this.cursor = { x: clamp(this.cursor.x + (dx * k) / r.width), y: clamp(this.cursor.y + (dy * k) / r.height) };
    this.onCursor(this.cursor); this.mouse('move');
  }
  private clearTimers() { clearTimeout(this.timer); clearTimeout(this.holdTimer); this.timer = this.holdTimer = 0; }
  private mid() { const p = [...this.fingers.values()]; return { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 }; }
  private beginDrag() { if (this.phase !== 'second') return; this.mouse('move'); this.mouse('down', 0); this.held = true; this.phase = 'drag'; }

  private pressed = new Set<number>();
  /** The pad's own mouse buttons: held for as long as the finger is on them. */
  press(button: 0 | 2) { if (this.pressed.has(button)) return; this.clearTimers(); this.pressed.add(button); this.mouse('move'); this.mouse('down', button); }
  release(button: 0 | 2) { if (this.pressed.delete(button)) this.mouse('up', button); }
  scroll(dy: number) { this.mouse('wheel', 0, 0, dy); }
  /** Something else moved the remote pointer (a direct tap on the picture): carry on from there. */
  place(c: { x: number; y: number }) { this.cursor = c; this.onCursor(c); }

  down(id: number, x: number, y: number) {
    this.fingers.set(id, { x, y });
    if (this.fingers.size === 2) {          // two fingers: scroll, whatever was going on
      this.clearTimers(); this.lastTap = null; if (this.held) { this.mouse('up', 0); this.held = false; }
      this.phase = 'scroll'; this.centroid = this.mid(); return;
    }
    if (this.fingers.size > 2) { this.cancel(); this.phase = 'consumed'; return; }
    const now = performance.now(); this.start = { x, y }; this.last = { x, y }; this.started = now;
    if (this.pressed.size) { this.phase = 'move'; return; }  // a button is held: this finger only drags
    const t = this.lastTap;
    if (t && now - t.at < DBL_MS && Math.hypot(x - t.x, y - t.y) < DBL_PX) {
      this.phase = 'second'; this.lastTap = null; this.holdTimer = window.setTimeout(() => this.beginDrag(), HOLD_MS); return;
    }
    this.phase = 'pending';
    this.timer = window.setTimeout(() => {
      if (this.phase !== 'pending') return;
      this.mouse('move'); this.mouse('down', 2); this.mouse('up', 2); this.phase = 'consumed';
    }, LONG_MS);
  }
  move(id: number, x: number, y: number) {
    const f = this.fingers.get(id); if (!f) return; f.x = x; f.y = y;
    if (this.phase === 'scroll') {
      if (this.fingers.size < 2) return;
      const c = this.mid(), dx = c.x - this.centroid.x, dy = c.y - this.centroid.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) { this.mouse('wheel', 0, -2 * dx, -2 * dy); this.centroid = c; }
      return;
    }
    if (this.phase === 'consumed' || this.phase === 'idle') return;
    if (this.phase === 'pending' || this.phase === 'second') {
      if (Math.hypot(x - this.start.x, y - this.start.y) <= SLOP) return;
      this.clearTimers();
      if (this.phase === 'second') this.beginDrag(); else this.phase = 'move';
    }
    this.moveBy(x - this.last.x, y - this.last.y); this.last = { x, y };
  }
  up(id: number) {
    if (!this.fingers.delete(id)) return;
    if (this.phase === 'scroll') { if (!this.fingers.size) this.phase = 'idle'; else this.phase = 'consumed'; return; }
    if (this.fingers.size) return;
    const now = performance.now(), p = this.phase; this.clearTimers(); this.phase = 'idle';
    if (p === 'drag') { this.mouse('up', 0); this.held = false; return; }
    if ((p === 'pending' && now - this.started < TAP_MS) || p === 'second') {
      this.mouse('move'); this.mouse('down', 0); this.mouse('up', 0);
      this.lastTap = p === 'pending' ? { ...this.last, at: now } : null;
    }
  }
  /** Touch cancelled, focus lost, permission gone, unmount: forget everything and lift a held button. */
  cancel() {
    this.clearTimers(); this.fingers.clear(); this.lastTap = null; this.phase = 'idle';
    if (this.held) { this.mouse('up', 0); this.held = false; }
    for (const b of this.pressed) this.mouse('up', b); this.pressed.clear();
  }
}
