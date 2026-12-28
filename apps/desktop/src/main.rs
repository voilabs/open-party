// A window, not a console, on Windows (debug builds keep the console for messages).
#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]
mod panes;
mod badges;
mod bar;
mod billing;
mod engine;
mod friends;
mod i18n;
mod input;
mod kit;
mod lend;
mod media;
mod net;
mod pics;
mod prefs;
#[cfg(debug_assertions)]
mod probe;
mod room;
mod rtc;
#[cfg(windows)]
mod setup;
mod shell;
mod tell;
mod time;
#[cfg(windows)]
mod tray;
mod tunnel;
mod update;
mod views;

use gpui::{App, AppContext as _, Application, Bounds, TitlebarOptions, WindowBounds, WindowOptions, px, size};

fn main() {
    #[allow(deprecated)]  // the replacement needs a C toolchain with cmake
    let _ = rustls::crypto::ring::default_provider().install_default();
    let a: Vec<String> = std::env::args().collect();
    if a.get(1).map(String::as_str) == Some("--lend") { return headless(a.get(2).cloned().unwrap_or_default()) }
    #[cfg(debug_assertions)]
    if a.get(1).map(String::as_str) == Some("--probe") { return probe::run(a.get(2).and_then(|x| x.parse().ok()).unwrap_or(20), a.get(3).is_some()) }
    #[cfg(windows)]
    if setup::took_over(&a) { return }
    // One copy per person: a second start shows the first one's window.
    #[cfg(windows)]
    if !tray::only_copy(a.get(1).map(String::as_str) == Some(update::AFTER)) { return }
    open(a.get(1).map(String::as_str) == Some("--hidden"));  // --hidden: started with the computer
}

/// `openparty --lend <room id>`: the same thing without a window, for a computer without a screen. Ctrl+C stops it.
fn headless(room: String) {
    let Some(token) = std::env::var("OPENPARTY_TOKEN").ok().or_else(|| net::net().token()) else { eprintln!("Not linked yet: open the app once."); std::process::exit(1) };
    tokio::runtime::Runtime::new().unwrap().block_on(async move {
        let (stop, rx) = tokio::sync::watch::channel(false);
        tokio::spawn(async move { let _ = tokio::signal::ctrl_c().await; let _ = stop.send(true); std::future::pending::<()>().await });
        let traffic = std::sync::Arc::new(tunnel::Traffic::default());
        let last = std::sync::Mutex::new(None);
        tunnel::lend(net::api_url(), token, room, rx, traffic.clone(), move |s| { let mut l = last.lock().unwrap(); if l.as_ref() != Some(&s) { println!("{s:?}"); *l = Some(s); } }).await;
        println!("{} bytes down, {} up", traffic.down.load(std::sync::atomic::Ordering::Relaxed), traffic.up.load(std::sync::atomic::Ordering::Relaxed));
    });
}

fn open(hidden: bool) {
    Application::new().with_assets(kit::Assets).run(move |cx: &mut App| {
        kit::fonts(cx); input::keys(cx);
        let bounds = Bounds::centered(None, size(px(1240.), px(800.)), cx);
        let opts = WindowOptions { window_bounds: Some(WindowBounds::Windowed(bounds)), titlebar: Some(TitlebarOptions { title: Some("Open Party".into()), appears_transparent: bar::OURS, traffic_light_position: Some(gpui::point(px(13.), px(13.))) }), window_min_size: Some(size(px(940.), px(520.))), app_id: Some("me.openparty.desktop".into()), show: !hidden, ..Default::default() };
        cx.on_window_closed(|cx| if cx.windows().is_empty() { cx.quit() }).detach();
        if cx.open_window(opts, |window, cx| cx.new(|cx| shell::Shell::new(hidden, window, cx))).is_err() { eprintln!("no window could be opened"); std::process::exit(1) }
        if !hidden { cx.activate(true) }
    });
}
