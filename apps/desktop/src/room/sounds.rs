//! The room's sound effects, made here from waves and noise like on the site: no files, no rights to clear.
use std::sync::Arc;
use std::time::Duration;
use crate::{i18n::tt, media::audio::{Source, Speakers}, prefs};

pub const SOUNDS: [(&str, &str, &str); 8] = [("clap", "👏", "sound.applause"), ("drums", "🥁", "sound.drum_roll"), ("horn", "📣", "sound.air_horn"), ("trombone", "🎺", "sound.sad_trombone"), ("ding", "🔔", "sound.ding"), ("boing", "🦘", "sound.boing"), ("crickets", "🦗", "sound.crickets"), ("suspense", "🎻", "sound.suspense")];
pub fn name(id: &str) -> String { SOUNDS.iter().find(|s| s.0 == id).map(|s| tt(s.2)).unwrap_or_default() }
pub fn face(id: &str) -> Option<&'static str> { SOUNDS.iter().find(|s| s.0 == id).map(|s| s.1) }
pub fn on() -> bool { prefs::on("sounds:v1", true) }
pub fn set_on(v: bool) { prefs::set("sounds:v1", v) }

const RATE: f32 = 48_000.; const TAU: f32 = std::f32::consts::TAU;
#[derive(Clone, Copy, PartialEq)]
enum Wave { Sine, Triangle, Saw }
struct Sheet { out: Vec<f32>, seed: u32 }
/// How a note's pitch moves besides its slide: a wobble of `depth` Hz, from one speed to another.
#[derive(Clone, Copy, Default)]
struct Wobble { from: f32, to: f32, depth: f32, after: f32 }
impl Sheet {
    fn new(secs: f32) -> Self { Self { out: vec![0.; (secs * RATE) as usize], seed: 0x9e37_79b9 ^ crate::time::now() as u32 } }
    fn chance(&mut self) -> f32 { self.seed ^= self.seed << 13; self.seed ^= self.seed >> 17; self.seed ^= self.seed << 5; self.seed as f32 / u32::MAX as f32 }
    /// Rises to v within a, dies out over d.
    fn env(t: f32, v: f32, d: f32, a: f32) -> f32 { if t < a { 0.0001 * (v / 0.0001).powf(t / a) } else if t < a + d { v * (0.0001 / v).powf((t - a) / d) } else { 0. } }
    #[allow(clippy::too_many_arguments)]
    fn tone(&mut self, w: Wave, f: f32, t: f32, d: f32, v: f32, to: Option<f32>, a: Option<f32>, wob: Wobble) {
        let a = a.unwrap_or(0.005); let from = (t * RATE) as usize; let (mut ph, mut wp) = (0f32, 0f32);
        for i in 0..((d + a + 0.05) * RATE) as usize { let Some(o) = self.out.get_mut(from + i) else { break }; let s = i as f32 / RATE; let k = (s / d).min(1.);
            let mut hz = to.map_or(f, |to| f * (to / f).powf(k)); if wob.depth > 0. && s >= wob.after { wp += (wob.from + (wob.to - wob.from) * k) / RATE; hz += wob.depth * (wp * TAU).sin(); }
            ph = (ph + hz / RATE).fract(); let x = match w { Wave::Sine => (ph * TAU).sin(), Wave::Triangle => 1. - 4. * (ph - 0.5).abs(), Wave::Saw => 2. * ph - 1. }; *o += x * Self::env(s, v, d, a); }
    }
    /// Noise through a band (or everything above, `high`).
    fn hiss(&mut self, f: f32, q: f32, t: f32, d: f32, v: f32, high: bool) {
        let w = TAU * f / RATE; let (s, c) = w.sin_cos(); let al = s / (2. * q); let a0 = 1. + al; let b = if high { [(1. + c) / 2., -(1. + c), (1. + c) / 2.] } else { [al, 0., -al] }; let (a1, a2) = (-2. * c / a0, (1. - al) / a0);
        let from = (t * RATE) as usize; let (mut x1, mut x2, mut y1, mut y2) = (0., 0., 0., 0.);
        for i in 0..((d + 0.05) * RATE) as usize { let x = self.chance() * 2. - 1.; let y = (b[0] * x + b[1] * x1 + b[2] * x2) / a0 - a1 * y1 - a2 * y2; (x2, x1, y2, y1) = (x1, x, y1, y); if let Some(o) = self.out.get_mut(from + i) { *o += y * Self::env(i as f32 / RATE, v, d, 0.005) } else { break } }
    }
}
fn draw(id: &str) -> Vec<f32> {
    use Wave::*; let no = Wobble::default();
    let mut s = Sheet::new(match id { "drums" => 3.2, "horn" => 1.6, "trombone" | "crickets" => 2.8, "boing" => 1.3, "suspense" => 3., "chime" => 0.7, _ => 2.5 });
    match id {
        "clap" => for _ in 0..90 { let x = s.chance(); let f = 900. + s.chance() * 1400.; s.hiss(f, 1.2, x * 2.1, 0.05, 0.5 * (1. - x * 0.7), false) },
        "drums" => { for i in 0..34 { let t = i as f32 * 0.045; s.hiss(320. + (i % 2) as f32 * 60., 0.8, t, 0.05, 0.12 + t * 0.4, false) } s.hiss(5200., 0.4, 1.55, 1.2, 0.3, true); s.tone(Sine, 120., 1.55, 0.35, 0.9, Some(45.), None, no); }
        "horn" => for (t, d) in [(0., 0.12), (0.2, 0.12), (0.4, 0.75)] { for f in [466., 470., 587.] { s.tone(Saw, f, t, d, 0.17, Some(f * 0.97), Some(0.01), no) } },
        "trombone" => for (i, f) in [311f32, 293., 277., 261.].into_iter().enumerate() { let last = i == 3; s.tone(Saw, f, i as f32 * 0.4, if last { 1.1 } else { 0.36 }, 0.28, last.then_some(f * 0.92), Some(0.03), if last { Wobble { from: 6., to: 6., depth: 9., after: 0. } } else { no }) },
        "ding" => for (f, v, d) in [(1568., 0.4, 1.4), (3136., 0.14, 0.9), (4704., 0.06, 0.5)] { s.tone(Sine, f, 0., d, v, None, None, no) },
        "boing" => s.tone(Triangle, 130., 0., 0.9, 0.6, Some(330.), None, Wobble { from: 22., to: 9., depth: 45., after: 0. }),
        "crickets" => for i in 0..4 { for k in 0..4 { s.tone(Sine, 4300. + (i % 2) as f32 * 180., i as f32 * 0.62 + k as f32 * 0.05, 0.03, 0.18, None, None, no) } },
        "suspense" => for (f, t) in [(110., 0.), (116.5, 0.7), (110., 1.4), (116.5, 1.75), (110., 2.1), (116.5, 2.3f32)] { for m in [1., 2.005] { s.tone(Saw, f * m, t, if t < 1.4 { 0.5 } else { 0.22 }, 0.24, None, Some(0.02), no) } },
        "chime" => s.tone(Sine, 880., 0., 0.6, 0.16, None, None, no),
        _ => {}
    }
    // Loud together: the tops are bent, as the site's limiter does.
    for x in &mut s.out { *x = (*x * 0.5).tanh() } s.out
}
pub fn play(id: &str, volume: f32, to: &Speakers) {
    if volume <= 0. { return }
    let id = id.to_string(); let src: Arc<Source> = to.source(60); src.set_volume(volume.min(1.));
    std::thread::spawn(move || {
        let pcm = draw(&id); let step = 48_000 / 5; let mut at = 0i64;
        for part in pcm.chunks(step) { let two: Vec<f32> = part.iter().flat_map(|x| [*x, *x]).collect(); src.push(at, &two); at += (part.len() as f64 / 48_000. * 1e6) as i64; if at > 400_000 { std::thread::sleep(Duration::from_millis(200)) } }
        src.push(at, &vec![0.; 9600 * 2]); std::thread::sleep(Duration::from_millis(700));
    });
}
#[cfg(test)]
mod tests {
    #[test]
    fn every_sound_is_heard() { for (id, ..) in super::SOUNDS { let s = super::draw(id); let top = s.iter().fold(0f32, |a, x| a.max(x.abs())); assert!(top > 0.02 && top <= 1., "{id}: {top}"); } }
}
