//! Opus, both ways. libopus translated to Rust; this is the only place that touches its raw calls.
use unsafe_libopus as o;

pub struct Decoder { raw: *mut o::OpusDecoder, channels: usize }
unsafe impl Send for Decoder {}
impl Decoder {
    pub fn new(channels: usize) -> Option<Self> { let mut e = 0; let raw = unsafe { o::opus_decoder_create(48000, channels as i32, &mut e) }; (!raw.is_null() && e == 0).then_some(Self { raw, channels }) }
    /// One packet's samples (interleaved). An empty packet asks for a guess at a lost one (20 ms).
    pub fn decode(&mut self, data: &[u8], out: &mut Vec<f32>) -> bool {
        out.resize(5760 * self.channels, 0.);
        let n = unsafe { if data.is_empty() { o::opus_decode_float(self.raw, std::ptr::null(), 0, out.as_mut_ptr(), 960, 0) } else { o::opus_decode_float(self.raw, data.as_ptr(), data.len() as i32, out.as_mut_ptr(), 5760, 0) } };
        out.truncate(n.max(0) as usize * self.channels); n > 0
    }
}
impl Drop for Decoder { fn drop(&mut self) { unsafe { o::opus_decoder_destroy(self.raw) } } }

/// Speech, one channel, 20 ms at a time.
pub struct Encoder { raw: *mut o::OpusEncoder }
unsafe impl Send for Encoder {}
impl Encoder {
    pub fn new() -> Option<Self> {
        let mut e = 0; let raw = unsafe { o::opus_encoder_create(48000, 1, o::OPUS_APPLICATION_VOIP, &mut e) }; if raw.is_null() || e != 0 { return None }
        unsafe { o::opus_encoder_ctl!(raw, o::OPUS_SET_BITRATE_REQUEST, 40000i32); o::opus_encoder_ctl!(raw, o::OPUS_SET_INBAND_FEC_REQUEST, 1i32); }
        Some(Self { raw })
    }
    pub fn rate(&mut self, bits: i32) { unsafe { o::opus_encoder_ctl!(self.raw, o::OPUS_SET_BITRATE_REQUEST, bits); } }
    pub fn encode(&mut self, pcm: &[f32]) -> Option<Vec<u8>> {
        let mut b = vec![0u8; 1275]; let n = unsafe { o::opus_encode_float(self.raw, pcm.as_ptr(), pcm.len() as i32, b.as_mut_ptr(), b.len() as i32) };
        (n > 0).then(|| { b.truncate(n as usize); b })
    }
}
impl Drop for Encoder { fn drop(&mut self) { unsafe { o::opus_encoder_destroy(self.raw) } } }

#[cfg(test)]
mod tests {
    #[test]
    fn a_tone_survives_the_trip() {
        let (mut e, mut d) = (super::Encoder::new().unwrap(), super::Decoder::new(2).unwrap()); let mut loud = 0f32; let mut out = vec![];
        for k in 0..20 { let pcm: Vec<f32> = (0..960).map(|i| 0.5 * ((k * 960 + i) as f32 * 0.0576).sin()).collect(); assert!(d.decode(&e.encode(&pcm).unwrap(), &mut out)); assert_eq!(out.len(), 1920); loud = out.iter().fold(loud, |a, x| a.max(x.abs())); }
        assert!(loud > 0.3 && loud < 0.8, "{loud}");
    }
}
