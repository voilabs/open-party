//! The app's own building blocks: colours, buttons, fields, switches, lists of choices, pictures of people.
use std::{borrow::Cow, cell::Cell, rc::Rc, time::Duration};

use gpui::{
    Animation, AnimationExt as _, AnyElement, App, AssetSource, Bounds, ClickEvent, Context, Div, ElementId, Entity, FontWeight, Hsla, Pixels, Rgba, SharedString, Stateful, Svg,
    Transformation, Window, canvas, div, ease_out_quint, img, percentage, prelude::*, px, relative, rgb, rgba, svg,
};

use crate::{input::Input, pics, shell};

pub const BG: u32 = 0x0f1113; pub const PANEL: u32 = 0x171a1d; pub const SOFT: u32 = 0x22262a; pub const POP: u32 = 0x1c1c1f; pub const FG: u32 = 0xf1f4f6; pub const MUTED: u32 = 0x9aa3ab;
pub const BRAND: u32 = 0x4f97c8; pub const GREEN: u32 = 0x00bc7d; pub const AMBER: u32 = 0xfe9a00; pub const RED: u32 = 0xfb2c36; pub const INK: u32 = 0x0f1113;
pub const BRIGHT: u32 = 0xf1f4f6ff;
/// The text's colour, as thin as wanted: how surfaces are lifted from each other.
pub fn wh(a: f32) -> Hsla { Hsla::from(rgb(0xffffff)).opacity(a) }
pub fn c(hex: u32) -> Hsla { rgb(hex).into() }
pub fn ca(hex: u32, a: f32) -> Hsla { Hsla::from(rgb(hex)).opacity(a) }
/// "#aabbcc" from the server, or the brand's blue.
pub fn css(s: &str) -> Hsla { s.strip_prefix('#').filter(|h| h.len() == 6).and_then(|h| u32::from_str_radix(h, 16).ok()).map_or(c(BRAND), c) }

include!(concat!(env!("OUT_DIR"), "/icons.rs"));
pub struct Assets;
impl AssetSource for Assets {
    fn load(&self, p: &str) -> gpui::Result<Option<Cow<'static, [u8]>>> { Ok(icon(p).map(Cow::Borrowed)) }
    fn list(&self, _: &str) -> gpui::Result<Vec<SharedString>> { Ok(vec![]) }
}
pub const FILES: [&[u8]; 7] = [include_bytes!("../assets/fonts/DMSans-Regular.ttf").as_slice(), include_bytes!("../assets/fonts/DMSans-Medium.ttf"), include_bytes!("../assets/fonts/DMSans-SemiBold.ttf"), include_bytes!("../assets/fonts/DMSans-Bold.ttf"), include_bytes!("../assets/fonts/DMSnug-SemiBold.ttf"), include_bytes!("../assets/fonts/DMSnug-Bold.ttf"), include_bytes!("../assets/fonts/Twemoji.ttf")];
pub fn fonts(cx: &App) {
    let _ = cx.text_system().add_fonts(FILES.into_iter().map(Cow::Borrowed).collect());
}
/// An icon in the colour of the text around it, or its own with `.text_color`.
pub fn ic(name: &'static str, at: f32) -> Svg { svg().path(name).size(px(at)).flex_none().text_color(c(FG)) }
pub fn spinner(at: f32) -> AnyElement { spinner_of("loader-pinwheel", at) }
pub fn spinner_of(icon: &'static str, at: f32) -> AnyElement { ic(icon, at).with_animation("spin", Animation::new(Duration::from_millis(1100)).repeat(), |s, v| s.with_transformation(Transformation::rotate(percentage(v)))).into_any_element() }
/// The two birds; the left one takes the text's colour.
pub fn birds(w: f32) -> Div {
    let h = w * 356. / 575.; let part = move |n: &'static str, col: u32| svg().absolute().top_0().left_0().w(px(w)).h(px(h)).path(n).text_color(c(col));
    div().relative().flex_none().w(px(w)).h(px(h)).child(part("bird-left", FG)).child(part("bird-right", BRAND)).child(part("bird-eye", 0xffffff))
}
pub fn logo(h: f32) -> Div {
    // The proportions of the original file: 1810 × 333, the birds at 67.8+46×.9227.
    let k = h / 333.; let bw = 575. * 0.9227 * k;
    div().relative().flex_none().h(px(h)).w(px(1810. * k)).child(svg().absolute().top_0().left_0().w(px(1810. * k)).h(px(h)).path("wordmark").text_color(c(FG)))
        .child(birds(bw).absolute().left(px((67.8 + 46. * 0.9227 - 108.) * k)).top(px((137. + 22. * 0.9227 - 156.) * k)))
}

#[derive(Clone, Copy, PartialEq)]
pub enum V { Primary, Brand, Ghost, Soft, Outline, Danger }
/// Enter and space press the button that has the focus; Tab moves between them.
pub fn btn(id: impl Into<ElementId>, label: impl Into<SharedString>, v: V) -> Stateful<Div> { base(id, v).h(px(40.)).px(px(16.)).rounded(px(14.)).children(some(label)) }
pub fn btn_sm(id: impl Into<ElementId>, label: impl Into<SharedString>, v: V) -> Stateful<Div> { base(id, v).h(px(32.)).px(px(12.)).gap(px(6.)).rounded(px(12.)).children(some(label)) }
/// No words: the caller adds its own icon and words.
fn some(s: impl Into<SharedString>) -> Option<SharedString> { Some(s.into()).filter(|s| !s.is_empty()) }
pub fn btn_ic(id: impl Into<ElementId>, icon: &'static str, label: impl Into<SharedString>, v: V) -> Stateful<Div> { base(id, v).h(px(40.)).px(px(16.)).rounded(px(14.)).child(ic(icon, 18.).text_color(ink(v))).child(label.into()) }
pub fn ink(v: V) -> Hsla { match v { V::Primary => c(0x09090b), V::Brand | V::Danger => c(0xffffff), V::Ghost => c(MUTED), V::Soft | V::Outline => c(FG) } }
fn base(id: impl Into<ElementId>, v: V) -> Stateful<Div> {
    let (bg, over) = match v { V::Primary => (c(0xfafafa), c(0xffffff)), V::Brand => (c(BRAND), c(0x3a7fb0)), V::Ghost => (wh(0.), ca(FG, 0.08)), V::Soft => (c(SOFT), ca(FG, 0.08)), V::Outline => (c(PANEL), ca(FG, 0.08)), V::Danger => (c(0xdc2626), ca(0xdc2626, 0.9)) };
    div().id(id).flex_none().relative().flex().items_center().justify_center().gap(px(8.)).bg(bg).hover(move |d| { let d = d.bg(over); if v == V::Ghost { d.text_color(c(FG)) } else { d } }).active(|d| d.opacity(0.85)).cursor_pointer().text_color(ink(v)).text_size(px(14.)).line_height(px(20.)).font_weight(FontWeight::MEDIUM).whitespace_nowrap()
        .when(v == V::Outline, |d| d.border_1().border_color(ca(FG, 0.08)))
        .tab_index(0).focus(|d| if by_keys() { d.border_2().border_color(c(BRAND)) } else { d })
}
thread_local! { static KEYS: std::cell::Cell<bool> = const { std::cell::Cell::new(false) }; }
/// Whether the person is moving about with the keyboard: only then is it shown where they are.
pub fn by_keys() -> bool { KEYS.get() }
pub fn set_by_keys(on: bool) { KEYS.set(on) }
/// A square button with only an icon; its words show when the mouse rests on it.
pub fn icon_btn(id: impl Into<ElementId>, icon: &'static str, at: f32, tip: impl Into<SharedString>) -> Stateful<Div> { icon_btn_as(id, icon, at, (at * 0.5).round().max(15.), c(MUTED), tip) }
pub fn icon_btn_as(id: impl Into<ElementId>, icon: &'static str, at: f32, size: f32, col: Hsla, tip: impl Into<SharedString>) -> Stateful<Div> {
    let id = id.into(); let tip = tip.into(); let g = SharedString::from(format!("ib {id:?}"));
    div().id(id).group(g.clone()).flex_none().relative().size(px(at)).flex().items_center().justify_center().rounded(px(10.)).cursor_pointer().hover(|d| d.bg(ca(FG, 0.08))).active(|d| d.opacity(0.8))
        .tab_index(0).focus(|d| if by_keys() { d.bg(wh(0.14)) } else { d }).when(!tip.is_empty(), |d| d.tip(tip)).child(ic(icon, size).text_color(col).when(col == c(MUTED), |s| s.group_hover(g, |s| s.text_color(c(FG)))))
}
pub trait Dis { fn dis(self, off: bool) -> Self; }
impl Dis for Stateful<Div> { /// Shown but not to be pressed. Give the click handler after asking the same question.
    fn dis(self, off: bool) -> Self { if off { self.opacity(0.5).cursor_default() } else { self } } }

/// The words that show beside an element while the mouse rests on it: above it, or to the side of a dock.
pub trait Tips { fn tip(self, s: impl Into<SharedString>) -> Self; fn tip_at(self, side: shell::Side, s: impl Into<SharedString>) -> Self; }
impl Tips for Stateful<Div> {
    fn tip(self, s: impl Into<SharedString>) -> Self { self.tip_at(shell::Side::Above, s) }
    fn tip_at(self, side: shell::Side, s: impl Into<SharedString>) -> Self {
        let s = s.into(); let at = Rc::new(Cell::new(Bounds::default())); let a = at.clone();
        self.child(canvas(move |b, _, _| a.set(b), |_, _, _, _| {}).absolute().top_0().left_0().size_full()).on_hover(move |on, _, cx| shell::tip(on.then(|| (at.get(), side, s.clone())), cx))
    }
}
pub fn font() -> SharedString { "DM Sans".into() }
/// The same emoji as on the site, whatever the computer's own look like.
pub const EMOJI: &str = "Open Party Emoji";
pub fn emoji(e: impl Into<SharedString>, at: f32) -> Div { div().flex_none().font_family(EMOJI).text_size(px(at)).line_height(px(at * 1.2)).child(e.into()) }

/// The grey every field is made of.
pub fn fld(a: f32) -> Hsla { ca(0x767680, a) }
pub fn field(input: &Entity<Input>) -> Div { box_of(input).h(px(40.)).items_center() }
pub fn area(input: &Entity<Input>) -> Div { box_of(input).py(px(8.)) }
fn box_of(input: &Entity<Input>) -> Div { div().relative().w_full().flex().rounded(px(12.)).bg(fld(0.16)).hover(|d| d.bg(fld(0.22))).px(px(12.)).text_size(px(14.)).line_height(px(20.)).child(input.clone()) }
/// Marks a field as lit while it is written in (a parent has to say it: only it knows the field).
pub fn lit(d: Div, input: &Entity<Input>, window: &Window, cx: &App) -> Div { lit_r(d, 12., input, window, cx) }
pub fn lit_r(d: Div, r: f32, input: &Entity<Input>, window: &Window, cx: &App) -> Div { if input.read(cx).focused(window) { d.child(ring(r)) } else { d } }
/// The light around what is being used.
pub fn ring(r: f32) -> Div { div().absolute().top(px(-3.)).left(px(-3.)).right(px(-3.)).bottom(px(-3.)).rounded(px(r + 3.)).border_3().border_color(ca(BRAND, 0.4)) }
pub fn row(label: impl Into<SharedString>, body: impl IntoElement) -> Div { div().w_full().min_w_0().flex().flex_col().gap(px(6.)).child(div().text_size(px(14.)).line_height(px(20.)).font_weight(FontWeight::MEDIUM).child(label.into())).child(body) }
pub fn hint(s: impl Into<SharedString>) -> Div { div().w_full().text_size(px(12.)).line_height(px(16.)).text_color(c(MUTED)).child(s.into()) }
/// Muted words of any size.
pub fn dim(s: impl Into<SharedString>, at: f32) -> Div { div().text_size(px(at)).line_height(relative(1.43)).text_color(c(MUTED)).child(s.into()) }
pub trait Snug { fn snug(self) -> Self; }
/// Headings are semibold and set a little tighter.
impl Snug for Div { fn snug(self) -> Self { self.font_family("DM Snug").font_weight(FontWeight::SEMIBOLD) } }
pub fn h1(s: impl Into<SharedString>) -> Div { div().text_size(px(32.)).line_height(relative(1.45)).snug().child(s.into()) }
pub fn h2(s: impl Into<SharedString>) -> Div { div().text_size(px(18.)).line_height(relative(1.25)).snug().child(s.into()) }
pub fn col(gap: f32) -> Div { div().flex().flex_col().gap(px(gap)) }
pub fn line(gap: f32) -> Div { div().flex().items_center().gap(px(gap)) }
pub fn premium() -> Div { div().flex_none().flex().items_center().gap(px(4.)).h(px(20.)).px(px(8.)).rounded_full().bg(ca(AMBER, 0.15)).text_color(c(0xffd230)).text_size(px(11.)).line_height(px(14.)).font_weight(FontWeight::MEDIUM).child(ic("square-lock-02", 11.).text_color(c(0xffd230))).child("Premium") }
/// A sentence on a tinted plate; the words take the lighter shade of the tint.
pub fn alarm(s: impl Into<SharedString>, col: u32) -> Div { let ink = match col { RED => 0xffa2a2, GREEN => 0x5ee9b5, AMBER => 0xfee685, x => x }; div().w_full().rounded(px(14.)).bg(ca(col, 0.12)).px(px(20.)).py(px(12.)).text_size(px(15.)).line_height(relative(1.375)).font_weight(FontWeight::MEDIUM).text_color(c(ink)).child(s.into()) }
/// The same alarm, shaking its head when it is new.
pub fn oops(s: &str) -> Option<AnyElement> {
    (!s.is_empty()).then(|| alarm(s.to_string(), RED).relative().with_animation(SharedString::from(format!("oops {s}")), Animation::new(Duration::from_millis(400)), |d, v| d.left(px((1. - v) * 9. * (v * 5. * std::f32::consts::TAU / 2.).sin()))).into_any_element())
}
/// Comes up from a little below while it fades in.
pub fn rise(id: impl Into<ElementId>, d: Div) -> AnyElement { d.relative().with_animation(id, Animation::new(Duration::from_millis(300)).with_easing(ease_out_quint()), |d, v| d.opacity(v).top(px(14. * (1. - v)))).into_any_element() }

pub fn switch(id: impl Into<ElementId>, on: bool, off: bool) -> Stateful<Div> {
    let id = id.into(); let knob = div().absolute().top(px(2.)).size(px(22.)).rounded_full().bg(c(0xffffff)).shadow_sm();
    div().id(id.clone()).relative().flex_none().w(px(44.)).h(px(26.)).rounded_full().bg(if on { c(BRAND) } else { ca(0x787880, 0.32) }).cursor_pointer().when(off, |d| d.opacity(0.5).cursor_default()).tab_index(0).focus(|d| if by_keys() { d.border_2().border_color(c(FG)) } else { d })
        // Named after its state, so turning it starts the slide anew.
        .child(knob.with_animation(if on { "on" } else { "off" }, Animation::new(Duration::from_millis(240)).with_easing(ease_out_quint()), move |d, v| d.left(px(2. + 17. * if on { v } else { 1. - v }))))
}
pub fn check(id: impl Into<ElementId>, on: bool) -> Stateful<Div> {
    div().id(id).flex_none().size(px(20.)).rounded(px(6.)).border_2().border_color(if on { c(BRAND) } else { ca(FG, 0.5) }).bg(if on { c(BRAND) } else { ca(FG, 0.04) }).flex().items_center().justify_center().cursor_pointer().tab_index(0).focus(|d| if by_keys() { d.border_color(c(FG)) } else { d })
        .when(on, |d| d.child(ic("tick-02", 14.).text_color(c(0xffffff))))
}
/// A line of words with its switch at the end, pressed anywhere.
pub fn toggle(id: impl Into<ElementId>, title: impl Into<SharedString>, under: Option<SharedString>, on: bool, off: bool) -> Stateful<Div> {
    div().id(id).w_full().flex().items_center().gap(px(16.)).py(px(8.)).cursor_pointer().when(off, |d| d.cursor_default())
        .child(div().flex_1().min_w_0().child(div().text_size(px(15.)).child(title.into())).children(under.map(|u| hint(u).mt(px(1.))))).child(switch("sw", on, off))
}
/// Two or more choices side by side; the light plate slides under the chosen one.
pub fn tabs<T: Clone + PartialEq + 'static>(id: &'static str, now: &T, list: Vec<(T, String)>, pick: impl Fn(T, &mut Window, &mut App) + 'static) -> Div {
    let pick = Rc::new(pick); let at = list.iter().position(|x| x.0 == *now).unwrap_or(0); let n = list.len() as f32;
    div().relative().w_full().h(px(42.)).p(px(4.)).rounded(px(14.)).bg(wh(0.06)).flex()
        .child(div().absolute().top(px(4.)).bottom(px(4.)).left(relative(at as f32 / n)).w(relative(1. / n)).px(px(4.)).child(div().size_full().rounded(px(11.)).bg(wh(0.12))))
        .children(list.into_iter().enumerate().map(|(i, (v, l))| { let on = v == *now; let pick = pick.clone();
            div().id((id, i)).relative().flex_1().min_w_0().flex().items_center().justify_center().rounded(px(11.)).cursor_pointer().text_size(px(14.)).font_weight(FontWeight::SEMIBOLD).text_color(if on { c(FG) } else { c(MUTED) }).hover(|d| d.text_color(c(FG))).child(div().truncate().child(l)).on_click(move |_, w, cx| pick(v.clone(), w, cx)) }))
}

/// Remembers where an element is drawn, so a menu can open beside it.
pub fn placed(id: impl Into<ElementId>, window: &mut Window, cx: &mut App) -> (Entity<Bounds<Pixels>>, AnyElement) {
    let at = window.use_keyed_state(id, cx, |_, _| Bounds::default()); let a = at.clone();
    (at, canvas(move |b, _, cx| a.update(cx, |x, _| *x = b), |_, _, _, _| {}).absolute().inset_0().size_full().into_any_element())
}
#[derive(Clone)]
pub struct Choice { pub v: String, pub l: String, pub locked: bool }
pub fn choices<V: ToString, L: ToString>(l: impl IntoIterator<Item = (V, L)>) -> Vec<Choice> { l.into_iter().map(|(v, l)| Choice { v: v.to_string(), l: l.to_string(), locked: false }).collect() }
/// A list of choices behind one field.
pub fn select(id: &'static str, now: impl ToString, list: Vec<Choice>, off: bool, window: &mut Window, cx: &mut App, pick: impl Fn(String, &mut Window, &mut App) + 'static) -> Stateful<Div> {
    let now = now.to_string(); let (at, mark) = placed(SharedString::from(format!("at {id}")), window, cx); let pick = Rc::new(pick);
    let shown = list.iter().find(|x| x.v == now).map(|x| x.l.clone()).unwrap_or_else(|| now.clone());
    div().id(id).relative().h(px(40.)).min_w(px(192.)).px(px(12.)).flex().items_center().gap(px(8.)).rounded(px(14.)).bg(fld(0.16)).cursor_pointer().hover(|d| d.bg(fld(0.26))).when(off, |d| d.opacity(0.5).cursor_default()).text_size(px(15.)).tab_index(0).focus(|d| if by_keys() { d.border_2().border_color(c(BRAND)) } else { d })
        .child(mark).child(div().flex_1().min_w_0().truncate().child(shown)).child(ic("chevron-down", 16.).text_color(ca(FG, 0.5)))
        .on_click(move |_: &ClickEvent, _, cx| { if off { return } let b = *at.read(cx);
            let items = list.iter().map(|x| { let (v, pick) = (x.v.clone(), pick.clone()); shell::Item::new(None, x.l.clone(), move |w, cx| pick(v.clone(), w, cx)).tick(x.v == now).lock(x.locked) }).collect();
            shell::menu_as(b, shell::Side::Below, f32::from(b.size.width).max(128.), shell::Look::Select, items, cx) })
}

/// A person: their picture, the character they picked, or the first letter of their name.
pub fn avatar(src: Option<&str>, name: &str, at: f32, color: Option<&str>, cx: &mut App) -> Div {
    let d = div().relative().flex_none().size(px(at)).rounded_full().overflow_hidden();
    if let Some(u) = src.filter(|u| !u.is_empty()) {
        if let Some(i) = pics::own(u) { return d.child(img(i).size_full().rounded_full()) }
        if let Some(i) = pics::face(u, if at > 64. { 512 } else { 128 }, cx) { return d.child(img(i).size_full().rounded_full().object_fit(gpui::ObjectFit::Cover)) }
    }
    d.bg(color.map_or(c(BRAND), css)).flex().items_center().justify_center().text_size(px((at * 0.4).max(10.))).line_height(px(at)).font_weight(FontWeight::SEMIBOLD).text_color(c(0xffffff)).child(first(name))
}
pub fn first(name: &str) -> String { let ch = name.trim().chars().next().unwrap_or('?'); if crate::i18n::turkish() && ch == 'i' { "İ".into() } else { ch.to_uppercase().collect() } }
/// Grey bars where something is still on its way, breathing slowly.
pub fn waiting(id: impl Into<ElementId>, d: Div) -> AnyElement { d.bg(wh(0.06)).with_animation(id, Animation::new(Duration::from_millis(1700)).repeat(), |d, v| d.opacity(0.55 + 0.45 * (v * std::f32::consts::TAU).cos().abs())).into_any_element() }
pub fn bytes(n: u64) -> String { let n = n as f64; if n >= 1e9 { format!("{:.1} GB", n / 1e9) } else if n >= 1e6 { format!("{:.1} MB", n / 1e6) } else { format!("{:.0} KB", n / 1e3) } }
#[allow(unused)] pub fn hex(v: Hsla) -> Rgba { v.into() }
pub fn dark(a: f32) -> Hsla { Hsla::from(rgba(0x000000ff)).opacity(a) }

/// Waiting for the network or anything else, then going on with the view if it is still there.
pub trait Later<T> { fn later<R: 'static>(&mut self, f: impl Future<Output = R> + 'static, then: impl FnOnce(&mut T, R, &mut Context<T>) + 'static); fn every(&mut self, ms: u64, f: impl FnMut(&mut T, &mut Context<T>) -> bool + 'static); }
impl<T: 'static> Later<T> for Context<'_, T> {
    fn later<R: 'static>(&mut self, f: impl Future<Output = R> + 'static, then: impl FnOnce(&mut T, R, &mut Context<T>) + 'static) { self.spawn(async move |this, cx| { let r = f.await; let _ = this.update(cx, |t, cx| { then(t, r, cx); cx.notify() }); }).detach() }
    /// Again and again until it says false or the view is gone.
    fn every(&mut self, ms: u64, mut f: impl FnMut(&mut T, &mut Context<T>) -> bool + 'static) { self.spawn(async move |this, cx| loop { cx.background_executor().timer(Duration::from_millis(ms)).await; if !this.update(cx, |t, cx| f(t, cx)).unwrap_or(false) { break } }).detach() }
}

/// One line that ends in "…" where the room runs out. `truncate` measures a text before its box has a width when boxes share a row,
/// and then only cuts it off; this one waits until the width is known.
pub struct Cut(SharedString);
pub fn cut(s: impl Into<SharedString>) -> Cut { Cut(s.into()) }
impl IntoElement for Cut { type Element = Self; fn into_element(self) -> Self { self } }
impl gpui::Element for Cut {
    type RequestLayoutState = (gpui::TextStyle, gpui::Pixels, gpui::Pixels); type PrepaintState = ();
    fn id(&self) -> Option<gpui::ElementId> { None }
    fn source_location(&self) -> Option<&'static std::panic::Location<'static>> { None }
    fn request_layout(&mut self, _: Option<&gpui::GlobalElementId>, _: Option<&gpui::InspectorElementId>, w: &mut Window, cx: &mut App) -> (gpui::LayoutId, Self::RequestLayoutState) {
        let s = w.text_style(); let (at, high) = (s.font_size.to_pixels(w.rem_size()), w.line_height()); let full = w.text_system().shape_line(self.0.clone(), at, &[s.to_run(self.0.len())], None).width;
        let mut l = gpui::Style { flex_shrink: 1., ..Default::default() }; l.size.width = full.ceil().into(); l.size.height = high.into(); l.min_size.width = px(0.).into(); l.max_size.width = relative(1.).into();
        (w.request_layout(l, [], cx), (s, at, high))
    }
    fn prepaint(&mut self, _: Option<&gpui::GlobalElementId>, _: Option<&gpui::InspectorElementId>, _: gpui::Bounds<gpui::Pixels>, _: &mut Self::RequestLayoutState, _: &mut Window, _: &mut App) {}
    fn paint(&mut self, _: Option<&gpui::GlobalElementId>, _: Option<&gpui::InspectorElementId>, b: gpui::Bounds<gpui::Pixels>, (s, at, high): &mut Self::RequestLayoutState, _: &mut (), w: &mut Window, cx: &mut App) {
        let shape = |t: SharedString, w: &Window| { let n = t.len(); w.text_system().shape_line(t, *at, &[s.to_run(n)], None) };
        let mut l = shape(self.0.clone(), w);
        if l.width > b.size.width + px(0.6) {
            let dots = shape("…".into(), w).width; let mut n = l.closest_index_for_x((b.size.width - dots).max(px(0.))); while n > 0 && (!self.0.is_char_boundary(n) || l.x_for_index(n) + dots > b.size.width) { n -= 1 }
            l = shape(format!("{}…", self.0[..n].trim_end()).into(), w);
        }
        let _ = l.paint(b.origin, *high, w, cx);
    }
}
