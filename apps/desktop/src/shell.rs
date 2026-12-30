//! The window: which page is open, the dock beside it, and everything that opens over it (dialogs, menus, messages).
use std::{rc::Rc, time::{Duration, Instant}};

use gpui::{
    Animation, AnimationExt as _, AnyElement, AnyView, AnyWindowHandle, App, Bounds, Context, Entity, FocusHandle, FontWeight, Global, KeyDownEvent, MouseButton, Pixels, Point, SharedString, WeakEntity, Window,
    anchored, deferred, div, ease_out_quint, point, prelude::*, px, relative, size,
};
use serde_json::{Value, json};

use crate::{friends, i18n::{self, loc, tt}, input::{Input, InputEvent}, kit::{Later as _, *}, lend::Lend, net::{self, J as _, net}, room::Room, views};

#[derive(Clone, PartialEq, Debug)]
pub enum Route { Opening, Offline, Login, Register, Terms, Verify, Home, Discover, Settings(String), Invite(String), Room(String) }
/// What several pages show: who is signed in, what the admin allows, the plan, the rooms and the friends.
#[derive(Default)]
pub struct Data { pub me: Value, pub cfg: Value, pub billing: Value, pub rooms: Option<Vec<Value>>, pub friends: Option<Value> }
impl Global for Data {}
pub fn data(cx: &App) -> &Data { cx.global::<Data>() }
pub fn me_id(cx: &App) -> String { data(cx).me.s("id").into() }
pub fn feature(cx: &App, k: &str) -> bool { data(cx).cfg["features"][k].as_bool() != Some(false) }

struct Ui { shell: WeakEntity<Shell>, window: AnyWindowHandle, lend: Entity<Lend> }
impl Global for Ui {}
fn with(cx: &mut App, f: impl FnOnce(&mut Shell, &mut Context<Shell>) + 'static) {
    // Later, because the caller may be the shell itself or something it is drawing.
    cx.defer(move |cx| { let s = cx.global::<Ui>().shell.clone(); let _ = s.update(cx, |s, cx| { f(s, cx); cx.notify() }); });
}
pub fn in_window(cx: &mut App, f: impl FnOnce(&mut Window, &mut App) + 'static) { cx.defer(move |cx| { let w = cx.global::<Ui>().window; let _ = w.update(cx, |_, w, cx| f(w, cx)); }) }
pub fn lender(cx: &App) -> Entity<Lend> { cx.global::<Ui>().lend.clone() }
pub fn go(r: Route, cx: &mut App) { with(cx, move |s, cx| s.go(r, cx)) }
pub fn room(cx: &App) -> Option<Entity<Room>> { cx.global::<Ui>().shell.upgrade()?.read(cx).room.clone() }
pub fn room_id(cx: &App) -> Option<String> { room(cx).map(|r| r.read(cx).id.clone()) }
pub fn leave_room(cx: &mut App) { with(cx, |s, cx| s.leave(cx)) }

// ---- messages ----
#[derive(Clone, Copy, PartialEq)]
pub enum Say { Plain, Good, Bad, Warn, Busy }
type Act = Rc<dyn Fn(&mut Window, &mut App)>;
struct Toast { id: SharedString, kind: Say, text: SharedString, more: Option<SharedString>, act: Option<(SharedString, Act)>, no: Option<(SharedString, Act)>, until: Instant, born: usize }
pub fn toast(kind: Say, text: impl Into<SharedString>, cx: &mut App) { let text = text.into(); toast_as(text.clone(), kind, text, None, 4., None, cx) }
/// With a name, so a newer message with the same name takes the place of the older one.
pub fn toast_as(id: impl Into<SharedString>, kind: Say, text: impl Into<SharedString>, more: Option<SharedString>, secs: f32, act: Option<(SharedString, Act)>, cx: &mut App) { toast_two(id, kind, text, more, secs, act, None, cx) }
/// One that asks something: yes and no.
#[allow(clippy::too_many_arguments)]
pub fn toast_two(id: impl Into<SharedString>, kind: Say, text: impl Into<SharedString>, more: Option<SharedString>, secs: f32, act: Option<(SharedString, Act)>, no: Option<(SharedString, Act)>, cx: &mut App) {
    let (id, text) = (id.into(), text.into());
    with(cx, move |s, cx| { s.count += 1; let born = s.toasts.iter().find(|x| x.id == id).map_or(s.count, |x| x.born); s.toasts.retain(|x| x.id != id); s.toasts.push(Toast { id, kind, text, more, act, no, until: Instant::now() + Duration::from_secs_f32(secs), born }); if s.toasts.len() > 3 { s.toasts.remove(0); }
        cx.later(gpui::Timer::after(Duration::from_secs_f32(secs + 0.05)), |s, _, _| s.toasts.retain(|t| t.until > Instant::now())); })
}
pub fn untoast(id: impl Into<SharedString>, cx: &mut App) { let id = id.into(); with(cx, move |s, _| s.toasts.retain(|x| x.id != id)) }
pub fn oops(e: &net::Bad, cx: &mut App) { toast(Say::Bad, e.msg.clone(), cx) }

// ---- menus and small windows beside something ----
#[derive(Clone)]
pub struct Item { sub: Vec<Item>, icon: Option<&'static str>, label: SharedString, note: Option<(SharedString, gpui::Hsla)>, on: Option<Act>, danger: bool, ticked: Option<bool>, dot: Option<bool>, locked: bool, kind: u8 }
impl Item {
    pub fn new(icon: Option<&'static str>, label: impl Into<SharedString>, on: impl Fn(&mut Window, &mut App) + 'static) -> Self { Self { sub: vec![], icon, label: label.into(), note: None, on: Some(Rc::new(on)), danger: false, ticked: None, dot: None, locked: false, kind: 0 } }
    pub fn sep() -> Self { Self { sub: vec![], icon: None, label: "".into(), note: None, on: None, danger: false, ticked: None, dot: None, locked: false, kind: 1 } }
    pub fn head(s: impl Into<SharedString>) -> Self { Self { label: s.into(), kind: 2, ..Self::sep() } }
    /// A line that opens more choices beside it.
    pub fn more(icon: Option<&'static str>, label: impl Into<SharedString>, sub: Vec<Item>) -> Self { Self { sub, ..Self::new(icon, label, |_, _| {}) } }
    pub fn danger(mut self) -> Self { self.danger = true; self }
    pub fn tick(mut self, on: bool) -> Self { self.ticked = Some(on); self }
    /// A dot before the words, lit for the one in use.
    pub fn dot(mut self, on: bool) -> Self { self.dot = Some(on); self }
    pub fn lock(mut self, on: bool) -> Self { self.locked = on; self }
    pub fn note(mut self, s: impl Into<SharedString>, c: gpui::Hsla) -> Self { self.note = Some((s.into(), c)); self }
    /// Shown but not to be chosen.
    pub fn off(mut self, off: bool) -> Self { if off { self.on = None } self }
}
#[derive(Clone, Copy, PartialEq)]
pub enum Side { Below, Left, Right, Above, AboveStart, AboveEnd }
/// How a list of choices looks: a plain menu, the list behind a field, or the roomier one of the account.
#[derive(Clone, Copy, PartialEq)]
pub enum Look { Menu, Select, Room, Bare }
enum Inside { Items(Vec<Item>), View(AnyView) }
struct Pop { at: Bounds<Pixels>, side: Side, look: Look, width: f32, inside: Inside, id: usize, scroll: gpui::ScrollHandle, open: Option<(usize, Bounds<Pixels>)>, soft: Option<Rc<std::cell::Cell<Bounds<Pixels>>>>, away: Option<Instant> }
pub fn menu_at(at: Bounds<Pixels>, side: Side, width: f32, items: Vec<Item>, cx: &mut App) { menu_as(at, side, width, Look::Menu, items, cx) }
pub fn menu_as(at: Bounds<Pixels>, side: Side, width: f32, look: Look, items: Vec<Item>, cx: &mut App) { with(cx, move |s, _| { s.count += 1; s.tip = None; s.pop = Some(Pop { at, side, look, width, inside: Inside::Items(items), id: s.count, scroll: Default::default(), open: None, soft: None, away: None }) }) }
/// Where the mouse is, for a menu of the right button.
pub fn spot(p: Point<Pixels>) -> Bounds<Pixels> { Bounds::new(p, size(px(0.), px(0.))) }
pub fn pop(at: Bounds<Pixels>, side: Side, width: f32, view: AnyView, cx: &mut App) { pop_as(at, side, width, Look::Menu, view, cx) }
/// `Look::Bare`: the view brings its own plate.
pub fn pop_as(at: Bounds<Pixels>, side: Side, width: f32, look: Look, view: AnyView, cx: &mut App) { with(cx, move |s, _| { s.count += 1; s.tip = None; s.pop = Some(Pop { at, side, look, width, inside: Inside::View(view), id: s.count, scroll: Default::default(), open: None, soft: None, away: None }) }) }
/// Beside what the mouse rests on: it takes nothing from what is under it and goes when the mouse leaves both.
pub fn hover_card(at: Bounds<Pixels>, side: Side, width: f32, view: AnyView, cx: &mut App) { with(cx, move |s, cx| {
    if s.pop.as_ref().is_some_and(|p| p.soft.is_none()) || s.dialogs.iter().any(|d| !d.leaving) { return }
    s.count += 1; s.tip = None; let id = s.count; s.pop = Some(Pop { at, side, look: Look::Bare, width, inside: Inside::View(view), id, scroll: Default::default(), open: None, soft: Some(Default::default()), away: None });
    cx.every(80, move |s, cx| { let Some(p) = s.pop.as_ref().filter(|p| p.id == id) else { return false }; if p.away.is_some_and(|t| t.elapsed().as_millis() > 220) { s.pop = None; cx.notify(); return false } true });
}) }
pub fn unpop(cx: &mut App) { with(cx, |s, _| s.pop = None) }
/// Whether something is open over the page.
pub fn busy(cx: &App) -> bool { cx.global::<Ui>().shell.upgrade().is_some_and(|s| { let s = s.read(cx); s.pop.as_ref().is_some_and(|p| p.soft.is_none()) || s.dialogs.iter().any(|d| !d.leaving) }) }
struct Tip { at: Bounds<Pixels>, side: Side, text: SharedString, since: Instant }
/// The words beside what the mouse rests on. They wait a moment, unless others were showing just now.
pub fn tip(t: Option<(Bounds<Pixels>, Side, SharedString)>, cx: &mut App) {
    with(cx, move |s, cx| { let Some((at, side, text)) = t else { if s.tip.as_ref().is_some_and(|t| t.since <= Instant::now()) { s.tipped = Instant::now() } s.tip = None; return };
        let wait = if s.tipped.elapsed().as_millis() < 400 { 0 } else if side == Side::Above { 450 } else { 150 }; s.tip = Some(Tip { at, side, text, since: Instant::now() + Duration::from_millis(wait) }); cx.later(gpui::Timer::after(Duration::from_millis(wait + 5)), |_, _, _| {}); })
}

// ---- dialogs ----
struct Dialog { id: usize, right: bool, title: SharedString, more: Option<SharedString>, width: f32, view: AnyView, on_close: Option<Box<dyn FnOnce(&mut App)>>, leaving: bool, scroll: gpui::ScrollHandle }
pub fn dialog(title: impl Into<SharedString>, more: Option<String>, width: f32, view: AnyView, cx: &mut App) { dialog_then(title, more, width, view, |_| {}, cx) }
pub fn dialog_then(title: impl Into<SharedString>, more: Option<String>, width: f32, view: AnyView, closed: impl FnOnce(&mut App) + 'static, cx: &mut App) {
    let title = title.into(); with(cx, move |s, _| { s.count += 1; s.pop = None; s.tip = None; s.dialogs.push(Dialog { id: s.count, right: false, title, more: more.map(Into::into), width, view, on_close: Some(Box::new(closed)), leaving: false, scroll: Default::default() }) })
}
/// A panel that slides in from the right edge and takes the window's whole height.
pub fn drawer(width: f32, view: AnyView, cx: &mut App) { with(cx, move |s, _| { s.count += 1; s.pop = None; s.tip = None; s.dialogs.push(Dialog { id: s.count, right: true, title: "".into(), more: None, width, view, on_close: None, leaving: false, scroll: Default::default() }) }) }
/// Closes the one on top.
pub fn close(cx: &mut App) { with(cx, |s, cx| s.close_top(cx)) }
pub fn retitle(title: impl Into<SharedString>, more: Option<String>, cx: &mut App) { let title = title.into(); with(cx, move |s, _| if let Some(d) = s.dialogs.last_mut() { d.title = title; d.more = more.map(Into::into) }) }

struct Ask { input: Option<(Entity<Input>, String, bool)>, yes: SharedString, danger: bool, then: Option<Box<dyn FnOnce(String, &mut App)>>, focus: FocusHandle }
impl Ask {
    fn done(&mut self, cx: &mut Context<Self>) {
        let v = self.input.as_ref().map(|i| i.0.read(cx).text().to_string()).unwrap_or_default(); if self.input.as_ref().is_some_and(|i| !i.2) && v.is_empty() { return }
        if let Some(f) = self.then.take() { close(cx); cx.defer(move |cx| f(v, cx)) }
    }
}
impl Render for Ask {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        if self.input.is_none() && !self.focus.contains_focused(window, cx) { window.focus(&self.focus) }
        col(16.).track_focus(&self.focus).on_key_down(cx.listener(|a, e: &KeyDownEvent, _, cx| if e.keystroke.key == "enter" && a.input.is_none() { a.done(cx) }))
            .children(self.input.as_ref().map(|(i, l, _)| col(6.).child(div().text_size(px(14.)).line_height(px(20.)).text_color(c(MUTED)).child(l.clone())).child(lit(field(i), i, window, cx))))
            .child(line(8.).justify_end().child(btn("no", tt("common.cancel"), V::Ghost).on_click(|_, _, cx| close(cx))).child(btn("yes", self.yes.clone(), if self.danger { V::Danger } else { V::Primary }).on_click(cx.listener(|a, _, _, cx| a.done(cx)))))
    }
}
/// "Are you sure?" with its own words on the button.
pub fn confirm(title: impl Into<SharedString>, more: Option<String>, yes: impl Into<SharedString>, danger: bool, then: impl FnOnce(&mut App) + 'static, cx: &mut App) {
    let yes = yes.into(); let v = cx.new(|cx| Ask { input: None, yes, danger, then: Some(Box::new(move |_, cx| then(cx))), focus: cx.focus_handle() }); dialog(title, more, 460., v.into(), cx)
}
/// One question with a field. `empty`: an empty answer is an answer too.
pub fn ask(title: impl Into<SharedString>, more: Option<String>, yes: impl Into<SharedString>, label: String, secret: bool, empty: bool, now: &str, then: impl FnOnce(String, &mut App) + 'static, cx: &mut App) { ask_as(title, more, yes, label, secret, empty, now, false, then, cx) }
#[allow(clippy::too_many_arguments)]
pub fn ask_as(title: impl Into<SharedString>, more: Option<String>, yes: impl Into<SharedString>, label: String, secret: bool, empty: bool, now: &str, danger: bool, then: impl FnOnce(String, &mut App) + 'static, cx: &mut App) {
    let yes = yes.into(); let input = cx.new(|cx| { let i = Input::new("", cx).most(128).with(now).grab(); if secret { i.secret() } else { i } });
    let v = cx.new(|cx| { cx.subscribe(&input, |a: &mut Ask, _, e, cx| if matches!(e, InputEvent::Submit) { a.done(cx) }).detach(); Ask { input: Some((input, label, empty)), yes, danger, then: Some(Box::new(then)), focus: cx.focus_handle() } }); dialog(title, more, 460., v.into(), cx)
}

pub struct Shell {
    pub route: Route, view: Option<AnyView>, pub room: Option<Entity<Room>>, next: Option<Route>, dialogs: Vec<Dialog>, pop: Option<Pop>, tip: Option<Tip>, tipped: Instant, slide: i8, toasts: Vec<Toast>, count: usize, focus: FocusHandle, scroll: gpui::ScrollHandle, polls: usize, held: bool,
    #[cfg(windows)] tray: Option<crate::tray::Tray>, #[cfg(windows)] resume: Option<String>,
}
impl Shell {
    pub fn new(hidden: bool, window: &mut Window, cx: &mut Context<Self>) -> Self {
        let lend = cx.new(Lend::new); cx.set_global(Data::default()); cx.set_global(Ui { shell: cx.weak_entity(), window: window.window_handle(), lend: lend.clone() });
        #[cfg(windows)] let tray = Self::tray(hidden, window, cx);
        #[cfg(not(windows))] let _ = hidden;
        crate::update::start(cx); cx.observe(&crate::update::here(cx), |_, _, cx| cx.notify()).detach();
        cx.observe(&lend, |s, _, cx| { s.tell_tray(cx); cx.notify() }).detach();
        // A sign-in that ended elsewhere (the site, a new password) is noticed by whichever call comes next.
        let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel(); net().on_refused(tx);
        cx.spawn(async move |this, cx| while let Some(mut verify) = rx.recv().await { while let Ok(v) = rx.try_recv() { verify |= v }
            if verify { if this.update(cx, |s: &mut Self, cx| s.unverified(cx)).is_err() { break } continue } let r = net::get("/auth/get-session").await; if matches!(r, Ok(ref v) if v["user"].is_null()) && this.update(cx, |s: &mut Self, cx| if !data(cx).me.is_null() { s.gone(cx); toast(Say::Warn, tt("desktop.you_were_signed_out"), cx) }).is_err() { break } }).detach();
        window.on_window_should_close(cx, { let me = cx.weak_entity(); move |window, cx| me.update(cx, |s, cx| s.closing(window, cx)).unwrap_or(true) });
        // A field that goes away with the keyboard hands it back here, so Escape and Tab go on working.
        cx.on_focus_lost(window, |s, w, _| w.focus(&s.focus)).detach();
        let mut s = Self { route: Route::Opening, view: None, room: None, next: None, dialogs: vec![], pop: None, tip: None, tipped: Instant::now(), slide: 0, toasts: vec![], count: 0, focus: cx.focus_handle(), scroll: Default::default(), polls: 0, held: false, #[cfg(windows)] tray, #[cfg(windows)] resume: if hidden { crate::tray::kept_room() } else { None } };
        s.start(cx); s
    }
    /// Who is signed in, asked with the kept session.
    fn start(&mut self, cx: &mut Context<Self>) {
        self.fresh_words(cx); cx.later(net::get("/oilang/locales"), |s, r, cx| if let Ok(v) = r && i18n::keep_languages(v.a("data")) { s.respoken(cx) }); cx.later(net::get("/config"), |_, r, cx| if let Ok(c) = r { cx.global_mut::<Data>().cfg = c; cx.refresh_windows() });
        if !net().signed_in() { return self.go(Route::Login, cx) }
        self.go(Route::Opening, cx);
        cx.later(net::get("/auth/get-session"), |s, r, cx| match r { Ok(v) if v["user"].is_object() => s.known(v["user"].clone(), cx), Ok(_) => { net().forget(); s.go(Route::Login, cx) } Err(e) if e.status == 401 => { net().forget(); s.go(Route::Login, cx) } Err(_) => s.go(Route::Offline, cx) });
    }
    /// Once per sign-in and language: the server learns the language for emails.
    fn tell_language(&mut self, cx: &mut Context<Self>) {
        let l = if i18n::turkish() { "tr" } else { "en" }; let mark = format!("{}:{l}", me_id(cx)); if mark.starts_with(':') || crate::prefs::get("lang:told").as_str() == Some(&mark) { return }
        cx.later(net::send("PUT", "/me/preferences", Some(json!({ "locale": l }))), move |_, r, _| if r.is_ok() { crate::prefs::set("lang:told", mark) });
    }
    /// The words admins changed, for this language; used at once and kept for the next start.
    fn fresh_words(&mut self, cx: &mut Context<Self>) { let l = i18n::locale(); cx.later(net::get(format!("/oilang/translations/{l}")), move |_, r, cx| if let Ok(v) = r && v.on("success") { i18n::keep_words(&l, &v["data"]); cx.refresh_windows() }); }
    /// The language has changed: the page, the tray and the server are told.
    fn respoken(&mut self, cx: &mut Context<Self>) {
        self.tell_language(cx);
        #[cfg(windows)] if let Some(t) = &self.tray { t.words(&t_open(), &t_stop(), &t_quit()) }
        let r = match &self.route { Route::Settings(_) => Route::Settings(views::settings::here()), r => r.clone() }; self.go(r, cx); self.tell_tray(cx); cx.refresh_windows();
    }
    fn known(&mut self, user: Value, cx: &mut Context<Self>) {
        cx.global_mut::<Data>().me = user;
        cx.later(net::get("/me/terms"), |s, r, cx| if matches!(r, Ok(ref v) if v["verify"] == true) { s.held = true; s.go(Route::Verify, cx) } else if matches!(r, Ok(ref v) if v["accepted"] == false) { s.go(Route::Terms, cx) } else { s.inside(cx) });
    }
    /// Signed in and the terms accepted: open what was asked for, and keep the lists fresh.
    fn inside(&mut self, cx: &mut Context<Self>) {
        // So this computer shows among the account's devices and can be signed out from the site.
        net().rt.spawn(async { net::tunnel_token(false).await }); self.tell_language(cx);
        self.held = false; let next = self.next.take().unwrap_or(Route::Home); self.go(next, cx); self.polls += 1; let mine = self.polls; let mut n = 0;
        let mut look = move |s: &mut Self, cx: &mut Context<Self>| {
            if s.polls != mine || data(cx).me.is_null() { return false }
            if n % 4 == 0 { friends::refresh(cx) } if n % 3 == 0 { s.load_rooms(cx) } if n % 24 == 0 { refresh_billing(cx) }
            if n % 24 == 12 { cx.later(net::get("/config"), |_, r, cx| if let Ok(c) = r { cx.global_mut::<Data>().cfg = c; cx.refresh_windows() }); }
            n += 1; true
        };
        look(self, cx); cx.every(5000, look);
    }
    fn load_rooms(&mut self, cx: &mut Context<Self>) { cx.later(net::get("/rooms"), |s, r, cx| if let Ok(Value::Array(a)) = r { let old = cx.global_mut::<Data>().rooms.replace(a); cx.defer(move |cx| crate::tell::look(old, cx)); s.resume(cx); s.tell_tray(cx); cx.refresh_windows() }); }
    /// A confirmed address is required from now on, and this account has none: out of the room, to the page that says so.
    fn unverified(&mut self, cx: &mut Context<Self>) {
        if matches!(self.route, Route::Verify) || data(cx).me.is_null() { return } self.polls += 1; self.held = false; self.leave(cx); self.held = true;
        if !matches!(self.route, Route::Settings(_)) { self.go(Route::Verify, cx) }  // the account's own pages stay open
    }
    #[cfg(not(windows))] fn resume(&mut self, _: &mut Context<Self>) {}
    /// Started with the computer: the room that was using this connection goes on using it.
    #[cfg(windows)]
    fn resume(&mut self, cx: &mut Context<Self>) { if let Some(id) = self.resume.take() && data(cx).rooms.iter().flatten().any(|r| r.s("id") == id && r.s("visibility") == "private" && r.s("role") == "owner") { lender(cx).update(cx, |l, cx| if l.lent.is_none() { l.lend(id, cx) }) } }
    /// Nobody is signed in any more.
    fn gone(&mut self, cx: &mut Context<Self>) {
        crate::tell::forget(cx); self.leave(cx); lender(cx).update(cx, |l, cx| l.stop(cx)); net().forget(); let cfg = std::mem::take(&mut cx.global_mut::<Data>().cfg); cx.set_global(Data { cfg, ..Data::default() });
        self.dialogs.clear(); self.pop = None; self.polls += 1; self.held = false; self.go(Route::Login, cx);
    }
    pub fn leave(&mut self, cx: &mut Context<Self>) { if let Some(r) = self.room.take() { r.update(cx, |r, cx| r.leave(cx)); if matches!(self.route, Route::Room(_)) { self.go(Route::Home, cx) } } }
    pub fn go(&mut self, r: Route, cx: &mut Context<Self>) {
        // Held at the door: leaving the account pages asks there again first.
        if self.held && matches!(r, Route::Home | Route::Discover | Route::Room(_) | Route::Invite(_)) { self.next = Some(r); let me = data(cx).me.clone(); return self.known(me, cx) }
        // A page comes in from the side of its place in the menu.
        let place = |r: &Route| match r { Route::Home => 0, Route::Discover => 1, Route::Settings(_) => 2, _ => -1 }; let (a, b) = (place(&r), place(&self.route)); self.slide = if a < 0 || b < 0 || a == b { 0 } else if a > b { 1 } else { -1 };
        self.pop = None; self.tip = None; let same = std::mem::discriminant(&r) == std::mem::discriminant(&self.route) && !matches!(r, Route::Invite(_));
        self.scroll = Default::default();
        match &r {
            Route::Room(id) => { if self.room.as_ref().is_none_or(|x| x.read(cx).id != *id) { if let Some(old) = self.room.take() { old.update(cx, |r, cx| r.leave(cx)) } self.room = Some(cx.new(|cx| Room::new(id.clone(), cx))); } self.view = None; }
            Route::Opening | Route::Offline => self.view = None,
            Route::Login | Route::Register if same && self.view.is_some() => {}
            Route::Login => self.view = Some(cx.new(|cx| views::auth::Auth::new(views::auth::Mode::Login, cx)).into()), Route::Register => self.view = Some(cx.new(|cx| views::auth::Auth::new(views::auth::Mode::Register, cx)).into()),
            Route::Verify => self.view = Some(cx.new(views::auth::Verify::new).into()), Route::Terms => self.view = Some(cx.new(views::auth::Terms::new).into()), Route::Home => self.view = Some(cx.new(views::home::Home::new).into()), Route::Discover => self.view = Some(cx.new(views::discover::Discover::new).into()),
            Route::Settings(p) => self.view = Some(cx.new(|cx| views::settings::Settings::new(p.clone(), cx)).into()), Route::Invite(c) => self.view = Some(cx.new(|cx| views::invite::Invite::new(c.clone(), cx)).into()),
        }
        self.route = r; let inside = matches!(self.route, Route::Room(_)); if let Some(r) = &self.room { r.update(cx, |r, cx| r.shown(inside, cx)) }
        in_window(cx, |w, _| w.blur()); cx.notify();
    }
    fn close_top(&mut self, cx: &mut Context<Self>) {
        let Some(d) = self.dialogs.iter_mut().rev().find(|d| !d.leaving) else { return }; d.leaving = true; let id = d.id; if let Some(f) = d.on_close.take() { cx.defer(f) }
        in_window(cx, |w, _| w.blur()); cx.later(gpui::Timer::after(Duration::from_millis(140)), move |s, _, _| s.dialogs.retain(|d| d.id != id));
    }

    // ---- the icon beside the clock, and what closing the window does ----
    #[cfg(windows)]
    fn tray(hidden: bool, window: &mut Window, cx: &mut Context<Self>) -> Option<crate::tray::Tray> {
        use crate::tray::{Ask, Tray, Win}; let (tx, mut asks) = tokio::sync::mpsc::unbounded_channel();
        let tray = Tray::new(tx, &t_open(), &t_stop(), &t_quit(), "Open Party")?; let win = Win::of(window)?; if hidden { win.hide() }
        cx.spawn(async move |this, cx| while let Some(a) = asks.recv().await { if this.update(cx, |s, cx| match a { Ask::Show => win.show(), Ask::Stop => lender(cx).update(cx, |l, cx| l.stop(cx)), Ask::Quit => s.quit(cx) }).is_err() { break } }).detach();
        Some(tray)
    }
    /// It hides while a room uses this connection, the app starts with the computer or notifications are on, and ends the app otherwise.
    fn closing(&mut self, window: &mut Window, cx: &mut Context<Self>) -> bool {
        #[cfg(windows)] { let l = lender(cx); let stay = { let l = l.read(cx); l.lent.is_some() || l.auto } || crate::tell::wants(cx).is_some(); if stay && let Some(w) = crate::tray::Win::of(window) { self.leave(cx); w.hide(); return false } }
        let _ = window; if let Some(r) = self.room.take() { r.update(cx, |r, cx| r.leave(cx)) } true
    }
    #[cfg(not(windows))] fn tell_tray(&self, _: &mut Context<Self>) {}
    #[cfg(windows)]
    fn tell_tray(&self, cx: &mut Context<Self>) {
        let Some(tr) = &self.tray else { return }; let l = lender(cx);
        let words = l.read(cx).lent.as_ref().map(|(id, _)| { let name = data(cx).rooms.iter().flatten().find(|r| r.s("id") == id).map_or("…", |r| r.s("name")); i18n::tf("desktop.is_using_your_internet", &[&name]) });
        tr.say(words.as_deref());
    }
    /// The room goes back to Tor before the app is gone.
    fn quit(&mut self, cx: &mut Context<Self>) {
        #[cfg(windows)] { self.tray = None; } let lent = lender(cx).read(cx).lent.is_some(); if let Some(r) = self.room.take() { r.update(cx, |r, cx| r.leave(cx)) } if !lent { return cx.quit() }
        lender(cx).update(cx, |l, cx| l.pause(cx)); cx.spawn(async move |_, cx| { cx.background_executor().timer(Duration::from_millis(1200)).await; let _ = cx.update(|cx| cx.quit()); }).detach();
    }

    // ---- drawing ----
    fn dock(&self, bar: f32, cx: &mut Context<Self>) -> AnyElement {
        let room = matches!(self.route, Route::Room(_)); let sep = || div().my(px(8.)).h(px(1.)).w(px(28.)).flex_none().bg(wh(0.06));
        let tile = |id: &'static str, icon: &'static str, tip: String, on: bool| div().id(id).relative().flex_none().size(px(40.)).rounded(px(14.)).flex().items_center().justify_center().cursor_pointer().group(id).tip_at(Side::Right, tip).tab_index(0).when(by_keys(), |d| d.focus(|d| d.bg(wh(0.16))))
            .map(|d| if on { d.bg(wh(1.)) } else { d.hover(|d| d.bg(wh(0.06))) }).child(ic(icon, 22.).text_color(if on { c(INK) } else { c(MUTED) }).when(!on, |s| s.group_hover(id, |s| s.text_color(c(FG)))));
        let here = self.room.as_ref().map(|r| r.read(cx).id.clone()); let now = if let Route::Room(id) = &self.route { Some(id.clone()) } else { None };
        let mut rooms: Vec<Value> = data(cx).rooms.clone().unwrap_or_default(); rooms.sort_by_key(|r| (here.as_deref() != Some(r.s("id")), -(r.n("pinnedAt") as i64), !r.on("live"))); rooms.truncate(12);
        let waiting = data(cx).friends.as_ref().map_or(0, |f| f.a("incoming").len());
        // The window's bar carries the birds where it is ours.
        div().flex_none().w(px(66.)).h_full().pb(px(18.)).pt(px(if bar > 0. { bar + 8. } else { 18. })).pl(px(6.)).flex().flex_col().items_center()
            .when(!crate::bar::OURS, |d| d.child(div().id("home-birds").flex_none().size(px(40.)).flex().items_center().justify_center().cursor_pointer().tip_at(Side::Right, tt("common.rooms")).child(birds(36.)).on_click(|_, _, cx| go(Route::Home, cx))).child(sep()))
            .child(col(6.).items_center()
                .child(tile("rooms", if self.route == Route::Home || room { "ph-house-fill" } else { "ph-house" }, tt("common.rooms"), self.route == Route::Home).on_click(|_, _, cx| go(Route::Home, cx)))
                .child(tile("discover", if self.route == Route::Discover || room { "ph-compass-fill" } else { "ph-compass" }, tt("common.discover"), self.route == Route::Discover).on_click(|_, _, cx| go(Route::Discover, cx)))
                .when(!room, |d| d.child(tile("settings", if matches!(self.route, Route::Settings(_)) { "ph-gear-six-fill" } else { "ph-gear-six" }, tt("common.account"), matches!(self.route, Route::Settings(_))).on_click(|_, _, cx| go(Route::Settings(String::new()), cx)))
                    .child(tile("friends", "ph-users-three", tt("common.friends"), false).when(waiting > 0, |d| d.child(badge(waiting))).on_click(|_, _, cx| friends::drawer(cx)))))
            .child(sep())
            .child(col(6.).id("dock-rooms").w_full().flex_1().min_h_0().items_center().overflow_y_scroll().py(px(2.))
                .children(rooms.into_iter().map(|r| { let id = r.s("id").to_string(); let active = now.as_deref() == Some(&id); let inside = here.as_deref() == Some(&id); let name = r.s("name").to_string(); let live = r.on("live");
                    let tip = if inside { i18n::tf("common.youre_here", &[&name]) } else if live { i18n::tf("common.live_2", &[&name]) } else { name.clone() };
                    div().id(SharedString::from(id.clone())).relative().flex_none().size(px(40.)).rounded(px(14.)).flex().items_center().justify_center().cursor_pointer().text_size(px(15.)).font_weight(FontWeight::SEMIBOLD).tip_at(Side::Right, tip)
                        .map(|d| if active { d.bg(wh(1.)).text_color(c(INK)) } else if inside { d.bg(wh(0.14)) } else { d.bg(wh(0.05)).text_color(c(MUTED)).hover(|d| d.bg(wh(0.1)).text_color(c(FG))) })
                        .child(first(&name)).when(live, |d| d.child(div().absolute().bottom(px(-2.)).right(px(-2.)).size(px(12.)).rounded_full().border_2().border_color(c(BG)).bg(c(GREEN)))).on_click(move |_, _, cx| go(Route::Room(id.clone()), cx)) }))
                .child(div().id("new-room").flex_none().size(px(40.)).rounded(px(14.)).flex().items_center().justify_center().cursor_pointer().hover(|d| d.bg(wh(0.06))).tip_at(Side::Right, tt("common.new_room")).child(ic("add-01", 19.).text_color(c(MUTED))).on_click(|_, _, cx| views::create::open(cx))))
            .when_some(self.room.clone().filter(|_| room), |d, r| d.child(sep()).child(r.update(cx, |r, cx| r.dock(cx))))
            .children(crate::update::here(cx).read(cx).new.as_ref().map(|n| div().id("update").relative().mt(px(8.)).flex_none().size(px(40.)).rounded(px(14.)).flex().items_center().justify_center().cursor_pointer().bg(ca(BRAND, 0.16)).hover(|d| d.bg(ca(BRAND, 0.3))).tip_at(Side::Right, i18n::tf("desktop.update.ready_title", &[&n.version]))
                .child(ic("download-04", 20.).text_color(c(BRAND))).on_click(|_, _, cx| crate::update::open(cx)).with_animation("update-in", Animation::new(Duration::from_millis(500)).with_easing(gpui::ease_out_quint()), |d, v| d.opacity(v).top(px(14. * (1. - v))))))
            .child(self.account(cx)).into_any_element()
    }
    fn account(&self, cx: &mut Context<Self>) -> AnyElement {
        let me = data(cx).me.clone(); let at = Rc::new(std::cell::Cell::new(Bounds::default())); let a = at.clone(); let mark = gpui::canvas(move |b, _, _| a.set(b), |_, _, _, _| {}).absolute().top_0().left_0().size_full();
        div().id("account").relative().mt(px(8.)).flex_none().size(px(44.)).rounded(px(16.)).flex().items_center().justify_center().cursor_pointer().hover(|d| d.bg(ca(FG, 0.05))).child(mark).child(avatar(me.opt("image"), me.s("name"), 36., None, cx))
            .on_click(move |_, _, cx| {
                let mut l = vec![Item::new(Some("settings-02"), tt("common.account_settings"), |_, cx| go(Route::Settings(String::new()), cx))];
                l.push(Item::sep()); l.push(Item::new(Some("logout-03"), tt("common.sign_out"), |_, cx| sign_out(cx))); menu_as(at.get(), Side::Right, 240., Look::Room, l, cx)
            }).into_any_element()
    }
    /// The announcement of the people who run the server, until it is closed.
    fn notice(&self, cx: &mut Context<Self>) -> Option<AnyElement> {
        let s = loc(data(cx).cfg.s("announcement")); if s.is_empty() || crate::prefs::get("notice") == s.as_str() { return None } let text = s.clone();
        Some(div().mb(px(24.)).w_full().flex().items_start().gap(px(12.)).rounded(px(16.)).bg(ca(BRAND, 0.15)).py(px(12.)).pl(px(16.)).pr(px(8.)).child(ic("megaphone-01", 20.).mt(px(7.)).text_color(c(BRAND))).child(div().flex_1().min_w_0().py(px(6.)).child(text))
            .child(icon_btn("notice-x", "cancel-01", 36., tt("common.dismiss_announcement")).on_click(cx.listener(move |_, _, _, cx| { crate::prefs::set("notice", s.clone()); cx.notify() }))).into_any_element())
    }
    fn overlays(&mut self, window: &mut Window) -> Vec<AnyElement> {
        let mut out = vec![]; let v = window.viewport_size();
        for d in &self.dialogs {
            let leaving = d.leaving; let wide = d.width.min(f32::from(v.width) * 0.92); let top = crate::bar::high(window); let high = (f32::from(v.height) * 0.88).min(f32::from(v.height) - 2. * top - 12.); let id = d.id; let right = d.right;
            let shade = gpui::BoxShadow { color: dark(0.45), offset: point(px(0.), px(24.)), blur_radius: px(30.), spread_radius: px(-10.) };
            let card = if right { div().id(("dialog", id)).absolute().top(px(top)).bottom_0().occlude().w(px(wide)).bg(c(PANEL)).border_l_1().border_color(ca(FG, 0.08)).child(d.view.clone()) } else {
                div().id(("dialog", id)).relative().occlude().w(px(wide)).max_h(px(high)).flex().flex_col().rounded(px(28.)).border_1().border_color(ca(FG, 0.08)).bg(c(PANEL)).shadow(vec![shade]).overflow_hidden()
                    .child(div().flex_none().px(px(28.)).pt(px(28.)).pb(px(20.)).pr(px(68.)).child(h2(d.title.clone())).children(d.more.clone().map(|m| dim(m, 14.).mt(px(8.)))))
                    .child(div().id("in").flex_1().min_h_0().overflow_y_scroll().track_scroll(&d.scroll).px(px(28.)).pb(px(28.)).child(d.view.clone()))
                    .child(icon_btn_as("x", "cancel-01", 32., 16., c(MUTED), "").absolute().top(px(24.)).right(px(24.)).on_click(|_, _, cx| close(cx))) };
            out.push(deferred(div().id(("veil", id)).absolute().inset_0().occlude().flex().items_center().justify_center().on_mouse_down(MouseButton::Left, move |_, _, _| {}).on_click(|_, _, _| {})
                .child(div().id("under").absolute().inset_0().on_mouse_down(MouseButton::Left, |_, _, cx| close(cx)))
                .child(card.with_animation(if leaving { "out" } else { "in" }, Animation::new(Duration::from_millis(if leaving { 130 } else if right { 420 } else { 260 })).with_easing(ease_out_quint()), move |d, v| { let v = if leaving { 1. - v } else { v }; if right { d.right(px(-wide * (1. - v))) } else { d.opacity(v).top(px(14. * (1. - v))) } }))
                .with_animation(if leaving { "veil-out" } else { "veil-in" }, Animation::new(Duration::from_millis(160)), move |d, v| d.bg(dark(0.55 * if leaving { 1. - v } else { v })))).with_priority(10).into_any_element());
        }
        if let Some(p) = &self.pop {
            let gap = px(if p.look == Look::Select { 8. } else { 6. }); let (w, a) = (px(p.width), p.at); let look = p.look;
            // Beside what opened it, kept inside the window by hand: the height is not known before it is drawn.
            let (at, corner) = match p.side {
                Side::Below => { let up = a.bottom() > v.height * 0.62; let right = a.left() + w > v.width - px(12.); (point(if right { a.right() } else { a.left() }, if up { a.top() - gap } else { a.bottom() + gap }), match (up, right) { (false, false) => gpui::Corner::TopLeft, (false, true) => gpui::Corner::TopRight, (true, false) => gpui::Corner::BottomLeft, (true, true) => gpui::Corner::BottomRight }) }
                Side::Above => (point(a.center().x - w / 2., a.top() - px(10.)), gpui::Corner::BottomLeft),
                Side::AboveStart => (point(a.left(), a.top() - px(10.)), gpui::Corner::BottomLeft), Side::AboveEnd => (point(a.right(), a.top() - px(12.)), gpui::Corner::BottomRight),
                Side::Right => { let up = a.top() > v.height * 0.5; (point(a.right() + px(10.), if up { a.bottom() } else { a.top() }), if up { gpui::Corner::BottomLeft } else { gpui::Corner::TopLeft }) }
                Side::Left => { let up = a.top() > v.height * 0.5; (point(a.left() - px(10.), if up { a.bottom() } else { a.top() }), if up { gpui::Corner::BottomRight } else { gpui::Corner::TopRight }) }
            };
            let body = match &p.inside {
                Inside::View(view) => div().when(look != Look::Bare, |d| d.p(px(12.))).child(view.clone()).into_any_element(),
                Inside::Items(list) => plate(list, look, 0, p.open),
            };
            let sub = if let (Inside::Items(list), Some((i, b))) = (&p.inside, p.open) { list.get(i).filter(|x| !x.sub.is_empty()).map(|x| { let left = b.right() + px(200.) > v.width; (plate(&x.sub, look, 1, None), point(if left { b.left() - px(4.) } else { b.right() + px(4.) }, b.top() - px(5.)), if left { gpui::Corner::TopRight } else { gpui::Corner::TopLeft }) }) } else { None };
            let dress = move |d: gpui::Stateful<gpui::Div>| d.map(|d| if look == Look::Bare { d } else { d.rounded(px(if look == Look::Select { 18. } else { 16. })).bg(c(if look == Look::Room { PANEL } else { POP })).shadow(vec![gpui::BoxShadow { color: dark(0.5), offset: point(px(0.), px(16.)), blur_radius: px(24.), spread_radius: px(-6.) }]) }).when(!matches!(look, Look::Select | Look::Bare), |d| d.border_1().border_color(ca(FG, 0.08)));
            let card = dress(div().id(("pop", p.id)).relative().occlude().on_any_mouse_down(|_, _, cx| cx.stop_propagation()).w(w).max_h(v.height - px(40.)).overflow_y_scroll().track_scroll(&p.scroll)).child(body);
            if let Some(b) = &p.soft { let b = b.clone();
                out.push(deferred(anchored().position(at).anchor(corner).snap_to_window_with_margin(px(10.)).child(card.child(gpui::canvas(move |x, _, _| b.set(x), |_, _, _, _| {}).absolute().top_0().left_0().size_full()).with_animation(("pop-in", p.id), Animation::new(Duration::from_millis(160)), |d, v| d.opacity(v)))).with_priority(20).into_any_element());
            } else {
                out.push(deferred(div().id("pop-veil").absolute().inset_0().occlude().on_any_mouse_down(|_, _, cx| unpop(cx)).on_scroll_wheel(|_, _, cx| cx.stop_propagation())
                    .child(anchored().position(at).anchor(corner).snap_to_window_with_margin(px(10.)).child(card.with_animation(("pop-in", p.id), Animation::new(Duration::from_millis(220)).with_easing(ease_out_quint()), |d, v| d.opacity(v).top(px(-6. * (1. - v)))))))
                    .with_priority(20).into_any_element());
                if let Some((body, at, corner)) = sub { out.push(deferred(anchored().position(at).anchor(corner).snap_to_window_with_margin(px(10.)).child(dress(div().id("sub").occlude().on_any_mouse_down(|_, _, cx| cx.stop_propagation()).min_w(px(180.))).child(body))).with_priority(21).into_any_element()) }
            }
        }
        if let Some(t) = self.tip.as_ref().filter(|t| t.since <= Instant::now()) {
            // "Full screen (F)": the shortcut in brackets is drawn as a key.
            let (words, key) = match t.text.strip_suffix(')').and_then(|s| s.rsplit_once(" (")) { Some((w, k)) if k.chars().count() == 1 || ["Ctrl", "Shift", "Alt", "Esc", "Space", "Enter", "Tab"].iter().any(|m| k.starts_with(m)) => (w.to_string().into(), Some(k.to_string())), _ => (t.text.clone(), None) }; let a = t.at; let half = px(words.chars().count() as f32 * 3.4 + if key.is_some() { 28. } else { 14. }); let mid = a.center().x.max(half + px(8.)).min((v.width - half - px(8.)).max(half));
            let (at, corner) = match t.side { Side::Right => (point(a.right() + px(14.), a.center().y), gpui::Corner::TopLeft), Side::Left => (point(a.left() - px(14.), a.center().y), gpui::Corner::TopRight), Side::Below => (point(mid, a.bottom() + px(6.)), gpui::Corner::TopLeft), Side::Above | Side::AboveStart | Side::AboveEnd if a.top() < px(40.) => (point(mid, a.bottom() + px(6.)), gpui::Corner::TopLeft), Side::Above | Side::AboveStart | Side::AboveEnd => (point(mid, a.top() - px(6.)), gpui::Corner::BottomLeft) };
            let plate = div().flex().items_center().gap(px(6.)).max_w(px(260.)).rounded(px(14.)).bg(wh(1.)).px(px(12.)).py(px(6.)).text_size(px(12.5)).line_height(px(15.)).font_weight(FontWeight::SEMIBOLD).text_color(c(INK)).shadow_md().child(words).children(key.map(|k| div().h(px(18.)).min_w(px(18.)).px(px(4.)).rounded(px(5.)).bg(dark(0.1)).flex().items_center().justify_center().text_size(px(11.)).text_color(dark(0.6)).child(k)));
            // Centred on what it names: the plate is as wide as its words, so it is moved back by half of itself.
            let body = match t.side { Side::Right | Side::Left => div().h(px(0.)).flex().items_center().child(plate), _ => div().w(px(0.)).flex().justify_center().child(plate.flex_none()) };
            out.push(deferred(anchored().position(at).anchor(corner).child(body.with_animation("tip", Animation::new(Duration::from_millis(130)), |d, v| d.opacity(v)))).with_priority(40).into_any_element());
        }
        if !self.toasts.is_empty() {
            out.push(deferred(div().absolute().top(px(crate::bar::high(window) + 12.)).left_0().right_0().flex().flex_col().items_center().gap(px(8.)).children(self.toasts.iter().map(|x| {
                let (icon, col) = match x.kind { Say::Plain => ("", 0), Say::Good => ("checkmark-circle-02", GREEN), Say::Bad => ("alert-circle", RED), Say::Warn => ("alert-02", AMBER), Say::Busy => ("", 0) };
                div().id(x.id.clone()).occlude().relative().min_h(px(48.)).max_w(px(440.)).flex().items_center().gap(px(12.)).rounded(px(18.)).border_1().border_color(ca(FG, 0.08)).bg(c(PANEL)).shadow_lg().px(px(16.)).py(px(8.)).text_size(px(15.))
                    .when(x.kind == Say::Busy, |d| d.child(spinner(18.))).when(!icon.is_empty(), |d| d.child(ic(icon, 20.).text_color(c(col))))
                    .child(div().flex_1().min_w_0().child(div().font_weight(FontWeight::MEDIUM).line_height(relative(1.35)).child(x.text.clone())).children(x.more.clone().map(|m| dim(m, 13.).mt(px(2.)))))
                    .children(x.no.clone().map(|(l, f)| { let id = x.id.clone(); btn_sm("no", l, V::Ghost).text_size(px(13.)).rounded_full().on_click(move |_, w, cx| { untoast(id.clone(), cx); f(w, cx) }) }))
                    .children(x.act.clone().map(|(l, f)| { let id = x.id.clone(); btn_sm("act", l, V::Primary).bg(c(FG)).text_color(c(BG)).text_size(px(13.)).px(px(14.)).mr(px(-8.)).rounded_full().on_click(move |_, w, cx| { untoast(id.clone(), cx); f(w, cx) }) }))
                    .with_animation(("toast", x.born), Animation::new(Duration::from_millis(300)).with_easing(ease_out_quint()), |d, v| d.opacity(v).top(px(-14. * (1. - v))))
            }))).with_priority(30).into_any_element());
        }
        out
    }
}
/// The lines of a menu. `deep`: 1 for the choices beside one of its lines.
fn plate(list: &[Item], look: Look, deep: usize, open: Option<(usize, Bounds<Pixels>)>) -> AnyElement {
    let (tall, text, round, side, gap, big) = match look { Look::Select => (40., 15., 12., 10., 8., 16.), Look::Room => (40., 15., 10., 12., 12., 18.), _ => (36., 14., 10., 10., 8., 16.) };
                    col(0.).p(px(if look == Look::Room { 6. } else { 4. })).children(list.iter().enumerate().map(|(i, x)| match x.kind {
                    1 => div().mx(px(8.)).my(px(if look == Look::Room { 6. } else { 4. })).h(px(1.)).bg(ca(FG, 0.08)).into_any_element(),
                    2 => div().px(px(side)).pt(px(6.)).pb(px(4.)).text_size(px(12.)).font_weight(FontWeight::MEDIUM).text_color(c(MUTED)).child(x.label.clone()).into_any_element(),
                    _ => { let on = x.on.clone().filter(|_| !x.locked); let danger = x.danger; let ink = if danger { c(RED) } else { c(FG) }; let icon = if danger { c(RED) } else if look == Look::Room { c(FG) } else { c(MUTED) };
                        div().id(("item", i + 100 * deep)).relative().min_h(px(tall)).px(px(side)).py(px(6.)).flex().items_center().gap(px(gap)).rounded(px(round)).text_size(px(text)).line_height(px(20.)).text_color(ink).map(|d| if on.is_some() { d.cursor_pointer().hover(|d| d.bg(if danger { ca(RED, 0.15) } else { ca(FG, 0.08) })) } else { d.opacity(0.5) })
                            .children(x.dot.map(|on| div().flex_none().size(px(8.)).rounded_full().bg(if on { c(BRAND) } else { ca(FG, 0.08) }))).children(x.icon.map(|n| ic(n, big).text_color(icon))).child(div().flex_1().min_w_0().when(look == Look::Select, |d| d.truncate()).child(x.label.clone())).children(x.note.clone().map(|(s, col)| div().text_size(px(12.5)).text_color(col).child(s))).when(x.locked, |d| d.child(premium())).when(x.ticked == Some(true), |d| d.child(ic("tick-02", 16.).text_color(c(if look == Look::Select { MUTED } else { FG }))))
                            .when(!x.sub.is_empty(), |d| d.child(ic("arrow-right-01", 14.).text_color(ca(FG, 0.5))))
                            .map(|d| if deep == 0 { let at = Rc::new(std::cell::Cell::new(Bounds::default())); let a = at.clone(); let sub = !x.sub.is_empty(); d.when(open.is_some_and(|o| o.0 == i), |d| d.bg(ca(FG, 0.08))).child(gpui::canvas(move |b, _, _| a.set(b), |_, _, _, _| {}).absolute().top_0().left_0().size_full()).on_hover(move |over, _, cx| if *over { let b = at.get(); with(cx, move |s, _| if let Some(p) = &mut s.pop { p.open = sub.then_some((i, b)) }) }) } else { d })
                            .on_click({ let sub = !x.sub.is_empty(); move |_, w, cx| if let Some(f) = on.as_ref().filter(|_| !sub) { unpop(cx); f(w, cx) } }).into_any_element() }
                })).into_any_element()
}
/// The number on an icon's shoulder.
pub fn badge(n: usize) -> gpui::Div { div().absolute().top(px(-4.)).right(px(-4.)).h(px(18.)).min_w(px(18.)).px(px(4.)).rounded_full().border_2().border_color(c(BG)).bg(c(BRAND)).flex().items_center().justify_center().text_size(px(10.5)).line_height(px(12.)).font_weight(FontWeight::SEMIBOLD).text_color(wh(1.)).child(n.to_string()) }

impl Render for Shell {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let over = self.overlays(window); let bar = crate::bar::high(window);
        let body = match (&self.route, &self.view) {
            (Route::Opening, _) => splash(),
            (Route::Offline, _) => col(0.).size_full().items_center().justify_center().child(div().font_weight(FontWeight::MEDIUM).child(tt("common.cant_reach_the_server"))).child(dim(tt("common.trying_again_every_few_seconds"), 14.).mt(px(4.))).child(btn("retry", tt("common.try_now"), V::Outline).mt(px(16.)).h(px(36.)).rounded(px(12.)).bg(wh(0.)).on_click(cx.listener(|s, _, _, cx| s.start(cx)))).into_any_element(),
            (Route::Room(_), _) => { let full = window.is_fullscreen() || self.room.as_ref().is_some_and(|r| r.read(cx).theatre || r.read(cx).set_open.is_some()); div().size_full().flex().when(!full, |d| d.child(self.dock(bar, cx))).children(self.room.clone().map(|r| div().flex_1().min_w_0().h_full().child(r))).into_any_element() }
            (Route::Login | Route::Register | Route::Terms | Route::Verify | Route::Invite(_), Some(v)) => div().size_full().child(v.clone()).into_any_element(),
            (_, Some(v)) => { let pad = 32.; let slide = self.slide; let mini = self.room.is_some();
                div().size_full().flex().child(self.dock(bar, cx))
                    .child(div().flex_1().min_w_0().h_full().pt(px(bar)).child(div().id("page").size_full().overflow_y_scroll().track_scroll(&self.scroll).child(div().w_full().max_w(px(1200.)).mx_auto().px(px(pad)).pt(px(if bar > 0. { 24. } else { 48. })).pb(px(if mini { 320. } else { 48. })).children(self.notice(cx))
                        .child(div().relative().w_full().child(v.clone()).with_animation(SharedString::from(format!("{:?}", self.route)), Animation::new(Duration::from_millis(if slide == 0 { 340 } else { 420 })).with_easing(ease_out_quint()), move |d, v| if slide == 0 { d.opacity(v).top(px(10. * (1. - v))) } else { d.opacity(v).left(px(36. * slide as f32 * (1. - v))) }))))).into_any_element() }
            _ => div().into_any_element(),
        };
        // The room you are in stays with you on every other page.
        let mini = self.room.clone().filter(|_| !matches!(self.route, Route::Room(_))).map(|r| r.update(cx, |r, cx| r.mini(cx)));
        let out = !matches!(self.route, Route::Home | Route::Discover | Route::Settings(_) | Route::Room(_)); let seat = self.room.as_ref().map(|r| r.read(cx));
        let place = match (&self.route, seat) { (Route::Room(_), Some(r)) => Some((r.name(), r.live())).filter(|x| !x.0.is_empty()), (r, _) => crate::bar::name_of(r).map(|n| (n, false)) };
        div().id("shell").relative().size_full().overflow_hidden().bg(c(BG)).text_color(c(FG)).font_family(font()).map(|mut d| { d.text_style().get_or_insert_default().font_fallbacks = Some(gpui::FontFallbacks::from_fonts(vec![EMOJI.into()])); d }).text_size(px(15.)).line_height(relative(1.45)).track_focus(&self.focus)
            .capture_any_mouse_down(cx.listener(|s, _, _, cx| if s.tip.take().is_some() { cx.notify() })).on_mouse_move(cx.listener(|s, e: &gpui::MouseMoveEvent, _, _| if let Some(p) = &mut s.pop && let Some(b) = &p.soft { let g = px(12.); let near = |b: Bounds<Pixels>| Bounds::from_corners(b.origin - point(g, g), b.bottom_right() + point(g, g)).contains(&e.position); if near(p.at) || near(b.get()) { p.away = None } else { p.away.get_or_insert_with(Instant::now); } }))
            .on_mouse_move(cx.listener(|s, e: &gpui::MouseMoveEvent, _, cx| if s.tip.as_ref().is_some_and(|t| !t.at.contains(&e.position)) { s.tip = None; cx.notify() }))
            .capture_any_mouse_down(|_, w, _| if by_keys() { set_by_keys(false); w.refresh() })
            .on_key_down(cx.listener(|s, e: &KeyDownEvent, window, cx| { let k = &e.keystroke; match k.key.as_str() {
                "escape" => { if s.pop.is_some() { s.pop = None } else if s.dialogs.iter().any(|d| !d.leaving) { s.close_top(cx) } cx.notify() }
                "tab" => { set_by_keys(true); if k.modifiers.shift { window.focus_prev() } else { window.focus_next() } window.refresh() }
                _ => {}
            } }))
            .child(body).children(mini).children(over).children(crate::bar::bar(place, !out, window))
    }
}
/// The two birds nodding in turn over a thin running line.
pub fn splash() -> AnyElement {
    col(24.).size_full().items_center().justify_center().child(birds(72.).with_animation("nod", Animation::new(Duration::from_millis(1600)).repeat(), |d, v| d.top(px(-4. * (v * std::f32::consts::TAU).sin()))))
        .child(div().relative().h(px(2.)).w(px(96.)).rounded_full().overflow_hidden().bg(wh(0.1)).child(div().absolute().h_full().w(px(32.)).rounded_full().bg(c(BRAND)).with_animation("run", Animation::new(Duration::from_millis(1200)).repeat(), |d, v| d.left(px(-32. + 128. * v))))).into_any_element()
}

// ---- what pages ask for ----
/// A finished sign-in: find out who it is and go inside.
/// The door is asked again: is the address confirmed, are the terms accepted?
pub fn door(cx: &mut App) { with(cx, |s, cx| { let me = data(cx).me.clone(); s.known(me, cx) }) }
pub fn unverified(cx: &mut App) { with(cx, |s, cx| s.unverified(cx)) }
pub fn signed_in(cx: &mut App) { with(cx, |s, cx| s.start(cx)) }
pub fn inside(cx: &mut App) { with(cx, |s, cx| s.inside(cx)) }
/// Another language: everything on screen is made again in it.
pub fn speak(l: &str, cx: &mut App) {
    if i18n::locale() == l { return } i18n::set(l);
    with(cx, |s, cx| { s.fresh_words(cx); s.respoken(cx) });
}
pub fn respoken(cx: &mut App) { with(cx, |s, cx| { s.fresh_words(cx); s.respoken(cx) }) }
pub fn quit(cx: &mut App) { with(cx, |s, cx| s.quit(cx)) }
/// Brings up the window, also from beside the clock, with a page in it.
pub fn show(r: Route, cx: &mut App) { in_window(cx, |w, _| { #[cfg(windows)] if let Some(x) = crate::tray::Win::of(w) { x.show() } w.activate_window() }); go(r, cx) }
pub fn to_top(cx: &mut App) { with(cx, |s, _| s.scroll.set_offset(point(px(0.), px(0.)))) }
#[cfg(windows)] fn t_open() -> String { tt("desktop.open") } #[cfg(windows)] fn t_stop() -> String { tt("desktop.stop_using_my_internet") } #[cfg(windows)] fn t_quit() -> String { tt("desktop.quit") }
/// Where to go after signing in, for someone who came with an invite.
pub fn after(r: Option<Route>, cx: &mut App) { with(cx, move |s, _| s.next = r) }
/// The invite someone came with, before they sign in.
pub fn invited(cx: &App) -> Option<String> { match &cx.global::<Ui>().shell.upgrade()?.read(cx).next { Some(Route::Invite(c)) => Some(c.clone()), _ => None } }
pub fn sign_out(cx: &mut App) { with(cx, |s, cx| { cx.later(net::post("/auth/sign-out", json!({})), |s, _, cx| s.gone(cx)); s.leave(cx) }) }
pub fn gone(cx: &mut App) { with(cx, |s, cx| s.gone(cx)) }
pub fn refresh_me(cx: &mut App) { let f = net::get("/auth/get-session"); cx.spawn(async move |cx| if let Ok(v) = f.await && v["user"].is_object() { let _ = cx.update(|cx| { cx.global_mut::<Data>().me = v["user"].clone(); cx.refresh_windows() }); }).detach() }
pub fn refresh_rooms(cx: &mut App) { with(cx, |s, cx| s.load_rooms(cx)) }
pub fn refresh_billing(cx: &mut App) { let f = net::get("/me/billing"); cx.spawn(async move |cx| if let Ok(v) = f.await { let _ = cx.update(|cx| { cx.global_mut::<Data>().billing = v; cx.refresh_windows() }); }).detach() }
/// A call whose failure is said in a message, and whose answer goes on.
pub fn call(f: impl Future<Output = net::Got> + 'static, then: impl FnOnce(Value, &mut App) + 'static, cx: &mut App) { cx.spawn(async move |cx| { let r = f.await; let _ = cx.update(|cx| match r { Ok(v) => then(v, cx), Err(e) => oops(&e, cx) }); }).detach() }
/// An address someone pasted: an invite's or a room's.
pub fn open_link(s: &str, cx: &mut App) -> bool {
    let s = s.trim(); let part = |mark: &str| s.split_once(mark).map(|x| x.1.chars().take_while(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_')).collect::<String>());
    let bare = (16..=40).contains(&s.len()) && s.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '-' | '_'));
    let r = if let Some(c) = part("/r/").filter(|c| c.len() == 36) { Route::Room(c) } else if let Some(c) = part("invite/").filter(|c| c.len() >= 16) { Route::Invite(c) } else if bare { Route::Invite(s.into()) } else { return false };
    go(r, cx); true
}
