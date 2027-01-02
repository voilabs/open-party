//! The room's picture and sound: packets in, frames and samples out, both on one clock.
pub mod audio;
pub mod camera;
pub mod decode;
pub mod mic;
pub mod opus;
pub mod rtp;
pub mod smooth;
pub mod video;

/// One encoded picture (Annex B for H.264) with its moment on the room's clock, in µs.
pub struct Unit { pub data: Vec<u8>, pub at: i64, pub key: bool }

/// A decoded picture, ready to draw (BGRA).
pub struct Picture { pub w: u32, pub h: u32, pub bgra: Vec<u8>, pub at: i64 }
impl Picture {
    pub fn square(self) -> Self {
        let n = self.w.min(self.h) as usize; if self.w == self.h || n == 0 { return self } let (w, x, y) = (self.w as usize, (self.w as usize - n) / 2, (self.h as usize - n) / 2);
        let bgra = (0..n).flat_map(|j| { let a = ((y + j) * w + x) * 4; self.bgra[a..a + n * 4].iter().copied() }).collect(); Self { w: n as u32, h: n as u32, bgra, at: self.at }
    }
}
