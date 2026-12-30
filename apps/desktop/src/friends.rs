//! Friends: the dock on the right edge, the list in a drawer, a person's card, and knocking on a friend's private room.
use std::{cell::RefCell, collections::{HashMap, HashSet}, rc::Rc, time::{Duration, Instant}};

use gpui::{App, Bounds, Context, Entity, FontWeight, Pixels, SharedString, Window, div, prelude::*, px};
use serde_json::{Value, json};

use crate::{i18n::{loc, tf, tt}, input::{Input, InputEvent}, kit::{Later as _, *}, net::{self, Got, J as _}, shell::{self, Route, Say, Side, data}, time};

pub fn refresh(cx: &mut App) { let f = net::get("/friends"); cx.spawn(async move |cx| if let Ok(v) = f.await { let _ = cx.update(|cx| { cx.global_mut::<shell::Data>().friends = Some(v); cx.refresh_windows() }); }).detach() }
fn call(f: impl Future<Output = Got> + 'static, ok: impl FnOnce(&str) -> Option<String> + 'static, then: impl FnOnce(String, &mut App) + 'static, cx: &mut App) { shell::call(f, move |v, cx| { refresh(cx); if let Some(s) = ok(v.s("relation")) { shell::toast(Say::Good, s, cx) } then(v.s("relation").into(), cx) }, cx) }
/// A friend in the same room changed their picture: no need to wait for the next refresh.
pub fn face(id: &str, image: &Value, cx: &mut App) { if let Some(f) = cx.global_mut::<shell::Data>().friends.as_mut() { for k in ["friends", "incoming", "outgoing"] { if let Some(l) = f.get_mut(k).and_then(Value::as_array_mut) { for p in l { if p.s("id") == id { p["image"] = image.clone() } } } } } }
fn added(r: &str) -> Option<String> { Some(tt(if r == "friends" { "common.youre_friends_now" } else { "common.friend_request_sent" })) }
pub fn add(id: &str, then: impl FnOnce(String, &mut App) + 'static, cx: &mut App) { call(net::post(format!("/friends/{id}"), json!({})), added, then, cx) }
pub fn drop_(id: &str, words: Option<String>, then: impl FnOnce(String, &mut App) + 'static, cx: &mut App) { call(net::send("DELETE", format!("/friends/{id}"), None), move |_| words, then, cx) }

pub fn activity(a: &Value) -> String { if a.is_null() { tt("common.offline") } else if let Some(n) = a.opt("name") { tf("common.in", &[&n]) } else { tt("common.in_a_private_room") } }
pub fn enter_label(a: &Value) -> Option<String> { Some(tt(match a.s("action") { "open" => "common.go_to_room", "join" => "common.join", "knock" => "common.knock", _ => return None })) }
/// Joining a room anyone may enter, asking for its password first when it has one.
pub fn join(id: String, name: String, locked: bool, done: impl FnOnce(bool, &mut App) + 'static, cx: &mut App) {
    let go = move |pass: Option<String>, cx: &mut App| { let f = net::post(format!("/rooms/{id}/join"), json!({ "password": pass })); cx.spawn(async move |cx| { let r = f.await; let _ = cx.update(|cx| match r { Ok(_) => { done(true, cx); shell::go(Route::Room(id), cx) } Err(e) => { shell::oops(&e, cx); done(false, cx) } }); }).detach() };
    if locked { shell::ask(name, Some(tt("common.this_room_has_a_password")), tt("common.join"), tt("common.room_password"), true, false, "", move |p, cx| go(Some(p), cx), cx) } else { go(None, cx) }
}
thread_local! { static KNOCKING: RefCell<HashSet<String>> = RefCell::default(); static CARDS: RefCell<HashMap<String, (Value, Instant)>> = RefCell::default(); }
/// Opens, joins or knocks on the room a friend is in.
pub fn enter(a: &Value, cx: &mut App) {
    let id = a.s("roomId").to_string();
    match a.s("action") {
        "open" => shell::go(Route::Room(id), cx), "join" => join(id, a.opt("name").map_or_else(|| tt("common.room"), String::from), a.on("hasPassword"), |_, _| {}, cx),
        "knock" if KNOCKING.with_borrow_mut(|k| k.insert(id.clone())) => cx.spawn(async move |cx| {
            let toast = SharedString::from(format!("knock-{id}")); let say = |kind, k: &str, secs, cx: &mut App| shell::toast_as(toast.clone(), kind, tt(k), None, secs, None, cx); let free = || KNOCKING.with_borrow_mut(|k| k.remove(&id));
            match net::post(format!("/rooms/{id}/knock"), json!({})).await { Err(e) => { free(); let _ = cx.update(|cx| shell::oops(&e, cx)); return } Ok(v) if v.s("state") == "accepted" => { free(); let _ = cx.update(|cx| shell::go(Route::Room(id.clone()), cx)); return } _ => {} }
            let stop = Rc::new(std::cell::Cell::new(false)); let (s2, id2) = (stop.clone(), id.clone());
            let _ = cx.update(|cx| shell::toast_as(toast.clone(), Say::Busy, tt("common.you_knocked_waiting_for_someone"), None, 200., Some((tt("common.cancel").into(), Rc::new(move |_, cx| { s2.set(true); KNOCKING.with_borrow_mut(|k| k.remove(&id2)); cx.background_executor().spawn(net::bg_drop(format!("/rooms/{id2}/knock"))).detach() }))), cx));
            let until = Instant::now() + Duration::from_secs(125);
            while !stop.get() && Instant::now() < until {
                cx.background_executor().timer(Duration::from_secs(2)).await; if stop.get() { break }
                let s = net::get(format!("/rooms/{id}/knock")).await.map(|v| v.s("state").to_string()).unwrap_or_default();
                match s.as_str() { "accepted" => { free(); let _ = cx.update(|cx| { say(Say::Good, "common.youre_in", 3., cx); shell::go(Route::Room(id.clone()), cx) }); return } "denied" => { free(); let _ = cx.update(|cx| say(Say::Bad, "common.they_didnt_let_you_in", 4., cx)); return } "expired" => break, _ => {} }
            }
            free(); if !stop.get() { let _ = cx.update(|cx| say(Say::Plain, "common.nobody_answered_the_door", 4., cx)); }
        }).detach(),
        _ => {}
    }
}

// ---- the dock and the drawer ----
fn dot(col: u32, edge: u32) -> gpui::Div { div().absolute().bottom(px(-2.)).right(px(-2.)).size(px(13.)).rounded_full().border_2().border_color(c(edge)).bg(c(col)) }
fn sorted(f: &Value) -> (Vec<Value>, Vec<Value>, Vec<Value>, Vec<Value>) { let (on, off) = f.a("friends").iter().cloned().partition(|x| !x["activity"].is_null()); (f.a("incoming").to_vec(), on, off, f.a("outgoing").to_vec()) }
/// Someone new by username, and the requests that wait for an answer.
struct Adder { name: Entity<Input>, busy: bool }
fn adder(at: Bounds<Pixels>, cx: &mut App) {
    let v = cx.new(|cx| { let name = cx.new(|cx| Input::new(tt("common.username"), cx).most(24).grab()); cx.subscribe(&name, |a: &mut Adder, _, e, cx| if matches!(e, InputEvent::Submit) { a.send(cx) }).detach(); Adder { name, busy: false } }); shell::pop_as(at, Side::Left, 288., shell::Look::Room, v.into(), cx)
}
impl Adder { fn send(&mut self, cx: &mut Context<Self>) { let n = self.name.read(cx).text().trim().trim_start_matches('@').to_string(); if n.is_empty() || self.busy { return } self.busy = true; cx.later(net::post("/friends", json!({ "username": n })), |a, r, cx| { a.busy = false; match r { Ok(v) => { refresh(cx); shell::toast(Say::Good, added(v.s("relation")).unwrap_or_default(), cx); a.name.update(cx, |i, cx| i.set("", cx)); } Err(e) => shell::oops(&e, cx) } }); cx.notify() } }
impl Render for Adder {
    fn render(&mut self, w: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let out = data(cx).friends.as_ref().map(|f| f.a("outgoing").to_vec()).unwrap_or_default(); let off = self.busy || self.name.read(cx).is_empty();
        col(0.).child(div().text_size(px(14.)).font_weight(FontWeight::SEMIBOLD).child(tt("common.add_friend"))).child(div().mb(px(10.)).text_size(px(12.5)).line_height(px(17.)).text_color(c(MUTED)).child(tt("common.type_a_username_to_send")))
            .child(line(6.).child(div().flex_1().min_w_0().child(lit(field(&self.name).h(px(36.)), &self.name, w, cx))).child(btn("send", tt("common.send"), V::Brand).h(px(36.)).px(px(12.)).rounded(px(12.)).text_size(px(13.)).font_weight(FontWeight::SEMIBOLD).dis(off).on_click(cx.listener(|a, _, _, cx| a.send(cx)))))
            .when(!out.is_empty(), |d| d.child(div().mt(px(12.)).border_t_1().border_color(ca(FG, 0.08)).pt(px(10.)).mb(px(4.)).text_size(px(12.)).font_weight(FontWeight::MEDIUM).text_color(c(MUTED)).child(tf("common.sent_requests", &[&out.len()]))))
            .children(out.iter().map(|f| { let id = f.s("id").to_string(); line(10.).py(px(4.)).child(avatar(f.opt("image"), f.s("name"), 26., None, cx)).child(div().flex_1().min_w_0().truncate().text_size(px(13.)).child(f.s("name").to_string())).child(div().id(SharedString::from(id.clone())).rounded(px(6.)).px(px(8.)).py(px(2.)).text_size(px(12.)).text_color(c(MUTED)).cursor_pointer().hover(|d| d.bg(ca(FG, 0.08)).text_color(c(FG))).child(tt("common.withdraw")).on_click(move |_, _, cx| drop_(&id, None, |_, _| {}, cx))) }))
    }
}
struct Drawer { out: bool }
pub fn drawer(cx: &mut App) { let v = cx.new(|_| Drawer { out: false }); shell::drawer(340., v.into(), cx) }
impl Render for Drawer {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let here = shell::room(cx).map(|r| r.read(cx).id.clone()); let f = data(cx).friends.clone(); let (inc, on, off, out) = sorted(f.as_ref().unwrap_or(&Value::Null));
        let head = |s: String| div().h(px(28.)).px(px(18.)).flex().items_center().text_size(px(11.5)).font_weight(FontWeight::MEDIUM).text_color(c(MUTED)).child(s).into_any_element();
        let mini = |id: &'static str, icon: &'static str, size: f32, tip: String| div().id(id).relative().flex_none().size(px(28.)).rounded_full().flex().items_center().justify_center().cursor_pointer().tip(tip).child(ic(icon, size));
        let row = |x: &Value, kind: u8, cx: &mut App| { let (id, name, image) = (x.s("id").to_string(), x.s("name").to_string(), x["image"].as_str().map(String::from)); let a = &x["activity"]; let (i1, i2) = (id.clone(), id.clone()); let at = Rc::new(std::cell::Cell::new(Bounds::default())); let b = at.clone();
            let sub = match kind { 0 => tt("common.wants_to_add_you"), 3 => tt("common.waiting_for_an_answer"), _ if here.as_deref().is_some_and(|h| h == a.s("roomId")) => tt("common.in_this_room"), 1 => activity(a), _ => x.opt("username").map_or_else(|| tt("common.offline"), |u| format!("@{u}")) };
            div().id(SharedString::from(format!("{kind} {id}"))).relative().h(px(48.)).w_full().flex().items_center().gap(px(12.)).rounded(px(12.)).px(px(14.)).cursor_pointer().hover(|d| d.bg(ca(FG, 0.06))).child(gpui::canvas(move |r, _, _| b.set(r), |_, _, _, _| {}).absolute().top_0().left_0().size_full())
                .child(div().relative().flex_none().child(div().when(kind == 2, |d| d.opacity(0.45)).child(avatar(image.as_deref(), &name, 36., None, cx))).when(kind == 1 || kind == 2, |d| d.child(dot(if kind == 2 { 0x52575c } else if a.on("live") { GREEN } else { 0xffb900 }, PANEL))))
                .child(div().flex_1().min_w_0().child(div().truncate().text_size(px(14.)).line_height(px(17.5)).font_weight(FontWeight::MEDIUM).when(kind == 2, |d| d.text_color(ca(FG, 0.6))).child(name.clone())).child(div().truncate().text_size(px(12.5)).line_height(px(18.)).text_color(if kind == 1 { ca(0x00d492, 0.9) } else { c(MUTED) }).child(sub)))
                .when(kind == 0, |d| d.child(line(4.).child(mini("yes", "tick-02", 15., tt("common.accept")).bg(c(BRAND)).on_click(move |_, _, cx| { cx.stop_propagation(); add(&i1, |_, _| {}, cx) })).child(mini("no", "cancel-01", 14., tt("common.decline")).bg(ca(FG, 0.08)).on_click({ let i = i2.clone(); move |_, _, cx| { cx.stop_propagation(); drop_(&i, None, |_, _| {}, cx) } }))))
                .when(kind == 3, |d| d.child(mini("no", "cancel-01", 14., tt("common.withdraw")).hover(|d| d.bg(ca(FG, 0.08))).on_click(move |_, _, cx| { cx.stop_propagation(); drop_(&i2, None, |_, _| {}, cx) })))
                .on_click(move |_, _, cx| card(id.clone(), name.clone(), image.clone(), at.get(), Side::Left, cx)).into_any_element() };
        let mut all = vec![]; for (list, kind, k) in [(&inc, 0, "common.requests"), (&on, 1, "common.online_2"), (&off, 2, "common.offline_2")] { if !list.is_empty() { all.push(head(tf(k, &[&list.len()]))); for x in list { all.push(row(x, kind, cx)) } } }
        if !out.is_empty() { all.push(div().id("sent").h(px(28.)).px(px(18.)).flex().items_center().text_size(px(11.5)).font_weight(FontWeight::MEDIUM).text_color(c(MUTED)).cursor_pointer().hover(|d| d.text_color(c(FG))).child(format!("{} {}", tf("common.sent_requests", &[&out.len()]), if self.out { "▾" } else { "▸" })).on_click(cx.listener(|d, _, _, cx| { d.out = !d.out; cx.notify() })).into_any_element()); if self.out { for x in &out { all.push(row(x, 3, cx)) } } }
        let none = f.is_some() && inc.is_empty() && on.is_empty() && off.is_empty(); let sub = if f.is_none() { "\u{a0}".into() } else if !on.is_empty() { tf("common.online", &[&on.len()]) } else if !off.is_empty() { tt("common.no_one_is_online_right") } else { tt("common.add_a_friend_by_username") };
        let at = Rc::new(std::cell::Cell::new(Bounds::default())); let b = at.clone();
        col(0.).size_full().child(div().flex_none().flex().items_center().justify_between().gap(px(12.)).px(px(16.)).pt(px(16.)).pb(px(12.)).child(div().min_w_0().child(div().text_size(px(17.)).font_weight(FontWeight::SEMIBOLD).child(tt("common.friends"))).child(div().text_size(px(13.)).text_color(c(MUTED)).child(sub)))
                .child(div().relative().child(gpui::canvas(move |r, _, _| b.set(r), |_, _, _, _| {}).absolute().top_0().left_0().size_full()).child(icon_btn_as("fr-add", "user-add-01", 32., 17., c(MUTED), tt("common.add_friend")).rounded_full().on_click(move |_, _, cx| adder(at.get(), cx)))))
            .child(div().mx(px(16.)).h(px(1.)).flex_none().bg(ca(FG, 0.08)))
            .child(div().id("list").flex_1().min_h_0().overflow_y_scroll().px(px(6.)).pt(px(8.)).pb(px(16.)).when(f.is_none(), |d| d.child(col(4.).px(px(14.)).pt(px(4.)).children((0..3usize).map(|i| waiting(("w", i), div().size(px(36.)).rounded_full())))))
                .when(none, |d| d.child(col(4.).mx(px(12.)).mt(px(8.)).rounded(px(16.)).border_1().border_dashed().border_color(ca(FG, 0.15)).px(px(16.)).py(px(24.)).items_center().text_center().child(div().text_size(px(13.5)).font_weight(FontWeight::SEMIBOLD).child(tt("common.no_friends_yet"))).child(div().text_size(px(12.5)).line_height(px(17.)).text_color(c(MUTED)).child(tt("common.add_someone_by_username_with"))))).children(all))
    }
}

// ---- a person's card ----
/// What the room knows about someone in it, for the people who run it.
#[derive(Clone, Default)]
pub struct InRoom { pub room: String, pub role: String, pub control: bool, pub rtt: Option<u32>, pub owner: bool, pub me_mod: bool, pub me_owner: bool, pub here: bool }
struct Card { id: String, name: String, image: Option<String>, data: Value, room: Option<InRoom>, over: bool, note: Option<String> }
pub fn card(id: String, name: String, image: Option<String>, at: Bounds<Pixels>, side: Side, cx: &mut App) { card_in(id, name, image, None, at, side, cx) }
pub fn card_in(id: String, name: String, image: Option<String>, room: Option<InRoom>, at: Bounds<Pixels>, side: Side, cx: &mut App) {
    if id.is_empty() { return } let v = cx.new(|cx| Card::new(id, name, image, room, None, cx)); shell::pop_as(at, side, 272., shell::Look::Bare, v.into(), cx)
}
/// The same card while the mouse rests on someone; it goes when the mouse does.
#[allow(clippy::too_many_arguments)]
pub fn card_hover(id: String, name: String, image: Option<String>, room: Option<InRoom>, note: Option<String>, at: Bounds<Pixels>, side: Side, cx: &mut App) { if id.is_empty() { return } let v = cx.new(|cx| Card::new(id, name, image, room, note, cx)); shell::hover_card(at, side, 272., v.into(), cx) }
impl Card {
    fn new(id: String, name: String, image: Option<String>, room: Option<InRoom>, note: Option<String>, cx: &mut Context<Self>) -> Self { let kept = CARDS.with_borrow(|c| c.get(&id).map(|x| x.0.clone())).unwrap_or_default(); let mut s = Self { id, name, image, data: kept, room, over: false, note }; s.load(cx); s }
    fn load(&mut self, cx: &mut Context<Self>) { if CARDS.with_borrow(|c| c.get(&self.id).is_some_and(|x| x.1.elapsed().as_secs() < 30)) { return } let id = self.id.clone(); cx.later(net::get(format!("/people/{id}")), move |s, r, _| if let Ok(v) = r { CARDS.with_borrow_mut(|c| { if c.len() > 300 { c.clear() } c.insert(id, (v.clone(), Instant::now())) }); s.data = v }) }
    fn relation(me: &Entity<Self>) -> impl FnOnce(String, &mut App) + 'static { let me = me.clone(); move |r, cx| me.update(cx, |s, cx| { CARDS.with_borrow_mut(|c| c.remove(&s.id)); s.data["friend"] = r.into(); cx.notify() }) }
}
/// Round-trip time as the bars and colour a game shows.
pub fn ping(ms: u32) -> gpui::Div { let n = if ms < 80 { 3 } else if ms < 160 { 2 } else { 1 }; let col = [0, 0xf87171, 0xfbbf24, 0x4ade80][n]; line(6.).flex_none().h(px(22.)).px(px(8.)).rounded_full().bg(wh(0.06)).text_size(px(11.5)).text_color(c(col)).child(div().flex().items_end().gap(px(2.)).children((0..3).map(|i| div().w(px(3.)).h(px(5. + 3. * i as f32)).rounded(px(1.)).bg(if i < n { c(col) } else { wh(0.18) })))).child(tf("common.ms", &[&ms])) }
impl Render for Card {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let d = &self.data; let me = cx.entity(); let id = self.id.clone(); let name = d.opt("name").unwrap_or(&self.name).to_string(); let (a, rel) = (d["activity"].clone(), d.s("friend").to_string()); let r = self.room.clone().unwrap_or_default(); let mine = id == shell::me_id(cx);
        const INK2: u32 = 0x18181b; let act = |icon: &'static str, label: String, id: &'static str| { let bad = id == "ban"; div().id(id).h(px(36.)).px(px(12.)).flex().items_center().gap(px(8.)).rounded(px(12.)).text_size(px(13.)).font_weight(FontWeight::MEDIUM).cursor_pointer().hover(move |d| d.bg(if bad { ca(RED, 0.1) } else { wh(0.08) })).child(ic(icon, 16.).text_color(if bad { c(0xff6961) } else { wh(1.) })).child(label) };
        let wide = |id: &'static str, icon: &'static str, label: String, bg: gpui::Hsla, over: gpui::Hsla| div().id(id).relative().h(px(36.)).w_full().flex().items_center().justify_center().gap(px(8.)).rounded(px(12.)).bg(bg).hover(move |d| d.bg(over)).text_size(px(13.)).font_weight(FontWeight::SEMIBOLD).cursor_pointer().child(ic(icon, 16.)).child(label);
        let roles = d.a("roles").to_vec(); let plate = || div().flex().items_center().gap(px(4.)).h(px(24.)).px(px(8.)).rounded(px(8.)).bg(wh(0.06)).text_size(px(12.)); let tag = |s: String, bg: gpui::Hsla, ink: gpui::Hsla| div().rounded_full().px(px(8.)).py(px(2.)).bg(bg).text_color(ink).child(s);
        let shade = gpui::BoxShadow { color: dark(0.6), offset: gpui::point(px(0.), px(24.)), blur_radius: px(30.), spread_radius: px(-6.) };
        div().w_full().rounded(px(18.)).border_1().border_color(wh(0.1)).bg(c(INK2)).shadow(vec![shade]).p(px(12.)).text_color(wh(1.)).flex().flex_col()
            .child(line(12.).child(div().relative().flex_none().child(avatar(d.opt("image").or(self.image.as_deref()), &name, 44., None, cx)).when(r.here, |d| d.child(dot(0x4ade80, INK2))))
                .child(div().flex_1().min_w_0().child(line(4.).child(div().truncate().line_height(px(19.)).font_weight(FontWeight::SEMIBOLD).child(name.clone())).children(roles.iter().filter_map(|x| crate::badges::badge(x[0].as_str()?, 15.)))).child(div().truncate().text_size(px(12.5)).text_color(wh(0.5)).child(d.opt("username").map_or("\u{a0}".into(), |u| format!("@{u}"))))).children(r.rtt.map(ping)))
            .when(r.owner || r.control || r.role == "moderator" || self.note.is_some(), |d| d.child(div().mt(px(10.)).flex().flex_wrap().gap(px(6.)).text_size(px(12.)).when(r.owner, |d| d.child(tag(tt("common.room_owner"), ca(0xffb900, 0.15), c(0xffd230)))).when(!r.owner && r.role == "moderator", |d| d.child(tag(tt("common.moderator"), wh(0.07), wh(0.7)))).when(r.control, |d| d.child(tag(tt("common.control_allowed"), ca(BRAND, 0.15), c(0x8cc8f0)))).when(!r.owner, |d| d.children(self.note.clone().map(|n| div().px(px(2.)).py(px(2.)).child(n))))))
            .when(d.on("admin") || !roles.is_empty(), |x| x.child(div().mt(px(10.)).flex().flex_wrap().gap(px(6.)).when(d.on("admin"), |d| d.child(plate().child(tt("common.admin")))).children(roles.iter().map(|x| plate().children(crate::badges::badge(x[0].as_str().unwrap_or(""), 13.)).child(loc(x[1].as_str().unwrap_or("")))))))
            .children(time::of(&d["createdAt"]).map(|m| div().mt(px(10.)).text_size(px(11.5)).text_color(wh(0.4)).child(tf("room.member_since", &[&time::month_year(m)]))))
            .when(rel == "friends" && !a.is_null() && a.s("roomId") != r.room, |d| { let a2 = a.clone(); d.child(line(10.).mt(px(12.)).rounded(px(12.)).bg(wh(0.05)).px(px(12.)).py(px(8.)).child(div().flex_none().size(px(8.)).rounded_full().bg(if a.on("live") { c(0x4ade80) } else { wh(0.3) })).child(div().flex_1().min_w_0().truncate().text_size(px(13.)).text_color(wh(0.8)).child(activity(&a)))
                .children(enter_label(&a).map(|l| div().id("enter").flex_none().h(px(28.)).px(px(10.)).flex().items_center().gap(px(6.)).rounded(px(8.)).bg(c(BRAND)).hover(|d| d.bg(c(0x57a6dc))).text_size(px(12.5)).font_weight(FontWeight::SEMIBOLD).cursor_pointer().when(a.s("action") == "knock", |d| d.child(ic("door-01", 14.))).child(l).on_click(move |_, _, cx| { shell::unpop(cx); shell::close(cx); enter(&a2, cx) })))) })
            .when(!mine, |d| match rel.as_str() {
                "none" => { let (id, me) = (id.clone(), me.clone()); d.child(wide("add", "user-add-01", tt("common.add_friend"), wh(0.08), wh(0.13)).mt(px(12.)).on_click(move |_, _, cx| add(&id, Card::relation(&me), cx))) }
                "outgoing" => { let (id, me) = (id.clone(), me.clone()); d.child(wide("undo", "tick-02", tt(if self.over { "room.withdraw_request" } else { "room.request_sent" }), wh(0.05), wh(0.09)).mt(px(12.)).text_color(wh(0.6)).on_hover(cx.listener(|s, on: &bool, _, cx| { s.over = *on; cx.notify() })).on_click(move |_, _, cx| drop_(&id, None, Card::relation(&me), cx))) }
                "incoming" => { let (i1, i2, m1, m2) = (id.clone(), id.clone(), me.clone(), me.clone()); d.child(line(6.).mt(px(12.)).child(wide("yes", "tick-02", tt("room.accept_request"), c(BRAND), c(0x57a6dc)).flex_1().on_click(move |_, _, cx| add(&i1, Card::relation(&m1), cx))).child(div().id("no").relative().flex_none().size(px(36.)).rounded(px(12.)).bg(wh(0.06)).hover(|d| d.bg(wh(0.1))).flex().items_center().justify_center().cursor_pointer().tip(tt("common.decline")).child(ic("cancel-01", 16.)).on_click(move |_, _, cx| drop_(&i2, None, Card::relation(&m2), cx)))) }
                "friends" => { let (id, name) = (id.clone(), name.clone()); d.child(line(6.).mt(px(12.)).text_size(px(12.)).text_color(wh(0.45)).child(ic("user-check-01", 14.).text_color(wh(0.45))).child(div().flex_1().child(tt("room.youre_friends"))).child(div().id("unfriend").px(px(6.)).py(px(2.)).rounded(px(6.)).text_color(wh(0.4)).cursor_pointer().hover(|d| d.bg(ca(RED, 0.1)).text_color(c(0xff6961))).child(tt("room.remove_friend")).on_click(move |_, _, cx| { let id = id.clone(); shell::unpop(cx); shell::confirm(tf("room.remove_from_your_friends", &[&name]), Some(tt("room.you_wont_see_what_theyre")), tt("room.remove"), true, move |cx| drop_(&id, Some(tt("room.removed_from_your_friends")), |_, _| {}, cx), cx) }))) }
                _ => d,
            })
            // A moderator can act on members; only the owner can act on moderators. Nobody acts on the owner or on themselves.
            .when(self.room.is_some() && r.here && !mine && !r.owner && r.me_mod && (r.role != "moderator" || r.me_owner), |d| {
                let base = format!("/rooms/{}/members/{id}", r.room); let run = |m: &'static str, p: String, v: Option<Value>, ok: &'static str| move |cx: &mut App| { shell::unpop(cx); shell::call(net::send(m, p, v), move |_, cx| shell::toast(Say::Good, tt(ok), cx), cx) };
                let (b1, b2, b3, b4) = (base.clone(), base.clone(), format!("{base}/kick"), base); let (n1, n2) = (name.clone(), name.clone()); let (ctl, is_mod) = (r.control, r.role == "moderator");
                d.child(col(2.).mx(px(-4.)).mt(px(12.)).border_t_1().border_color(wh(0.1)).pt(px(8.))
                    .child(act(if ctl { "cancel-01" } else { "cursor-01" }, tt(if ctl { "room.take_control_back" } else { "room.give_control" }), "ctl").on_click(move |_, _, cx| run("PATCH", b1.clone(), Some(json!({ "canControl": !ctl })), if ctl { "room.control_taken_back" } else { "room.control_given" })(cx)))
                    .when(r.me_owner, |d| d.child(act("shield-01", tt(if is_mod { "room.remove_moderator" } else { "room.make_moderator" }), "mod").on_click(move |_, _, cx| run("PATCH", b2.clone(), Some(json!({ "role": if is_mod { "member" } else { "moderator" } })), if is_mod { "room.moderator_removed" } else { "room.made_moderator" })(cx))))
                    .child(act("logout-03", tt("room.kick_from_room"), "kick").on_click(move |_, _, cx| { shell::unpop(cx); shell::confirm(tf("room.kick_from_the_room", &[&n1]), Some(tt("room.they_leave_the_room_but")), tt("room.kick"), false, run("POST", b3.clone(), None, "room.kicked_from_the_room"), cx) }))
                    .child(act("user-block-01", tt("common.ban"), "ban").text_color(c(0xff6961)).on_click(move |_, _, cx| { shell::unpop(cx); shell::confirm(tf("common.ban_2", &[&n2]), Some(tt("room.theyre_added_to_the_banned")), tt("common.ban"), true, run("DELETE", b4.clone(), None, "room.banned"), cx) })))
            })
    }
}
