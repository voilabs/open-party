//! The picture: drawing it, its glow, the lens over it, and everything done to it with the mouse and the keyboard.
use std::{cell::RefCell, collections::{HashMap, HashSet}, rc::Rc, sync::Arc, time::{Duration, Instant}};

use gpui::{AnyElement, App, Bounds, ClipboardItem, Context, Corners, CursorStyle, DispatchPhase, Hitbox, HitboxBehavior, KeyDownEvent, KeyUpEvent, Modifiers, ModifiersChangedEvent, MouseButton, MouseDownEvent, MouseMoveEvent, MouseUpEvent, Pixels, Point, RenderImage, ScrollDelta, ScrollWheelEvent, Window, canvas, div, point, prelude::*, px, size};
use serde_json::json;

use super::{Room, Screen, mouse::{self, Lock}};
use crate::{i18n::tt, kit::{Later as _, *}, prefs, shell::{self, Say}};

/// What our hands hold on the remote side, so that nothing stays pressed there.
#[derive(Default)]
pub struct Hands { last: Option<Instant>, pinging: bool, pressed: HashSet<u8>, held: HashSet<String>, codes: HashMap<String, String>, alt: bool, mods: Modifiers, pub lock: Option<Lock>, drift: (f32, f32), at: (f64, f64), pub note: Option<Instant> }
const fn number(b: MouseButton) -> u8 { match b { MouseButton::Left => 0, MouseButton::Middle => 1, MouseButton::Right => 2, MouseButton::Navigate(gpui::NavigationDirection::Back) => 3, MouseButton::Navigate(_) => 4 } }
/// The name the web gives a key.
fn dom(key: &str) -> Option<&'static str> { Some(match key {
    "enter" => "Enter", "space" => " ", "backspace" => "Backspace", "tab" => "Tab", "escape" => "Escape", "up" => "ArrowUp", "down" => "ArrowDown", "left" => "ArrowLeft", "right" => "ArrowRight", "home" => "Home", "end" => "End", "pageup" => "PageUp", "pagedown" => "PageDown", "insert" => "Insert", "delete" => "Delete", "menu" => "ContextMenu", "back" => "BrowserBack", "forward" => "BrowserForward",
    "f1" => "F1", "f2" => "F2", "f3" => "F3", "f4" => "F4", "f5" => "F5", "f6" => "F6", "f7" => "F7", "f8" => "F8", "f9" => "F9", "f10" => "F10", "f11" => "F11", "f12" => "F12", _ => return None }) }

/// Where a picture of this size lies inside a box, whole.
fn inside(b: Bounds<Pixels>, (w, h): (f32, f32)) -> Bounds<Pixels> { let k = (f32::from(b.size.width) / w).min(f32::from(b.size.height) / h); let s = size(px(w * k), px(h * k)); Bounds::new(point(b.origin.x + (b.size.width - s.width) / 2., b.origin.y + (b.size.height - s.height) / 2.), s) }
/// The newest picture in a box. What was painted before is given back to the graphics card.
pub fn picture(screen: Rc<RefCell<Screen>>, round: f32) -> impl IntoElement {
    canvas(|_, _, _| {}, move |b, _, window, _| {
        let mut s = screen.borrow_mut(); let Some(now) = s.now.clone() else { return }; let fit = inside(b, (s.size.0.max(1) as f32, s.size.1.max(1) as f32));
        if let Some(old) = s.painted.replace(now.clone()) && old.id != now.id { let _ = window.drop_image(old); }
        let _ = window.paint_image(fit, Corners::all(px(round)), now, 0, false);
    }).size_full()
}

// ---- the glow around it ----
const W: usize = 40; const H: usize = 24; const EDGE: f32 = 90.;
pub struct Light { pub on: bool, acc: Vec<f32>, primed: bool, img: Option<Arc<RenderImage>>, painted: Rc<RefCell<Option<Arc<RenderImage>>>>, pub geo: (Bounds<Pixels>, gpui::Size<Pixels>) }
impl Light {
    pub fn new() -> Self { Self { on: prefs::on("ow:ambient", true), acc: vec![0.; W * H * 3], primed: false, img: None, painted: Default::default(), geo: Default::default() } }
    /// Reaches well past the picture.
    fn area(b: Bounds<Pixels>) -> Bounds<Pixels> { let s = size(b.size.width * 1.6, b.size.height * 1.9); Bounds::new(b.center() - point(s.width / 2., s.height / 2.), s) }
    /// Round, softer outward, and already gone before the room's edges.
    fn mask(&self) -> Vec<f32> {
        let (b, room) = self.geo; let g = Self::area(b); let r = |v: f32| v.clamp(0., 1.); let mut m = vec![0.; W * H];
        for j in 0..H { for i in 0..W { let (u, v) = ((i as f32 + 0.5) / W as f32, (j as f32 + 0.5) / H as f32); let (x, y) = (f32::from(g.left() + g.size.width * u), f32::from(g.top() + g.size.height * v));
            let d = ((u - 0.5) * 2.).hypot((v - 0.5) * 2.); let round = if d < 0.4 { 1. } else { r(1. - (d - 0.4) / 0.6) };
            m[j * W + i] = round * round * r(x / EDGE).min(r((f32::from(room.width) - x) / EDGE)) * r(y / EDGE).min(r((f32::from(room.height) - y) / EDGE)); } } m
    }
    fn follow(&mut self, frame: &RenderImage) {
        let s = frame.size(0); let (w, h) = (s.width.0 as usize, s.height.0 as usize); let Some(px) = frame.as_bytes(0).filter(|b| b.len() >= w * h * 4 && w >= W * 4 && h >= H * 4) else { return };
        let mask = self.mask(); let mut out = image::RgbaImage::new(W as u32, H as u32); let e = if self.primed { 0.35 } else { 1. };
        for j in 0..H { for i in 0..W {
            let mut sum = [0f32; 3]; for a in 0..4 { for b in 0..4 { let k = (((j * 4 + a) * 2 + 1) * h / (H * 8) * w + ((i * 4 + b) * 2 + 1) * w / (W * 8)) * 4; for c in 0..3 { sum[c] += px[k + c] as f32 / (255. * 16.) } } }
            // Highlights are squeezed hard (a white page glows softly), then a little more colour.
            let l = 0.0722 * sum[0] + 0.7152 * sum[1] + 0.2126 * sum[2]; let t = if l < 0.35 { l } else { 0.35 + (l - 0.35) * 0.25 }; let sc = if l > 0.001 { t / l } else { 1. };
            let k = j * W + i; let mut p = [0u8; 4]; for c in 0..3 { let v = t + (sum[c] * sc - t) * 1.35; let a = &mut self.acc[k * 3 + c]; *a += (v - *a) * e; p[c] = (*a * 255.).clamp(0., 255.) as u8 } p[3] = (mask[k] * 255.) as u8; out.put_pixel(i as u32, j as u32, image::Rgba(p));
        } }
        self.primed = true; let big = image::imageops::resize(&image::imageops::blur(&out, 1.2), W as u32 * 4, H as u32 * 4, image::imageops::FilterType::CatmullRom); self.img = Some(Arc::new(RenderImage::new(smallvec::smallvec![image::Frame::new(big)])));
    }
}
#[derive(Clone)]
pub struct Lens { zoom: u32, frozen: Option<Arc<RenderImage>>, at: Option<Point<Pixels>>, painted: Rc<RefCell<Option<Arc<RenderImage>>>> }
const LENS: f32 = 220.;

impl Room {
    pub fn glow(&mut self, _: &mut Context<Self>) { if !self.light.on || self.away || !self.live() { return } let f = self.screen.borrow().now.clone(); if let Some(f) = f { self.light.follow(&f) } }
    pub fn toggle_light(&mut self, cx: &mut Context<Self>) { self.light.on = !self.light.on; prefs::set("ow:ambient", self.light.on); cx.notify() }
    pub fn glow_view(&self) -> AnyElement {
        let on = self.light.on && self.live(); let (img, painted, b) = (self.light.img.clone(), self.light.painted.clone(), Light::area(self.light.geo.0));
        div().absolute().left(b.origin.x).top(b.origin.y).w(b.size.width).h(b.size.height).child(canvas(|_, _, _| {}, move |b, _, window, _| { let Some(i) = img else { return }; if let Some(old) = painted.borrow_mut().replace(i.clone()) && old.id != i.id { let _ = window.drop_image(old); } let _ = window.paint_image(b, Corners::default(), i, 0, false); }).size_full())
            .with_animation(if on { "glow-on" } else { "glow-off" }, gpui::Animation::new(Duration::from_secs(1)), move |d, v| d.opacity(0.8 * if on { v } else { 1. - v })).into_any_element()
    }

    /// The picture itself with everything it listens to. `b` is where it lies in the room.
    pub fn surface(&self, round: f32, window: &mut Window, cx: &mut Context<Self>) -> AnyElement {
        let me = cx.entity(); let (can, lens) = (self.can(), self.lens.is_some()); let (locked, hidden) = (self.hands.lock.is_some(), self.fs.on && !self.fs.up); let spots = self.spots.clone();
        let look = if locked { CursorStyle::None } else if can { CursorStyle::Arrow } else if hidden { CursorStyle::None } else { CursorStyle::Crosshair };
        let ears = canvas(move |b, window, _| { spots.borrow_mut().insert("surface", b); window.insert_hitbox(b, HitboxBehavior::Normal) }, move |_, hit: Hitbox, window, _| {
            if !lens { window.set_cursor_style(look, &hit); }
            macro_rules! on { ($t:ty, $f:expr) => {{ let (me, hit) = (me.clone(), hit.clone()); let f: fn(&mut Room, &$t, bool, &mut Window, &mut Context<Room>) = $f; window.on_mouse_event(move |e: &$t, p, w, cx| if p == DispatchPhase::Bubble && !lens { let over = hit.is_hovered(w); me.update(cx, |s, cx| f(s, e, over, w, cx)) }) }} }
            on!(MouseDownEvent, |s, e, over, w, cx| if over { s.down(e, w, cx) });
            on!(MouseUpEvent, |s, e, _, _, cx| s.up(e, cx));
            on!(MouseMoveEvent, |s, e, over, _, _| if over || !s.hands.pressed.is_empty() { s.moved(e.position) });
            on!(ScrollWheelEvent, |s, e, over, _, cx| if over { s.wheel(e); cx.stop_propagation() });
        }).absolute().inset_0();
        let lit = self.surface.is_focused(window) && by_keys();
        div().size_full().relative().rounded(px(round)).bg(dark(1.)).key_context("Surface").track_focus(&self.surface)
            .on_key_down(cx.listener(|s, e: &KeyDownEvent, w, cx| s.key_down(e, w, cx))).on_key_up(cx.listener(|s, e: &KeyUpEvent, _, cx| { s.key_up(e); cx.stop_propagation() })).on_modifiers_changed(cx.listener(|s, e: &ModifiersChangedEvent, _, _| s.modifiers(e.modifiers)))
            .child(picture(self.screen.clone(), round)).child(ears).when(lit, |d| d.child(div().absolute().inset_0().rounded(px(round)).border_2().border_color(c(BRAND)))).into_any_element()
    }
    fn place(&self, p: Point<Pixels>) -> (f64, f64) {
        let Some(b) = self.spots.borrow().get("surface").copied() else { return (0., 0.) }; let (w, h) = self.view(); let r = inside(b, (w as f32, h as f32));
        ((f32::from(p.x - r.left()) / f32::from(r.size.width)).clamp(0., 1.) as f64, (f32::from(p.y - r.top()) / f32::from(r.size.height)).clamp(0., 1.) as f64)
    }
    fn mouse(&self, kind: &str, button: u8, at: (f64, f64)) { self.send(json!({ "t": "input", "kind": "mouse", "type": kind, "button": button, "x": at.0, "y": at.1 })); }
    fn locked_mouse(&self, kind: &str, button: u8) { let at = self.hands.at; self.send(json!({ "t": "input", "kind": "mouse", "type": kind, "button": button, "rel": true, "rx": 0, "ry": 0, "x": at.0, "y": at.1 })); }
    fn down(&mut self, e: &MouseDownEvent, window: &mut Window, cx: &mut Context<Self>) {
        let (b, can) = (number(e.button), self.can()); window.prevent_default(); if can { self.surface.focus(window) } else { self.focus.focus(window) }
        if self.hands.lock.is_some() { self.flush(); if e.modifiers.alt && b == 0 { if self.has("pointer") { let at = self.hands.at; self.send(json!({ "t": "ping-point", "x": at.0, "y": at.1 })); } return } self.hands.pressed.insert(b); return self.locked_mouse("down", b) }
        let at = self.place(e.position);
        // Viewers point with a click, whoever drives with Alt and a click. The whole gesture is ours: neither end of it reaches the browser.
        if b == 0 && (!can || e.modifiers.alt) { if self.has("pointer") { self.hands.pinging = true; self.send(json!({ "t": "ping-point", "x": at.0, "y": at.1 })); } return }
        if self.hands.pinging || !can { return } self.hands.at = at; self.hands.pressed.insert(b); self.hands.last = Some(Instant::now()); self.mouse("down", b, at); cx.notify();
    }
    fn up(&mut self, e: &MouseUpEvent, _: &mut Context<Self>) {
        let b = number(e.button); if self.hands.lock.is_some() { self.flush(); if self.hands.pressed.remove(&b) { self.locked_mouse("up", b) } return }
        if self.hands.pinging { if b == 0 { self.hands.pinging = false } return } if !self.hands.pressed.remove(&b) || !self.can() { return } let at = self.place(e.position); self.hands.at = at; self.mouse("up", b, at);
    }
    fn moved(&mut self, p: Point<Pixels>) {
        if self.hands.lock.is_some() || self.hands.pinging || !self.can() { return } let at = self.place(p); self.hands.at = at; let now = Instant::now(); if self.hands.last.is_some_and(|t| now - t < Duration::from_millis(12)) { return } self.hands.last = Some(now); self.mouse("move", 0, at);
    }
    fn wheel(&mut self, e: &ScrollWheelEvent) {
        if !self.can() { return } let (dx, dy) = match e.delta { ScrollDelta::Lines(l) => (-l.x * 40., -l.y * 40.), ScrollDelta::Pixels(p) => (-f32::from(p.x), -f32::from(p.y)) };
        let mut m = json!({ "t": "input", "kind": "mouse", "type": "wheel", "dx": dx, "dy": dy }); let at = if self.hands.lock.is_some() { m["rel"] = true.into(); m["rx"] = 0.into(); m["ry"] = 0.into(); self.hands.at } else { self.place(e.position) }; m["x"] = at.0.into(); m["y"] = at.1.into(); self.send(m);
    }

    // ---- the mouse held still ----
    pub fn can_lock(&self) -> bool { mouse::CAN && self.can() && self.live() && self.lens.is_none() }
    pub fn toggle_lock(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        if self.hands.lock.is_some() { return self.unlock(cx) } if !self.can_lock() || !window.is_window_active() { return }  // never takes the mouse from another app
        let Some(b) = self.spots.borrow().get("surface").copied() else { return };
        let Some(l) = Lock::new(window, b.center()) else { return shell::toast(Say::Bad, tt("room.couldnt_lock_the_mouse"), cx) };
        self.surface.focus(window); self.hands.lock = Some(l); self.hands.drift = (0., 0.); self.hands.note = Some(Instant::now()); self.fs.up = false; shell::unpop(cx); cx.notify();
        cx.every(8, |s: &mut Self, _| { let Some(l) = &s.hands.lock else { return false }; let d = l.moved(); let Some(b) = s.spots.borrow().get("surface").copied() else { return true }; let (w, h) = s.view(); let k = (f32::from(b.size.width) / w as f32).min(f32::from(b.size.height) / h as f32).max(0.01);
            s.hands.drift.0 += d.0 / k; s.hands.drift.1 += d.1 / k; if s.hands.last.is_none_or(|t| t.elapsed().as_millis() >= 12) { s.flush() } true });
    }
    fn flush(&mut self) {
        let d = &mut self.hands.drift; let (x, y) = (d.0.trunc(), d.1.trunc()); if x == 0. && y == 0. { return } d.0 -= x; d.1 -= y; self.hands.last = Some(Instant::now()); let (w, h) = self.view(); let a = &mut self.hands.at; a.0 = (a.0 + x as f64 / w).clamp(0., 1.); a.1 = (a.1 + y as f64 / h).clamp(0., 1.);
        let at = *a; self.send(json!({ "t": "input", "kind": "mouse", "type": "move", "rel": true, "rx": x as i64, "ry": y as i64, "x": at.0, "y": at.1 }));
    }
    pub fn unlock(&mut self, cx: &mut Context<Self>) { if self.hands.lock.is_none() { return } for b in std::mem::take(&mut self.hands.pressed) { self.locked_mouse("up", b) } self.hands.lock = None; self.hands.note = None; cx.notify() }

    // ---- the keyboard ----
    fn key(&self, key: &str, down: bool) { self.send(json!({ "t": "input", "kind": "key", "key": key, "down": down })); }
    /// Lifts everything pressed over there: the window lost the keyboard, or it was let go on purpose.
    pub fn lift(&mut self) { self.hands.alt = false; self.hands.codes.clear(); self.hands.mods = Modifiers::default(); for k in std::mem::take(&mut self.hands.held) { self.key(&k, false) } if self.hands.lock.is_none() { for b in std::mem::take(&mut self.hands.pressed) { self.mouse("up", b, self.hands.at) } } }
    fn press(&mut self, code: &str, name: &str, down: bool) {
        // Letting a key go lifts what that key pressed, even if Shift changed its letter in between.
        let key = if down { self.hands.codes.entry(code.into()).or_insert_with(|| name.into()).clone() } else { self.hands.codes.remove(code).unwrap_or_else(|| name.into()) };
        // Alt alone is held back: it is also the ping's modifier, and it would open the browser's menu.
        if key == "Alt" { if !down && self.hands.held.remove("Alt") { self.key("Alt", false) } self.hands.alt = down; return }
        if down && self.hands.alt && self.hands.held.insert("Alt".into()) { self.key("Alt", true) }
        if down { self.hands.held.insert(key.clone()); } else { self.hands.held.remove(&key); } self.key(&key, down);
    }
    fn modifiers(&mut self, m: Modifiers) {
        let was = std::mem::replace(&mut self.hands.mods, m); if !self.can() { return }
        for (a, b, k) in [(was.shift, m.shift, "Shift"), (was.control || was.platform, m.control || m.platform, "Control"), (was.alt, m.alt, "Alt")] { if a != b { self.press(k, k, b) } }
    }
    fn key_down(&mut self, e: &KeyDownEvent, window: &mut Window, cx: &mut Context<Self>) {
        let k = &e.keystroke; let m = k.modifiers;
        if k.key == "escape" && self.hands.lock.is_some() { cx.stop_propagation(); return self.unlock(cx) }
        if k.key == "escape" && m.shift { cx.stop_propagation(); self.unlock(cx); self.lift(); return self.focus.focus(window) }
        if k.key == "escape" && window.is_fullscreen() { cx.stop_propagation(); return window.toggle_fullscreen() }  // as every browser does, whoever has the keyboard
        if !self.can() { return } cx.stop_propagation(); let cmd = m.control || m.platform;
        // What AltGr writes is a letter of its own, not a shortcut.
        if m.control && m.alt && let Some(ch) = &k.key_char && dom(&k.key).is_none() { if self.hands.held.remove("Control") { self.key("Control", false) } self.send(json!({ "t": "text", "text": ch })); return }
        if cmd && !m.alt && k.key == "v" && !self.hands.codes.contains_key("v") { if self.has("clipboard") && let Some(t) = cx.read_from_clipboard().and_then(|c: ClipboardItem| c.text()).filter(|t| !t.is_empty()) { self.send(json!({ "t": "paste", "text": t })); } return }
        let name = dom(&k.key).map(String::from).or_else(|| k.key_char.clone().filter(|c| !cmd && !c.is_empty() && !c.chars().any(char::is_control))).unwrap_or_else(|| if m.shift { k.key.to_uppercase() } else { k.key.clone() });
        self.press(&k.key.clone(), &name, true);
        if cmd && k.key == "c" && self.has("clipboard") { cx.later(gpui::Timer::after(Duration::from_millis(200)), |s, _, _| { s.send(json!({ "t": "copy" })); }) }
    }
    fn key_up(&mut self, e: &KeyUpEvent) {
        if !self.can() { return } let code = &e.keystroke.key; if self.hands.codes.contains_key(code) { return self.press(&code.clone(), "", false) }
        // The layout names it differently now (Shift went up first): nothing but modifiers may stay down.
        let rest: Vec<String> = self.hands.codes.keys().filter(|k| !matches!(k.as_str(), "Shift" | "Control" | "Alt")).cloned().collect(); if dom(code).is_none() { for r in rest { self.press(&r, "", false) } }
    }
    /// The room's own shortcuts, while nobody writes and the picture does not have the keyboard.
    pub fn shortcut(&mut self, e: &KeyDownEvent, window: &mut Window, cx: &mut Context<Self>) {
        let k = &e.keystroke; if self.tour.is_some() { return self.tour_key(&k.key, cx) } if self.lens.is_some() && k.key == "escape" { self.lens = None; cx.stop_propagation(); return cx.notify() }
        if e.is_held || k.modifiers.control || k.modifiers.alt || k.modifiers.platform || shell::busy(cx) || self.set_open.is_some() || window.context_stack().iter().any(|c| c.contains("Input")) { return }
        let ch = k.key_char.as_deref().unwrap_or(""); match k.key.as_str() {
            _ if ch == "?" => self.show_keys(cx), "p" => self.toggle_panel(cx), "c" => self.toggle_theatre(window, cx), "l" => self.toggle_lock(window, cx), "m" => self.mute(cx), "t" => if !self.call_key(true) { return }, "f" => window.toggle_fullscreen(), "escape" if window.is_fullscreen() => window.toggle_fullscreen(), "z" => self.toggle_lens(cx),
            "enter" if self.fs.on => { self.fs.write(); cx.notify() } _ => return } cx.stop_propagation();
    }

    // ---- the lens: only on this screen ----
    pub fn toggle_lens(&mut self, cx: &mut Context<Self>) { self.lens = if self.lens.is_some() || !self.live() { None } else { self.lift(); Some(Lens { zoom: prefs::num("lensZoom", 2.).clamp(2., 4.) as u32, frozen: None, at: None, painted: Default::default() }) }; cx.notify() }
    pub fn lens_view(&self, pic: Bounds<Pixels>, area: Bounds<Pixels>, cx: &mut Context<Self>) -> Option<AnyElement> {
        let l = self.lens.clone()?; let me = cx.entity(); let z = |s: &mut Self, n: u32, cx: &mut Context<Self>| { if let Some(l) = &mut s.lens { l.zoom = n.clamp(2, 4); prefs::set("lensZoom", l.zoom) } cx.notify() };
        let glass = l.at.and_then(|p| { let src = l.frozen.clone().or_else(|| self.screen.borrow().now.clone())?; let s = src.size(0); let (w, h) = (s.width.0 as f32, s.height.0 as f32); let at = p - self.spots.borrow().get("stage").map_or(point(px(0.), px(0.)), |b| b.origin); let r = inside(Bounds::new(pic.origin - area.origin, pic.size), (w, h));
            let k = f32::from(r.size.width) / w; let (sx, sy) = (f32::from(at.x - r.left()) / k, f32::from(at.y - r.top()) / k); let span = LENS / k / l.zoom as f32; let px4 = src.as_bytes(0)?; const N: usize = 330; let mut out = image::RgbaImage::new(N as u32, N as u32);
            for j in 0..N { for i in 0..N { let (x, y) = (sx - span / 2. + span * (i as f32 + 0.5) / N as f32 - 0.5, sy - span / 2. + span * (j as f32 + 0.5) / N as f32 - 0.5); let mut c = [0f32; 3];
                if x > -0.5 && y > -0.5 && x < w - 0.5 && y < h - 0.5 { let (x0, y0) = (x.floor(), y.floor()); let (fx, fy) = (x - x0, y - y0); for (dx, dy, q) in [(0., 0., (1. - fx) * (1. - fy)), (1., 0., fx * (1. - fy)), (0., 1., (1. - fx) * fy), (1., 1., fx * fy)] { let o = (((y0 + dy).clamp(0., h - 1.) * w) as usize / w as usize * w as usize + (x0 + dx).clamp(0., w - 1.) as usize) * 4; for (a, v) in c.iter_mut().enumerate() { *v += px4.get(o + a).copied().unwrap_or(0) as f32 * q } } }
                out.put_pixel(i as u32, j as u32, image::Rgba([c[0] as u8, c[1] as u8, c[2] as u8, 255])); } }
            let img = Arc::new(RenderImage::new(smallvec::smallvec![image::Frame::new(out)])); let painted = l.painted.clone();
            Some(div().absolute().left(at.x - px(LENS / 2.)).top(at.y - px(LENS / 2.)).size(px(LENS)).rounded_full().shadow_lg().child(canvas(|_, _, _| {}, move |b, _, window, _| { if let Some(old) = painted.borrow_mut().replace(img.clone()) { let _ = window.drop_image(old); } let _ = window.paint_image(b, Corners::all(px(LENS / 2.)), img, 0, false); }).size_full()).child(div().absolute().inset_0().rounded_full().border_2().border_color(wh(0.8)))) });
        let b = |id: &'static str, label: String, on: bool, bg: u32| div().id(id).h(px(32.)).min_w(px(40.)).px(px(10.)).flex().items_center().justify_center().rounded_full().cursor_pointer().map(|d| if on { d.bg(c(bg)).text_color(dark(1.)) } else { d.hover(|d| d.bg(wh(0.15))) }).child(label);
        Some(div().id("lens").absolute().left(area.origin.x).top(area.origin.y).w(area.size.width).h(area.size.height).occlude().cursor(CursorStyle::None).overflow_hidden()
            .child(canvas({ let s = self.spots.clone(); move |b, _, _| { s.borrow_mut().insert("stage", b); } }, |_, _, _, _| {}).absolute().inset_0())
            .on_mouse_move({ let me = me.clone(); move |e, _, cx| me.update(cx, |s, cx| { if let Some(l) = &mut s.lens { l.at = Some(e.position) } cx.notify() }) })
            .on_hover({ let me = me.clone(); move |on, _, cx| if !*on { me.update(cx, |s, cx| { if let Some(l) = &mut s.lens { l.at = None } cx.notify() }) } })
            .on_scroll_wheel(cx.listener(move |s, e: &ScrollWheelEvent, _, cx| { let up = match e.delta { ScrollDelta::Lines(l) => l.y > 0., ScrollDelta::Pixels(p) => p.y > px(0.) }; if let Some(n) = s.lens.as_ref().map(|l| l.zoom) { z(s, if up { n + 1 } else { n.saturating_sub(1) }, cx) } cx.stop_propagation() }))
            .children(glass)
            .child(div().absolute().bottom(px(12.)).left_0().right_0().flex().justify_center().child(line(4.).id("lens-bar").occlude().cursor_default().rounded_full().bg(dark(0.7)).p(px(4.)).text_size(px(12.)).text_color(wh(1.))
                .children([("z2", 2), ("z3", 3), ("z4", 4)].map(|(id, n)| b(id, format!("{n}×"), l.zoom == n, 0xffffff).on_click(cx.listener(move |s, _, _, cx| z(s, n, cx)))))
                .child(b("freeze", tt(if l.frozen.is_some() { "room.resume" } else { "room.freeze" }), l.frozen.is_some(), 0x38bdf8).on_click(cx.listener(|s, _, _, cx| { let now = s.screen.borrow().now.clone(); if let Some(l) = &mut s.lens { l.frozen = if l.frozen.is_some() { None } else { now } } cx.notify() })))
                .child(b("lens-x", tt("common.close"), false, 0).on_click(cx.listener(|s, _, _, cx| { s.lens = None; cx.notify() }))))).into_any_element())
    }

    // ---- the picture in a small window of its own, above everything else ----
    pub fn toggle_pip(&mut self, cx: &mut Context<Self>) {
        if self.pip.is_some() { return self.close_pip(cx) } let (w, h) = self.view(); let me = cx.weak_entity(); let now = self.screen.clone();
        cx.defer(move |cx| {
            let wide = 400.; let sz = size(px(wide), px(wide * (h / w) as f32)); let at = cx.primary_display().map_or(point(px(60.), px(60.)), |d| { let b = d.bounds(); point(b.right() - sz.width - px(24.), b.bottom() - sz.height - px(72.)) });
            let opts = gpui::WindowOptions { window_bounds: Some(gpui::WindowBounds::Windowed(Bounds::new(at, sz))), titlebar: Some(gpui::TitlebarOptions { title: Some(tt("room.picture_in_picture").into()), appears_transparent: true, ..Default::default() }), focus: false, is_minimizable: false, window_min_size: Some(size(px(200.), px(112.))), ..Default::default() };
            let mine = Rc::new(RefCell::new(Screen::default())); let r = me.clone();
            match cx.open_window(opts, |window, cx| { let r2 = r.clone(); window.on_window_should_close(cx, move |_, cx| { let _ = r2.update(cx, |s, cx| { s.pip = None; cx.notify() }); true }); cx.new(|cx| { if let Some(e) = r.upgrade() { cx.observe(&e, |_, _, cx| cx.notify()).detach() } Small { room: r, from: now, mine, over: false } }) }) {
                // Only once it is open: opening puts it among the ordinary windows again.
                Ok(h) => { #[cfg(windows)] let _ = h.update(cx, |_, w, _| if let Some(w) = crate::tray::Win::of(w) { w.on_top() }); let _ = me.update(cx, |s, cx| { s.pip = Some(h.into()); cx.notify() }); } Err(e) => shell::toast_as("pip", Say::Bad, tt("room.couldnt_open_picture_in_picture"), Some(e.to_string().into()), 5., None, cx) }
        });
    }
    pub fn close_pip(&mut self, cx: &mut Context<Self>) { if let Some(h) = self.pip.take() { cx.defer(move |cx| { let _ = h.update(cx, |_, w, _| w.remove_window()); }); cx.notify() } }
}
struct Small { room: gpui::WeakEntity<Room>, from: Rc<RefCell<Screen>>, mine: Rc<RefCell<Screen>>, over: bool }
impl Render for Small {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        { let f = self.from.borrow(); let mut m = self.mine.borrow_mut(); m.now = f.now.clone(); m.size = f.size; } let room = self.room.clone();
        let b = |id: &'static str, icon: &'static str| div().id(id).size(px(34.)).rounded_full().bg(dark(0.6)).hover(|d| d.bg(dark(0.8))).flex().items_center().justify_center().cursor_pointer().child(ic(icon, 17.).text_color(wh(1.)));
        let back = room.clone();
        div().id("pip").size_full().relative().bg(dark(1.)).window_control_area(gpui::WindowControlArea::Drag).on_hover(cx.listener(|s, on: &bool, _, cx| { s.over = *on; cx.notify() })).child(picture(self.mine.clone(), 0.))
            .when(self.over, |d| d.child(div().absolute().top(px(8.)).right(px(8.)).flex().gap(px(6.)).child(b("back", "arrow-expand-01").occlude().on_click(move |_, _, cx| { let _ = back.update(cx, |s, cx| { s.close_pip(cx); let id = s.id.clone(); shell::go(shell::Route::Room(id), cx) }); shell::in_window(cx, |w: &mut Window, _: &mut App| w.activate_window()) })).child(b("x", "cancel-01").occlude().on_click(move |_, _, cx| { let _ = room.update(cx, |s, cx| s.close_pip(cx)); }))))
    }
}
 
use gpui::AnimationExt as _;
