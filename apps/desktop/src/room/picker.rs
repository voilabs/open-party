//! Emoji, GIFs and stickers, and what the chat knows about emoji.
use std::{collections::HashMap, rc::Rc, sync::LazyLock, time::Duration};

use gpui::{AnyElement, App, Context, Entity, FontWeight, ListAlignment, ListOffset, ListState, ObjectFit, SharedString, Window, div, img, list, prelude::*, px};
use serde_json::{Value, json};
use unicode_segmentation::UnicodeSegmentation;

use crate::{i18n::{tf, tt}, input::{Input, InputEvent}, kit::{Later as _, *}, net::{self, J as _}, pics, prefs};

pub struct Em { pub cat: &'static str, pub id: &'static str, pub e: &'static str, kw: &'static str }
static ALL: LazyLock<Vec<Em>> = LazyLock::new(|| include_str!("../../assets/emoji.tsv").lines().filter_map(|l| { let mut p = l.split('\t'); Some(Em { cat: p.next()?, id: p.next()?, e: p.next()?, kw: p.next()? }) }).collect());
static BY_ID: LazyLock<HashMap<&'static str, usize>> = LazyLock::new(|| ALL.iter().enumerate().map(|(i, e)| (e.id, i)).collect());
pub fn by_id(id: &str) -> Option<&'static Em> { BY_ID.get(id.to_lowercase().as_str()).map(|i| &ALL[*i]) }
/// Names that start with what was typed first, then those that hold it, then its other words.
pub fn suggest(q: &str) -> Vec<&'static Em> {
    let q = q.to_lowercase(); let mut v: Vec<(u8, &Em)> = ALL.iter().filter_map(|e| Some((if e.id.starts_with(&q) { 0 } else if e.id.contains(&q) { 1 } else if e.kw.contains(&q) { 2 } else { return None }, e))).collect(); v.sort_by_key(|x| x.0); v.into_iter().take(8).map(|x| x.1).collect()
}
pub fn is_emoji(g: &str) -> bool {
    if g.ends_with('\u{20e3}') { return true } if g.contains('\u{fe0f}') { return true }
    g.chars().next().is_some_and(|c| matches!(c as u32, 0x1f000..=0x1faff | 0x2600..=0x27bf | 0x231a..=0x231b | 0x23e9..=0x23fa | 0x2b05..=0x2b55 | 0x25fb..=0x25fe | 0x203c | 0x2049 | 0x2934..=0x2935 | 0x3030 | 0x303d | 0x3297 | 0x3299))
}
/// The emoji of a message that is nothing else, up to 27 of them.
pub fn only_emoji(t: &str) -> Option<Vec<String>> { let v: Vec<String> = t.graphemes(true).filter(|g| !g.trim().is_empty()).map(Into::into).collect(); (!v.is_empty() && v.len() <= 27 && v.iter().all(|g| is_emoji(g))).then_some(v) }

const CATS: [(&str, &str, &str); 9] = [("recent", "🕘", "room.recently_used"), ("people", "😀", "room.smileys_people"), ("nature", "🐻", "room.animals_nature"), ("foods", "🍔", "room.food_drink"), ("activity", "⚽", "room.activities"), ("places", "🚗", "room.travel_places"), ("objects", "💡", "room.objects"), ("symbols", "💟", "room.symbols"), ("flags", "🏳️", "room.flags")];
const STICKERS: [&str; 32] = ["1f602", "1f923", "1f60d", "1f970", "1f60e", "1f914", "1f62d", "1f621", "1f631", "1f973", "1f480", "1f525", "2764_fe0f", "1f44d", "1f44f", "1f64f", "1f440", "1f389", "1f4af", "1f37f", "1f47b", "1f921", "1f92f", "1f634", "1f97a", "1f60f", "1f644", "1f92b", "1f971", "1f62c", "1f913", "1f600"];
fn recent(k: &str) -> Vec<String> { prefs::get(k).as_array().map(|a| a.iter().filter_map(|x| x.as_str().map(Into::into)).collect()).unwrap_or_default() }
fn remember(k: &str, v: &str, n: usize) { let mut l = recent(k); l.retain(|x| x != v); l.insert(0, v.into()); l.truncate(n); prefs::set(k, json!(l)) }

pub enum Pick { Emoji(String), Media(Value) }
#[derive(Clone, Copy, PartialEq)] enum Tab { Emoji, Gifs, Stickers }
enum Line { Head(&'static str), Cells(Vec<(String, String)>) }
pub struct Picker { tab: Tab, on: bool, q: Entity<Input>, lines: Vec<Line>, list: ListState, over: Option<(String, String)>, items: Option<Vec<Value>>, asked: usize, rec_e: Vec<String>, rec_s: Vec<String>, pick: Rc<dyn Fn(Pick, &mut App)>, scroll: gpui::ScrollHandle }
impl Picker {
    pub fn new(pick: Rc<dyn Fn(Pick, &mut App)>, cx: &mut Context<Self>) -> Self {
        cx.later(net::get("/gifs?kind=gifs&q="), |s: &mut Self, r, _| s.on = r.is_ok_and(|v| v.on("enabled")));
        let q = cx.new(|cx| Input::new(tt("room.search_emoji"), cx).most(60).grab()); cx.subscribe(&q, |s: &mut Self, _, e, cx| if let InputEvent::Change = e { s.asks(true, cx) }).detach();
        let mut s = Self { tab: Tab::Emoji, on: false, q, lines: vec![], list: ListState::new(0, ListAlignment::Top, px(200.)), over: None, items: None, asked: 0, rec_e: recent("emojiRecent:v1"), rec_s: recent("stickerRecent:v1"), pick, scroll: Default::default() }; s.fill(""); s
    }
    fn fill(&mut self, q: &str) {
        let name = |e: &str| ALL.iter().find(|x| x.e == e).map_or(e.to_string(), |x| x.id.into()); let mut v = vec![];
        let mut put = |l: Vec<(String, String)>| for r in l.chunks(8) { v.push(Line::Cells(r.to_vec())) };
        if !q.is_empty() { put(ALL.iter().filter(|e| e.kw.contains(q)).take(160).map(|e| (e.e.into(), e.id.into())).collect()) }
        else { let mut all = vec![]; for (id, ..) in CATS { let l: Vec<(String, String)> = if id == "recent" { self.rec_e.iter().map(|e| (e.clone(), name(e))).collect() } else { ALL.iter().filter(|e| e.cat == id).map(|e| (e.e.into(), e.id.into())).collect() }; if !l.is_empty() { all.push(Line::Head(id)); for r in l.chunks(8) { all.push(Line::Cells(r.to_vec())) } } } v = all }
        self.lines = v; self.list.reset(self.lines.len());
    }
    fn asks(&mut self, typed: bool, cx: &mut Context<Self>) {
        let q = self.q.read(cx).text().trim().to_string(); self.asked += 1; let n = self.asked;
        if self.tab == Tab::Emoji { self.fill(&q.to_lowercase()); return cx.notify() } if self.tab == Tab::Stickers && !self.on { return }
        self.items = None; let kind = if self.tab == Tab::Gifs { "gifs" } else { "stickers" }; let f = net::get(format!("/gifs?kind={kind}&q={}", crate::net::enc(&q))); let wait = gpui::Timer::after(Duration::from_millis(if typed && !q.is_empty() { 300 } else { 0 }));
        cx.later(wait, move |s: &mut Self, _, cx| if s.asked == n { cx.later(f, move |s: &mut Self, r, _| if s.asked == n { s.items = Some(r.map(|v| v.a("items").to_vec()).unwrap_or_default()) }) }); cx.notify();
    }
    fn turn(&mut self, t: Tab, w: &mut Window, cx: &mut Context<Self>) { self.tab = t; self.q.update(cx, |q, cx| { q.set("", cx); q.hint(tt(match t { Tab::Emoji => "room.search_emoji", Tab::Gifs => "room.search_giphy", _ => "room.search_stickers" }), cx); q.focus(w) }); self.asks(false, cx) }
    fn sticker(&self, url: String, w: f64, h: f64, cx: &mut App) { remember("stickerRecent:v1", &url, 16); (self.pick)(Pick::Media(json!({ "type": "sticker", "url": url, "w": w, "h": h })), cx) }
    fn tile(&self, id: String, show: String, url: String, w: f64, h: f64, cx: &mut Context<Self>) -> AnyElement {
        div().id(SharedString::from(id)).size(px(78.)).p(px(6.)).rounded(px(12.)).bg(wh(0.03)).hover(|d| d.bg(wh(0.1))).cursor_pointer().children(pics::pic(&show, 160, cx).map(|p| img(p).size_full().object_fit(ObjectFit::Contain))).on_click(cx.listener(move |s, _, _, cx| s.sticker(url.clone(), w, h, cx))).into_any_element()
    }
}
fn head(s: impl Into<SharedString>) -> gpui::Div { div().px(px(4.)).pt(px(8.)).pb(px(4.)).text_size(px(11.5)).line_height(px(16.)).font_weight(FontWeight::SEMIBOLD).text_color(wh(0.5)).child(s.into()) }
fn word(k: &str) -> gpui::Div { div().p(px(24.)).text_center().text_size(px(13.)).text_color(wh(0.45)).child(tt(k)) }
impl Render for Picker {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let me = cx.entity(); let empty = self.q.read(cx).is_empty(); let by = || div().flex_none().border_t_1().border_color(wh(0.1)).px(px(12.)).py(px(6.)).text_right().text_size(px(10.5)).text_color(wh(0.35)).child("Powered by GIPHY");
        let mut tabs = vec![(Tab::Emoji, "Emoji".to_string())]; if self.on { tabs.push((Tab::Gifs, "GIF".into())) } tabs.push((Tab::Stickers, tt("room.sticker")));
        let search = (self.tab != Tab::Stickers || self.on).then(|| line(8.).flex_none().mx(px(12.)).mt(px(12.)).h(px(36.)).rounded(px(8.)).bg(wh(0.06)).px(px(10.)).text_size(px(14.)).child(ic("search-01", 15.).text_color(wh(0.4))).child(div().flex_1().min_w_0().child(self.q.clone())).when(!empty, |d| d.child(div().id("clear").cursor_pointer().child(ic("cancel-01", 13.).text_color(wh(0.4))).on_click(cx.listener(|s, _, _, cx| { s.q.update(cx, |q, cx| q.set("", cx)); s.asks(false, cx) })))));
        let body = match self.tab {
            Tab::Emoji => {
                let top = self.list.logical_scroll_top().item_ix; let now = self.lines.iter().take(top + 1).rev().find_map(|l| if let Line::Head(c) = l { Some(*c) } else { None }).unwrap_or("");
                let cats = div().flex_none().mx(px(12.)).mt(px(8.)).flex().justify_between().children(CATS.iter().filter(|c| c.0 != "recent" || !self.rec_e.is_empty()).map(|(id, e, name)| { let on = *id == now; let id = *id; div().id(id).size(px(32.)).rounded(px(8.)).flex().items_center().justify_center().cursor_pointer().when(on, |d| d.bg(wh(0.1))).when(!on, |d| d.opacity(0.5).hover(|d| d.opacity(1.))).tip(tt(name)).child(emoji(*e, 18.))
                    .on_click(cx.listener(move |s, _, _, cx| { if let Some(i) = s.lines.iter().position(|l| matches!(l, Line::Head(c) if *c == id)) { s.list.scroll_to(ListOffset { item_ix: i, offset_in_item: px(0.) }) } cx.notify() })) }));
                let l = list(self.list.clone(), move |i, _, cx| { let m2 = me.clone(); me.update(cx, |s, _| match s.lines.get(i) { Some(Line::Head(c)) => head(CATS.iter().find(|x| x.0 == *c).map_or(String::new(), |x| tt(x.2))).into_any_element(), Some(Line::Cells(v)) => div().flex().gap(px(2.)).pb(px(2.)).children(v.iter().map(|(e, id)| {
                    let (m1, m3) = (m2.clone(), m2.clone()); let (e1, o) = (e.clone(), (e.clone(), id.clone())); div().id(SharedString::from(format!("{i} {id}"))).size(px(40.)).rounded(px(8.)).flex().items_center().justify_center().cursor_pointer().hover(|d| d.bg(wh(0.1))).child(emoji(e.clone(), 26.)).on_hover(move |on, _, cx| if *on { let o = o.clone(); m1.update(cx, |s, cx| { s.over = Some(o); cx.notify() }) }).on_click(move |_, _, cx| { let e = e1.clone(); let p = m3.read(cx).pick.clone(); remember("emojiRecent:v1", &e, 24); p(Pick::Emoji(e), cx) }) })).into_any_element(), None => div().into_any_element() }) });
                let foot = line(10.).flex_none().h(px(48.)).border_t_1().border_color(wh(0.1)).px(px(14.)).map(|d| match &self.over { Some((e, id)) => d.child(emoji(e.clone(), 28.)).child(div().truncate().text_size(px(13.)).font_weight(FontWeight::MEDIUM).text_color(wh(0.8)).child(format!(":{id}:"))), None => d.child(div().text_size(px(12.5)).text_color(wh(0.4)).child(tt("room.hover_over_an_emoji"))) });
                col(0.).flex_1().min_h_0().children(search).when(empty, |d| d.child(cats)).map(|d| if self.lines.is_empty() { d.child(word("room.no_results_2").flex_1()) } else { d.child(col(0.).flex_1().min_h_0().mt(px(4.)).px(px(8.)).child(l.flex_1().min_h_0())) }).child(foot)
            }
            Tab::Stickers => {
                let grid = |v: Vec<AnyElement>| div().flex().flex_wrap().gap(px(6.)).children(v); let own = |c: &str| format!("https://fonts.gstatic.com/s/e/notoemoji/latest/{c}/512.webp"); let mut b = div().id("stickers").track_scroll(&self.scroll).flex_1().min_h_0().mt(px(4.)).px(px(8.)).pb(px(8.)).overflow_y_scroll();
                if empty { if !self.rec_s.is_empty() { let v = self.rec_s.clone().into_iter().map(|u| self.tile(format!("r{u}"), u.clone(), u, 512., 512., cx)).collect(); b = b.child(head(tt("room.recently_used"))).child(grid(v)) } let v = STICKERS.iter().map(|c| self.tile(c.to_string(), own(c), own(c), 512., 512., cx)).collect(); b = b.child(head(tt("room.built_in_stickers"))).child(grid(v)) }
                if self.on { b = b.child(head(if empty { "GIPHY".into() } else { tt("room.results") })); b = match self.items.clone() { None => b.child(word("common.loading")), Some(l) if l.is_empty() => b.child(word("room.no_results_2")), Some(l) => { let v = l.iter().map(|g| self.tile(g.s("id").into(), g.s("preview").into(), g.s("url").into(), g.n("w"), g.n("h"), cx)).collect(); b.child(grid(v)) } } }
                col(0.).flex_1().min_h_0().children(search).child(b).when(self.on, |d| d.child(by()))
            }
            Tab::Gifs => {
                let b = div().id("gifs").track_scroll(&self.scroll).flex_1().min_h_0().mt(px(8.)).px(px(8.)).pb(px(8.)).overflow_y_scroll().map(|b| match self.items.clone() { None => b.child(word("common.loading")), Some(l) if l.is_empty() => b.child(word("room.no_results_2")), Some(l) => {
                    let (mut a, mut z, mut ha, mut hz) = (vec![], vec![], 0., 0.); for g in l { let h = (165. * g.n("h") / g.n("w").max(1.)) as f32; let m = json!({ "type": "gif", "url": g["url"], "w": g["w"], "h": g["h"] }); let e = div().id(SharedString::from(g.s("id").to_string())).w_full().h(px(h)).rounded(px(8.)).overflow_hidden().bg(wh(0.05)).cursor_pointer().hover(|d| d.opacity(0.8)).children(pics::pic(g.s("preview"), 340, cx).map(|p| img(p).size_full().rounded(px(8.)).object_fit(ObjectFit::Cover))).on_click(cx.listener(move |s, _, _, cx| (s.pick)(Pick::Media(m.clone()), cx))); if ha <= hz { ha += h; a.push(e) } else { hz += h; z.push(e) } }
                    b.child(div().flex().items_start().gap(px(6.)).child(col(6.).flex_1().min_w_0().children(a)).child(col(6.).flex_1().min_w_0().children(z))) } });
                col(0.).flex_1().min_h_0().children(search).child(b).child(by())
            }
        };
        col(0.).w(px(352.)).h(px(420.)).rounded(px(16.)).overflow_hidden().border_1().border_color(wh(0.1)).bg(c(0x1c1c1e)).text_color(wh(1.)).shadow_lg()
            .child(div().flex_none().flex().gap(px(20.)).border_b_1().border_color(wh(0.1)).px(px(16.)).children(tabs.into_iter().map(|(t, l)| { let on = self.tab == t; div().id(SharedString::from(l.clone())).relative().h(px(44.)).flex().items_center().text_size(px(13.5)).font_weight(FontWeight::SEMIBOLD).cursor_pointer().text_color(wh(if on { 1. } else { 0.45 })).hover(|d| d.text_color(wh(0.8))).child(l).when(on, |d| d.child(div().absolute().left_0().right_0().bottom_0().h(px(2.)).rounded_full().bg(c(BRAND)))).on_click(cx.listener(move |s, _, w, cx| s.turn(t, w, cx))) })))
            .child(body)
    }
}
/// The list over the field while a `:name` is being written.
pub fn suggestions(q: &str, l: &[&'static Em], now: usize, pick: Rc<dyn Fn(usize, bool, &mut App)>) -> AnyElement {
    let q = q.to_lowercase(); div().absolute().left(px(12.)).right(px(12.)).bottom_full().mb(px(8.)).occlude().rounded(px(16.)).border_1().border_color(wh(0.1)).bg(c(0x1c1c1e)).p(px(6.)).text_color(wh(1.)).shadow_lg().child(div().px(px(8.)).pb(px(4.)).pt(px(2.)).text_size(px(11.5)).font_weight(FontWeight::SEMIBOLD).text_color(wh(0.45)).child(tf("room.emoji_matching", &[&q])))
        .children(l.iter().enumerate().map(|(i, e)| { let (p1, p2) = (pick.clone(), pick.clone()); let on = i == now; let s = format!(":{}:", e.id); let hl = e.id.find(&q).map(|a| (a + 1..a + 1 + q.len(), gpui::HighlightStyle { color: Some(wh(1.)), font_weight: Some(FontWeight::SEMIBOLD), ..Default::default() }));
            line(10.).id(("sug", i)).h(px(36.)).px(px(8.)).rounded(px(10.)).text_size(px(13.5)).cursor_pointer().when(on, |d| d.bg(wh(0.1))).child(emoji(e.e, 22.)).child(div().flex_1().min_w_0().truncate().text_color(wh(0.8)).child(gpui::StyledText::new(s).with_highlights(hl))).when(on, |d| d.child(div().text_size(px(11.)).text_color(wh(0.35)).child("Enter"))).on_hover(move |o, _, cx| if *o { p1(i, false, cx) }).on_mouse_down(gpui::MouseButton::Left, move |_, w, cx| { w.prevent_default(); p2(i, true, cx) }) })).into_any_element()
}
#[cfg(test)]
mod tests { use super::*;
    #[test] fn emoji_are_known() { assert!(ALL.len() > 1800); assert_eq!(suggest("swe")[0].id, "sweat_smile"); assert_eq!(by_id("SWEAT_SMILE").unwrap().e, "😅"); assert_eq!(only_emoji("👍 ❤️👨‍👩‍👧").unwrap().len(), 3); assert!(only_emoji("ok 👍").is_none() && only_emoji("12").is_none()); }
}
