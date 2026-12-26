//! From RTP packets to whole pictures and sounds in order. Lost packets are asked for again by the WebRTC layer; this waits
//! for them a moment, and gives up on a picture (asking for a fresh one) when they stay away.
use std::collections::BTreeMap;
use std::time::{Duration, Instant};
use bytes::Bytes;
use super::Unit;

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Codec { H264, Vp8 }

/// RTP's 32-bit clock and 16-bit numbers, continued past their ends.
#[derive(Default)]
pub struct Unwrap { last: Option<i64> }
impl Unwrap {
    pub fn next(&mut self, v: u32, bits: u32) -> i64 {
        let m = 1i64 << bits; let v = v as i64;
        let out = match self.last { None => v, Some(l) => { let mut d = (v - l).rem_euclid(m); if d >= m / 2 { d -= m } l + d } };
        self.last = Some(self.last.map_or(out, |l| l.max(out)));
        out
    }
}

struct Pkt { ts: i64, marker: bool, body: Bytes, came: Instant }
pub struct Order { seqs: Unwrap, stamps: Unwrap, held: BTreeMap<i64, Pkt>, next: Option<i64>, wait: Duration, pub lost: u64, pub got: u64 }
impl Order {
    pub fn new(wait: Duration) -> Self { Self { seqs: Default::default(), stamps: Default::default(), held: BTreeMap::new(), next: None, wait, lost: 0, got: 0 } }
    pub fn push(&mut self, seq: u16, ts: u32, marker: bool, body: Bytes) {
        let n = self.seqs.next(seq as u32, 16); let ts = self.stamps.next(ts, 32); self.got += 1;
        if self.next.is_some_and(|x| n < x) { return }  // too late, or a repeat
        self.held.insert(n, Pkt { ts, marker, body, came: Instant::now() });
    }
    /// The next packet in order. The flag says that packets before it are gone for good.
    pub fn pop(&mut self) -> Option<(bool, i64, bool, Bytes)> {
        let (&n, first) = self.held.first_key_value()?;
        let next = *self.next.get_or_insert(n); let gap = n > next;
        if gap && first.came.elapsed() < self.wait && self.held.len() < 600 { return None }
        if gap { self.lost += (n - next) as u64 }
        let p = self.held.remove(&n)?; self.next = Some(n + 1);
        Some((gap, p.ts, p.marker, p.body))
    }
}

/// Puts one video stream's packets back together. `None` from `push` means more is needed; `broken` that a fresh start is.
pub struct Frames { codec: Codec, buf: Vec<u8>, ts: Option<i64>, key: bool, bad: bool, need_key: bool,
    /// Something to look at is in `buf`, not only the settings that go before it.
    pic: bool }
impl Frames {
    pub fn new(codec: Codec) -> Self { Self { codec, buf: vec![], ts: None, key: false, bad: false, need_key: true, pic: codec == Codec::Vp8 } }
    /// True while nothing can be shown until a key picture arrives.
    pub fn waiting(&self) -> bool { self.need_key }
    pub fn push(&mut self, gap: bool, ts: i64, marker: bool, body: &[u8]) -> Option<Unit> {
        if self.ts != Some(ts) { if self.pic || self.bad { self.buf.clear(); self.key = false; self.pic = self.codec == Codec::Vp8 } self.bad = false; self.ts = Some(ts); }
        if gap { self.bad = true; self.need_key = true; }
        match self.codec { Codec::H264 => self.h264(body), Codec::Vp8 => self.vp8(body) }
        if !marker || (!self.pic && !self.bad) { return None }
        self.ts = None;
        let data = std::mem::take(&mut self.buf);
        if self.key && !self.bad && !data.is_empty() { self.need_key = false }
        (!self.bad && !self.need_key && !data.is_empty()).then_some(Unit { data, at: ts, key: self.key })
    }
    fn nal(&mut self, n: &[u8]) { if n.is_empty() { return } if matches!(n[0] & 31, 5 | 7) { self.key = true } if n[0] & 31 <= 5 { self.pic = true } self.buf.extend_from_slice(&[0, 0, 0, 1]); self.buf.extend_from_slice(n); }
    fn h264(&mut self, b: &[u8]) {
        if b.len() < 2 { return }
        match b[0] & 31 {
            1..=23 => self.nal(b),
            24 => { let mut r = &b[1..]; while r.len() > 2 { let n = u16::from_be_bytes([r[0], r[1]]) as usize; if r.len() < 2 + n { self.bad = true; break } let (one, rest) = (&r[2..2 + n], &r[2 + n..]); self.nal(one); r = rest; } }
            28 => { if b[1] & 0x80 != 0 { let head = (b[0] & 0xe0) | (b[1] & 31); self.nal(&[head]); } self.buf.extend_from_slice(&b[2..]); }
            _ => {}
        }
    }
    fn vp8(&mut self, b: &[u8]) {
        let Some(&d) = b.first() else { return }; let mut i = 1;
        if d & 0x80 != 0 { let x = b.get(1).copied().unwrap_or(0); i += 1; if x & 0x80 != 0 { i += if b.get(i).is_some_and(|p| p & 0x80 != 0) { 2 } else { 1 } } if x & 0x40 != 0 { i += 1 } if x & 0x30 != 0 { i += 1 } }
        let Some(p) = b.get(i..) else { return self.bad = true };
        if d & 0x10 != 0 && d & 7 == 0 && self.buf.is_empty() { self.key = p.first().is_some_and(|x| x & 1 == 0) }
        self.buf.extend_from_slice(p);
    }
}

/// Puts a stream's own time (its RTP stamps) on a clock shared with the other streams of the same sender: on the sender's wall
/// clock once it has reported it, and until then (or without reports) by when its fastest packets arrived.
pub struct Clock { rate: i64, sr: Option<i64>, stamps: Unwrap, fast: [i64; 2], turned: Instant }
/// How far a stream's own time (µs) is from each shared clock.
#[derive(Clone, Copy, Default, Debug, PartialEq)]
pub struct Base { pub wall: Option<i64>, pub came: Option<i64> }
impl Base {
    /// A moment of `self`'s stream in the own time of `other`'s.
    pub fn onto(self, other: Base, at: i64) -> Option<i64> { self.wall.zip(other.wall).or(self.came.zip(other.came)).map(|(a, b)| at + a - b) }
}
impl Clock {
    pub fn new(rate: i64) -> Self { Self { rate, sr: None, stamps: Default::default(), fast: [i64::MAX; 2], turned: Instant::now() } }
    pub fn own(&self, ts: i64) -> i64 { ts * 1_000_000 / self.rate }
    pub fn report(&mut self, ntp: u64, rtp: u32, near: i64) {
        // The report's stamp is put next to the stream's own (already unwrapped) ones.
        self.stamps.last = Some(near);
        let rtp = self.stamps.next(rtp, 32);
        let us = ((ntp >> 32) as i64) * 1_000_000 + (((ntp & 0xffff_ffff) * 1_000_000) >> 32) as i64;
        self.sr = Some(us - self.own(rtp));
    }
    /// The last packet of the picture (or sound) stamped `ts` is here.
    pub fn came(&mut self, ts: i64, now: i64) {
        if self.turned.elapsed() > Duration::from_secs(8) { self.fast = [self.fast[1], i64::MAX]; self.turned = Instant::now(); }
        self.fast[1] = self.fast[1].min(now - self.own(ts));
    }
    pub fn base(&self) -> Base { let f = self.fast[0].min(self.fast[1]); Base { wall: self.sr, came: (f != i64::MAX).then_some(f) } }
}
pub fn now_us() -> i64 { static T: std::sync::LazyLock<Instant> = std::sync::LazyLock::new(Instant::now); T.elapsed().as_micros() as i64 }

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn two_streams_share_a_clock() {
        let (mut a, mut v) = (Clock::new(48000), Clock::new(90000));
        a.came(48_000, 5_000_000); a.came(96_000, 6_090_000); v.came(900_000, 5_000_000);  // a's second packet was late: ignored
        assert_eq!(v.base().onto(a.base(), v.own(990_000)), Some(2_000_000));
        a.report(10 << 32, 48_000, 48_000); assert_eq!(v.base().onto(a.base(), v.own(990_000)), Some(2_000_000), "one report alone says nothing");
        v.report(10 << 32, 990_000, 990_000); assert_eq!(v.base().onto(a.base(), v.own(990_000)), Some(1_000_000));
    }
    #[test]
    fn numbers_go_past_their_end() { let mut u = Unwrap::default(); assert_eq!(u.next(65534, 16), 65534); assert_eq!(u.next(1, 16), 65537); assert_eq!(u.next(65535, 16), 65535); assert_eq!(u.next(3, 16), 65539); }
    #[test]
    fn packets_come_out_in_order() {
        let mut o = Order::new(Duration::from_millis(50)); let b = Bytes::from_static(b"x");
        o.push(10, 0, false, b.clone()); assert!(o.pop().is_some());
        o.push(12, 0, true, b.clone()); assert!(o.pop().is_none(), "11 may still come");
        o.push(11, 0, false, b.clone()); assert!(!o.pop().unwrap().0); assert!(!o.pop().unwrap().0);
        o.push(15, 0, true, b); std::thread::sleep(Duration::from_millis(60)); assert!(o.pop().unwrap().0); assert_eq!(o.lost, 2);
    }
    #[test]
    fn a_split_picture_is_joined() {
        let mut f = Frames::new(Codec::H264);
        assert!(f.push(false, 1, false, &[0x67, 1, 2]).is_none());
        assert!(f.push(false, 1, false, &[0x7c, 0x85, 9, 9]).is_none());
        let u = f.push(false, 1, true, &[0x7c, 0x45, 8]).unwrap();
        assert!(u.key); assert_eq!(u.data, [0, 0, 0, 1, 0x67, 1, 2, 0, 0, 0, 1, 0x65, 9, 9, 8]);
        assert!(f.push(true, 2, true, &[0x41, 1]).is_none(), "after a loss nothing is shown until a key picture"); assert!(f.waiting());
    }
}
