//! Smooth motion: the picture halfway between two pictures of the stream, made on this computer. The same way as the web app's
//! (apps/web/src/room/smoothgl.ts): find where each small block moved to on a quarter-size grey copy, coarse to fine, slide both
//! pictures along it and mix them. Here it runs on the processor, in strips side by side, because pictures arrive in its memory.
use std::sync::{LazyLock, atomic::{AtomicBool, AtomicI64, Ordering::Relaxed}};
use std::time::Instant;

pub const KEY: &str = "ow:smooth";
static ALLOWED: AtomicBool = AtomicBool::new(true);
static ON: LazyLock<AtomicBool> = LazyLock::new(|| AtomicBool::new(crate::prefs::on(KEY, false)));
static BORN: LazyLock<Instant> = LazyLock::new(Instant::now);
static STEERED: AtomicI64 = AtomicI64::new(-1_000_000);
pub fn on() -> bool { ON.load(Relaxed) }
/// The room's owner has it or not (the panel's Stream page): without it the switch is hidden and nothing is drawn in between.
pub fn allow(yes: bool) { ALLOWED.store(yes, Relaxed) }
pub fn active() -> bool { on() && ALLOWED.load(Relaxed) }
pub fn set(yes: bool) { ON.store(yes, Relaxed); crate::prefs::set(KEY, yes) }
/// A click or a key went out: for a moment nothing is held back, so the picture answers at once.
pub fn steered() { STEERED.store(BORN.elapsed().as_millis() as i64, Relaxed) }
pub fn resting() -> bool { BORN.elapsed().as_millis() as i64 - STEERED.load(Relaxed) > 1200 }

/// A grey copy; the next one in a list is half its size. Kept sixteen times, moved by every quarter of a pixel each way, so that
/// comparing two spots is only reading bytes that lie side by side.
pub struct Grey { w: usize, h: usize, px: Vec<u8> }
impl Grey {
    /// Of a BGRA picture; worth keeping, the next picture needs it too.
    pub fn of(px: &[u8], pw: u32, ph: u32) -> Vec<Grey> {
        let (from, pw, w, h) = (px, pw as usize, pw as usize / 4, ph as usize / 4); let mut px = vec![0; w * h];
        strips(&mut px, w, h, |y, row| { let l: [&[[u8; 16]]; 4] = std::array::from_fn(|j| from[(y * 4 + j) * pw * 4..][..w * 16].as_chunks::<16>().0);
            for (x, o) in row.iter_mut().enumerate() { let mut c = [0u32; 3]; for r in l { let r = &r[x]; for i in 0..3 { c[i] += r[i] as u32 + r[i + 4] as u32 + r[i + 8] as u32 + r[i + 12] as u32 } } *o = ((c[0] * 18 + c[1] * 183 + c[2] * 55) >> 12) as u8 } });
        let (mut w, mut h, mut all) = (w, h, vec![]);
        loop {
            let (m, n) = (w / 2, h / 2); let small: Vec<u8> = (0..m * n).map(|i| { let a = (i / m * 2) * w + i % m * 2; ((px[a] as u32 + px[a + 1] as u32 + px[a + w] as u32 + px[a + w + 1] as u32 + 2) / 4) as u8 }).collect();
            all.push(Grey::moved(w, h, &px)); if all.len() == 6 || m < 12 || n < 8 { return all } (w, h, px) = (m, n, small);
        }
    }
    fn moved(w: usize, h: usize, px: &[u8]) -> Grey {
        // Softened a little first: moving by part of a pixel softens as well, and a sharp copy never agrees with a soft one.
        let mut soft = vec![0; w * h]; strips(&mut soft, w, h, |y, row| { let (a, b, c) = (&px[y.saturating_sub(1) * w..][..w], &px[y * w..][..w], &px[(y + 1).min(h - 1) * w..][..w]); let v = |x: usize| a[x] as u16 + 2 * b[x] as u16 + c[x] as u16;
            for (((o, a), b), c) in row[1..w - 1].iter_mut().zip(a.array_windows::<3>()).zip(b.array_windows::<3>()).zip(c.array_windows::<3>()) { let v = |i: usize| a[i] as u16 + 2 * b[i] as u16 + c[i] as u16; *o = ((v(0) + 2 * v(1) + v(2) + 8) >> 4) as u8 } row[0] = (v(0) >> 2) as u8; row[w - 1] = (v(w - 1) >> 2) as u8 }); let px = &soft;
        let mut out = vec![0; w * h * 16];
        strips(&mut out, w, h * 16, |r, row| { let (k, y) = (r / h, r % h); let (u, v) = ((k & 3) as u16, (k >> 2) as u16); let (a, b) = (&px[y * w..(y + 1) * w], &px[(y + 1).min(h - 1) * w..][..w]); let (p, q, r, s) = ((4 - u) * (4 - v), u * (4 - v), (4 - u) * v, u * v);
            for ((((o, a0), a1), b0), b1) in row.iter_mut().zip(a).zip(&a[1..]).zip(b).zip(&b[1..]) { *o = ((*a0 as u16 * p + *a1 as u16 * q + *b0 as u16 * r + *b1 as u16 * s + 8) >> 4) as u8 } row[w - 1] = ((a[w - 1] as u16 * (p + q) + b[w - 1] as u16 * (r + s) + 8) >> 4) as u8 });
        Grey { w, h, px: out }
    }
    /// The five rows of eight around a spot, from a place given in quarter pixels.
    #[inline(always)] fn block(&self, x: i32, y: i32) -> (usize, &[u8]) {
        let (x, y) = (x.clamp(0, (self.w as i32 - 8) * 4), y.clamp(0, (self.h as i32 - 5) * 4)); let plane = ((y & 3) * 4 + (x & 3)) as usize * self.w * self.h; (self.w, &self.px[plane + (y >> 2) as usize * self.w + (x >> 2) as usize..])
    }
}
/// Runs `f` on every row, shared out between a few threads.
fn strips<T: Send>(px: &mut [T], w: usize, h: usize, f: impl Fn(usize, &mut [T]) + Sync) {
    static N: LazyLock<usize> = LazyLock::new(|| std::thread::available_parallelism().map_or(2, |n| (n.get() / 2).clamp(1, 10)));
    if w * h < 6000 { for (j, row) in px.chunks_mut(w).enumerate() { f(j, row) } return }
    let each = h.div_ceil(*N).max(1); std::thread::scope(|s| for (k, part) in px.chunks_mut(w * each).enumerate() { let f = &f; s.spawn(move || for (j, row) in part.chunks_mut(w).enumerate() { f(k * each + j, row) }); });
}

/// Motion in half pixels of the level it was found on: each picture moves by half of it, so by whole quarter pixels.
/// Then how badly they agree with it, and with none.
type Way = (i32, i32, i32, i32);
struct Field { w: usize, h: usize, v: Vec<Way> }
/// The most two spots can differ.
const MOST: f64 = 255. * 40.;
/// How badly the two pictures agree at a spot for a motion.
#[inline(always)] fn cost(a: &Grey, b: &Grey, x: i32, y: i32, (dx, dy): (i32, i32)) -> i32 {
    let (x, y) = ((x - 3) * 4, (y - 2) * 4); let ((w, p), (_, q)) = (a.block(x - dx, y - dy), b.block(x + dx, y + dy)); let mut s = 0u32;
    for j in 0..5 { let (p, q): (&[u8; 8], &[u8; 8]) = (p[j * w..j * w + 8].try_into().unwrap(), q[j * w..j * w + 8].try_into().unwrap()); for i in 0..8 { s += p[i].abs_diff(q[i]) as u32 } } s as i32
}
fn find(a: &Grey, b: &Grey, was: Option<&Field>, last: bool) -> Field {
    // The finest copy is asked at every second point only; the blocks overlap anyway.
    let k = if last { 2 } else { 1 }; let (w, h) = (a.w / k, a.h / k); let mut v = vec![(0, 0, 0, 0); w * h];
    strips(&mut v, w, h, |y, row| for (x, o) in row.iter_mut().enumerate() {
        let (cx, cy) = ((x * k) as i32, (y * k) as i32); let mut best = (0, 0); let still = cost(a, b, cx, cy, best); if still < 50 { *o = (0, 0, still, still); continue }   // nothing moved here
        let mut low = still - 30; let mut near = (0, 0);
        let mut ask = |d: (i32, i32), near: (i32, i32), best: &mut (i32, i32)| { let far = ((d.0 - near.0).abs() + (d.1 - near.1).abs()) * 2; if far >= low || d == *best { return } let c = cost(a, b, cx, cy, d) + far; if c < low { low = c; *best = d } };
        let round = |k: i32, near, best: &mut (i32, i32), ask: &mut dyn FnMut((i32, i32), (i32, i32), &mut (i32, i32))| { let m = *best; for j in -1..=1 { for i in -1..=1 { if i != 0 || j != 0 { ask((m.0 + i * k, m.1 + j * k), near, best) } } } };
        match was {
            None => for j in -3..=3 { for i in -3..=3 { ask((i * 2, j * 2), near, &mut best) } },
            Some(f) => { let (fx, fy) = ((x * k * f.w / a.w).min(f.w - 1), (y * k * f.h / a.h).min(f.h - 1)); let from = |x: usize, y: usize| { let d = f.v[y.min(f.h - 1) * f.w + x.min(f.w - 1)]; (d.0 * 2, d.1 * 2) }; near = from(fx, fy); ask(near, near, &mut best);
                for d in [from(fx + 1, fy), from(fx.saturating_sub(1), fy), from(fx, fy + 1), from(fx, fy.saturating_sub(1))] { ask(d, near, &mut best) } round(2, near, &mut best, &mut ask) }
        }
        if last { round(1, near, &mut best, &mut ask) } *o = (best.0, best.1, cost(a, b, cx, cy, best), still);
    }); Field { w, h, v }
}
/// The motion most like its neighbours': a single block that went astray is put back.
fn calm(f: &Field) -> Field {
    let mut v = f.v.clone(); strips(&mut v, f.w, f.h, |y, row| for (x, o) in row.iter_mut().enumerate() {
        let n: [Way; 9] = std::array::from_fn(|i| f.v[(y + i / 3).saturating_sub(1).min(f.h - 1) * f.w + (x + i % 3).saturating_sub(1).min(f.w - 1)]); let sum = |p: Way| n.iter().map(|q| (p.0 - q.0).abs() + (p.1 - q.1).abs()).sum::<i32>() * 10;
        let mut low = sum(n[4]) * 9 / 10; for p in n { let s = sum(p); if s < low { low = s; *o = (p.0, p.1, n[4].2, n[4].3) } } }); Field { w: f.w, h: f.h, v }
}
/// The picture halfway between two BGRA pictures of one size; none across a cut.
pub fn between(a: &[u8], b: &[u8], (w, h): (u32, u32), ga: &[Grey], gb: &[Grey]) -> Option<Vec<u8>> {
    let (w, h) = (w as usize, h as usize); if w < 128 || h < 128 || ga.len() != gb.len() || a.len() != w * h * 4 || b.len() != a.len() { return None }
    let mut f: Option<Field> = None; for l in (0..ga.len()).rev() { f = Some(find(&ga[l], &gb[l], f.as_ref(), l == 0)) } let f = calm(&f?);
    // A cut: even the best motion leaves the two pictures apart.
    let all = |k: fn(&Way) -> i32| f.v.iter().map(|v| k(v) as f64).sum::<f64>() / (f.v.len() as f64 * MOST); let (best, still) = (all(|v| v.2), all(|v| v.3)); #[cfg(test)] println!("agree: {best:.3} of {still:.3}"); if best > 0.016 { return None }
    let mut out = vec![0u8; w * h * 4];
    strips(&mut out, w * 4, h, |y, row| {
        // The motion between the blocks' middles is blended, in 1/16 of a block; a block is 8 pixels, and four share one motion.
        let fy = (y as i32 * 2 - 7).max(0); let (j0, v) = ((fy / 16) as usize, fy % 16); let (j0, j1) = (j0.min(f.h - 1), (j0 + 1).min(f.h - 1)); let (top, low) = (&f.v[j0 * f.w..(j0 + 1) * f.w], &f.v[j1 * f.w..(j1 + 1) * f.w]); let y = y as i32;
        for (k, o) in row.chunks_mut(16).enumerate() {
            let x = k as i32 * 4; let fx = (x * 2 - 4).max(0); let (i0, u) = ((fx / 16) as usize, fx % 16); let (i0, i1) = (i0.min(f.w - 1), (i0 + 1).min(f.w - 1)); let (p, q, r, s) = (top[i0], top[i1], low[i0], low[i1]);
            // Half a motion of one half grey pixel is one pixel here.
            let mix = |a: i32, b: i32, c: i32, d: i32| ((a * (16 - u) + b * u) * (16 - v) + (c * (16 - u) + d * u) * v + 128) >> 8; let (dx, dy) = (mix(p.0, q.0, r.0, s.0), mix(p.1, q.1, r.1, s.1));
            let n = o.len(); let get = |p: &[u8], x: i32, y: i32| -> [u8; 16] { let (l, m) = (w as i32, y.clamp(0, h as i32 - 1) as usize * w * 4); let mut out = [0; 16];
                if x >= 0 && x + 4 <= l { out.copy_from_slice(&p[m + x as usize * 4..][..16]) } else { for i in 0..4 { let k = m + (x + i as i32).clamp(0, l - 1) as usize * 4; out[i * 4..i * 4 + 4].copy_from_slice(&p[k..k + 4]) } } out };
            let (m, l) = (get(a, x - dx, y - dy), get(b, x + dx, y + dy)); let mut off = 0; for i in 0..16 { off = off.max(m[i].abs_diff(l[i])) }
            let mut t = [0u8; 16]; for i in 0..16 { t[i] = ((m[i] as u16 + l[i] as u16 + 1) / 2) as u8 }
            if off > 15 { let (c, d) = (get(a, x, y), get(b, x, y)); for g in 0..4 { let g = g * 4; let off = (g..g + 3).map(|i| m[i].abs_diff(l[i])).max().unwrap() as i32; if off <= 15 { continue } let k = ((off - 15) * 256 / 41).min(256);
                for i in g..g + 3 { let (lo, hi) = (m[i].min(l[i]) as i32, m[i].max(l[i]) as i32); let safe = ((c[i] as i32 + d[i] as i32) / 2).clamp(lo, hi); t[i] = (((lo + hi) / 2 * (256 - k) + safe * k) >> 8) as u8 } } }
            for i in 0..4 { t[i * 4 + 3] = 255 } o.copy_from_slice(&t[..n]);
        } });
    Some(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    fn scene(t: i32, still: bool) -> Vec<u8> { let (w, h) = (1280, 720); let mut bgra = vec![255; (w * h * 4) as usize];
        for y in 0..h { for x in 0..w { let inner = still && !((500..800).contains(&(x - t * 10)) && (200..500).contains(&y)); let (u, v) = if inner { (x, y) } else { (x - t * 10 + 3000, y - t * 2 + 3000) };
            let r = |s: i32| (((u / s) * 7919 + (v / s) * 104_729) as u32).wrapping_mul(2_654_435_761) >> 25; let k = ((y * w + x) * 4) as usize; bgra[k] = (r(90) + r(23)) as u8; bgra[k + 1] = (r(47) + r(31)) as u8; bgra[k + 2] = (r(61) + r(17)) as u8; } }
        bgra }
    fn made(a: &[u8], b: &[u8]) -> Option<Vec<u8>> { between(a, b, (1280, 720), &Grey::of(a, 1280, 720), &Grey::of(b, 1280, 720)) }
    fn close(a: &[u8], b: &[u8]) -> f64 { let s: f64 = a.iter().zip(b).map(|(x, y)| (*x as f64 - *y as f64).powi(2)).sum::<f64>() / (a.len() as f64 * 0.75); 10. * (65025. / s.max(1e-4)).log10() }
    #[test] fn halfway_is_nearer_the_truth_than_a_mix() {
        for still in [false, true] { let (a, m, b) = (scene(0, still), scene(1, still), scene(2, still)); let t = Instant::now(); let got = made(&a, &b).expect("no cut here"); let took = t.elapsed();
            let mix: Vec<u8> = a.iter().zip(&b).map(|(x, y)| ((*x as u16 + *y as u16) / 2) as u8).collect(); let (g, x) = (close(&got, &m), close(&mix, &m)); println!("still={still}: made {g:.1} dB, mix {x:.1} dB, {took:?}"); assert!(g > x + 5., "{g} {x}"); } }
    #[test] fn nothing_is_made_up_across_a_cut() { let a = scene(0, false); let mut b = scene(0, false); for p in b.as_chunks_mut::<4>().0 { for c in 0..3 { p[c] = 255 - p[c] } } assert!(made(&a, &b).is_none()); }
    #[test] fn a_still_picture_stays() { let (a, b) = (scene(0, false), scene(0, false)); assert!(made(&a, &b).unwrap() == a); }
}
