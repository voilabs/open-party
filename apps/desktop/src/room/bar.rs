//! The room's page: where everything lies, the controls under the picture, the seats, the same room in full screen, and the small
//! player that stays when another page is open.
use std::{rc::Rc, time::{Duration, Instant}};

use gpui::{Animation, AnimationExt as _, AnyElement, App, Bounds, Context, DragMoveEvent, Entity, FontWeight, MouseButton, MouseMoveEvent, Pixels, SharedString, Window, canvas, deferred, div, ease_out_quint, linear_color_stop, linear_gradient, point, prelude::*, px, size};
use serde_json::{Value, json};

use super::{Room, Spots, cards, chat, client::Mode, mouse, sounds, stage::picture};
use crate::{i18n::{tf, tt}, input::{Input, InputEvent}, kit::{Later as _, *}, lend, media::smooth, net::{self, J as _}, prefs, shell::{self, Look, Route, Side}, time};

/// Full screen: when the controls are up, and the lines of the chat that pass by.
#[derive(Default)]
pub struct Full { pub on: bool, pub up: bool, pub chat: bool, near: Option<Instant>, y: f32, until: Option<Instant>, fresh: Vec<(String, Instant)>, field: Option<Entity<Input>>, want: bool }
impl Full {
    pub fn set_chat(&mut self, on: bool) { self.chat = on; prefs::set("ow:fs-chat", on) }
    fn stay(&mut self, ms: u64) { self.until = Some(Instant::now() + Duration::from_millis(ms)) }
    pub fn write(&mut self) { self.up = true; self.stay(2400); self.want = true }
    /// A new line stays for a few seconds, a long one a little longer.
    pub fn heard(&mut self, m: &Value) { let ms = 7000 + (m.s("body").chars().count() as u64 * 40).min(4000); self.fresh.push((m.opt("cid").unwrap_or(m.s("id")).into(), Instant::now() + Duration::from_millis(ms))) }
}
pub fn mark(s: &Spots, k: &'static str) -> impl IntoElement { let s = s.clone(); canvas(move |b, _, _| { s.borrow_mut().insert(k, b); }, |_, _, _, _| {}).absolute().inset_0() }
fn spot(s: &Spots, k: &str) -> Bounds<Pixels> { s.borrow().get(k).copied().unwrap_or_default() }
pub const DEEP: u32 = 0x06141d;
/// The wide round buttons of the bar.
pub fn wide(id: &'static str, main: bool, glass: bool) -> gpui::Stateful<gpui::Div> {
    let (bg, ink, over) = if glass { (wh(0.15), c(0x9cc8e6), ca(BRAND, 0.25)) } else if main { (c(BRAND), c(DEEP), c(0x7fb6dc)) } else { (ca(BRAND, 0.15), c(0x9cc8e6), ca(BRAND, 0.25)) };
    div().id(id).relative().flex_none().h(px(40.)).px(px(20.)).flex().items_center().gap(px(8.)).rounded_full().bg(bg).text_color(ink).hover(move |d| d.bg(over)).active(|d| d.opacity(0.85)).cursor_pointer().text_size(px(15.)).font_weight(FontWeight::SEMIBOLD).whitespace_nowrap().tab_index(0).focus(|d| if by_keys() { d.border_2().border_color(wh(0.8)) } else { d })
}
/// A round button of the room; `big` in full screen.
pub fn round(id: &'static str, icon: &'static str, big: bool, on: bool, tip: impl Into<SharedString>) -> gpui::Stateful<gpui::Div> {
    let col = if big { wh(1.) } else if on { c(FG) } else { c(MUTED) }; let g = SharedString::from(format!("rb {id}"));
    div().id(id).group(g.clone()).relative().flex_none().size(px(if big { 44. } else { 36. })).rounded_full().flex().items_center().justify_center().cursor_pointer().when(on && !big, |d| d.bg(c(SOFT))).hover(move |d| d.bg(if big { wh(0.2) } else { c(SOFT) })).active(|d| d.opacity(0.8)).tab_index(0).focus(|d| if by_keys() { d.border_2().border_color(c(BRAND)) } else { d })
        .tip_at(Side::Above, tip.into()).child(ic(icon, if big { 26. } else { 21. }).text_color(col).group_hover(g, |s| s.text_color(if big { wh(1.) } else { c(FG) })))
}
/// A line to drag along, from 0 to 1.
pub fn slider(id: impl Into<SharedString>, now: f32, wide: f32, white: bool, step: f32, change: impl Fn(f32, &mut App) + 'static) -> AnyElement {
    let id: SharedString = id.into(); let (i1, i2) = (id.clone(), id.clone()); struct Drag(SharedString); impl Render for Drag { fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement { div() } }
    let at = Rc::new(std::cell::Cell::new(Bounds::default())); let (a, b, d2) = (at.clone(), at.clone(), at); let f = Rc::new(change); let (f2, f3) = (f.clone(), f.clone()); let col = if white { wh(1.) } else { c(BRAND) };
    let to = move |x: Pixels, b: Bounds<Pixels>| { let v = (f32::from(x - b.left() - px(7.)) / (f32::from(b.size.width) - 14.)).clamp(0., 1.); (v / step).round() * step };
    div().id(id).flex_none().relative().w(px(wide)).h(px(24.)).flex().items_center().cursor_pointer().child(canvas(move |b, _, _| a.set(b), |_, _, _, _| {}).absolute().inset_0())
        .child(div().w_full().h(px(6.)).rounded_full().bg(wh(0.18)).child(div().h_full().rounded_full().bg(col).w(px(7. + (wide - 14.) * now)))).child(div().absolute().left(px((wide - 14.) * now)).size(px(14.)).rounded_full().bg(col).shadow_sm())
        .on_mouse_down(MouseButton::Left, move |e, _, cx| f(to(e.position.x, b.get()), cx)).on_drag(Drag(i1), |d, _, _, cx| cx.new(|_| Drag(d.0.clone())))
        .on_drag_move::<Drag>(move |e: &DragMoveEvent<Drag>, _, cx| if e.drag(cx).0 == i2 { f2(to(e.event.position.x, d2.get()), cx) })
        .on_scroll_wheel(move |e, _, cx| { let up = f32::from(e.delta.pixel_delta(px(20.)).y) > 0.; f3((now + if up { step } else { -step }).clamp(0., 1.), cx); cx.stop_propagation() }).into_any_element()
}
fn vol_icon(muted: bool, v: f32) -> &'static str { if muted || v == 0. { "g-muted" } else if v < 0.5 { "g-volume-low" } else { "g-volume" } }

struct Resize; impl Render for Resize { fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement { div() } }

impl Render for Room {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        self.hook(window, cx); if window.focused(cx).is_none() { self.focus.focus(window) }
        let full = window.is_fullscreen(); if full != self.fs.on { self.fs.on = full; if full { self.fs.chat = prefs::on("ow:fs-chat", true); self.fs.y = 999.; self.fs.up = true; self.fs.stay(2500) } self.count_unread(0, cx); self.share(cx) }
        if let Some(p) = &self.set_open { return div().size_full().relative().pt(px(crate::bar::high(window))).child(p.clone()).into_any_element() }
        let win = window.viewport_size(); let (fs, thea) = (full, self.theatre && !full); let compact = win.width < px(1024.); let bare = fs || thea; let status = self.status();
        // Everything has its place worked out here, because the glow, the layers over the picture and the bar all hold on to its edges.
        let (w, h) = (f32::from(win.width) - if bare { 0. } else { 66. }, f32::from(win.height)); let panel = self.panel && !fs; let cap = 720f32.min((w * 0.5).floor()).max(340.);
        let pw = if panel { if compact { if self.vc.on() && w < 912. { 280. } else { 340. } } else { self.chat_w.map_or(340., |x| x.clamp(280., cap)) } } else { 0. }; let left = w - pw - if panel && !thea { 12. } else { 0. };
        let m = if bare { 0. } else { 12. }; let (bar_h, seats_h) = (if fs { 0. } else { 56. }, if bare { 0. } else if self.any_cam() { 144. } else { 106. }); let ratio = self.ratio(); let sw = left - 2. * m; let lid = crate::bar::high(window); let edge = if lid > 0. && !bare { lid + 4. } else { lid + m }; let room_h = h - edge - bar_h - seats_h; let mut sh = room_h; let mut top = edge;
        if compact && !bare { sh = (sw / ratio).min(room_h); top = edge + (room_h - sh) / 2. }
        let pic_w = sw.min(sh * ratio); let pic_h = pic_w / ratio; let pic = Bounds::new(point(px(m + (sw - pic_w) / 2.), px(top + (sh - pic_h) / 2.)), size(px(pic_w), px(pic_h))); let stage = Bounds::new(point(px(m), px(top)), size(px(sw), px(sh)));
        self.light.geo = (pic, size(px(w), px(h))); let r = if bare { 0. } else { 20. };
        let at = |b: Bounds<Pixels>| div().absolute().left(b.origin.x).top(b.origin.y).w(b.size.width).h(b.size.height);

        let mut d = div().id("room").relative().size_full().overflow_hidden().bg(if bare { dark(1.) } else { c(BG) }).track_focus(&self.focus).on_key_down(cx.listener(|s, e, w, cx| s.shortcut(e, w, cx))).on_key_up(cx.listener(|s, e: &gpui::KeyUpEvent, _, _| if e.keystroke.key == "t" { s.call_key(false); }))
            .on_mouse_move(cx.listener(|s, e: &MouseMoveEvent, w, cx| s.wake(e, w, cx))).child(self.glow_view())
            .child(at(pic).child(self.surface(r, window, cx)))
            .child(at(pic).overflow_hidden().rounded(px(r)).children(self.pings_view(pic)).children(self.floats_view(pic)));
        if let Some(l) = self.lens_view(pic, stage, cx) { d = d.child(l) }
        if let Some(s) = &status { d = d.child(self.status_view(s, r, cx).absolute().left(pic.origin.x).top(pic.origin.y).w(pic.size.width).h(pic.size.height)) }
        d = d.children(self.chip_view(pic, status.is_none() && !fs, cx)).child(self.cards_view(stage, cx)).children(self.ready_view(stage, cx));
        if fs { d = d.child(self.veils()).children(self.call_strip(cx)).child(self.fs_head(cx)).children(self.fs_chat(window, cx)).children(self.fs_hint()); }
        // The bar lines up with the picture's own edges.
        let bar = self.bar(fs, thea, compact, cx);
        let bar = if fs { let up = self.fs.up; div().id("fsbar").absolute().left_0().right_0().bottom_0().px(px(20.)).pb(px(16.)).when(up, |d| d.occlude()).child(mark(&self.spots, "bar")).child(bar).with_animation(if up { "bar-up" } else { "bar-down" }, Animation::new(Duration::from_millis(300)).with_easing(ease_out_quint()), move |d, v| { let v = if up { v } else { 1. - v }; d.opacity(v).bottom(px(-12. * (1. - v))) }).into_any_element() }
            else { let b = if thea || compact { Bounds::new(point(px(16.), px(top + sh)), size(px(left - 32.), px(bar_h))) } else { Bounds::new(point(pic.origin.x, px(top + sh)), size(px(pic_w + 10.), px(bar_h))) }; at(b).child(mark(&self.spots, "bar")).flex().items_center().child(bar).into_any_element() };
        if !(fs && !self.fs.up && self.fs.until.is_none() && !self.fs.up) || fs { d = d.child(bar) }
        if !bare { d = d.child(div().absolute().left_0().w(px(left)).top(px(top + sh + bar_h)).h(px(seats_h)).pt(px(8.)).flex().items_start().justify_center().gap(px(16.)).children(self.seats(cx))) }
        if panel {
            let b = Bounds::new(point(px(left), px(edge)), size(px(pw), px(h - edge - m))); let style = gpui::StyleRefinement::default().size_full();
            let mut p = at(b).relative().absolute().child(mark(&self.spots, "panel")).when(thea, |d| d.bg(c(0x0d0f11))).child(gpui::AnyView::from(self.chat.clone()).cached(style));
            if !compact { p = p.child(div().id("grip").group("grip").absolute().left_0().top_0().bottom_0().w(px(12.)).cursor_col_resize().tip(tt("room.drag_to_resize_double_click")).child(div().absolute().left(px(2.)).top(px(24.)).bottom(px(24.)).w(px(3.)).rounded_full().group_hover("grip", |d| d.bg(ca(BRAND, 0.6))))
                .on_drag(Resize, |_, _, _, cx| cx.new(|_| Resize)).on_click(cx.listener(|s, e: &gpui::ClickEvent, _, cx| if e.click_count() == 2 { s.chat_w = None; prefs::set("ow:chatW", Value::Null); cx.notify() }))) }
            d = d.child(if thea { p.with_animation("thea-in", Animation::new(Duration::from_millis(300)).with_easing(ease_out_quint()), move |d, v| d.opacity(v).left(px(left + 24. * (1. - v)))).into_any_element() } else { p.into_any_element() });
        }
        let d = d.on_drag_move::<Resize>(cx.listener(move |s, e: &DragMoveEvent<Resize>, _, cx| { let x = f32::from(e.bounds.right() - e.event.position.x) - if thea { 0. } else { 12. }; let n = x.clamp(280., cap).round(); if s.chat_w != Some(n) { s.chat_w = Some(n); prefs::set("ow:chatW", n as f64); cx.notify() } }));
        d.children(self.lock_note()).children(self.expiry_view(cx)).children(self.tour_view(window, cx)).into_any_element()
    }
}

impl Room {
    fn bar(&self, fs: bool, thea: bool, compact: bool, cx: &mut Context<Self>) -> gpui::Div {
        let (can, md) = (self.can(), self.is_mod()); let live = self.live(); let sp = self.spots.clone();
        let main = if can { wide("drop", false, fs).child(tt("room.let_go_of_control")).on_click(cx.listener(|s, _, _, cx| { s.tell(json!({ "t": "release-control" }), cx); })) }
            else if md { wide("take", true, false).child(ic("g-pointer", 16.).text_color(c(DEEP))).child(tt("room.take_control")).on_click(cx.listener(|s, _, _, cx| { let id = s.my_id().to_string(); s.hand(Some(&id), cx) })) }
            else { let asked = self.asked.is_some(); wide("ask", true, false).child(ic("g-pointer", 16.).text_color(c(DEEP))).child(tt(if asked { "room.requested" } else { "room.ask_for_control" })).dis(asked).on_click(cx.listener(|s, _, _, cx| if s.asked.is_none() { s.ask_control(cx) })) };
        let (muted, vol) = (self.muted, self.vol); let me = cx.entity();
        let mute = round("mute", vol_icon(muted, vol), fs, false, tt(if muted { "room.unmute_m" } else { "room.mute_m" })).on_click(cx.listener(|s, _, _, cx| s.mute(cx)));
        let slide = (fs || !compact).then(|| div().when(fs, |d| d.mr(px(12.))).child(slider("vol", if muted { 0. } else { vol }, if fs { 96. } else { 80. }, fs, 0.05, move |v, cx| me.update(cx, |s, cx| s.volume(v, cx)))));
        let (emoji, snd) = (self.has("reactions"), self.has("sounds"));
        let mut d = div().flex_1().min_w_0().flex().items_center().gap(px(8.));
        let call = self.call_bar(fs, cx); if fs { d = d.child(mute).children(slide).child(main).children(call) } else { d = d.child(main).children(call); return self.tail(d, Some(mute), slide, emoji, snd, fs, thea, compact, live, sp, cx) }
        self.tail(d, None, None::<gpui::Div>, emoji, snd, fs, thea, compact, live, sp, cx)
    }
    #[allow(clippy::too_many_arguments)]
    fn tail(&self, d: gpui::Div, mute: Option<gpui::Stateful<gpui::Div>>, slide: Option<gpui::Div>, emoji: bool, snd: bool, fs: bool, thea: bool, compact: bool, live: bool, sp: Spots, cx: &mut Context<Self>) -> gpui::Div {
        let s2 = sp.clone(); let label = if emoji && snd { "sound.reactions_and_sounds" } else if emoji { "room.send_a_reaction" } else { "admin.settings.sound_effects" };
        d.when(thea && !compact && self.members.len() > 1, |d| d.child(div().ml(px(8.)).flex().items_center().gap(px(6.)).children(self.members.iter().take(8).cloned().map(|m| { let on = m.on("canControl"); div().id(SharedString::from(format!("tf {}", m.s("id")))).relative().flex_none().rounded_full().when(self.is_mod(), |d| d.cursor_pointer()).tip(self.seat_title(&m)).child(self.face(&m, 34., "theatre", cx)).when(on, |d| d.child(div().absolute().top(px(-3.)).left(px(-3.)).right(px(-3.)).bottom(px(-3.)).rounded_full().border_3().border_color(c(BRAND)))).on_click(cx.listener(move |s, _, _, cx| s.seat(&m, cx))) }))))
            .child(div().flex_1())
            .when(emoji || snd, |d| d.child(round("react", "g-smile", fs, false, tt(label)).child(mark(&sp, "react")).on_click(cx.listener(move |s, _, _, cx| { let c = s.client.clone(); let v = cx.new(|_| Reactions { send: c, emoji, snd }); shell::pop_as(spot(&s2, "react"), Side::Above, 344., Look::Bare, v.into(), cx) }))))
            .children(mute).children(slide)
            .child(round("more", "g-more", fs, false, tt("room.more")).child(mark(&sp, "more")).on_click(cx.listener(|s, _, _, cx| s.open_more(cx))))
            .when(fs && self.has("chat"), |d| { let on = self.fs.chat; let n = self.unread; d.child(round("fschat", if on { "g-chat" } else { "g-chat-off" }, fs, false, tt(if on { "room.close_chat" } else { "room.open_chat" })).when(!on && n > 0, |d| d.child(div().absolute().top(px(-2.)).right(px(-2.)).h(px(18.)).min_w(px(18.)).px(px(4.)).rounded_full().bg(c(BRAND)).flex().items_center().justify_center().text_size(px(11.)).font_weight(FontWeight::SEMIBOLD).text_color(c(DEEP)).child(n.to_string()))).on_click(cx.listener(|s, _, _, cx| s.toggle_panel(cx)))) })
            .when(mouse::CAN && self.can() && !compact, |d| d.child(round("lock", "g-mouse-lock", fs, false, tt("room.lock_the_mouse_l")).when(!live, |d| d.opacity(0.4)).on_click(cx.listener(|s, _, w, cx| s.toggle_lock(w, cx)))))
            .when(!compact, |d| d.child(round("thea", if thea { "g-theatre-on" } else { "g-theatre" }, fs, thea, tt(if thea { "room.leave_theatre_mode_c" } else { "room.theatre_mode_c" })).on_click(cx.listener(|s, _, w, cx| s.toggle_theatre(w, cx)))))
            .child(round("full", if fs { "g-full-exit" } else { "g-full" }, fs, false, tt(if fs { "room.exit_full_screen_f" } else { "common.full_screen_f" })).on_click(|_, w, _| w.toggle_fullscreen()))
            .when(compact && !fs, |d| { let n = self.unread; d.child(wide("panel", false, false).tip("Panel (P)").child(ic("g-chat", 19.).text_color(c(0x9cc8e6))).when(!self.panel && n > 0, |d| d.child(div().absolute().top(px(-4.)).right(px(-4.)).h(px(20.)).min_w(px(20.)).px(px(4.)).rounded_full().bg(c(BRAND)).flex().items_center().justify_center().text_size(px(11.)).text_color(wh(1.)).child(n.to_string()))).on_click(cx.listener(|s, _, _, cx| s.toggle_panel(cx)))) })
    }
    fn seats(&self, cx: &mut Context<Self>) -> Vec<AnyElement> {
        let md = self.is_mod(); let own = self.room.s("ownerId").to_string(); let sp = self.spots.clone();
        let mut v: Vec<AnyElement> = self.members.iter().cloned().map(|m| {
            let on = m.on("canControl"); let at = Rc::new(std::cell::Cell::new(Bounds::default())); let (a, a2) = (at.clone(), at); let m2 = m.clone(); let owner = m.s("id") == own;
            div().id(SharedString::from(format!("seat {}", m.s("id")))).relative().flex_none().min_w(px(70.)).min_h(px(70.)).p(px(3.)).rounded_full().when(md, |d| d.cursor_pointer()).tab_index(0).focus(|d| if by_keys() { d.bg(ca(BRAND, 0.4)) } else { d })
                .when(on, |d| d.shadow(vec![gpui::BoxShadow { color: ca(BRAND, 0.45), offset: point(px(0.), px(0.)), blur_radius: px(18.), spread_radius: px(2.) }]).bg(c(BG)).child(div().absolute().top(px(-3.)).left(px(-3.)).right(px(-3.)).bottom(px(-3.)).rounded_full().border_3().border_color(c(BRAND))))
                .child(canvas(move |b, _, _| a.set(b), |_, _, _, _| {}).absolute().inset_0()).child(self.face(&m, 64., "seat", cx))
                .when(on, |d| d.child(div().absolute().right(px(-10.)).bottom(px(-10.)).child(cards::hand(36.))))
                .when(owner, |d| d.child(div().absolute().top(px(-4.)).right(px(-4.)).size(px(28.)).rounded_full().border_3().border_color(c(BG)).child(div().size_full().rounded_full().bg(linear_gradient(180., linear_color_stop(c(0xfcd34d), 0.), linear_color_stop(c(0xf59e0b), 1.))).flex().items_center().justify_center().child(ic("g-crown", 15.).text_color(c(0x3b2600))))))
                .on_hover({ let me = cx.weak_entity(); let m = m.clone(); move |over, _, cx| if *over { let (b, m, me) = (a2.get(), m.clone(), me.clone()); let id = m.s("id").to_string();
                    let _ = me.update(cx, |s, cx| { s.hover = Some((id.clone(), b)); cx.later(gpui::Timer::after(Duration::from_millis(350)), move |s: &mut Room, _, cx| if s.hover.as_ref().is_some_and(|h| h.0 == id) { let r = s.in_room(&m); let note = if r.owner { None } else if m.on("canControl") { Some(tt("room.controlling_the_browser")) } else { None }; crate::friends::card_hover(m.s("id").into(), m.s("name").into(), m.opt("image").map(Into::into), Some(r), note, b, Side::Above, cx) }) }); } else { let _ = me.update(cx, |s, _| s.hover = None); } })
                .on_click(cx.listener(move |s, _, _, cx| s.seat(&m2, cx))).into_any_element() }).collect();
        v.push(div().id("invite").relative().flex_none().size(px(70.)).rounded_full().border_2().border_dashed().border_color(wh(0.15)).hover(|d| d.border_color(wh(0.3))).flex().items_center().justify_center().cursor_pointer().tip(tt("room.invite")).child(mark(&sp, "invite")).child(ic("g-invite", 24.).text_color(c(MUTED))).on_click(cx.listener(|s, _, _, cx| s.invite(cx))).into_any_element()); v
    }
    pub fn invite(&self, cx: &mut App) { super::settings::invite(self.id.clone(), self.is_mod(), cx) }
    pub fn settings(&mut self, tab: &'static str, cx: &mut Context<Self>) { let me = cx.weak_entity(); self.set_open = Some(cx.new(|cx| super::settings::Page::new(me, self, tab, cx))); shell::in_window(cx, |w, _| if w.is_fullscreen() { w.toggle_fullscreen() }); cx.refresh_windows(); cx.notify() }

    // ---- the menu ----
    fn open_more(&mut self, cx: &mut Context<Self>) {
        let me = cx.entity(); let v = cx.new(|cx| { cx.observe(&me, |_, _, cx| cx.notify()).detach(); More { room: me, page: None, custom: cx.new(|cx| Input::new("", cx).digits().center().most(3)), back: false } }); shell::pop_as(spot(&self.spots, "more"), Side::AboveEnd, 288., Look::Bare, v.into(), cx)
    }
    fn more_items(&self, compact: bool, cx: &App) -> Vec<Line> {
        let (live, can, md) = (self.live(), self.can(), self.is_mod()); let mut v = vec![Line::new("room.ambient_light", "sparkles", |s, _, cx| s.toggle_light(cx)).sw(self.light.on)];
        if self.has("smooth") { v.push(Line::new("room.smooth_motion", "film-01", |_, _, cx| { smooth::set(!smooth::on()); cx.notify() }).sw(smooth::on())) }
        if compact { v.push(Line::new("room.theatre_mode", "clapperboard", |s, w, cx| s.toggle_theatre(w, cx)).sw(self.theatre_on)); if mouse::CAN { v.push(Line::new("room.lock_the_mouse", "cursor-in-window", |s, w, cx| s.toggle_lock(w, cx)).off(!can || !live)) } }
        v.push(Line::new("room.magnifier", "zoom-in-area", |s, _, cx| s.toggle_lens(cx)).sw(self.lens.is_some()).off(!live)); v.push(Line::new("room.picture_in_picture", "picture-in-picture-on", |s, _, cx| s.toggle_pip(cx)).sw(self.pip.is_some()).off(!live));
        let left = self.sleep.map(|t| ((t - time::now()) as f64 / 60_000.).ceil().max(0.) as i64);
        let mut sub = vec![(tt("common.off"), left.is_none(), go(|s, cx| { s.set_sleep(None); cx.notify() }))]; for m in [15, 30, 45, 60, 90] { sub.push((tf("room.minutes", &[&m]), false, go(move |s, cx| s.sleep_for(m, cx)))) }
        v.push(Line::new("room.sleep_timer", "moon-02", |_, _, _| {}).val(left.map_or_else(|| tt("common.off"), |l| tf("common.min", &[&l]))).sub(sub).custom(480, |s, m, cx| s.sleep_for(m, cx)));
        let ws = self.mode == Mode::Ws; v.push(Line::new("room.stream_connection", "wifi-01", |_, _, _| {}).val(if ws { "WebSocket" } else { "WebRTC" }.into()).sub(vec![(tt("room.webrtc_recommended"), !ws, go(|s, cx| s.set_mode(Mode::Rtc, cx))), (tt("room.websocket_backup"), ws, go(|s, cx| s.set_mode(Mode::Ws, cx)))]));
        if self.has("clipboard") { v.push(Line::new("room.copy_remote_clipboard", "copy-01", |s, _, cx| { s.tell(json!({ "t": "copy" }), cx); }).off(!can).sep()) }
        if md && self.has("nights") { v.push(Line::new(if self.night.is_object() { "night.change_the_plan" } else { "night.plan_a_film_night" }, "calendar-add-01", |s, _, cx| s.plan_night(cx))) }
        if md && self.has("polls") { v.push(Line::new("room.start_a_poll", "chart-column", |s, _, cx| cards::ask_poll(s, cx))); v.push(Line::new("room.spin_a_wheel", "loader-pinwheel", |s, _, cx| cards::ask_wheel(s, cx))) }
        let brk = |s: &mut Room, m: i64, cx: &mut Context<Room>| { s.tell(json!({ "t": "break-start", "mins": m, "autoReady": false }), cx); };
        if md && self.has("breaks") { v.push(Line::new("room.start_a_break", "coffee-02", |_, _, _| {}).sub([2, 5, 10, 15].map(|m| (tf("room.minutes", &[&m]), false, go(move |s, cx| brk(s, m, cx)))).into()).custom(30, brk)) }
        // Here the app does itself what the site can only point to: the room goes out through this computer.
        let mine = self.home.is_object() && self.home.s("id") == self.my_id(); let lending = shell::lender(cx).read(cx).of(&self.id).is_some();
        v.push(Line::says(tt("desktop.use_my_internet_here"), "route-01", |s, _, cx| lend::toggle(s.id.clone(), s.name(), s.room.s("visibility") != "public", cx)).sw(lending));
        if mine && !lending { v.push(Line::new("room.stop_using_my_internet", "route-01", |s, _, cx| shell::call(net::send("DELETE", format!("/rooms/{}/home", s.id), None), |_, _| {}, cx))) }
        if md && self.has("route") && !self.home.is_object() { v.push(Line::new("room.refresh_connection", "route-01", |s, _, cx| shell::call(net::post(format!("/rooms/{}/circuit", s.id), json!({})), |_, _| {}, cx))) }
        v.push(Line::new("common.room_settings", "settings-02", |s, _, cx| s.settings("general", cx)).sep()); v.push(Line::new("room.keyboard_shortcuts", "keyboard", |s, _, cx| s.show_keys(cx))); v.push(Line::new("room.quick_tour", "help-circle", |s, _, cx| { s.tour = Some(0); cx.notify() }));
        let public = self.room.s("visibility") == "public"; if public { v.push(Line::new("common.report_room", "flag-02", |s, _, cx| crate::views::report::open(&s.id, &s.name(), cx)).sep()) }
        let l = Line::new("common.leave_room", "logout-03", |s, _, cx| s.exit(cx)); v.push(if public { l } else { l.sep() });
        if md { v.push(Line { danger: true, ..Line::new("room.close_browser", "power", |s, _, cx| s.close_browser(cx)).sep() }) } v
    }
    fn plan_night(&mut self, cx: &mut Context<Self>) { let me = cx.weak_entity(); crate::views::night::plan(self.id.clone(), self.night.clone(), Rc::new(move |n, cx| { let _ = me.update(cx, |s, cx| { s.night = n; s.share(cx); cx.notify() }); }), cx) }
    pub fn night_is(&mut self, n: Value, cx: &mut Context<Self>) { self.night = n; self.share(cx); cx.notify() }

    // ---- full screen ----
    fn wake(&mut self, e: &MouseMoveEvent, window: &mut Window, cx: &mut Context<Self>) {
        if !self.fs.on || self.hands.lock.is_some() { return } let can = self.can(); let y = f32::from(window.viewport_size().height - e.position.y); self.fs.y = y; if can { self.fs.near = Some(Instant::now()) }
        let over = self.fs.up && self.fs.chat && spot(&self.spots, "fschat").contains(&e.position) && !can;
        if over { self.fs.y = 999.; self.fs.stay(2400) } else if y < if self.fs.up { 110. } else if can { 28. } else { 9999. } { self.fs.up = true; self.fs.stay(if can { 1200 } else { 2400 }) } else if self.fs.up { self.fs.stay(350) } cx.notify();
    }
    pub fn fs_tick(&mut self, cx: &mut Context<Self>) {
        let n = self.fs.fresh.len(); self.fs.fresh.retain(|f| f.1 > Instant::now()); if n != self.fs.fresh.len() { cx.notify() }
        if !self.fs.on { return } if self.fs.near.is_some_and(|t| t.elapsed().as_millis() > 1800) { self.fs.near = None; cx.notify() }
        if self.fs.up && self.fs.until.is_none_or(|t| t < Instant::now()) { let me = cx.weak_entity(); shell::in_window(cx, move |w, cx| { let busy = shell::busy(cx); let _ = me.update(cx, |s, cx| { let writing = s.fs.field.as_ref().is_some_and(|f| f.read(cx).focused(w)); if s.fs.y < 88. || writing || busy { s.fs.stay(1000) } else { s.fs.up = false; cx.notify() } }); }) }
    }
    fn faded(&self, id: &'static str, d: gpui::Div, dy: f32) -> AnyElement { let up = self.fs.up; d.with_animation(SharedString::from(format!("{id} {up}")), Animation::new(Duration::from_millis(300)).with_easing(ease_out_quint()), move |d, v| { let v = if up { v } else { 1. - v }; d.opacity(v).top(px(dy * (1. - v))) }).into_any_element() }
    fn veils(&self) -> AnyElement {
        let g = |a, b, up: bool| linear_gradient(if up { 0. } else { 180. }, linear_color_stop(dark(a), 0.), linear_color_stop(dark(b), 1.));
        self.faded("veil", div().absolute().left_0().w_full().h_full().child(div().absolute().top_0().left_0().right_0().h(px(80.)).bg(g(0.75, 0.3, false))).child(div().absolute().top(px(80.)).left_0().right_0().h(px(80.)).bg(g(0.3, 0., false))).child(div().absolute().bottom_0().left_0().right_0().h(px(128.)).bg(g(0.85, 0.45, true))).child(div().absolute().bottom(px(128.)).left_0().right_0().h(px(128.)).bg(g(0.45, 0., true))), 0.)
    }
    fn fs_head(&self, cx: &mut Context<Self>) -> AnyElement {
        let who = self.member(&self.driver.0).filter(|m| m.on("canControl") && m.s("id") != self.my_id()).map(|m| tf("room.has_control_right_now", &[&m.s("name")]));
        self.faded("head", div().absolute().left_0().w_full().px(px(24.)).pt(px(20.)).flex().items_start().gap(px(16.)).text_color(wh(1.)).child(div().flex_1().min_w_0().child(div().truncate().text_size(px(22.)).line_height(px(27.)).font_weight(FontWeight::BOLD).child(self.name())).child(line(8.).mt(px(4.)).text_size(px(14.)).text_color(wh(0.8)).child(div().size(px(8.)).rounded_full().bg(c(0x00d492))).child(tf("room.online", &[&self.members.len()])).children(who)))
            .when(!self.vc.on(), |d| d.child(div().flex().children(self.members.iter().take(7).enumerate().map(|(i, m)| div().when(i > 0, |d| d.ml(px(-8.))).child(avatar(m.opt("image"), m.s("name"), 36., m.opt("color"), cx)))))), -12.)
    }
    fn fs_hint(&self) -> Option<AnyElement> { let on = self.fs.near.is_some() && !self.fs.up; (self.can() && self.hands.lock.is_none()).then(|| div().absolute().bottom(px(8.)).left_0().right_0().flex().justify_center().child(div().h(px(4.)).rounded_full().bg(wh(0.6)).with_animation(if on { "hint-on" } else { "hint-off" }, Animation::new(Duration::from_millis(300)), move |d, v| { let v = if on { v } else { 1. - v }; d.opacity(v).w(px(40. + 40. * v)) })).into_any_element()) }
    fn fs_chat(&mut self, window: &mut Window, cx: &mut Context<Self>) -> Option<AnyElement> {
        if !self.fs.chat || !self.has("chat") { return None } let up = self.fs.up && self.hands.lock.is_none();
        let field = self.fs.field.get_or_insert_with(|| { let i = cx.new(|cx| Input::new(tt("room.write_a_message"), cx).most(1000)); cx.subscribe_in(&i, window, |s, i, e, w, cx| match e { InputEvent::Submit => s.fs_say(i, cx), InputEvent::Escape => s.focus.focus(w), InputEvent::Change => cx.notify(), _ => {} }).detach(); i }).clone();
        if std::mem::take(&mut self.fs.want) { field.read(cx).focus(window) } let on = field.read(cx).focused(window); let some = !field.read(cx).is_empty(); let me = shell::me_id(cx); let still = self.can();
        let mut all = self.chat.read(cx).lines(cx); if !up { all.retain(|m| self.fs.fresh.iter().any(|f| f.0 == m.key)); let n = all.len(); all.drain(..n.saturating_sub(5)); } else { let n = all.len(); all.drain(..n.saturating_sub(14)); }
        let shade = |d: gpui::Div| d; let list: Vec<AnyElement> = all.into_iter().map(|m| { let mine = m.uid == me; let col = if mine { c(0x9cd0f5) } else { chat::hue(&m.uid) }; let name: SharedString = if mine { tt("room.you_2") } else { m.name.clone() }.into();
            // GPUI has no shadow for words: dark copies set just beside them do the same, on any picture.
            let text = format!("{name}  {}", m.body); let shadow: Vec<_> = [(0., 1., 0.8), (1., 1., 0.5), (-1., 1., 0.5), (0., 2., 0.45), (1., 0., 0.35), (-1., 0., 0.35), (0., -1., 0.25), (0., 3., 0.2)].into_iter().map(|(x, y, a)| div().absolute().left(px(x)).top(px(y)).w_full().text_color(dark(a)).child(gpui::StyledText::new(text.clone()).with_highlights([(0..name.len(), gpui::HighlightStyle { font_weight: Some(FontWeight::BOLD), ..Default::default() })]))).collect(); let styled = gpui::StyledText::new(text).with_highlights([(0..name.len(), gpui::HighlightStyle { color: Some(col), font_weight: Some(FontWeight::BOLD), ..Default::default() })]);
            let chat = self.chat.clone(); let key = m.key.clone(); shade(div().flex().items_start().gap(px(10.)).when(m.failed.is_some(), |d| d.opacity(0.7))).child(avatar(m.image.as_deref(), &m.name, 26., None, cx)).child(div().min_w_0().pt(px(3.)).text_size(px(15.)).line_height(px(20.)).font_weight(FontWeight::MEDIUM).child(div().relative().children(shadow).child(styled))
                .children(m.failed.map(|why| div().id("again").text_size(px(13.)).text_color(c(0xffa2a2)).underline().cursor_pointer().child(tf("room.try_again", &[&why])).on_click(move |_, _, cx| chat.update(cx, |c, cx| c.again(&key, cx))))))
                .with_animation(SharedString::from(format!("fl {}", m.key)), Animation::new(Duration::from_millis(350)).with_easing(ease_out_quint()), |d, v| d.opacity(v).left(px(-18. * (1. - v)))).into_any_element() }).collect();
        let body = div().absolute().left(px(24.)).w(px(400.)).flex().flex_col().gap(px(12.)).text_color(wh(1.)).child(div().max_h(window.viewport_size().height * 0.38).overflow_hidden().flex().flex_col().justify_end().gap(px(8.)).children(list)).child(mark(&self.spots, "fschat"))
            .child(div().opacity(if up { 1. } else { 0. }).when(up, |d| d.occlude()).relative().h(px(44.)).rounded_full().bg(if on { dark(0.55) } else { wh(0.16) }).pl(px(20.)).pr(px(4.)).flex().items_center().text_size(px(15.)).when(on, |d| d.border_2().border_color(c(BRAND))).child(div().flex_1().min_w_0().child(field.clone())).when(some, |d| d.child(div().id("fs-send").size(px(36.)).rounded_full().bg(c(BRAND)).flex().items_center().justify_center().cursor_pointer().child(ic("arrow-up-01", 18.).text_color(c(DEEP))).on_click(cx.listener(move |s, _, _, cx| s.fs_say(&field.clone(), cx))))));
        let _ = still; Some(body.with_animation(if up { "fsc-up" } else { "fsc-down" }, Animation::new(Duration::from_millis(450)).with_easing(ease_out_quint()), move |d, v| d.bottom(px(76. - 60. * if up { 1. - v } else { v }))).into_any_element())
    }
    fn fs_say(&mut self, i: &Entity<Input>, cx: &mut Context<Self>) { let t = i.read(cx).text().trim().to_string(); if t.is_empty() { return } i.update(cx, |i, cx| i.set("", cx)); let key = self.chat.update(cx, |c, cx| c.post(t.clone(), None, None, cx)); self.fs.heard(&json!({ "cid": key, "body": t })); self.fs.stay(2400); cx.notify() }
    fn lock_note(&self) -> Option<AnyElement> { let t = self.hands.note?; let on = t.elapsed().as_millis() < 3500; Some(div().absolute().left_0().right_0().flex().justify_center().child(line(10.).rounded_full().bg(ca(0x14171a, 0.9)).px(px(20.)).py(px(10.)).text_size(px(15.)).font_weight(FontWeight::SEMIBOLD).text_color(wh(1.)).child(ic("cursor-in-window", 18.).text_color(wh(1.))).child(tt("room.mouse_locked_press_esc"))).with_animation(if on { "note-in" } else { "note-out" }, Animation::new(Duration::from_millis(400)).with_easing(ease_out_quint()), move |d, v| { let v = if on { v } else { 1. - v }; d.opacity(v).top(px(24. - 16. * (1. - v))) }).into_any_element()) }

    // ---- outside the room's own page ----
    /// The room's three buttons at the foot of the dock.
    pub fn dock(&mut self, cx: &mut Context<Self>) -> AnyElement {
        let b = |id: &'static str, icon: &'static str, tip: String| round(id, icon, false, false, tip);
        let me = cx.entity(); col(4.).items_center().child(b2(b("help", "g-help", tt("room.quick_tour")), &me, |s, cx| { s.tour = Some(0); cx.notify() })).child(b2(b("sett", "g-settings", tt("common.room_settings")), &me, |s, cx| s.settings("general", cx))).child(b2(b("leave", "g-leave", tt("common.leave_room")), &me, |s, cx| s.exit(cx))).into_any_element()
    }
    pub fn mini(&mut self, cx: &mut Context<Self>) -> AnyElement {
        let st = self.status(); let h = 340. / self.ratio(); let id = self.id.clone(); let back = move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut App| shell::go(Route::Room(id.clone()), cx); let muted = self.muted || self.vol == 0.;
        struct Move; impl Render for Move { fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement { div() } } let (x, y) = self.mini_at.unwrap_or((20., 20.)); let sp = self.spots.clone();
        let card = div().id("mini").absolute().right(px(x)).bottom(px(y)).w(px(340.)).rounded(px(16.)).border_1().border_color(ca(FG, 0.08)).bg(c(PANEL)).shadow_lg().occlude().overflow_hidden().child(mark(&sp, "mini"))
            .child(div().id("mini-pic").relative().w_full().h(px(h)).bg(dark(1.)).cursor_pointer().child(picture(self.screen.clone(), 0.)).when_some(st, |d, s| d.child(div().absolute().inset_0().bg(dark(0.75)).p(px(12.)).flex().items_center().justify_center().text_size(px(14.)).font_weight(FontWeight::MEDIUM).text_color(wh(1.)).child(s.title)))
                .child(div().absolute().left(px(8.)).top(px(8.)).flex().children(self.members.iter().take(4).enumerate().map(|(i, m)| div().when(i > 0, |d| d.ml(px(-8.))).rounded_full().border_2().border_color(dark(0.4)).child(avatar(m.opt("image"), m.s("name"), 26., m.opt("color"), cx))))).on_click(back.clone())
                .on_drag(Move, |_, _, _, cx| cx.new(|_| Move)))
            .child(div().p(px(8.)).flex().items_center().gap(px(2.)).child(div().id("mini-name").flex_1().min_w_0().pl(px(8.)).cursor_pointer().child(div().truncate().text_size(px(15.)).line_height(px(19.)).font_weight(FontWeight::MEDIUM).child(self.name())).child(div().truncate().text_size(px(13.)).text_color(c(MUTED)).child(if self.unread > 0 { tf("room.new_messages", &[&self.unread]) } else { tf("room.people_inside", &[&self.members.len()]) })).on_click(back.clone()))
                .child(round("m-back", "arrow-expand-01", false, false, tt("common.back_to_the_room")).on_click(back)).child(round("m-mute", if muted { "volume-mute-02" } else { "volume-high" }, false, false, tt(if muted { "common.unmute" } else { "common.mute" })).on_click(cx.listener(|s, _, _, cx| s.mute(cx)))).child(round("m-x", "cancel-01", false, false, tt("common.leave_room")).on_click(cx.listener(|s, _, _, cx| s.exit(cx)))));
        let me = cx.entity(); let me2 = me.clone(); let area = div().absolute().inset_0().on_drag_move::<Move>(move |e: &DragMoveEvent<Move>, _, cx| me.update(cx, |s, cx| {
            let p = (f32::from(e.event.position.x), f32::from(e.event.position.y)); let was = s.mini_drag.replace(p); let Some(w) = was else { return }; let (x, y) = s.mini_at.unwrap_or((20., 20.)); let b = spot(&s.spots, "mini").size;
            s.mini_at = Some(((x - (p.0 - w.0)).clamp(20., (f32::from(e.bounds.size.width - b.width) - 20.).max(20.)), (y - (p.1 - w.1)).clamp(20., (f32::from(e.bounds.size.height - b.height) - 20.).max(20.)))); cx.notify() }))
            .on_mouse_down(MouseButton::Left, move |_, _, cx| me2.update(cx, |s, _| s.mini_drag = None)).child(card);
        deferred(div().absolute().inset_0().child(area).children(self.expiry_view(cx))).with_priority(5).into_any_element()
    }
}
fn b2(d: gpui::Stateful<gpui::Div>, me: &Entity<Room>, f: fn(&mut Room, &mut Context<Room>)) -> gpui::Stateful<gpui::Div> { let me = me.clone(); d.on_click(move |_, _, cx| me.update(cx, f)) }

type Pick = Rc<dyn Fn(&mut Room, &mut Window, &mut Context<Room>)>;
fn go(f: impl Fn(&mut Room, &mut Context<Room>) + 'static) -> Pick { Rc::new(move |s, _, cx| f(s, cx)) }
type Mins = Rc<dyn Fn(&mut Room, i64, &mut Context<Room>)>;
struct Line { label: String, icon: &'static str, sw: Option<bool>, val: Option<String>, on: Pick, off: bool, sep: bool, danger: bool, sub: Vec<(String, bool, Pick)>, custom: Option<(i64, Mins)> }
impl Line {
    fn new(k: &str, icon: &'static str, f: impl Fn(&mut Room, &mut Window, &mut Context<Room>) + 'static) -> Self { Self::says(tt(k), icon, f) }
    fn says(label: impl Into<String>, icon: &'static str, f: impl Fn(&mut Room, &mut Window, &mut Context<Room>) + 'static) -> Self { Self { label: label.into(), icon, sw: None, val: None, on: Rc::new(f), off: false, sep: false, danger: false, sub: vec![], custom: None } }
    fn sw(mut self, on: bool) -> Self { self.sw = Some(on); self } fn val(mut self, s: String) -> Self { self.val = Some(s); self } fn off(mut self, off: bool) -> Self { self.off = off; self } fn sep(mut self) -> Self { self.sep = true; self }
    fn sub(mut self, l: Vec<(String, bool, Pick)>) -> Self { self.sub = l; self } fn custom(mut self, most: i64, f: impl Fn(&mut Room, i64, &mut Context<Room>) + 'static) -> Self { self.custom = Some((most, Rc::new(f))); self }
}
struct More { room: Entity<Room>, page: Option<String>, custom: Entity<Input>, back: bool }
impl More { fn start(&mut self, cx: &mut Context<Self>) { let n: i64 = self.custom.read(cx).text().parse().unwrap_or(0); let compact = false; let Some(p) = &self.page else { return }; let Some((most, f)) = self.room.read(cx).more_items(compact, cx).into_iter().find(|l| l.label == *p).and_then(|l| l.custom) else { return }; if n < 1 || n > most { return } shell::unpop(cx); self.room.update(cx, |r, cx| f(r, n, cx)) } }
impl Render for More {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let items = self.room.read(cx).more_items(window.viewport_size().width < px(1024.), cx); let sep = || div().mx(px(12.)).my(px(6.)).h(px(1.)).bg(wh(0.1)); let high = (window.viewport_size().height * 0.7).min(px(560.));
        let row = |id: gpui::ElementId| div().id(id).h(px(40.)).w_full().px(px(8.)).flex().items_center().gap(px(12.)).rounded(px(12.)).text_size(px(14.)).cursor_pointer().hover(|d| d.bg(wh(0.08)));
        let page = self.page.as_ref().and_then(|p| items.iter().find(|l| l.label == *p)); let dir = if page.is_some() { 16. } else { -16. };
        let body = if let Some(p) = page {
            col(0.).p(px(6.)).child(div().id("back").h(px(44.)).px(px(8.)).flex().items_center().gap(px(4.)).rounded(px(14.)).text_size(px(14.)).text_color(c(BRAND)).cursor_pointer().hover(|d| d.bg(wh(0.08))).child(ic("arrow-left-01", 18.).text_color(c(BRAND))).child(tt("common.back")).child(div().flex_1()).child(div().mr(px(8.)).font_weight(FontWeight::MEDIUM).text_color(wh(1.)).child(p.label.clone())).on_click(cx.listener(|s, _, _, cx| { s.page = None; s.back = true; cx.notify() }))).child(sep())
                .children(p.sub.iter().enumerate().map(|(i, (l, on, f))| { let f = f.clone(); row(("sub", i).into()).child(div().flex_1().min_w_0().truncate().child(l.clone())).when(*on, |d| d.child(ic("tick-02", 18.).text_color(c(BRAND)))).on_click(cx.listener(move |s, _, w, cx| { shell::unpop(cx); let f = f.clone(); s.room.update(cx, |r, cx| f(r, w, cx)) })) }))
                .children(p.custom.as_ref().map(|(most, _)| { let n: i64 = self.custom.read(cx).text().parse().unwrap_or(0); let ok = n >= 1 && n <= *most; line(8.).mt(px(4.)).rounded(px(14.)).bg(wh(0.06)).p(px(6.)).pl(px(12.)).text_size(px(14.)).child(div().text_color(wh(0.6)).child(tt("common.private"))).child(div().w(px(56.)).h(px(32.)).rounded(px(8.)).bg(dark(0.3)).px(px(8.)).flex().items_center().child(self.custom.clone())).child(div().text_size(px(13.)).text_color(wh(0.5)).child(tt("room.min"))).child(div().flex_1())
                    .child(div().id("start").h(px(32.)).px(px(12.)).rounded_full().bg(c(BRAND)).text_size(px(13.)).font_weight(FontWeight::SEMIBOLD).text_color(c(DEEP)).flex().items_center().cursor_pointer().when(!ok, |d| d.opacity(0.3)).child(tt("room.start")).on_click(cx.listener(|s, _, _, cx| s.start(cx)))) }))
        } else {
            col(0.).p(px(6.)).children(items.into_iter().enumerate().map(|(i, l)| { let ink = if l.danger { c(0xff453a) } else { wh(1.) }; let f = l.on.clone(); let (label, sub, sw, off) = (l.label.clone(), !l.sub.is_empty(), l.sw, l.off);
                div().when(l.sep, |d| d.child(sep())).child(row(("more", i).into()).text_color(ink).when(off, |d| d.opacity(0.4).cursor_default()).child(div().flex_none().size(px(28.)).rounded(px(8.)).bg(if l.danger { ca(0xff453a, 0.15) } else { wh(0.08) }).flex().items_center().justify_center().child(ic(l.icon, 16.).text_color(ink))).child(div().flex_1().min_w_0().truncate().child(l.label.clone()))
                    .children(l.val.map(|v| div().text_color(wh(0.5)).child(v))).when(sub, |d| d.child(ic("arrow-right-01", 16.).text_color(wh(0.4)).ml(px(-4.)))).children(sw.map(|on| switch(("sw", i), on, false)))
                    .on_click(cx.listener(move |s, _, w, cx| { if off { return } if sub { s.page = Some(label.clone()); s.custom.update(cx, |c, cx| { c.set("", cx); c.focus(w) }); return cx.notify() } if sw.is_none() { shell::unpop(cx) } let f = f.clone(); s.room.update(cx, |r, cx| f(r, w, cx)); cx.notify() }))) }))
        };
        let slide = self.page.is_some() || self.back; let key = SharedString::from(self.page.clone().unwrap_or("root".into()));
        div().id("more-menu").w_full().max_h(high).overflow_y_scroll().rounded(px(18.)).bg(ca(0x1e1e20, 0.97)).border_1().border_color(wh(0.1)).text_color(wh(1.)).shadow_lg().child(body.relative().with_animation(key, Animation::new(Duration::from_millis(180)).with_easing(ease_out_quint()), move |d, v| if slide { d.opacity(v).left(px(dir * (1. - v))) } else { d }))
    }
}

struct Reactions { send: super::RoomClient, emoji: bool, snd: bool }
impl Render for Reactions {
    fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement {
        let cell = |d: gpui::Div| d.flex_1().flex().items_center().justify_center(); let send = self.send.clone();
        col(0.).w_full().rounded(px(16.)).border_1().border_color(ca(FG, 0.08)).bg(c(PANEL)).p(px(6.)).shadow_lg()
            .when(self.emoji, |d| d.child(div().flex().children(["👍", "😂", "❤️", "🔥", "😮", "👏", "🎉", "😢"].map(|e| { let s = send.clone(); cell(div()).id(e).h(px(40.)).rounded(px(12.)).cursor_pointer().hover(|d| d.bg(c(SOFT)).text_size(px(30.))).active(|d| d.opacity(0.8)).text_size(px(24.)).font_family(EMOJI).child(e).on_click(move |_, _, _| s.send(json!({ "t": "react", "e": e }))) }))))
            .when(self.snd, |d| d.child(col(4.).when(self.emoji, |d| d.mt(px(6.)).pt(px(6.)).border_t_1().border_color(ca(FG, 0.08))).children(sounds::SOUNDS.chunks(4).map(|row| div().flex().gap(px(4.)).children(row.iter().map(|(id, face, name)| { let s = send.clone(); let id = *id; div().id(id).flex_1().min_w_0().h(px(56.)).flex().flex_col().justify_center().gap(px(2.)).rounded(px(12.)).px(px(4.)).cursor_pointer().hover(|d| d.bg(c(SOFT))).active(|d| d.opacity(0.8)).child(div().flex().justify_center().child(emoji(*face, 20.))).child(div().flex().justify_center().text_size(px(11.)).text_color(c(MUTED)).child(cut(tt(name)))).on_click(move |_, _, _| s.send(json!({ "t": "sound", "s": id }))) }))))
                .child(div().h(px(40.)).px(px(8.)).flex().items_center().justify_between().text_size(px(13.)).child(tt("sound.hear_sound_effects")).child(switch("hear", sounds::on(), false).on_click(|_, w, _| { sounds::set_on(!sounds::on()); w.refresh() })))))
    }
}
