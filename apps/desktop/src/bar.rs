//! The window's own title bar, in the colour of the app: the birds, where you are, and the three window buttons.
//! Windows is told which part is which, so dragging, double-click, snapping and the layouts over "maximize" stay its own.
use std::time::Duration;
use gpui::{Animation, AnimationExt as _, AnyElement, FontWeight, InteractiveElement as _, IntoElement as _, MouseButton, ParentElement as _, SharedString, StatefulInteractiveElement as _, Styled as _, Window, WindowControlArea, deferred, div, ease_out_quint, prelude::FluentBuilder as _, px};
use crate::{i18n::tt, kit::*, shell::{self, Route}};

/// Linux keeps the frame its desktop draws.
pub const OURS: bool = cfg!(any(windows, target_os = "macos"));
const HIGH: f32 = 38.;
/// How much of the window the bar takes; none in full screen.
pub fn high(w: &Window) -> f32 { if OURS && !w.is_fullscreen() { HIGH } else { 0. } }

/// `birds` is off where the page already shows the big logo.
pub fn bar(place: Option<(String, bool)>, with_birds: bool, w: &Window) -> Option<AnyElement> {
    let h = high(w); if h == 0. { return None } let mac = cfg!(target_os = "macos"); let lit = w.is_window_active(); let big = w.is_maximized(); let ink = move |a: f32| wh(if lit { a } else { a * 0.55 });
    // The topmost pixels resize the window, unless it fills the screen.
    let hold = div().id("bar-drag").absolute().left_0().right_0().bottom_0().top(px(if big { 0. } else { 5. })).occlude().window_control_area(WindowControlArea::Drag).on_mouse_down(MouseButton::Left, |_, _, cx| shell::unpop(cx))
        .when(mac, |d| d.on_click(|e, w, _| if e.click_count() == 2 { w.titlebar_double_click() }));
    let name = place.map(|(name, live)| { let key = SharedString::from(format!("at {name}"));
        line(8.).min_w_0().child(div().truncate().text_size(px(12.5)).line_height(px(18.)).font_weight(FontWeight::MEDIUM).text_color(ink(0.72)).child(name)).when(live, |d| d.child(div().flex_none().size(px(7.)).rounded_full().bg(c(GREEN))))
            .relative().with_animation(key, Animation::new(Duration::from_millis(340)).with_easing(ease_out_quint()), |d, v| d.opacity(v).top(px(7. * (1. - v)))) });
    let nod = SharedString::from(format!("nod {}", if with_birds { "in" } else { "" }));
    let left = line(0.).absolute().left(px(if mac { 78. } else { 0. })).top_0().h_full().max_w(gpui::relative(0.6))
        .when(with_birds, |d| d.child(div().flex_none().w(px(if mac { 38. } else { 66. })).pl(px(if mac { 0. } else { 6. })).flex().justify_center()
            .child(div().id("bar-birds").occlude().cursor_pointer().px(px(5.)).py(px(6.)).rounded(px(10.)).hover(|d| d.bg(wh(0.06))).child(birds(28.).opacity(if lit { 1. } else { 0.6 }).with_animation(nod, Animation::new(Duration::from_millis(700)), |d, v| d.top(px(-3. * (v * std::f32::consts::TAU).sin() * (1. - v))))).on_click(|_, _, cx| shell::go(Route::Home, cx)))))
        .when(!with_birds, |d| d.pl(px(16.))).children(name);
    let button = |id: &'static str, icon: &'static str, area: WindowControlArea| { let shut = area == WindowControlArea::Close;
        div().id(id).group(id).occlude().window_control_area(area).w(px(44.)).h_full().flex().items_center().justify_center()
            .child(div().id("in").w(px(36.)).h(px(28.)).rounded(px(10.)).flex().items_center().justify_center().group_hover(id, move |d| d.bg(if shut { c(0xe5484d) } else { wh(0.09) })).group_active(id, |d| d.opacity(0.7)).child(ic(icon, 17.).text_color(ink(0.72)).group_hover(id, |s| s.text_color(wh(1.))))) };
    let buttons = div().absolute().right_0().top_0().h_full().pr(px(4.)).flex().child(button("win-min", "win-min", WindowControlArea::Min)).child(button("win-max", if big { "win-back" } else { "win-max" }, WindowControlArea::Max)).child(button("win-close", "win-close", WindowControlArea::Close));
    Some(deferred(div().absolute().top_0().left_0().right_0().h(px(h)).child(hold).child(left).when(!mac, |d| d.child(buttons))).with_priority(100).into_any_element())
}
/// What the bar calls a page.
pub fn name_of(r: &Route) -> Option<String> { Some(match r { Route::Home => tt("common.rooms"), Route::Discover => tt("common.discover"), Route::Settings(_) => tt("common.account"), _ => return None }) }
