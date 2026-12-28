#!/usr/bin/env python3
"""One room's streaming engine: captures an Xvfb display and a PulseAudio monitor, encodes once
(H.264 or VP8 + Opus) and fans the RTP out to one webrtcbin per viewer (relay-only through TURN).
The same encoded frames go to fd 3 for the binary-WebSocket fallback. Also injects input (XTest),
handles the clipboard (bounded) and reports the active window title.

stdin: JSON lines from the agent. stdout: JSON lines to the agent. fd 3: binary fallback frames.
"""
import json, os, sys, time, threading, hmac, hashlib, base64, subprocess, struct
import faulthandler, signal
faulthandler.register(signal.SIGUSR1, all_threads=True)  # diagnostics: `kill -USR1 <pid>` dumps every thread stack to stderr
from urllib.parse import quote
import gi
gi.require_version('Gst', '1.0'); gi.require_version('GstWebRTC', '1.0'); gi.require_version('GstSdp', '1.0'); gi.require_version('GstVideo', '1.0')
from gi.repository import Gst, GstWebRTC, GstSdp, GstVideo, GLib
from Xlib import X, XK, display as xdisplay
from Xlib.ext import xtest

Gst.init(None)
DISPLAY = os.environ['DISPLAY']; PULSE = os.environ['PULSE_SERVER']; ROOM = os.environ['ROOM']
CODEC = os.environ.get('CODEC', 'h264'); HEIGHT = int(os.environ.get('HEIGHT', '720')); FPS = int(os.environ.get('FPS', '30'))
VW, VH = int(os.environ.get('VIEW_W', '1920')), int(os.environ.get('VIEW_H', '1080'))
ENCODER = os.environ.get('ENCODER', 'auto'); TURN_URLS = [u for u in os.environ.get('TURN_URLS', '').split(',') if u]
TURN_SECRET = os.environ.get('TURN_SECRET', '')
out_lock = threading.Lock(); bin_out = os.fdopen(3, 'wb', buffering=0) if os.environ.get('FALLBACK_FD') else None

def emit(**m):
    with out_lock: sys.stdout.write(json.dumps(m) + '\n'); sys.stdout.flush()

def pick_encoder():
    has = lambda n: Gst.ElementFactory.find(n) is not None
    kbps = {480: 1500, 720: 3000, 1080: 6000}.get(HEIGHT, 3000)
    if CODEC == 'vp8':
        return f'vp8enc name=enc deadline=1 cpu-used=8 threads=4 end-usage=cbr target-bitrate={kbps*1000} keyframe-max-dist={FPS*2} error-resilient=partitions lag-in-frames=0', 'vp8', kbps
    order = {'nvh264': ['nvh264enc'], 'vaapi': ['vah264lpenc', 'vah264enc'], 'x264': ['x264enc']}.get(ENCODER, ['nvh264enc', 'vah264lpenc', 'vah264enc', 'x264enc'])
    for e in order:
        if not has(e): continue
        if e == 'nvh264enc': return f'nvh264enc name=enc preset=low-latency-hq rc-mode=cbr bitrate={kbps} gop-size={FPS*2} zerolatency=true', e, kbps
        if e.startswith('vah264'): return f'{e} name=enc rate-control=cbr bitrate={kbps} key-int-max={FPS*2}', e, kbps
        return None, 'x264', kbps  # opscreen encodes by itself
    raise SystemExit('no H.264 encoder')

ENC, ENC_NAME, START_KBPS = pick_encoder()
ASKED = HEIGHT
# A picture larger than the browser's window holds nothing more, it only costs more: the player scales it up instead.
HEIGHT = min(HEIGHT, VH) // 2 * 2
# Adaptive bitrate stays under a ceiling set by the picture size: a 720p room (the free plan's top) never climbs past 3 Mbps,
# so only higher plans pay for more bandwidth.
MAX_KBPS = {480: 2000, 720: 3000, 1080: 8000}.get(ASKED, START_KBPS)
width = int(round(VW * HEIGHT / VH / 2) * 2)
# opscreen (opscreen.c) takes the picture when the browser has drawn one and, without a hardware encoder, also makes the
# H.264: it knows which parts changed. One thread is the least work for 480p and 720p; 1080p needs two to keep up.
# Level 1 of 3 is the most it spends on a picture: the levels above cost over half as much processor again for 0.1 dB,
# which nobody sees, and other rooms and the browser need that time. ENCODER_LEVEL lifts it.
CPUS = os.cpu_count() or 2
source = (f'opscreen name=screen display-name={DISPLAY} view-width={VW} view-height={VH} width={width} height={HEIGHT} fps={FPS} bitrate={START_KBPS}'
          f' threads={2 if HEIGHT > 720 and CPUS > 1 else 1} raw={"true" if ENC else "false"} max-level={os.environ.get("ENCODER_LEVEL") or 1} watching=false')
if ENC: source += f' ! queue max-size-buffers=1 leaky=downstream ! videoconvert ! {ENC}' + (' ! h264parse config-interval=-1 ! video/x-h264,stream-format=byte-stream,alignment=au,profile=constrained-baseline' if CODEC == 'h264' else '')
pay = (f'rtph264pay config-interval=-1 aggregate-mode=zero-latency pt=96 ! application/x-rtp,media=video,encoding-name=H264,payload=96,clock-rate=90000'
       if CODEC == 'h264' else 'rtpvp8pay pt=96 picture-id-mode=15-bit ! application/x-rtp,media=video,encoding-name=VP8,payload=96,clock-rate=90000')
DESC = f'''
 {source} ! tee name=vt allow-not-linked=true
 vt. ! queue max-size-buffers=4 leaky=downstream ! {pay} ! tee name=vrtp allow-not-linked=true
 vt. ! queue max-size-buffers=8 leaky=downstream ! valve name=vvalve drop=true drop-mode=forward-sticky-events ! appsink name=vsink emit-signals=true sync=false async=false max-buffers=8 drop=true
 pulsesrc server={PULSE.replace('unix:', '')} device=room.monitor do-timestamp=true buffer-time=40000 latency-time=10000 provide-clock=false
   ! audio/x-raw,rate=48000,channels=2 ! audioconvert ! level name=lvl interval=1000000000 post-messages=true ! audioresample ! opusenc bitrate=96000 frame-size=20 audio-type=generic
   ! tee name=at allow-not-linked=true
 at. ! queue max-size-buffers=10 leaky=downstream ! rtpopuspay pt=111 ! application/x-rtp,media=audio,encoding-name=OPUS,payload=111,clock-rate=48000 ! tee name=artp allow-not-linked=true
 at. ! queue max-size-buffers=20 leaky=downstream ! valve name=avalve drop=true drop-mode=forward-sticky-events ! appsink name=asink emit-signals=true sync=false async=false max-buffers=20 drop=true
'''
VCAPS = ('application/x-rtp,media=video,encoding-name=H264,payload=96,clock-rate=90000,packetization-mode=(string)1,profile-level-id=(string)42e01f'
         if CODEC == 'h264' else 'application/x-rtp,media=video,encoding-name=VP8,payload=96,clock-rate=90000')
ACAPS = 'application/x-rtp,media=audio,encoding-name=OPUS,payload=111,clock-rate=48000,encoding-params=(string)2'  # Chrome needs opus/48000/2
pipe = Gst.parse_launch(DESC)
# Never the sound card's clock: PulseAudio's falls 1-1.5 s behind in its first seconds, and frames stamped with it make every
# new viewer's browser hold the picture back (up to 0.8 s, 45 fps instead of 60) for the first half minute.
pipe.use_clock(Gst.SystemClock.obtain())
screen = pipe.get_by_name('screen'); enc = pipe.get_by_name('enc') or screen; vrtp = pipe.get_by_name('vrtp'); artp = pipe.get_by_name('artp')
peers = {}  # peer id -> dict(webrtc, pads)
kbps = START_KBPS

def turn_uris(peer):
    if not TURN_SECRET: return []
    user = f'{int(time.time()) + 3600}:{ROOM[:8]}'
    pw = base64.b64encode(hmac.new(TURN_SECRET.encode(), user.encode(), hashlib.sha1).digest()).decode()
    out = []
    for u in TURN_URLS:
        scheme, rest = u.split(':', 1)
        hostport = rest.split('?')[0]
        out.append(f'{"turns" if scheme == "turns" else "turn"}://{quote(user, safe="")}:{quote(pw, safe="")}@{hostport}{"?" + rest.split("?")[1] if "?" in rest else ""}')
    return out

def force_key():
    enc.get_static_pad('src').send_event(GstVideo.video_event_new_upstream_force_key_unit(Gst.CLOCK_TIME_NONE, True, 0))

# The browser draws no faster than somebody can see: the room's rate, half of it while the machine is short of time, and
# barely while nobody watches. It reads the number from a file next to its display (apps/worker/mozilla.cfg).
RATE_FILE = f'/tmp/.X11-unix/rate-{DISPLAY.lstrip(":")}'; told_rate = [0]
def tell_rate():
    r = 5 if not (peers or fallback_viewers) else FPS // 2 if screen.get_property('half') else FPS
    if r == told_rate[0]: return
    told_rate[0] = r
    try:
        with open(RATE_FILE + '.new', 'w') as f: f.write(str(r))
        os.replace(RATE_FILE + '.new', RATE_FILE)
    except OSError as e: print(f'rate: {e}', file=sys.stderr)
def watching():
    screen.set_property('watching', bool(peers) or fallback_viewers > 0); tell_rate()

def add_peer(pid):
    if pid in peers: remove_peer(pid)
    w = Gst.ElementFactory.make('webrtcbin', None)
    w.set_property('bundle-policy', GstWebRTC.WebRTCBundlePolicy.MAX_BUNDLE)
    w.set_property('ice-transport-policy', GstWebRTC.WebRTCICETransportPolicy.RELAY)  # never a host/srflx candidate: the origin IP stays hidden
    w.set_property('latency', 50)
    for t in turn_uris(pid): w.emit('add-turn-server', t)
    def make_offer():
        if peers.get(pid, {}).get('w') is not w: return False
        # Asynchronous: a slow offer must never block the main loop that also emits the watchdog heartbeat.
        def done(pr):
            def go():
                if peers.get(pid, {}).get('w') is w: on_offer(pid, w, pr)
                return False
            GLib.idle_add(go)
        p = Gst.Promise.new_with_change_func(done); w.emit('create-offer', None, p); return False
    w.connect('on-ice-candidate', lambda el, idx, cand: emit(op='ice', peer=pid, mline=idx, candidate=cand))
    def on_state(el, _):
        st = el.get_property('connection-state').value_nick; emit(op='state', peer=pid, state=st)
        # The offer-time keyframe goes out before DTLS is up and is lost: send fresh ones once the peer can decrypt them.
        if st == 'connected':
            GLib.idle_add(lambda: (force_key(), False)[1]); GLib.timeout_add(1000, lambda: (force_key(), False)[1])
    w.connect('notify::connection-state', on_state)
    qv = Gst.ElementFactory.make('queue', None); qa = Gst.ElementFactory.make('queue', None)
    # Bounded by time, not packet count: a 720p keyframe is well over 50 RTP packets, and a count limit made the
    # leaky queue cut keyframes apart (the browser then decoded ~1 fps). Still leaky so a stalled peer can't block the tee.
    for q in (qv, qa): q.set_property('leaky', 2); q.set_property('max-size-buffers', 0); q.set_property('max-size-bytes', 0); q.set_property('max-size-time', 500 * Gst.MSECOND)
    pipe.add(w); pipe.add(qv); pipe.add(qa)
    tv = vrtp.request_pad_simple('src_%u'); ta = artp.request_pad_simple('src_%u')
    tv.link(qv.get_static_pad('sink')); ta.link(qa.get_static_pad('sink'))
    SEND = GstWebRTC.WebRTCRTPTransceiverDirection.SENDONLY
    # One transceiver per media, created by the request pads themselves. Adding transceivers first and then requesting
    # pads made webrtcbin offer FOUR m-lines; the browser rejected the extras with their own ICE ufrag, webrtcbin applied
    # that ufrag to the bundled transport, and its connectivity checks never matched (ICE stuck in "checking").
    for caps, q in ((VCAPS, qv), (ACAPS, qa)):
        pad = w.request_pad_simple('sink_%u'); tr = pad.get_property('transceiver')
        tr.set_property('direction', SEND); tr.set_property('codec-preferences', Gst.Caps.from_string(caps))
        if caps is VCAPS: tr.set_property('do-nack', True)  # retransmit lost video packets instead of waiting for the next keyframe
        q.get_static_pad('src').link(pad)
    peers[pid] = dict(w=w, q=(qv, qa), tees=(tv, ta)); watching()
    for e in (qv, qa, w): e.sync_state_with_parent()
    GLib.timeout_add(150, make_offer)
    GLib.timeout_add(400, lambda: (force_key(), False)[1])

def on_offer(pid, w, pr):
    reply = pr.get_reply()   # keep the reply alive: the offer's SDP is owned by it
    offer = reply.get_value('offer')
    text = offer.sdp.as_text()   # read before handing the offer to webrtcbin, which takes it over
    w.emit('set-local-description', offer, Gst.Promise.new())
    emit(op='offer', peer=pid, sdp=text)

def on_answer(pid, sdp):
    p = peers.get(pid)
    if not p: return
    _, msg = GstSdp.SDPMessage.new_from_text(sdp)
    p['w'].emit('set-remote-description', GstWebRTC.WebRTCSessionDescription.new(GstWebRTC.WebRTCSDPType.ANSWER, msg), Gst.Promise.new())

def remove_peer(pid):
    p = peers.pop(pid, None)
    if not p: return
    for tee, pad in ((vrtp, p['tees'][0]), (artp, p['tees'][1])):
        pad.unlink(pad.get_peer()); tee.release_request_pad(pad)
    # webrtcbin first: until a viewer is connected it holds the queues' threads, and stopping a queue waits for its thread. The
    # other way round, one viewer whose connection never came up froze the picture for the whole room when they left.
    for e in (p['w'], *p['q']): e.set_state(Gst.State.NULL); pipe.remove(e)
    watching()

def set_bitrate(k):
    global kbps
    want = int(k); k = max(300, min(MAX_KBPS, want))
    if abs(k - kbps) < 100:
        if want != k: emit(op='bitrate', kbps=kbps)   # asked past the ceiling: say where it stays, so the probe stops climbing
        return
    kbps = k
    if ENC_NAME == 'vp8': enc.set_property('target-bitrate', k * 1000)
    else: enc.set_property('bitrate', k)
    emit(op='bitrate', kbps=k)

# --- binary fallback: [type u8][pts_us u64][data] on fd 3; 1 = video key, 2 = video delta, 3 = audio ---
fallback_viewers = 0
bin_lock = threading.Lock()
bin_fd = bin_out.fileno() if bin_out else -1
def pull(sink, kind):
    s = sink.emit('pull-sample'); b = s.get_buffer()
    ok, info = b.map(Gst.MapFlags.READ)
    if ok and bin_out:
        t = 3 if kind == 'a' else (2 if b.has_flags(Gst.BufferFlags.DELTA_UNIT) else 1)
        data = info.data
        pkt = struct.pack('>IBQ', len(data) + 9, t, (b.pts or 0) // 1000) + data
        # Audio and video sinks call this from different streaming threads: one lock and a write-all loop,
        # so packets never interleave and a short write never desynchronizes the length framing.
        with bin_lock:
            try:
                mv = memoryview(pkt)
                while mv: n = os.write(bin_fd, mv); mv = mv[n:]
            except OSError:  # includes BrokenPipeError: the fallback path is dead or desynced; restart rather than look healthy
                os._exit(3)
        b.unmap(info)
    return Gst.FlowReturn.OK
pipe.get_by_name('vsink').connect('new-sample', lambda s: pull(s, 'v'))
pipe.get_by_name('asink').connect('new-sample', lambda s: pull(s, 'a'))
def set_fallback(n):
    global fallback_viewers
    fallback_viewers = max(0, n); watching()
    for v in ('vvalve', 'avalve'): pipe.get_by_name(v).set_property('drop', fallback_viewers == 0)
    if fallback_viewers: force_key()

# --- input (XTest) ---
xd = xdisplay.Display(DISPLAY); root = xd.screen().root
SPECIAL = {'Enter': 'Return', 'Backspace': 'BackSpace', 'Tab': 'Tab', 'Escape': 'Escape', 'Delete': 'Delete', 'Insert': 'Insert',
  'Home': 'Home', 'End': 'End', 'PageUp': 'Prior', 'PageDown': 'Next', 'ArrowLeft': 'Left', 'ArrowRight': 'Right', 'ArrowUp': 'Up',
  'ArrowDown': 'Down', 'Shift': 'Shift_L', 'Control': 'Control_L', 'Alt': 'Alt_L', 'AltGraph': 'ISO_Level3_Shift', 'CapsLock': 'Caps_Lock',
  'ContextMenu': 'Menu', ' ': 'space', **{f'F{i}': f'F{i}' for i in range(1, 13)}}
held = set()
# Keycodes free on the US layout, remapped on demand for characters it lacks (ç ğ ş İ …). A pool, used round-robin, with
# a keysym→keycode cache: reusing ONE spare made fast typing ("ÇĞŞ") come out as the last char, because the client reads
# the mapping after we had already changed it for the next character.
SPARES = list(range(253, 241, -1)); spare_of = {}; spare_next = [0]
def spare_for(ks):
    if ks in spare_of: return spare_of[ks]
    code = None
    for _ in range(len(SPARES)):  # never steal a keycode that is still held down
        c = SPARES[spare_next[0] % len(SPARES)]; spare_next[0] += 1
        if c not in pressed: code = c; break
    if code is None: return None  # every spare is held: drop this key rather than corrupt a held one
    for k, c in list(spare_of.items()):
        if c == code: del spare_of[k]
    xd.change_keyboard_mapping(code, [(ks,) * 4]); xd.sync(); spare_of[ks] = code
    return code
def keysym_for(key):
    if key in SPECIAL: return XK.string_to_keysym(SPECIAL[key])
    if len(key) == 1:
        ks = XK.string_to_keysym(key) or (ord(key) if ord(key) < 0x100 else 0x01000000 + ord(key))
        return ks
    return 0
def needs_spare(c):
    ks = keysym_for(c); return bool(ks) and not any(lvl == 0 for _, lvl in xd.keysym_to_keycodes(ks))
def type_text(t):
    # Committed text from an IME or a phone keyboard. Short single-codepoint text is typed key by key (works in every
    # field, keeps the remote clipboard); emoji, combining sequences, long text, or more distinct non-US characters than
    # the spare pool can hold at once go through a one-off paste.
    # Text is text: modifiers the driver happens to hold (Ctrl, Alt, Shift) are lifted for the duration and restored,
    # so "w" can never become Ctrl+W.
    mods = [m for m in ('Control', 'Alt', 'AltGraph', 'Shift') if m in held]
    for m in mods: key(m, False)
    try:
        if len(t) <= 64 and all(ord(c) < 0x10000 for c in t) and len({c for c in t if needs_spare(c)}) <= len([c for c in SPARES if c not in pressed]) - 1:
            for c in t:
                if c == '\n': key('Enter', True); key('Enter', False)
                elif c == '\t': key('Tab', True); key('Tab', False)
                else: key(c, True); key(c, False)
        else:
            clip_set(t); key('Control', True); key('v', True); key('v', False); key('Control', False)
    finally:
        for m in mods: key(m, True)
down_code = {}  # key name → keycode it went down on, so the release hits the same physical key
def key(k, down):
    if not down and k in down_code:
        code = down_code.pop(k); xtest.fake_input(xd, X.KeyRelease, code); pressed.discard(code)
        if code in SPARES and 'Shift' in held: xtest.fake_input(xd, X.KeyPress, xd.keysym_to_keycode(XK.XK_Shift_L))  # Shift was lifted for the spare
        if k in ('Shift', 'Control', 'Alt', 'AltGraph'): held.discard(k)
        xd.sync(); return
    ks = keysym_for(k)
    if not ks: return
    shortcut = held & {'Control', 'Alt'}
    if len(k) == 1 and shortcut: ks = keysym_for(k.lower())
    codes = list(xd.keysym_to_keycodes(ks))
    shift = 'Shift' in held
    good = [c for c, lvl in codes if lvl == (1 if shift else 0)] if len(k) == 1 and not shortcut else [c for c, _ in codes]
    if not good:  # char not on the US layout at this shift level: remap a spare keycode to it, like xdotool
        code = spare_for(ks)
        if code is None: return
        if shift and down: xtest.fake_input(xd, X.KeyRelease, xd.keysym_to_keycode(XK.XK_Shift_L))
    else: code = good[0]
    xtest.fake_input(xd, X.KeyPress if down else X.KeyRelease, code)
    (pressed.add if down else pressed.discard)(code)
    if down: down_code[k] = code
    if code in SPARES and shift and not down: xtest.fake_input(xd, X.KeyPress, xd.keysym_to_keycode(XK.XK_Shift_L))
    if k in ('Shift', 'Control', 'Alt', 'AltGraph'): (held.add if down else held.discard)(k)
    xd.sync()
# The pointer is in the picture only while somebody steers. When they let go it glides to the middle and is gone.
shown = [False]; parking = [0]; gliding = [False]
def show_pointer(on):
    if shown[0] != on: shown[0] = on; screen.set_property('show-pointer', on)
def hide_pointer(): gliding[0] = False; show_pointer(False)
def park():
    if gliding[0] or not shown[0]: return  # already on its way, or gone
    parking[0] += 1; me = parking[0]; gliding[0] = True
    p = root.query_pointer(); x0, y0 = p.root_x, p.root_y; t0 = time.monotonic()
    def step():
        if parking[0] != me: return False  # someone took over
        k = min(1, (time.monotonic() - t0) / 0.55); e = 1 - (1 - k) ** 3
        xtest.fake_input(xd, X.MotionNotify, x=round(x0 + (VW // 2 - x0) * e), y=round(y0 + (VH // 2 - y0) * e)); xd.sync()
        if k < 1: return True
        GLib.timeout_add(250, lambda: (parking[0] == me and hide_pointer(), False)[1]); return False
    GLib.timeout_add(16, step)
def mouse(m):
    parking[0] += 1; gliding[0] = False; show_pointer(True)
    x = max(0, min(VW - 1, int(float(m.get('x', 0)) * VW))); y = max(0, min(VH - 1, int(float(m.get('y', 0)) * VH)))
    if m.get('rel'):  # a locked mouse sends distances: games read those, and a press must not move the pointer
        rx, ry = int(m.get('rx', 0)), int(m.get('ry', 0))
        if rx or ry: xtest.fake_input(xd, X.MotionNotify, detail=1, x=rx, y=ry)
    else: xtest.fake_input(xd, X.MotionNotify, x=x, y=y)
    if m['type'] in ('down', 'up'):
        b = {0: 1, 1: 2, 2: 3}.get(int(m.get('button', 0)), 1)
        xtest.fake_input(xd, X.ButtonPress if m['type'] == 'down' else X.ButtonRelease, b)
    elif m['type'] == 'wheel':
        dy, dx = float(m.get('dy', 0)), float(m.get('dx', 0))
        for b, n in ((4 if dy < 0 else 5, abs(dy)), (6 if dx < 0 else 7, abs(dx))):
            for _ in range(min(10, int(round(n / 50)) or (1 if n else 0))): xtest.fake_input(xd, X.ButtonPress, b); xtest.fake_input(xd, X.ButtonRelease, b)
    xd.sync()
pressed = set()  # every keycode currently down, so a handoff lifts arrows and letters too, not just modifiers
def release_all():
    for k in list(held): key(k, False)
    for c in list(pressed): xtest.fake_input(xd, X.KeyRelease, c)
    pressed.clear(); down_code.clear()
    for b in (1, 2, 3): xtest.fake_input(xd, X.ButtonRelease, b)
    xd.sync()

def shortcut(name):
    combos = {'back': ['Alt', 'ArrowLeft'], 'forward': ['Alt', 'ArrowRight'], 'reload': ['F5'], 'newtab': ['Control', 't'], 'closetab': ['Control', 'w'],
              'nexttab': ['Control', 'Tab'], 'prevtab': ['Control', 'Shift', 'Tab'], 'focusurl': ['Control', 'l'], 'home': ['Alt', 'Home'], 'stop': ['Escape']}
    c = combos.get(name)
    if not c: return
    release_all()
    for k in c: key(k, True)
    for k in reversed(c): key(k, False)

def navigate(text):
    shortcut('focusurl'); time.sleep(0.05)
    clip_set(text); key('Control', True); key('v', True); key('v', False); key('Control', False); time.sleep(0.03)
    key('Enter', True); key('Enter', False)

CLIP_MAX = 64 * 1024
def clip_set(text):
    text = str(text)[:CLIP_MAX]
    subprocess.run(['xclip', '-selection', 'clipboard', '-display', DISPLAY], input=text.encode(), timeout=2)
def clip_get():
    try: return subprocess.run(['xclip', '-o', '-selection', 'clipboard', '-display', DISPLAY], capture_output=True, timeout=2).stdout[:CLIP_MAX].decode('utf-8', 'replace')
    except Exception: return ''

NET_ACTIVE = xd.intern_atom('_NET_ACTIVE_WINDOW'); NET_NAME = xd.intern_atom('_NET_WM_NAME'); UTF8 = xd.intern_atom('UTF8_STRING')
last_title = None
NET_LIST = xd.intern_atom('_NET_CLIENT_LIST')
def fit_windows():
    # Keeps every browser window at the room's viewport size (desktop or mobile), top-left aligned.
    p = root.get_full_property(NET_LIST, X.AnyPropertyType)
    for wid in (p.value if p else []):
        w = xd.create_resource_object('window', wid); g = w.get_geometry()
        if (g.width, g.height) != (VW, VH): w.configure(x=0, y=0, width=VW, height=VH)
def title_poll():
    global last_title
    try:
        fit_windows()
        p = root.get_full_property(NET_ACTIVE, X.AnyPropertyType)
        t = ''
        if p and p.value[0]:
            w = xd.create_resource_object('window', p.value[0]); n = w.get_full_property(NET_NAME, UTF8)
            t = n.value.decode('utf-8', 'replace') if n else (w.get_wm_name() or '')
        if t != last_title: last_title = t; emit(op='title', title=t[:300])
    except Exception: pass
    return True

def handle(m):
    op = m.get('op')
    if op == 'add': add_peer(m['peer'])
    elif op == 'answer': on_answer(m['peer'], m['sdp'])
    elif op == 'ice' and m['peer'] in peers: peers[m['peer']]['w'].emit('add-ice-candidate', int(m['mline']), m['candidate'])
    elif op == 'remove': remove_peer(m['peer'])
    elif op == 'mouse': mouse(m)
    elif op == 'key': key(str(m['key'])[:16], bool(m['down']))
    elif op == 'release':
        release_all()
        if m.get('park'): park()
    elif op == 'nav': shortcut(m['action'])
    elif op == 'go': navigate(m['url'])
    elif op == 'text': type_text(str(m['text'])[:4096])
    elif op == 'paste': clip_set(m['text']); key('Control', True); key('v', True); key('v', False); key('Control', False)
    elif op == 'copy': emit(op='clipboard', req=m.get('req'), text=clip_get())
    elif op == 'bitrate': set_bitrate(m['kbps'])
    elif op == 'keyframe': force_key()
    elif op == 'fallback': set_fallback(int(m['n']))
    elif op == 'turn':  # the panel changed TURN: viewers who join from now on use it
        global TURN_URLS, TURN_SECRET
        TURN_URLS = [u for u in str(m['urls']).split(',') if u]; TURN_SECRET = str(m['secret'])

def stdin_loop():
    for line in sys.stdin:
        try: m = json.loads(line)
        except ValueError: continue
        GLib.idle_add(lambda m=m: (handle(m), False)[1])
    GLib.idle_add(lambda: loop.quit())
threading.Thread(target=stdin_loop, daemon=True).start()

AUDIBLE_DB = -50.0  # peak level (dBFS) above which the room's audio counts as playing, not silence or hiss
audible_at = [0.0]
bus = pipe.get_bus(); bus.add_signal_watch()
def on_msg(_, msg):
    if msg.type == Gst.MessageType.ERROR:
        err, dbg = msg.parse_error(); emit(op='error', error=str(err)); loop.quit()
    elif msg.type == Gst.MessageType.EOS:
        emit(op='error', error='stream ended'); loop.quit()
    elif msg.type == Gst.MessageType.ELEMENT and msg.src.get_name() == 'lvl':
        # Sound coming out of the browser means someone is watching or listening: tell the server, at most every 20 s,
        # so the idle timeout does not close the browser mid-video.
        peak = msg.get_structure().get_value('peak') or []
        now = time.monotonic()
        if peak and max(peak) > AUDIBLE_DB and now - audible_at[0] > 20:
            audible_at[0] = now; emit(op='audible')
bus.connect('message', on_msg)
loop = GLib.MainLoop()
# Watchdog input: opscreen counts the pictures it finished. 'ready' waits for the first real one, and a heartbeat with the
# count goes out every second; the agent restarts us when it stops moving. Nothing here runs per frame.
def on_first(_pad, _info):
    GLib.idle_add(lambda: (emit(op='ready', encoder=ENC_NAME, codec=CODEC, width=width, height=HEIGHT, fps=FPS, kbps=kbps), False)[1])
    return Gst.PadProbeReturn.REMOVE
pipe.get_by_name('vt').get_static_pad('sink').add_probe(Gst.PadProbeType.BUFFER, on_first)
def heartbeat():
    g = screen.get_property; tell_rate()
    emit(op='progress', frames=g('frames'), level=g('level'), half=g('half'), cost=round(g('cost'), 2))
    if os.environ.get('HB_DEBUG'): print(f'hb {time.time():.1f} {g("frames")} level={g("level")} half={g("half")} {g("cost"):.1f}ms idle={g("idle"):.2f}', file=sys.stderr)
    return True
if pipe.set_state(Gst.State.PLAYING) == Gst.StateChangeReturn.FAILURE:
    emit(op='error', error='pipeline failed to start'); sys.exit(1)
GLib.timeout_add(1000, title_poll)
GLib.timeout_add(1000, heartbeat)
loop.run()
pipe.set_state(Gst.State.NULL)
sys.exit(1)
