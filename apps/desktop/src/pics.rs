//! Pictures from the server and the web: fetched once, decoded off the window's thread, kept while they are used.
use std::{cell::RefCell, collections::HashMap, sync::{Arc, LazyLock}, time::Instant};

use gpui::{App, Image, ImageFormat, RenderImage};
use image::{AnimationDecoder, Frame, ImageDecoder};
use smallvec::SmallVec;

use crate::net;

const CRITTERS: [&[u8]; 5] = [
    include_bytes!("../../site/public/avatars/1.svg"), include_bytes!("../../site/public/avatars/2.svg"), include_bytes!("../../site/public/avatars/3.svg"),
    include_bytes!("../../site/public/avatars/4.svg"), include_bytes!("../../site/public/avatars/5.svg"),
];
static DRAWN: LazyLock<Vec<Arc<Image>>> = LazyLock::new(|| CRITTERS.iter().map(|b| Arc::new(Image::from_bytes(ImageFormat::Svg, swap_colours(b)))).collect());
pub fn critter(i: usize) -> Arc<Image> { DRAWN[i % 5].clone() }
/// "/avatars/3.svg" and the like: the characters are drawn by the app itself.
pub fn own(url: &str) -> Option<Arc<Image>> { let n: usize = url.rsplit("/avatars/").next().filter(|_| url.contains("/avatars/"))?.strip_suffix(".svg")?.parse().ok()?; (1..=5).contains(&n).then(|| critter(n - 1)) }

/// GPUI 0.2 draws SVG pictures with red and blue exchanged, so they are exchanged in the file beforehand.
fn swap_colours(svg: &[u8]) -> Vec<u8> {
    let mut b = svg.to_vec();
    let hex = |b: &[u8], i: usize, n: usize| b.len() > i + n && b[i + 1..=i + n].iter().all(u8::is_ascii_hexdigit);
    for i in 0..b.len() {
        if b[i] != b'#' { continue }
        if hex(&b, i, 6) { b.swap(i + 1, i + 5); b.swap(i + 2, i + 6); } else if hex(&b, i, 3) { b.swap(i + 1, i + 3); }
    }
    b
}

enum Slot { Coming, Bad(Instant), Here(Arc<RenderImage>, Instant, usize) }
thread_local! { static ALL: RefCell<HashMap<String, Slot>> = RefCell::default(); }
const KEEP: usize = 160 << 20;

/// The picture at an address, or None while it is on its way (the windows are drawn again when it is here).
pub fn pic(url: &str, most: u32, cx: &mut App) -> Option<Arc<RenderImage>> { load(url, most, false, cx) }
/// A person's picture, cut to its middle square. GPUI rounds the corners of the whole picture, not of the box it covers: a
/// wide or tall photo in a round box had its corners outside the box and looked square.
pub fn face(url: &str, most: u32, cx: &mut App) -> Option<Arc<RenderImage>> { load(url, most, true, cx) }
fn load(url: &str, most: u32, square: bool, cx: &mut App) -> Option<Arc<RenderImage>> {
    let key = if square { format!("{most} square {url}") } else { format!("{most} {url}") };
    let ask = ALL.with_borrow_mut(|all| match all.get_mut(&key) { Some(Slot::Here(i, at, _)) => { *at = Instant::now(); Err(Some(i.clone())) } Some(Slot::Coming) => Err(None), Some(Slot::Bad(t)) if t.elapsed().as_secs() < 60 => Err(None), _ => { all.insert(key.clone(), Slot::Coming); Ok(()) } });
    if let Err(i) = ask { return i }
    let data = net::fetch(url, 24 << 20); let back = cx.background_executor().clone();
    cx.spawn(async move |cx| {
        let got = match data.await { Some(b) => back.spawn(async move { decode(&b, most, square) }).await, None => None };
        let _ = cx.update(|cx| {
            ALL.with_borrow_mut(|all| { all.insert(key, got.map_or(Slot::Bad(Instant::now()), |(i, n)| Slot::Here(i, Instant::now(), n))); });
            trim(cx); cx.refresh_windows();
        });
    }).detach();
    None
}
pub fn failed(url: &str, most: u32) -> bool { ALL.with_borrow(|a| matches!(a.get(&format!("{most} {url}")), Some(Slot::Bad(_)))) }
/// What was not looked at for longest goes first once too much is held.
fn trim(cx: &mut App) {
    let gone = ALL.with_borrow_mut(|all| {
        let mut held: usize = all.values().map(|s| if let Slot::Here(_, _, n) = s { *n } else { 0 }).sum(); let mut gone = vec![];
        while held > KEEP { let Some((k, n)) = all.iter().filter_map(|(k, s)| if let Slot::Here(_, t, n) = s { Some((k, *t, *n)) } else { None }).filter(|x| x.1.elapsed().as_secs() > 20).min_by_key(|x| x.1).map(|x| (x.0.clone(), x.2)) else { break }; if let Some(Slot::Here(i, ..)) = all.remove(&k) { gone.push(i) } held -= n; }
        gone
    });
    for i in gone { cx.drop_image(i, None) }
}

/// Any picture the web shows, no larger than `most` on its long side, as GPUI wants it (blue first). Moving ones keep their frames.
pub fn decode(b: &[u8], most: u32, square: bool) -> Option<(Arc<RenderImage>, usize)> {
    use image::{DynamicImage, ImageReader, codecs::{gif::GifDecoder, webp::WebPDecoder}, imageops::FilterType};
    let fit = |i: DynamicImage| { let (w, h) = (i.width(), i.height()); let n = w.min(h); let i = if square && w != h { i.crop_imm((w - n) / 2, (h - n) / 2, n, n) } else { i }; if i.width().max(i.height()) > most { i.resize(most, most, FilterType::Triangle) } else { i } };
    let kind = image::guess_format(b).ok()?; let cur = || std::io::Cursor::new(b);
    let moving = match kind {
        image::ImageFormat::Gif => { let mut d = GifDecoder::new(cur()).ok()?; let _ = d.set_limits(limits()); Some(d.into_frames()) }
        image::ImageFormat::WebP => { let d = WebPDecoder::new(cur()).ok()?; d.has_animation().then(|| d.into_frames()) }
        _ => None,
    };
    let mut out: SmallVec<[Frame; 1]> = SmallVec::new(); let mut size = 0;
    if let Some(fs) = moving { for f in fs { let f = f.ok()?; let d = f.delay(); let i = fit(DynamicImage::ImageRgba8(f.into_buffer())); size += (i.width() * i.height() * 4) as usize; if size > 48 << 20 { break } out.push(Frame::from_parts(bgra(i), 0, 0, d)); } }
    if out.is_empty() { let mut r = ImageReader::with_format(cur(), kind); r.limits(limits()); let mut d = r.into_decoder().ok()?; let turn = d.orientation().ok(); let mut i = DynamicImage::from_decoder(d).ok()?; if let Some(t) = turn { i.apply_orientation(t) } let i = fit(i); size = (i.width() * i.height() * 4) as usize; out.push(Frame::new(bgra(i))); }
    Some((Arc::new(RenderImage::new(out)), size))
}
fn limits() -> image::Limits { let mut l = image::Limits::default(); l.max_image_width = Some(12000); l.max_image_height = Some(12000); l.max_alloc = Some(400 << 20); l }
fn bgra(i: image::DynamicImage) -> image::RgbaImage { let mut i = i.into_rgba8(); for p in i.pixels_mut() { p.0.swap(0, 2) } i }

#[cfg(test)]
mod tests {
    #[test]
    fn makes_pictures_smaller_and_turns_colours() {
        let mut png = vec![]; image::RgbaImage::from_pixel(300, 100, image::Rgba([255, 0, 0, 255])).write_to(&mut std::io::Cursor::new(&mut png), image::ImageFormat::Png).unwrap();
        let (i, n) = super::decode(&png, 60, false).unwrap(); assert_eq!((i.size(0).width.0, i.size(0).height.0, n), (60, 20, 4800)); assert_eq!(&i.as_bytes(0).unwrap()[..4], [0, 0, 255, 255]);
        assert!(super::decode(b"<svg>", 60, false).is_none());
        // A face is the middle square, whatever the photo's shape.
        let mut wide = image::RgbaImage::from_pixel(300, 100, image::Rgba([255, 0, 0, 255])); for y in 0..100 { for x in 100..200 { wide.put_pixel(x, y, image::Rgba([0, 0, 255, 255])) } }
        let mut png = vec![]; wide.write_to(&mut std::io::Cursor::new(&mut png), image::ImageFormat::Png).unwrap();
        let (i, n) = super::decode(&png, 60, true).unwrap(); assert_eq!((i.size(0).width.0, i.size(0).height.0, n), (60, 60, 14400)); assert!(i.as_bytes(0).unwrap().chunks(4).all(|p| p == [255, 0, 0, 255]));
    }
    #[test]
    fn knows_the_characters() { assert!(super::own("https://x/avatars/5.svg").is_some()); assert!(super::own("/avatars/9.svg").is_none()); assert!(super::own("/api/avatars/a.png").is_none()); }
}
