//! `openparty --probe <seconds> [ws]` (debug builds only): joins OPENPARTY_ROOM with OPENPARTY_COOKIE, without a window, and prints what arrives.
use std::time::{Duration, Instant};
use serde_json::json;
use crate::{media::audio::Speakers, room::client::{Mode, Out, RoomClient}};
struct Log; impl log::Log for Log { fn enabled(&self, m: &log::Metadata) -> bool { m.target().starts_with("rtc") || m.target().starts_with("webrtc") } fn log(&self, r: &log::Record) { if self.enabled(r.metadata()) { eprintln!("[{}] {}: {}", r.level(), r.target(), r.args()) } } fn flush(&self) {} }
pub fn run(secs: u64, ws: bool) {
    let get = |k: &str| std::env::var(k).unwrap_or_default();
    if let Ok(l) = get("RTC_LOG").parse() { let _ = log::set_logger(&Log); log::set_max_level(l); }
    tokio::runtime::Runtime::new().unwrap().block_on(async move {
        let speakers = Speakers::start(); let t0 = Instant::now();
        let (c, mut rx) = RoomClient::open(crate::net::api_url(), get("OPENPARTY_COOKIE"), get("OPENPARTY_ROOM"), false, if ws { Mode::Ws } else { Mode::Rtc }, &speakers);
        c.sound.set_volume(0.3); let go = get("OPENPARTY_GO"); let mut gone = go.is_empty(); let (mut me, mut went) = (serde_json::Value::Null, false);
        let s = c.sound.clone(); let beeps = std::sync::Arc::new(std::sync::Mutex::new(vec![])); let b2 = beeps.clone();
        std::thread::spawn(move || { let mut on = false; loop { let l = s.level(); if l > 0.03 && !on { on = true; b2.lock().unwrap().push(t0.elapsed()); } else if l < 0.01 { on = false } std::thread::sleep(Duration::from_millis(2)); } });
        let (mut frames, mut bright, mut saved) = (0, false, false); let mut flashes = vec![]; let mut top = 0;
        let end = tokio::time::sleep(Duration::from_secs(secs)); tokio::pin!(end);
        loop { tokio::select! { _ = &mut end => break, o = rx.recv() => match o {
            None => { println!("closed"); break }
            Some(Out::Msg(m)) => { if m["t"] == "welcome" { me = m["you"]["id"].clone(); } if ((m["t"] == "you" && m["canControl"] == true) || m["you"]["canControl"] == true) && !went { went = true; c.send(json!({ "t": "go", "text": go })); let c = c.clone(); tokio::spawn(async move { tokio::time::sleep(Duration::from_secs(4)).await; for k in ["move", "down", "up"] { c.send(json!({ "t": "input", "kind": "mouse", "type": k, "x": 0.5, "y": 0.5, "button": 0 })); } }); } let t = m.to_string(); println!("{:>6} < {}", t0.elapsed().as_millis(), t.chars().take(if m["t"] == "offer" { 9000 } else { 230 }).collect::<String>()); }
            Some(Out::Stats(s)) => { println!("{:>6} {s:?}", t0.elapsed().as_millis()); if s.state == "live" && !gone { gone = true; c.send(json!({ "t": "hand", "to": me })); } }
            Some(Out::Fallback(w)) => println!("FALLBACK {w}"), Some(Out::NoDecoder) => println!("NO DECODER"),
            Some(Out::Frame(img, (w, h))) => { frames += 1; let b = img.as_bytes(0).unwrap(); let mean = [(300, 200), (560, 180), (680, 250)].iter().map(|&(x, y): &(usize, usize)| { let i = (y * w as usize + x) * 4; b[i].min(b[i + 1]).min(b[i + 2]) as u32 }).min().unwrap();
                top = top.max(mean); if mean > 200 && !bright { flashes.push(t0.elapsed()); } bright = mean > 200;
                if frames == 1 { println!("{:>6} first picture {w}x{h}", t0.elapsed().as_millis()); }
                if !saved && t0.elapsed().as_secs() + 4 > secs && mean < 200 { saved = true; let mut v = b.to_vec(); for p in v.chunks_exact_mut(4) { p.swap(0, 2) } let _ = image::RgbaImage::from_raw(w, h, v).unwrap().save(get("OPENPARTY_SHOT")); } }
        } } }
        c.close(); let beeps = beeps.lock().unwrap(); println!("top {top}; {frames} pictures, {} flashes, {} beeps", flashes.len(), beeps.len());
        for f in &flashes { if let Some(d) = beeps.iter().map(|b| b.as_secs_f32() - f.as_secs_f32()).min_by(|a, b| a.abs().total_cmp(&b.abs())) { print!("{:.0} ", d * 1000.) } } println!("ms sound after picture");
        tokio::time::sleep(Duration::from_millis(400)).await;
    });
}
