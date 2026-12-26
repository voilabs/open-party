//! The camera: a small square picture twenty times a second, drawn here and sent as H.264 to the others in the call.
use std::sync::{Arc, atomic::{AtomicBool, AtomicU32, Ordering::Relaxed}, mpsc};
use std::time::Duration;
use super::{Picture, Unit, mic::fake};

pub const SIDE: usize = 320;
pub const FPS: u32 = 20;
pub enum Shot { /// Mirrored, for the person themselves.
    Mine(Picture), Sent(Unit), /// The camera is gone.
    Gone }
/// The camera while it is open; its light goes out once this is dropped.
pub struct Camera { stop: Arc<AtomicBool>, key: Arc<AtomicBool>, bits: Arc<AtomicU32>, shrink: Arc<AtomicU32> }
impl Drop for Camera { fn drop(&mut self) { self.stop.store(true, Relaxed) } }
impl Camera {
    pub fn open(id: String, out: impl Fn(Shot) + Send + 'static) -> anyhow::Result<Self> {
        let me = Self { stop: Default::default(), key: Default::default(), bits: Arc::new(AtomicU32::new(220_000)), shrink: Arc::new(AtomicU32::new(1)) }; let (stop, key, bits, shrink) = (me.stop.clone(), me.key.clone(), me.bits.clone(), me.shrink.clone());
        let (ok, opened) = mpsc::channel();
        std::thread::Builder::new().name("camera".into()).spawn(move || {
            let mut eyes = match Eyes::open(&id) { Ok(e) => { let _ = ok.send(Ok(())); e } Err(e) => { let _ = ok.send(Err(e)); return } };
            let mut enc: Option<(Encoder, u32, u32)> = None; let (mut n, mut fails) = (0i64, 0);
            while !stop.load(Relaxed) {
                let f = match eyes.next() { Ok(Some(f)) => f, Ok(None) => continue, Err(e) => { eprintln!("camera: {e}"); return out(Shot::Gone) } };
                if let Some(p) = f.mirrored() { out(Shot::Mine(p)) }
                let (b, s) = (bits.load(Relaxed), shrink.load(Relaxed)); let f = if s > 1 { f.half() } else { f };
                if enc.as_ref().is_none_or(|e| e.2 != s) { match Encoder::new(f.side as u32, b) { Ok(e) => enc = Some((e, b, s)), Err(e) => { eprintln!("camera encoder: {e}"); return out(Shot::Gone) } } }
                let e = enc.as_mut().unwrap(); if e.1 != b { e.1 = b; e.0.rate(b) }
                match e.0.encode(&f, n * 1_000_000 / FPS as i64, key.swap(false, Relaxed), &mut |u| out(Shot::Sent(u))) { Ok(()) => fails = 0, Err(x) => { eprintln!("camera encoder: {x}"); enc = None; fails += 1; if fails > 5 { return out(Shot::Gone) } } } n += 1;
            }
        })?;
        opened.recv_timeout(Duration::from_secs(10)).map_err(|_| anyhow::anyhow!("the camera does not answer"))??; Ok(me)
    }
    /// Someone new is watching, or lost a piece.
    pub fn key(&self) { self.key.store(true, Relaxed) }
    pub fn limit(&self, bits: u32, shrink: u32) { self.bits.store(bits, Relaxed); self.shrink.store(shrink, Relaxed) }
}
/// Square NV12.
pub struct Frame { pub side: usize, pub y: Vec<u8>, pub uv: Vec<u8> }
impl Frame {
    /// The middle of any picture, brought to `SIDE`.
    pub fn cut(y: &[u8], uv: &[u8], pitch: usize, w: usize, h: usize) -> Self {
        let n = w.min(h) & !1; let (ox, oy) = (((w - n) / 2) & !1, ((h - n) / 2) & !1);
        // Every new point is the mean of the ones it covers, so a large picture does not shimmer when made small.
        let shrink = |src: &[u8], ox: usize, oy: usize, n: usize, side: usize, ch: usize| { let mut out = vec![0u8; side * side * ch];
            let span: Vec<(usize, usize)> = (0..side).map(|i| { let a = i * n / side; (a, ((i + 1) * n / side).max(a + 1)) }).collect();
            for (j, &(y0, y1)) in span.iter().enumerate() { for (i, &(x0, x1)) in span.iter().enumerate() { for c in 0..ch { let mut s = 0u32; for yy in y0..y1 { let r = (oy + yy) * pitch; for xx in x0..x1 { s += src[r + (ox + xx) * ch + c] as u32 } } out[(j * side + i) * ch + c] = (s / ((y1 - y0) * (x1 - x0)) as u32) as u8 } } } out };
        Self { side: SIDE, y: shrink(y, ox, oy, n, SIDE, 1), uv: shrink(uv, ox / 2, oy / 2, n / 2, SIDE / 2, 2) }
    }
    fn half(&self) -> Self { let s = self.side; let mean = |p: &[u8], w: usize, ch: usize| { let n = w / 2; let mut o = vec![0u8; n * n * ch]; for j in 0..n { for i in 0..n { for c in 0..ch { let q = |x: usize, y: usize| p[(y * w + x) * ch + c] as u32; o[(j * n + i) * ch + c] = ((q(2 * i, 2 * j) + q(2 * i + 1, 2 * j) + q(2 * i, 2 * j + 1) + q(2 * i + 1, 2 * j + 1)) / 4) as u8 } } } o };
        Self { side: s / 2, y: mean(&self.y, s, 1), uv: mean(&self.uv, s / 2, 2) } }
    fn mirrored(&self) -> Option<Picture> {
        let mut b = super::decode::paint(&self.y, &self.uv, self.side, self.side, self.side, false, false)?; for row in b.chunks_exact_mut(self.side * 4) { for i in 0..self.side / 2 { let j = self.side - 1 - i; for k in 0..4 { row.swap(i * 4 + k, j * 4 + k) } } }
        Some(Picture { w: self.side as u32, h: self.side as u32, bgra: b, at: 0 })
    }
}
/// A ball that runs in a circle, for trying a call without a camera.
struct Drawn { n: u64, from: std::time::Instant }
impl Drawn { fn next(&mut self) -> Frame { let at = Duration::from_millis(self.n * 1000 / FPS as u64); if let Some(w) = at.checked_sub(self.from.elapsed()) { std::thread::sleep(w) } self.n += 1; let a = self.n as f32 * 0.12; let (cx, cy) = (160. + 80. * a.cos(), 160. + 80. * a.sin());
    let y = (0..SIDE * SIDE).map(|i| { let (x, y) = ((i % SIDE) as f32, (i / SIDE) as f32); if (x - cx).hypot(y - cy) < 34. { 225 } else { 60 + (y / 4.) as u8 } }).collect(); Frame { side: SIDE, y, uv: (0..SIDE * SIDE / 4).flat_map(|i| [(110 + i % (SIDE / 2) / 4) as u8, 150]).collect() } } }
enum Eyes { Drawn(Drawn), Real(real::Reader) }
impl Eyes {
    fn open(id: &str) -> anyhow::Result<Self> { if fake() { return Ok(Self::Drawn(Drawn { n: 0, from: std::time::Instant::now() })) } Ok(Self::Real(real::Reader::open(id)?)) }
    fn next(&mut self) -> anyhow::Result<Option<Frame>> { match self { Self::Drawn(d) => Ok(Some(d.next())), Self::Real(r) => r.next() } }
}
/// (id, name) of every camera. Slow: not for the thread that draws.
pub fn cameras() -> Vec<(String, String)> { if fake() { return vec![("drawn".into(), "Drawn camera".into())] } real::list() }
pub use real::Encoder;

#[cfg(windows)]
mod real {
    use super::*;
    use std::mem::ManuallyDrop;
    use anyhow::{Result, anyhow, bail};
    use windows::{Win32::{Media::MediaFoundation::*, System::{Com::*, Variant::VARIANT}}, core::{GUID, Interface, PWSTR}};

    fn begin() -> Result<()> { unsafe { let _ = CoInitializeEx(None, COINIT_MULTITHREADED); MFStartup(MF_VERSION, MFSTARTUP_LITE)?; Ok(()) } }
    fn text(a: &IMFActivate, k: &GUID) -> String { unsafe { let (mut p, mut n) = (PWSTR::null(), 0); if a.GetAllocatedString(k, &mut p, &mut n).is_err() { return String::new() } let s = p.to_string().unwrap_or_default(); CoTaskMemFree(Some(p.0 as _)); s } }
    fn found() -> Result<Vec<IMFActivate>> { unsafe {
        begin()?; let mut a = None; MFCreateAttributes(&mut a, 1)?; let a = a.ok_or_else(|| anyhow!("no attributes"))?; a.SetGUID(&MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE, &MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_GUID)?;
        let (mut l, mut n) = (std::ptr::null_mut::<Option<IMFActivate>>(), 0u32); MFEnumDeviceSources(&a, &mut l, &mut n)?; let v = (0..n as usize).filter_map(|i| std::ptr::read(l.add(i))).collect(); CoTaskMemFree(Some(l as _)); Ok(v)
    } }
    const LINK: &GUID = &MF_DEVSOURCE_ATTRIBUTE_SOURCE_TYPE_VIDCAP_SYMBOLIC_LINK;
    pub fn list() -> Vec<(String, String)> { found().unwrap_or_default().iter().map(|a| (text(a, LINK), text(a, &MF_DEVSOURCE_ATTRIBUTE_FRIENDLY_NAME))).filter(|x| !x.1.is_empty()).collect() }

    pub struct Reader { r: IMFSourceReader, source: IMFMediaSource, w: usize, h: usize, due: i64 }
    const FIRST: u32 = MF_SOURCE_READER_FIRST_VIDEO_STREAM.0 as u32;
    fn pair(v: u64) -> (u32, u32) { ((v >> 32) as u32, v as u32) }
    impl Reader {
        pub fn open(id: &str) -> Result<Self> { unsafe {
            let all = found()?; let one = all.iter().find(|a| !id.is_empty() && text(a, LINK) == id).or(all.first()).ok_or_else(|| anyhow!("no camera"))?; let source: IMFMediaSource = one.ActivateObject()?;
            let mut a = None; MFCreateAttributes(&mut a, 1)?; let a = a.ok_or_else(|| anyhow!("no attributes"))?; a.SetUINT32(&MF_SOURCE_READER_ENABLE_ADVANCED_VIDEO_PROCESSING, 1)?;
            let r = MFCreateSourceReaderFromMediaSource(&source, &a)?;
            // The smallest picture that still fills the circle, from the ones the camera offers.
            let mut best: Option<(u64, u32)> = None; for i in 0..400 { let Ok(t) = r.GetNativeMediaType(FIRST, i) else { break }; let (w, h) = pair(t.GetUINT64(&MF_MT_FRAME_SIZE).unwrap_or(0)); let (a, b) = pair(t.GetUINT64(&MF_MT_FRAME_RATE).unwrap_or(0)); let fps = a as f32 / b.max(1) as f32; if w == 0 || h == 0 { continue }
                let cost = w as u64 * h as u64 + if h.min(w) < 320 { 40_000_000 } else { 0 } + if fps < 19. { 20_000_000 } else { (fps as u64).saturating_sub(30) * 1000 }; if best.is_none_or(|b| cost < b.0) { best = Some((cost, i)) } }
            if let Some((_, i)) = best { let t = r.GetNativeMediaType(FIRST, i)?; r.SetCurrentMediaType(FIRST, None, &t)?; }
            let t = MFCreateMediaType()?; t.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Video)?; t.SetGUID(&MF_MT_SUBTYPE, &MFVideoFormat_NV12)?; r.SetCurrentMediaType(FIRST, None, &t)?;
            let mut me = Self { r, source, w: 0, h: 0, due: i64::MIN }; me.shape()?; Ok(me)
        } }
        fn shape(&mut self) -> Result<()> { unsafe { let (w, h) = pair(self.r.GetCurrentMediaType(FIRST)?.GetUINT64(&MF_MT_FRAME_SIZE)?); (self.w, self.h) = (w as usize, h as usize); if w < 16 || h < 16 { bail!("odd picture") } Ok(()) } }
        /// `None`: nothing to show this time.
        pub fn next(&mut self) -> Result<Option<Frame>> { unsafe {
            let (mut flags, mut at, mut s) = (0u32, 0i64, None); self.r.ReadSample(FIRST, 0, None, Some(&mut flags), Some(&mut at), Some(&mut s))?;
            if flags & (MF_SOURCE_READERF_ERROR.0 | MF_SOURCE_READERF_ENDOFSTREAM.0) as u32 != 0 { bail!("the camera stopped") } if flags & MF_SOURCE_READERF_CURRENTMEDIATYPECHANGED.0 as u32 != 0 { self.shape()? }
            let Some(s) = s else { return Ok(None) }; let step = 10_000_000 / FPS as i64; if at < self.due { return Ok(None) } self.due = if at - self.due.max(0) > step * 4 { at + step - step / 4 } else { self.due + step };
            let b = s.ConvertToContiguousBuffer()?; let (mut p, mut n) = (std::ptr::null_mut(), 0); b.Lock(&mut p, None, Some(&mut n))?; let (w, h) = (self.w, self.h);
            // Some cameras' rows are longer than the picture is wide.
            let pitch = (n as usize * 2 / 3 / h).max(w); let r = if n as usize >= pitch * h * 3 / 2 { let all = std::slice::from_raw_parts(p, n as usize); Some(Frame::cut(all, &all[pitch * h..], pitch, w, h)) } else { None }; b.Unlock()?; Ok(r)
        } }
    }
    impl Drop for Reader { fn drop(&mut self) { unsafe { let _ = self.source.Shutdown(); } } }

    /// Windows' own H.264 encoder.
    pub struct Encoder { mft: IMFTransform, api: ICodecAPI, head: Vec<u8>, own: Option<u32> }
    impl Encoder {
        pub fn new(side: u32, bits: u32) -> Result<Self> { unsafe {
            begin()?; let mft: IMFTransform = CoCreateInstance(&CLSID_MSH264EncoderMFT, None, CLSCTX_INPROC_SERVER)?; let api: ICodecAPI = mft.cast()?;
            let shape = |t: &IMFMediaType| -> Result<()> { t.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Video)?; t.SetUINT64(&MF_MT_FRAME_SIZE, (side as u64) << 32 | side as u64)?; t.SetUINT64(&MF_MT_FRAME_RATE, (FPS as u64) << 32 | 1)?; t.SetUINT64(&MF_MT_PIXEL_ASPECT_RATIO, 1 << 32 | 1)?; t.SetUINT32(&MF_MT_INTERLACE_MODE, MFVideoInterlace_Progressive.0 as u32)?; Ok(()) };
            let o = MFCreateMediaType()?; shape(&o)?; o.SetGUID(&MF_MT_SUBTYPE, &MFVideoFormat_H264)?; o.SetUINT32(&MF_MT_AVG_BITRATE, bits)?; o.SetUINT32(&MF_MT_MPEG2_PROFILE, eAVEncH264VProfile_Base.0 as u32)?;
            for (k, v) in [(&CODECAPI_AVEncCommonRateControlMode, VARIANT::from(eAVEncCommonRateControlMode_CBR.0 as u32)), (&CODECAPI_AVLowLatencyMode, VARIANT::from(true)), (&CODECAPI_AVEncMPVGOPSize, VARIANT::from(FPS * 30)), (&CODECAPI_AVEncCommonMeanBitRate, VARIANT::from(bits))] { let _ = api.SetValue(k, &v); }
            mft.SetOutputType(0, &o, 0)?; let i = MFCreateMediaType()?; shape(&i)?; i.SetGUID(&MF_MT_SUBTYPE, &MFVideoFormat_NV12)?; mft.SetInputType(0, &i, 0)?;
            let mut b = vec![0u8; 512]; let mut n = 0; let head = if mft.GetOutputCurrentType(0)?.GetBlob(&MF_MT_MPEG_SEQUENCE_HEADER, &mut b, Some(&mut n)).is_ok() { b.truncate(n as usize); b } else { vec![] };
            let info = mft.GetOutputStreamInfo(0)?; let own = (info.dwFlags & (MFT_OUTPUT_STREAM_PROVIDES_SAMPLES.0 | MFT_OUTPUT_STREAM_CAN_PROVIDE_SAMPLES.0) as u32 == 0).then_some(info.cbSize.max(side * side * 2));
            mft.ProcessMessage(MFT_MESSAGE_NOTIFY_BEGIN_STREAMING, 0)?; mft.ProcessMessage(MFT_MESSAGE_NOTIFY_START_OF_STREAM, 0)?; Ok(Self { mft, api, head, own })
        } }
        pub fn rate(&self, bits: u32) { unsafe { let _ = self.api.SetValue(&CODECAPI_AVEncCommonMeanBitRate, &VARIANT::from(bits)); } }
        pub fn encode(&mut self, f: &Frame, at: i64, key: bool, out: &mut dyn FnMut(Unit)) -> Result<()> { unsafe {
            if key { let _ = self.api.SetValue(&CODECAPI_AVEncVideoForceKeyFrame, &VARIANT::from(1u32)); }
            let n = f.y.len() + f.uv.len(); let b = MFCreateMemoryBuffer(n as u32)?; let mut p = std::ptr::null_mut(); b.Lock(&mut p, None, None)?; std::ptr::copy_nonoverlapping(f.y.as_ptr(), p, f.y.len()); std::ptr::copy_nonoverlapping(f.uv.as_ptr(), p.add(f.y.len()), f.uv.len()); b.Unlock()?; b.SetCurrentLength(n as u32)?;
            let s = MFCreateSample()?; s.AddBuffer(&b)?; s.SetSampleTime(at * 10)?; s.SetSampleDuration(10_000_000 / FPS as i64)?; self.mft.ProcessInput(0, &s, 0)?;
            loop {
                let sample = match self.own { Some(n) => { let s = MFCreateSample()?; s.AddBuffer(&MFCreateMemoryBuffer(n)?)?; Some(s) } None => None };
                let mut o = [MFT_OUTPUT_DATA_BUFFER { dwStreamID: 0, pSample: ManuallyDrop::new(sample), dwStatus: 0, pEvents: ManuallyDrop::new(None) }]; let mut st = 0; let r = self.mft.ProcessOutput(0, &mut o, &mut st); let [o] = o; let sample = ManuallyDrop::into_inner(o.pSample); drop(ManuallyDrop::into_inner(o.pEvents));
                if let Err(e) = r { if e.code() == MF_E_TRANSFORM_NEED_MORE_INPUT { return Ok(()) } return Err(e.into()) } let Some(s) = sample else { continue };
                let b = s.ConvertToContiguousBuffer()?; let (mut p, mut n) = (std::ptr::null_mut(), 0); b.Lock(&mut p, None, Some(&mut n))?; let mut data = std::slice::from_raw_parts(p, n as usize).to_vec(); b.Unlock()?;
                let key = nals(&data).any(|n| n[0] & 31 == 5); if key && !nals(&data).any(|n| n[0] & 31 == 7) { let mut d = self.head.clone(); d.append(&mut data); data = d } out(Unit { data, at: s.GetSampleTime().unwrap_or(0) / 10, key })
            }
        } }
    }
}
/// Windows has a camera of its own here; elsewhere nobody has tried one yet, so there is none.
#[cfg(not(windows))]
mod real {
    use super::*;
    use anyhow::{Result, bail};
    pub struct Reader; impl Reader { pub fn open(_: &str) -> Result<Self> { bail!("no camera support on this system yet") } pub fn next(&mut self) -> Result<Option<Frame>> { bail!("no camera") } }
    pub fn list() -> Vec<(String, String)> { vec![] }
    pub struct Encoder; impl Encoder { pub fn new(_: u32, _: u32) -> Result<Self> { bail!("no encoder") } pub fn rate(&self, _: u32) {} pub fn encode(&mut self, _: &Frame, _: i64, _: bool, _: &mut dyn FnMut(Unit)) -> Result<()> { Ok(()) } }
}
/// The parts of an Annex B stream, without the marks between them.
pub fn nals(d: &[u8]) -> impl Iterator<Item = &[u8]> {
    let mut at: Vec<(usize, usize)> = vec![]; let mut i = 0; while i + 3 <= d.len() { if d[i] == 0 && d[i + 1] == 0 && d[i + 2] == 1 { at.push((if i > 0 && d[i - 1] == 0 { i - 1 } else { i }, i + 3)); i += 3 } else { i += 1 } }
    let ends: Vec<usize> = at.iter().skip(1).map(|a| a.0).chain([d.len()]).collect(); at.into_iter().zip(ends).filter(|(a, e)| e > &a.1).map(move |(a, e)| &d[a.1..e])
}
/// One picture as the bodies of its packets (RFC 6184: whole parts, or a large one in pieces).
pub fn packets(d: &[u8]) -> Vec<Vec<u8>> {
    const MOST: usize = 1150; let mut v = vec![];
    for n in nals(d) { if n[0] & 31 == 9 { continue } if n.len() <= MOST { v.push(n.to_vec()); continue } let (head, body) = (n[0], &n[1..]); let k = body.chunks(MOST - 2).count(); for (i, c) in body.chunks(MOST - 2).enumerate() { let mut p = vec![(head & 0xe0) | 28, (head & 31) | if i == 0 { 0x80 } else if i + 1 == k { 0x40 } else { 0 }]; p.extend_from_slice(c); v.push(p) } } v
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::media::{decode::Decoder, rtp::{Codec, Frames}};
    /// Drawn, encoded, cut into packets, put together, decoded: the ball is still where it was.
    #[cfg(windows)]
    #[test]
    fn a_face_survives_the_trip() {
        for shrink in [false, true] {
            let mut eyes = Drawn { n: 0, from: std::time::Instant::now() - Duration::from_secs(60) }; let side = if shrink { 160 } else { 320 }; let mut e = Encoder::new(side, 150_000).unwrap(); let mut d = Decoder::new(Codec::H264, side, side, false).unwrap(); let mut fr = Frames::new(Codec::H264); let (mut got, mut size, mut keys, mut good) = (0, 0, 0, 0);
            for k in 0..60 { let f = eyes.next(); let f = if shrink { f.half() } else { f }; let mut units = vec![]; e.encode(&f, k * 50_000, k == 30, &mut |u| units.push(u)).unwrap();
                for u in units { size += u.data.len(); keys += u.key as u32; let p = packets(&u.data); let n = p.len(); for (i, b) in p.iter().enumerate() { if let Some(u) = fr.push(false, k * 4500, i + 1 == n, b) { d.decode(&u, &mut |p| { got += 1; let s = side as f32 / 320.; let a = (u.at / 4500 + 1) as f32 * 0.12; let (x, y) = (((160. + 80. * a.cos()) * s) as usize, ((160. + 80. * a.sin()) * s) as usize); if p.bgra[(y * p.w as usize + x) * 4 + 1] > 170 { good += 1 } }).unwrap(); } } } }
            assert!(got >= 55 && good >= got - 3, "{got} pictures, {good} right"); assert_eq!(keys, 2); assert!(size * 8 / 3 < 330_000, "{} bit/s", size * 8 / 3);
        }
    }
}
