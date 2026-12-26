//! Your rooms: a new one, a link to someone else's, the coming film nights, and public rooms to look into.
use std::{collections::HashMap, rc::Rc};

use gpui::{App, Context, Entity, FontWeight, SharedString, Window, div, prelude::*, px};
use serde_json::{Value, json};

use super::{create, night::{self, Ticket}};
use crate::{billing::seats, friends, i18n::{tf, tt}, input::{Input, InputEvent}, kit::{Later as _, *}, lend, net::{self, J as _}, shell::{self, Route, Say, data}, time};

pub struct Home { link: Entity<Input>, search: Entity<Input>, filter: &'static str, public: Vec<Value>, err: String, pins: HashMap<String, (u32, Value)>, tickets: HashMap<String, Entity<Ticket>> }
fn matches(r: &Value, f: &str) -> bool { match f { "live" => r.on("live"), "idle" => !r.on("live"), "pinned" => !r["pinnedAt"].is_null(), "owned" => r.s("role") == "owner", _ => true } }
/// Changes one room in the list everybody shows.
pub fn touch(id: &str, k: &str, v: Value, cx: &mut App) { if let Some(r) = cx.global_mut::<shell::Data>().rooms.iter_mut().flatten().find(|r| r.s("id") == id) { r[k] = v } cx.refresh_windows() }
impl Home {
    pub fn new(cx: &mut Context<Self>) -> Self {
        let link = cx.new(|cx| Input::new("https://…/invite/…", cx).most(300)); let search = cx.new(|cx| Input::new(tt("dashboard.search_rooms"), cx).most(60));
        cx.subscribe(&link, |s: &mut Self, _, e, cx| if matches!(e, InputEvent::Submit) { s.join(cx) }).detach(); cx.subscribe(&search, |_, _, e, cx| if matches!(e, InputEvent::Change) { cx.notify() }).detach();
        let mut s = Self { link, search, filter: "all", public: vec![], err: String::new(), pins: HashMap::new(), tickets: HashMap::new() }; s.load(cx); cx.every(15_000, |s, cx| { s.load(cx); true }); s
    }
    fn load(&mut self, cx: &mut Context<Self>) {
        cx.later(net::get("/rooms"), |s, r, cx| match r { Ok(Value::Array(mut a)) => { s.err.clear(); for x in &mut a { if let Some(p) = s.pins.get(x.s("id")) { x["pinnedAt"] = p.1.clone() } } cx.global_mut::<shell::Data>().rooms = Some(a) } Err(e) => { if e.status == 403 && data(cx).rooms.is_none() { shell::go(Route::Terms, cx) } s.err = e.msg } _ => {} });
        if shell::feature(cx, "public") { cx.later(net::get("/rooms/public"), |s, r, _| if let Ok(Value::Array(mut a)) = r { a.truncate(6); s.public = a }); }
    }
    fn join(&mut self, cx: &mut Context<Self>) { let l = self.link.read(cx).text().to_string(); if !shell::open_link(&l, cx) { shell::toast(Say::Bad, tt("common.that_doesnt_look_like_an"), cx) } }
    /// Shown at once; the newest press for a room wins over answers and undos that come later.
    fn pin(&mut self, id: String, name: String, on: bool, quiet: bool, cx: &mut Context<Self>) {
        let rev = self.pins.get(&id).map_or(1, |p| p.0 + 1); let was = data(cx).rooms.iter().flatten().find(|r| r.s("id") == id).map(|r| r["pinnedAt"].clone()).unwrap_or_default(); let v = if on { json!(time::now()) } else { Value::Null }; self.pins.insert(id.clone(), (rev, v.clone())); touch(&id, "pinnedAt", v, cx);
        cx.later(net::send("PUT", format!("/rooms/{id}/pin"), Some(json!({ "pinned": on }))), move |s, r, cx| { if s.pins.get(&id).map(|p| p.0) != Some(rev) { return } s.pins.remove(&id);
            match r { Err(e) => { touch(&id, "pinnedAt", was, cx); shell::oops(&e, cx) } Ok(v) => { touch(&id, "pinnedAt", v["pinnedAt"].clone(), cx); if !quiet { let me = cx.weak_entity(); let (i, n) = (id.clone(), name.clone());
                shell::toast_as(format!("pin-{id}"), Say::Plain, if on { tf("dashboard.pinned", &[&name]) } else { tt("dashboard.unpinned") }, None, 5., Some((tt("common.undo").into(), Rc::new(move |_, cx| { let _ = me.update(cx, |s, cx| s.pin(i.clone(), n.clone(), !on, true, cx)); }))), cx) } } } });
    }
    fn end(&mut self, id: String, name: String, cx: &mut Context<Self>) {
        let me = cx.weak_entity(); shell::confirm(tf("common.end", &[&name]), Some(tt("common.the_browser_closes_and_the")), tt("common.end_2"), true, move |cx| shell::call(net::send("DELETE", format!("/rooms/{id}"), None), move |_, cx| { if shell::room(cx).is_some_and(|r| r.read(cx).id == id) { shell::leave_room(cx) } let _ = me.update(cx, |s, cx| s.load(cx)); }, cx), cx)
    }
    fn plan(id: String, night: Value, cx: &mut App) { let i = id.clone(); night::plan(id, night, Rc::new(move |n, cx| touch(&i, "night", n, cx)), cx) }
    fn card(&self, r: &Value, here: bool, lent: bool, w: &mut Window, cx: &mut Context<Self>) -> gpui::Stateful<gpui::Div> {
        let id = r.s("id").to_string(); let name = r.s("name").to_string(); let live = r.on("live"); let role = r.s("role").to_string(); let pinned = !r["pinnedAt"].is_null(); let own = role == "owner"; let private = r.s("visibility") == "private"; let (night, has_night) = (r["night"].clone(), !r["night"].is_null());
        let go = { let id = id.clone(); move |_: &gpui::ClickEvent, _: &mut Window, cx: &mut App| shell::go(Route::Room(id.clone()), cx) }; let mark = |n: &'static str| ic(n, 14.).text_color(c(MUTED)); let (at, spot) = placed(SharedString::from(format!("lend {id}")), w, cx);
        div().id(SharedString::from(id.clone())).min_w_0().flex().flex_col().rounded(px(28.)).border_1().border_color(ca(FG, 0.)).bg(c(PANEL)).p(px(24.)).hover(|d| d.border_color(ca(FG, 0.2)))
            .child(line(12.).justify_between().text_size(px(13.)).text_color(c(MUTED)).child(line(6.).when(live, |d| d.text_color(c(BRAND))).child(div().size(px(6.)).rounded_full().bg(if live { c(BRAND) } else { ca(MUTED, 0.5) })).child(tt(if here { "dashboard.youre_here" } else if live { "common.live" } else { "common.asleep" })))
                .child(line(8.).when(lent, |d| d.child(ic("wifi-01", 14.).text_color(c(GREEN)))).when(r.on("hasPassword"), |d| d.child(mark("lock"))).when(!private, |d| d.child(mark("globe-02"))).child(tt(match role.as_str() { "owner" => "common.owner", "moderator" => "common.moderator", _ => "dashboard.member" }))))
            .child(div().id("in").mt(px(16.)).cursor_pointer().on_click(go.clone()).truncate().text_size(px(20.)).line_height(px(28.)).font_family("DM Snug").font_weight(FontWeight::SEMIBOLD).child(name.clone())).child(div().id("in2").cursor_pointer().on_click(go.clone()).mt(px(4.)).truncate().text_size(px(14.)).line_height(px(20.)).text_color(c(MUTED)).child(if live { r.opt("title").map_or_else(|| tt("dashboard.browser_on"), String::from) } else { tt("dashboard.starts_when_you_enter") }))
            .child(line(6.).mt(px(28.)).when(live, |d| d.child(line(4.).text_size(px(14.)).text_color(c(MUTED)).child(ic("user-group", 15.).text_color(c(MUTED))).child(format!("{}", r.n("viewers"))))).child(div().flex_1())
                .child(icon_btn_as("pin", if pinned { "pin-off" } else { "pin" }, 32., 16., if pinned { c(BRAND) } else { c(MUTED) }, tt(if pinned { "common.unpin" } else { "common.pin" })).on_click({ let (id, name) = (id.clone(), name.clone()); cx.listener(move |s, _, _, cx| { cx.stop_propagation(); s.pin(id.clone(), name.clone(), !pinned, false, cx) }) }))
                .when(role != "member" && !has_night, |d| { let (id, night) = (id.clone(), night.clone()); d.child(icon_btn("night", "calendar-add-01", 32., tt("night.plan_a_film_night")).on_click(move |_, _, cx| { cx.stop_propagation(); Self::plan(id.clone(), night.clone(), cx) })) })
                .when(own, |d| { let (id, name) = (id.clone(), name.clone()); d.child(div().relative().child(spot).child(icon_btn_as("lend", "wifi-01", 32., 16., if lent { c(GREEN) } else { c(MUTED) }, crate::i18n::t("Use my internet in this room", "Bu odada benim internetimi kullan")).on_click(move |_, _, cx| { cx.stop_propagation(); let b = *at.read(cx); let v = cx.new(|cx| LendCard { room: id.clone(), name: name.clone(), private, _s: cx.observe(&shell::lender(cx), |_, _, cx| cx.notify()) }); shell::pop(b, shell::Side::Below, 340., v.into(), cx) }))) })
                .when(own, |d| { let (id, name) = (id.clone(), name.clone()); d.child(icon_btn("end", "delete-02", 32., tt("dashboard.end_room")).on_click(cx.listener(move |s, _, _, cx| { cx.stop_propagation(); s.end(id.clone(), name.clone(), cx) }))) })
                .child(btn_sm("open", tt(if here { "common.back_to_the_room" } else if live { "common.join" } else { "common.open" }), if live { V::Primary } else { V::Outline }).ml(px(4.)).on_click(move |e, w, cx| { cx.stop_propagation(); go(e, w, cx) })))
    }
}
/// The internet switch of one room, from the list.
struct LendCard { room: String, name: String, private: bool, _s: gpui::Subscription }
impl Render for LendCard { fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement { col(4.).child(lend::row_for(&self.room, &self.name, self.private, cx)).children(lend::startup(cx)) } }

pub fn columns(w: &Window) -> u16 { let x = f32::from(w.viewport_size().width); if x >= 1280. { 3 } else if x >= 640. { 2 } else { 1 } }
/// A heading whose lines are about as long as each other, like the browser's `text-wrap: balance`.
pub fn balanced(s: &str, most: f32, size: f32, w: &mut Window) -> gpui::Div {
    let style = w.text_style(); let font = gpui::Font { weight: FontWeight::SEMIBOLD, family: "DM Snug".into(), ..style.font() };
    let mut wide = |t: &str| { let t: SharedString = t.to_string().into(); let run = gpui::TextRun { len: t.len(), font: font.clone(), color: style.color, background_color: None, underline: None, strikethrough: None }; f32::from(w.text_system().shape_line(t, px(size), &[run], None).width) };
    let words: Vec<&str> = s.split(' ').collect(); let all = wide(s); let out = div().flex().flex_col().text_size(px(size)).snug().whitespace_nowrap(); if all <= most { return out.child(s.to_string()) }
    let lines = (all / most).ceil(); let mut limit = all / lines; let fit = |limit: f32, wide: &mut dyn FnMut(&str) -> f32| { let mut v: Vec<String> = vec![]; for x in &words { match v.last_mut() { Some(l) if wide(&format!("{l} {x}")) <= limit => { l.push(' '); l.push_str(x) } _ => v.push(x.to_string()) } } v };
    let mut v = fit(limit, &mut wide); while v.len() as f32 > lines && limit < most { limit += 6.; v = fit(limit, &mut wide) } out.children(v)
}
impl Render for Home {
    fn render(&mut self, w: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let n = columns(w); let rooms = data(cx).rooms.clone(); let here = shell::room(cx).map(|r| r.read(cx).id.clone()); let lent = shell::lender(cx).read(cx).lent.as_ref().map(|l| l.0.clone()); let q = self.search.read(cx).text().trim().to_lowercase(); let f = self.filter;
        let card = || div().rounded(px(28.)).bg(c(PANEL)).p(px(33.)).min_w_0(); let h = |s: String| div().text_size(px(24.)).line_height(px(32.)).snug().child(s); let grid = || div().grid().grid_cols(n).gap(px(16.)).w_full(); let side = f32::from(w.viewport_size().width) >= 1024.;
        let hero = card().relative().overflow_hidden().min_h(px(212.)).flex().flex_col().justify_center().items_start().child(div().absolute().right(px(24.)).bottom(px(-4.)).child(birds(212.)))
            .child(balanced(&tt("dashboard.what_are_we_watching_tonight"), 352., 36., w).relative().line_height(px(38.9))).child(div().relative().mt(px(10.)).max_w(px(372.)).text_size(px(16.)).line_height(px(22.)).text_color(c(MUTED)).child(tt("dashboard.open_a_room_send_the")))
            .child(btn_ic("new", "add-01", tt("dashboard.open_a_new_room"), V::Primary).relative().mt(px(20.)).h(px(44.)).px(px(20.)).text_size(px(15.)).on_click(|_, _, cx| create::open(cx)));
        let paste = card().flex().flex_col().justify_center().child(div().text_size(px(20.)).line_height(px(29.)).snug().child(tt("dashboard.got_an_invite_link"))).child(div().mt(px(4.)).text_color(c(MUTED)).child(tt("dashboard.paste_it_here_and_go"))).child(lit(field(&self.link), &self.link, w, cx).mt(px(16.)).h(px(44.)))
            .child(btn("join", tt("common.join_room"), V::Soft).mt(px(10.)).h(px(44.)).text_size(px(15.)).child(ic("arrow-right-01", 18.)).on_click(cx.listener(|s, _, _, cx| s.join(cx))));
        let mut nights: Vec<Value> = rooms.iter().flatten().filter(|r| !r["night"].is_null()).cloned().collect(); nights.sort_by_key(|r| time::of(&r["night"]["at"])); self.tickets.retain(|k, _| nights.iter().any(|r| r.s("id") == k));
        let tickets: Vec<_> = nights.iter().map(|r| { let id = r.s("id").to_string(); let e = self.tickets.entry(id.clone()).or_insert_with(|| { let i = id.clone(); cx.new(|cx| Ticket::new(id, Some(r.s("name").into()), r["night"].clone(), r.s("role") != "member", false, Rc::new(move |n, cx| touch(&i, "night", n, cx)), cx)) }).clone(); e.update(cx, |t, _| { t.night = r["night"].clone(); t.name = Some(r.s("name").into()) }); div().child(e) }).collect();
        let all = rooms.clone().unwrap_or_default(); let mut shown: Vec<Value> = all.iter().filter(|r| matches(r, f) && (q.is_empty() || format!("{} {}", r.s("name"), r.s("title")).to_lowercase().contains(&q))).cloned().collect(); shown.sort_by_key(|r| (-(r.n("pinnedAt") as i64), !r.on("live"), -(r.n("viewers") as i64)));
        let tools = rooms.is_some() && (all.len() > 3 || !q.is_empty() || f != "all" || all.iter().any(|r| !r["pinnedAt"].is_null()));
        col(0.).child(div().flex().gap(px(16.)).when(!side, |d| d.flex_col()).child(hero.map(|d| if side { d.flex_basis(px(0.)).map(|mut d| { d.style().flex_grow = Some(1.55); d }) } else { d })).child(paste.map(|d| if side { d.flex_basis(px(0.)).flex_grow() } else { d })))
            .when(!tickets.is_empty(), |d| d.child(h(tt("night.coming_up")).mt(px(48.))).child(grid().items_start().mt(px(20.)).children(tickets)))
            .child(h(tt("dashboard.your_rooms")).mt(px(48.)))
            .when(rooms.is_none() && self.err.is_empty(), |d| d.child(grid().mt(px(20.)).children((0..3usize).map(|i| waiting(("w", i), div().h(px(196.)).rounded(px(28.)))))))
            .when(!self.err.is_empty() && rooms.is_none(), |d| d.child(col(0.).mt(px(20.)).rounded(px(28.)).bg(c(PANEL)).px(px(24.)).py(px(56.)).items_center().child(div().font_weight(FontWeight::MEDIUM).child(tt("common.couldnt_load_rooms"))).child(dim(self.err.clone(), 14.).mt(px(4.)).text_center()).child(btn("again", tt("common.try_again"), V::Outline).mt(px(20.)).on_click(cx.listener(|s, _, _, cx| s.load(cx))))))
            .when(rooms.as_ref().is_some_and(Vec::is_empty), |d| d.child(col(0.).mt(px(20.)).rounded(px(28.)).border_1().border_dashed().border_color(ca(FG, 0.15)).px(px(24.)).py(px(64.)).items_center().child(div().text_size(px(20.)).line_height(px(28.)).snug().child(tt("dashboard.no_rooms_yet"))).child(div().mt(px(6.)).max_w(px(384.)).text_center().text_color(c(MUTED)).child(tt("dashboard.open_a_room_and_share")))))
            .when(tools, |d| d.child(div().mt(px(20.)).flex().flex_wrap().items_center().gap(px(12.)).child(div().w(px(320.)).child(lit_r(field(&self.search).px(px(16.)).rounded_full(), 20., &self.search, w, cx))).children([("all", "common.all"), ("live", "common.live"), ("idle", "common.asleep"), ("owned", "dashboard.mine"), ("pinned", "dashboard.pinned_2")].map(|(v, k)| { let on = f == v;
                div().id(v).ml(px(-6.)).h(px(36.)).px(px(14.)).flex().items_center().gap(px(4.)).rounded_full().border_1().text_size(px(14.)).cursor_pointer().map(|d| if on { d.border_color(ca(BRAND, 0.4)).bg(ca(BRAND, 0.1)).text_color(c(BRAND)) } else { d.border_color(ca(FG, 0.08)).text_color(c(MUTED)).hover(|d| d.text_color(c(FG))) }).child(tt(k)).child(div().opacity(0.7).child(all.iter().filter(|r| matches(r, v)).count().to_string())).on_click(cx.listener(move |s, _, _, cx| { s.filter = v; cx.notify() })) }))))
            .when(tools && shown.is_empty(), |d| d.child(line(12.).mt(px(32.)).text_size(px(14.)).text_color(c(MUTED)).child(if !q.is_empty() { tf("dashboard.no_rooms_match", &[&q]) } else { tt(if f == "pinned" { "dashboard.you_have_no_pinned_rooms" } else { "dashboard.no_rooms_match_this_filter" }) }).child(btn_sm("clear", tt("dashboard.show_all_rooms"), V::Outline).on_click(cx.listener(|s, _, _, cx| { s.filter = "all"; s.search.update(cx, |i, cx| i.set("", cx)); cx.notify() })))))
            .child(grid().mt(px(if tools { 16. } else { 20. })).children(shown.iter().map(|r| self.card(r, here.as_deref() == Some(r.s("id")), lent.as_deref() == Some(r.s("id")), w, cx)).collect::<Vec<_>>()))
            .when(!self.public.is_empty(), |d| d.child(line(16.).items_end().mt(px(64.)).justify_between().child(h(tt("common.public_rooms_2"))).child(div().id("all").text_size(px(14.)).text_color(c(BRAND)).cursor_pointer().hover(|d| d.underline()).child(tt("dashboard.see_all")).on_click(|_, _, cx| shell::go(Route::Discover, cx))))
                .child(grid().gap(px(12.)).mt(px(16.)).children(self.public.iter().map(|r| { let (id, name, lock) = (r.s("id").to_string(), r.s("name").to_string(), r.on("hasPassword"));
                    div().id(SharedString::from(format!("pub {id}"))).min_w_0().rounded(px(28.)).border_1().border_color(ca(FG, 0.)).bg(c(PANEL)).p(px(20.)).cursor_pointer().hover(|d| d.border_color(ca(FG, 0.2))).child(line(8.).font_weight(FontWeight::SEMIBOLD).when(r.on("live"), |d| d.child(div().flex_none().size(px(6.)).rounded_full().bg(c(BRAND)))).child(div().min_w_0().truncate().child(name.clone())).when(lock, |d| d.child(ic("lock", 13.).text_color(c(MUTED))))).child(div().mt(px(4.)).truncate().text_size(px(14.)).text_color(c(MUTED)).child(tf("dashboard.people", &[&r.s("owner"), &seats(r.n("members"), r.n("maxMembers"))])))
                        .on_click(move |_, _, cx| friends::join(id.clone(), name.clone(), lock, |_, _| {}, cx)) }))))
    }
}
