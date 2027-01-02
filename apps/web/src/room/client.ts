import { RT } from '@/lib/runtime';
import { say, tt } from '@/i18n';
// Room connection: control WebSocket (auto-reconnect), WebRTC receive (relay-only through TURN),
// and the binary WebSocket fallback decoded with WebCodecs.
export type Stats = { rtt: number; fps: number; kbps: number; loss: number; mode: 'webrtc' | 'ws'; state: string };
type Listener = (m: any) => void;

// The first RTCPeerConnection of a browser session blocks the page for 1–2 s while the browser sets up WebRTC.
// Paying that as the room opens, while the server is still preparing the stream, keeps it out of the moment the
// picture is about to appear (and shortens the wait by the same amount).
let warmed = false;
function warmRtc() {
  if (warmed || typeof RTCPeerConnection === 'undefined') return; warmed = true;
  requestAnimationFrame(() => setTimeout(() => { try { new RTCPeerConnection().close(); } catch {} }, 0));
}

export class RoomClient {
  ws?: WebSocket; pc?: RTCPeerConnection; ice: RTCConfiguration = { iceTransportPolicy: 'relay' };
  mode: 'webrtc' | 'ws' = (localStorage.streamMode as any) === 'ws' ? 'ws' : 'webrtc';
  private listeners = new Set<Listener>(); private retry = 0; private closed = false; private statsTimer?: number; private pingTimer?: number; private rtcTimer?: number;
  private vdec?: VideoDecoder; private adec?: AudioDecoder; private actx?: AudioContext; private gain?: GainNode; private aTime = 0; private codec = 'h264';
  private wsFrames = 0; private wsBytes = 0; private wsRtt = 0; private lastBytes = 0; private lastFrames = 0; private lastLost = 0; private lastRecv = 0;
  stats: Stats = { rtt: 0, fps: 0, kbps: 0, loss: 0, mode: this.mode, state: 'connecting' };
  stream = new MediaStream(); canvas?: HTMLCanvasElement; volume = 1; muted = false;
  /** Each picture drawn on the WebSocket path with its moment in ms, and when this person last steered: both for smooth motion. */
  onPicture?: (cv: HTMLCanvasElement, at: number) => void; steeredAt = -1e9;

  private retryTimer?: number;
  /** review: an admin looking into a reported room. Watch only, nobody in the room sees it, and the server closes it once no report is open. */
  constructor(public roomId: string, public review = false) {}
  /** Opened and closed by the component's effect, so StrictMode and navigation never leave a socket behind. */
  start() { warmRtc(); this.closed = false; if (!this.ws || this.ws.readyState > 1) this.connect(); }
  on(f: Listener) { this.listeners.add(f); return () => this.listeners.delete(f); }
  private emit(m: any) { for (const f of this.listeners) f(m); }
  send(m: object) { if ((m as any).t === 'input') this.steeredAt = performance.now(); if (this.ws?.readyState !== 1) return false; this.ws.send(JSON.stringify(m)); return true; }
  private setState(state: string) { this.stats = { ...this.stats, state }; this.emit({ t: '_stats', stats: this.stats }); }

  private connect() {
    if (this.closed) return;
    const ws = new WebSocket(`${RT.apiUrl.replace(/^http/, 'ws')}/api/rooms/${this.roomId}/ws?${this.review ? 'review=1' : `tz=${encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone || '')}`}`);  // the shared browser runs on the clock of whoever starts it
    ws.binaryType = 'arraybuffer'; this.ws = ws; this.setState('connecting');
    ws.onopen = () => { if (ws !== this.ws) return ws.close(); this.retry = 0; this.pingTimer = window.setInterval(() => this.send({ t: 'ping', ts: performance.now(), rtt: Math.round(this.wsRtt || 0) }), 5000); };
    ws.onmessage = (e) => { if (ws !== this.ws) return; if (typeof e.data !== 'string') return this.onFrame(new Uint8Array(e.data)); const m = JSON.parse(e.data); for (const k of ['error', 'reason'] as const) if (m[k]) m[k] = say(m[k]); this.onMsg(m); };
    ws.onclose = (e) => {
      if (ws !== this.ws) return;
      clearInterval(this.pingTimer); this.closePc();
      if (this.closed) return;
      if ([4003, 4004, 4005].includes(e.code) || e.code === 1008) { this.setState(e.code === 4003 ? 'kicked' : e.code === 4005 ? 'closed' : 'ended'); return; }
      this.setState('reconnecting');
      this.retryTimer = window.setTimeout(() => this.connect(), Math.min(15000, 500 * 2 ** this.retry++));   // automatic reconnect with backoff
    };
  }
  private onMsg(m: any) {
    switch (m.t) {
      case 'welcome': this.ice = { ...m.ice }; break;
      case 'session': if (m.state === 'running') { if (this.mode === 'ws') this.resetDecoders(); this.send({ t: 'hello', mode: this.mode }); } this.setState(m.state === 'running' ? 'negotiating' : m.state); break;
      case 'offer': { if (this.mode !== 'webrtc') break;  // a late offer after switching to WS must not resurrect a peer
        const nid = m.negotiationId; this.answer(m.sdp, nid).catch((e) => { if (this.nid === nid) this.fallback(String(e?.message || e)); }); break; }
      case 'ice': if (m.negotiationId !== this.nid) break;  // a superseded negotiation's candidate
        if (this.pc?.remoteDescription) this.pc.addIceCandidate({ candidate: m.candidate, sdpMLineIndex: m.mline }).catch(() => {});
        else if (this.earlyIce.length < 50) this.earlyIce.push({ candidate: m.candidate, sdpMLineIndex: m.mline });  // before the offer applied: keep it
        break;
      case 'restart': this.closePc(); this.setState('negotiating'); break;
      case 'stream': this.codec = m.codec; if (this.mode === 'ws') this.resetDecoders(); break;
      case 'pong': this.wsRtt = performance.now() - m.ts; if (this.mode === 'ws') this.stats.rtt = Math.round(this.wsRtt); break;
    }
    this.emit(m);
  }

  private nid?: string; private earlyIce: RTCIceCandidateInit[] = [];
  private async answer(sdp: string, nid: string) {
    this.closePc(); this.nid = nid;
    const pc = new RTCPeerConnection({ ...this.ice, iceTransportPolicy: 'relay', bundlePolicy: 'max-bundle' });
    this.pc = pc; this.stream = new MediaStream();
    pc.ontrack = (e) => { if (pc !== this.pc) return; this.stream.addTrack(e.track); this.emit({ t: '_media', stream: this.stream }); };
    pc.onicecandidate = (e) => { if (e.candidate && pc === this.pc) this.send({ t: 'ice', negotiationId: nid, candidate: e.candidate.candidate, mline: e.candidate.sdpMLineIndex ?? 0 }); };
    pc.onconnectionstatechange = () => {
      const s = pc.connectionState; if (pc !== this.pc) return;
      if (s === 'connected') { clearTimeout(this.rtcTimer); this.startStats();
        // Connected but no picture (e.g. a relay that passes ICE but not media): fall back instead of spinning forever.
        this.rtcTimer = window.setTimeout(() => { if (pc === this.pc && this.stats.state !== 'live') this.fallback(tt('room.no_webrtc_video_arrived')); }, 10000); }
      if (s === 'failed') this.fallback(tt('room.couldnt_open_the_webrtc_connection'));
    };
    await pc.setRemoteDescription({ type: 'offer', sdp }); if (pc !== this.pc) return;
    for (const c of this.earlyIce.splice(0)) pc.addIceCandidate(c).catch(() => {});
    const a = await pc.createAnswer(); if (pc !== this.pc) return; await pc.setLocalDescription(a); if (pc !== this.pc) return;
    this.send({ t: 'answer', negotiationId: nid, sdp: a.sdp });
    clearTimeout(this.rtcTimer);
    this.rtcTimer = window.setTimeout(() => { if (pc === this.pc && pc.connectionState !== 'connected') this.fallback(tt('room.webrtc_timed_out')); }, 12000);
  }
  private closePc() { clearTimeout(this.rtcTimer); this.lastBytes = 0; this.lastLost = 0; this.lastRecv = 0; try { this.pc?.close(); } catch {} this.pc = undefined; this.nid = undefined; this.earlyIce = []; }

  /** Switch transport: WebRTC (UDP/TCP via TURN) or binary WebSocket (TCP). */
  /** Reconnect now instead of waiting for the backoff timer. */
  reconnectNow() { clearTimeout(this.retryTimer); clearInterval(this.pingTimer); this.closePc(); this.retry = 0; const old = this.ws; this.ws = undefined as any; try { old?.close(); } catch {} this.connect(); }
  /** persist=false for an automatic fallback: one bad network moment must not pin this browser to WebSocket forever. */
  setMode(mode: 'webrtc' | 'ws', persist = true) {
    this.mode = mode; if (persist) localStorage.streamMode = mode; this.stats.mode = mode; this.closePc();
    if (mode === 'ws') this.resetDecoders(); this.send({ t: 'hello', mode }); this.setState('negotiating'); this.emit({ t: '_mode', mode });
  }
  private fallback(why: string) { if (this.mode === 'ws' || !('VideoDecoder' in window)) return; this.emit({ t: '_fallback', why }); this.setMode('ws', false); }

  // ---- WebSocket fallback: [type u8][pts u64 µs][data]; 1 key, 2 delta, 3 audio ----
  private decoderFails = 0; private failTimer?: number;
  /** A broken decoder stays broken: rebuild it (bounded) and ask for a keyframe to restart from. */
  private decoderFailed() {
    if (this.failTimer || this.closed) return;
    if (++this.decoderFails > 5) { this.setState('failed'); this.emit({ t: '_decoder-failed' }); return; }
    this.failTimer = window.setTimeout(() => { this.failTimer = undefined; this.resetDecoders(); }, 200 * this.decoderFails);
  }
  private resetDecoders() {
    try { this.vdec?.close(); } catch {} try { this.adec?.close(); } catch {}
    const cv = this.canvas; const ctx = cv?.getContext('2d');
    this.vdec = new VideoDecoder({ output: (f) => { if (cv && ctx) { if (cv.width !== f.displayWidth) { cv.width = f.displayWidth; cv.height = f.displayHeight; } ctx.drawImage(f, 0, 0); this.onPicture?.(cv, f.timestamp / 1000); } this.wsFrames++; this.decoderFails = 0; if (this.stats.state !== 'live') this.setState('live'); f.close(); }, error: () => this.decoderFailed() });
    this.vdec.configure({ codec: this.codec === 'vp8' ? 'vp8' : 'avc1.42E01F', optimizeForLatency: true });
    this.actx ??= new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
    if (!this.gain) { this.gain = this.actx.createGain(); this.gain.connect(this.actx.destination); this.applyVolume(); }
    this.adec = new AudioDecoder({ output: (d) => this.playAudio(d), error: () => {} });
    this.adec.configure({ codec: 'opus', sampleRate: 48000, numberOfChannels: 2 });
    this.waitKey = true; this.startStats(); this.send({ t: 'keyframe' });
  }
  private waitKey = true;
  private onFrame(b: Uint8Array) {
    if (this.mode !== 'ws' || !this.vdec) return;
    const dv = new DataView(b.buffer, b.byteOffset); const type = b[0]; const ts = Number(dv.getBigUint64(1)); const data = b.subarray(9);
    this.wsBytes += b.length;
    if (type === 3) { if (this.adec?.state === 'configured') this.adec.decode(new EncodedAudioChunk({ type: 'key', timestamp: ts, data })); return; }
    if (this.waitKey && type !== 1) return; this.waitKey = false;
    if (this.vdec.state === 'configured' && this.vdec.decodeQueueSize < 10) this.vdec.decode(new EncodedVideoChunk({ type: type === 1 ? 'key' : 'delta', timestamp: ts, data }));
    else if (this.vdec.decodeQueueSize >= 10) { this.waitKey = true; this.send({ t: 'keyframe' }); }
  }
  private playAudio(d: AudioData) {
    const ctx = this.actx!; const buf = ctx.createBuffer(d.numberOfChannels, d.numberOfFrames, d.sampleRate);
    for (let c = 0; c < d.numberOfChannels; c++) d.copyTo(buf.getChannelData(c), { planeIndex: c, format: 'f32-planar' });
    d.close();
    const src = ctx.createBufferSource(); src.buffer = buf; src.connect(this.gain!);
    const now = ctx.currentTime; if (this.aTime < now || this.aTime > now + 0.3) this.aTime = now + 0.06;  // keep ~60 ms jitter buffer, resync on drift
    src.start(this.aTime); this.aTime += buf.duration;
  }
  applyVolume() { if (this.gain) this.gain.gain.value = this.muted ? 0 : this.volume; this.actx?.resume(); }

  private startStats() {
    clearInterval(this.statsTimer);
    this.statsTimer = window.setInterval(async () => {
      if (this.mode === 'ws') {
        this.stats = { ...this.stats, fps: (this.wsFrames - this.lastFrames) / 2, kbps: Math.round(((this.wsBytes - this.lastBytes) * 8) / 2000), loss: 0, rtt: Math.round(this.wsRtt) };
        this.lastFrames = this.wsFrames; this.lastBytes = this.wsBytes;
      } else if (this.pc) {
        const pc = this.pc; const r = await pc.getStats(); if (pc !== this.pc || this.mode !== 'webrtc') return;  // a replacement started meanwhile
        let bytes = 0, fps = 0, lost = 0, recv = 0, rtt = 0;
        r.forEach((s: any) => {
          if (s.type === 'inbound-rtp' && s.kind === 'video') { bytes = s.bytesReceived; fps = s.framesPerSecond || 0; lost = s.packetsLost; recv = s.packetsReceived; }
          if (s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded') rtt = (s.currentRoundTripTime || 0) * 1000;
        });
        const dl = lost - this.lastLost, dr = recv - this.lastRecv;
        this.stats = { ...this.stats, fps, rtt: Math.round(rtt), kbps: Math.round(((bytes - this.lastBytes) * 8) / 2000), loss: dl + dr > 0 ? Math.max(0, dl) / (dl + dr) : 0 };
        this.lastBytes = bytes; this.lastLost = lost; this.lastRecv = recv;
        // Frames arriving is the proof of life (covers a reused <video> that never fires 'playing' again).
        if (fps > 0 && this.stats.state !== 'live') this.stats.state = 'live';
      }
      if (!this.review) this.send({ t: 'stats', ...this.stats }); this.emit({ t: '_stats', stats: this.stats });
    }, 2000);
  }
  /** WebRTC is live once the video element actually plays, not when ICE connects. */
  markLive() { if (this.mode === 'webrtc' && this.stats.state !== 'live') this.setState('live'); }
  close() { this.closed = true; clearTimeout(this.retryTimer); clearTimeout(this.failTimer); this.failTimer = undefined; clearInterval(this.statsTimer); clearInterval(this.pingTimer); this.closePc(); const ws = this.ws; this.ws = undefined; ws?.close(); try { this.vdec?.close(); } catch {} try { this.adec?.close(); } catch {} try { this.actx?.close(); } catch {} this.vdec = this.adec = this.actx = this.gain = undefined; }
}
