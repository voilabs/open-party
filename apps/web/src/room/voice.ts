import { useSyncExternalStore } from 'react';
import type { RoomClient } from './client';

// Voice and camera chat between the members of a room. Every pair of browsers has its own connection, relayed by TURN, so
// nobody learns another member's address. The server only introduces them (src/voice.ts there).
//
// One side of each pair (the smaller socket id) always makes the offer, with one audio and one video line. Microphone and
// camera are then switched by putting a track on those lines or taking it off: nothing is negotiated again.

export type VoicePeer = { sid: string; id: string; name: string; image: string | null; color: string; mic: boolean; cam: boolean };
export type VoicePrefs = { micId: string; camId: string; outId: string; ptt: boolean; duck: boolean; clean: boolean; vol: Record<string, number> };
export type VoiceState = {
  phase: 'off' | 'joining' | 'on'; sid: string; peers: VoicePeer[]; mic: boolean; cam: boolean; hasMic: boolean; talking: boolean;
  /** Socket ids of the people speaking right now. */ speaking: ReadonlySet<string>; linked: ReadonlySet<string>; local: MediaStream | null; prefs: VoicePrefs;
};
type Conn = { n: string; pc: RTCPeerConnection; stream: MediaStream; el: HTMLAudioElement; early: RTCIceCandidateInit[]; ready: boolean; retry?: number; watch?: number };
type Meter = { src: MediaStreamAudioSourceNode; an: AnalyserNode; last: number };

const KEY = 'ow:voice';
const DEFAULTS: VoicePrefs = { micId: '', camId: '', outId: '', ptt: false, duck: true, clean: true, vol: {} };
const load = (): VoicePrefs => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; } };
const CAM = { width: { ideal: 320 }, height: { ideal: 320 }, aspectRatio: { ideal: 1 }, frameRate: { ideal: 20, max: 24 } };

/** What each connection may send. Everyone sends to everyone, so the more people there are, the less each one gets: the
 *  whole call stays near 1.5 Mbit/s of upload and leaves room for the film. */
export function share(others: number) {
  const video = Math.round(Math.min(220_000, Math.max(50_000, 1_500_000 / Math.max(1, others))));
  return { audio: others > 7 ? 24_000 : 40_000, video, shrink: video < 110_000 ? 2 : 1 };
}

export class Voice {
  state: VoiceState = { phase: 'off', sid: '', peers: [], mic: false, cam: false, hasMic: false, talking: false, speaking: new Set(), linked: new Set(), local: null, prefs: load() };
  /** Something the person should read; the room shows it (texts live there). */
  onNote: (what: 'no-mic' | 'no-cam' | 'muted' | 'error', text?: string) => void = () => {};
  private subs = new Set<() => void>(); private conns = new Map<string, Conn>(); private ice: RTCConfiguration = {};
  private micTrack?: MediaStreamTrack; private camTrack?: MediaStreamTrack; private want = { mic: false };
  private ctx?: AudioContext; private meters = new Map<string, Meter>(); private meterTimer?: number; private off?: () => void; private dead = false; private held: any[] = [];

  constructor(private client: RoomClient) {}
  /** Started and closed by the room's effect, like the client itself. */
  start() { this.dead = false; this.off ??= this.client.on((m) => this.onMsg(m)); }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  snapshot = () => this.state;
  private set(p: Partial<VoiceState>) { this.state = { ...this.state, ...p }; this.subs.forEach((f) => f()); }

  // ---- joining and leaving ----
  /** Called from a click: the browser asks for the microphone, and may play sound afterwards. Without one you just listen. */
  async join(cam = false) {
    if (this.state.phase !== 'off') return;
    this.set({ phase: 'joining' });
    this.ctx ??= new AudioContext(); void this.ctx.resume();
    await this.openMic(); if (!this.joining()) return this.drop();
    this.want.mic = !!this.micTrack; if (cam) await this.openCam(); if (!this.joining()) return this.drop();
    this.applyMic(); this.enter();
  }
  private joining() { return this.state.phase === 'joining'; }  // they may have left while the browser was asking
  private enter() { if (!this.client.send({ t: 'vc-join', mic: this.live(), cam: !!this.camTrack })) { this.drop(); this.onNote('error'); } }
  leave() { if (this.state.phase === 'off') return; this.client.send({ t: 'vc-leave' }); this.drop(); }
  private drop() {
    this.held = [];
    for (const sid of [...this.conns.keys()]) this.hang(sid);
    this.micTrack?.stop(); this.camTrack?.stop(); this.micTrack = this.camTrack = undefined;
    clearInterval(this.meterTimer); this.meterTimer = undefined; for (const k of [...this.meters.keys()]) this.unmeter(k); void this.ctx?.close().catch(() => {}); this.ctx = undefined;
    this.set({ phase: 'off', mic: false, cam: false, hasMic: false, talking: false, local: null, speaking: new Set(), linked: new Set() });
  }
  close() { this.dead = true; this.leave(); this.off?.(); this.off = undefined; }

  // ---- your own microphone and camera ----
  private async openMic() {
    const p = this.state.prefs, clean = { echoCancellation: true, noiseSuppression: p.clean, autoGainControl: p.clean };
    const ask = (id?: string) => navigator.mediaDevices.getUserMedia({ audio: { ...clean, ...(id ? { deviceId: { exact: id } } : {}) } });
    try {
      const s = await ask(p.micId).catch((e) => { if (p.micId && e?.name !== 'NotAllowedError') return ask(); throw e; });  // the remembered one is unplugged
      if (this.state.phase === 'off' || this.dead) { s.getTracks().forEach((t) => t.stop()); return; }
      this.micTrack?.stop(); this.micTrack = s.getAudioTracks()[0];
      this.micTrack.onended = () => { this.micTrack = undefined; this.want.mic = false; this.set({ hasMic: false }); this.applyMic(true); };
      this.set({ hasMic: true }); this.meter('me', s);
    } catch { this.micTrack = undefined; this.set({ hasMic: false }); this.onNote('no-mic'); }
  }
  private async openCam() {
    const id = this.state.prefs.camId; const ask = (x?: string) => navigator.mediaDevices.getUserMedia({ video: { ...CAM, ...(x ? { deviceId: { exact: x } } : {}) } });
    try {
      const s = await ask(id).catch((e) => { if (id && e?.name !== 'NotAllowedError') return ask(); throw e; });
      if (this.state.phase === 'off' || this.dead) { s.getTracks().forEach((t) => t.stop()); return; }
      this.camTrack?.stop(); this.camTrack = s.getVideoTracks()[0]; this.camTrack.onended = () => void this.setCam(false);
      this.set({ cam: true, local: s });
    } catch { this.onNote('no-cam'); }
  }
  /** What others hear right now: with push to talk only while the key is held. */
  private live() { return !!this.micTrack && this.want.mic && (!this.state.prefs.ptt || this.state.talking); }
  private applyMic(tell = false) {
    if (this.micTrack) this.micTrack.enabled = this.live();
    this.set({ mic: this.want.mic && !!this.micTrack }); for (const c of this.conns.values()) this.feed(c); if (tell) this.tell();
  }
  private tell() { if (this.state.phase === 'on') this.client.send({ t: 'vc-state', mic: this.want.mic && !!this.micTrack, cam: !!this.camTrack }); }
  async toggleMic() {
    if (this.state.phase !== 'on') return;
    if (!this.micTrack) { await this.openMic(); if (!this.micTrack) return; this.want.mic = true; } else this.want.mic = !this.want.mic;
    this.applyMic(true);
  }
  /** Push to talk: key or button held. */
  talk(down: boolean) { if (this.state.phase !== 'on' || !this.state.prefs.ptt || this.state.talking === down) return; this.set({ talking: down }); this.applyMic(); }
  async setCam(on: boolean) {
    if (this.state.phase !== 'on') return;
    if (on) await this.openCam(); else { this.camTrack?.stop(); this.camTrack = undefined; this.set({ cam: false, local: null }); }
    for (const c of this.conns.values()) this.feed(c); this.tell();
  }
  async setPrefs(p: Partial<VoicePrefs>) {
    const prefs = { ...this.state.prefs, ...p }; this.set({ prefs }); try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch {}
    if (p.vol) for (const [sid, c] of this.conns) this.volume(sid, c);
    if (p.outId !== undefined) for (const c of this.conns.values()) this.route(c.el);
    if (this.state.phase !== 'on') return;
    if ((p.micId !== undefined || p.clean !== undefined) && this.micTrack) { await this.openMic(); this.applyMic(true); }
    if (p.camId !== undefined && this.camTrack) await this.setCam(true);
    if (p.ptt !== undefined) { this.set({ talking: false }); this.applyMic(); }
  }

  // ---- the other members ----
  private onMsg(m: any) {
    switch (m.t) {
      case 'welcome':
        this.set({ sid: m.sid ?? '', peers: m.vc ?? [] });
        // The room connection came back under a new id: everyone else dropped us, so join again with what was on.
        if (this.state.phase === 'on') { for (const sid of [...this.conns.keys()]) this.hang(sid); this.set({ phase: 'joining' }); this.enter(); }
        break;
      case 'vc-in': if (this.state.phase !== 'joining') { this.client.send({ t: 'vc-leave' }); break; }
        this.ice = m.ice; this.set({ phase: 'on', sid: m.sid, peers: m.peers }); this.startMeters(); this.sync(); this.tell();
        for (const x of this.held.splice(0)) void this.signal(x).catch(() => {}); break;
      case 'vc-no': if (this.state.phase === 'joining') { this.drop(); this.onNote('error', m.error); } break;
      case 'vc': this.set({ peers: m.peers });
        // Joined from another tab: this one hangs up.
        if (this.state.phase === 'on' && !m.peers.some((p: VoicePeer) => p.sid === this.state.sid)) { this.drop(); break; }
        this.sync(); break;
      case 'vc-muted': if (this.state.phase === 'on') { this.want.mic = false; this.applyMic(true); this.onNote('muted', m.by); } break;
      case 'vc-signal': if (this.state.phase === 'joining') { if (this.held.length < 5000) this.held.push(m); break; }  // someone called before our own answer came
        void this.signal(m).catch((e) => console.warn('[voice]', e)); break;
    }
  }
  private sync() {
    if (this.state.phase !== 'on') return; const here = new Set(this.state.peers.map((p) => p.sid));
    for (const sid of [...this.conns.keys()]) if (!here.has(sid)) this.hang(sid);
    for (const c of this.conns.values()) if (c.ready) this.limit(c);
    for (const sid of here) if (sid !== this.state.sid && this.state.sid < sid && !this.conns.has(sid)) void this.call(sid).catch((e) => console.warn('[voice]', e));
  }
  private open(sid: string, n: string): Conn {
    this.hang(sid);
    const pc = new RTCPeerConnection({ ...this.ice, iceTransportPolicy: 'relay', bundlePolicy: 'max-bundle' });
    const el = new Audio(); el.autoplay = true; const c: Conn = { n, pc, el, stream: new MediaStream(), early: [], ready: false }; this.conns.set(sid, c);
    this.volume(sid, c); this.route(el);
    pc.onicecandidate = (e) => { if (e.candidate?.candidate) this.client.send({ t: 'vc-signal', to: sid, n, ice: { candidate: e.candidate.candidate, mline: e.candidate.sdpMLineIndex ?? 0 } }); };
    pc.ontrack = (e) => { c.stream.addTrack(e.track); if (e.track.kind === 'audio') { const s = new MediaStream([e.track]); el.srcObject = s; void el.play().catch(() => {}); this.meter(sid, s); } this.set({}); };
    pc.onconnectionstatechange = () => {
      if (this.conns.get(sid) !== c) return; clearTimeout(c.retry);
      const linked = new Set(this.state.linked); if (pc.connectionState === 'connected') { clearTimeout(c.watch); linked.add(sid); } else linked.delete(sid); this.set({ linked });
      if (pc.connectionState === 'failed') this.again(sid); else if (pc.connectionState === 'disconnected') c.retry = window.setTimeout(() => this.again(sid), 5000);
    };
    c.watch = window.setTimeout(() => { if (this.conns.get(sid) === c && pc.connectionState !== 'connected') this.again(sid); }, 15_000);
    return c;
  }
  /** The caller starts over; the other side asks it to. */
  private again(sid: string) {
    if (this.state.phase !== 'on' || !this.state.peers.some((p) => p.sid === sid)) return;
    if (this.state.sid < sid) void this.call(sid).catch(() => {}); else { const c = this.conns.get(sid); this.client.send({ t: 'vc-signal', to: sid, n: c?.n ?? '-', again: true }); if (c) { clearTimeout(c.watch); c.watch = window.setTimeout(() => this.again(sid), 15_000); } }
  }
  private async call(sid: string) {
    const c = this.open(sid, crypto.randomUUID());
    c.pc.addTransceiver('audio', { direction: 'sendrecv' }); c.pc.addTransceiver('video', { direction: 'sendrecv' }); this.feed(c);
    await c.pc.setLocalDescription(await c.pc.createOffer()); if (this.conns.get(sid) !== c) return;
    this.client.send({ t: 'vc-signal', to: sid, n: c.n, sdp: { type: 'offer', sdp: c.pc.localDescription!.sdp } });
  }
  private async signal(m: any) {
    const sid: string = m.from; if (this.state.phase !== 'on') return;
    let c = this.conns.get(sid);
    if (m.again) { if (this.state.sid < sid && (!c || c.n === m.n || m.n === '-')) await this.call(sid); return; }
    if (m.sdp?.type === 'offer') {
      if (this.state.sid < sid) return;  // only the smaller id calls
      c = this.open(sid, m.n); await c.pc.setRemoteDescription(m.sdp); if (this.conns.get(sid) !== c) return;
      for (const t of c.pc.getTransceivers()) t.direction = 'sendrecv'; this.feed(c);
      await c.pc.setLocalDescription(await c.pc.createAnswer()); if (this.conns.get(sid) !== c) return;
      this.client.send({ t: 'vc-signal', to: sid, n: c.n, sdp: { type: 'answer', sdp: c.pc.localDescription!.sdp } }); this.flush(c);
    } else if (!c || c.n !== m.n) return;  // belongs to a connection already replaced
    else if (m.sdp) { if (c.pc.signalingState !== 'have-local-offer') return; await c.pc.setRemoteDescription(m.sdp); this.flush(c); }
    else if (m.ice) { const x = { candidate: m.ice.candidate, sdpMLineIndex: m.ice.mline }; if (c.ready) await c.pc.addIceCandidate(x).catch(() => {}); else if (c.early.length < 50) c.early.push(x); }
  }
  private flush(c: Conn) { c.ready = true; for (const x of c.early.splice(0)) c.pc.addIceCandidate(x).catch(() => {}); this.limit(c); }
  /** Puts the current tracks on this connection's two lines. */
  private feed(c: Conn) {
    for (const t of c.pc.getTransceivers()) { const kind = t.receiver.track.kind, track = (kind === 'audio' ? (this.want.mic ? this.micTrack : undefined) : this.camTrack) ?? null;  // microphone off: nothing is sent at all
      if (t.sender.track !== track) t.sender.replaceTrack(track).catch(() => {}); }
  }
  private limit(c: Conn) {
    const s = share(this.state.peers.length - 1);
    for (const t of c.pc.getTransceivers()) { const p = t.sender.getParameters(); if (!p.encodings?.length) continue; const e = p.encodings[0], audio = t.receiver.track.kind === 'audio', rate = audio ? s.audio : s.video; if (e.maxBitrate === rate) continue; e.maxBitrate = rate; if (!audio) e.scaleResolutionDownBy = s.shrink; t.sender.setParameters(p).catch(() => {}); }
  }
  private hang(sid: string) {
    const c = this.conns.get(sid); if (!c) return; this.conns.delete(sid); clearTimeout(c.retry); clearTimeout(c.watch); this.unmeter(sid);
    c.pc.onicecandidate = c.pc.ontrack = c.pc.onconnectionstatechange = null; c.pc.close(); c.el.srcObject = null;
    if (this.state.linked.has(sid)) { const linked = new Set(this.state.linked); linked.delete(sid); this.set({ linked }); }
  }
  stream(sid: string) { return sid === this.state.sid ? this.state.local : this.conns.get(sid)?.stream ?? null; }
  private volume(sid: string, c: Conn) { const id = this.state.peers.find((p) => p.sid === sid)?.id; c.el.volume = Math.min(1, Math.max(0, (id ? this.state.prefs.vol[id] : undefined) ?? 1)); }
  private route(el: HTMLAudioElement) { const f = (el as any).setSinkId as ((id: string) => Promise<void>) | undefined; if (f) f.call(el, this.state.prefs.outId).catch(() => {}); }

  // ---- who is speaking ----
  private meter(key: string, s: MediaStream) { if (!this.ctx) return; this.unmeter(key); try { const src = this.ctx.createMediaStreamSource(s), an = this.ctx.createAnalyser(); an.fftSize = 512; src.connect(an); this.meters.set(key, { src, an, last: 0 }); } catch {} }
  private unmeter(key: string) { const m = this.meters.get(key); if (m) { m.src.disconnect(); this.meters.delete(key); } }
  private startMeters() {
    clearInterval(this.meterTimer); const buf = new Float32Array(512);
    this.meterTimer = window.setInterval(() => {
      const now = performance.now(), on = new Set<string>();
      for (const [key, m] of this.meters) {
        m.an.getFloatTimeDomainData(buf); let e = 0; for (const v of buf) e += v * v;
        const sid = key === 'me' ? this.state.sid : key, open = key === 'me' ? this.live() : this.state.peers.find((p) => p.sid === key)?.mic;
        if (Math.sqrt(e / buf.length) > 0.012) m.last = now; if (open && m.last && now - m.last < 450) on.add(sid);  // held briefly: no flicker between words
      }
      const was = this.state.speaking; if (on.size !== was.size || [...on].some((x) => !was.has(x))) this.set({ speaking: on });
    }, 100);
  }
}
export const useVoice = (v: Voice) => useSyncExternalStore(v.subscribe, v.snapshot, v.snapshot);
