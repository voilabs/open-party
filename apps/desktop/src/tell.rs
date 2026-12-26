//! The computer's own notifications: a room of yours opened, a film night was planned, moved or is about to start.
//! The site gets these from a push service; the app has none to ask, so it sees them for itself in the list of rooms it keeps fresh.
use std::{cell::RefCell, collections::HashMap};
use gpui::App;
use serde_json::{Value, json};

use crate::{i18n::{t, turkish}, net::J as _, prefs, shell::{self, Route, data, me_id}, time};

fn key(cx: &App) -> String { format!("ow:notify:{}", me_id(cx)) }
/// What this person wants to hear about on this computer: { rooms, nights }, or nothing.
pub fn wants(cx: &App) -> Option<Value> { Some(prefs::get(&key(cx))).filter(Value::is_object) }
pub fn want(rooms: bool, nights: bool, cx: &mut App) { prefs::set(&key(cx), json!({ "rooms": rooms, "nights": nights })) }
/// Kept with the sign-in: signing out ends them.
pub fn forget(cx: &mut App) { if !me_id(cx).is_empty() { prefs::set(&key(cx), Value::Null) } }
pub fn try_out(cx: &mut App) { show("test", t("Notifications are on", "Bildirimler açık"), t("This is how you will hear when a friend opens a room.", "Bir arkadaşın odayı açınca böyle haber vereceğiz."), Route::Settings("preferences".into()), cx) }

thread_local! { static TOLD: RefCell<HashMap<String, i64>> = RefCell::default(); }
/// Once per thing, or again after a while.
fn first(k: String, again: i64) -> bool { let now = time::now(); TOLD.with_borrow_mut(|m| { if m.get(&k).is_some_and(|at| now - at < again) { return false } m.insert(k, now); true }) }
const HOUR: i64 = 3_600_000;

/// Compares the list of rooms with the one before it.
pub fn look(old: Option<Vec<Value>>, cx: &mut App) {
    let (Some(want), Some(old)) = (wants(cx), old) else { return }; let new = data(cx).rooms.clone().unwrap_or_default();
    let (me, name, here) = (me_id(cx), data(cx).me.s("name").to_string(), shell::room_id(cx));
    for (id, title, body) in news(&old, &new, &want, &me, &name, here.as_deref(), time::now()) { if first(format!("{id}{title}{body}"), 3 * HOUR) { show(&id, &title, &body, Route::Room(id.clone()), cx) } }
}
/// What there is to tell: (room, title, words).
fn news(old: &[Value], new: &[Value], want: &Value, me: &str, name: &str, here: Option<&str>, now: i64) -> Vec<(String, String, String)> {
    let mut out = vec![];
    for r in new {
        let id = r.s("id"); let Some(was) = old.iter().find(|x| x.s("id") == id) else { continue }; let room = r.s("name");
        if want.on("rooms") && r.on("live") && !was.on("live") && here != Some(id) { out.push((id.into(), room.into(), t("The room is open. Come on in!", "Oda açıldı, gel!").into())) }
        let n = &r["night"]; if !want.on("nights") || !n.is_object() { continue }
        let (at, title, by) = (time::of(&n["at"]).unwrap_or(0), n.s("title"), n.s("by")); let before = time::of(&was["night"]["at"]);
        if before != Some(at) && at > now && by != name {
            let body = if before.is_some() { if turkish() { format!("{by} saati değiştirdi. Yeni saate uyuyor musun?") } else { format!("{by} changed the time. Does it still work for you?") } }
                else if turkish() { format!("{by}, {room} odasında film gecesi planladı. Geliyor musun?") } else { format!("{by} planned a film night in {room}. Are you in?") };
            out.push((id.into(), title.into(), body));
        } else if at > now && at - now <= HOUR && n.a("answers").iter().any(|a| a.s("id") == me && a.s("a") == "yes") {
            let tr = turkish(); out.push((id.into(), if tr { format!("{title} bir saat sonra") } else { format!("{title} starts in an hour") }, if tr { format!("{room} odasında görüşürüz.") } else { format!("See you in {room}.") }));
        }
    }
    out
}

/// Whether the computer lets this app show them.
pub fn allowed() -> bool { #[cfg(windows)] { win::allowed() } #[cfg(not(windows))] { true } }

#[cfg(windows)]
fn show(tag: &str, title: &str, body: &str, to: Route, cx: &mut App) {
    let (tx, rx) = tokio::sync::oneshot::channel();
    if let Err(e) = win::show(tag, title, body, tx) { eprintln!("notification: {e}"); return }
    cx.spawn(async move |cx| if rx.await.is_ok() { let _ = cx.update(|cx| shell::show(to, cx)); }).detach();
}
#[cfg(not(windows))]
fn show(_: &str, title: &str, body: &str, _: Route, _: &mut App) {
    // The words are arguments of their own, never part of a command line or a script.
    let r = if cfg!(target_os = "macos") { std::process::Command::new("osascript").args(["-e", "on run a", "-e", "display notification (item 2 of a) with title (item 1 of a)", "-e", "end run", title, body]).spawn() }
        else { std::process::Command::new("notify-send").args(["-a", "Open Party", "--", title, body]).spawn() };
    if let Ok(mut c) = r { std::thread::spawn(move || c.wait()); }
}

#[cfg(windows)]
mod win {
    use std::{cell::RefCell, sync::{Mutex, Once}};
    use tokio::sync::oneshot::Sender;
    use windows::{Data::Xml::Dom::XmlDocument, Foundation::TypedEventHandler, UI::Notifications::{NotificationSetting, ToastNotification, ToastNotificationManager, ToastNotifier}, Win32::UI::Shell::SetCurrentProcessExplicitAppUserModelID, core::{HSTRING, Result}};
    use windows_sys::Win32::System::Registry::{HKEY_CURRENT_USER, REG_SZ, RegSetKeyValueW};

    const ID: &str = "OpenParty.Desktop";
    fn wide(s: &str) -> Vec<u16> { s.encode_utf16().chain([0]).collect() }
    /// Windows shows notifications only of apps it knows by name.
    fn known() {
        static ONCE: Once = Once::new(); ONCE.call_once(|| unsafe {
            let k = wide(&format!(r"Software\Classes\AppUserModelId\{ID}")); let v = wide("Open Party");
            RegSetKeyValueW(HKEY_CURRENT_USER, k.as_ptr(), wide("DisplayName").as_ptr(), REG_SZ, v.as_ptr().cast(), (v.len() * 2) as u32);
            // The icon beside the name has to be a file.
            const ICON: &[u8] = include_bytes!("../assets/app/icon.png");
            if let Some(file) = crate::prefs::folder().map(|d| d.join("icon.png")) && (std::fs::metadata(&file).is_ok_and(|m| m.len() == ICON.len() as u64) || std::fs::write(&file, ICON).is_ok()) { let v = wide(&file.to_string_lossy()); RegSetKeyValueW(HKEY_CURRENT_USER, k.as_ptr(), wide("IconUri").as_ptr(), REG_SZ, v.as_ptr().cast(), (v.len() * 2) as u32); }
            let _ = SetCurrentProcessExplicitAppUserModelID(&HSTRING::from(ID));
        });
    }
    fn notifier() -> Result<ToastNotifier> { known(); ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(ID)) }
    /// An app Windows has not met yet has no setting: that is not a no.
    pub fn allowed() -> bool { notifier().and_then(|n| n.Setting()).map_or(true, |s| s == NotificationSetting::Enabled) }
    // A notification answers a press only while it is held on to.
    thread_local! { static HELD: RefCell<Vec<ToastNotification>> = RefCell::default(); }
    pub fn show(tag: &str, title: &str, body: &str, pressed: Sender<()>) -> Result<()> {
        let x = XmlDocument::new()?; let quiet = if crate::media::audio::quiet() { r#"<audio silent="true"/>"# } else { "" };
        x.LoadXml(&HSTRING::from(format!(r#"<toast><visual><binding template="ToastGeneric"><text/><text/></binding></visual>{quiet}</toast>"#)))?;
        let l = x.GetElementsByTagName(&HSTRING::from("text"))?; for (i, s) in [title, body].into_iter().enumerate() { l.Item(i as u32)?.SetInnerText(&HSTRING::from(s))? }
        let n = ToastNotification::CreateToastNotification(&x)?; n.SetTag(&HSTRING::from(tag.chars().take(60).collect::<String>()))?;
        let once = Mutex::new(Some(pressed));
        n.Activated(&TypedEventHandler::<ToastNotification, windows::core::IInspectable>::new(move |_, _| { if let Some(s) = once.lock().unwrap().take() { let _ = s.send(()); } Ok(()) }))?;
        notifier()?.Show(&n)?;
        HELD.with_borrow_mut(|h| { h.push(n); if h.len() > 20 { h.remove(0); } }); Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn hears_what_changed() {
        let want = json!({ "rooms": true, "nights": true }); let r = |live: bool, night: Value| vec![json!({ "id": "a", "name": "Room", "live": live, "night": night })]; let none = Value::Null; let go = |o: Vec<Value>, n: Vec<Value>, here| news(&o, &n, &want, "me", "Me", here, 1000).len();
        assert_eq!(go(r(false, none.clone()), r(true, none.clone()), None), 1); assert_eq!(go(r(true, none.clone()), r(true, none.clone()), None), 0); assert_eq!(go(r(false, none.clone()), r(true, none.clone()), Some("a")), 0); assert_eq!(go(vec![], r(true, none.clone()), None), 0);
        let n = |by: &str, at: i64| json!({ "title": "Film", "at": at, "by": by, "answers": [{ "id": "me", "a": "yes" }] }); let far = 9 * HOUR;
        assert_eq!(go(r(false, none.clone()), r(false, n("Bora", far)), None), 1); assert_eq!(go(r(false, none.clone()), r(false, n("Me", far)), None), 0); assert_eq!(go(r(false, n("Bora", far)), r(false, n("Bora", far + 1)), None), 1); assert_eq!(go(r(false, n("Bora", far)), r(false, n("Bora", far)), None), 0);
        assert_eq!(go(r(false, n("Me", HOUR)), r(false, n("Me", HOUR)), None), 1); assert_eq!(news(&r(false, none.clone()), &r(true, n("Bora", far)), &json!({ "rooms": false, "nights": false }), "me", "Me", None, 0).len(), 0);
    }
}
