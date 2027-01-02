//! One stream of pictures: decoded on its own thread, each held until its sound is heard, then handed to whoever draws it.
use std::collections::VecDeque;
use std::sync::{Arc, Mutex, atomic::{AtomicBool, AtomicU64, Ordering::Relaxed}, mpsc};
use std::time::{Duration, Instant};
use gpui::RenderImage;
use super::{Picture, Unit, smooth, audio::Source, decode::Decoder, rtp::Codec};

/// Never held back longer than this, whatever the clocks say.
const PATIENCE: Duration = Duration::from_millis(400);

pub enum Ask { /// The decoder needs a key picture.
    Key, /// No decoder on this computer can read it.
    Useless }
#[derive(Default)]
pub struct Count { pub shown: AtomicU64, pub decoded: AtomicU64, pub hardware: AtomicBool }

#[derive(Clone)]
pub struct Video { units: mpsc::SyncSender<Unit>, pub count: Arc<Count>, sound: Arc<Mutex<Option<Arc<Source>>>>, synced: Arc<AtomicBool> }
impl Video {
    /// `square`: only the middle is wanted, as wide as high (a face in a circle).
    /// `show` gets every picture at its moment, from a thread of its own.
    pub fn start(codec: Codec, size: (u32, u32), square: bool, show: impl Fn(Arc<RenderImage>, (u32, u32)) + Send + 'static, ask: impl Fn(Ask) + Send + 'static) -> Self {
        let (tx, rx) = mpsc::sync_channel::<Unit>(90); let (ptx, prx) = mpsc::sync_channel::<Picture>(6);
        let count = Arc::new(Count::default()); let sound: Arc<Mutex<Option<Arc<Source>>>> = Default::default(); let synced = Arc::new(AtomicBool::new(false));
        let c = count.clone();
        std::thread::Builder::new().name("decode".into()).spawn(move || {
            let mut dec = None; let mut fails = 0; let mut card = true;
            for u in rx {
                if dec.is_none() {
                    if !u.key { continue }
                    match Decoder::new(codec, size.0, size.1, card) { Ok(d) => { c.hardware.store(d.hardware, Relaxed); dec = Some(d) } Err(e) => { eprintln!("decoder: {e}"); if card { card = false; ask(Ask::Key); continue } ask(Ask::Useless); return } }
                }
                let r = dec.as_mut().unwrap().decode(&u, &mut |p| { c.decoded.fetch_add(1, Relaxed); let _ = ptx.send(p); });
                match r { Ok(()) => fails = 0, Err(e) => { fails += 1; eprintln!("decoder: {e}"); dec = None; if fails > 1 { card = false } if fails > 6 { ask(Ask::Useless); return } ask(Ask::Key); } }
            }
        }).expect("decoder thread");
        let (c, snd, syn) = (count.clone(), sound.clone(), synced.clone());
        std::thread::Builder::new().name("pictures".into()).spawn(move || {
            let mut held: VecDeque<(Picture, Instant)> = VecDeque::new();
            // Each picture is drawn at its moment by another thread: this one may be busy with the next one between two (smooth motion).
            let (dtx, drx) = mpsc::channel::<(Arc<RenderImage>, (u32, u32), Instant)>();
            std::thread::Builder::new().name("drawn".into()).spawn(move || for (i, size, at) in drx { std::thread::sleep(at.saturating_duration_since(Instant::now())); show(i, size) }).expect("drawing thread");
            let image = |w, h, bgra| image::RgbaImage::from_raw(w, h, bgra).map(|i| Arc::new(RenderImage::new(smallvec::smallvec![image::Frame::new(i)])));
            // The picture before, how long making one takes here, and how often that was too long.
            let mut before: Option<(Arc<RenderImage>, (u32, u32), i64, Vec<smooth::Grey>)> = None; let mut needs = Duration::ZERO; let mut slow = 0u32;
            loop {
                if held.is_empty() { match prx.recv() { Ok(p) => held.push_back((p, Instant::now())), Err(_) => return } }
                while held.len() < 30 { match prx.try_recv() { Ok(p) => held.push_back((p, Instant::now())), Err(mpsc::TryRecvError::Empty) => break, Err(_) => return } }
                let now = if syn.load(Relaxed) { snd.lock().unwrap().as_ref().and_then(|s| s.heard()) } else { None };
                let due = |p: &(Picture, Instant)| match now { Some(n) => p.0.at <= n + 8_000 || p.1.elapsed() > PATIENCE, None => true };
                // The newest one that is due; older ones are already the past.
                let mut show_it = None; while held.front().is_some_and(due) { show_it = held.pop_front() }
                match show_it {
                    Some((p, _)) => { let p = if square { p.square() } else { p }; c.shown.fetch_add(1, Relaxed); let (size, at, began) = ((p.w, p.h), p.at, Instant::now());
                        // A computer that can't make one before the next arrives would only fall behind: then it stops trying.
                        let want = !square && smooth::active() && slow < 60 && smooth::resting(); if !smooth::on() { slow = 0 }
                        let grey = if want { smooth::Grey::of(&p.bgra, p.w, p.h) } else { vec![] }; let Some(img) = image(p.w, p.h, p.bgra) else { continue };
                        if !want { before = None; let _ = dtx.send((img, size, began)); continue }
                        // 24 or 30 a second: halfway there comes first, the picture itself half a step later.
                        let gap = before.as_ref().map_or(0, |b| at - b.2); let fits = (20_000..75_000).contains(&gap) && held.len() < 3;
                        let made = before.as_ref().filter(|b| fits && b.1 == size).and_then(|b| smooth::between(b.0.as_bytes(0)?, img.as_bytes(0)?, size, &b.3, &grey)).and_then(|m| image(size.0, size.1, m));
                        let (took, gap) = (began.elapsed(), Duration::from_micros(gap.max(0) as u64));
                        if fits { needs = needs.mul_f32(0.98).max(took).min(gap); slow = if took > gap.mul_f32(0.8) { slow + 1 } else { slow.saturating_sub(1) } }
                        let due = if fits { began + needs } else { began }; if let Some(m) = made { let _ = dtx.send((m, size, due)); } let _ = dtx.send((img.clone(), size, if fits { due + gap / 2 } else { due })); before = Some((img, size, at, grey)); }
                    None => { let wait = now.zip(held.front()).map(|(n, (p, _))| (p.at - n - 6_000).clamp(1_000, 12_000)).unwrap_or(4_000); std::thread::sleep(Duration::from_micros(wait as u64)) }
                }
            }
        }).expect("picture thread");
        Self { units: tx, count, sound, synced }
    }
    /// The sound its pictures follow; `synced` once both are on the same clock.
    pub fn follow(&self, s: Option<Arc<Source>>) { *self.sound.lock().unwrap() = s }
    pub fn synced(&self, yes: bool) { self.synced.store(yes, Relaxed) }
    /// False when the decoder is far behind: the caller should skip to the next key picture.
    pub fn push(&self, u: Unit) -> bool { self.units.try_send(u).is_ok() }
}
