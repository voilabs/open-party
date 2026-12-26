//! The call as it is drawn: the buttons in the bar, everyone's face, and the call's own settings. The web app's VoiceChat.tsx.
use std::{cell::RefCell, rc::Rc, time::Duration};

use gpui::{Animation, AnimationExt as _, AnyElement, App, Context, Entity, FontWeight, MouseButton, SharedString, Window, div, ease_out_quint, prelude::*, px};
use serde_json::{Value, json};

use super::{Room, Screen, bar::{mark, round, slider}, stage::picture, voice::{Do, Note, Out, Phase, Prefs}};
use crate::{i18n::{percent, tf, tt}, kit::{Later as _, *}, media::{audio, camera}, net::J as _, shell::{self, Look, Say, Side}};

const GREEN5: u32 = 0x00bc7d; const GREEN4: u32 = 0x00d492; const GREEN3: u32 = 0x5ee9b5; const ROSE5: u32 = 0xff2056; const ROSE3: u32 = 0xffa1ad;

impl Room {
    pub(super) fn call_said(&mut self, o: Out, cx: &mut Context<Self>) {
        match o {
            Out::Now(n) => { if self.vc.phase != n.phase { shell::in_window(cx, |w, _| w.refresh()) } self.vc = *n; if let Some(p) = self.call_set.as_ref().and_then(|p| p.upgrade()) { p.update(cx, |_, cx| cx.notify()) } self.hush(cx) }
            Out::Note(n) => match n {
                Note::NoMic => shell::toast_as("mic", Say::Plain, tt("voice.no_microphone"), Some(tt("voice.you_can_still_listen").into()), 4., None, cx),
                Note::NoCam => shell::toast_as("cam", Say::Bad, tt("voice.couldnt_open_the_camera"), Some(tt("voice.check_the_browsers_permission").into()), 5., None, cx),
                Note::Muted(by) => shell::toast(Say::Plain, tf("voice.turned_your_microphone_off", &[&by]), cx), Note::Error(e) => shell::toast(Say::Bad, e.map_or_else(|| tt("room.no_connection"), |e| crate::i18n::say(&e)), cx),
            },
            Out::Face(sid, i, size) => { let s = self.cams.entry(sid).or_default(); let mut s = s.borrow_mut(); s.now = Some(i); s.size = size; }
            Out::Dark(sid) => if let Some(s) = self.cams.remove(&sid) && let Some(old) = s.borrow_mut().painted.take() { shell::in_window(cx, move |w, _| { let _ = w.drop_image(old); }) },
        }
        cx.notify();
    }
    /// The film steps back while someone else speaks, quickly down and slowly up again.
    fn hush(&mut self, cx: &mut Context<Self>) {
        let to = if self.vc.ducked() { 0.35 } else { 1. }; if self.duck == to || std::mem::replace(&mut self.ducking, true) { return }
        cx.every(30, |s: &mut Self, _| { let low = s.vc.ducked(); let to = if low { 0.35 } else { 1. }; let d = to - s.duck; s.duck = if d.abs() < 0.02 { to } else { s.duck + d * if low { 0.35 } else { 0.12 } }; s.loudness(); s.ducking = s.duck != to; s.ducking });
    }
    pub(super) fn call_key(&mut self, down: bool) -> bool { if !self.vc.on() { return false } self.voice.tell(if !down { Do::Talk(false) } else if self.vc.prefs.ptt && self.vc.mic { Do::Talk(true) } else { Do::Mic }); true }
    /// Whether this person's camera is to be seen here.
    fn seen(&self, id: &str) -> Option<(Rc<RefCell<Screen>>, bool)> { let p = self.vc.of(id).filter(|p| self.vc.on() && p.on("cam") || self.vc.on() && self.vc.cam && p.s("sid") == self.vc.sid)?; let sid = p.s("sid"); (sid == self.vc.sid || self.vc.linked.contains(sid)).then(|| self.cams.get(sid).cloned()).flatten().map(|s| (s, sid == self.vc.sid)) }
    pub(super) fn any_cam(&self) -> bool { self.members.iter().any(|m| self.seen(m.s("id")).is_some()) }

    /// Someone's face: their photo, or their camera while it is on, with a ring that opens while they speak.
    pub fn face(&self, m: &Value, at: f32, place: &str, cx: &mut App) -> AnyElement {
        let id = m.s("id"); let p = self.vc.of(id); let cam = self.seen(id); let speaking = p.is_some_and(|p| self.vc.speaking.contains(p.s("sid"))); let big = (at * 1.6).round(); let on = cam.is_some(); let key = |k: &str, on: bool| SharedString::from(format!("{k} {place} {id} {on}"));
        let badge = p.map(|p| { let mic = if p.s("sid") == self.vc.sid && self.vc.on() { self.vc.mic } else { p.on("mic") }; let n = (at * 0.34).max(18.); let bg = c(if mic { GREEN5 } else { ROSE5 });
            div().id(key("mic-tip", mic)).absolute().left(px(-5.)).bottom(px(-3.)).size(px(n + 6.)).rounded_full().bg(c(BG)).flex().items_center().justify_center().tip(tt(if mic { "voice.in_the_call" } else { "voice.microphone_off" }))
                .child(div().rounded_full().bg(bg).flex().items_center().justify_center().child(ic(if mic { "mic-01" } else { "mic-off-01" }, (at * 0.2).max(11.)).text_color(wh(1.))).with_animation(key("mic", mic), Animation::new(Duration::from_millis(300)), move |d, v| d.size(px(n * spring(v))))) });
        div().relative().flex_none().child(div().absolute().inset_0().rounded_full().overflow_hidden().bg(m.opt("color").map_or(c(BRAND), css)).map(|d| match cam { Some((s, _)) => d.child(picture(s, big / 2.)), None => d.child(avatar(m.opt("image"), m.s("name"), at, m.opt("color"), cx).size_full()) }))
            .child(div().absolute().rounded_full().border_3().border_color(c(GREEN4)).with_animation(key("ring", speaking), Animation::new(Duration::from_millis(300)).with_easing(ease_out_quint()), move |d, v| { let v = if speaking { v } else { 1. - v }; let o = px(at * 0.03 - at * 0.075 * v); d.top(o).left(o).right(o).bottom(o).opacity(v) }))
            .children(badge).with_animation(key("face", on), Animation::new(Duration::from_millis(450)), move |d, v| { let v = spring(v); let v = if on { v } else { 1. - v }; d.size(px(at + (big - at) * v)) }).into_any_element()
    }
    /// The people in the call, over the picture's corner in full screen.
    pub(super) fn call_strip(&self, cx: &mut Context<Self>) -> Option<AnyElement> {
        if !self.vc.on() || self.vc.peers.is_empty() { return None } let at = if self.vc.peers.len() > 8 { 40. } else { 52. }; let l = self.vc.peers.clone();
        Some(div().absolute().right(px(20.)).max_w(gpui::relative(0.6)).flex().flex_wrap().justify_end().gap(px(12.)).children(l.iter().map(|p| self.face(p, at, "strip", cx))).with_animation("strip-in", Animation::new(Duration::from_millis(450)).with_easing(ease_out_quint()), |d, v| d.opacity(v).top(px(20. - 8. * (1. - v)))).into_any_element())
    }

    /// One button to join, then microphone, camera, settings and hang up.
    pub(super) fn call_bar(&self, big: bool, cx: &mut Context<Self>) -> Option<AnyElement> {
        if !self.has("voice") { return None } let (vc, n) = (&self.vc, self.vc.peers.len());
        if !vc.on() { let wait = vc.phase == Phase::Joining; let some = n > 0; let ink = if some { c(GREEN3) } else { c(FG) };
            return Some(div().id("vjoin").relative().flex_none().h(px(40.)).px(px(16.)).flex().items_center().gap(px(8.)).rounded_full().text_size(px(15.)).font_weight(FontWeight::SEMIBOLD).whitespace_nowrap().text_color(ink).bg(if some { ca(GREEN5, 0.2) } else if big { wh(0.15) } else { c(SOFT) }).hover(move |d| d.bg(if some { ca(GREEN5, 0.3) } else { wh(0.15) })).active(|d| d.opacity(0.85)).cursor_pointer().tab_index(0).focus(|d| if by_keys() { d.border_2().border_color(wh(0.8)) } else { d }).tip_at(Side::Above, tt("voice.join_the_voice_chat"))
                .child(ic("g-headphones", 19.).text_color(ink)).child(tt(if wait { "common.connecting" } else { "voice.voice" })).when(some, |d| d.child(div().flex().children(vc.peers.iter().take(3).enumerate().map(|(i, p)| div().when(i > 0, |d| d.ml(px(-8.))).rounded_full().border_2().border_color(c(BG)).child(avatar(p.opt("image"), p.s("name"), 22., p.opt("color"), cx)))))).dis(wait)
                .on_click(cx.listener(move |s, _, _, cx| if !wait { if s.online { s.voice.tell(Do::Join) } else { shell::toast(Say::Bad, tt("room.no_connection"), cx) } })).into_any_element()) }
        let (ptt, open, cam) = (vc.prefs.ptt, vc.mic && (!vc.prefs.ptt || vc.talking), vc.cam); let paint = |d: gpui::Stateful<gpui::Div>, icon: &'static str, ink: gpui::Hsla| d.child(div().absolute().inset_0().flex().items_center().justify_center().child(ic(icon, if big { 26. } else { 21. }).text_color(ink)));
        // `round` draws its picture in the bar's own grey; these are green and red, so it is given an empty one and painted over.
        let mic = if ptt && vc.mic { paint(round("vmic", "none", big, false, tt("voice.hold_to_talk_t")), "g-mic", if open { wh(1.) } else if big { wh(1.) } else { c(MUTED) }).when(open, |d| d.bg(c(GREEN5))).on_mouse_down(MouseButton::Left, cx.listener(|s, _, _, _| s.voice.tell(Do::Talk(true)))).on_mouse_up(MouseButton::Left, cx.listener(|s, _, _, _| s.voice.tell(Do::Talk(false)))).on_mouse_up_out(MouseButton::Left, cx.listener(|s, _, _, _| s.voice.tell(Do::Talk(false)))) }
            else { paint(round("vmic", "none", big, false, tt(if vc.mic { "voice.turn_the_microphone_off_t" } else { "voice.turn_the_microphone_on_t" })), if vc.mic { "g-mic" } else { "g-mic-off" }, c(if open { GREEN3 } else { ROSE3 })).when(!open, |d| d.bg(ca(ROSE5, 0.2))).on_click(cx.listener(|s, _, _, _| s.voice.tell(Do::Mic))) };
        let cam_b = paint(round("vcam", "none", big, false, tt(if cam { "voice.turn_the_camera_off" } else { "voice.turn_the_camera_on" })), if cam { "g-cam" } else { "g-cam-off" }, if cam { c(GREEN3) } else if big { wh(1.) } else { c(MUTED) }).on_click(cx.listener(|s, _, _, _| s.voice.tell(Do::Cam(!s.vc.cam))));
        let set = round("vset", "g-settings", big, false, tt("voice.voice_settings")).child(mark(&self.spots, "vset")).on_click(cx.listener(|s, _, _, cx| { let me = cx.entity(); let v = cx.new(|cx| CallSet::new(me, cx)); s.call_set = Some(v.downgrade()); let at = s.spots.borrow().get("vset").copied().unwrap_or_default(); shell::pop_as(at, Side::Above, 340., Look::Bare, v.into(), cx) }));
        let hang = paint(round("vhang", "none", big, false, tt("voice.leave_the_voice_chat")), "g-hang", c(ROSE3)).on_click(cx.listener(|s, _, _, _| s.voice.tell(Do::Leave)));
        Some(div().flex_none().flex().items_center().rounded_full().bg(ca(GREEN5, 0.15)).p(px(2.)).child(mic).child(cam_b).child(set).child(hang).with_animation("vbar", Animation::new(Duration::from_millis(350)).with_easing(ease_out_quint()), |d, v| d.opacity(v)).into_any_element())
    }
}
/// A little past its end and back. Not an easing: GPUI allows none that leaves 0 to 1.
fn spring(t: f32) -> f32 { let k = t - 1.; (1. + 2.2 * k * k * k + 1.2 * k * k).max(0.) }

pub struct CallSet { room: Entity<Room>, mics: Vec<(String, String)>, cams: Vec<(String, String)>, outs: Vec<(String, String)>, open: Option<usize> }
impl CallSet {
    fn new(room: Entity<Room>, cx: &mut Context<Self>) -> Self { let me = Self { room, mics: vec![], cams: vec![], outs: vec![], open: None }; me.look(cx); cx.every(3000, |s: &mut Self, cx| { s.look(cx); true }); me }
    /// Asked again now and then: devices come and go.
    fn look(&self, cx: &mut Context<Self>) { let f = cx.background_executor().spawn(async { (audio::inputs(), camera::cameras(), audio::outputs()) }); cx.later(f, |s: &mut Self, (a, b, c), cx| if (&s.mics, &s.cams, &s.outs) != (&a, &b, &c) { (s.mics, s.cams, s.outs) = (a, b, c); cx.notify() }) }
    fn set(&self, f: impl FnOnce(&mut Prefs), cx: &mut App) { self.room.update(cx, |r, cx| { let mut p = r.vc.prefs.clone(); f(&mut p); r.vc.prefs = p.clone(); r.voice.tell(Do::Prefs(p)); cx.notify() }) }
    fn pick(&self, i: usize, label: &str, list: &[(String, String)], now: &str, cx: &mut Context<Self>) -> Option<AnyElement> {
        if list.is_empty() { return None } let all: Vec<(String, String)> = [(String::new(), tt("voice.device_default"))].into_iter().chain(list.iter().cloned()).collect(); let shown = all.iter().find(|x| x.0 == now).unwrap_or(&all[0]).1.clone(); let open = self.open == Some(i);
        Some(col(4.).child(div().text_size(px(13.)).text_color(c(MUTED)).child(tt(label))).child(div().id(("dev", i)).h(px(40.)).px(px(12.)).flex().items_center().gap(px(8.)).rounded(px(14.)).bg(fld(0.16)).hover(|d| d.bg(fld(0.26))).cursor_pointer().text_size(px(15.)).tab_index(0).focus(|d| if by_keys() { d.border_2().border_color(c(BRAND)) } else { d }).child(div().flex_1().min_w_0().child(cut(shown))).child(ic(if open { "chevron-up" } else { "chevron-down" }, 16.).text_color(ca(FG, 0.5))).on_click(cx.listener(move |s, _, _, cx| { s.open = (!open).then_some(i); cx.notify() })))
            .when(open, |d| d.child(col(2.).p(px(4.)).rounded(px(14.)).bg(fld(0.12)).children(all.into_iter().enumerate().map(|(k, (id, name))| { let on = id == now; div().id(("opt", i * 100 + k)).h(px(34.)).px(px(10.)).flex().items_center().gap(px(8.)).rounded(px(10.)).text_size(px(14.)).cursor_pointer().hover(|d| d.bg(fld(0.3))).child(div().flex_1().min_w_0().child(cut(name))).when(on, |d| d.child(ic("tick-02", 16.).text_color(c(BRAND)))).on_click(cx.listener(move |s, _, _, cx| { s.open = None; let id = id.clone(); s.set(|p| match i { 0 => p.mic = id, 1 => p.cam = id, _ => p.out = id }, cx); cx.notify() })) }))
                .with_animation("devs", Animation::new(Duration::from_millis(180)), |d, v| d.opacity(v)))).into_any_element())
    }
}
impl Render for CallSet {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let (vc, md) = { let r = self.room.read(cx); (r.vc.clone(), r.is_mod()) }; let p = &vc.prefs; let me = cx.entity(); let high = (window.viewport_size().height * 0.7).min(px(560.));
        let others: Vec<AnyElement> = vc.peers.iter().filter(|x| x.s("sid") != vc.sid).map(|x| { let id = x.s("id").to_string(); let v = p.volume(&id); let (me, i2, i3) = (me.clone(), id.clone(), id.clone()); let name = x.s("name").to_string();
            div().flex().items_center().gap(px(10.)).child(avatar(x.opt("image"), &name, 30., x.opt("color"), cx)).child(div().flex_1().min_w_0().child(div().flex().items_center().gap(px(8.)).text_size(px(14.)).child(div().flex_1().min_w_0().child(cut(name.clone()))).child(div().text_size(px(12.)).text_color(c(MUTED)).child(if vc.linked.contains(x.s("sid")) { percent((v * 100.).round() as f64) } else { tt("common.connecting") })))
                .child(slider(format!("vv {id}"), v, if md && x.on("mic") { 222. } else { 268. }, false, 0.05, move |v, cx| me.update(cx, |s, cx| { s.set(|p| { p.vol.insert(i2.clone(), v); }, cx); cx.notify() }))))
                .when(md && x.on("mic"), |d| d.child(div().id(SharedString::from(format!("vm {id}"))).flex_none().size(px(36.)).rounded_full().flex().items_center().justify_center().cursor_pointer().hover(|d| d.bg(ca(ROSE5, 0.2))).tip(tf("voice.turn_off_microphone_of", &[&name])).child(ic("mic-off-01", 16.).text_color(c(MUTED))).on_click(cx.listener(move |s, _, _, cx| { s.room.read(cx).send(json!({ "t": "vc-mute", "id": i3 })); })))).into_any_element() }).collect();
        let picks = [self.pick(0, "voice.microphone", &self.mics, &p.mic, cx), self.pick(1, "voice.camera", &self.cams, &p.cam, cx), self.pick(2, "voice.speaker", &self.outs, &p.out, cx)];
        let sw = |id: &'static str, k: &str, on: bool, f: fn(&mut Prefs)| div().min_h(px(40.)).flex().items_center().justify_between().gap(px(16.)).text_size(px(14.)).child(div().flex_1().min_w_0().child(tt(k))).child(switch(id, on, false).on_click(cx.listener(move |s, _, _, cx| { s.set(f, cx); cx.notify() })));
        div().id("callset").w_full().max_h(high).overflow_y_scroll().rounded(px(16.)).border_1().border_color(ca(FG, 0.08)).bg(c(PANEL)).p(px(16.)).shadow_lg().flex().flex_col().gap(px(16.)).text_color(c(FG)).when(!others.is_empty(), |d| d.child(col(10.).children(others)))
            .child(col(12.).children(picks.into_iter().flatten())).child(col(0.).child(sw("duck", "voice.lower_the_film_while_someone", p.duck, |p| p.duck = !p.duck)).child(sw("ptt", "voice.push_to_talk_hold_t", p.ptt, |p| p.ptt = !p.ptt)).child(sw("clean", "voice.reduce_background_noise", p.clean, |p| p.clean = !p.clean))).child(div().text_size(px(13.)).line_height(px(18.)).text_color(c(MUTED)).child(tt("voice.nothing_is_recorded")))
    }
}
