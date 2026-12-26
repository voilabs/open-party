//! The microphone, made ready to be heard by others the way a browser does it: what comes out of the speakers is taken out
//! again, noise and level are evened, and every 20 ms becomes one packet.
use std::sync::{Arc, atomic::{AtomicBool, AtomicI32, AtomicU32, Ordering::Relaxed}, mpsc};
use std::time::Duration;
use cpal::{FromSample, Sample, SampleFormat, SizedSample, traits::{DeviceTrait, StreamTrait}};
use sonora::{AudioProcessing, Config, StreamConfig, config::{AdaptiveDigital, EchoCanceller, GainController2, HighPassFilter, NoiseSuppression}};
use super::{audio::{Speakers, device}, opus::Encoder};

enum Bit { Near(f64, Vec<f32>), Far(usize, f64, Vec<f32>), Gone }
/// The microphone while it is open; closed once dropped.
pub struct Mic { live: Arc<AtomicBool>, rate: Arc<AtomicI32>, loud: Arc<AtomicU32>, taps: Vec<Speakers>, stop: Arc<AtomicBool> }
impl Mic {
    /// `clean`: noise and level too. `heard`: everything that plays, whose echo is to go. `out` gets each packet with its place in
    /// time (48 kHz) while `live`, and `None` when the device is gone.
    pub fn open(id: String, clean: bool, heard: Vec<Speakers>, out: impl Fn(Option<(u32, Vec<u8>)>) + Send + 'static) -> anyhow::Result<Self> {
        let (tx, rx) = mpsc::sync_channel::<Bit>(400); let (live, stop) = (Arc::new(AtomicBool::new(false)), Arc::new(AtomicBool::new(false))); let (rate, loud) = (Arc::new(AtomicI32::new(40_000)), Arc::new(AtomicU32::new(0)));
        let (ok, opened) = mpsc::channel(); let (t, s) = (tx.clone(), stop.clone());
        std::thread::Builder::new().name("mic".into()).spawn(move || {
            if fake() { let _ = ok.send(Ok(())); let mut n = 0u64; let t0 = std::time::Instant::now(); while !s.load(Relaxed) { while n * 10 < t0.elapsed().as_millis() as u64 { let v = (0..480).map(|i| { let x = (n * 480 + i) as f32 / 48000.; if x % 1.6 < 0.8 { 0.2 * (x * 330. * std::f32::consts::TAU).sin() } else { 0. } }).collect(); let _ = t.try_send(Bit::Near(48000., v)); n += 1; } std::thread::sleep(Duration::from_millis(5)) } return }
            match start(&id, t) { Ok(_stream) => { let _ = ok.send(Ok(())); while !s.load(Relaxed) { std::thread::sleep(Duration::from_millis(50)) } } Err(e) => { let _ = ok.send(Err(e)); } }
        })?;
        opened.recv_timeout(Duration::from_secs(8)).map_err(|_| anyhow::anyhow!("the microphone does not answer"))??;
        for (i, h) in heard.iter().enumerate() { let t = tx.clone(); *h.tap.lock().unwrap() = Some(Box::new(move |rate, pcm| { let _ = t.try_send(Bit::Far(i, rate, pcm.to_vec())); })) }
        let (l, r, v, s) = (live.clone(), rate.clone(), loud.clone(), stop.clone()); let n = heard.len();
        std::thread::Builder::new().name("voice".into()).spawn(move || work(rx, clean, n, l, r, v, s, out))?;
        Ok(Self { live, rate, loud, taps: heard, stop })
    }
    pub fn live(&self, on: bool) { self.live.store(on, Relaxed) }
    pub fn rate(&self, bits: i32) { self.rate.store(bits, Relaxed) }
    pub fn loud(&self) -> f32 { f32::from_bits(self.loud.load(Relaxed)) }
}
impl Drop for Mic { fn drop(&mut self) { self.stop.store(true, Relaxed); for t in &self.taps { *t.tap.lock().unwrap() = None } } }
/// Debug builds can try a call without a real microphone or camera, as a browser's `--use-fake-device` does.
pub fn fake() -> bool { cfg!(debug_assertions) && std::env::var_os("OPENPARTY_FAKE").is_some() }

fn start(id: &str, tx: mpsc::SyncSender<Bit>) -> anyhow::Result<cpal::Stream> {
    let dev = device(id, true).ok_or_else(|| anyhow::anyhow!("no microphone"))?; let c = dev.default_input_config()?;
    let s = match c.sample_format() { SampleFormat::F32 => run::<f32>(&dev, c.into(), tx), SampleFormat::I16 => run::<i16>(&dev, c.into(), tx), SampleFormat::I32 => run::<i32>(&dev, c.into(), tx), SampleFormat::U16 => run::<u16>(&dev, c.into(), tx), SampleFormat::U8 => run::<u8>(&dev, c.into(), tx), f => anyhow::bail!("sample format {f}") }?;
    s.play()?; Ok(s)
}
fn run<T: SizedSample>(dev: &cpal::Device, c: cpal::StreamConfig, tx: mpsc::SyncSender<Bit>) -> anyhow::Result<cpal::Stream> where f32: FromSample<T> {
    let (rate, ch) = (c.sample_rate as f64, c.channels as usize); let t = tx.clone();
    Ok(dev.build_input_stream(c, move |d: &[T], _: &cpal::InputCallbackInfo| { let _ = tx.try_send(Bit::Near(rate, d.chunks_exact(ch).map(|f| f.iter().map(|x| f32::from_sample(*x)).sum::<f32>() / ch as f32).collect())); },
        move |e| match e.kind() { cpal::ErrorKind::Xrun | cpal::ErrorKind::RealtimeDenied => {} _ => { eprintln!("microphone: {e}"); let _ = t.try_send(Bit::Gone); } }, None)?)
}

/// Any rate to 48 kHz, a piece at a time.
#[derive(Default)]
struct To48 { pos: f64, last: f32, buf: Vec<f32> }
impl To48 {
    fn push(&mut self, rate: f64, pcm: &[f32]) {
        if rate == 48000. { return self.buf.extend_from_slice(pcm) } let step = rate / 48000.;
        // `pos` counts from the sample kept of the piece before.
        while self.pos < pcm.len() as f64 { let i = self.pos as usize; let a = if i == 0 { self.last } else { pcm[i - 1] }; self.buf.push(a + (pcm[i] - a) * (self.pos - i as f64) as f32); self.pos += step }
        self.pos -= pcm.len() as f64; if let Some(l) = pcm.last() { self.last = *l }
    }
    fn take(&mut self) -> Option<Vec<f32>> { (self.buf.len() >= 480).then(|| self.buf.drain(..480).collect()) }
}

#[allow(clippy::too_many_arguments)]
fn work(rx: mpsc::Receiver<Bit>, clean: bool, outs: usize, live: Arc<AtomicBool>, rate: Arc<AtomicI32>, loud: Arc<AtomicU32>, stop: Arc<AtomicBool>, out: impl Fn(Option<(u32, Vec<u8>)>)) {
    let conf = Config { echo_canceller: Some(EchoCanceller::default()), high_pass_filter: Some(HighPassFilter::default()), noise_suppression: clean.then(NoiseSuppression::default), gain_controller2: clean.then(|| GainController2 { adaptive_digital: Some(AdaptiveDigital::default()), ..Default::default() }), ..Default::default() };
    let mut apm = AudioProcessing::builder().config(conf).capture_config(StreamConfig::new(48000, 1)).render_config(StreamConfig::new(48000, 1)).build(); let Some(mut enc) = Encoder::new() else { return out(None) };
    let (mut near, mut far, mut pcm, mut at, mut bits, mut spare) = (To48::default(), (0..outs).map(|_| To48::default()).collect::<Vec<_>>(), Vec::with_capacity(960), 0u32, 0, vec![0f32; 480]);
    while !stop.load(Relaxed) {
        match rx.recv_timeout(Duration::from_millis(200)) {
            Ok(Bit::Far(i, r, v)) => { far[i].push(r, &v);
                // Two devices may play at once: both are in the room. One that has stopped does not hold the other up.
                while far.iter().any(|f| f.buf.len() >= 480) && (far.iter().all(|f| f.buf.len() >= 480) || far.iter().any(|f| f.buf.len() > 4800)) {
                    let mut sum = vec![0f32; 480]; for f in &mut far { if let Some(v) = f.take() { for (a, b) in sum.iter_mut().zip(v) { *a += b } } } let _ = apm.process_render_f32(&[&sum], &mut [&mut spare]); } }
            Ok(Bit::Near(r, v)) => { near.push(r, &v);
                while let Some(v) = near.take() {
                    let mut made = vec![0f32; 480]; if apm.process_capture_f32(&[&v], &mut [&mut made]).is_err() { made = v }
                    let e = (made.iter().map(|x| x * x).sum::<f32>() / 480.).sqrt(); loud.store((e.max(f32::from_bits(loud.load(Relaxed)) * 0.7)).to_bits(), Relaxed); pcm.extend_from_slice(&made);
                    if pcm.len() >= 960 { let want = rate.load(Relaxed); if want != bits { bits = want; enc.rate(bits) } if live.load(Relaxed) && let Some(p) = enc.encode(&pcm) { out(Some((at, p))) } at = at.wrapping_add(960); pcm.clear() }
                } }
            Ok(Bit::Gone) => return out(None), Err(mpsc::RecvTimeoutError::Timeout) => {} Err(_) => return,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn any_rate_becomes_48k() { let mut t = To48::default(); let mut n = 0; for _ in 0..100 { t.push(44100., &[0.5; 441]); while let Some(v) = t.take() { n += v.len(); if n > 480 { assert!(v.iter().all(|x| (x - 0.5).abs() < 1e-3)) } } } assert!((47_000..=48_000).contains(&n), "{n}"); }
    /// What the speakers play must not come back out of the microphone.
    #[test]
    fn echo_goes() {
        let (tx, rx) = mpsc::sync_channel(4000); let (live, stop) = (Arc::new(AtomicBool::new(true)), Arc::new(AtomicBool::new(false))); let loud = Arc::new(AtomicU32::new(0)); let mut seed = 7u32;
        let sound: Vec<f32> = (0..48000 * 8).map(|i| { seed ^= seed << 13; seed ^= seed >> 17; seed ^= seed << 5; (seed as f32 / u32::MAX as f32 - 0.5) * 0.4 * (0.6 + 0.4 * (i as f32 / 9000.).sin()) }).collect(); let late = 48 * 40;
        for k in 0..800 { let a = k * 480; tx.send(Bit::Far(0, 48000., sound[a..a + 480].to_vec())).unwrap(); tx.send(Bit::Near(48000., (a..a + 480).map(|i| if i >= late { sound[i - late] * 0.5 } else { 0. }).collect())).unwrap(); } drop(tx);
        let l = loud.clone(); work(rx, false, 1, live, Arc::new(AtomicI32::new(40_000)), loud, stop, |_| {}); let left = f32::from_bits(l.load(Relaxed)); assert!(left < 0.006, "{left}");
    }
}
