//! What comes out of the speakers: the room and every voice in it, mixed. Each has a small buffer that rides out the
//! network's unevenness, and says which moment is being heard now, which is what the picture follows.
use std::collections::VecDeque;
use std::sync::{Arc, Mutex, Weak, atomic::{AtomicBool, Ordering::Relaxed}};
use std::time::{Duration, Instant};
use cpal::{FromSample, SampleFormat, SizedSample, traits::{DeviceTrait, HostTrait, StreamTrait}};

struct Inner {
    /// Stereo samples at 48 kHz, and the moment (µs) of the first one.
    buf: VecDeque<[f32; 2]>, head: i64, frac: f64,
    primed: bool, target: usize, calm: Instant,
    volume: f32, now: f32, level: f32, rms: f32,
    /// (moment, when it is heard)
    heard: Option<(i64, Instant)>,
}
/// One stream of sound. Silent and forgotten once dropped.
pub struct Source(Mutex<Inner>);
const RATE: f64 = 48000.;
impl Source {
    fn new(ms: usize) -> Self { Self(Mutex::new(Inner { buf: VecDeque::new(), head: 0, frac: 0., primed: false, target: ms * 48, calm: Instant::now(), volume: 1., now: 0., level: 0., rms: 0., heard: None })) }
    pub fn set_volume(&self, v: f32) { self.0.lock().unwrap().volume = v.clamp(0., 2.) }
    /// How loud it is right now, 0 to 1 (before the volume).
    pub fn level(&self) -> f32 { self.0.lock().unwrap().level }
    /// How much sound there is, evened out over one block.
    pub fn loud(&self) -> f32 { self.0.lock().unwrap().rms }
    /// `at`: the moment of the first sample. Holes are filled with silence so that time stays true.
    pub fn push(&self, at: i64, pcm: &[f32]) {
        let mut s = self.0.lock().unwrap();
        let tail = s.head + (s.buf.len() as f64 / RATE * 1e6) as i64; let gap = at - tail;
        if s.buf.is_empty() || !(-60_000..400_000).contains(&gap) { if !s.buf.is_empty() { s.buf.clear(); s.primed = false } s.head = at; s.frac = 0.; }
        else if gap > 3_000 { let n = (gap as f64 * RATE / 1e6) as usize; s.buf.extend(std::iter::repeat_n([0.; 2], n)); }
        s.buf.extend(pcm.chunks_exact(2).map(|c| [c[0], c[1]]));
        if s.buf.len() > 48_000 { let extra = s.buf.len() - s.target; s.buf.drain(..extra); s.head += (extra as f64 / RATE * 1e6) as i64; }  // a second behind: catch up at once
    }
    /// The moment being heard now, if anything is.
    pub fn heard(&self) -> Option<i64> {
        let s = self.0.lock().unwrap(); let (at, when) = s.heard?; let now = Instant::now();
        let d = if now >= when { (now - when).as_micros() as i64 } else { -((when - now).as_micros() as i64) };
        (d < 250_000).then_some(at + d)
    }
    fn mix(&self, out: &mut [[f32; 2]], rate: f64, heard_at: Instant) {
        let mut s = self.0.lock().unwrap(); let mut peak = 0f32; let mut sum = 0f32;
        if !s.primed { if s.buf.len() < s.target { s.level *= 0.8; s.rms = 0.; s.heard = None; return }
            // Whatever piled up while it was not playing yet would only be delay.
            if s.buf.len() > s.target + 1920 { let extra = s.buf.len() - s.target; s.buf.drain(..extra); s.head += (extra as f64 / RATE * 1e6) as i64; } s.primed = true; }
        // Slightly faster when too much waits, slightly slower when too little: never audible, and clocks may drift apart.
        let off = (s.buf.len() as f64 - s.target as f64 - out.len() as f64 / 2.) / s.target as f64;
        let step = RATE / rate * (1. + (off * 0.01).clamp(-0.008, 0.02));
        s.heard = Some((s.head, heard_at));
        let mut used = 0usize; let mut pos = s.frac;
        for o in out.iter_mut() {
            let i = pos as usize; if i + 2 >= s.buf.len() { s.primed = false; break }
            let k = (pos - i as f64) as f32; let (p, a, b, c) = (s.buf[i.saturating_sub(1)], s.buf[i], s.buf[i + 1], s.buf[i + 2]);
            s.now += (s.volume - s.now) * 0.002;  // no clicks when the volume moves
            for ch in 0..2 {
                let (p, a, b, c) = (p[ch], a[ch], b[ch], c[ch]);
                let v = a + 0.5 * k * (b - p + k * (2. * p - 5. * a + 4. * b - c + k * (3. * (a - b) + c - p)));
                peak = peak.max(v.abs()); sum += v * v; o[ch] += v * s.now;
            }
            pos += step; used = pos as usize;
        }
        let used = used.min(s.buf.len()); s.buf.drain(..used); s.frac = pos - used as f64; s.head += (used as f64 / RATE * 1e6) as i64;
        s.level = peak.max(s.level * 0.8); s.rms = (sum / (out.len() as f32 * 2.).max(1.)).sqrt();
        // Ran dry: hold a little more from now on; after a quiet half minute, a little less again.
        if !s.primed { s.target = (s.target + 960).min(48 * 240); s.calm = Instant::now(); }
        else if s.calm.elapsed() > Duration::from_secs(30) && s.target > 48 * 60 { s.target -= 480; s.calm = Instant::now(); }
    }
}

/// What is played, one channel, as it goes out, with its rate: the echo of it is taken out of the microphone.
pub type Tap = Arc<Mutex<Option<Box<dyn Fn(f64, &[f32]) + Send>>>>;
/// Ends with the last copy of it.
#[derive(Clone)]
pub struct Speakers { all: Arc<Mutex<Vec<Weak<Source>>>>, pub tap: Tap, _alive: Arc<()> }
impl Speakers {
    pub fn start() -> Self { Self::on(String::new()) }
    /// `device`: one of `outputs`, or empty for whatever the computer uses now.
    pub fn on(device: String) -> Self {
        let me = Self { all: Default::default(), tap: Default::default(), _alive: Default::default() }; let (all, tap, alive) = (me.all.clone(), me.tap.clone(), Arc::downgrade(&me._alive));
        std::thread::Builder::new().name("speakers".into()).spawn(move || {
            // The device can go away or change (headphones pulled out): start again on whatever is the default now.
            while alive.strong_count() > 0 {
                let dead = Arc::new(AtomicBool::new(false));
                match open(&device, all.clone(), tap.clone(), dead.clone()) {
                    Ok(_stream) => while !dead.load(Relaxed) && alive.strong_count() > 0 { std::thread::sleep(Duration::from_millis(250)) },
                    Err(e) => { eprintln!("speakers: {e}"); std::thread::sleep(Duration::from_secs(3)) }
                }
            }
        }).expect("audio thread");
        me
    }
    /// A stream moves from one device to another.
    pub fn adopt(&self, s: &Arc<Source>) { self.all.lock().unwrap().push(Arc::downgrade(s)) }
    pub fn forget(&self, s: &Arc<Source>) { let p = Arc::downgrade(s); self.all.lock().unwrap().retain(|w| !w.ptr_eq(&p)) }
    /// `ms`: how much is held back against an uneven network.
    pub fn source(&self, ms: usize) -> Arc<Source> { let s = Arc::new(Source::new(ms)); let mut l = self.all.lock().unwrap(); l.retain(|w| w.strong_count() > 0); l.push(Arc::downgrade(&s)); s }
}
fn named(d: cpal::Device) -> Option<(String, String)> { Some((d.id().ok()?.to_string(), d.description().ok()?.name().to_string())) }
/// (id, name) of what can be heard through, and of what can be spoken into.
pub fn outputs() -> Vec<(String, String)> { cpal::default_host().output_devices().map(|l| l.filter_map(named).collect()).unwrap_or_default() }
pub fn inputs() -> Vec<(String, String)> { cpal::default_host().input_devices().map(|l| l.filter_map(named).collect()).unwrap_or_default() }
pub fn device(id: &str, input: bool) -> Option<cpal::Device> {
    let h = cpal::default_host(); let own = if id.is_empty() { None } else { id.parse().ok().and_then(|i| h.device_by_id(&i)) };  // the remembered one may be unplugged
    own.or_else(|| if input { h.default_input_device() } else { h.default_output_device() })
}

fn open(id: &str, all: Arc<Mutex<Vec<Weak<Source>>>>, tap: Tap, dead: Arc<AtomicBool>) -> anyhow::Result<cpal::Stream> {
    let dev = device(id, false).ok_or_else(|| anyhow::anyhow!("no output device"))?;
    let c = dev.default_output_config()?;
    let s = match c.sample_format() {
        SampleFormat::F32 => run::<f32>(&dev, c.into(), all, tap, dead), SampleFormat::I16 => run::<i16>(&dev, c.into(), all, tap, dead), SampleFormat::I32 => run::<i32>(&dev, c.into(), all, tap, dead),
        SampleFormat::U16 => run::<u16>(&dev, c.into(), all, tap, dead), SampleFormat::F64 => run::<f64>(&dev, c.into(), all, tap, dead), SampleFormat::U8 => run::<u8>(&dev, c.into(), all, tap, dead),
        f => anyhow::bail!("sample format {f}"),
    }?;
    s.play()?; Ok(s)
}
fn run<T: SizedSample + FromSample<f32>>(dev: &cpal::Device, c: cpal::StreamConfig, all: Arc<Mutex<Vec<Weak<Source>>>>, tap: Tap, dead: Arc<AtomicBool>) -> anyhow::Result<cpal::Stream> {
    let (rate, ch) = (c.sample_rate as f64, c.channels as usize); let mut mixed: Vec<[f32; 2]> = vec![]; let mut one: Vec<f32> = vec![];
    Ok(dev.build_output_stream(c, move |out: &mut [T], info: &cpal::OutputCallbackInfo| {
        mixed.clear(); mixed.resize(out.len() / ch, [0.; 2]);
        let t = info.timestamp(); let at = Instant::now() + t.playback.checked_duration_since(t.callback).unwrap_or_default().min(Duration::from_millis(500));
        let live: Vec<Arc<Source>> = all.lock().unwrap().iter().filter_map(Weak::upgrade).collect();
        for s in &live { s.mix(&mut mixed, rate, at) }
        let quiet = quiet();
        for (frame, m) in out.chunks_mut(ch).zip(&mixed) {
            if quiet { frame.fill(T::EQUILIBRIUM); continue }
            if ch == 1 { frame[0] = T::from_sample(soft((m[0] + m[1]) / 2.)); continue }
            for (i, o) in frame.iter_mut().enumerate() { *o = T::from_sample(if i < 2 { soft(m[i]) } else { 0. }) }
        }
        if let Ok(t) = tap.try_lock() && let Some(f) = &*t { one.clear(); one.extend(mixed.iter().map(|m| soft((m[0] + m[1]) / 2.))); f(rate, &one) }
    }, move |e| match e.kind() { cpal::ErrorKind::Xrun | cpal::ErrorKind::RealtimeDenied => {} _ => { eprintln!("speakers: {e}"); dead.store(true, Relaxed) } }, None)?)
}
/// Tests run beside someone's work: everything is mixed as always, and nothing is heard.
pub fn quiet() -> bool { static Q: std::sync::LazyLock<bool> = std::sync::LazyLock::new(|| cfg!(debug_assertions) && std::env::var_os("OPENPARTY_SILENT").is_some()); *Q }
/// Several voices over a loud film can add up past full: bend the top instead of cutting it off.
fn soft(x: f32) -> f32 { let a = x.abs(); if a <= 0.9 { x } else { x.signum() * (0.9 + 0.1 * ((a - 0.9) / 0.1).tanh()) } }

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn time_stays_true() {
        let s = Source::new(20); s.push(1_000_000, &vec![0.1; 960 * 2 * 2]);
        let mut out = vec![[0.; 2]; 480]; let now = Instant::now(); s.mix(&mut out, 48000., now);
        assert!((s.heard().unwrap() - 1_000_000).abs() < 5_000);
        s.mix(&mut out, 48000., Instant::now()); assert!((s.heard().unwrap() - 1_010_000).abs() < 5_000);
        s.push(1_060_000, &vec![0.1; 960 * 2]);  // 20 ms missing in between
        let i = s.0.lock().unwrap(); let end = i.head + (i.buf.len() as i64 * 1_000_000 / 48_000); assert!((end - 1_080_000).abs() < 2_000, "{end}");
    }
}
