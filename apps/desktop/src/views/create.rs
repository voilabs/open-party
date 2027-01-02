//! Opening a room, or pasting a link to someone else's.
use std::collections::HashMap;

use gpui::{Animation, AnimationExt as _, App, Context, Entity, FontWeight, SharedString, Window, div, ease_out_quint, prelude::*, px};
use serde_json::{Value, json};

use crate::{billing, i18n::{tf, tt}, input::{Input, InputEvent}, kit::{Later as _, *}, net::{self, J as _, app_url}, shell::{self, Item, Route, Say, data}};

/// Where the room's browser runs: each region is timed from here and the closest one with room is taken unless the person picks.
pub struct Regions { pub at: String, list: Vec<Value>, allowed: bool, /// A role on sale would let you pick.
    sale: bool, ms: HashMap<String, Option<u32>>, touched: bool }
impl Regions {
    pub fn new(at: &str, cx: &mut Context<Self>) -> Self { cx.later(net::get("/regions"), |s, r, cx| if let Ok(v) = r { s.allowed = v.on("allowed"); s.sale = v.on("sale"); s.list = v.a("regions").to_vec(); if s.allowed { s.measure(cx) } }); Self { at: at.into(), list: vec![], allowed: false, sale: false, ms: HashMap::new(), touched: !at.is_empty() } }
    fn measure(&mut self, cx: &mut Context<Self>) {
        self.ms.clear();
        for r in self.list.clone() { let id = r.s("id").to_string(); cx.later(net::timed(r.s("pingUrl")), |s, v, _| { s.ms.insert(id, v);
            if !s.touched && s.list.iter().all(|r| s.ms.contains_key(r.s("id"))) && let Some(b) = s.list.iter().filter(|r| r.on("up")).filter_map(|r| Some((s.ms[r.s("id")]?, r.s("id")))).min() { s.at = b.1.into() } }) }
    }
    fn name(&self, r: &Value) -> String { if self.list.iter().filter(|x| x.s("label") == r.s("label")).count() > 1 { format!("{} · {}", r.s("label"), r.s("id")) } else { r.s("label").into() } }
}
fn tone(ms: u32) -> gpui::Hsla { c(if ms < 80 { 0x4ade80 } else if ms < 160 { 0xfbbf24 } else { 0xf87171 }) }
impl Render for Regions {
    fn render(&mut self, w: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        if self.list.is_empty() || !(self.allowed || self.sale) { return div().into_any_element() } let (at, mark) = placed("regions", w, cx); let cur = self.list.iter().find(|r| r.s("id") == self.at);
        let d = div().id("region").relative().child(mark).h(px(32.)).px(px(12.)).flex().items_center().gap(px(6.)).rounded_full().text_size(px(13.)).text_color(c(MUTED)).cursor_pointer().hover(|d| d.bg(ca(FG, 0.06)).text_color(c(FG))).child(format!("{}:", tt("common.region")));
        if !self.allowed { return d.child(div().text_color(c(FG)).child(tt("common.automatic"))).child(premium()).tip(tt("common.chosen_automatically_with_premium_you")).on_click(|_, _, cx| { shell::close(cx); shell::go(Route::Settings("plans".into()), cx) }).into_any_element() }
        d.child(div().font_weight(FontWeight::MEDIUM).text_color(c(BRAND)).child(cur.map_or_else(|| tt("common.measuring"), |r| self.name(r)))).children(self.ms.get(&self.at).copied().flatten().map(|ms| div().text_color(tone(ms)).child(tf("common.ms", &[&ms])))).child(ic("arrow-down-01", 14.).text_color(c(MUTED)))
            .on_click(cx.listener(move |s, _, _, cx| { let b = *at.read(cx); let me = cx.entity();
                let mut l = vec![Item::head(tt("common.server_region"))]; for r in &s.list { let (id, me, up) = (r.s("id").to_string(), me.clone(), r.on("up"));
                    let (n, col) = if !up { (tt("common.full"), c(MUTED)) } else { match s.ms.get(&id) { None => (tt("common.measuring"), c(MUTED)), Some(None) => (tt("common.unreachable"), c(MUTED)), Some(Some(v)) => (tf("common.ms", &[v]), tone(*v)) } };
                    l.push(Item::new(None, s.name(r), { let id = id.clone(); move |_, cx| me.update(cx, |s, cx| { s.touched = true; s.at = id.clone(); cx.notify() }) }).note(n, col).dot(s.at == id).off(!up)) }
                l.push(Item::sep()); let me = me.clone(); l.push(Item::new(None, tt("common.measure_again"), move |_, cx| me.update(cx, |s, cx| { s.measure(cx); cx.notify() }))); shell::menu_as(b, shell::Side::Below, 256., shell::Look::Room, l, cx) })).into_any_element()
    }
}

pub struct Create { join: bool, name: Entity<Input>, link: Entity<Input>, pass: Entity<Input>, max: Entity<Input>, region: Entity<Regions>, public: bool, more: bool, busy: bool, quality: u32, fps: u32, codec: String, view: String, guests: bool }
pub fn open(cx: &mut App) {
    let v = cx.new(|cx| {
        let me = data(cx).me.s("name").to_string(); let m = billing::mine(cx); let hint = if me.is_empty() { tt("common.movie_night") } else { tf("common.s_room", &[&me]) }; let own = |k: &str, or: f64| m[k].as_f64().unwrap_or(or);
        let cap = m["maxMembers"].as_f64().or(data(cx).cfg["roomMaxMembers"].as_f64()).unwrap_or(50.); let top = own("maxQuality", 720.).min(data(cx).cfg["maxQuality"].as_f64().unwrap_or(1080.)); let up_to = if billing::limitless(cap) { tt("common.unlimited") } else { tf("common.up_to", &[&cap]) };
        let s = Create { join: false, name: cx.new(|cx| Input::new(hint, cx).most(60).grab()), link: cx.new(|cx| Input::new(format!("{}/invite/…", app_url().split("//").last().unwrap_or_default()), cx).most(300).grab()), pass: cx.new(|cx| Input::new("", cx).most(128).secret()), max: cx.new(|cx| Input::new(up_to, cx).most(7).digits()), region: cx.new(|cx| Regions::new("", cx)),
            public: false, more: false, busy: false, quality: [1080, 720, 480].into_iter().find(|q| *q as f64 <= top).unwrap_or(480), fps: [60, 48, 30].into_iter().find(|f| *f as f64 <= own("maxFps", 30.)).unwrap_or(24), codec: "h264".into(), view: "desktop".into(), guests: false };
        for i in [&s.name, &s.link, &s.pass, &s.max] { cx.subscribe(i, |s: &mut Create, _, e, cx| match e { InputEvent::Submit => s.done(cx), InputEvent::Change => cx.notify(), _ => {} }).detach() }
        // The best picture the plan gives; a lower one the person saved still wins.
        cx.later(net::get("/me/preferences"), |s: &mut Create, r, _| if let Ok(p) = r { let q = p.n("defaultQuality") as u32; if q > 0 && q < 720 { s.quality = s.quality.min(q) } if let Some(v) = p.opt("defaultViewport") { s.view = v.into() } }); s
    });
    shell::dialog(tt("common.new_room"), None, 460., v.into(), cx)
}
impl Create {
    fn turn(&mut self, join: bool, cx: &mut Context<Self>) { self.join = join; shell::retitle(tt(if join { "common.join_room" } else { "common.new_room" }), None, cx); if join { let i = self.link.clone(); shell::in_window(cx, move |w, cx| i.read(cx).focus(w)) } cx.notify() }
    fn done(&mut self, cx: &mut Context<Self>) {
        if self.join { let l = self.link.read(cx).text().to_string(); shell::close(cx); if !shell::open_link(&l, cx) { shell::toast(Say::Bad, tt("common.that_doesnt_look_like_an"), cx) } return }
        if self.busy { return } self.busy = true; let some = |i: &Entity<Input>| Some(i.read(cx).text().trim().to_string()).filter(|s| !s.is_empty()); let region = Some(self.region.read(cx).at.clone()).filter(|s| !s.is_empty());
        let mut v = json!({ "visibility": if self.public { "public" } else { "private" }, "quality": self.quality, "fps": self.fps, "codec": self.codec, "viewport": self.view, "defaultCanControl": self.guests });
        for (k, x) in [("name", some(&self.name).map(Value::from)), ("password", some(&self.pass).map(Value::from)), ("region", region.map(Value::from)), ("maxMembers", some(&self.max).and_then(|s| s.parse::<u32>().ok()).map(Value::from))] { if let Some(x) = x { v[k] = x } }
        cx.later(net::post("/rooms", v), |s, r, cx| { s.busy = false; match r { Ok(r) => { shell::close(cx); shell::refresh_rooms(cx); shell::go(Route::Room(r.s("id").into()), cx) } Err(e) => shell::oops(&e, cx) } }); cx.notify();
    }
}
fn foot(id: &'static str, icon: &'static str, s: String) -> gpui::Stateful<gpui::Div> { div().id(id).flex().items_center().gap(px(6.)).text_size(px(14.)).font_weight(FontWeight::MEDIUM).text_color(c(BRAND)).cursor_pointer().hover(|d| d.underline()).child(ic(icon, 16.).text_color(c(BRAND))).child(s) }
impl Render for Create {
    fn render(&mut self, w: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let cfg = data(cx).cfg.clone(); let closed = cfg["roomCreationEnabled"].as_bool() == Some(false) && data(cx).me.s("role") != "admin"; let locked = |k: &str| cfg.a("locked").iter().any(|x| x == k); let me = cx.entity();
        let body = if self.join { let off = self.link.read(cx).is_empty();
            col(20.).child(row(tt("common.invite_link"), lit(field(&self.link).h(px(44.)), &self.link, w, cx))).child(line(12.).justify_between().child(div().when(!closed, |d| d.child(foot("new", "add-01", tt("common.create_new_room")).on_click(cx.listener(|s, _, _, cx| s.turn(false, cx)))))).child(btn("join", tt("common.join"), V::Primary).px(px(20.)).dis(off).on_click(cx.listener(move |s, _, _, cx| if !off { s.done(cx) }))))
        } else if closed { col(20.).child(div().text_color(c(MUTED)).child(tt("common.opening_new_rooms_is_off"))).child(foot("link", "link-01", tt("common.join_with_link")).on_click(cx.listener(|s, _, _, cx| s.turn(true, cx)))) } else {
            let pick = |f: fn(&mut Create, String)| { let me = me.clone(); move |v: String, _: &mut Window, cx: &mut App| me.update(cx, |s, cx| { f(s, v); cx.notify() }) };
            let mut cells: Vec<gpui::Div> = vec![row(tt("common.max_people"), lit(field(&self.max), &self.max, w, cx))]; if shell::feature(cx, "passwords") { cells.push(row(tt("common.password_optional"), lit(field(&self.pass), &self.pass, w, cx))) }
            if !locked("quality") { let l = billing::quality(cx); cells.push(row(tt("common.quality"), select("q", self.quality, l, false, w, cx, pick(|s, v| s.quality = v.parse().unwrap_or(720))).w_full())) } if !locked("fps") { let l = billing::fps(true, cx); cells.push(row(tt("common.smoothness"), select("fps", self.fps, l, false, w, cx, pick(|s, v| s.fps = v.parse().unwrap_or(30))).w_full())) }
            if !locked("codec") { cells.push(row(tt("common.video_format"), select("codec", &self.codec, choices([("h264", "H.264"), ("vp8", "VP8")]), false, w, cx, pick(|s, v| s.codec = v)).w_full())) } if !locked("viewport") { cells.push(row(tt("common.screen"), select("vp", &self.view, choices([("desktop", tt("common.desktop")), ("mobile", tt("common.mobile"))]), false, w, cx, pick(|s, v| s.view = v)).w_full())) }
            let up = billing::could_be_better(cx) && (!locked("quality") || !locked("fps"));
            col(20.).child(col(6.).child(line(8.).justify_between().child(div().text_size(px(14.)).font_weight(FontWeight::MEDIUM).child(tt("common.room_name"))).child(self.region.clone())).child(lit(field(&self.name).h(px(44.)).text_size(px(15.)), &self.name, w, cx)))
                .when(shell::feature(cx, "public"), |d| d.child(div().child(div().id("pub").flex().items_start().gap(px(14.)).rounded(px(16.)).bg(c(SOFT)).p(px(16.)).cursor_pointer().child(div().flex_1().min_w_0().child(div().font_weight(FontWeight::MEDIUM).child(tt("common.make_it_public"))).child(rise(if self.public { "p1" } else { "p0" }, div().mt(px(2.)).text_size(px(13.)).line_height(px(18.)).text_color(c(MUTED)).child(tt(if self.public { "common.shows_up_in_discover_anyone" } else { "common.only_people_you_invite_can" }))))).child(switch("sw", self.public, false)).on_click(cx.listener(|s, _, _, cx| { s.public = !s.public; cx.notify() })))))
                .child(div().id("more").flex().items_center().gap(px(6.)).text_size(px(14.)).text_color(c(MUTED)).cursor_pointer().hover(|d| d.text_color(c(FG))).child(ic(if self.more { "arrow-down-01" } else { "arrow-right-01" }, 15.).text_color(c(MUTED))).child(tt("common.advanced_settings")).on_click(cx.listener(|s, _, _, cx| { s.more = !s.more; cx.notify() })))
                .when(self.more, |d| d.child(col(16.).relative().child(div().grid().grid_cols(2).gap(px(12.)).children(cells)).when(up, |d| d.child(line(6.).flex_wrap().text_size(px(14.)).text_color(c(MUTED)).child(tt("common.higher_quality_and_frame_rates")).child(div().id("up").text_color(c(BRAND)).cursor_pointer().hover(|d| d.underline()).child(tt("common.upgrade_to_premium")).on_click(|_, _, cx| { shell::close(cx); shell::go(Route::Settings("plans".into()), cx) }))))
                    .child(div().id("guests").flex().items_center().justify_between().gap(px(16.)).text_size(px(14.)).cursor_pointer().child(tt("common.guests_can_control_the_browser")).child(switch("sw", self.guests, false)).on_click(cx.listener(|s, _, _, cx| { s.guests = !s.guests; cx.notify() }))).with_animation("adv", Animation::new(std::time::Duration::from_millis(260)).with_easing(ease_out_quint()), |d, v| d.opacity(v).top(px(-8. * (1. - v))))))
                .child(line(12.).justify_between().child(foot("link", "link-01", tt("common.join_with_link")).on_click(cx.listener(|s, _, _, cx| s.turn(true, cx)))).child(btn("create", tt("common.create"), V::Primary).px(px(24.)).dis(self.busy).on_click(cx.listener(|s, _, _, cx| s.done(cx)))))
        };
        rise(SharedString::from(if self.join { "join" } else { "create" }), body)
    }
}
