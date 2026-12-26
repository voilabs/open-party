//! What the settings pages are built from, the room's and the account's: a heading, groups of rows, and small marks.
use std::time::Duration;
use gpui::{Animation, AnimationExt as _, AnyElement, ClickEvent, Div, FontWeight, SharedString, Window, App, div, ease_out_quint, prelude::*, px, relative};
use crate::{i18n::tt, kit::*};

pub fn head(title: impl Into<SharedString>, desc: impl Into<SharedString>) -> Div {
    let desc = desc.into(); div().mb(px(24.)).child(div().text_size(px(26.)).line_height(px(39.)).font_weight(FontWeight::SEMIBOLD).child(title.into())).when(!desc.is_empty(), |d| d.child(div().mt(px(4.)).max_w(px(576.)).text_size(px(14.)).line_height(px(20.)).text_color(c(MUTED)).child(desc)))
}
/// A card with a heading. `bare` leaves the room inside to what it holds.
pub fn group(title: impl Into<SharedString>, desc: Option<String>, danger: bool, action: Option<AnyElement>, bare: bool, body: impl IntoElement) -> Div {
    let title = title.into(); let has = !title.is_empty() || action.is_some();
    div().mb(px(20.)).w_full().rounded(px(22.)).overflow_hidden().border_1().border_color(if danger { ca(RED, 0.25) } else { ca(FG, 0.08) }).bg(c(PANEL))
        .when(has, |d| d.child(div().flex().items_start().justify_between().gap(px(16.)).px(px(24.)).pt(px(20.)).child(div().flex_1().min_w_0().when(!title.is_empty(), |d| d.child(div().text_size(px(15.)).line_height(px(22.)).font_weight(FontWeight::SEMIBOLD).when(danger, |d| d.text_color(c(RED))).child(title))).children(desc.map(|t| div().mt(px(2.)).text_size(px(13.)).line_height(px(18.)).text_color(c(MUTED)).child(t)))).children(action)))
        .child(div().when(!bare, |d| d.px(px(24.)).pb(px(20.)).pt(px(if has { 16. } else { 20. }))).child(body))
}
/// A group of rows with a line between them.
pub fn rows(title: impl Into<SharedString>, danger: bool, list: Vec<AnyElement>) -> Div {
    rows_as(title, None, danger, None, list)
}
/// The same with a sentence under its heading and a button beside it.
pub fn rows_as(title: impl Into<SharedString>, desc: Option<String>, danger: bool, action: Option<AnyElement>, list: Vec<AnyElement>) -> Div {
    group(title, desc, danger, action, true, div().px(px(24.)).pb(px(4.)).children(list.into_iter().enumerate().map(|(i, r)| div().when(i > 0, |d| d.border_t_1().border_color(ca(FG, 0.08))).child(r))))
}
/// What it is on the left, its control on the right.
pub fn setting(label: impl Into<SharedString>, under: Option<String>, control: impl IntoElement) -> AnyElement { let l: SharedString = label.into(); setting_as(l, under, control) }
/// The same with more than words for its name.
pub fn setting_as(label: impl IntoElement, under: Option<String>, control: impl IntoElement) -> AnyElement {
    div().py(px(16.)).flex().items_center().justify_between().gap(px(24.)).child(div().min_w_0().max_w(relative(0.55)).child(div().text_size(px(14.)).line_height(px(20.)).font_weight(FontWeight::MEDIUM).child(label)).children(under.map(|t| div().mt(px(2.)).text_size(px(13.)).line_height(px(18.)).text_color(c(MUTED)).child(t))))
        .child(div().flex_none().flex().items_center().gap(px(8.)).child(control)).into_any_element()
}
pub fn said(s: impl Into<SharedString>) -> Div { div().text_size(px(14.)).text_color(c(MUTED)).child(s.into()) }
pub fn skel(id: &'static str, n: usize, h: f32) -> Div { col(12.).children((0..n).map(|i| waiting((id, i), div().h(px(h)).rounded(px(16.))))) }
#[derive(Clone, Copy, PartialEq)] pub enum Tone { Plain, Brand, Good, Warn, Bad }
pub fn mark(tone: Tone, s: impl Into<SharedString>) -> Div {
    let (bg, ink) = match tone { Tone::Plain => (ca(FG, 0.07), c(MUTED)), Tone::Brand => (ca(BRAND, 0.15), c(BRAND)), Tone::Good => (ca(GREEN, 0.15), c(0x00d492)), Tone::Warn => (ca(AMBER, 0.15), c(0xffd230)), Tone::Bad => (ca(RED, 0.15), c(0xff6467)) };
    div().flex_none().flex().items_center().h(px(24.)).px(px(10.)).rounded_full().bg(bg).text_color(ink).text_size(px(12.)).font_weight(FontWeight::MEDIUM).child(s.into())
}
/// A bar that fills to `part` (0 to 1), coloured as it nears the end.
pub fn meter(id: &'static str, part: f32) -> Div {
    let part = part.clamp(0., 1.); div().h(px(8.)).w_full().rounded_full().overflow_hidden().bg(ca(FG, 0.08)).child(div().h_full().rounded_full().bg(c(if part >= 0.95 { RED } else if part >= 0.8 { AMBER } else { BRAND })).with_animation(id, Animation::new(Duration::from_millis(700)).with_easing(ease_out_quint()), move |d, v| d.w(relative(part * v))))
}
/// The list of pages on the left.
pub fn nav<T: Copy + PartialEq + 'static>(now: T, list: Vec<(T, String, &'static str)>, pick: impl Fn(T, &mut Window, &mut App) + 'static) -> Div {
    let pick = std::rc::Rc::new(pick); col(4.).flex_none().w(px(232.)).children(list.into_iter().map(|(k, l, icon)| { let on = k == now; let pick = pick.clone();
        div().id(SharedString::from(l.clone())).relative().h(px(40.)).px(px(12.)).rounded(px(12.)).flex().items_center().gap(px(10.)).cursor_pointer().text_size(px(14.)).text_color(c(if on { FG } else { MUTED })).when(!on, |d| d.hover(|d| d.bg(ca(FG, 0.04)).text_color(c(FG))))
            .when(on, |d| d.child(div().absolute().inset_0().rounded(px(12.)).bg(ca(FG, 0.08)).with_animation(SharedString::from(format!("on {l}")), Animation::new(Duration::from_millis(260)).with_easing(ease_out_quint()), |d, v| d.opacity(v))))
            .child(ic(icon, 18.).text_color(c(if on { FG } else { MUTED }))).child(div().relative().child(l)).on_click(move |_: &ClickEvent, w, cx| pick(k, w, cx)) }))
}
/// "‹ Back to the room" and the like, above a page of settings.
pub fn back(label: &str, on: impl Fn(&ClickEvent, &mut Window, &mut App) + 'static) -> impl IntoElement {
    div().flex().child(div().id("back").ml(px(-8.)).mb(px(12.)).h(px(36.)).px(px(8.)).rounded_full().flex().items_center().gap(px(4.)).text_size(px(14.)).text_color(c(MUTED)).cursor_pointer().hover(|d| d.bg(ca(FG, 0.05)).text_color(c(FG))).child(ic("arrow-left-01", 18.).text_color(c(MUTED))).child(tt(label)).on_click(on))
}
