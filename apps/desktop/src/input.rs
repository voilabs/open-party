//! The app's text field: one line or several, hidden for passwords, with selection, undo, the clipboard and the system's own input
//! methods (dead keys, emoji panel, IME).
use std::{ops::Range, time::Duration};

use gpui::{
    App, Bounds, ClipboardEntry, ClipboardItem, Context, CursorStyle, ElementId, ElementInputHandler, Entity, EntityInputHandler, EventEmitter, FocusHandle, Focusable, GlobalElementId,
    Hsla, Image, KeyBinding, LayoutId, MouseButton, MouseDownEvent, MouseMoveEvent, Pixels, Point, SharedString, Style, TextAlign, TextRun, UTF16Selection, UnderlineStyle, Window, WrappedLine,
    actions, fill, point, prelude::*, px, relative, rgba, size,
};

use crate::kit;

actions!(input, [Backspace, Delete, BackWord, DeleteWord, Left, Right, WordLeft, WordRight, SelectLeft, SelectRight, SelectWordLeft, SelectWordRight, Up, Down, SelectUp, SelectDown, SelectAll, Home, End, SelectHome, SelectEnd, Paste, Cut, Copy, Undo, Redo, Enter, NewLine, Escape]);
pub fn keys(cx: &mut App) {
    let c = Some("Input");
    cx.bind_keys([
        KeyBinding::new("backspace", Backspace, c), KeyBinding::new("shift-backspace", Backspace, c), KeyBinding::new("delete", Delete, c), KeyBinding::new("left", Left, c), KeyBinding::new("right", Right, c), KeyBinding::new("up", Up, c), KeyBinding::new("down", Down, c),
        KeyBinding::new("shift-left", SelectLeft, c), KeyBinding::new("shift-right", SelectRight, c), KeyBinding::new("shift-up", SelectUp, c), KeyBinding::new("shift-down", SelectDown, c),
        KeyBinding::new("home", Home, c), KeyBinding::new("end", End, c), KeyBinding::new("shift-home", SelectHome, c), KeyBinding::new("shift-end", SelectEnd, c),
        KeyBinding::new("enter", Enter, c), KeyBinding::new("shift-enter", NewLine, c), KeyBinding::new("escape", Escape, c),
        KeyBinding::new("secondary-a", SelectAll, c), KeyBinding::new("secondary-v", Paste, c), KeyBinding::new("secondary-c", Copy, c), KeyBinding::new("secondary-x", Cut, c), KeyBinding::new("secondary-z", Undo, c), KeyBinding::new("secondary-shift-z", Redo, c), KeyBinding::new("secondary-y", Redo, c),
    ]);
    let w = if cfg!(target_os = "macos") { "alt" } else { "ctrl" };
    cx.bind_keys([
        KeyBinding::new(&format!("{w}-left"), WordLeft, c), KeyBinding::new(&format!("{w}-right"), WordRight, c), KeyBinding::new(&format!("{w}-shift-left"), SelectWordLeft, c), KeyBinding::new(&format!("{w}-shift-right"), SelectWordRight, c),
        KeyBinding::new(&format!("{w}-backspace"), BackWord, c), KeyBinding::new(&format!("{w}-delete"), DeleteWord, c),
    ]);
}

pub enum InputEvent { Change, Submit, Escape, Up, Picture(Image), Blur }
pub struct Input {
    focus: FocusHandle, text: String, hint: SharedString, sel: Range<usize>, back: bool, marked: Option<Range<usize>>,
    lines: Vec<(usize, Pixels, WrappedLine)>, bounds: Bounds<Pixels>, line_h: Pixels, scroll: Pixels, dragging: bool, undo: Vec<(String, usize)>, redo: Vec<(String, usize)>, typing: bool,
    multi: bool, secret: bool, most: usize, off: bool, lit: bool, rows: (usize, usize), center: bool, digits: bool, grab: bool,
}
impl EventEmitter<InputEvent> for Input {}
impl Focusable for Input { fn focus_handle(&self, _: &App) -> FocusHandle { self.focus.clone() } }

impl Input {
    pub fn new(hint: impl Into<SharedString>, cx: &mut Context<Self>) -> Self {
        Self { focus: cx.focus_handle().tab_index(0).tab_stop(true), text: String::new(), hint: hint.into(), sel: 0..0, back: false, marked: None, lines: vec![], bounds: Bounds::default(), line_h: px(22.), scroll: px(0.), dragging: false, undo: vec![], redo: vec![], typing: false,
            multi: false, secret: false, most: 4000, off: false, lit: true, rows: (1, 1), center: false, digits: false, grab: false }
    }
    pub fn secret(mut self) -> Self { self.secret = true; self }
    pub fn most(mut self, n: usize) -> Self { self.most = n; self }
    pub fn rows(mut self, least: usize, most: usize) -> Self { self.multi = true; self.rows = (least, most); self }
    pub fn center(mut self) -> Self { self.center = true; self }
    pub fn digits(mut self) -> Self { self.digits = true; self }
    pub fn with(mut self, s: impl Into<String>) -> Self { self.text = s.into(); self.sel = self.text.len()..self.text.len(); self }
    /// Written in as soon as it is drawn.
    pub fn grab(mut self) -> Self { self.grab = true; self }
    pub fn text(&self) -> &str { &self.text }
    pub fn is_empty(&self) -> bool { self.text.trim().is_empty() }
    pub fn hidden(&self) -> bool { self.secret }
    pub fn hide(&mut self, on: bool, cx: &mut Context<Self>) { self.secret = on; cx.notify() }
    pub fn hint(&mut self, s: impl Into<SharedString>, cx: &mut Context<Self>) { let s = s.into(); if s != self.hint { self.hint = s; cx.notify() } }
    pub fn set(&mut self, s: impl Into<String>, cx: &mut Context<Self>) { self.text = s.into(); self.sel = self.text.len()..self.text.len(); self.back = false; self.marked = None; self.undo.clear(); self.redo.clear(); self.scroll = px(0.); cx.notify() }
    /// Puts words where the cursor is, as if they had been typed (an emoji from the picker).
    pub fn insert(&mut self, s: &str, cx: &mut Context<Self>) { self.typing = false; self.put(self.sel.clone(), s, cx) }
    /// Where the cursor stands, and words put in place of a part of the text (a finished `:name:`).
    pub fn caret(&self) -> usize { self.at() }
    pub fn swap(&mut self, r: Range<usize>, s: &str, cx: &mut Context<Self>) { self.typing = false; self.put(r, s, cx) }
    pub fn focus(&self, window: &mut Window) { self.focus.focus(window) }
    pub fn focused(&self, window: &Window) -> bool { self.focus.is_focused(window) }
    /// Everything chosen, for a field that opens to be changed.
    pub fn all(&mut self, cx: &mut Context<Self>) { self.sel = 0..self.text.len(); self.back = false; cx.notify() }

    fn at(&self) -> usize { if self.back { self.sel.start } else { self.sel.end } }
    fn go(&mut self, i: usize, cx: &mut Context<Self>) { self.sel = i..i; self.back = false; self.typing = false; self.lit = true; cx.notify() }
    fn reach(&mut self, i: usize, cx: &mut Context<Self>) {
        if self.back { self.sel.start = i } else { self.sel.end = i }
        if self.sel.end < self.sel.start { self.back = !self.back; self.sel = self.sel.end..self.sel.start }
        self.lit = true; cx.notify()
    }
    fn put(&mut self, r: Range<usize>, new: &str, cx: &mut Context<Self>) {
        if self.off { return }
        let mut new = if self.multi { new.replace("\r\n", "\n").replace('\r', "\n") } else { new.replace(['\n', '\r'], " ") }; if self.digits { new.retain(|c| c.is_ascii_digit()) }
        // The limit counts letters, as the server does.
        let room = self.most.saturating_sub(self.text.chars().count() - self.text[r.clone()].chars().count()); if new.chars().count() > room { new = new.chars().take(room).collect() }
        if r.is_empty() && new.is_empty() { return }
        // Letters typed one after another are taken back together.
        let one = new.chars().count() == 1 && r.is_empty() && new != " ";
        if !(one && self.typing) { self.undo.push((self.text.clone(), self.at())); if self.undo.len() > 200 { self.undo.remove(0); } } self.typing = one; self.redo.clear();
        self.text.replace_range(r.clone(), &new); let e = r.start + new.len(); self.sel = e..e; self.back = false; self.marked = None; self.lit = true; cx.emit(InputEvent::Change); cx.notify()
    }
    fn prev(&self, i: usize) -> usize { let mut c = self.text[..i].char_indices().rev(); loop { match c.next() { None => return 0, Some((k, ch)) if !joins(ch) && !self.text[..k].ends_with('\u{200d}') => return k, _ => {} } } }
    fn next(&self, i: usize) -> usize { let mut c = self.text[i..].char_indices(); let mut last = c.next().map(|x| x.1); for (k, ch) in c { if !joins(ch) && last != Some('\u{200d}') { return i + k } last = Some(ch) } self.text.len() }
    fn word(&self, i: usize, back: bool) -> usize {
        let w = |c: char| c.is_alphanumeric() || c == '_';
        if back { let t = self.text[..i].trim_end_matches(|c| !w(c)); t.trim_end_matches(w).len() } else { let t = &self.text[i..]; let a = t.trim_start_matches(w); self.text.len() - a.trim_start_matches(|c| !w(c)).len() }
    }
    /// The text as it is drawn, and places in it: a hidden character is one dot.
    fn shown(&self) -> SharedString { if self.secret { "•".repeat(self.text.chars().count()).into() } else { self.text.clone().into() } }
    fn out(&self, i: usize) -> usize { if self.secret { self.text[..i].chars().count() * 3 } else { i } }
    fn into(&self, i: usize) -> usize { if self.secret { self.text.char_indices().nth(i / 3).map_or(self.text.len(), |x| x.0) } else { i.min(self.text.len()) } }
    fn spot(&self, i: usize) -> Point<Pixels> {
        let i = self.out(i); let n = self.lines.iter().rposition(|l| l.0 <= i).unwrap_or(0); let Some((from, top, l)) = self.lines.get(n) else { return point(px(0.), px(0.)) };
        let p = l.position_for_index(i - from, self.line_h).unwrap_or_default(); point(p.x + self.shift(l), p.y + *top)
    }
    fn shift(&self, l: &WrappedLine) -> Pixels { if self.center { ((self.bounds.size.width - l.width()) / 2.).max(px(0.)) } else { px(0.) } }
    fn hit(&self, p: Point<Pixels>) -> usize {
        let p = if self.multi { point(p.x - self.bounds.left(), p.y - self.bounds.top() + self.scroll) } else { point(p.x - self.bounds.left() + self.scroll, px(1.)) };
        if p.y < px(0.) { return 0 }
        for (from, top, l) in &self.lines { let h = l.size(self.line_h).height; if p.y < *top + h { let i = match l.closest_index_for_position(point((p.x - self.shift(l)).max(px(0.)), p.y - *top), self.line_h) { Ok(i) | Err(i) => i }; return self.into(from + i) } }
        self.text.len()
    }
    fn step(&self, down: bool) -> usize { let p = self.spot(self.at()); let y = p.y + self.line_h * if down { 1.5 } else { -0.5 }; if y < px(0.) { return 0 } self.hit(point(self.bounds.left() + p.x, self.bounds.top() + y - self.scroll)) }
    fn to16(&self, i: usize) -> usize { self.text[..i].encode_utf16().count() }
    fn from16(&self, n: usize) -> usize { let mut u = 0; for (i, c) in self.text.char_indices() { if u >= n { return i } u += c.len_utf16() } self.text.len() }
    fn paste(&mut self, cx: &mut Context<Self>) {
        let Some(item) = cx.read_from_clipboard() else { return };
        if let Some(ClipboardEntry::Image(i)) = item.entries().iter().find(|e| matches!(e, ClipboardEntry::Image(_))) { cx.emit(InputEvent::Picture(i.clone())); return }
        if let Some(t) = item.text() { self.typing = false; self.put(self.sel.clone(), &t, cx) }
    }
    fn copy(&self, cx: &mut Context<Self>) { if !self.sel.is_empty() && !self.secret { cx.write_to_clipboard(ClipboardItem::new_string(self.text[self.sel.clone()].into())) } }
    fn back_to(&mut self, redo: bool, cx: &mut Context<Self>) {
        let (from, to) = if redo { (&mut self.redo, &mut self.undo) } else { (&mut self.undo, &mut self.redo) };
        if let Some((t, i)) = from.pop() { to.push((std::mem::replace(&mut self.text, t), if self.back { self.sel.start } else { self.sel.end })); self.sel = i..i; self.typing = false; self.marked = None; cx.emit(InputEvent::Change); cx.notify() }
    }
}
/// Parts of the letter before them: accents, skin colours, the joiner of family emoji.
fn joins(c: char) -> bool { matches!(c, '\u{300}'..='\u{36f}' | '\u{200d}' | '\u{fe00}'..='\u{fe0f}' | '\u{1f3fb}'..='\u{1f3ff}' | '\u{20e3}') }

impl EntityInputHandler for Input {
    fn text_for_range(&mut self, r: Range<usize>, actual: &mut Option<Range<usize>>, _: &mut Window, _: &mut Context<Self>) -> Option<String> {
        if self.secret { return None } let r = self.from16(r.start)..self.from16(r.end); actual.replace(self.to16(r.start)..self.to16(r.end)); Some(self.text[r].into())
    }
    fn selected_text_range(&mut self, _: bool, _: &mut Window, _: &mut Context<Self>) -> Option<UTF16Selection> { Some(UTF16Selection { range: self.to16(self.sel.start)..self.to16(self.sel.end), reversed: self.back }) }
    fn marked_text_range(&self, _: &mut Window, _: &mut Context<Self>) -> Option<Range<usize>> { self.marked.as_ref().map(|r| self.to16(r.start)..self.to16(r.end)) }
    fn unmark_text(&mut self, _: &mut Window, _: &mut Context<Self>) { self.marked = None }
    fn replace_text_in_range(&mut self, r: Option<Range<usize>>, new: &str, _: &mut Window, cx: &mut Context<Self>) {
        let r = r.map(|r| self.from16(r.start)..self.from16(r.end)).or(self.marked.clone()).unwrap_or(self.sel.clone()); self.put(r, new, cx)
    }
    fn replace_and_mark_text_in_range(&mut self, r: Option<Range<usize>>, new: &str, sel: Option<Range<usize>>, _: &mut Window, cx: &mut Context<Self>) {
        if self.off { return }
        let r = r.map(|r| self.from16(r.start)..self.from16(r.end)).or(self.marked.clone()).unwrap_or(self.sel.clone());
        self.text.replace_range(r.clone(), new); self.marked = (!new.is_empty()).then(|| r.start..r.start + new.len());
        let end = sel.map_or(new.len(), |s| new.char_indices().scan(0, |u, (i, c)| { let at = *u; *u += c.len_utf16(); Some((i, at)) }).find(|(_, u)| *u >= s.end).map_or(new.len(), |x| x.0));
        self.sel = r.start + end..r.start + end; self.back = false; cx.emit(InputEvent::Change); cx.notify()
    }
    fn bounds_for_range(&mut self, r: Range<usize>, b: Bounds<Pixels>, _: &mut Window, _: &mut Context<Self>) -> Option<Bounds<Pixels>> {
        let p = self.spot(self.from16(r.start)); let o = if self.multi { point(b.left() + p.x, b.top() + p.y - self.scroll) } else { point(b.left() + p.x - self.scroll, b.top()) }; Some(Bounds::new(o, size(px(2.), self.line_h)))
    }
    fn character_index_for_point(&mut self, p: Point<Pixels>, _: &mut Window, _: &mut Context<Self>) -> Option<usize> { Some(self.to16(self.hit(p))) }
}

struct Lines { input: Entity<Input> }
impl IntoElement for Lines { type Element = Self; fn into_element(self) -> Self { self } }
fn shape(i: &Input, width: Option<Pixels>, window: &mut Window) -> Vec<(usize, Pixels, WrappedLine)> {
    let st = window.text_style(); let empty = i.text.is_empty(); let text = if empty { i.hint.clone() } else { i.shown() };
    let run = TextRun { len: text.len(), font: st.font(), color: if empty { Hsla::from(rgba(0x9aa3abb0)) } else if i.off { st.color.opacity(0.5) } else { st.color }, background_color: None, underline: None, strikethrough: None };
    let runs = match i.marked.as_ref().filter(|_| !empty) { Some(m) => { let m = i.out(m.start)..i.out(m.end); vec![TextRun { len: m.start, ..run.clone() }, TextRun { len: m.len(), underline: Some(UnderlineStyle { color: Some(run.color), thickness: px(1.), wavy: false }), ..run.clone() }, TextRun { len: text.len() - m.end, ..run }] } None => vec![run] };
    let fs = st.font_size.to_pixels(window.rem_size()); let lh = window.line_height(); let (mut from, mut top) = (0, px(0.)); let mut out = vec![];
    for l in window.text_system().shape_text(text, fs, &runs, width.filter(|_| i.multi), None).unwrap_or_default() { let (n, h) = (l.len(), l.size(lh).height); out.push((from, top, l)); from += n + 1; top += h; }
    out
}
impl Element for Lines {
    type RequestLayoutState = (); type PrepaintState = Vec<(usize, Pixels, WrappedLine)>;
    fn id(&self) -> Option<ElementId> { None }
    fn source_location(&self) -> Option<&'static core::panic::Location<'static>> { None }
    fn request_layout(&mut self, _: Option<&GlobalElementId>, _: Option<&gpui::InspectorElementId>, window: &mut Window, cx: &mut App) -> (LayoutId, ()) {
        let mut st = Style::default(); st.size.width = relative(1.).into(); let lh = window.line_height();
        let i = self.input.read(cx); if !i.multi { st.size.height = lh.into(); return (window.request_layout(st, [], cx), ()) }
        let (input, (least, most)) = (self.input.clone(), i.rows);
        (window.request_measured_layout(st, move |known, space, window, cx| {
            let w = known.width.or(match space.width { gpui::AvailableSpace::Definite(w) => Some(w), _ => None }); let i = input.read(cx);
            let n = shape(i, w, window).iter().map(|l| l.2.wrap_boundaries().len() + 1).sum::<usize>().clamp(least, most); size(w.unwrap_or(px(100.)), lh * n as f32)
        }), ())
    }
    fn prepaint(&mut self, _: Option<&GlobalElementId>, _: Option<&gpui::InspectorElementId>, b: Bounds<Pixels>, _: &mut (), window: &mut Window, cx: &mut App) -> Self::PrepaintState {
        let i = self.input.read(cx); shape(i, Some(b.size.width), window)
    }
    fn paint(&mut self, _: Option<&GlobalElementId>, _: Option<&gpui::InspectorElementId>, b: Bounds<Pixels>, _: &mut (), lines: &mut Self::PrepaintState, window: &mut Window, cx: &mut App) {
        let lh = window.line_height(); let focus = self.input.read(cx).focus.clone(); window.handle_input(&focus, ElementInputHandler::new(b, self.input.clone()), cx);
        let lines = std::mem::take(lines); let empty = self.input.read(cx).text.is_empty();
        // Where the cursor is has to be known before it is known how far to scroll.
        let (scroll, cursor, spots, center) = self.input.update(cx, |i, _| {
            i.lines = lines; i.bounds = b; i.line_h = lh; let c = if empty { point(if i.center { b.size.width / 2. } else { px(0.) }, px(0.)) } else { i.spot(i.at()) };
            if i.multi { let all: Pixels = i.lines.last().map_or(lh, |l| l.1 + l.2.size(lh).height); if c.y < i.scroll { i.scroll = c.y } if c.y + lh > i.scroll + b.size.height { i.scroll = c.y + lh - b.size.height } i.scroll = i.scroll.min(all - b.size.height).max(px(0.)); }
            else { let w = i.lines.first().map_or(px(0.), |l| l.2.width()); if c.x < i.scroll { i.scroll = c.x } if c.x + px(2.) > i.scroll + b.size.width { i.scroll = c.x + px(2.) - b.size.width } i.scroll = i.scroll.min(w + px(2.) - b.size.width).max(px(0.)); }
            // The chosen part, one box per row it touches.
            let mut boxes = vec![]; if !i.sel.is_empty() && !empty { let (a, z) = (i.spot(i.sel.start), i.spot(i.sel.end)); let mut y = a.y; while y <= z.y { let x0 = if y == a.y { a.x } else { px(0.) }; let x1 = if y == z.y { z.x } else { b.size.width }; boxes.push(Bounds::new(point(x0, y), size((x1 - x0).max(px(3.)), lh))); y += lh; } }
            (i.scroll, c, boxes, i.center)
        });
        let i = self.input.read(cx); let (multi, sel, lit) = (i.multi, i.sel.is_empty(), i.lit); let off = if multi { point(px(0.), -scroll) } else { point(-scroll, px(0.)) }; let on = focus.is_focused(window);
        let draw: Vec<(Pixels, WrappedLine)> = i.lines.iter().map(|l| (l.1, l.2.clone())).collect();
        window.with_content_mask(Some(gpui::ContentMask { bounds: Bounds::new(b.origin - point(px(2.), px(2.)), b.size + size(px(4.), px(4.))) }), |window| {
            for s in spots { if on { window.paint_quad(fill(Bounds::new(b.origin + s.origin + off, s.size), rgba(0x4f97c866))) } }
            for (top, l) in &draw { let _ = l.paint(b.origin + off + point(px(0.), *top), lh, if center { TextAlign::Center } else { TextAlign::Left }, Some(b), window, cx); }
            if on && sel && lit { window.paint_quad(fill(Bounds::new(b.origin + cursor + off + point(px(0.), lh * 0.12), size(px(2.), lh * 0.76)), rgba(kit::BRIGHT))) }
        });
    }
}
impl Render for Input {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        if std::mem::take(&mut self.grab) { self.focus.focus(window) }
        // The cursor blinks only in the field that is written in.
        if self.focus.is_focused(window) { let (weak, focus) = (cx.weak_entity(), self.focus.clone()); window.use_keyed_state("blink", cx, move |window, cx| { cx.on_blur(&focus, window, { let w = weak.clone(); move |_, _, cx| { let _ = w.update(cx, |i, cx| { i.typing = false; cx.emit(InputEvent::Blur); cx.notify() }); } }).detach();
            cx.spawn(async move |_, cx| loop { cx.background_executor().timer(Duration::from_millis(530)).await; if weak.update(cx, |i, cx| { i.lit = !i.lit; cx.notify() }).is_err() { break } }) }); }
        gpui::div().w_full().key_context("Input").track_focus(&self.focus).cursor(CursorStyle::IBeam)
            .on_action(cx.listener(|i, _: &Backspace, _, cx| { let r = if i.sel.is_empty() { i.prev(i.at())..i.at() } else { i.sel.clone() }; i.put(r, "", cx) }))
            .on_action(cx.listener(|i, _: &Delete, _, cx| { let r = if i.sel.is_empty() { i.at()..i.next(i.at()) } else { i.sel.clone() }; i.put(r, "", cx) }))
            .on_action(cx.listener(|i, _: &BackWord, _, cx| { let r = if i.sel.is_empty() { i.word(i.at(), true)..i.at() } else { i.sel.clone() }; i.put(r, "", cx) }))
            .on_action(cx.listener(|i, _: &DeleteWord, _, cx| { let r = if i.sel.is_empty() { i.at()..i.word(i.at(), false) } else { i.sel.clone() }; i.put(r, "", cx) }))
            .on_action(cx.listener(|i, _: &Left, _, cx| { let to = if i.sel.is_empty() { i.prev(i.at()) } else { i.sel.start }; i.go(to, cx) }))
            .on_action(cx.listener(|i, _: &Right, _, cx| { let to = if i.sel.is_empty() { i.next(i.at()) } else { i.sel.end }; i.go(to, cx) }))
            .on_action(cx.listener(|i, _: &WordLeft, _, cx| i.go(i.word(i.at(), true), cx))).on_action(cx.listener(|i, _: &WordRight, _, cx| i.go(i.word(i.at(), false), cx)))
            .on_action(cx.listener(|i, _: &SelectLeft, _, cx| i.reach(i.prev(i.at()), cx))).on_action(cx.listener(|i, _: &SelectRight, _, cx| i.reach(i.next(i.at()), cx)))
            .on_action(cx.listener(|i, _: &SelectWordLeft, _, cx| i.reach(i.word(i.at(), true), cx))).on_action(cx.listener(|i, _: &SelectWordRight, _, cx| i.reach(i.word(i.at(), false), cx)))
            .on_action(cx.listener(|i, _: &Up, _, cx| { if i.multi && !i.text.is_empty() { i.go(i.step(false), cx) } else { cx.emit(InputEvent::Up) } })).on_action(cx.listener(|i, _: &Down, _, cx| if i.multi { i.go(i.step(true), cx) }))
            .on_action(cx.listener(|i, _: &SelectUp, _, cx| i.reach(if i.multi { i.step(false) } else { 0 }, cx))).on_action(cx.listener(|i, _: &SelectDown, _, cx| i.reach(if i.multi { i.step(true) } else { i.text.len() }, cx)))
            .on_action(cx.listener(|i, _: &Home, _, cx| i.go(i.text[..i.at()].rfind('\n').map_or(0, |x| x + 1), cx))).on_action(cx.listener(|i, _: &End, _, cx| i.go(i.text[i.at()..].find('\n').map_or(i.text.len(), |x| x + i.at()), cx)))
            .on_action(cx.listener(|i, _: &SelectHome, _, cx| i.reach(i.text[..i.at()].rfind('\n').map_or(0, |x| x + 1), cx))).on_action(cx.listener(|i, _: &SelectEnd, _, cx| i.reach(i.text[i.at()..].find('\n').map_or(i.text.len(), |x| x + i.at()), cx)))
            .on_action(cx.listener(|i, _: &SelectAll, _, cx| i.all(cx))).on_action(cx.listener(|i, _: &Paste, _, cx| i.paste(cx))).on_action(cx.listener(|i, _: &Copy, _, cx| i.copy(cx)))
            .on_action(cx.listener(|i, _: &Cut, _, cx| { if !i.secret { i.copy(cx); i.put(i.sel.clone(), "", cx) } }))
            .on_action(cx.listener(|i, _: &Undo, _, cx| i.back_to(false, cx))).on_action(cx.listener(|i, _: &Redo, _, cx| i.back_to(true, cx)))
            .on_action(cx.listener(|_, _: &Enter, _, cx| cx.emit(InputEvent::Submit)))
            .on_action(cx.listener(|i, _: &NewLine, _, cx| if i.multi { i.put(i.sel.clone(), "\n", cx) } else { cx.emit(InputEvent::Submit) }))
            .on_action(cx.listener(|_, _: &Escape, _, cx| { cx.emit(InputEvent::Escape); cx.propagate() }))
            .on_mouse_down(MouseButton::Left, cx.listener(|i, e: &MouseDownEvent, window, cx| {
                i.focus.focus(window); i.dragging = true; let at = i.hit(e.position);
                match e.click_count { 1 if e.modifiers.shift => i.reach(at, cx), 1 => i.go(at, cx), 2 => { i.sel = i.word(i.next(at), true)..i.word(at, false).max(at); let t = i.text[i.sel.clone()].trim_end().len(); i.sel.end = i.sel.start + t; i.back = false; i.dragging = false; cx.notify() } _ => { i.dragging = false; i.all(cx) } }
                cx.stop_propagation();
            }))
            .on_mouse_up(MouseButton::Left, cx.listener(|i, _, _, _| i.dragging = false)).on_mouse_up_out(MouseButton::Left, cx.listener(|i, _, _, _| i.dragging = false))
            .on_mouse_move(cx.listener(|i, e: &MouseMoveEvent, _, cx| if i.dragging { let at = i.hit(e.position); i.reach(at, cx) }))
            .child(Lines { input: cx.entity() })
    }
}
