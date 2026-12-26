//! One stream of pictures: decoded on its own thread, each held until its sound is heard, then handed to whoever draws it.
use std::collections::VecDeque;
use std::sync::{Arc, Mutex, atomic::{AtomicBool, AtomicU64, Ordering::Relaxed}, mpsc};
use std::time::{Duration, Instant};
use gpui::RenderImage;
use super::{Picture, Unit, audio::Source, decode::Decoder, rtp::Codec};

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
            loop {
                if held.is_empty() { match prx.recv() { Ok(p) => held.push_back((p, Instant::now())), Err(_) => return } }
                while held.len() < 30 { match prx.try_recv() { Ok(p) => held.push_back((p, Instant::now())), Err(mpsc::TryRecvError::Empty) => break, Err(_) => return } }
                let now = if syn.load(Relaxed) { snd.lock().unwrap().as_ref().and_then(|s| s.heard()) } else { None };
                let due = |p: &(Picture, Instant)| match now { Some(n) => p.0.at <= n + 8_000 || p.1.elapsed() > PATIENCE, None => true };
                // The newest one that is due; older ones are already the past.
                let mut show_it = None; while held.front().is_some_and(due) { show_it = held.pop_front() }
                match show_it {
                    Some((p, _)) => { let p = if square { p.square() } else { p }; c.shown.fetch_add(1, Relaxed); let size = (p.w, p.h);
                        if let Some(img) = image::RgbaImage::from_raw(p.w, p.h, p.bgra) { show(Arc::new(RenderImage::new(smallvec::smallvec![image::Frame::new(img)])), size) } }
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
