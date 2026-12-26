//! Lending your own internet to a room's browser: the switch in the room and beside each room, what it means said plainly
//! before the first time, how it is going, and starting with the computer.
use std::time::Duration;

use gpui::{Animation, AnimationExt as _, AnyElement, App, Context, SharedString, Window, div, prelude::*, pulsating_between, px};
use tokio::sync::mpsc::UnboundedSender;

use crate::{engine::{self, Cmd, Event}, i18n::t, kit::*, shell::{self, Say}, tunnel::State};

pub struct Lend {
    cmd: UnboundedSender<Cmd>,
    /// The room being lent to, and how that is going.
    pub lent: Option<(String, State)>, pub traffic: (u64, u64, u32), pub speed: u64, agreed: bool, #[allow(unused)] pub auto: bool,
}
impl Lend {
    pub fn new(cx: &mut Context<Self>) -> Self {
        let (cmd, mut events) = engine::start();
        cx.spawn(async move |this, cx| while let Some(e) = events.recv().await { if this.update(cx, |l, cx| l.event(e, cx)).is_err() { break } }).detach();
        Self { cmd, lent: None, traffic: (0, 0, 0), speed: 0, agreed: false, auto: { #[cfg(windows)] { crate::tray::starts_with_computer() } #[cfg(not(windows))] { false } } }
    }
    fn event(&mut self, e: Event, cx: &mut Context<Self>) {
        match e {
            Event::Traffic { down, up, open } => { self.speed = (down + up).saturating_sub(self.traffic.0 + self.traffic.1); self.traffic = (down, up, open); }
            Event::Lend { room, state } => {
                // A late word from a room that was already left changes nothing.
                if self.lent.as_ref().is_none_or(|(r, _)| *r != room) { return }
                if let State::Ended(w) = &state { if let Some(s) = why(w) { shell::toast_as("lend", Say::Warn, s, None, 8., None, cx) } self.lent = None; self.remember(); } else { self.lent = Some((room, state)); }
            }
        }
        cx.notify();
    }
    pub fn of(&self, room: &str) -> Option<&State> { self.lent.as_ref().filter(|l| l.0 == room).map(|l| &l.1) }
    pub fn lend(&mut self, room: String, cx: &mut Context<Self>) { self.traffic = (0, 0, 0); self.speed = 0; self.lent = Some((room.clone(), State::Connecting)); let _ = self.cmd.send(Cmd::Lend(room)); self.remember(); cx.notify() }
    pub fn stop(&mut self, cx: &mut Context<Self>) { self.pause(cx); self.remember() }
    /// Stops without forgetting the room, for an app that is closed and starts again with the computer.
    pub fn pause(&mut self, cx: &mut Context<Self>) { if self.lent.take().is_some() { let _ = self.cmd.send(Cmd::Stop); } cx.notify() }
    /// Remembered only for an app that starts with the computer.
    fn remember(&self) { #[cfg(windows)] crate::tray::keep_room(self.lent.as_ref().filter(|_| self.auto).map(|(r, _)| r.as_str())) }
    #[cfg(windows)]
    pub fn set_auto(&mut self, on: bool, cx: &mut Context<Self>) { if crate::tray::start_with_computer(on) { self.auto = on; self.remember() } cx.notify() }
}
/// The server's reason in words. None when it was the person's own doing here.
fn why(w: &str) -> Option<SharedString> {
    Some(match w {
        "" => return None,
        "stopped" => t("Stopped from the site, or taken over by another computer.", "Siteden durduruldu ya da başka bir bilgisayar devraldı."),
        "public_room" => t("The room is public. Make it private to lend it your internet.", "Oda herkese açık. İnternetini vermek için odayı gizli yap."),
        "not_owner" => t("Only the room's owner can do this.", "Bunu yalnızca oda sahibi yapabilir."),
        "off" => t("This feature is turned off for your account.", "Bu özellik hesabında kapalı."),
        "signed_out" => t("This computer was signed out.", "Bu bilgisayarın oturumu kapatıldı."),
        "terms" => t("Accept the terms first.", "Önce koşulları kabul et."),
        _ => t("The server refused the connection.", "Sunucu bağlantıyı reddetti."),
    }.into())
}
/// The switch was pressed: stop, or ask once per start of the app and begin.
pub fn toggle(room: String, name: String, private: bool, cx: &mut App) {
    let l = shell::lender(cx); let (on, agreed) = { let l = l.read(cx); (l.of(&room).is_some(), l.agreed) };
    if on { return l.update(cx, |l, cx| l.stop(cx)) }
    if !private { return shell::toast(Say::Warn, why("public_room").unwrap_or_default(), cx) }
    if agreed { return l.update(cx, |l, cx| l.lend(room, cx)) }
    let title = if crate::i18n::turkish() { format!("“{name}” senin internetinle mi gezsin?") } else { format!("Let “{name}” browse through your internet?") };
    let v = cx.new(|_| Consent { room }); shell::dialog(title, None, 480., v.into(), cx)
}
/// Said plainly before the first time: what lending means.
struct Consent { room: String }
impl Render for Consent {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        let room = self.room.clone(); let p = |s: &'static str| hint(s).text_size(px(14.));
        col(14.)
            .child(p(t("Sites will see your home address, not Tor's. Whatever anyone with control opens in the room looks like it came from you, so do this only with people you trust.",
                "Siteler Tor'un değil senin ev adresini görür. Odada kontrolü olan herkesin açtığı sayfa senden açılmış gibi görünür, bu yüzden yalnızca güvendiğin kişilerle yap.")))
            .child(p(t("Devices on your home network stay out of reach, and everyone in the room sees that your internet is in use. It uses your data, about as much as watching the film yourself.",
                "Evindeki diğer cihazlara ulaşılamaz ve odadaki herkes senin internetinin kullanıldığını görür. Filmi kendin izliyormuşsun kadar kota harcar.")))
            .child(p(if cfg!(windows) { t("Closing the window leaves it on. Turn it off here or from the icon beside the clock.", "Pencereyi kapatsan da sürer. Buradan ya da saatin yanındaki simgeden kapatırsın.") } else { t("It stops when you turn it off or close this window.", "Kapattığında ya da bu pencereyi kapadığında durur.") }))
            .child(line(8.).pt(px(4.)).child(btn("yes", t("Use my internet", "İnternetimi kullan"), V::Brand).on_click(move |_, _, cx| { let room = room.clone(); shell::close(cx); shell::lender(cx).update(cx, |l, cx| { l.agreed = true; l.lend(room, cx) }) })).child(btn("no", t("Not now", "Şimdi değil"), V::Ghost).on_click(|_, _, cx| shell::close(cx))))
    }
}
/// The whole line for one room: the words, the switch, and under them how it is going.
pub fn row_for(room: &str, name: &str, private: bool, cx: &App) -> AnyElement {
    let l = shell::lender(cx); let l = l.read(cx); let state = l.of(room).cloned(); let (id, nm) = (room.to_string(), name.to_string());
    let words = state.is_none().then(|| if private { t("The room's browser goes out from your home instead of Tor.", "Odanın tarayıcısı Tor yerine senin evinden çıkar.") } else { t("Only for private rooms.", "Yalnızca gizli odalarda.") }.into());
    col(6.).w_full().child(toggle_line(words, state.is_some(), private || state.is_some()).on_click(move |_, _, cx| toggle(id.clone(), nm.clone(), private, cx))).children(state.map(|s| status(&s, l))).into_any_element()
}
fn toggle_line(under: Option<SharedString>, on: bool, can: bool) -> gpui::Stateful<gpui::Div> { crate::kit::toggle("lend", t("Use my internet in this room", "Bu odada benim internetimi kullan"), under, on, !can) }
pub fn status(s: &State, l: &Lend) -> AnyElement {
    let (down, up, open) = l.traffic;
    let (color, words) = match s {
        State::On => (GREEN, t("The room is using your internet", "Oda senin internetini kullanıyor")),
        State::Waiting => (BRAND, t("Ready. Starts when the room's browser opens.", "Hazır. Odanın tarayıcısı açılınca başlar.")),
        _ => (AMBER, t("Connecting…", "Bağlanıyor…")),
    };
    line(10.).text_size(px(13.)).child(div().flex_none().size(px(9.)).rounded_full().bg(c(color)).with_animation("live", Animation::new(Duration::from_millis(1500)).repeat().with_easing(pulsating_between(0.35, 1.0)), |d, v| d.opacity(v)))
        .child(div().flex_1().min_w_0().child(words)).when(*s == State::On, |d| d.child(div().text_color(c(MUTED)).child(format!("{}/s · {} · {} {}", bytes(l.speed), bytes(down + up), open, t("connections", "bağlantı"))))).into_any_element()
}
/// "Start with my computer", where the system has a place beside the clock.
pub fn startup(cx: &App) -> Option<AnyElement> {
    #[cfg(not(windows))] { let _ = cx; None }
    #[cfg(windows)] { let on = shell::lender(cx).read(cx).auto;
        Some(crate::kit::toggle("auto", t("Start with my computer", "Bilgisayarımla birlikte başla"), Some(t("Waits beside the clock. A room that was using your internet goes on using it.", "Saatin yanında bekler. İnternetini kullanan oda kaldığı yerden devam eder.").into()), on, false).on_click(move |_, _, cx| shell::lender(cx).update(cx, |l, cx| l.set_auto(!on, cx))).into_any_element()) }
}
