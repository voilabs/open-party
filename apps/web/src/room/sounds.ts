// The room's sound effects. Nothing is downloaded: every sound is built here from oscillators and noise, so there are no files and no rights to clear.
import { tt } from '@/i18n';
export const SOUNDS = [['clap', '👏', 'sound.applause'], ['drums', '🥁', 'sound.drum_roll'], ['horn', '📣', 'sound.air_horn'], ['trombone', '🎺', 'sound.sad_trombone'], ['ding', '🔔', 'sound.ding'], ['boing', '🦘', 'sound.boing'], ['crickets', '🦗', 'sound.crickets'], ['suspense', '🎻', 'sound.suspense']] as const;
export const soundName = (id: string) => { const s = SOUNDS.find((x) => x[0] === id); return s ? tt(s[2]) : ''; };
export const soundFace = (id: string) => SOUNDS.find((x) => x[0] === id)?.[1];

let ctx: AudioContext | undefined, noise: AudioBuffer | undefined;
const KEY = 'sounds:v1';
export const soundsOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setSoundsOn = (on: boolean) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* private window */ } };

export function playSound(id: string, volume: number) {
  if (volume <= 0) return;
  try {
    ctx ??= new AudioContext(); void ctx.resume(); const c = ctx, t0 = c.currentTime + 0.02;
    if (!noise) { noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const out = c.createGain(); out.gain.value = Math.min(1, volume) * 0.5; const limit = c.createDynamicsCompressor(); out.connect(limit).connect(c.destination);
    /** A gain that rises to v at t and dies out over d seconds. */
    const env = (t: number, v: number, d: number, a = 0.005) => { const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out); return g; };
    const tone = (type: OscillatorType, f: number, t: number, d: number, v: number, to?: number, a?: number) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.connect(env(t, v, d, a)); o.start(t); o.stop(t + d + 0.1); return o; };
    const hiss = (f: number, q: number, t: number, d: number, v: number, type: BiquadFilterType = 'bandpass') => { const s = c.createBufferSource(); s.buffer = noise!; s.loop = true; const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b).connect(env(t, v, d)); s.start(t, Math.random() * 1.5); s.stop(t + d + 0.1); };
    let len = 2.5;
    switch (id) {
      case 'clap': for (let i = 0; i < 90; i++) { const x = Math.random(); hiss(900 + Math.random() * 1400, 1.2, t0 + x * 2.1, 0.05, 0.5 * (1 - x * 0.7)); } break;
      case 'drums': for (let t = 0, i = 0; t < 1.5; t += 0.045, i++) hiss(320 + (i % 2) * 60, 0.8, t0 + t, 0.05, 0.12 + t * 0.4); hiss(5200, 0.4, t0 + 1.55, 1.2, 0.3, 'highpass'); tone('sine', 120, t0 + 1.55, 0.35, 0.9, 45); len = 3.2; break;
      case 'horn': for (const [t, d] of [[0, 0.12], [0.2, 0.12], [0.4, 0.75]]) for (const f of [466, 470, 587]) tone('sawtooth', f, t0 + t, d, 0.17, f * 0.97, 0.01); len = 1.6; break;
      case 'trombone': [311, 293, 277, 261].forEach((f, i) => { const last = i === 3, d = last ? 1.1 : 0.36; const o = tone('sawtooth', f, t0 + i * 0.4, d, 0.28, last ? f * 0.92 : undefined, 0.03); if (last) { const w = c.createOscillator(), g = c.createGain(); w.frequency.value = 6; g.gain.value = 9; w.connect(g).connect(o.frequency); w.start(t0 + 1.2); w.stop(t0 + 2.6); } }); len = 2.8; break;
      case 'ding': for (const [f, v, d] of [[1568, 0.4, 1.4], [3136, 0.14, 0.9], [4704, 0.06, 0.5]]) tone('sine', f, t0, d, v); break;
      case 'boing': { const o = tone('triangle', 130, t0, 0.9, 0.6, 330), w = c.createOscillator(), g = c.createGain(); w.frequency.setValueAtTime(22, t0); w.frequency.linearRampToValueAtTime(9, t0 + 0.9); g.gain.value = 45; w.connect(g).connect(o.frequency); w.start(t0); w.stop(t0 + 1); len = 1.3; break; }
      case 'crickets': for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) tone('sine', 4300 + (i % 2) * 180, t0 + i * 0.62 + k * 0.05, 0.03, 0.18); len = 2.8; break;
      case 'suspense': for (const [f, t] of [[110, 0], [116.5, 0.7], [110, 1.4], [116.5, 1.75], [110, 2.1], [116.5, 2.3]]) for (const m of [1, 2.005]) tone('sawtooth', f * m, t0 + t, t < 1.4 ? 0.5 : 0.22, 0.24, undefined, 0.02); len = 3; break;
    }
    setTimeout(() => { out.disconnect(); limit.disconnect(); }, (len + 0.5) * 1000);
  } catch { /* audio unavailable */ }
}
