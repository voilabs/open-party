//! Windows only: the icon beside the clock that keeps lending alive when the window is closed, one copy of the app at a time,
//! and starting with the computer. GPUI has none of these, so they are plain Win32.
use std::{cell::Cell, path::PathBuf};
use raw_window_handle::{HasWindowHandle, RawWindowHandle};
use tray_icon::{Icon, TrayIcon, TrayIconBuilder, TrayIconEvent, MouseButton, MouseButtonState, menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem}};
use windows_sys::Win32::{Foundation::{CloseHandle, ERROR_ALREADY_EXISTS, GetLastError, HWND}, System::{Registry::*, Threading::{CreateEventW, CreateMutexW, EVENT_MODIFY_STATE, INFINITE, OpenEventW, OpenMutexW, SetEvent, WaitForSingleObject}}, UI::WindowsAndMessaging::*};
use tokio::sync::mpsc::UnboundedSender;

pub const TITLE: &str = "Open Party";
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Ask { Show, Stop, Quit }

fn wide(s: &str) -> Vec<u16> { s.encode_utf16().chain([0]).collect() }

/// False when the app already runs: that copy's window is brought up instead.
/// `after`: this is a new version the old one has just started, so the old one gets a moment to leave.
pub fn only_copy(after: bool) -> bool {
    for _ in 0..if after { 75 } else { 0 } { if !runs() { break } std::thread::sleep(std::time::Duration::from_millis(200)); }
    // Kept until the process ends, which is what makes it a sign of life.
    let first = unsafe { !CreateMutexW(std::ptr::null(), 0, wide(&format!("OpenParty.Desktop{}", crate::net::profile())).as_ptr()).is_null() && GetLastError() != ERROR_ALREADY_EXISTS };
    if !first { unsafe { let w = FindWindowW(wide("Zed::Window").as_ptr(), wide(TITLE).as_ptr()); if !w.is_null() { bring_up(w) } } }
    first
}
/// Whether a copy holds the name, without taking it.
fn runs() -> bool { unsafe { let h = OpenMutexW(0x0010_0000, 0, wide(&format!("OpenParty.Desktop{}", crate::net::profile())).as_ptr()); if h.is_null() { false } else { CloseHandle(h); true } } }
fn quit_name() -> Vec<u16> { wide(&format!("OpenParty.Desktop.Quit{}", crate::net::profile())) }
/// Setup asks the running copy to end, the way "Quit" in the tray's menu does.
fn hear_quit(asks: UnboundedSender<Ask>) {
    std::thread::spawn(move || unsafe { let e = CreateEventW(std::ptr::null(), 0, 0, quit_name().as_ptr()); if e.is_null() { return } while WaitForSingleObject(e, INFINITE) == 0 { if asks.send(Ask::Quit).is_err() { break } } CloseHandle(e); });
}
/// Ends the running copy. False when it is still there after `most`: a version from before this could be asked.
pub fn end_other(most: std::time::Duration) -> bool {
    let from = std::time::Instant::now();
    while runs() {
        unsafe { let e = OpenEventW(EVENT_MODIFY_STATE, 0, quit_name().as_ptr()); if e.is_null() { return false } SetEvent(e); CloseHandle(e); }
        if from.elapsed() > most { return false } std::thread::sleep(std::time::Duration::from_millis(250));
    }
    true
}
fn bring_up(w: HWND) { unsafe { ShowWindow(w, if IsIconic(w) != 0 { SW_RESTORE } else { SW_SHOW }); SetForegroundWindow(w); } }

/// The app's window, reachable while it is hidden.
#[derive(Clone, Copy)]
pub struct Win(HWND);
impl Win {
    pub fn of(w: &gpui::Window) -> Option<Self> {
        match HasWindowHandle::window_handle(w).ok()?.as_raw() { RawWindowHandle::Win32(h) => Some(Self(h.hwnd.get() as HWND)), _ => None }
    }
    pub fn hide(self) { unsafe { ShowWindow(self.0, SW_HIDE); } }
    pub fn show(self) { bring_up(self.0) }
    /// Above every other window, without taking the keyboard.
    pub fn on_top(self) { unsafe { SetWindowPos(self.0, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE); } }
}

fn light_taskbar() -> bool {
    let (mut v, mut n) = (0u32, 4u32);
    unsafe { RegGetValueW(HKEY_CURRENT_USER, wide(r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize").as_ptr(), wide("SystemUsesLightTheme").as_ptr(), RRF_RT_REG_DWORD, std::ptr::null_mut(), (&raw mut v).cast(), &mut n) == 0 && v == 1 }
}
/// The two birds; with a green dot while a room uses this connection.
fn picture(lending: bool) -> Icon {
    const N: u32 = 32;
    let svg = include_str!("../../site/public/favicon.svg").replacen(".w{fill:#17212b}", if light_taskbar() { ".w{fill:#17212b}" } else { ".w{fill:#fff}" }, 1);
    let mut map = resvg::tiny_skia::Pixmap::new(N, N).expect("32 × 32");
    if let Ok(t) = resvg::usvg::Tree::from_str(&svg, &Default::default()) {
        let k = N as f32 / t.size().width(); resvg::render(&t, resvg::tiny_skia::Transform::from_scale(k, k), &mut map.as_mut());
    }
    let mut px: Vec<u8> = map.pixels().iter().flat_map(|p| { let c = p.demultiply(); [c.red(), c.green(), c.blue(), c.alpha()] }).collect();
    if lending {
        for y in 0..N { for x in 0..N {
            let d = ((x as f32 - 24.5).powi(2) + (y as f32 - 24.5).powi(2)).sqrt(); let i = ((y * N + x) * 4) as usize;
            if d < 6.5 { px[i..i + 4].copy_from_slice(&[0x34, 0xd3, 0x99, 255]) } else if d < 8. { px[i..i + 4].fill(0) }
        } }
    }
    Icon::from_rgba(px, N, N).expect("icon")
}

pub struct Tray { icon: TrayIcon, stop: MenuItem, others: (MenuItem, MenuItem), room: Cell<Option<u64>>, idle: &'static str }
impl Tray {
    pub fn new(asks: UnboundedSender<Ask>, open: &str, stop: &str, quit: &str, idle: &'static str) -> Option<Self> {
        let (o, s, q) = (MenuItem::with_id("open", open, true, None), MenuItem::with_id("stop", stop, false, None), MenuItem::with_id("quit", quit, true, None));
        let menu = Menu::with_items(&[&o, &s, &PredefinedMenuItem::separator(), &q]).ok()?;
        let icon = TrayIconBuilder::new().with_menu(Box::new(menu)).with_menu_on_left_click(false).with_icon(picture(false)).with_tooltip(idle).build().ok()?;
        hear_quit(asks.clone());
        let a = asks.clone();
        MenuEvent::set_event_handler(Some(move |e: MenuEvent| { let _ = a.send(match e.id.as_ref() { "open" => Ask::Show, "stop" => Ask::Stop, _ => Ask::Quit }); }));
        TrayIconEvent::set_event_handler(Some(move |e| if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e { let _ = asks.send(Ask::Show); }));
        Some(Self { icon, stop: s, others: (o, q), room: Cell::new(None), idle })
    }
    /// Its menu in another language.
    pub fn words(&self, open: &str, stop: &str, quit: &str) { self.others.0.set_text(open); self.stop.set_text(stop); self.others.1.set_text(quit); self.room.set(None) }
    /// What the icon says: nothing, or which room is using this connection.
    pub fn say(&self, words: Option<&str>) {
        let key = words.map(|w| { use std::hash::{Hash, Hasher}; let mut h = std::hash::DefaultHasher::new(); w.hash(&mut h); h.finish() });
        if self.room.replace(key) == key { return }
        self.stop.set_enabled(words.is_some());
        let _ = self.icon.set_icon(Some(picture(words.is_some())));
        let short: String = words.unwrap_or(self.idle).chars().take(120).collect();  // Windows shows at most 127
        let _ = self.icon.set_tooltip(Some(short));
    }
}

// ---------- starting with the computer ----------
const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run"; const NAME: &str = "Open Party";
pub fn starts_with_computer() -> bool {
    unsafe { RegGetValueW(HKEY_CURRENT_USER, wide(RUN).as_ptr(), wide(NAME).as_ptr(), RRF_RT_REG_SZ, std::ptr::null_mut(), std::ptr::null_mut(), std::ptr::null_mut()) == 0 }
}
pub fn start_with_computer(on: bool) -> bool {
    if !on { return unsafe { RegDeleteKeyValueW(HKEY_CURRENT_USER, wide(RUN).as_ptr(), wide(NAME).as_ptr()) == 0 } }
    std::env::current_exe().is_ok_and(|exe| start_with_computer_as(&exe))
}
pub fn start_with_computer_as(exe: &std::path::Path) -> bool {
    let v = wide(&format!("\"{}\" --hidden", exe.display()));
    unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, wide(RUN).as_ptr(), wide(NAME).as_ptr(), REG_SZ, v.as_ptr().cast(), (v.len() * 2) as u32) == 0 }
}

/// The room to go on lending to after a restart. Only its id is kept, one file per server.
fn kept() -> Option<PathBuf> {
    let server: String = format!("{}{}", crate::net::api_url(), crate::net::profile()).chars().filter(|c| c.is_ascii_alphanumeric()).collect();
    Some(PathBuf::from(std::env::var_os("APPDATA")?).join("Open Party").join(format!("{server}.room")))
}
pub fn keep_room(id: Option<&str>) {
    let Some(p) = kept() else { return };
    match id { Some(id) => { let _ = p.parent().map(std::fs::create_dir_all); let _ = std::fs::write(p, id); } None => { let _ = std::fs::remove_file(p); } }
}
pub fn kept_room() -> Option<String> { let s = std::fs::read_to_string(kept()?).ok()?; (s.len() == 36 && s.bytes().all(|b| b.is_ascii_hexdigit() || b == b'-')).then_some(s) }

#[cfg(test)]
mod tests {
    #[test]
    fn the_icon_draws() { super::picture(false); super::picture(true); }
}
