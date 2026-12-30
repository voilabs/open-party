//! Lending your own internet to a room's browser: the switch in the room and beside each room, what it means said plainly
//! before the first time, how it is going, and starting with the computer.
use std::time::Duration;

use gpui::{Animation, AnimationExt as _, AnyElement, App, Context, SharedString, Window, div, prelude::*, pulsating_between, px};
use tokio::sync::mpsc::UnboundedSender;

use crate::{engine::{self, Cmd, Event}, i18n::{tf, tt}, kit::*, shell::{self, Say}, tunnel::State};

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
        "stopped" => tt("desktop.stopped_from_the_site_or_taken"),
        "public_room" => tt("desktop.the_room_is_public_make_it"),
        "tor_browser" => tt("desktop.this_room_runs_tor_browser"),
        "not_owner" => tt("desktop.only_the_rooms_owner_can_do"),
        "off" => tt("desktop.this_feature_is_turned_off_for"),
        "signed_out" => tt("desktop.this_computer_was_signed_out"),
        "terms" => tt("desktop.accept_the_terms_first"),
        _ => tt("desktop.the_server_refused_the_connection"),
    }.into())
}
/// The switch was pressed: stop, or ask once per start of the app and begin.
pub fn toggle(room: String, name: String, private: bool, cx: &mut App) {
    let l = shell::lender(cx); let (on, agreed) = { let l = l.read(cx); (l.of(&room).is_some(), l.agreed) };
    if on { return l.update(cx, |l, cx| l.stop(cx)) }
    if !private { return shell::toast(Say::Warn, why("public_room").unwrap_or_default(), cx) }
    if agreed { return l.update(cx, |l, cx| l.lend(room, cx)) }
    let title = tf("desktop.let_browse_through_your_internet", &[&name]);
    let v = cx.new(|_| Consent { room }); shell::dialog(title, None, 480., v.into(), cx)
}
/// Said plainly before the first time: what lending means.
struct Consent { room: String }
impl Render for Consent {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        let room = self.room.clone(); let p = |s: String| hint(s).text_size(px(14.));
        col(14.)
            .child(p(tt("desktop.sites_will_see_your_home_address")))
            .child(p(tt("desktop.devices_on_your_home_network_stay")))
            .child(p(if cfg!(windows) { tt("desktop.closing_the_window_leaves_it_on") } else { tt("desktop.it_stops_when_you_turn_it") }))
            .child(line(8.).pt(px(4.)).child(btn("yes", tt("desktop.use_my_internet"), V::Brand).on_click(move |_, _, cx| { let room = room.clone(); shell::close(cx); shell::lender(cx).update(cx, |l, cx| { l.agreed = true; l.lend(room, cx) }) })).child(btn("no", tt("desktop.not_now"), V::Ghost).on_click(|_, _, cx| shell::close(cx))))
    }
}
/// The whole line for one room: the words, the switch, and under them how it is going.
pub fn row_for(room: &str, name: &str, private: bool, cx: &App) -> AnyElement {
    let l = shell::lender(cx); let l = l.read(cx); let state = l.of(room).cloned(); let (id, nm) = (room.to_string(), name.to_string());
    let words = state.is_none().then(|| if private { tt("desktop.the_rooms_browser_goes_out_from") } else { tt("desktop.only_for_private_rooms") }.into());
    col(6.).w_full().child(toggle_line(words, state.is_some(), private || state.is_some()).on_click(move |_, _, cx| toggle(id.clone(), nm.clone(), private, cx))).children(state.map(|s| status(&s, l))).into_any_element()
}
fn toggle_line(under: Option<SharedString>, on: bool, can: bool) -> gpui::Stateful<gpui::Div> { crate::kit::toggle("lend", tt("desktop.use_my_internet_in_this_room"), under, on, !can) }
pub fn status(s: &State, l: &Lend) -> AnyElement {
    let (down, up, open) = l.traffic;
    let (color, words) = match s {
        State::On => (GREEN, tt("desktop.the_room_is_using_your_internet")),
        State::Waiting => (BRAND, tt("desktop.ready_starts_when_the_rooms_browser")),
        _ => (AMBER, tt("desktop.connecting")),
    };
    line(10.).text_size(px(13.)).child(div().flex_none().size(px(9.)).rounded_full().bg(c(color)).with_animation("live", Animation::new(Duration::from_millis(1500)).repeat().with_easing(pulsating_between(0.35, 1.0)), |d, v| d.opacity(v)))
        .child(div().flex_1().min_w_0().child(words)).when(*s == State::On, |d| d.child(div().text_color(c(MUTED)).child(format!("{}/s · {} · {} {}", bytes(l.speed), bytes(down + up), open, tt("desktop.connections"))))).into_any_element()
}
/// "Start with my computer", where the system has a place beside the clock.
pub fn startup(cx: &App) -> Option<AnyElement> {
    #[cfg(not(windows))] { let _ = cx; None }
    #[cfg(windows)] { let on = shell::lender(cx).read(cx).auto;
        Some(crate::kit::toggle("auto", tt("desktop.start_with_my_computer"), Some(tt("desktop.waits_beside_the_clock_a_room").into()), on, false).on_click(move |_, _, cx| shell::lender(cx).update(cx, |l, cx| l.set_auto(!on, cx))).into_any_element()) }
}
