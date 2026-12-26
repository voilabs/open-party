//! Public rooms: searched, filtered, and kept fresh without the cards jumping under the reader's eyes.
use std::time::Duration;

use gpui::{AnyElement, Context, Entity, FontWeight, SharedString, Window, div, prelude::*, px};
use serde_json::Value;

use super::report;
use crate::{billing::seats, friends, i18n::{tf, tt}, input::{Input, InputEvent}, kit::{Later as _, *}, net::{self, J as _}, shell::{self, Route}, time};

pub struct Discover { search: Entity<Input>, q: String, live: bool, free: bool, items: Option<Vec<Value>>, next: Option<String>, on: bool, err: String, more: bool, busy: bool, stale: bool, paged: bool, at: Option<i64>, fresh: Vec<Value>, run: usize, typed: usize, joining: String }
impl Discover {
    pub fn new(cx: &mut Context<Self>) -> Self {
        let search = cx.new(|cx| Input::new(tt("discover.search_by_room_or_owner"), cx).most(80)); cx.subscribe(&search, |s: &mut Self, _, e, cx| if matches!(e, InputEvent::Change) { s.typed += 1; let mine = s.typed; cx.later(gpui::Timer::after(Duration::from_millis(300)), move |s, _, cx| { let t = s.search.read(cx).text().trim().to_string(); if s.typed == mine && t != s.q { s.q = t; s.load(cx) } }) }).detach();
        let mut s = Self { search, q: String::new(), live: false, free: false, items: None, next: None, on: true, err: String::new(), more: false, busy: false, stale: false, paged: false, at: None, fresh: vec![], run: 0, typed: 0, joining: String::new() }; s.load(cx); cx.every(30_000, |s, cx| { s.refresh(false, cx); true }); s
    }
    fn path(&self, cursor: Option<&str>) -> String { format!("/rooms/discover?q={}{}{}{}", net::enc(&self.q), if self.live { "&live=true" } else { "" }, if self.free { "&seats=true" } else { "" }, cursor.map_or(String::new(), |c| format!("&cursor={}", net::enc(c)))) }
    fn load(&mut self, cx: &mut Context<Self>) { self.items = None; self.fresh.clear(); self.err.clear(); self.stale = false; self.at = None; self.page(None, cx); cx.notify() }
    fn page(&mut self, cursor: Option<String>, cx: &mut Context<Self>) {
        self.run += 1; let mine = self.run; self.more = cursor.is_some();
        cx.later(net::get(self.path(cursor.as_deref())), move |s, r, _| { if s.run != mine { return } s.more = false; match r { Err(e) => s.err = e.msg, Ok(v) => { s.err.clear(); s.on = v.on("enabled"); s.next = v.opt("next").map(String::from); s.paged = cursor.is_some(); let new = v.a("items").to_vec();
            if let (Some(_), Some(old)) = (&cursor, &mut s.items) { for x in new { if !old.iter().any(|o| o["id"] == x["id"]) { old.push(x) } } } else { s.items = Some(new) } } } });
    }
    /// The first page again. New rooms wait behind a button unless they were asked for; more pages loaded by hand are only updated in place.
    fn refresh(&mut self, asked: bool, cx: &mut Context<Self>) {
        if self.busy || self.more || !self.joining.is_empty() { return } self.busy = true; let mine = self.run;
        cx.later(net::get(self.path(None)), move |s, r, _| { s.busy = false; if s.run != mine { return } match r { Err(_) => s.stale = true, Ok(v) => { s.stale = false; s.err.clear(); s.on = v.on("enabled"); s.at = Some(time::now()); let new = v.a("items").to_vec(); let next = v.opt("next").map(String::from);
            let Some(old) = s.items.take().filter(|_| !asked) else { s.items = Some(new); s.next = next; s.fresh.clear(); s.paged = false; return }; let known = |x: &Value| old.iter().any(|o| o["id"] == x["id"]); s.fresh = new.iter().filter(|x| !known(x)).cloned().collect();
            if s.paged { s.items = Some(old.into_iter().map(|o| new.iter().find(|x| x["id"] == o["id"]).cloned().unwrap_or(o)).collect()) } else { s.items = Some(new.into_iter().filter(|x| known(x)).collect()); s.next = next } } } }); cx.notify();
    }
    fn join(&mut self, r: &Value, cx: &mut Context<Self>) {
        let id = r.s("id").to_string(); if r.on("isMember") { return shell::go(Route::Room(id), cx) } if !self.joining.is_empty() { return } let lock = r.on("hasPassword"); if !lock { self.joining = id.clone() } let me = cx.weak_entity();
        friends::join(id, r.s("name").into(), lock, move |ok, cx| { let _ = me.update(cx, |s, cx| { s.joining.clear(); if !ok { s.load(cx) } }); }, cx); cx.notify();
    }
}
fn empty(title: String, text: String, act: Option<AnyElement>) -> AnyElement { col(0.).mt(px(24.)).rounded(px(28.)).border_1().border_dashed().border_color(ca(FG, 0.15)).px(px(24.)).py(px(64.)).items_center().child(div().font_weight(FontWeight::MEDIUM).child(title)).child(div().mt(px(4.)).max_w(px(448.)).text_center().text_size(px(14.)).line_height(px(20.)).text_color(c(MUTED)).child(text)).children(act.map(|a| div().mt(px(16.)).child(a))).into_any_element() }
fn tag(s: String, bg: gpui::Hsla, ink: gpui::Hsla) -> gpui::Div { div().flex_none().rounded_full().bg(bg).text_color(ink).px(px(8.)).py(px(2.)).text_size(px(12.)).line_height(px(16.)).child(s) }
impl Render for Discover {
    fn render(&mut self, w: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let x = f32::from(w.viewport_size().width); let n = if x >= 1024. { 3 } else if x >= 640. { 2 } else { 1 }; let filtered = !self.q.is_empty() || self.live || self.free; let grid = || div().mt(px(24.)).grid().grid_cols(n).gap(px(12.)).w_full(); let some = self.items.is_some();
        let flip = |id: &'static str, k: &str, on: bool| div().id(id).flex().items_center().gap(px(8.)).cursor_pointer().text_size(px(14.)).child(switch("s", on, false)).child(tt(k));
        let body = if !self.on { empty(tt("discover.public_rooms_are_turned_off"), tt("discover.this_servers_admin_has_turned"), None) } else if !self.err.is_empty() && !some { empty(tt("common.couldnt_load_rooms"), self.err.clone(), Some(btn("again", tt("common.try_again"), V::Outline).on_click(cx.listener(|s, _, _, cx| s.load(cx))).into_any_element())) } else { match &self.items {
            None => grid().children((0..6usize).map(|i| waiting(("w", i), div().h(px(132.)).rounded(px(16.))))).into_any_element(),
            Some(v) if v.is_empty() && self.fresh.is_empty() => if filtered { empty(tt("discover.no_results"), tt("discover.change_your_search_or_filters"), Some(btn("clear", tt("discover.clear_filters"), V::Outline).on_click(cx.listener(|s, _, _, cx| { s.search.update(cx, |i, cx| i.set("", cx)); s.q.clear(); s.live = false; s.free = false; s.load(cx) })).into_any_element())) } else { empty(tt("discover.no_public_rooms_yet"), tt("discover.set_a_rooms_visibility_to"), None) },
            Some(v) => { let v = v.clone(); col(0.).child(grid().children(v.into_iter().map(|r| { let (id, name) = (r.s("id").to_string(), r.s("name").to_string()); let mine = r.on("isMember"); let full = r.n("availableSeats") <= 0. && !mine; let live = r.on("live"); let off = full || !self.joining.is_empty(); let label = tt(if mine { "common.go_to_room" } else if full { "common.full" } else if self.joining == id { "common.joining" } else { "common.join" }); let i2 = id.clone();
                div().id(SharedString::from(id)).min_w_0().flex().flex_col().rounded(px(28.)).bg(c(PANEL)).p(px(21.))
                    .child(div().flex().gap(px(12.)).child(avatar(r.opt("ownerImage"), r.s("owner"), 36., None, cx)).child(div().flex_1().min_w_0().child(line(6.).child(div().min_w_0().truncate().font_weight(FontWeight::SEMIBOLD).child(name.clone())).when(r.on("hasPassword"), |d| d.child(ic("lock", 13.).text_color(c(MUTED))))).child(div().truncate().text_size(px(14.)).text_color(c(MUTED)).child(r.s("owner").to_string())))
                        .child(if live { tag(tt("discover.live"), ca(BRAND, 0.1), c(BRAND)).font_weight(FontWeight::MEDIUM) } else { tag(tt("discover.idle"), c(SOFT), c(MUTED)) }))
                    .child(line(4.).mt(px(16.)).child(div().flex_1().text_size(px(14.)).text_color(c(MUTED)).child(tf("common.members", &[&seats(r.n("members"), r.n("maxMembers"))]))).child(icon_btn("flag", "flag-02", 32., tt("common.report_room")).on_click(move |_, _, cx| report::open(&i2, &name, cx)))
                        .child(btn_sm("join", label, if mine || live { V::Primary } else { V::Outline }).dis(off).on_click(cx.listener(move |s, _, _, cx| if !off { s.join(&r, cx) })))) })))
                .when_some(self.next.clone(), |d, nx| d.child(div().mt(px(24.)).flex().justify_center().child(btn("more", tt(if self.more { "common.loading" } else { "discover.show_more" }), V::Outline).dis(self.more).on_click(cx.listener(move |s, _, _, cx| if !s.more { s.page(Some(nx.clone()), cx); cx.notify() }))))).into_any_element() }
        } };
        col(0.).child(h1(tt("discover.discover_public_rooms"))).child(dim(tt("discover.live_rooms_come_first_rooms"), 14.).mt(px(4.)))
            .child(div().mt(px(24.)).flex().flex_wrap().items_center().gap(px(12.)).child(div().flex_1().min_w(px(240.)).child(lit(div().relative().w_full().h(px(40.)).flex().items_center().gap(px(8.)).rounded(px(12.)).bg(fld(0.16)).hover(|d| d.bg(fld(0.22))).px(px(12.)).text_size(px(14.)).line_height(px(20.)).child(ic("search-01", 16.).text_color(c(MUTED))).child(div().flex_1().min_w_0().child(self.search.clone())), &self.search, w, cx)))
                .child(flip("live", "discover.live_only", self.live).on_click(cx.listener(|s, _, _, cx| { s.live = !s.live; s.load(cx) }))).child(flip("free", "discover.has_space", self.free).on_click(cx.listener(|s, _, _, cx| { s.free = !s.free; s.load(cx) })))
                .child(line(6.).child(if self.busy { div().size(px(32.)).flex().items_center().justify_center().child(spinner_of("refresh", 16.)).into_any_element() } else { icon_btn("again", "refresh", 32., tt("discover.refresh_rooms")).on_click(cx.listener(|s, _, _, cx| s.refresh(true, cx))).into_any_element() }).children(self.at.map(|t| div().text_size(px(12.)).text_color(c(MUTED)).child(tf("discover.last_updated", &[&time::clock(t)]))))))
            .when(!self.fresh.is_empty() && some, |d| d.child(div().mt(px(12.)).flex().justify_center().child(btn_sm("fresh", tf("discover.new_rooms_2", &[&self.fresh.len()]), V::Brand).rounded_full().on_click(cx.listener(|s, _, _, cx| s.refresh(true, cx))))))
            .when(self.stale && some, |d| d.child(line(8.).mt(px(12.)).rounded(px(12.)).border_1().border_color(ca(AMBER, 0.3)).bg(ca(AMBER, 0.1)).px(px(12.)).py(px(8.)).text_size(px(14.)).child(tt("discover.couldnt_refresh_rooms")).child(div().id("r").font_weight(FontWeight::MEDIUM).underline().cursor_pointer().child(tt("common.try_again")).on_click(cx.listener(|s, _, _, cx| s.refresh(true, cx)))).child(div().flex_1()).child(div().id("x").text_color(c(MUTED)).cursor_pointer().child("✕").on_click(cx.listener(|s, _, _, cx| { s.stale = false; cx.notify() })))))
            .child(body)
    }
}
