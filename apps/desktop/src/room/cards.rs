//! What floats over the picture: why there is none, the break, the poll, the wheel, the ready check, the first tour; and the small
//! windows a poll and a wheel are made in.
use std::{cell::RefCell, sync::Arc, time::{Duration, Instant}};

use gpui::{Animation, AnimationExt as _, AnyElement, App, Bounds, Context, Corners, Entity, FontWeight, Pixels, RenderImage, SharedString, Window, anchored, canvas, deferred, div, ease_out_quint, point, prelude::*, px, relative};
use serde_json::{Value, json};

use super::{Do, Kind, Room, Status};
use crate::{badges, i18n::{tf, tt}, input::{Input, InputEvent}, kit::*, net::J as _, prefs, shell::{self, Route, Say}, time};

/// The arrow beside whoever holds the browser.
pub fn hand(at: f32) -> gpui::Div { two("hand", "hand-edge", at, BRAND, 0x0b0d10) }
fn two(a: &'static str, b: &'static str, at: f32, fill: u32, edge: u32) -> gpui::Div { div().relative().flex_none().size(px(at)).child(ic(b, at).text_color(c(edge)).absolute().inset_0()).child(ic(a, at).text_color(c(fill)).absolute().inset_0()) }
fn mmss(s: i64) -> String { format!("{}:{:02}", s / 60, s % 60) }
fn card() -> gpui::Div { div().flex_none().rounded(px(16.)).border_1().border_color(ca(FG, 0.08)).bg(ca(PANEL, 0.97)).p(px(12.)).text_size(px(14.)).line_height(px(20.)).shadow_lg().occlude() }
fn small_x(id: &'static str) -> gpui::Stateful<gpui::Div> { div().id(id).flex_none().text_color(c(MUTED)).cursor_pointer().hover(|d| d.text_color(c(FG))).child("✕") }

impl Room {
    pub fn pings_view(&self, pic: Bounds<Pixels>) -> Vec<AnyElement> {
        self.pings.iter().map(|p| { let col = css(&p.color); let (x, y) = (pic.size.width * p.x, pic.size.height * p.y);
            let ring = |n: usize, late: f32| div().absolute().rounded_full().border_2().border_color(col).with_animation(SharedString::from(format!("ping {} {n}", p.k)), Animation::new(Duration::from_millis(2200)), move |d, v| { let t = ((v * 2.2 - late) / 1.1).max(0.); let t = if t > 2. { 1. } else { t.fract() }; let e = 1. - (1. - t).powi(2); let s = 44. * (0.2 + 1.4 * e); d.size(px(s)).left(px(-s / 2.)).top(px(-s / 2.)).opacity(1. - e) });
            div().absolute().left(x).top(y).child(ring(0, 0.)).child(ring(1, 0.25)).child(div().absolute().left(px(14.)).top(px(14.)).rounded_full().bg(col).px(px(8.)).py(px(2.)).text_size(px(11.)).line_height(px(16.)).font_weight(FontWeight::SEMIBOLD).text_color(wh(1.)).whitespace_nowrap().child(p.name.clone())
                .with_animation(("ping-n", p.k), Animation::new(Duration::from_millis(2200)), |d, v| d.opacity(((1. - v) * 6.).min(1.)))).into_any_element() }).collect()
    }
    pub fn floats_view(&self, pic: Bounds<Pixels>) -> Vec<AnyElement> {
        self.floats.iter().map(|f| div().absolute().left(pic.size.width * (0.08 + f.x * 0.84)).flex().flex_col().items_center().child(emoji(f.e.clone(), 36.)).child(div().mt(px(4.)).rounded_full().bg(dark(0.6)).px(px(8.)).py(px(2.)).text_size(px(11.)).line_height(px(16.)).text_color(wh(1.)).whitespace_nowrap().child(f.name.clone()))
            .with_animation(("float", f.k), Animation::new(Duration::from_millis(2500)), |d, v| { let up = if v < 0.12 { 20. * v / 0.12 } else { let t = (v - 0.12) / 0.88; 20. + 240. * (1. - (1. - t).powi(2)) }; d.bottom(px(24. + up)).opacity(if v < 0.12 { v / 0.12 } else if v > 0.8 { (1. - v) / 0.2 } else { 1. }) }).into_any_element()).collect()
    }
    pub fn status_view(&self, s: &Status, r: f32, cx: &mut Context<Self>) -> gpui::Div {
        let gone = self.elapsed(); let stop = s.kind == Kind::Stop; let md = self.is_mod(); let start = s.act == Some(Do::Start);
        let act = s.act.clone().filter(|a| (stop || gone >= if *a == Do::Reconnect { 5 } else { 20 }) && (*a != Do::Start || md));
        let mark: AnyElement = if stop { div().size(px(56.)).rounded(px(18.)).border_1().border_color(wh(0.1)).bg(wh(0.05)).flex().items_center().justify_center().text_size(px(20.)).font_weight(FontWeight::SEMIBOLD).text_color(wh(0.7)).child("!").into_any_element() }
            else { div().relative().size(px(48.)).child(div().absolute().inset_0().rounded_full().border_2().border_color(wh(0.1))).child(canvas(|_, _, _| {}, |b, _, w, _| arc(b, w)).absolute().inset_0()).into_any_element() };
        div().rounded(px(r)).overflow_hidden().bg(ca(0x09090b, 0.86)).occlude().flex().items_center().justify_center().child(div().w(px(360.)).max_w(relative(0.9)).flex().flex_col().items_center().text_center().child(mark)
            .child(div().mt(px(20.)).text_size(px(18.)).line_height(px(26.)).font_weight(FontWeight::SEMIBOLD).text_color(wh(1.)).child(s.title.clone())).when(!s.text.is_empty(), |d| d.child(div().mt(px(6.)).text_size(px(14.)).line_height(px(20.)).text_color(wh(0.55)).child(s.text.clone())))
            .when(!stop, |d| d.child(line(8.).mt(px(12.)).text_size(px(12.)).text_color(wh(0.4)).child(format!("{:02}:{:02}", gone / 60, gone % 60)).when(gone >= 15, |d| d.child(tt("room.taking_longer_than_expected")))))
            .children(act.map(|a| { let l = tt(match a { Do::Start => "room.open_the_browser_again", Do::Reconnect => "room.connect_now", Do::Reload => "room.reload_page", Do::Ws => "room.try_websocket" }); btn("status-do", l, V::Primary).mt(px(24.)).on_click(cx.listener(move |s, _, _, cx| s.act(a.clone(), cx))) }))
            .when(start && md, |d| d.child(div().mt(px(8.)).text_size(px(12.)).text_color(wh(0.4)).child(tt("room.if_it_closed_because_no"))))
            .when(stop, |d| d.child(div().id("status-out").mt(px(12.)).text_size(px(14.)).text_color(wh(0.5)).cursor_pointer().hover(|d| d.text_color(wh(1.))).child(tt("room.back_to_rooms")).on_click(cx.listener(|s, _, _, cx| s.exit(cx))))))
    }
    /// For a moment after the picture comes: how good it is, and thanks to whom.
    pub fn chip_tick(&mut self, cx: &App) {
        self.sale = crate::billing::top(cx).is_object(); crate::media::smooth::allow(self.has("smooth"));
        let (q, fps, prem, free) = self.plan(cx); let key = if self.live() && (prem || free) { format!("{q} {fps} {prem}") } else { String::new() }; if key != self.chip.0 { self.chip = (key.clone(), (!key.is_empty()).then(Instant::now)) }
    }
    /// `height` is what really comes: a browser window lower than the chosen quality gives no more lines than it has.
    fn plan(&self, cx: &App) -> (i64, i64, bool, bool) { let r = &self.room; let q = r["height"].as_i64().or(r["quality"].as_i64()).unwrap_or(720); let f = r["fps"].as_i64().unwrap_or(30); let p = r["plan"].s("name"); (q, f, self.sale && p == "premium" && (q > 720 || f > 30), p == "free" && self.you.on("isOwner") && crate::billing::top(cx)["maxQuality"].as_i64().is_some_and(|t| t > q)) }
    pub fn chip_view(&self, pic: Bounds<Pixels>, on: bool, cx: &mut Context<Self>) -> Option<AnyElement> {
        self.chip.1.filter(|t| on && t.elapsed().as_secs() < 9)?; let (q, fps, prem, _) = self.plan(cx); let role = &self.room["plan"]["role"]; let owner = self.member(self.room.s("ownerId")).map(|m| m.s("name").to_string());
        let b = line(8.).id("chip").rounded_full().border_1().border_color(wh(0.1)).bg(dark(0.6)).py(px(6.)).pl(px(10.)).pr(px(8.)).text_size(px(12.5)).line_height(px(18.)).text_color(wh(1.)).occlude()
            .when(prem, |d| d.map(|d| match role.opt("badge").and_then(|b| badges::badge(b, 15.)) { Some(b) => d.child(b), None => d.child(div().size(px(8.)).rounded_full().bg(css(role.opt("color").unwrap_or("#E0A100")))) })).child(div().font_weight(FontWeight::SEMIBOLD).child(format!("{q}p · {fps} FPS")))
            .map(|d| if prem { d.child(div().pr(px(4.)).text_color(wh(0.6)).child(owner.map_or_else(|| tt("room.premium_room"), |o| tf("room.premium_from", &[&o])))) } else { d.child(div().id("up").text_color(wh(0.7)).cursor_pointer().hover(|d| d.text_color(wh(1.)).underline()).child(tt("room.get_1080p_with_premium")).on_click(|_, _, cx| shell::go(Route::Settings("subscription".into()), cx))) })
            .child(div().id("chip-x").size(px(20.)).rounded_full().flex().items_center().justify_center().cursor_pointer().hover(|d| d.bg(wh(0.1))).child(ic("cancel-01", 12.).text_color(wh(0.5))).on_click(cx.listener(|s, _, _, cx| { s.chip.1 = None; cx.notify() })));
        Some(div().absolute().left(pic.left() + px(12.)).child(b).with_animation("chip-in", Animation::new(Duration::from_millis(350)).with_easing(ease_out_quint()), { let y = pic.bottom() - px(48.); move |d, v| d.opacity(v).top(y + px(8. * (1. - v))) }).into_any_element())
    }

    pub fn cards_view(&self, b: Bounds<Pixels>, cx: &mut Context<Self>) -> AnyElement {
        let mut d = div().absolute().left(b.left() + px(12.)).top(b.top() + px(12.)).w(b.size.width - px(24.)).max_h(b.size.height - px(24.)).flex().flex_col().items_center().gap(px(8.)); let now = time::now(); let there = now + self.skew;
        if let Some(t) = self.sleep.filter(|t| t - now <= 60_000) { let s = ((t - now) as f64 / 1000.).ceil().max(0.) as i64;
            d = d.child(rise("sleep", div().w_full().max_w(px(560.)).flex_none().overflow_hidden().rounded(px(18.)).bg(ca(0x121518, 0.95)).border_1().border_color(wh(0.1)).p(px(10.)).pl(px(16.)).text_color(wh(1.)).shadow_lg().occlude().flex().items_center().gap(px(12.)).child(ic("moon-02", 20.).text_color(c(BRAND))).child(div().flex_1().min_w_0().text_size(px(15.)).line_height(px(20.)).child(format!("{} {}", tf("room.seconds", &[&s]), tt("room.until_you_leave_the_room"))))
                .child(div().id("sleep-x").h(px(40.)).px(px(16.)).rounded_full().flex().items_center().text_size(px(14.)).text_color(wh(0.75)).cursor_pointer().hover(|d| d.bg(wh(0.1)).text_color(wh(1.))).child(tt("common.close")).on_click(cx.listener(|s, _, _, cx| { s.set_sleep(None); shell::toast(Say::Plain, tt("room.sleep_timer_turned_off"), cx); cx.notify() })))
                .child(div().id("sleep-more").h(px(40.)).px(px(16.)).rounded_full().bg(wh(1.)).flex().items_center().text_size(px(14.)).font_weight(FontWeight::MEDIUM).text_color(c(0x10161b)).cursor_pointer().hover(|d| d.bg(wh(0.9))).child(tt("room.15_more_min")).on_click(cx.listener(|s, _, _, cx| { if let Some(t) = s.sleep { s.set_sleep(Some(t + 15 * 60_000)) } cx.notify() })))
                .child(div().absolute().left_0().bottom_0().h(px(2.)).w(relative(s as f32 / 60.)).bg(c(BRAND))))) }
        if self.brk.is_object() { d = d.child(self.break_view(there, cx)) }
        let hid = self.poll_hidden == self.poll.s("id"); if self.poll.is_object() && !hid { d = d.child(div().w_full().flex().justify_end().child(self.poll_view(there, cx))) }
        if self.wheel.is_object() && self.wheel_hidden != self.wheel.s("id") { d = d.child(div().w_full().flex().justify_end().child(self.wheel_view(there, cx))) }
        if self.poll.is_object() && hid { let left = ((self.poll.n("deadline") as i64 - there) as f64 / 1000.).ceil().max(0.) as i64; let over = self.poll.on("closed") || left == 0;
            d = d.child(div().w_full().flex().justify_end().child(line(4.).id("poll-pill").rounded_full().bg(dark(0.75)).px(px(12.)).py(px(6.)).text_size(px(12.)).line_height(px(16.)).text_color(wh(1.)).cursor_pointer().occlude().hover(|d| d.bg(dark(0.85))).child("📊").map(|d| if over { d.child(tf("room.results_votes", &[&self.poll.n("total")])) } else { d.when(!self.poll["mine"].is_null(), |d| d.child(div().text_color(c(BRAND)).child("✓"))).child(tt("room.poll_2")).child(div().when(left <= 10, |d| d.text_color(c(0xffb900))).child(mmss(left))) }).on_click(cx.listener(|s, _, _, cx| { s.poll_hidden.clear(); cx.notify() })))) }
        d.into_any_element()
    }
    fn break_view(&self, there: i64, cx: &mut Context<Self>) -> AnyElement {
        let b = &self.brk; let left = ((b.n("deadline") as i64 - there) as f64 / 1000.).ceil().max(0.) as i64; let last = left > 0 && left <= 10; let mini = self.brk_small && left > 10; let md = self.is_mod(); let ext = self.brk_asked.is_some();
        let chip = |id: &'static str, k: &str| div().id(id).rounded_full().bg(wh(0.15)).px(px(8.)).py(px(2.)).text_size(px(12.)).line_height(px(16.)).cursor_pointer().hover(|d| d.bg(wh(0.25))).child(tt(k));
        let room = b.n("deadline") as i64 - b["startedAt"].as_i64().unwrap_or(b.n("deadline") as i64) + 120_000 <= 1_800_000;
        let d = line(12.).flex_none().max_w_full().rounded_full().px(px(16.)).py(px(8.)).text_size(px(14.)).line_height(px(20.)).text_color(wh(1.)).shadow_lg().occlude().bg(if left == 0 { ca(BRAND, 0.9) } else if last { ca(0xbb4d00, 0.9) } else { dark(0.75) }).child("☕")
            .map(|d| if mini { d.child(div().font_weight(FontWeight::MEDIUM).child(mmss(left))) } else if left == 0 { d.child(div().font_weight(FontWeight::MEDIUM).child(tt("room.breaks_over_carry_on"))) } else { d.child(line(5.).child(div().font_weight(FontWeight::MEDIUM).child(mmss(left))).child(div().text_color(wh(0.7)).child(tf("room.called_a_break_3", &[&b.s("by")])))) })
            .when(!mini && md && left > 0 && room, |d| d.child(chip("brk-more", "room.2_min").when(ext, |d| d.opacity(0.5)).on_click(cx.listener(|s, _, _, cx| if s.brk_asked.is_none() { let id = s.brk["id"].clone(); if s.tell(json!({ "t": "break-extend", "id": id }), cx) { s.brk_asked = Some(Instant::now()); cx.notify() } }))))
            .when(!mini && md && left > 0, |d| d.child(chip("brk-end", "room.end").on_click(cx.listener(|s, _, _, cx| { let id = s.brk["id"].clone(); s.tell(json!({ "t": "break-cancel", "id": id }), cx); }))))
            .when(left > 10, |d| d.child(div().id("brk-fold").px(px(4.)).text_color(wh(0.7)).cursor_pointer().hover(|d| d.text_color(wh(1.))).tip(tt(if mini { "room.expand_break" } else { "room.collapse_break" })).child(if mini { "›" } else { "‹" }).on_click(cx.listener(|s, _, _, cx| { s.brk_small = !s.brk_small; cx.notify() }))));
        if last { d.with_animation("brk-pulse", Animation::new(Duration::from_secs(2)).repeat(), |d, v| d.opacity(0.5 + 0.5 * (v * std::f32::consts::PI).cos().abs())).into_any_element() } else { d.into_any_element() }
    }
    fn poll_view(&self, there: i64, cx: &mut Context<Self>) -> AnyElement {
        let p = &self.poll; let left = ((p.n("deadline") as i64 - there) as f64 / 1000.).ceil().max(0.) as i64; let over = p.on("closed") || left == 0; let counts: Vec<i64> = p.a("counts").iter().map(|x| x.as_i64().unwrap_or(0)).collect(); let total = p.n("total") as i64; let top = counts.iter().copied().max().unwrap_or(0); let wins = counts.iter().filter(|c| **c == top).count(); let mine = p["mine"].as_u64();
        let state = if over { tt(if top > 0 && wins > 1 { "room.finished_tied" } else { "room.resolved" }) } else { tf("room.left_3", &[&(left / 60), &format!("{:02}", left % 60)]) }; let close = (self.is_mod() || p.s("by") == shell::me_id(cx)) && !over;
        let opts: Vec<AnyElement> = p.a("opts").iter().enumerate().map(|(i, o)| { let n = counts.get(i).copied().unwrap_or(0); let part = if total > 0 { n as f32 / total as f32 } else { 0. }; let (me, win) = (mine == Some(i as u64), over && top > 0 && n == top); let was = part;
            div().id(("opt", i)).relative().w_full().overflow_hidden().rounded(px(12.)).border_1().border_color(if me { c(BRAND) } else { ca(FG, 0.08) }).px(px(12.)).py(px(8.)).when(!over, |d| d.cursor_pointer().when(!me, |d| d.hover(|d| d.border_color(c(MUTED))))).child(div().absolute().top_0().bottom_0().left_0().bg(ca(BRAND, if win { 0.25 } else { 0.1 })).with_animation(SharedString::from(format!("bar {i} {n}/{total}")), Animation::new(Duration::from_millis(500)).with_easing(ease_out_quint()), move |d, v| d.w(relative(was * (0.6 + 0.4 * v)))))
                .child(div().relative().flex().items_center().gap(px(8.)).child(div().flex_1().min_w_0().child(format!("{}{}", if me { "✓ " } else { "" }, o.as_str().unwrap_or("")))).child(div().text_color(c(MUTED)).child(format!("{}%", (part * 100.).round())))).on_click(cx.listener(move |s, _, _, cx| if !over { let id = s.poll["id"].clone(); s.tell(json!({ "t": "poll-vote", "id": id, "choice": i }), cx); })).into_any_element() }).collect();
        rise("poll-in", card().w(px(320.)).child(div().flex().items_start().gap(px(8.)).child(div().flex_1().min_w_0().child(div().text_size(px(11.)).line_height(px(16.)).text_color(c(MUTED)).child(format!("{} · {state}", p.s("byName")))).child(div().mt(px(2.)).font_weight(FontWeight::MEDIUM).child(p.s("q").to_string()))).child(small_x("poll-x").tip(tt("room.hide_poll")).on_click(cx.listener(|s, _, _, cx| { s.poll_hidden = s.poll.s("id").into(); cx.notify() }))))
            .child(col(6.).mt(px(8.)).children(opts)).child(div().mt(px(8.)).flex().items_center().text_size(px(11.)).line_height(px(16.)).text_color(c(MUTED)).child(div().flex_1().child(tf("room.votes", &[&total, &if !over && mine.is_none() { tt("room.tap_an_option_to_vote") } else { String::new() }]))).when(close, |d| d.child(div().id("poll-end").font_weight(FontWeight::MEDIUM).text_color(c(FG)).cursor_pointer().hover(|d| d.underline()).child(tt("room.end_now")).on_click(cx.listener(|s, _, _, cx| { let id = s.poll["id"].clone(); s.tell(json!({ "t": "poll-close", "id": id }), cx); }))))))
    }
    fn wheel_view(&self, there: i64, cx: &mut Context<Self>) -> AnyElement {
        let w = &self.wheel; let end = (w.n("at") + w.n("dur")) as i64; let done = there >= end; let won = w.a("opts").get(w.n("result") as usize).and_then(Value::as_str).unwrap_or("").to_string();
        rise("wheel-in", card().w(px(280.)).child(line(8.).mb(px(8.)).child(div().flex_1().min_w_0().truncate().text_size(px(11.)).text_color(c(MUTED)).child(tf("room.spun_the_wheel", &[&w.s("byName")]))).child(small_x("wheel-x").tip(tt("room.hide_wheel")).on_click(cx.listener(|s, _, _, cx| { s.wheel_hidden = s.wheel.s("id").into(); cx.notify() }))))
            .child(disc(w, end - self.skew))
            .child(div().mt(px(12.)).rounded(px(12.)).px(px(12.)).py(px(8.)).text_center().bg(if done { ca(BRAND, 0.2) } else { wh(0.04) }).map(|d| if done { d.child(div().text_size(px(11.)).line_height(px(16.)).text_color(c(MUTED)).child(tt("room.result"))).child(div().text_size(px(16.)).line_height(px(23.)).font_weight(FontWeight::SEMIBOLD).child(won)) } else { d.child(div().text_size(px(13.)).text_color(c(MUTED)).child(tt("room.spinning"))) })))
    }

    pub fn ready_view(&self, b: Bounds<Pixels>, cx: &mut Context<Self>) -> Option<AnyElement> {
        let r = &self.ready; if !r.is_object() { return None } let now = time::now(); let me = shell::me_id(cx); let cd = r.n("countdownAt") as i64; let all = r.a("participants"); let ans = |id: &str| r["answers"].s(id).to_string();
        if cd > 0 { let left = (((cd + 3000 - now) as f64 / 1000.).ceil() as i64).min(3); if left < -1 { return None }
            return Some(div().absolute().left(b.left()).top(b.top()).w(b.size.width).h(b.size.height).flex().items_center().justify_center().child(div().size(px(128.)).rounded_full().bg(dark(0.6)).flex().items_center().justify_center().text_size(px(60.)).font_weight(FontWeight::SEMIBOLD).text_color(wh(1.)).child(if left > 0 { left.to_string() } else { tt("room.go") }).with_animation(("cd", (left + 2) as usize), Animation::new(Duration::from_millis(300)).with_easing(ease_out_quint()), |d, v| d.opacity(0.4 + 0.6 * v))).into_any_element()) }
        let secs = ((r.n("deadline") as i64 - now) as f64 / 1000.).ceil() as i64; if secs <= 0 { return None } let pick = |k: &str| all.iter().filter(|p| ans(p.s("id")) == k).collect::<Vec<_>>(); let (yes, wait, open) = (pick("ready"), pick("wait"), pick("")); let n = all.len(); let mine = ans(&me); let asked = all.iter().any(|p| p.s("id") == me); let boss = self.is_mod() || r.s("by") == me; let told = self.remind.0 == r.s("id");
        let faces = div().flex().children(yes.iter().take(8).enumerate().map(|(i, p)| div().when(i > 0, |d| d.ml(px(-6.))).rounded_full().border_2().border_color(c(PANEL)).child(avatar(p.opt("image"), p.s("name"), 22., None, cx))));
        let list = self.ready_open.then(|| col(12.).id("answers").mt(px(8.)).max_h(px(220.)).overflow_y_scroll().children([(tt("common.waiting_for_an_answer"), &open), (tt("room.one_minute"), &wait), (tt("common.ready"), &yes)].into_iter().filter(|x| !x.1.is_empty()).map(|(l, ps)| div().child(div().mb(px(4.)).text_size(px(11.)).font_weight(FontWeight::MEDIUM).text_color(c(MUTED)).child(format!("{l} · {}", ps.len()))).child(col(4.).children(ps.iter().map(|p| line(8.).child(avatar(p.opt("image"), p.s("name"), 22., None, cx)).child(div().truncate().child(p.s("name").to_string())).when(p.s("id") == me, |d| d.child(div().rounded_full().bg(c(SOFT)).px(px(6.)).text_size(px(10.)).text_color(c(MUTED)).child(tt("room.you_2"))))))))));
        let say = |id: &'static str, k: &str, a: &'static str, on: bool, cx: &mut Context<Self>| btn_sm(id, tt(k), if on { V::Primary } else { V::Outline }).flex_1().h(px(36.)).on_click(cx.listener(move |s, _, _, cx| { let id = s.ready["id"].clone(); s.tell(json!({ "t": "ready-answer", "id": id, "a": a }), cx); }));
        let small = |id: &'static str, k: &str| div().id(id).mt(px(8.)).w_full().text_center().text_size(px(12.)).cursor_pointer().child(tt(k));
        let line1 = tf("room.ready_2", &[&if r.s("by") == me { tt("room.you_asked_everyone") } else { tf("room.is_asking", &[&r.s("byName")]) }, &yes.len(), &n]);
        let d = card().w(px(360.)).p(px(16.)).child(line(0.).justify_between().child(div().text_size(px(16.)).font_weight(FontWeight::SEMIBOLD).child(tt("room.ready"))).child(div().text_size(px(12.)).text_color(c(MUTED)).child(tf("room.sec", &[&secs])))).child(div().mt(px(2.)).text_size(px(12.)).line_height(px(16.)).text_color(c(MUTED)).child(line1))
            .child(div().mt(px(12.)).h(px(6.)).rounded_full().bg(c(SOFT)).child(div().h_full().rounded_full().bg(c(BRAND)).w(relative(yes.len() as f32 / n.max(1) as f32))))
            .child(line(8.).mt(px(12.)).text_size(px(12.)).child(faces).when(!wait.is_empty(), |d| d.child(div().text_color(c(0xffb900)).child(tf("room.asked_for_a_minute", &[&wait.len()])))).when(!open.is_empty(), |d| d.child(div().text_color(c(MUTED)).child(tf("room.waiting_for", &[&open.len()])))))
            .child(line(4.).id("answers-b").mt(px(8.)).text_size(px(12.)).text_color(c(MUTED)).cursor_pointer().hover(|d| d.text_color(c(FG))).child(tt(if self.ready_open { "room.hide_answers" } else { "room.show_answers" })).child(ic(if self.ready_open { "arrow-up-01" } else { "arrow-down-01" }, 12.).text_color(c(MUTED))).on_click(cx.listener(|s, _, _, cx| { s.ready_open = !s.ready_open; cx.notify() }))).children(list)
            .when(asked, |d| d.child(line(8.).mt(px(12.)).child(say("im", "room.im_ready", "ready", mine == "ready", cx)).child(say("one", "room.one_minute", "wait", mine == "wait", cx))))
            .when(told && self.remind.1 > 0 && mine.is_empty() && now - self.remind.1 < 6000, |d| d.child(div().mt(px(8.)).rounded(px(8.)).bg(ca(BRAND, 0.1)).px(px(12.)).py(px(6.)).text_center().text_size(px(12.)).font_weight(FontWeight::MEDIUM).text_color(c(BRAND)).child(tt("room.waiting_for_your_answer"))))
            .when(boss && !open.is_empty(), |d| { let dl = r.n("deadline") as i64; if told { d.child(div().mt(px(8.)).text_center().text_size(px(12.)).text_color(c(MUTED)).child(tt("room.reminder_sent"))) } else if now - (dl - 30_000) > 10_000 && dl - now >= 8000 { d.child(small("remind", "room.remind_the_others").font_weight(FontWeight::MEDIUM).text_color(c(BRAND)).hover(|d| d.underline()).on_click(cx.listener(|s, _, _, cx| { let id = s.ready["id"].clone(); s.tell(json!({ "t": "ready-remind", "id": id }), cx); }))) } else { d } })
            .when(boss, |d| d.child(small("ready-x", "room.cancel").text_color(c(MUTED)).hover(|d| d.text_color(c(FG))).on_click(cx.listener(|s, _, _, cx| { let id = s.ready["id"].clone(); s.tell(json!({ "t": "ready-cancel", "id": id }), cx); }))));
        Some(div().absolute().left(b.left()).top(b.top() + px(16.)).w(b.size.width).flex().justify_center().child(rise("ready-in", d)).into_any_element())
    }

    /// The browser is about to close: is anybody there?
    pub fn expiry_view(&self, cx: &mut Context<Self>) -> Option<AnyElement> {
        if !self.expiry.is_object() || self.status().is_some() { return None } let idle = self.expiry.s("kind") == "idle"; let left = ((self.expiry.n("at") as i64 - time::now()) as f64 / 1000.).ceil().max(0.) as i64;
        let words = format!("{} {} {}", tt(if idle { "room.no_one_has_touched_the" } else { "room.this_session_is_reaching_its" }), tf("room.sec", &[&left]), tt("room.from_now"));
        let d = div().w(px(384.)).rounded(px(24.)).border_1().border_color(wh(0.1)).bg(c(0x141416)).p(px(28.)).flex().flex_col().items_center().text_center().text_color(wh(1.)).shadow_lg().child(div().size(px(48.)).rounded(px(12.)).bg(wh(0.05)).flex().items_center().justify_center().child(ic(if idle { "moon-02" } else { "clock-01" }, 22.).text_color(wh(0.7))))
            .child(div().mt(px(20.)).text_size(px(20.)).font_weight(FontWeight::SEMIBOLD).child(tt(if idle { "room.still_here" } else { "room.the_session_is_almost_over" }))).child(div().mt(px(8.)).text_size(px(14.)).line_height(px(20.)).text_color(wh(0.6)).child(words))
            .child(btn("here", tt(if idle { "room.im_here_carry_on" } else { "common.ok" }), V::Primary).mt(px(24.)).h(px(44.)).w_full().font_weight(FontWeight::SEMIBOLD).on_click(cx.listener(move |s, _, _, cx| { if idle { s.send(json!({ "t": "keepalive" })); } s.expiry = Value::Null; cx.notify() })));
        Some(over(8, dark(0.65), move |_| div().flex().items_center().justify_center().child(rise("expiry", d)).into_any_element()))
    }

    // ---- the first look around ----
    fn tour_stops(&self) -> Vec<(&'static str, &'static str, &'static str)> {
        let bare = self.fs.on || self.theatre; let mut v = vec![("surface", "common.the_shared_browser", "room.this_is_a_shared_browser"), ("bar", "room.control_and_sound", "room.one_person_drives_at_a_2")]; if self.panel && !self.fs.on { v.push(("panel", "room.chat_queue_people", "room.chat_add_links_to_the")) } if !bare || self.panel { v.push((if bare { "p-invite" } else { "invite" }, "room.bring_your_friends", "room.create_an_invite_link_and")) } v
    }
    fn tour_end(&mut self, cx: &mut Context<Self>) { self.tour = None; prefs::set(&format!("ow:room-tour:v1:{}", self.my_id()), true); cx.notify() }
    pub fn tour_key(&mut self, k: &str, cx: &mut Context<Self>) { let n = self.tour_stops().len(); let i = self.tour.unwrap_or(0); cx.stop_propagation(); match k { "escape" => self.tour_end(cx), "right" => self.tour = Some((i + 1).min(n - 1)), "left" => self.tour = Some(i.saturating_sub(1)), _ => return } cx.notify() }
    pub fn tour_view(&self, window: &Window, cx: &mut Context<Self>) -> Option<AnyElement> {
        let i = self.tour?; let stops = self.tour_stops(); let n = stops.len(); let i = i.min(n - 1); let (k, title, body) = stops[i]; let b = self.spots.borrow().get(k).copied()?; let v = window.viewport_size(); let (w, h) = (f32::from(v.width), f32::from(v.height));
        let (bx, by, bw, bh) = (f32::from(b.left()) - 6., f32::from(b.top()) - 6., f32::from(b.size.width) + 12., f32::from(b.size.height) + 12.); let below = by + bh - 6. + 180. < h; let top = if below { (by + bh + 6.).min(h - 200.) } else { (by - 6. - 190.).max(12.) }; let left = (bx + bw / 2. - 160.).min(w - 332.).max(12.);
        let shade = |l: f32, t: f32, w: f32, h: f32| div().absolute().left(px(l)).top(px(t)).w(px(w.max(0.))).h(px(h.max(0.))).bg(dark(0.55)); let me = cx.entity(); let (m1, m2, m3, m4) = (me.clone(), me.clone(), me.clone(), me);
        let card = div().id("tour").absolute().left(px(left)).top(px(top)).w(px(320.)).occlude().rounded(px(20.)).border_1().border_color(ca(FG, 0.08)).bg(c(PANEL)).p(px(20.)).shadow_lg().child(div().text_size(px(12.)).text_color(c(MUTED)).child(format!("{} / {n}", i + 1))).child(div().mt(px(4.)).text_size(px(16.)).font_weight(FontWeight::SEMIBOLD).child(tt(title))).child(div().mt(px(6.)).text_size(px(14.)).line_height(px(22.)).text_color(c(MUTED)).child(tt(body)))
            .child(line(8.).mt(px(16.)).child(div().id("skip").text_size(px(14.)).text_color(c(MUTED)).cursor_pointer().hover(|d| d.text_color(c(FG))).child(tt("room.skip")).on_click(move |_, _, cx| m1.update(cx, |s, cx| s.tour_end(cx)))).child(div().flex_1()).when(i > 0, |d| d.child(btn_sm("back", tt("common.back"), V::Ghost).on_click(move |_, _, cx| m2.update(cx, |s, cx| { s.tour = Some(i - 1); cx.notify() }))))
                .child(btn_sm("next", tt(if i < n - 1 { "room.next_2" } else { "common.done" }), V::Primary).on_click(move |_, _, cx| m3.update(cx, |s, cx| if i < n - 1 { s.tour = Some(i + 1); cx.notify() } else { s.tour_end(cx) }))));
        Some(over(9, wh(0.), move |_| div().absolute().top_0().left_0().size_full().on_any_mouse_down(move |_, _, cx| m4.update(cx, |s, cx| s.tour_end(cx))).child(shade(0., 0., w, by)).child(shade(0., by + bh, w, h - by - bh)).child(shade(0., by, bx, bh)).child(shade(bx + bw, by, w - bx - bw, bh)).child(div().absolute().left(px(bx)).top(px(by)).w(px(bw)).h(px(bh)).rounded(px(18.)).border_2().border_color(c(BRAND))).child(card.on_any_mouse_down(|_, _, cx| cx.stop_propagation())).into_any_element()))
    }
    pub fn show_keys(&mut self, cx: &mut Context<Self>) {
        struct Keys(gpui::WeakEntity<Room>);
        impl Render for Keys { fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement { let me = self.0.clone(); let click = tt("room.click");
            let rows: [(&[&str], &str); 11] = [(&["?"], "room.open_this_list"), (&["P"], "room.open_close_panel"), (&["M"], "room.mute_unmute"), (&["F"], "room.full_screen"), (&["C"], "room.theatre_mode"), (&["L"], "room.lock_the_mouse"), (&["Z"], "room.magnifier"), (&["T"], "voice.microphone_on_off"), (&["Shift", "Esc"], "room.release_the_keyboard_from_the"), (&["Ctrl", "V"], "room.paste_your_clipboard_into_the"), (&["Alt", ""], "room.point_something_out_to_everyone")];
            col(0.).children(rows.into_iter().enumerate().map(|(i, (ks, l))| div().when(i > 0, |d| d.border_t_1().border_color(ca(FG, 0.08))).flex().items_center().justify_between().py(px(10.)).text_size(px(14.)).child(tt(l)).child(line(4.).children(ks.iter().map(|k| div().min_w(px(28.)).rounded(px(8.)).border_1().border_color(ca(FG, 0.08)).bg(c(SOFT)).px(px(8.)).py(px(2.)).text_center().text_size(px(12.)).child(if k.is_empty() { click.clone() } else { k.to_string() }))))))
                .child(btn_sm("again", tt("room.show_the_tour_again"), V::Outline).mt(px(16.)).w_full().on_click(move |_, _, cx| { shell::close(cx); let _ = me.update(cx, |s, cx| { s.tour = Some(0); cx.notify() }); })) } }
        let me = cx.weak_entity(); let v = cx.new(|_| Keys(me)); shell::dialog(tt("room.keyboard_shortcuts"), Some(tt("room.once_you_click_the_shared")), 460., v.into(), cx)
    }
}
/// Over the whole window, wherever the room itself ends.
pub fn over(rank: usize, bg: gpui::Hsla, f: impl FnOnce(&Window) -> AnyElement + 'static) -> AnyElement {
    struct Whole(Option<Box<dyn FnOnce(&Window) -> AnyElement>>, gpui::Hsla);
    impl IntoElement for Whole { type Element = gpui::Component<Self>; fn into_element(self) -> Self::Element { gpui::Component::new(self) } }
    impl RenderOnce for Whole { fn render(self, w: &mut Window, _: &mut App) -> impl IntoElement { let v = w.viewport_size(); let inner = (self.0.expect("once"))(w); div().w(v.width).h(v.height).relative().occlude().bg(self.1).flex().items_center().justify_center().child(inner) } }
    deferred(anchored().position(point(px(0.), px(0.))).child(Whole(Some(Box::new(f)), bg))).with_priority(rank).into_any_element()
}
/// A quarter of a ring that goes round.
fn arc(b: Bounds<Pixels>, w: &mut Window) {
    let t = (time::now() % 1000) as f32 / 1000. * std::f32::consts::TAU; let r = f32::from(b.size.width) / 2. - 1.; let c0 = b.center(); let at = |a: f32| point(c0.x + px(r * a.cos()), c0.y + px(r * a.sin()));
    let mut p = gpui::PathBuilder::stroke(px(2.)); p.move_to(at(t)); for i in 1..=16 { p.line_to(at(t + i as f32 / 16. * std::f32::consts::FRAC_PI_2)) } if let Ok(p) = p.build() { w.paint_path(p, c(BRAND)) } w.request_animation_frame();
}

// ---- the wheel ----
const TINTS: [&str; 8] = ["#4f97c8", "#f472b6", "#fbbf24", "#4ade80", "#a78bfa", "#fb923c", "#2dd4bf", "#f87171"];
/// Where it stops: the winner under the pointer, a little off its middle. The offset comes from the spin's id, so every screen stops alike.
fn last_angle(w: &Value) -> f64 { let seg = 360. / w.a("opts").len().max(1) as f64; let mut h = 0i32; for u in w.s("id").encode_utf16() { h = h.wrapping_mul(31).wrapping_add(u as i32) } 6. * 360. - (w.n("result") + 0.5) * seg + ((h.unsigned_abs() % 61) as f64 - 30.) / 100. * seg }
const DISC: u32 = 440;
fn draw_disc(w: &Value) -> Option<image::RgbaImage> {
    let opts = w.a("opts"); let n = opts.len(); let seg = 360. / n as f64; let end = last_angle(w); let pt = |deg: f64| { let a = (deg - 90.).to_radians(); (100. + 96. * a.cos(), 100. + 96. * a.sin()) };
    let mut s = String::from(r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">"#);
    for (i, o) in opts.iter().enumerate() { let ((x1, y1), (x2, y2)) = (pt(i as f64 * seg), pt((i + 1) as f64 * seg)); let mid = (i as f64 + 0.5) * seg; let col = TINTS[(if n % 8 == 1 && i == n - 1 { i + 1 } else { i }) % 8]; let flip = (mid + end).rem_euclid(360.) > 180.; let o = o.as_str().unwrap_or("");
        let label: String = if o.chars().count() > 14 { o.chars().take(13).chain(['…']).collect() } else { o.into() }; let label = label.replace('&', "&amp;").replace('<', "&lt;"); let fs = if n > 8 { 8.5 } else { 10.5 };
        s += &format!(r##"<path d="M100 100 L{x1} {y1} A96 96 0 {} 1 {x2} {y2} Z" fill="{col}" stroke="#0f1113" stroke-width="1.5"/><text transform="rotate({} 100 100)" x="{}" y="{}" text-anchor="{}" fill="#0b0d10" font-family="DM Sans" font-size="{fs}" font-weight="700">{label}</text>"##, (seg > 180.) as u8, if flip { mid + 90. } else { mid - 90. }, if flip { 14 } else { 186 }, 100. + fs * 0.35, if flip { "start" } else { "end" }); }
    s += r##"<circle cx="100" cy="100" r="96" fill="none" stroke="#0f1113" stroke-width="4"/><circle cx="100" cy="100" r="13" fill="#0f1113"/><circle cx="100" cy="100" r="7" fill="#4F97C8"/></svg>"##;
    static FONTS: std::sync::LazyLock<Arc<resvg::usvg::fontdb::Database>> = std::sync::LazyLock::new(|| { let mut d = resvg::usvg::fontdb::Database::new(); for f in FILES { d.load_font_data(f.to_vec()) } Arc::new(d) });
    let tree = resvg::usvg::Tree::from_str(&s, &resvg::usvg::Options { fontdb: FONTS.clone(), ..Default::default() }).ok()?; let mut map = resvg::tiny_skia::Pixmap::new(DISC, DISC)?; let k = DISC as f32 / tree.size().width(); resvg::render(&tree, resvg::tiny_skia::Transform::from_scale(k, k), &mut map.as_mut()); image::RgbaImage::from_raw(DISC, DISC, map.take())
}
/// Turned by some degrees; blue first and not multiplied, as GPUI takes it.
fn turned(src: &image::RgbaImage, deg: f64, n: u32) -> RenderImage {
    let (s, co) = ((-deg).to_radians().sin() as f32, (-deg).to_radians().cos() as f32); let k = DISC as f32 / n as f32; let h = n as f32 / 2.; let px4 = src.as_raw(); let mut out = image::RgbaImage::new(n, n); let m = DISC as i32;
    for y in 0..n { for x in 0..n { let (dx, dy) = (x as f32 + 0.5 - h, y as f32 + 0.5 - h); if dx * dx + dy * dy > h * h { continue } let (sx, sy) = ((dx * co - dy * s + h) * k - 0.5, (dx * s + dy * co + h) * k - 0.5); let (x0, y0) = (sx.floor(), sy.floor()); let (fx, fy) = (sx - x0, sy - y0); let mut v = [0f32; 4];
        for (ox, oy, q) in [(0, 0, (1. - fx) * (1. - fy)), (1, 0, fx * (1. - fy)), (0, 1, (1. - fx) * fy), (1, 1, fx * fy)] { let (px, py) = (x0 as i32 + ox, y0 as i32 + oy); if px < 0 || py < 0 || px >= m || py >= m { continue } let o = ((py * m + px) * 4) as usize; for (c, v) in v.iter_mut().enumerate() { *v += px4[o + c] as f32 * q } }
        let a = v[3].max(1.) / 255.; out.put_pixel(x, y, image::Rgba([(v[2] / a) as u8, (v[1] / a) as u8, (v[0] / a) as u8, v[3] as u8])); } }
    RenderImage::new(smallvec::smallvec![image::Frame::new(out)])
}
/// The site's easing, cubic-bezier(.12,.62,.08,1).
fn ease(x: f64) -> f64 { let b = |t: f64, a: f64, c: f64| 3. * (1. - t).powi(2) * t * a + 3. * (1. - t) * t * t * c + t.powi(3); let (mut lo, mut hi) = (0., 1.); for _ in 0..30 { let m = (lo + hi) / 2.; if b(m, 0.12, 0.08) < x { lo = m } else { hi = m } } b((lo + hi) / 2., 0.62, 1.) }
#[derive(Default)] struct Spin { id: String, from: i64, src: Option<image::RgbaImage>, shown: Option<(i64, Arc<RenderImage>)> }
thread_local! { static SPIN: RefCell<Spin> = RefCell::default(); }
fn disc(w: &Value, end: i64) -> AnyElement {
    let id = w.s("id").to_string(); let stop = last_angle(w); SPIN.with_borrow_mut(|s| if s.id != id { let now = time::now(); s.id = id; s.from = if end - now > 300 { now } else { end }; s.src = draw_disc(w); });
    div().relative().mx_auto().size(px(220.)).child(canvas(|_, _, _| {}, move |b, _, window, _| SPIN.with_borrow_mut(|s| {
        let now = time::now(); let v = if now >= end || end <= s.from { 1. } else { ease((now - s.from) as f64 / (end - s.from) as f64) }; let a = stop * v; let key = (a * 20.) as i64; let Some(src) = &s.src else { return };
        if s.shown.as_ref().is_none_or(|x| x.0 != key) { let n = (f32::from(b.size.width) * window.scale_factor()) as u32; let img = Arc::new(turned(src, a, n)); if let Some((_, old)) = s.shown.replace((key, img)) { let _ = window.drop_image(old); } }
        if let Some((_, i)) = &s.shown { let _ = window.paint_image(b, Corners::default(), i.clone(), 0, false); } if v < 1. { window.request_animation_frame() }
    })).size_full()).child(div().absolute().top(px(-6.)).left(px(96.)).child(two("tip", "tip-edge", 28., 0xffffff, 0x0f1113))).into_any_element()
}

// ---- making a poll or a wheel ----
struct Make { room: gpui::WeakEntity<Room>, wheel: bool, q: Entity<Input>, opts: Vec<Entity<Input>>, mins: i64, names: Vec<String> }
fn make(s: &Room, wheel: bool, cx: &mut Context<Room>) {
    let room = cx.weak_entity(); let names: Vec<String> = s.members.iter().map(|m| m.s("name").to_string()).filter(|n| !n.is_empty()).collect();
    let v = cx.new(|cx| { let q = cx.new(|cx| { let i = Input::new(tt("room.what_should_we_watch"), cx).most(120); if wheel { i } else { i.grab() } }); cx.subscribe(&q, |s: &mut Make, _, e, cx| match e { InputEvent::Change => cx.notify(), InputEvent::Submit => s.start(cx), _ => {} }).detach(); let mut m = Make { room, wheel, q, opts: vec![], mins: 1, names }; m.add("", wheel, cx); m.add("", false, cx); m });
    shell::dialog(tt(if wheel { "room.spin_a_wheel" } else { "room.start_a_poll" }), Some(tt(if wheel { "room.the_wheel_spins_on_everyones" } else { "room.everyone_picks_one_answer_results" })), 460., v.into(), cx)
}
pub fn ask_poll(s: &Room, cx: &mut Context<Room>) { make(s, false, cx) }
pub fn ask_wheel(s: &Room, cx: &mut Context<Room>) { make(s, true, cx) }
impl Make {
    fn most(&self) -> usize { if self.wheel { 12 } else { 5 } }
    fn add(&mut self, text: &str, grab: bool, cx: &mut Context<Self>) {
        let n = self.opts.len() + 1; let most = if self.wheel { 40 } else { 60 }; let i = cx.new(|cx| { let i = Input::new(tf("room.option", &[&n]), cx).most(most).with(text); if grab { i.grab() } else { i } });
        cx.subscribe(&i, |s: &mut Self, i, e, cx| match e { InputEvent::Change => cx.notify(), InputEvent::Submit => if s.wheel && s.opts.last() == Some(&i) && !i.read(cx).is_empty() && s.opts.len() < 12 { s.add("", true, cx); cx.notify() } else { s.start(cx) }, _ => {} }).detach(); self.opts.push(i);
    }
    fn clean(&self, cx: &App) -> (Vec<String>, bool) { let v: Vec<String> = self.opts.iter().map(|o| o.read(cx).text().trim().to_string()).filter(|s| !s.is_empty()).collect(); let mut l: Vec<String> = v.iter().map(|s| s.to_lowercase()).collect(); l.sort(); l.dedup(); let dup = l.len() != v.len(); (v, dup) }
    fn ok(&self, cx: &App) -> bool { let (v, dup) = self.clean(cx); v.len() >= 2 && !dup && (self.wheel || !self.q.read(cx).is_empty()) }
    fn start(&mut self, cx: &mut Context<Self>) { if !self.ok(cx) { return } let opts = self.clean(cx).0; let m = if self.wheel { json!({ "t": "wheel-spin", "opts": opts }) } else { json!({ "t": "poll-create", "q": self.q.read(cx).text().trim(), "opts": opts, "mins": self.mins }) }; if self.room.update(cx, |r, cx| r.tell(m, cx)).unwrap_or(false) { shell::close(cx) } }
}
impl Render for Make {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let (n, dup, ok) = (self.opts.len(), self.clean(cx).1, self.ok(cx));
        let rows: Vec<AnyElement> = self.opts.iter().enumerate().map(|(i, o)| rise(("opt-in", o.entity_id()), line(8.).w_full().child(lit(field(o), o, window, cx).flex_1().min_w_0()).when(n > 2, |d| d.child(btn(("opt-x", i), "✕", V::Ghost).on_click(cx.listener(move |s, _, _, cx| { s.opts.remove(i); for (i, o) in s.opts.clone().into_iter().enumerate() { o.update(cx, |o, cx| o.hint(tf("room.option", &[&(i + 1)]), cx)) } cx.notify() })))))).collect();
        col(12.).when(!self.wheel, |d| d.child(row(tt("room.question"), lit(field(&self.q), &self.q, window, cx)))).child(col(8.).id("opts").max_h(window.viewport_size().height * 0.46).overflow_y_scroll().p(px(3.)).m(px(-3.)).children(rows))
            .child(line(8.).when(n < self.most(), |d| d.child(btn_sm("add", tt("room.add_option"), V::Outline).on_click(cx.listener(|s, _, _, cx| { s.add("", s.wheel, cx); cx.notify() })))).when(self.wheel && self.names.len() >= 2, |d| d.child(btn_sm("names", tt("room.add_people_in_the_room"), V::Outline).on_click(cx.listener(|s, _, _, cx| { s.opts.clear(); for n in s.names.clone().into_iter().take(12) { s.add(&n, false, cx) } cx.notify() })))))
            .when(dup, |d| d.child(div().text_size(px(12.)).text_color(c(RED)).child(tt("room.options_must_be_different_from"))))
            .when(!self.wheel, |d| d.child(line(8.).text_size(px(14.)).child(div().text_color(c(MUTED)).child(tt("common.duration"))).children([1i64, 3, 5].map(|m| { let on = self.mins == m; div().id(("mins", m as usize)).h(px(32.)).px(px(12.)).rounded_full().flex().items_center().cursor_pointer().bg(if on { c(BRAND) } else { c(SOFT) }).when(on, |d| d.text_color(wh(1.))).child(tf("common.min", &[&m])).on_click(cx.listener(move |s, _, _, cx| { s.mins = m; cx.notify() })) }))))
            .child(btn("go", tt(if self.wheel { "room.spin" } else { "room.start" }), V::Primary).w_full().dis(!ok).on_click(cx.listener(|s, _, _, cx| s.start(cx))))
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn the_wheel_stops_on_its_result() {
        for (id, n, r) in [("abc", 5, 3), ("k7-1f", 12, 0), ("ş", 2, 1)] { let w = json!({ "id": id, "opts": vec!["a"; n], "result": r }); let seg = 360. / n as f64; let under = (-last_angle(&w)).rem_euclid(360.); assert_eq!((under / seg) as usize, r); }
        assert!(ease(0.) < 0.001 && ease(1.) > 0.999 && ease(0.3) > 0.7); assert!(draw_disc(&json!({ "id": "x", "opts": ["Çay", "Kahve"], "result": 0 })).is_some());
    }
}
