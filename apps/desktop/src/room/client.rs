//! The connection to one room: its messages over a WebSocket that comes back by itself, picture and sound over WebRTC, and
//! the same two over the WebSocket when WebRTC does not get through. The web app's counterpart is room/client.ts.
use std::sync::{Arc, Mutex, atomic::{AtomicU64, Ordering::Relaxed}};
use std::time::{Duration, Instant};
use anyhow::Result;
use futures_util::{SinkExt, StreamExt};
use gpui::RenderImage;
use serde_json::{Value, json};
use rtc::rtcp::{payload_feedbacks::picture_loss_indication::PictureLossIndication, sender_report::SenderReport};
use tokio::{sync::mpsc::{UnboundedReceiver, UnboundedSender, unbounded_channel}, time::{interval, sleep, timeout}};
use tokio_tungstenite::tungstenite::{self, Message, client::IntoClientRequest, http};
use webrtc::{media_stream::track_remote::{TrackRemote, TrackRemoteEvent}, peer_connection::{StatsSelector}};
use crate::{media::{Unit, audio::{Source, Speakers}, opus, rtp::{Base, Clock, Codec, Frames, Order}, video::{Ask, Video}, rtp::now_us}, rtc::{self as peer, Ev, PeerConnection, RTCIceCandidateInit, RTCSessionDescription}};

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Mode { Rtc, Ws }
impl Mode { pub fn name(self) -> &'static str { if self == Mode::Rtc { "webrtc" } else { "ws" } } }
#[derive(Clone, Debug, PartialEq)]
pub struct Stats { pub rtt: u32, pub fps: f32, pub kbps: u32, pub loss: f32, pub mode: Mode, pub state: String, pub hardware: bool,
    /// The line to the server stands. The state alone can't tell: "ended" is also said of the browser, with the room still open.
    pub up: bool }

pub enum Out {
    Msg(Value),
    Stats(Stats),
    Frame(Arc<RenderImage>, (u32, u32)),
    /// The picture now comes the other way; the key says why.
    Fallback(&'static str),
    /// This computer cannot decode the picture.
    NoDecoder,
}
enum In { Send(Value), Mode(Mode), Again, Close }

#[derive(Clone)]
pub struct RoomClient { tx: UnboundedSender<In>, pub sound: Arc<Source> }
impl RoomClient {
    pub fn send(&self, m: Value) { let _ = self.tx.send(In::Send(m)); }
    pub fn mode(&self, m: Mode) { let _ = self.tx.send(In::Mode(m)); }
    pub fn again(&self) { let _ = self.tx.send(In::Again); }
    pub fn close(&self) { let _ = self.tx.send(In::Close); }
    /// Runs until `close`, or until the server ends it for good (kicked, ended).
    pub fn open(base: String, cookie: String, room: String, review: bool, mode: Mode, speakers: &Speakers) -> (Self, UnboundedReceiver<Out>) {
        let ((tx, rx), (out, events)) = (unbounded_channel(), unbounded_channel()); let sound = speakers.source(70);
        let url = format!("{}/api/rooms/{room}/ws?{}", base.replacen("http", "ws", 1),
            // The shared browser runs on the clock of whoever starts it.
            if review { "review=1".into() } else { format!("tz={}", iana_time_zone::get_timezone().unwrap_or_default().replace('+', "%2B")) });
        tokio::spawn(Run { url, cookie, review, out, sound: sound.clone(), mode, state: "connecting".into(), up: false, ice: Value::Null, codec: Codec::H264, size: (1280, 720), video: None, peer: None, rtt: 0, learned: None, relearned: 0 }.go(rx));
        (Self { tx, sound }, events)
    }
}

struct Peer { id: u64, nid: String, pc: Arc<dyn PeerConnection>, told: bool, mine: Vec<Value>, deadline: Option<(Instant, &'static str)>, tasks: Vec<tokio::task::AbortHandle>, count: Arc<Count>, last: (u64, u64, u64), nameless: Option<u8> }
#[derive(Default)]
pub struct Count { bytes: AtomicU64, lost: AtomicU64, got: AtomicU64 }
impl Drop for Peer { fn drop(&mut self) { for t in &self.tasks { t.abort() } let pc = self.pc.clone(); tokio::spawn(async move { let _ = pc.close().await; }); } }

/// Where the sound's own time stands, for the picture to follow.
pub type Shared = Arc<Mutex<Base>>;

struct Run { url: String, cookie: String, review: bool, out: UnboundedSender<Out>, sound: Arc<Source>, mode: Mode, state: String, up: bool, ice: Value, codec: Codec, size: (u32, u32), video: Option<Video>, peer: Option<Peer>, rtt: u32,
    /// The picture's stream number, for offers that leave it out, and how often it had to be found anew.
    learned: Option<u32>, relearned: u8 }
enum End { Closed, Over, Again, Dropped }

impl Run {
    fn set(&mut self, s: &str) { if self.state != s { self.state = s.into(); self.tell(0., 0, 0.); } }
    fn tell(&self, fps: f32, kbps: u32, loss: f32) { let hardware = self.video.as_ref().is_some_and(|v| v.count.hardware.load(Relaxed)); let _ = self.out.send(Out::Stats(Stats { rtt: self.rtt, fps, kbps, loss, mode: self.mode, state: self.state.clone(), hardware, up: self.up })); }

    async fn go(mut self, mut rx: UnboundedReceiver<In>) {
        let mut tries = 0u32;
        loop {
            self.set(if tries == 0 { "connecting" } else { "reconnecting" });
            let end = self.session(&mut rx, &mut tries).await; self.peer = None; self.up = false;
            match end { End::Closed | End::Over => return self.tell(0., 0, 0.), End::Again => { tries = 0; continue } End::Dropped => {} }
            self.set("reconnecting");
            let wait = Duration::from_millis((500u64 << tries.min(5)).min(15_000)); tries += 1;
            let nap = sleep(wait); tokio::pin!(nap);
            loop { tokio::select! { _ = &mut nap => break, c = rx.recv() => match c { None | Some(In::Close) => return, Some(In::Again) => { tries = 0; break } Some(In::Mode(m)) => self.mode = m, Some(In::Send(_)) => {} } } }
        }
    }
    async fn session(&mut self, rx: &mut UnboundedReceiver<In>, tries: &mut u32) -> End {
        let Ok(mut req) = self.url.as_str().into_client_request() else { return End::Over };
        // No Origin: the server lets only its own site send one here.
        if let Ok(c) = http::HeaderValue::from_str(&self.cookie) { req.headers_mut().insert(http::header::COOKIE, c); }
        let dial = timeout(Duration::from_secs(15), tokio_tungstenite::connect_async(req)); tokio::pin!(dial);
        let ws = loop { tokio::select! { r = &mut dial => break r, c = rx.recv() => match c { None | Some(In::Close) => return End::Closed, Some(In::Mode(m)) => self.mode = m, _ => {} } } };
        let ws = match ws {
            Ok(Ok((ws, _))) => ws,
            Ok(Err(tungstenite::Error::Http(r))) => {
                let why = r.body().as_deref().map(|b| String::from_utf8_lossy(b).into_owned()).unwrap_or_default(); let code = r.status().as_u16();
                if matches!(code, 401 | 403 | 404) { let _ = self.out.send(Out::Msg(json!({ "t": "_refused", "code": code, "why": why }))); return End::Over }
                return End::Dropped;
            }
            _ => return End::Dropped,
        };
        *tries = 0; self.up = true;
        let (mut sink, mut source) = ws.split(); let (wtx, mut wrx) = unbounded_channel::<Message>();
        let writer = tokio::spawn(async move { while let Some(m) = wrx.recv().await { let last = matches!(m, Message::Close(_)); if sink.send(m).await.is_err() || last { break } } }).abort_handle();
        let say = |m: Value| { let _ = wtx.send(Message::Text(m.to_string().into())); };
        let (ptx, mut prx) = unbounded_channel::<(u64, Ev)>(); let (atx, mut arx) = unbounded_channel::<Ask>();
        let began = Instant::now(); let mut heard = Instant::now(); let mut ids = 0u64;
        let (mut ping, mut stats, mut tick) = (interval(Duration::from_secs(5)), interval(Duration::from_secs(2)), interval(Duration::from_millis(500)));
        let mut wsv = WsMedia::default(); let mut early: Vec<RTCIceCandidateInit> = vec![]; let mut shown = 0u64;
        let end = loop {
            tokio::select! {
                m = source.next() => { heard = Instant::now(); match m {
                    Some(Ok(Message::Text(t))) => {
                        let Ok(m) = serde_json::from_str::<Value>(&t) else { continue };
                        match m["t"].as_str().unwrap_or("") {
                            "welcome" => self.ice = m["ice"].clone(),
                            "session" => { let s = m["state"].as_str().unwrap_or("").to_string(); if s == "running" { if self.mode == Mode::Ws { self.start_ws(&mut wsv, &atx, &say); } say(json!({ "t": "hello", "mode": self.mode.name() })); self.set("negotiating"); } else { self.set(&s); } }
                            "offer" if self.mode == Mode::Rtc => {
                                self.peer = None; self.video = None; early.clear(); ids += 1; let nid = m["negotiationId"].as_str().unwrap_or("").to_string();
                                match self.answer(ids, nid, m["sdp"].as_str().unwrap_or("").into(), ptx.clone(), &say).await { Ok(p) => self.peer = Some(p), Err(e) => { eprintln!("webrtc: {e}"); self.fallback("room.couldnt_open_the_webrtc_connection", &mut wsv, &atx, &say); } }
                            }
                            "ice" => if let Some(p) = self.peer.as_ref().filter(|p| m["negotiationId"] == p.nid.as_str()) {
                                let c = RTCIceCandidateInit { candidate: m["candidate"].as_str().unwrap_or("").into(), sdp_mline_index: m["mline"].as_u64().map(|x| x as u16), ..Default::default() };
                                if let Err(e) = p.pc.add_ice_candidate(c).await { eprintln!("ice: {e}") }
                            },
                            "restart" => { self.peer = None; self.set("negotiating"); }
                            "stream" => {
                                self.codec = if m["codec"] == "vp8" { Codec::Vp8 } else { Codec::H264 };
                                if let (Some(w), Some(h)) = (m["width"].as_u64(), m["height"].as_u64()) && w > 0 && h > 0 { self.size = (w as u32, h as u32) }
                                if self.mode == Mode::Ws { self.start_ws(&mut wsv, &atx, &say); }
                            }
                            "pong" => { self.rtt = (began.elapsed().as_millis() as i64 - m["ts"].as_i64().unwrap_or(0)).clamp(0, 60_000) as u32; continue }
                            _ => {}
                        }
                        let _ = self.out.send(Out::Msg(m));
                    }
                    Some(Ok(Message::Binary(b))) => if self.mode == Mode::Ws && let Some(v) = &self.video { wsv.take(&b, v, &self.sound, &say); },
                    Some(Ok(Message::Close(f))) => { let code = f.map(|f| u16::from(f.code)).unwrap_or(1005);
                        break match code { 4003 => { self.set("kicked"); End::Over } 4005 => { self.set("closed"); End::Over } 4004 | 1008 => { self.set("ended"); End::Over } _ => End::Dropped } }
                    Some(Ok(_)) => {}
                    Some(Err(_)) | None => break End::Dropped,
                } }
                c = rx.recv() => match c {
                    None | Some(In::Close) => { let _ = wtx.send(Message::Close(None)); sleep(Duration::from_millis(150)).await; break End::Closed }
                    Some(In::Send(m)) => say(m),
                    Some(In::Again) => break End::Again,
                    Some(In::Mode(m)) => { self.mode = m; self.peer = None; self.video = None; if m == Mode::Ws { self.start_ws(&mut wsv, &atx, &say); } say(json!({ "t": "hello", "mode": m.name() })); self.set("negotiating"); }
                },
                Some((id, e)) = prx.recv() => {
                    let Some(p) = self.peer.as_mut().filter(|p| p.id == id) else { continue };
                    match e {
                        Ev::Ice { candidate, mline } => { let c = json!({ "t": "ice", "negotiationId": p.nid, "candidate": candidate, "mline": mline }); if p.told { say(c) } else { p.mine.push(c) } }
                        // Connected but no picture (a relay that passes checks and nothing else): the other way takes over.
                        Ev::State(peer::State::Connected) => p.deadline = Some((Instant::now() + Duration::from_secs(10), "room.no_webrtc_video_arrived")),
                        Ev::State(peer::State::Failed) => self.fallback("room.couldnt_open_the_webrtc_connection", &mut wsv, &atx, &say),
                        Ev::Track(t) => self.track(t, &atx).await,
                        // The offer did not say which stream the picture is. Its first packet does: ask for the offer again and fill it in.
                        Ev::Stream(n, pt) if p.nameless == Some(pt) && self.learned != Some(n) && self.relearned < 6 => { self.learned = Some(n); self.relearned += 1; self.peer = None; say(json!({ "t": "hello", "mode": "webrtc" })); self.set("negotiating"); }
                        _ => {}
                    }
                }
                Some(a) = arx.recv() => match a { Ask::Key => { wsv.wait_key = true; say(json!({ "t": "keyframe" })) } Ask::Useless => { let _ = self.out.send(Out::NoDecoder); self.set("failed"); } },
                _ = ping.tick() => {
                    // The server answers every ping; this long without a word means the line is dead.
                    if heard.elapsed() > Duration::from_secs(17) { break End::Dropped }
                    say(json!({ "t": "ping", "ts": began.elapsed().as_millis() as u64, "rtt": self.rtt }));
                }
                _ = tick.tick() => {
                    let now = self.video.as_ref().map(|v| v.count.shown.load(Relaxed)).unwrap_or(0);
                    if now > 0 && self.state != "live" && self.state != "failed" { self.set("live"); }
                    if let Some(p) = &mut self.peer && let Some((at, why)) = p.deadline { if self.state == "live" { p.deadline = None } else if Instant::now() > at { self.fallback(why, &mut wsv, &atx, &say) } }
                }
                _ = stats.tick() => {
                    let now = self.video.as_ref().map(|v| v.count.shown.load(Relaxed)).unwrap_or(0); let fps = now.saturating_sub(shown) as f32 / 2.; shown = now;
                    let kbps; let mut loss = 0.;
                    if self.mode == Mode::Ws { kbps = (std::mem::take(&mut wsv.bytes) * 8 / 2000) as u32; }
                    else if let Some(p) = &mut self.peer {
                        let c = (p.count.bytes.load(Relaxed), p.count.lost.load(Relaxed), p.count.got.load(Relaxed)); let (b, l, g) = (c.0 - p.last.0, c.1 - p.last.1, c.2 - p.last.2); p.last = c;
                        kbps = (b * 8 / 2000) as u32; loss = if l + g > 0 { l as f32 / (l + g) as f32 } else { 0. };
                        let pc = p.pc.clone();
                        if let Ok(r) = timeout(Duration::from_millis(200), pc.get_stats(Instant::now(), StatsSelector::None)).await && let Some(t) = r.candidate_pairs().filter(|c| c.packets_received > 0 && c.current_round_trip_time > 0.).max_by_key(|c| c.packets_received) { self.rtt = (t.current_round_trip_time * 1000.) as u32 }
                    } else { continue }
                    if !self.review { say(json!({ "t": "stats", "rtt": self.rtt, "fps": fps, "kbps": kbps, "loss": loss, "mode": self.mode.name(), "state": self.state })); }
                    self.tell(fps, kbps, loss);
                }
            }
        };
        writer.abort(); end
    }

    async fn answer(&self, id: u64, nid: String, sdp: String, tx: UnboundedSender<(u64, Ev)>, say: &impl Fn(Value)) -> Result<Peer> {
        let pc = peer::connect(id, &self.ice, true, tx, self.learned.and_then(|n| peer::resent(&sdp, n))).await?;
        let mut p = Peer { id, nid, pc: pc.clone(), told: false, mine: vec![], deadline: Some((Instant::now() + Duration::from_secs(12), "room.webrtc_timed_out")), tasks: vec![], count: Default::default(), last: (0, 0, 0), nameless: peer::nameless(&sdp) };
        let sdp = match self.learned { Some(n) if p.nameless.is_some() => peer::named(&sdp, n), _ => sdp };
        pc.set_remote_description(RTCSessionDescription::offer(peer::tidy(&sdp))?).await?;
        let a = pc.create_answer(None).await?; let sdp = a.sdp.clone(); pc.set_local_description(a).await?;
        say(json!({ "t": "answer", "negotiationId": p.nid, "sdp": sdp })); p.told = true; for c in p.mine.drain(..) { say(c) }
        Ok(p)
    }
    fn fallback(&mut self, why: &'static str, wsv: &mut WsMedia, atx: &UnboundedSender<Ask>, say: &impl Fn(Value)) {
        if self.mode == Mode::Ws { return }
        self.mode = Mode::Ws; self.peer = None; let _ = self.out.send(Out::Fallback(why)); self.start_ws(wsv, atx, say); say(json!({ "t": "hello", "mode": "ws" })); self.set("negotiating");
    }
    fn screen(&self, codec: Codec, atx: &UnboundedSender<Ask>) -> Video {
        let (out, atx) = (self.out.clone(), atx.clone());
        let v = Video::start(codec, self.size, false, move |img, size| { let _ = out.send(Out::Frame(img, size)); }, move |a| { let _ = atx.send(a); }); v.follow(Some(self.sound.clone())); v
    }
    fn start_ws(&mut self, w: &mut WsMedia, atx: &UnboundedSender<Ask>, say: &impl Fn(Value)) { let v = self.screen(self.codec, atx); v.synced(true); self.video = Some(v); *w = WsMedia { dec: opus::Decoder::new(2), wait_key: true, ..Default::default() }; say(json!({ "t": "keyframe" })); }

    async fn track(&mut self, t: Arc<dyn TrackRemote>, atx: &UnboundedSender<Ask>) {
        use rtc::rtp_transceiver::rtp_sender::RtpCodecKind;
        let ssrc = t.ssrcs().await.first().copied().unwrap_or(0); let mime = t.codec(ssrc).await.map(|c| c.mime_type.to_lowercase()).unwrap_or_default();
        let Some(count) = self.peer.as_ref().map(|p| p.count.clone()) else { return };
        let shared: Shared = SHARED.with_peer(self.peer.as_ref().map(|p| p.id).unwrap_or(0));
        let task = if t.kind().await == RtpCodecKind::Audio { tokio::spawn(listen(t, self.sound.clone(), shared)) } else {
            let codec = if mime.contains("vp8") { Codec::Vp8 } else { Codec::H264 }; let v = self.screen(codec, atx); self.video = Some(v.clone()); tokio::spawn(watch(t, ssrc, codec, v, count, shared, atx.clone()))
        };
        if let Some(p) = &mut self.peer { p.tasks.push(task.abort_handle()) }
    }
}

/// Picture and sound arrive as two tracks of one connection; this is where they find each other's clock.
struct Links(Mutex<Option<(u64, Shared)>>);
static SHARED: Links = Links(Mutex::new(None));
impl Links { fn with_peer(&self, id: u64) -> Shared { let mut l = self.0.lock().unwrap(); match &*l { Some((i, s)) if *i == id => s.clone(), _ => { let s = Shared::default(); *l = Some((id, s.clone())); s } } } }

pub async fn listen(t: Arc<dyn TrackRemote>, sound: Arc<Source>, shared: Shared) {
    let Some(mut dec) = opus::Decoder::new(2) else { return }; let (mut order, mut clock, mut pcm) = (Order::new(Duration::from_millis(40)), Clock::new(48000), vec![]); let mut last = 0i64; let mut tick = interval(Duration::from_millis(10));
    loop {
        tokio::select! {
            e = t.poll() => match e { None | Some(TrackRemoteEvent::OnEnded) => return,
                Some(TrackRemoteEvent::OnRtpPacket(p)) => order.push(p.header.sequence_number, p.header.timestamp, p.header.marker, p.payload),
                Some(TrackRemoteEvent::OnRtcpPacket(all)) => for r in all.iter().filter_map(|p| p.as_any().downcast_ref::<SenderReport>()) { clock.report(r.ntp_time, r.rtp_time, last) },
                _ => {} },
            _ = tick.tick() => {}
        }
        while let Some((gap, ts, _, body)) = order.pop() {
            if gap && ts - last == 1920 && dec.decode(&[], &mut pcm) { sound.push((last + 960) * 1_000_000 / 48_000, &pcm); }  // one packet lost: a guess instead of a hole
            clock.came(ts, now_us()); *shared.lock().unwrap() = clock.base();
            last = ts; if !body.is_empty() && dec.decode(&body, &mut pcm) { sound.push(ts * 1_000_000 / 48_000, &pcm); }
        }
    }
}
pub async fn watch(t: Arc<dyn TrackRemote>, ssrc: u32, codec: Codec, v: Video, count: Arc<Count>, shared: Shared, atx: UnboundedSender<Ask>) {
    let (mut order, mut frames, mut clock) = (Order::new(Duration::from_millis(180)), Frames::new(codec), Clock::new(90000)); let mut last = 0i64; let mut asked = Instant::now(); let (mut skip, mut holed) = (false, false); let mut tick = interval(Duration::from_millis(10));
    loop {
        tokio::select! {
            e = t.poll() => match e { None | Some(TrackRemoteEvent::OnEnded) => return,
                Some(TrackRemoteEvent::OnRtpPacket(p)) => { count.bytes.fetch_add(p.payload.len() as u64 + 12, Relaxed); order.push(p.header.sequence_number, p.header.timestamp, p.header.marker, p.payload) }
                Some(TrackRemoteEvent::OnRtcpPacket(all)) => for r in all.iter().filter_map(|p| p.as_any().downcast_ref::<SenderReport>()) { clock.report(r.ntp_time, r.rtp_time, last) },
                _ => {} },
            _ = tick.tick() => {}
        }
        while let Some((gap, ts, marker, body)) = order.pop() {
            holed |= gap; if body.is_empty() { continue }  // padding the sender fills its bandwidth probes with
            let gap = std::mem::take(&mut holed); last = ts; let Some(mut u) = frames.push(gap, ts, marker, &body) else { continue };
            if skip && !u.key { continue } skip = false;
            clock.came(ts, now_us()); let sound = *shared.lock().unwrap();
            u.at = match clock.base().onto(sound, clock.own(ts)) { Some(at) => { v.synced(true); at } None => clock.own(ts) };
            if !v.push(u) { skip = true }
        }
        count.lost.store(order.lost, Relaxed); count.got.store(order.got, Relaxed);
        if (frames.waiting() || skip) && order.got > 0 && asked.elapsed() > Duration::from_millis(700) { asked = Instant::now(); let _ = t.write_rtcp(vec![Box::new(PictureLossIndication { sender_ssrc: 0, media_ssrc: ssrc })]).await; let _ = atx.send(Ask::Key); }
    }
}

const HOUR: i64 = 3_600_000_000;
/// The other way in: `[type u8][µs u64][data]`, 1 key picture, 2 picture, 3 sound.
#[derive(Default)]
struct WsMedia { dec: Option<opus::Decoder>, pcm: Vec<f32>, bytes: u64, wait_key: bool, sound_at: i64 }
impl WsMedia {
    fn take(&mut self, b: &[u8], v: &Video, sound: &Source, say: &impl Fn(Value)) {
        if b.len() < 10 { return } self.bytes += b.len() as u64; let at = u64::from_be_bytes(b[1..9].try_into().unwrap()) as i64; let data = &b[9..];
        if b[0] == 3 { self.sound_at = at; if let Some(d) = &mut self.dec && d.decode(data, &mut self.pcm) { sound.push(at, &self.pcm) } return }
        if self.wait_key && b[0] != 1 { return } self.wait_key = false;
        // Some encoders count their pictures from a thousand hours on, so whole hours between the two are not a delay.
        let at = at - (at - self.sound_at + HOUR / 2).div_euclid(HOUR) * HOUR;
        if !v.push(Unit { data: data.to_vec(), at, key: b[0] == 1 }) { self.wait_key = true; say(json!({ "t": "keyframe" })); }
    }
}
