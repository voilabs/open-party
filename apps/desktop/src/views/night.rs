//! A room's next film night, drawn as a cinema ticket: the day and time on the stub, the title, who is coming and your answer.
use std::rc::Rc;

use gpui::{Animation, AnimationExt as _, App, Context, Entity, FontWeight, SharedString, Window, div, ease_out_quint, prelude::*, px, relative};
use serde_json::{Value, json};

use crate::{i18n::{tf, tt}, input::{Input, InputEvent}, kit::{Later as _, *}, net::{self, J as _, app_url}, shell::{self, Say}, time};

pub type Changed = Rc<dyn Fn(Value, &mut App)>;
pub struct Ticket { pub room: String, pub name: Option<String>, pub night: Value, pub mods: bool, fold: bool, open: bool, busy: String, change: Changed }
impl Ticket {
    pub fn new(room: String, name: Option<String>, night: Value, mods: bool, fold: bool, change: Changed, cx: &mut Context<Self>) -> Self {
        cx.every(1000, |s: &mut Self, cx| { let left = time::of(&s.night["at"]).unwrap_or(0) - time::now(); if (-2000..3_600_000).contains(&left) || time::now() / 1000 % 30 == 0 { cx.notify() } true });
        let answered = night.a("answers").iter().any(|x| x.s("id") == shell::me_id(cx)); Self { room, name, night, mods, fold, open: !fold || !answered, busy: String::new(), change }
    }
    fn say(&mut self, a: &'static str, cx: &mut Context<Self>) {
        if !self.busy.is_empty() { return } self.busy = a.into(); let far = time::of(&self.night["at"]).unwrap_or(0) - time::now() > 3_600_000 && self.night.on("mail");
        cx.later(net::send("PUT", format!("/rooms/{}/night/answer", self.room), Some(json!({ "answer": a }))), move |s, r, cx| { s.busy.clear(); match r { Ok(v) => { s.night = v["night"].clone(); (s.change)(s.night.clone(), cx); if a == "yes" { shell::toast_as("night", Say::Good, tt("night.see_you_there"), far.then(|| tt("night.well_email_you_an_hour").into()), 4., None, cx) } } Err(e) => shell::oops(&e, cx) } }); cx.notify();
    }
    /// The evening as a calendar file: three hours, with a reminder half an hour before.
    fn save(&self, cx: &mut Context<Self>) {
        let (at, title) = (time::of(&self.night["at"]).unwrap_or(0), self.night.s("title")); let esc = |s: &str| s.replace('\\', "\\\\").replace(';', "\\;").replace(',', "\\,").replace('\n', "\\n"); let url = format!("{}/r/{}", app_url(), self.room);
        let text = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Open Party//Film night//EN", "BEGIN:VEVENT", &format!("UID:{}-{at}@open-party", self.room), &format!("DTSTAMP:{}", time::ics(time::now())), &format!("DTSTART:{}", time::ics(at)), &format!("DTEND:{}", time::ics(at + 3 * 3_600_000)),
            &format!("SUMMARY:{}", esc(title)), &format!("DESCRIPTION:{url}"), &format!("URL:{url}"), "BEGIN:VALARM", "ACTION:DISPLAY", &format!("DESCRIPTION:{}", esc(title)), "TRIGGER:-PT30M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
        save_file("film-night.ics", text.into_bytes(), cx);
    }
}
/// Asks where to put a file and writes it there.
pub fn save_file(name: &str, bytes: Vec<u8>, cx: &mut App) { save_file_as(name, bytes, crate::i18n::tt("desktop.saved").into(), cx) }
pub fn save_file_as(name: &str, bytes: Vec<u8>, said: String, cx: &mut App) {
    let home = std::env::home_dir().unwrap_or_default(); let dir = Some(home.join("Downloads")).filter(|d| d.is_dir()).unwrap_or(home); let ask = cx.prompt_for_new_path(&dir, Some(name));
    cx.spawn(async move |cx| if let Ok(Ok(Some(p))) = ask.await { let r = std::fs::write(&p, bytes); let _ = cx.update(|cx| match r { Ok(()) => shell::toast(Say::Good, said, cx), Err(e) => shell::toast(Say::Bad, e.to_string(), cx) }); }).detach()
}
const PAPER: u32 = 0xffd97a; const INKY: u32 = 0x1d2733;
impl Render for Ticket {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let n = &self.night; let at = time::of(&n["at"]).unwrap_or(0); let me = shell::me_id(cx); let all = n.a("answers"); let mine = all.iter().find(|x| x.s("id") == me).map(|x| x.s("a")).unwrap_or(""); let chosen = if self.busy.is_empty() { mine } else { &self.busy }.to_string();
        let coming: Vec<&Value> = all.iter().filter(|x| x.s("a") == "yes").collect(); let maybe = all.iter().filter(|x| x.s("a") == "maybe").count(); let on = time::now() >= at; let (open, fold) = (self.open, self.fold);
        let tool = |id: &'static str, icon: &'static str, tip: String| div().id(id).flex_none().size(px(32.)).rounded_full().flex().items_center().justify_center().cursor_pointer().hover(|d| d.bg(ca(INKY, 0.12))).tip(tip).child(ic(icon, 17.).text_color(c(INKY)));
        let bite = |d: gpui::Div| d.absolute().left(px(84.)).size(px(16.)).rounded_full().bg(c(BG)); let who = coming.len();
        let faces: Vec<_> = coming.iter().take(5).map(|p| (p["image"].as_str().map(String::from), p.s("name").to_string())).collect();
        div().relative().w_full().flex().overflow_hidden().rounded(px(18.)).bg(c(PAPER)).text_color(c(INKY))
            .child(div().id("stub").flex_none().w(px(92.)).flex().flex_col().items_center().justify_center().px(px(6.)).py(px(12.)).when(fold, |d| d.cursor_pointer()).child(div().text_size(px(12.)).line_height(px(16.)).font_weight(FontWeight::MEDIUM).child(time::day_name(at))).child(div().text_size(px(24.)).line_height(px(28.)).font_weight(FontWeight::BOLD).child(time::clock(at))).when(open, |d| d.child(div().mt(px(2.)).text_size(px(12.)).line_height(px(16.)).opacity(0.7).child(time::day_month(at))))
                .on_click(cx.listener(move |s, _, _, cx| if fold { s.open = !s.open; cx.notify() })))
            .child(div().flex_none().w(px(2.)).my(px(12.)).flex().flex_col().justify_between().children((0..if open { 14 } else { 7 }).map(|_| div().w(px(2.)).h(px(4.)).bg(ca(INKY, 0.25)))))
            .child(div().flex_1().min_w_0().py(px(12.)).pl(px(16.)).pr(px(12.))
                .child(div().flex().items_start().gap(px(2.)).child(div().flex_1().min_w_0().children(self.name.clone().map(|r| div().truncate().text_size(px(12.)).line_height(px(16.)).opacity(0.7).child(r))).child(div().text_size(px(16.)).line_height(relative(1.25)).font_weight(FontWeight::SEMIBOLD).map(|d| if open { d.max_h(px(40.)).overflow_hidden() } else { d.truncate() }).child(n.s("title").to_string()))
                        .child(line(6.).mt(px(3.)).text_size(px(12.5)).line_height(px(18.)).child(div().font_weight(FontWeight::MEDIUM).when(on, |d| d.rounded_full().bg(c(INKY)).px(px(8.)).text_color(c(PAPER))).child(time::until(at))).when(!open, |d| d.child(div().opacity(0.7).child(tf("night.coming", &[&who]))))))
                    .when(open, |d| d.child(tool("ics", "calendar-add-01", tt("night.add_to_calendar")).on_click(cx.listener(|s, _, _, cx| s.save(cx)))).when(self.mods, |d| d.child(tool("edit", "pencil-edit-02", tt("night.change_the_plan")).on_click(cx.listener(|s, _, _, cx| plan(s.room.clone(), s.night.clone(), s.change.clone(), cx))))))
                    .when(fold, |d| d.child(tool("fold", if open { "arrow-up-01" } else { "arrow-down-01" }, tt(if open { "night.show_less" } else { "night.show_more" })).on_click(cx.listener(|s, _, _, cx| { s.open = !s.open; cx.notify() })))))
                .when(open, |d| d.child(div().relative().child(line(8.).min_h(px(32.)).pt(px(8.)).text_size(px(12.5)).child(div().flex().children(faces.into_iter().enumerate().map(|(i, (im, nm))| div().rounded_full().border_2().border_color(c(PAPER)).when(i > 0, |d| d.ml(px(-8.))).child(avatar(im.as_deref(), &nm, 26., None, cx).text_color(wh(1.))))))
                        .child(div().min_w_0().truncate().child(format!("{}{}", if who > 0 { tf("night.coming", &[&who]) } else { tt("night.no_one_yet") }, if maybe > 0 { format!(", {}", tf("night.n_maybe", &[&maybe])) } else { String::new() }))))
                    .child(div().mt(px(10.)).flex().rounded_full().bg(ca(INKY, 0.1)).p(px(2.)).children([("yes", "night.im_in"), ("maybe", "night.maybe"), ("no", "night.cant")].map(|(a, k)| { let on = chosen == a;
                        div().id(a).flex_1().min_w_0().h(px(36.)).flex().items_center().justify_center().rounded_full().text_size(px(13.)).font_weight(FontWeight::MEDIUM).cursor_pointer().map(|d| if on { d.bg(c(INKY)).text_color(wh(1.)) } else { d.hover(|d| d.bg(ca(INKY, 0.06))) }).child(tt(k)).on_click(cx.listener(move |s, _, _, cx| if !on { s.say(a, cx) })) })))
                    .with_animation("more", Animation::new(std::time::Duration::from_millis(280)).with_easing(ease_out_quint()), |d, v| d.opacity(v).top(px(-6. * (1. - v)))))))
            .child(bite(div()).top(px(-8.))).child(bite(div()).bottom(px(-8.)))
    }
}

struct Plan { room: String, night: Value, title: Entity<Input>, at: i64, busy: bool, err: String, change: Changed }
/// The plan's own window: what, and when.
pub fn plan(room: String, night: Value, change: Changed, cx: &mut App) {
    let has = !night.is_null(); let at = time::of(&night["at"]).or_else(|| quick().first().copied()).unwrap_or_else(|| time::evening(1));
    let v = cx.new(|cx| { let title = cx.new(|cx| Input::new(tt("night.friday_cartoon_night"), cx).most(80).with(night.s("title")).grab()); cx.subscribe(&title, |s: &mut Plan, _, e, cx| match e { InputEvent::Submit => s.save(cx), InputEvent::Change => cx.notify(), _ => {} }).detach(); Plan { room, night, title, at, busy: false, err: String::new(), change } });
    shell::dialog(tt(if has { "night.change_the_plan" } else { "night.plan_a_film_night" }), Some(tt("night.everyone_in_the_room_sees")), 460., v.into(), cx)
}
/// Tonight, tomorrow, and the coming Friday and Saturday at nine; the ones already past are left out.
fn quick() -> Vec<i64> { let d = time::today(); let mut v: Vec<i64> = [0, 1, (4 - d + 7) % 7, (5 - d + 7) % 7].map(time::evening).into_iter().filter(|x| *x > time::now() + 300_000).collect(); v.sort(); v.dedup(); v.truncate(4); v }
impl Plan {
    fn save(&mut self, cx: &mut Context<Self>) { let title = self.title.read(cx).text().trim().to_string(); if self.busy || title.is_empty() || self.at < time::now() - 60_000 { return } self.busy = true; self.err.clear(); cx.later(net::send("PUT", format!("/rooms/{}/night", self.room), Some(json!({ "title": title, "at": self.at }))), |s, r, cx| { s.busy = false; match r { Ok(v) => { (s.change)(v["night"].clone(), cx); shell::close(cx) } Err(e) => s.err = e.msg } }); cx.notify() }
}
impl Render for Plan {
    fn render(&mut self, w: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let at = self.at; let past = at < time::now() - 60_000; let has = !self.night.is_null(); let was = time::of(&self.night["at"]); let moved = was.is_some_and(|x| x != at) && self.night.a("answers").len() > 1; let off = self.busy || past || self.title.read(cx).is_empty();
        let clock = time::clock(at); let (h, m) = clock.split_once(':').map(|(h, m)| (h.parse::<i64>().unwrap_or(0), m.parse::<i64>().unwrap_or(0))).unwrap_or_default(); let day = time::days_to(at);
        let me = cx.entity(); let set = |f: fn(i64, i64) -> i64| { let me = me.clone(); move |v: String, _: &mut Window, cx: &mut App| me.update(cx, |s, cx| { s.at = f(s.at, v.parse().unwrap_or(0)); cx.notify() }) };
        let days = choices((0..=89i64).map(|i| { let x = time::shift(at, i - day, 0); (i, format!("{}{}", if i < 2 { format!("{} · ", time::day_name(x)) } else { String::new() }, format!("{} {}", time::weekday(x), time::day_month(x)))) }));
        let mut mins: Vec<i64> = (0..12).map(|i| i * 5).collect(); if !mins.contains(&m) { mins.push(m); mins.sort() }
        fn hour(at: i64, v: i64) -> i64 { let h: i64 = time::clock(at)[..2].parse().unwrap_or(0); time::shift(at, 0, (v - h) * 60) } fn minute(at: i64, v: i64) -> i64 { let m: i64 = time::clock(at)[3..].parse().unwrap_or(0); time::shift(at, 0, v - m) } fn date(at: i64, v: i64) -> i64 { time::shift(at, v - time::days_to(at), 0) }
        col(16.).child(row(tt("night.what_are_we_watching"), lit(field(&self.title), &self.title, w, cx)))
            .child(row(tt("night.when"), col(8.).child(div().flex().flex_wrap().gap(px(6.)).children(quick().into_iter().map(|p| div().id(SharedString::from(p.to_string())).h(px(36.)).px(px(14.)).flex().items_center().rounded_full().text_size(px(13.5)).cursor_pointer().map(|d| if at == p { d.bg(c(BRAND)).text_color(wh(1.)) } else { d.bg(c(SOFT)).hover(|d| d.bg(ca(FG, 0.1))) }).child(format!("{} {}", time::day_name(p), time::clock(p))).on_click(cx.listener(move |s, _, _, cx| { s.at = p; cx.notify() })))))
                .child(line(8.).child(select("day", day, days, false, w, cx, set(date)).flex_1()).child(select("hour", h, choices((0..24).map(|x| (x, format!("{x:02}")))), false, w, cx, set(hour)).min_w(px(84.)).w(px(84.))).child(div().child(":")).child(select("min", m, choices(mins.into_iter().map(|x| (x, format!("{x:02}")))), false, w, cx, set(minute)).min_w(px(84.)).w(px(84.))))
                .child(hint(tt("night.each_person_sees_it_in")))))
            .when(past, |d| d.child(div().text_size(px(14.)).text_color(c(RED)).child(tt("night.this_time_has_passed")))).when(moved && !past, |d| d.child(dim(tt("night.a_new_time_clears_the"), 14.))).children(oops(&self.err))
            .child(line(8.).when(has, |d| d.child(btn("drop", tt("night.cancel_the_night"), V::Ghost).text_color(c(RED)).on_click(cx.listener(|s, _, _, cx| { let (room, change) = (s.room.clone(), s.change.clone()); shell::close(cx);
                    shell::confirm(tt("night.cancel_the_night_q"), Some(tt("night.the_plan_and_everyones_answers")), tt("night.cancel_the_night"), true, move |cx| shell::call(net::send("DELETE", format!("/rooms/{room}/night"), None), move |_, cx| { change(Value::Null, cx); shell::toast(Say::Plain, tt("night.night_cancelled"), cx) }, cx), cx) }))))
                .child(btn("save", tt(if has { "night.save" } else { "night.plan_it" }), V::Primary).flex_1().dis(off).on_click(cx.listener(move |s, _, _, cx| if !off { s.save(cx) }))))
    }
}
