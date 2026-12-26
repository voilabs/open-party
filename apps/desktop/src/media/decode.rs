//! Encoded pictures in, drawable ones out. On Windows this is Media Foundation, on the graphics card when it can; elsewhere OpenH264.
use super::{Picture, Unit, rtp::Codec};

#[cfg(windows)]
pub use win::Decoder;
#[cfg(not(windows))]
pub use soft::Decoder;

pub fn paint(y: &[u8], uv: &[u8], pitch: usize, w: usize, h: usize, hd: bool, full: bool) -> Option<Vec<u8>> {
    let img = yuv::YuvBiPlanarImage { y_plane: y, y_stride: pitch as u32, uv_plane: uv, uv_stride: pitch as u32, width: w as u32, height: h as u32 };
    let mut out = vec![0u8; w * h * 4];
    yuv::yuv_nv12_to_bgra(&img, &mut out, w as u32 * 4, if full { yuv::YuvRange::Full } else { yuv::YuvRange::Limited }, if hd { yuv::YuvStandardMatrix::Bt709 } else { yuv::YuvStandardMatrix::Bt601 }, yuv::YuvConversionMode::Balanced).ok()?;
    Some(out)
}

#[cfg(windows)]
mod win {
    use super::*;
    use std::mem::ManuallyDrop;
    use anyhow::{Result, anyhow, bail};
    use windows::{Win32::{Graphics::{Direct3D::*, Direct3D11::*}, Media::MediaFoundation::*, System::Com::*}, core::Interface};

    pub struct Decoder { mft: IMFTransform, w: usize, h: usize, alloc_h: usize, own: Option<u32>, hd: bool, full: bool, pub hardware: bool, _manager: Option<IMFDXGIDeviceManager> }
    fn pack(v: u64) -> (u32, u32) { ((v >> 32) as u32, v as u32) }
    impl Decoder {
        /// Used from the thread that made it.
        pub fn new(codec: Codec, w: u32, h: u32, card: bool) -> Result<Self> { unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED); MFStartup(MF_VERSION, MFSTARTUP_LITE)?;
            let kind = match codec { Codec::H264 => MFVideoFormat_H264, Codec::Vp8 => MFVideoFormat_VP80 };
            let want = MFT_REGISTER_TYPE_INFO { guidMajorType: MFMediaType_Video, guidSubtype: kind };
            let (mut list, mut n) = (std::ptr::null_mut::<Option<IMFActivate>>(), 0u32);
            MFTEnumEx(MFT_CATEGORY_VIDEO_DECODER, MFT_ENUM_FLAG_SYNCMFT | MFT_ENUM_FLAG_LOCALMFT | MFT_ENUM_FLAG_SORTANDFILTER, Some(&want), None, &mut list, &mut n)?;
            let found: Vec<Option<IMFActivate>> = (0..n as usize).map(|i| std::ptr::read(list.add(i))).collect(); CoTaskMemFree(Some(list as _));
            let act = found.into_iter().flatten().next().ok_or_else(|| anyhow!("no decoder for {codec:?}"))?;
            let mft: IMFTransform = act.ActivateObject()?;
            let mut manager = None;
            if let Ok(a) = mft.GetAttributes() {
                let _ = a.SetUINT32(&MF_LOW_LATENCY, 1);
                if card && a.GetUINT32(&MF_SA_D3D11_AWARE).unwrap_or(0) == 1 { manager = Self::card(&mft).ok() }
            }
            let t = MFCreateMediaType()?; t.SetGUID(&MF_MT_MAJOR_TYPE, &MFMediaType_Video)?; t.SetGUID(&MF_MT_SUBTYPE, &kind)?;
            t.SetUINT64(&MF_MT_FRAME_SIZE, ((w as u64) << 32) | h as u64)?; t.SetUINT32(&MF_MT_INTERLACE_MODE, MFVideoInterlace_MixedInterlaceOrProgressive.0 as u32)?;
            mft.SetInputType(0, &t, 0)?;
            let mut me = Self { mft, w: 0, h: 0, alloc_h: 0, own: None, hd: true, full: false, hardware: manager.is_some(), _manager: manager };
            me.shape()?;
            me.mft.ProcessMessage(MFT_MESSAGE_NOTIFY_BEGIN_STREAMING, 0)?; me.mft.ProcessMessage(MFT_MESSAGE_NOTIFY_START_OF_STREAM, 0)?;
            Ok(me)
        } }
        unsafe fn card(mft: &IMFTransform) -> Result<IMFDXGIDeviceManager> { unsafe {
            let mut dev: Option<ID3D11Device> = None;
            D3D11CreateDevice(None, D3D_DRIVER_TYPE_HARDWARE, Default::default(), D3D11_CREATE_DEVICE_VIDEO_SUPPORT | D3D11_CREATE_DEVICE_BGRA_SUPPORT, None, D3D11_SDK_VERSION, Some(&mut dev), None, None)?;
            let dev = dev.ok_or_else(|| anyhow!("no device"))?; let _ = dev.cast::<ID3D11Multithread>()?.SetMultithreadProtected(true);
            let (mut token, mut m) = (0, None); MFCreateDXGIDeviceManager(&mut token, &mut m)?; let m = m.ok_or_else(|| anyhow!("no manager"))?;
            m.ResetDevice(&dev, token)?; mft.ProcessMessage(MFT_MESSAGE_SET_D3D_MANAGER, m.as_raw() as usize)?; Ok(m)
        } }
        /// Takes the picture format the stream turned out to have.
        unsafe fn shape(&mut self) -> Result<()> { unsafe {
            for i in 0.. {
                let t = self.mft.GetOutputAvailableType(0, i)?; if t.GetGUID(&MF_MT_SUBTYPE)? != MFVideoFormat_NV12 { continue }
                self.mft.SetOutputType(0, &t, 0)?;
                let (w, h) = pack(t.GetUINT64(&MF_MT_FRAME_SIZE).unwrap_or(0)); (self.w, self.h, self.alloc_h) = (w as usize, h as usize, h as usize);
                let mut a = MFVideoArea::default(); let b = std::slice::from_raw_parts_mut(&raw mut a as *mut u8, size_of::<MFVideoArea>());
                if t.GetBlob(&MF_MT_MINIMUM_DISPLAY_APERTURE, b, None).is_ok() && a.Area.cx > 0 && a.Area.cy > 0 { (self.w, self.h) = (a.Area.cx as usize, a.Area.cy as usize) }
                self.hd = match t.GetUINT32(&MF_MT_YUV_MATRIX) { Ok(m) if m == MFVideoTransferMatrix_BT601.0 as u32 => false, Ok(m) if m == MFVideoTransferMatrix_BT709.0 as u32 => true, _ => self.h > 576 };
                self.full = t.GetUINT32(&MF_MT_VIDEO_NOMINAL_RANGE).is_ok_and(|r| r == MFNominalRange_0_255.0 as u32);
                let info = self.mft.GetOutputStreamInfo(0)?;
                self.own = (info.dwFlags & (MFT_OUTPUT_STREAM_PROVIDES_SAMPLES.0 | MFT_OUTPUT_STREAM_CAN_PROVIDE_SAMPLES.0) as u32 == 0).then_some(info.cbSize.max(1));
                return Ok(());
            }
            bail!("no NV12")
        } }
        pub fn decode(&mut self, u: &Unit, out: &mut dyn FnMut(Picture)) -> Result<()> { unsafe {
            let b = MFCreateMemoryBuffer(u.data.len() as u32)?; let mut p = std::ptr::null_mut(); b.Lock(&mut p, None, None)?;
            std::ptr::copy_nonoverlapping(u.data.as_ptr(), p, u.data.len()); b.Unlock()?; b.SetCurrentLength(u.data.len() as u32)?;
            let s = MFCreateSample()?; s.AddBuffer(&b)?; s.SetSampleTime(u.at * 10)?;
            if let Err(e) = self.mft.ProcessInput(0, &s, 0) { if e.code() != MF_E_NOTACCEPTING { return Err(e.into()) } self.drain(out)?; self.mft.ProcessInput(0, &s, 0)?; }
            self.drain(out)
        } }
        unsafe fn drain(&mut self, out: &mut dyn FnMut(Picture)) -> Result<()> { unsafe {
            loop {
                let sample = match self.own { Some(n) => { let s = MFCreateSample()?; s.AddBuffer(&MFCreateMemoryBuffer(n)?)?; Some(s) } None => None };
                let mut o = [MFT_OUTPUT_DATA_BUFFER { dwStreamID: 0, pSample: ManuallyDrop::new(sample), dwStatus: 0, pEvents: ManuallyDrop::new(None) }]; let mut st = 0;
                let r = self.mft.ProcessOutput(0, &mut o, &mut st);
                let [o] = o; let sample = ManuallyDrop::into_inner(o.pSample); drop(ManuallyDrop::into_inner(o.pEvents));
                match r {
                    Err(e) if e.code() == MF_E_TRANSFORM_NEED_MORE_INPUT => return Ok(()),
                    Err(e) if e.code() == MF_E_TRANSFORM_STREAM_CHANGE => { self.shape()?; continue }
                    Err(e) => return Err(e.into()),
                    Ok(()) => {}
                }
                let Some(s) = sample else { continue };
                if let Some(p) = self.read(&s)? { out(p) }
            }
        } }
        unsafe fn read(&self, s: &IMFSample) -> Result<Option<Picture>> { unsafe {
            let at = s.GetSampleTime().unwrap_or(0) / 10; let b = s.GetBufferByIndex(0)?;
            let (w, h, ah) = (self.w, self.h, self.alloc_h);
            let take = |p: *const u8, pitch: usize| { let y = std::slice::from_raw_parts(p, pitch * ah); let uv = std::slice::from_raw_parts(p.add(pitch * ah), pitch * h.div_ceil(2)); paint(y, uv, pitch, w, h, self.hd, self.full) };
            let bgra = if let Ok(d2) = b.cast::<IMF2DBuffer>() {
                let (mut p, mut pitch) = (std::ptr::null_mut(), 0); d2.Lock2D(&mut p, &mut pitch)?; let r = if pitch > 0 { take(p, pitch as usize) } else { None }; d2.Unlock2D()?; r
            } else {
                let (mut p, mut n) = (std::ptr::null_mut(), 0); b.Lock(&mut p, None, Some(&mut n))?; let r = if n as usize >= w * ah * 3 / 2 { take(p, w) } else { None }; b.Unlock()?; r
            };
            Ok(bgra.map(|bgra| Picture { w: w as u32, h: h as u32, bgra, at }))
        } }
    }
}

#[cfg(not(windows))]
mod soft {
    use super::*;
    use anyhow::{Result, bail};
    use openh264::{decoder::Decoder as Raw, formats::YUVSource};
    pub struct Decoder { raw: Raw, pub hardware: bool }
    impl Decoder {
        pub fn new(codec: Codec, _w: u32, _h: u32, _card: bool) -> Result<Self> { if codec != Codec::H264 { bail!("only H.264 here") } Ok(Self { raw: Raw::new()?, hardware: false }) }
        pub fn decode(&mut self, u: &Unit, out: &mut dyn FnMut(Picture)) -> Result<()> {
            let Some(f) = self.raw.decode(&u.data)? else { return Ok(()) };
            let ((w, h), (sy, su, sv)) = (f.dimensions(), f.strides());
            let img = yuv::YuvPlanarImage { y_plane: f.y(), y_stride: sy as u32, u_plane: f.u(), u_stride: su as u32, v_plane: f.v(), v_stride: sv as u32, width: w as u32, height: h as u32 };
            let mut bgra = vec![0u8; w * h * 4];
            yuv::yuv420_to_bgra(&img, &mut bgra, w as u32 * 4, yuv::YuvRange::Limited, if h > 576 { yuv::YuvStandardMatrix::Bt709 } else { yuv::YuvStandardMatrix::Bt601 })?;
            out(Picture { w: w as u32, h: h as u32, bgra, at: u.at }); Ok(())
        }
    }
}
