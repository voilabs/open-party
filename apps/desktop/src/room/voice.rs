//! Voice and camera chat between the members of a room. Every pair has its own connection, relayed, so nobody learns another
//! member's address; the server only introduces them. The web app's counterpart is room/voice.ts, and the two talk to each other.
//!
//! One side of each pair (the smaller socket id) always makes the offer, with one audio and one video line. Microphone and camera
//! are then switched by sending on those lines or not: nothing is negotiated again.
use std::{collections::{HashMap, HashSet}, hash::{BuildHasher, RandomState}, sync::Arc, time::{Duration, Instant}};

use anyhow::Result;
use gpui::RenderImage;
use rtc::{media_stream::MediaStreamTrack, rtcp::payload_feedbacks::{full_intra_request::FullIntraRequest, picture_loss_indication::PictureLossIndication}, rtp, rtp_transceiver::rtp_sender::{RTCRtpCodec, RTCRtpCodingParameters, RTCRtpEncodingParameters, RtpCodecKind}};
use serde_json::{Value, json};
use tokio::{sync::mpsc::{UnboundedReceiver, UnboundedSender, unbounded_channel}, task::AbortHandle, time::interval};
use webrtc::{media_stream::track_local::{TrackLocal, TrackLocalEvent, static_rtp::TrackLocalStaticRTP}, rtp_transceiver::RtpSender};

use super::client::{Count, RoomClient, Shared, listen, watch};
use crate::{media::{audio::{Source, Speakers}, camera::{Camera, Shot, packets}, mic::Mic, rtp::{Codec, now_us}, video::Video}, net::J as _, prefs, rtc::{self as peer, Ev, PeerConnection, RTCIceCandidateInit, RTCSessionDescription, State}};

#[derive(Clone, PartialEq)]
pub struct Prefs { pub mic: String, pub cam: String, pub out: String, pub ptt: bool, pub duck: bool, pub clean: bool, pub vol: HashMap<String, f32> }
const KEY: &str = "ow:voice";
impl Prefs {
    fn load() -> Self { let v = prefs::get(KEY); let s = |k| v[k].as_str().unwrap_or("").to_string(); let b = |k, or| v[k].as_bool().unwrap_or(or);
        Self { mic: s("micId"), cam: s("camId"), out: s("outId"), ptt: b("ptt", false), duck: b("duck", true), clean: b("clean", true), vol: v["vol"].as_object().into_iter().flatten().filter_map(|(k, v)| Some((k.clone(), v.as_f64()? as f32))).collect() } }
    fn save(&self) { prefs::set(KEY, json!({ "micId": self.mic, "camId": self.cam, "outId": self.out, "ptt": self.ptt, "duck": self.duck, "clean": self.clean, "vol": self.vol })) }
    pub fn volume(&self, id: &str) -> f32 { self.vol.get(id).copied().unwrap_or(1.).clamp(0., 1.) }
}
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Phase { Off, Joining, On }
/// The call as it stands, for whoever draws it.
#[derive(Clone, PartialEq)]
pub struct Now { pub phase: Phase, pub sid: String, pub peers: Vec<Value>, pub mic: bool, pub cam: bool, pub has_mic: bool, pub talking: bool, pub speaking: HashSet<String>, pub linked: HashSet<String>, pub prefs: Prefs }
impl Now {
    pub fn new() -> Self { Self { phase: Phase::Off, sid: String::new(), peers: vec![], mic: false, cam: false, has_mic: false, talking: false, speaking: HashSet::new(), linked: HashSet::new(), prefs: Prefs::load() } }
    pub fn on(&self) -> bool { self.phase == Phase::On }
    pub fn of(&self, id: &str) -> Option<&Value> { self.peers.iter().find(|p| p.s("id") == id) }
    /// Someone else is speaking: the film steps back.
    pub fn ducked(&self) -> bool { self.on() && self.prefs.duck && self.speaking.iter().any(|s| *s != self.sid) }
}
pub enum Note { NoMic, NoCam, Muted(String), Error(Option<String>) }
pub enum Out { Now(Box<Now>), Note(Note), Face(String, Arc<RenderImage>, (u32, u32)), /// That camera went off.
    Dark(String) }
pub enum Do { Msg(Value), Join, Leave, Mic, Talk(bool), Cam(bool), Prefs(Prefs), Close }
enum In { Do(Do), Mic(u64, Option<Mic>), Cam(u64, Option<Camera>), Sound(u64, Option<(u32, Vec<u8>)>), Shot(u64, Shot), Key }

/// What each connection may send. Everyone sends to everyone, so the more people there are, the less each one gets: the whole
/// call stays near 1.5 Mbit/s of upload and leaves room for the film. (sound, picture, how much smaller)
pub fn share(others: usize) -> (i32, u32, u32) { let v = (1_500_000 / others.max(1) as u32).clamp(50_000, 220_000); (if others > 7 { 24_000 } else { 40_000 }, v, if v < 110_000 { 2 } else { 1 }) }

#[derive(Clone)]
pub struct Voice { tx: UnboundedSender<In> }
impl Voice {
    pub fn start(client: RoomClient, speakers: Speakers) -> (Self, UnboundedReceiver<Out>) {
        let ((tx, rx), (out, events)) = (unbounded_channel(), unbounded_channel()); let (etx, erx) = unbounded_channel();
        tokio::spawn(Call { now: Now::new(), told: None, client, room: speakers, own: None, out, tx: tx.clone(), etx, conns: HashMap::new(), ice: Value::Null, mic: None, cam: None, want: false, gen_: (0, 0), held: vec![], ids: 0, last: HashMap::new(), base: None, keyed: None }.go(rx, erx)); (Self { tx }, events)
    }
    pub fn tell(&self, d: Do) { let _ = self.tx.send(In::Do(d)); }
}

struct Line { track: Arc<TrackLocalStaticRTP>, sender: Arc<dyn RtpSender>, ssrc: u32, seq: u16, pt: Option<u8>, idle: bool }
impl Line {
    async fn send(&mut self, ts: u32, last: bool, body: Vec<u8>) {
        let Some(pt) = self.pt else { return }; self.seq = self.seq.wrapping_add(1);
        let header = rtp::header::Header { version: 2, marker: last, payload_type: pt, sequence_number: self.seq, timestamp: ts, ssrc: self.ssrc, ..Default::default() }; let _ = self.track.write_rtp(rtp::Packet { header, payload: body.into(), ..Default::default() }).await;
    }
    /// Which number the two sides agreed on for what is sent here.
    async fn agree(&mut self, mime: &str) { if let Ok(p) = self.sender.get_parameters().await { self.pt = p.rtp_parameters.codecs.iter().find(|c| c.rtp_codec.mime_type.eq_ignore_ascii_case(mime) && !c.rtp_codec.sdp_fmtp_line.contains("packetization-mode=0")).map(|c| c.payload_type) } }
}
struct Conn { id: u64, n: String, pc: Arc<dyn PeerConnection>, lines: Option<(Line, Line)>, early: Vec<RTCIceCandidateInit>, ready: bool, told: bool, mine: Vec<Value>, linked: bool, offered: bool, retry: Option<Instant>, watch: Option<Instant>, sound: Arc<Source>, shared: Shared, tasks: Vec<AbortHandle> }
impl Drop for Conn { fn drop(&mut self) { for t in &self.tasks { t.abort() } let pc = self.pc.clone(); tokio::spawn(async move { let _ = pc.close().await; }); } }

fn chance() -> u64 { RandomState::new().hash_one(now_us()) }
fn local(kind: RtpCodecKind, codec: RTCRtpCodec) -> (Arc<TrackLocalStaticRTP>, u32) {
    let ssrc = (chance() as u32).max(1); let k = if kind == RtpCodecKind::Audio { "audio" } else { "video" };
    (Arc::new(TrackLocalStaticRTP::new(MediaStreamTrack::new("call".into(), k.into(), k.into(), kind, vec![RTCRtpEncodingParameters { rtp_coding_parameters: RTCRtpCodingParameters { ssrc: Some(ssrc), ..Default::default() }, codec, ..Default::default() }]))), ssrc)
}

struct Call { now: Now, told: Option<Now>, client: RoomClient, room: Speakers, /* chosen for voices alone */ own: Option<Speakers>, out: UnboundedSender<Out>, tx: UnboundedSender<In>, etx: UnboundedSender<(u64, Ev)>, conns: HashMap<String, Conn>, ice: Value,
    mic: Option<Mic>, cam: Option<Camera>, want: bool, gen_: (u64, u64), held: Vec<Value>, ids: u64, last: HashMap<String, Instant>, base: Option<u32>, keyed: Option<Instant> }
impl Call {
    async fn go(mut self, mut rx: UnboundedReceiver<In>, mut erx: UnboundedReceiver<(u64, Ev)>) {
        let mut tick = interval(Duration::from_millis(100));
        loop {
            tokio::select! {
                i = rx.recv() => match i { None => break, Some(In::Do(Do::Close)) => { self.leave(); break } Some(i) => self.take(i).await },
                Some((id, e)) = erx.recv() => self.event(id, e).await,
                _ = tick.tick() => self.tick().await,
            }
            if self.told.as_ref() != Some(&self.now) { self.told = Some(self.now.clone()); if self.out.send(Out::Now(Box::new(self.now.clone()))).is_err() { break } }
        }
        self.drop_all();
    }
    fn note(&self, n: Note) { let _ = self.out.send(Out::Note(n)); }
    async fn take(&mut self, i: In) {
        let on = self.now.on();
        match i {
            In::Do(d) => match d {
                Do::Msg(m) => self.hear(m).await,
                Do::Join => if self.now.phase == Phase::Off { self.now.phase = Phase::Joining; self.open_out(); self.open_mic() }
                Do::Leave | Do::Close => self.leave(),
                Do::Mic => if on { if self.mic.is_none() { self.open_mic() } else { self.want = !self.want; self.apply(true) } }
                Do::Talk(down) => if on && self.now.prefs.ptt && self.now.talking != down { self.now.talking = down; self.apply(false) }
                Do::Cam(true) => if on { self.open_cam() } Do::Cam(false) => self.dark(),
                Do::Prefs(p) => self.prefer(p),
            },
            In::Mic(g, m) => { if g != self.gen_.0 || self.now.phase == Phase::Off { return } let had = self.mic.is_some(); let ok = m.is_some(); self.mic = m; self.base = None; self.now.has_mic = ok; if !ok { self.note(Note::NoMic) }
                if self.now.phase == Phase::Joining { self.want = ok; self.apply(false); self.enter() } else { self.want = ok && (self.want || !had); self.apply(true) } self.limit() }
            In::Cam(g, c) => { if g != self.gen_.1 { return } if !self.now.on() { return self.dark() } match c { Some(c) => { self.cam = Some(c); self.now.cam = true; self.limit(); self.tell() } None => { self.note(Note::NoCam); if self.now.cam && self.cam.is_none() { self.dark() } } } }
            In::Sound(g, None) => if g == self.gen_.0 { self.mic = None; self.want = false; self.now.has_mic = false; self.apply(true) },
            In::Sound(g, Some((at, p))) => if g == self.gen_.0 && self.now.on() { let base = *self.base.get_or_insert_with(|| ((now_us() * 48 / 1000) as u32).wrapping_sub(at)); for c in self.conns.values_mut().filter(|c| c.linked) { if let Some((a, _)) = &mut c.lines { let first = std::mem::take(&mut a.idle); a.send(base.wrapping_add(at), first, p.clone()).await } } },
            In::Shot(g, s) => { if g != self.gen_.1 || self.cam.is_none() { return } match s {
                Shot::Mine(p) => if let Some(i) = image::RgbaImage::from_raw(p.w, p.h, p.bgra) { let _ = self.out.send(Out::Face(self.now.sid.clone(), Arc::new(RenderImage::new(smallvec::smallvec![image::Frame::new(i)])), (p.w, p.h))); },
                Shot::Sent(u) => { let ts = (now_us() * 9 / 100) as u32; let all = packets(&u.data); for c in self.conns.values_mut().filter(|c| c.linked) { if let Some((_, v)) = &mut c.lines { let n = all.len(); for (i, b) in all.iter().enumerate() { v.send(ts, i + 1 == n, b.clone()).await } } } }
                Shot::Gone => self.dark() } }
            In::Key => if self.keyed.is_none_or(|t| t.elapsed().as_millis() > 400) { self.keyed = Some(Instant::now()); if let Some(c) = &self.cam { c.key() } },
        }
    }

    // ---- joining and leaving ----
    fn enter(&self) { self.client.send(json!({ "t": "vc-join", "mic": self.live(), "cam": self.cam.is_some() })) }
    fn leave(&mut self) { if self.now.phase == Phase::Off { return } self.client.send(json!({ "t": "vc-leave" })); self.drop_all() }
    fn drop_all(&mut self) {
        self.held.clear(); for sid in self.conns.keys().cloned().collect::<Vec<_>>() { self.hang(&sid) } self.gen_.0 += 1; self.gen_.1 += 1; self.mic = None; self.cam = None; self.own = None; self.want = false; self.last.clear();
        let _ = self.out.send(Out::Dark(self.now.sid.clone())); let n = &mut self.now; (n.phase, n.mic, n.cam, n.has_mic, n.talking) = (Phase::Off, false, false, false, false); n.speaking.clear(); n.linked.clear();
    }
    fn speakers(&self) -> &Speakers { self.own.as_ref().unwrap_or(&self.room) }
    fn open_out(&mut self) { let old = self.speakers().clone(); self.own = (!self.now.prefs.out.is_empty()).then(|| Speakers::on(self.now.prefs.out.clone())); for c in self.conns.values() { old.forget(&c.sound); self.speakers().adopt(&c.sound) } }

    // ---- your own microphone and camera ----
    fn open_mic(&mut self) {
        self.mic = None; self.gen_.0 += 1; let g = self.gen_.0; let (tx, t2) = (self.tx.clone(), self.tx.clone()); let p = &self.now.prefs; let (id, clean) = (p.mic.clone(), p.clean); let heard = [Some(self.room.clone()), self.own.clone()].into_iter().flatten().collect();
        tokio::task::spawn_blocking(move || { let m = Mic::open(id, clean, heard, move |p| { let _ = t2.send(In::Sound(g, p)); }); if let Err(e) = &m { eprintln!("microphone: {e}") } let _ = tx.send(In::Mic(g, m.ok())); });
    }
    fn open_cam(&mut self) {
        self.cam = None; self.gen_.1 += 1; let g = self.gen_.1; let (tx, t2) = (self.tx.clone(), self.tx.clone()); let id = self.now.prefs.cam.clone();
        tokio::task::spawn_blocking(move || { let c = Camera::open(id, move |s| { let _ = t2.send(In::Shot(g, s)); }); if let Err(e) = &c { eprintln!("camera: {e}") } let _ = tx.send(In::Cam(g, c.ok())); });
    }
    fn dark(&mut self) { self.gen_.1 += 1; self.cam = None; if std::mem::take(&mut self.now.cam) { let _ = self.out.send(Out::Dark(self.now.sid.clone())); self.tell() } }
    /// What others hear right now: with push to talk only while the key is held.
    fn live(&self) -> bool { self.mic.is_some() && self.want && (!self.now.prefs.ptt || self.now.talking) }
    fn apply(&mut self, tell: bool) { let live = self.live(); if let Some(m) = &self.mic { m.live(live) } if !live { for c in self.conns.values_mut() { if let Some((a, _)) = &mut c.lines { a.idle = true } } } self.now.mic = self.want && self.mic.is_some(); if tell { self.tell() } }
    fn tell(&self) { if self.now.on() { self.client.send(json!({ "t": "vc-state", "mic": self.want && self.mic.is_some(), "cam": self.cam.is_some() })) } }
    fn prefer(&mut self, p: Prefs) {
        let old = std::mem::replace(&mut self.now.prefs, p); let p = self.now.prefs.clone(); p.save(); for (sid, c) in &self.conns { self.volume(sid, c) } let out = old.out != p.out;
        if self.now.phase == Phase::Off { return } if out { self.open_out() } if !self.now.on() { return }
        if (old.mic != p.mic || old.clean != p.clean || out) && self.mic.is_some() { self.open_mic() } if old.cam != p.cam && self.cam.is_some() { self.open_cam() } if old.ptt != p.ptt { self.now.talking = false; self.apply(false) }
    }

    // ---- the other members ----
    async fn hear(&mut self, m: Value) {
        match m.s("t") {
            "welcome" => { self.now.sid = m.s("sid").into(); self.now.peers = m.a("vc").to_vec();
                // The room connection came back under a new id: everyone else dropped us, so join again with what was on.
                if self.now.on() { for sid in self.conns.keys().cloned().collect::<Vec<_>>() { self.hang(&sid) } self.now.phase = Phase::Joining; self.enter() } else if self.now.phase == Phase::Joining && self.mic.is_some() { self.enter() } }
            "vc-in" => { if self.now.phase != Phase::Joining { if self.now.phase == Phase::Off { self.client.send(json!({ "t": "vc-leave" })) } return }
                self.ice = m["ice"].clone(); self.now.phase = Phase::On; self.now.sid = m.s("sid").into(); self.now.peers = m.a("peers").to_vec(); self.sync().await; self.tell(); for x in std::mem::take(&mut self.held) { self.signal(x).await } }
            "vc-no" => if self.now.phase == Phase::Joining { self.drop_all(); self.note(Note::Error(m.opt("error").map(Into::into))) },
            "vc" => { self.now.peers = m.a("peers").to_vec();
                // Joined from another window: this one hangs up.
                if self.now.on() && !self.now.peers.iter().any(|p| p.s("sid") == self.now.sid) { return self.drop_all() } self.sync().await }
            "vc-muted" => if self.now.on() { self.want = false; self.apply(true); self.note(Note::Muted(m.s("by").into())) },
            // Someone called before our own answer came.
            "vc-signal" => if self.now.phase == Phase::Joining { if self.held.len() < 5000 { self.held.push(m) } } else { self.signal(m).await },
            _ => {}
        }
    }
    async fn sync(&mut self) {
        if !self.now.on() { return } let here: Vec<String> = self.now.peers.iter().map(|p| p.s("sid").to_string()).collect();
        for sid in self.conns.keys().filter(|s| !here.contains(s)).cloned().collect::<Vec<_>>() { self.hang(&sid) } self.limit();
        for p in &self.now.peers { if !p.on("cam") { let _ = self.out.send(Out::Dark(p.s("sid").into())); } }
        for sid in here { if self.now.sid < sid && !self.conns.contains_key(&sid) { self.call(&sid).await } }
    }
    fn limit(&self) { let (a, v, s) = share(self.now.peers.len().saturating_sub(1)); if let Some(m) = &self.mic { m.rate(a) } if let Some(c) = &self.cam { c.limit(v, s) } }
    async fn open(&mut self, sid: &str, n: String) -> Result<u64> {
        self.hang(sid); self.ids += 1; let id = self.ids; let pc = peer::connect(id, &self.ice, false, self.etx.clone(), None).await?; let sound = self.speakers().source(60);
        let c = Conn { id, n, pc, lines: None, early: vec![], ready: false, told: false, mine: vec![], linked: false, offered: false, retry: None, watch: Some(Instant::now() + Duration::from_secs(15)), sound, shared: Default::default(), tasks: vec![] }; self.volume(sid, &c); self.conns.insert(sid.into(), c); Ok(id)
    }
    /// One line for sound and one for pictures; whoever watches ours says through them when a fresh picture is needed.
    async fn lines(&mut self, sid: &str) -> Result<()> {
        let tx = self.tx.clone(); let Some(c) = self.conns.get_mut(sid) else { return Ok(()) }; let ((a, an), (v, vn)) = (local(RtpCodecKind::Audio, peer::opus()), local(RtpCodecKind::Video, peer::h264()));
        let mk = |track, sender, ssrc| Line { track, sender, ssrc, seq: chance() as u16, pt: None, idle: true }; let sa = c.pc.add_track(a.clone() as _).await?; let sv = c.pc.add_track(v.clone() as _).await?; let w = v.clone(); c.lines = Some((mk(a, sa, an), mk(v, sv, vn)));
        c.tasks.push(tokio::spawn(async move { loop { match w.poll().await { Some(TrackLocalEvent::OnRtcpPacket(l)) => if l.iter().any(|p| { let p = p.as_any(); p.is::<PictureLossIndication>() || p.is::<FullIntraRequest>() }) { let _ = tx.send(In::Key); }, Some(_) => {} None => tokio::time::sleep(Duration::from_millis(200)).await } } }).abort_handle()); Ok(())
    }
    async fn call(&mut self, sid: &str) { if let Err(e) = self.offer(sid).await { eprintln!("voice: {e}") } }
    async fn offer(&mut self, sid: &str) -> Result<()> {
        self.open(sid, format!("{:016x}{:016x}", chance(), chance())).await?; self.lines(sid).await?; let Some(c) = self.conns.get_mut(sid) else { return Ok(()) };
        let o = c.pc.create_offer(None).await?; let sdp = o.sdp.clone(); c.pc.set_local_description(o).await?; c.offered = true; self.client.send(json!({ "t": "vc-signal", "to": sid, "n": c.n, "sdp": { "type": "offer", "sdp": sdp } })); c.told = true; for m in c.mine.drain(..) { self.client.send(m) } Ok(())
    }
    /// The caller starts over; the other side asks it to.
    async fn again(&mut self, sid: &str) {
        if !self.now.on() || !self.now.peers.iter().any(|p| p.s("sid") == sid) { return } if *self.now.sid < *sid { return self.call(sid).await }
        let n = self.conns.get(sid).map_or("-".into(), |c| c.n.clone()); self.client.send(json!({ "t": "vc-signal", "to": sid, "n": n, "again": true })); if let Some(c) = self.conns.get_mut(sid) { c.watch = Some(Instant::now() + Duration::from_secs(15)) }
    }
    async fn signal(&mut self, m: Value) { if let Err(e) = self.signalled(m).await { eprintln!("voice: {e}") } }
    async fn signalled(&mut self, m: Value) -> Result<()> {
        if !self.now.on() { return Ok(()) } let sid = m.s("from").to_string(); let n = m.s("n"); let caller = self.now.sid < sid; let same = self.conns.get(&sid).is_some_and(|c| c.n == n);
        if m.on("again") { if caller && (same || n == "-" || !self.conns.contains_key(&sid)) { self.call(&sid).await } return Ok(()) }
        let sdp = &m["sdp"];
        if sdp.s("type") == "offer" {
            if caller { return Ok(()) }  // only the smaller id calls
            self.open(&sid, n.into()).await?; let pc = self.conns[&sid].pc.clone(); pc.set_remote_description(RTCSessionDescription::offer(sdp.s("sdp").into())?).await?; self.lines(&sid).await?;
            let a = pc.create_answer(None).await?; let text = a.sdp.clone(); pc.set_local_description(a).await?; self.client.send(json!({ "t": "vc-signal", "to": sid, "n": n, "sdp": { "type": "answer", "sdp": text } }));
            if let Some(c) = self.conns.get_mut(&sid) { c.told = true; for m in c.mine.drain(..) { self.client.send(m) } } return self.flush(&sid).await;
        }
        if !same { return Ok(()) } let c = self.conns.get_mut(&sid).unwrap();  // anything else belongs to a connection already replaced
        if sdp.is_object() { if !std::mem::take(&mut c.offered) { return Ok(()) } c.pc.set_remote_description(RTCSessionDescription::answer(sdp.s("sdp").into())?).await?; return self.flush(&sid).await }
        if m["ice"].is_object() { let x = RTCIceCandidateInit { candidate: m["ice"].s("candidate").into(), sdp_mline_index: m["ice"]["mline"].as_u64().map(|x| x as u16), ..Default::default() }; if c.ready { let _ = c.pc.add_ice_candidate(x).await; } else if c.early.len() < 50 { c.early.push(x) } } Ok(())
    }
    async fn flush(&mut self, sid: &str) -> Result<()> { if let Some(c) = self.conns.get_mut(sid) { c.ready = true; for x in std::mem::take(&mut c.early) { let _ = c.pc.add_ice_candidate(x).await; } } self.limit(); Ok(()) }
    fn hang(&mut self, sid: &str) { if let Some(c) = self.conns.remove(sid) { self.speakers().forget(&c.sound); self.last.remove(sid); self.now.linked.remove(sid); let _ = self.out.send(Out::Dark(sid.into())); } }
    fn volume(&self, sid: &str, c: &Conn) { let id = self.now.peers.iter().find(|p| p.s("sid") == sid).map_or("", |p| p.s("id")); c.sound.set_volume(self.now.prefs.volume(id)) }
    async fn event(&mut self, id: u64, e: Ev) {
        let Some(sid) = self.conns.iter().find(|(_, c)| c.id == id).map(|(s, _)| s.clone()) else { return }; let c = self.conns.get_mut(&sid).unwrap();
        match e {
            Ev::Ice { candidate, mline } => { let m = json!({ "t": "vc-signal", "to": sid, "n": c.n, "ice": { "candidate": candidate, "mline": mline } }); if c.told { self.client.send(m) } else { c.mine.push(m) } }
            Ev::State(s) => { c.retry = None; c.linked = s == State::Connected;
                if c.linked { c.watch = None; if let Some((a, v)) = &mut c.lines { a.agree("audio/opus").await; v.agree("video/H264").await; a.idle = true; if a.pt.is_none() || v.pt.is_none() { eprintln!("voice: nothing agreed on for {:?} {:?}", a.pt, v.pt) } } self.now.linked.insert(sid.clone()); if let Some(c) = &self.cam { c.key() } self.volume(&sid, &self.conns[&sid]); } else { self.now.linked.remove(&sid); }
                match s { State::Failed => self.again(&sid).await, State::Disconnected => if let Some(c) = self.conns.get_mut(&sid) { c.retry = Some(Instant::now() + Duration::from_secs(5)) }, _ => {} } }
            Ev::Track(t) => { let (sound, shared) = (c.sound.clone(), c.shared.clone());
                let task = if t.kind().await == RtpCodecKind::Audio { tokio::spawn(listen(t, sound, shared)) } else {
                    let ssrc = t.ssrcs().await.first().copied().unwrap_or(0); let (atx, _) = unbounded_channel(); let (out, who) = (self.out.clone(), sid.clone()); let v = Video::start(Codec::H264, (320, 320), true, move |i, s| { let _ = out.send(Out::Face(who.clone(), i, s)); }, |_| {}); v.follow(Some(sound));
                    tokio::spawn(watch(t, ssrc, Codec::H264, v, Arc::new(Count::default()), shared, atx)) }; c.tasks.push(task.abort_handle()) }
            _ => {}
        }
    }
    /// Who is speaking, and which connections took too long.
    async fn tick(&mut self) {
        let now = Instant::now(); let mut on = HashSet::new();
        for p in &self.now.peers { let sid = p.s("sid"); let me = sid == self.now.sid; let (loud, open) = if me { (self.mic.as_ref().map_or(0., |m| m.loud()), self.live()) } else { (self.conns.get(sid).map_or(0., |c| c.sound.loud()), p.on("mic")) };
            if loud > 0.012 { self.last.insert(sid.into(), now); } if open && self.now.phase == Phase::On && self.last.get(sid).is_some_and(|t| t.elapsed().as_millis() < 450) { on.insert(sid.to_string()); } }  // held briefly: no flicker between words
        self.now.speaking = on;
        let late: Vec<String> = self.conns.iter_mut().filter_map(|(s, c)| { let due = |t: &mut Option<Instant>| if t.is_some_and(|t| t <= now) { *t = None; true } else { false }; (due(&mut c.watch) | due(&mut c.retry)).then(|| s.clone()) }).collect(); for s in late { self.again(&s).await }
    }
}

#[cfg(test)]
mod tests { #[test] fn the_call_shares_its_upload() { assert_eq!(super::share(1), (40_000, 220_000, 1)); assert_eq!(super::share(10), (24_000, 150_000, 1)); assert_eq!(super::share(20), (24_000, 75_000, 2)); assert_eq!(super::share(100).1, 50_000); } }
