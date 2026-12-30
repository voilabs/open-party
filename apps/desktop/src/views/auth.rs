//! Signing in, signing up, a forgotten password, the second step, and the terms. Google and GitHub go through the browser, where
//! the person is already known: it shows a code, they confirm it there, and this app gets its own sign-in.
use std::time::{Duration, Instant};

use gpui::{Animation, AnimationExt as _, AnyElement, App, Context, Entity, FontWeight, SharedString, Window, div, prelude::*, pulsating_between, px, relative};
use serde_json::{Value, json};

use crate::{i18n::{self, tf, tt}, input::{Input, InputEvent}, kit::{Later as _, *}, net::{self, Bad, J as _, app_url, net}, shell::{self, Route, Say, data}};

#[derive(Clone, Copy, PartialEq)]
pub enum Mode { Login, Register, Forgot }
enum Step { Form, Code, Mail(String), Browser { code: String, url: String } }
pub struct Auth {
    mode: Mode, step: Step, name: Entity<Input>, user: Entity<Input>, mail: Entity<Input>, pass: Entity<Input>, code: Entity<Input>,
    agree: bool, busy: bool, sent: bool, err: String, how: &'static str, trust: bool, mailed: bool, link: usize,
    /// The room someone was invited to, shown above the fields: its code, and what the server says about it.
    invite: Option<(String, Option<Result<Value, Bad>>)>, looked: bool,
}

/// Better Auth answers in English; the common ones in our own words, the rest as they come.
pub fn words(e: &Bad) -> String {
    let k = match e.code.as_str() {
        "INVALID_EMAIL_OR_PASSWORD" => "auth.wrong_email_or_password", "INVALID_USERNAME_OR_PASSWORD" => "auth.wrong_username_or_password",
        "USER_ALREADY_EXISTS" | "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" => "auth.theres_already_an_account_with", "USERNAME_IS_ALREADY_TAKEN" | "USERNAME_IS_ALREADY_TAKEN_PLEASE_TRY_ANOTHER" => "auth.that_username_is_taken",
        "EMAIL_NOT_VERIFIED" => "auth.verify_your_email_first_the", "PASSWORD_TOO_SHORT" => "auth.the_password_needs_at_least", "INVALID_CODE" | "INVALID_TWO_FACTOR_AUTHENTICATION" => "auth.the_code_is_wrong_or",
        _ if e.status == 429 => "auth.too_many_attempts_wait_a", _ => return e.msg.clone(),
    };
    tt(k)
}
/// The legal texts are on the site, in the reader's language.
pub fn legal(which: &str) { net::open_page(&format!("{}/{which}?lang={}", net::site_url(), i18n::short())) }

impl Auth {
    pub fn new(mode: Mode, cx: &mut Context<Self>) -> Self {
        let f = |cx: &mut Context<Self>, most: usize| cx.new(|cx| Input::new("", cx).most(most));
        let s = Self { mode, step: Step::Form, name: f(cx, 60), user: f(cx, 24), mail: f(cx, 254), pass: cx.new(|cx| Input::new("", cx).most(128).secret()), code: cx.new(|cx| Input::new("123456", cx).most(24).center().grab()), agree: false, busy: false, sent: false, err: String::new(), how: "app", trust: true, mailed: false, link: 0, invite: None, looked: false };
        for i in [&s.name, &s.user, &s.mail, &s.pass, &s.code] { cx.subscribe(i, |a: &mut Self, _, e, cx| match e { InputEvent::Submit => a.submit(cx), InputEvent::Change => if !a.err.is_empty() { a.err.clear(); cx.notify() }, _ => {} }).detach() }
        s
    }
    fn look(&mut self, code: String, cx: &mut Context<Self>) { self.invite = Some((code.clone(), None)); cx.later(net::get(format!("/invites/{code}")), |s, r, _| if let Some(i) = &mut s.invite { i.1 = Some(r) }) }
    fn fail(&mut self, e: &Bad) { self.err = words(e); }
    fn turn(&mut self, m: Mode, cx: &mut Context<Self>) { self.mode = m; self.err.clear(); self.sent = false; self.step = Step::Form; self.link += 1; cx.notify() }
    fn submit(&mut self, cx: &mut Context<Self>) {
        if self.busy { return } if matches!(self.step, Step::Code) { return self.second(cx) }
        let v = |i: &Entity<Input>, cx: &App| i.read(cx).text().trim().to_string(); let (mail, pass) = (v(&self.mail, cx), self.pass.read(cx).text().to_string());
        let need = |s: &mut Self, k: String| { s.err = k; };
        if mail.is_empty() || (pass.is_empty() && self.mode != Mode::Forgot) { return need(self, tt("desktop.fill_in_every_field").into()) }
        self.err.clear();
        match self.mode {
            Mode::Login => { self.busy = true; let f = if mail.contains('@') { net::post("/auth/sign-in/email", json!({ "email": mail, "password": pass })) } else { net::post("/auth/sign-in/username", json!({ "username": mail, "password": pass })) };
                cx.later(f, |s, r, cx| { s.busy = false; match r { Ok(v) if v.on("twoFactorRedirect") => { s.step = Step::Code; s.code.update(cx, |i, cx| i.set("", cx)); } Ok(_) => shell::signed_in(cx), Err(e) => s.fail(&e) } }); }
            Mode::Register => {
                let (name, user) = (v(&self.name, cx), v(&self.user, cx));
                if name.is_empty() || user.is_empty() { return need(self, tt("desktop.fill_in_every_field").into()) }
                if user.chars().count() < 3 || !user.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '.')) { return need(self, tt("auth.letters_numbers_dots_and_underscores")) }
                if pass.chars().count() < 10 { return need(self, tt("auth.the_password_needs_at_least")) }
                if !self.agree { return need(self, tt("desktop.accept_the_terms_of_use_to").into()) }
                self.busy = true;
                cx.later(net::post("/auth/sign-up/email", json!({ "name": name, "email": mail, "password": pass, "username": user, "callbackURL": app_url() })), move |s, r, cx| match r {
                    // If saving the terms fails, the app asks again at the door.
                    Ok(v) if v["token"].is_string() => cx.later(net::post("/me/terms", json!({ "terms": true })), |s: &mut Self, _, cx| { s.busy = false; shell::signed_in(cx) }),
                    Ok(_) => { s.busy = false; s.step = Step::Mail(mail) } Err(e) => { s.busy = false; s.fail(&e) }
                });
            }
            Mode::Forgot => { self.busy = true; cx.later(net::post("/auth/request-password-reset", json!({ "email": mail, "redirectTo": format!("{}/reset-password?next=%2F", app_url()) })), |s, r, _| { s.busy = false; match r { Ok(_) => s.sent = true, Err(e) => s.fail(&e) } }); }
        }
        cx.notify();
    }
    /// The second step, for accounts with two-step verification: a code from the app, by email, or a backup code.
    fn second(&mut self, cx: &mut Context<Self>) {
        let c: String = self.code.read(cx).text().split_whitespace().collect(); if self.busy || c.is_empty() { return } self.busy = true; self.err.clear();
        let p = match self.how { "app" => "verify-totp", "email" => "verify-otp", _ => "verify-backup-code" };
        cx.later(net::post(format!("/auth/two-factor/{p}"), json!({ "code": c, "trustDevice": self.trust })), |s, r, cx| { s.busy = false; match r { Ok(_) => shell::signed_in(cx), Err(e) => s.fail(&e) } }); cx.notify();
    }
    fn mail_code(&mut self, cx: &mut Context<Self>) { self.busy = true; cx.later(net::post("/auth/two-factor/send-otp", json!({})), |s, r, cx| { s.busy = false; match r { Ok(_) => { s.mailed = true; shell::toast(Say::Good, tt("auth.the_code_was_sent_to"), cx) } Err(e) => shell::toast(Say::Bad, words(&e), cx) } }); cx.notify() }
    /// Shows a code, opens the page that confirms it, and waits for the person to do so.
    fn browser(&mut self, cx: &mut Context<Self>) {
        self.link += 1; let mine = self.link; self.busy = true; self.err.clear(); cx.notify();
        cx.later(net::post("/desktop/link", json!({ "device": net::device_name(), "full": true })), move |s, r, cx| { s.busy = false; if s.link != mine { return } match r {
            Err(e) => s.fail(&e),
            Ok(l) => { let (code, url) = (l.s("code").to_string(), l.s("url").to_string()); net::open_page(&url); s.step = Step::Browser { code: code.clone(), url }; let until = Instant::now() + Duration::from_secs(l.n("expiresIn").max(60.) as u64); s.wait(json!({ "code": code, "secret": l["secret"] }), until, mine, cx) }
        } });
    }
    fn wait(&mut self, ask: Value, until: Instant, mine: usize, cx: &mut Context<Self>) {
        let late = |s: &mut Self| { s.step = Step::Form; s.err = tt("desktop.the_code_ran_out_try_again").into() };
        cx.later(gpui::Timer::after(Duration::from_secs(2)), move |s, _, cx| { if s.link != mine { return } if Instant::now() > until { return late(s) }
            cx.later(net::post("/desktop/token", ask.clone()), move |s, r, cx| { if s.link != mine { return } match r {
                Ok(v) if v["cookie"].is_string() => { net().set_cookie(v.s("cookie")); net().set_token(v["token"].as_str().map(String::from)); shell::signed_in(cx) }
                Ok(v) if v["token"].is_string() => { s.step = Step::Form; s.err = tt("desktop.this_server_is_too_old_for").into() }
                Err(e) if e.status == 410 => late(s), _ => s.wait(ask, until, mine, cx),  // not yet, or the network blinked
            } }) });
    }

    fn password(&self, window: &Window, cx: &mut Context<Self>) -> AnyElement {
        let i = &self.pass; let n = i.read(cx).text().chars().count(); let hidden = i.read(cx).hidden(); let new = self.mode == Mode::Register; let good = n >= 10;
        col(12.).child(entry(tt("common.password"), plate(i, window, cx).pr(px(4.)).child(div().id("eye").relative().flex_none().w(px(48.)).h_full().flex().items_center().justify_center().cursor_pointer().tip(if hidden { tt("common.show") } else { tt("auth.hide") }).child(ic(if hidden { "view" } else { "view-off" }, 20.)).on_click(cx.listener(|a, _, _, cx| a.pass.update(cx, |i, cx| { let h = i.hidden(); i.hide(!h, cx) }))))))
            .when(new, |d| d.child(line(12.).pl(px(4.)).text_size(px(14.)).font_weight(FontWeight::MEDIUM).child(div().flex_none().w(px(112.)).h(px(10.)).rounded_full().overflow_hidden().bg(wh(0.1)).child(div().h_full().rounded_full().bg(if good { c(0x3f9d6b) } else { c(BRAND) }).w(relative((n as f32 / 10.).min(1.))))).child(if good { tt("auth.long_enough") } else { tf("auth.at_least_characters", &[&10]) }))).into_any_element()
    }
    fn big(&self, label: String, id: &'static str) -> gpui::Stateful<gpui::Div> { wide(id, V::Primary, if self.busy { tt("auth.one_moment") } else { label }, self.busy) }
    /// The room behind the invite this person followed.
    fn invite_card(&self, cx: &mut Context<Self>) -> Option<AnyElement> {
        let (code, got) = self.invite.as_ref()?; let code = code.clone();
        Some(match got {
            None => waiting("inv", div().mb(px(24.)).h(px(92.)).rounded(px(24.))),
            Some(Err(e)) => col(0.).mb(px(24.)).rounded(px(24.)).border_1().border_color(ca(FG, 0.08)).p(px(16.)).text_size(px(14.)).child(div().font_weight(FontWeight::MEDIUM).child(tt(if matches!(e.status, 403 | 404 | 410) { "auth.this_invite_is_no_longer" } else { "auth.couldnt_load_the_invite" }))).child(div().mt(px(2.)).text_color(c(MUTED)).child(e.msg.clone()))
                .child(line(12.).mt(px(12.)).child(div().id("again").text_color(c(BRAND)).cursor_pointer().hover(|d| d.underline()).child(tt("common.try_again")).on_click(cx.listener(move |s, _, _, cx| s.look(code.clone(), cx)))).child(div().id("without").text_color(c(MUTED)).cursor_pointer().hover(|d| d.text_color(c(FG))).child(tt("auth.continue_without_the_invite")).on_click(cx.listener(|s, _, _, cx| { s.invite = None; shell::after(None, cx); cx.notify() })))).into_any_element(),
            Some(Ok(v)) => { let r = &v["room"]; let own = r.s("owner"); let full = r.n("members") >= r.n("maxMembers"); let until = crate::time::of(&v["invite"]["expiresAt"]);
                col(0.).mb(px(24.)).rounded(px(18.)).bg(c(SOFT)).p(px(16.)).child(line(12.).child(div().flex_none().size(px(40.)).rounded(px(14.)).bg(wh(0.1)).flex().items_center().justify_center().font_weight(FontWeight::SEMIBOLD).child(first(r.s("name")))).child(div().min_w_0().child(div().text_size(px(12.)).line_height(px(16.)).text_color(c(MUTED)).child(if own.is_empty() { tt("auth.youve_been_invited_to_a") } else { tf("auth.is_inviting_you", &[&own]) })).child(div().truncate().font_weight(FontWeight::SEMIBOLD).child(r.s("name").to_string()))))
                    .child(div().mt(px(12.)).flex().flex_wrap().gap_x(px(12.)).gap_y(px(4.)).text_size(px(12.)).line_height(px(16.)).text_color(c(MUTED)).when(r.on("live"), |d| d.child(div().text_color(c(BRAND)).child(tt("auth.open_right_now")))).child(tf("common.people", &[&crate::billing::seats(r.n("members"), r.n("maxMembers"))])).when(r.on("hasPassword"), |d| d.child(tt("common.password_protected"))).when(r.on("defaultCanControl"), |d| d.child(tt("common.control_allowed"))).children(until.map(|t| tf("common.until", &[&format!("{} {}", crate::time::day_month(t), crate::time::clock(t))]))))
                    .when(full, |d| d.child(div().mt(px(8.)).text_size(px(12.)).font_weight(FontWeight::BOLD).child(tt("auth.the_room_is_full_right")))).into_any_element() }
        })
    }
}
/// A field of this screen, taller than the app's own, lit from inside.
fn plate(i: &Entity<Input>, window: &Window, cx: &App) -> gpui::Div { let on = i.read(cx).focused(window); div().relative().w_full().h(px(48.)).flex().items_center().rounded(px(14.)).bg(c(SOFT)).px(px(16.)).text_size(px(16.)).line_height(px(24.)).child(i.clone()).when(on, |d| d.child(div().absolute().top_0().left_0().size_full().rounded(px(14.)).border_2().border_color(c(BRAND)))) }
fn entry(label: String, body: impl IntoElement) -> gpui::Div { div().w_full().min_w_0().flex().flex_col().gap(px(6.)).child(div().pl(px(4.)).text_size(px(13.)).font_weight(FontWeight::MEDIUM).text_color(c(MUTED)).child(label)).child(body) }
fn wide(id: &'static str, v: V, label: String, off: bool) -> gpui::Stateful<gpui::Div> {
    let (bg, over, ink) = if v == V::Primary { (wh(1.), wh(0.9), c(INK)) } else { (c(SOFT), wh(0.1), c(FG)) };
    div().id(id).w_full().h(px(48.)).flex().items_center().justify_center().gap(px(10.)).rounded(px(14.)).bg(bg).hover(move |d| d.bg(over)).active(|d| d.opacity(0.85)).cursor_pointer().text_color(ink).text_size(px(15.)).font_weight(FontWeight::SEMIBOLD).tab_index(0).focus(|d| if by_keys() { d.border_2().border_color(c(BRAND)) } else { d }).child(label).when(off, |d| d.opacity(0.6).cursor_default())
}
/// A text that wraps like a sentence, with something to press at {0}, {1}…, wherever its language puts them.
fn sentence(k: &str, press: Vec<gpui::Stateful<gpui::Div>>) -> gpui::Div {
    let (s, mut press) = (tt(k), press.into_iter().map(Some).collect::<Vec<_>>()); let mut out: Vec<AnyElement> = vec![]; let mut rest = s.as_str();
    let words = |s: &str, out: &mut Vec<AnyElement>| out.extend(s.split_inclusive(' ').map(|w| div().child(w.replace(' ', "\u{a0}")).into_any_element()));
    while let Some((i, n)) = (0..press.len()).filter_map(|n| Some((rest.find(&format!("{{{n}}}"))?, n))).min() { words(&rest[..i], &mut out); if let Some(p) = press[n].take() { out.push(p.into_any_element()) } rest = &rest[i + 3..]; }
    words(rest, &mut out); div().flex().flex_wrap().children(out)
}
pub fn agree_box(on: bool, flip: impl Fn(&mut Window, &mut App) + 'static) -> AnyElement {
    let a = |id: &'static str, k: &str, p: &'static str| div().id(id).cursor_pointer().child(tt(k)).on_click(move |_, _, cx| { cx.stop_propagation(); legal(p) });
    let terms = a("terms", "desktop.i_accept_terms", "terms").border_b_2().border_color(c(BRAND)).hover(|d| d.border_color(c(FG))); let priv_ = a("privacy", "desktop.how_we_use_data_policy", "privacy").border_b_1().border_color(c(MUTED));
    col(10.).font_weight(FontWeight::MEDIUM).child(div().id("agree").flex().items_start().gap(px(12.)).cursor_pointer().text_size(px(15.)).line_height(px(20.)).child(check("box", on)).child(sentence("desktop.i_accept", vec![terms])).on_click(move |_, w, cx| flip(w, cx)))
        .child(sentence("desktop.how_we_use_data", vec![priv_]).pl(px(36.)).text_size(px(14.)).line_height(px(18.)).text_color(c(MUTED))).into_any_element()
}
/// The faint light from above that lies on the sign-in screens.
pub fn light() -> AnyElement {
    use std::sync::{Arc, OnceLock}; static LIGHT: OnceLock<Arc<gpui::RenderImage>> = OnceLock::new();
    const W: u32 = 385; const H: u32 = 81;  // a quarter of 1540 × 324: the ellipse up to where it has faded
    let i = LIGHT.get_or_init(|| { let img = image::RgbaImage::from_fn(W, H, |x, y| { let (dx, dy) = ((x as f32 + 0.5 - W as f32 / 2.) * 4. / 1100., ((y as f32 + 0.5) * 4. + 64.) / 520.); let a = (0.055 * (1. - (dx * dx + dy * dy).sqrt() / 0.7)).max(0.); let v = (a * 255.) as u8; image::Rgba([246, 244, 241, v]) }); Arc::new(gpui::RenderImage::new(vec![image::Frame::new(img)])) });
    div().absolute().top_0().left_0().right_0().flex().justify_center().overflow_hidden().child(gpui::img(gpui::ImageSource::Render(i.clone())).flex_none().w(px(1540.)).h(px(324.))).into_any_element()
}
/// One card in the middle, the logo above it and the legal links below.
pub fn frame(id: &str, title: String, sub: Option<String>, body: impl IntoElement) -> AnyElement {
    let foot = |id: &'static str, k: &str, p: &'static str| div().id(id).cursor_pointer().hover(|d| d.text_color(c(FG))).child(tt(k)).on_click(move |_, _, _| legal(p));
    div().relative().size_full().child(light()).child(div().id("frame").size_full().overflow_y_scroll().flex().flex_col().child(div().my_auto().flex_none().w_full().flex().flex_col().items_center().pt(px(40.)).pb(px(32.)).px(px(16.))
        .child(div().id("home-page").cursor_pointer().child(logo(28.)).on_click(|_, _, _| net::open_page(&net::site_url()))).child(div().h(px(32.)))
        .child(div().relative().w_full().max_w(px(440.)).rounded(px(24.)).bg(c(PANEL)).p(px(36.)).flex().flex_col().child(div().text_size(px(30.)).line_height(px(33.)).snug().child(title)).children(sub.map(|s| div().mt(px(8.)).line_height(px(20.6)).text_color(c(MUTED)).child(s))).child(div().mt(px(28.)).w_full().child(rise(SharedString::from(format!("card {id}")), div().w_full().child(body)))))
        .child(line(20.).mt(px(24.)).text_size(px(13.)).text_color(c(MUTED)).child(foot("p", "common.privacy", "privacy")).child(foot("t", "common.terms_of_use", "terms"))))).into_any_element()
}
fn link(id: &'static str, s: String) -> gpui::Stateful<gpui::Div> { div().id(id).font_weight(FontWeight::SEMIBOLD).border_b_2().border_color(c(BRAND)).cursor_pointer().hover(|d| d.border_color(c(FG))).child(s) }

impl Render for Auth {
    fn render(&mut self, window: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let back = |cx: &mut Context<Self>| div().mt(px(24.)).flex().text_size(px(14.)).text_color(c(MUTED)).child(link("back", tt("auth.back_to_log_in")).on_click(cx.listener(|s, _, _, cx| s.turn(Mode::Login, cx))));
        match &self.step {
            Step::Browser { code, url } => { let url = url.clone();
                return frame("browser", tt("desktop.confirm_in_your_browser").into(), Some(tt("desktop.your_browser_has_opened_check_that").into()), col(22.).items_center()
                    .child(div().text_size(px(44.)).line_height(relative(1.2)).font_weight(FontWeight::BOLD).child(code.clone()).with_animation("code", Animation::new(Duration::from_secs(2)).repeat().with_easing(pulsating_between(0.6, 1.)), |d, v| d.opacity(v)))
                    .child(line(8.).child(btn("again", tt("desktop.open_the_page_again"), V::Primary).on_click(move |_, _, _| net::open_page(&url))).child(btn("no", tt("common.cancel"), V::Ghost).on_click(cx.listener(|s, _, _, cx| s.turn(Mode::Login, cx)))))) }
            Step::Mail(to) => { let to2 = to.clone(); return frame("mail", tt("auth.verify_your_email"), Some(tf("auth.we_sent_a_link_to", &[to, &if self.invite.is_some() { tt("auth.click_it_and_well_take") } else { String::new() }])), col(0.)
                .child(wide("resend", V::Soft, tt("auth.send_the_link_again"), self.busy).on_click(cx.listener(move |s, _, _, cx| { if s.busy { return } s.busy = true; cx.later(net::post("/auth/send-verification-email", json!({ "email": to2, "callbackURL": app_url() })), |s, r, cx| { s.busy = false; match r { Ok(_) => shell::toast(Say::Good, tt("auth.sent_again"), cx), Err(e) => shell::toast(Say::Bad, words(&e), cx) } }) }))).child(back(cx))) }
            Step::Code => { let (i, how) = (&self.code, self.how); let me = cx.entity();
                return frame("code", tt("common.two_step_verification"), Some(tt(match how { "app" => "auth.enter_the_6_digit_code", "email" => "auth.enter_the_6_digit_code_2", _ => "auth.enter_one_of_the_backup" })), col(16.)
                    .child(tabs("how", &how, vec![("app", tt("auth.app")), ("email", tt("common.email")), ("backup", tt("auth.backup_code"))], move |h, _, cx| me.update(cx, |s, cx| { s.how = h; s.err.clear(); s.code.update(cx, |i, cx| { i.set("", cx); i.hint(if h == "backup" { "xxxxx-xxxxx" } else { "123456" }, cx) }); cx.notify() })))
                    .when(how == "email" && !self.mailed, |d| d.child(wide("mailme", V::Soft, tt("auth.email_me_the_code"), self.busy).on_click(cx.listener(|s, _, _, cx| s.mail_code(cx)))))
                    .child(entry(if how == "backup" { tt("auth.backup_code") } else { tt("auth.code_2") }, plate(i, window, cx).text_size(px(20.)).line_height(px(28.))))
                    .child(div().id("trust").flex().items_center().gap(px(12.)).cursor_pointer().text_size(px(14.)).child(check("tr", self.trust)).child(tt("auth.dont_ask_again_on_this")).on_click(cx.listener(|s, _, _, cx| { s.trust = !s.trust; cx.notify() })))
                    .children(oops(&self.err)).child(self.big(tt("auth.verify_and_sign_in"), "verify").on_click(cx.listener(|s, _, _, cx| s.second(cx)))).child(back(cx).mt(px(6.)))) }
            Step::Form => {}
        }
        let m = self.mode; let cfg = &data(cx).cfg; let (google, github, open) = (cfg["providers"].on("google"), cfg["providers"].on("github"), cfg["registrationOpen"].as_bool() != Some(false));
        let title = tt(match m { Mode::Login => "auth.welcome_back", Mode::Register => "auth.create_your_account", Mode::Forgot => "auth.forgot_your_password" }); let sub = tt(match m { Mode::Login if self.invite.is_some() => "auth.log_in_and_well_take", Mode::Register if self.invite.is_some() => "auth.create_your_account_and_pick", Mode::Login => "auth.your_rooms_are_waiting", Mode::Register => "auth.then_open_a_room_send", Mode::Forgot => "auth.enter_your_email_and_well" });
        let f = |i: &Entity<Input>, cx: &App| plate(i, window, cx);
        if !self.looked { self.looked = true; if let Some(code) = shell::invited(cx) { self.look(code, cx) } } let card = self.invite_card(cx);
        let body = col(16.)
            .when(m == Mode::Register && !open, |d| d.child(alarm(tt("auth.new_sign_ups_are_closed"), AMBER)))
            .when(m == Mode::Register, |d| d.child(div().mt(px(4.)).flex().gap(px(16.)).child(div().flex_1().min_w_0().child(entry(tt("common.name"), f(&self.name, cx)))).child(div().flex_1().min_w_0().child(entry(tt("common.username_2"), f(&self.user, cx))))))
            .child(entry(if m == Mode::Login { tt("auth.email_or_username") } else { tt("common.email") }, f(&self.mail, cx)))
            .when(m != Mode::Forgot, |d| d.child(div().mt(px(4.)).child(self.password(window, cx))))
            .when(m == Mode::Register, |d| d.child(div().py(px(4.)).child(agree_box(self.agree, { let me = cx.entity(); move |_, cx| me.update(cx, |s, cx| { s.agree = !s.agree; s.err.clear(); cx.notify() }) }))))
            .children(oops(&self.err)).when(self.sent, |d| d.child(alarm(tt("auth.if_theres_an_account_with"), GREEN)))
            .child(self.big(tt(match m { Mode::Login => "auth.log_in", Mode::Register => "auth.sign_up", Mode::Forgot => "auth.send_link" }), "go").on_click(cx.listener(|s, _, _, cx| s.submit(cx))))
            .when(m != Mode::Forgot && (google || github), |d| d.child(col(12.).mt(px(-4.))
                .when(google, |d| d.child(wide("google", V::Soft, tt("auth.continue_with_google"), false).flex_row_reverse().child(ic("google", 18.)).on_click(cx.listener(|s, _, _, cx| s.browser(cx)))))
                .when(github, |d| d.child(wide("github", V::Soft, tt("auth.continue_with_github"), false).flex_row_reverse().child(ic("github", 18.)).on_click(cx.listener(|s, _, _, cx| s.browser(cx)))))))
            .child(div().mt(px(8.)).flex().flex_wrap().justify_between().gap(px(12.)).text_size(px(14.)).text_color(c(MUTED))
                .child(line(4.).child(if m == Mode::Login { tt("auth.no_account_yet") } else { tt("auth.already_have_an_account") }).child(if m == Mode::Login { link("up", tt("auth.sign_up")).on_click(cx.listener(|s, _, _, cx| s.turn(Mode::Register, cx))) } else { link("in", tt("auth.log_in")).on_click(cx.listener(|s, _, _, cx| s.turn(Mode::Login, cx))) }))
                .when(m == Mode::Login, |d| d.child(link("forgot", tt("auth.forgot_password")).on_click(cx.listener(|s, _, _, cx| s.turn(Mode::Forgot, cx))))));
        let body = col(0.).children(card).child(body);
        frame(match m { Mode::Login => "in", Mode::Register => "up", Mode::Forgot => "forgot" }, title, Some(sub), body)
    }
}

/// Asked once per version of the terms, for accounts that came another way.
pub struct Terms { on: bool, busy: bool, err: String }
impl Terms { pub fn new(_: &mut Context<Self>) -> Self { Self { on: false, busy: false, err: String::new() } } }
impl Render for Terms {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let me = cx.entity(); let off = !self.on || self.busy;
        let press = |id: &'static str, k: &str| div().id(id).font_weight(FontWeight::SEMIBOLD).text_color(c(FG)).border_b_1().border_color(c(FG)).cursor_pointer().child(tt(k));
        let data = press("data", "desktop.dont_want_to_accept_data").on_click(|_, _, cx| shell::go(Route::Settings("data".into()), cx)); let out = press("out", "desktop.dont_want_to_accept_out").on_click(|_, _, cx| shell::sign_out(cx));
        div().size_full().flex().items_center().justify_center().p(px(16.)).child(div().w_full().max_w(px(480.)).rounded(px(28.)).bg(c(PANEL)).p(px(33.)).flex().flex_col().items_start().child(logo(28.)).child(div().mt(px(28.)).text_size(px(28.)).line_height(px(30.8)).snug().child(tt("desktop.one_thing_before_you_go_in")))
            .child(div().mt(px(10.)).text_size(px(16.)).line_height(px(23.2)).text_color(c(MUTED)).child(tt("desktop.we_updated_the_terms_of_use")))
            .child(div().mt(px(24.)).child(agree_box(self.on, move |_, cx| me.update(cx, |s, cx| { s.on = !s.on; cx.notify() })))).when(!self.err.is_empty(), |d| d.child(div().mt(px(16.)).font_weight(FontWeight::SEMIBOLD).text_color(c(RED)).child(self.err.clone())))
            .child(btn("go", if self.busy { tt("desktop.one_moment") } else { tt("desktop.continue") }, V::Primary).mt(px(24.)).w_full().h(px(44.)).dis(off).on_click(cx.listener(move |s, _, _, cx| { if off { return } s.busy = true; cx.later(net::post("/me/terms", json!({ "terms": true })), |s, r, cx| { s.busy = false; match r { Ok(_) => shell::inside(cx), Err(e) => s.err = e.msg } }) })))
            .child(sentence("desktop.dont_want_to_accept", vec![data, out]).w(px(414.)).mt(px(20.)).text_size(px(14.)).line_height(px(22.75)).text_color(c(MUTED))))
    }
}

/// Signed in, but the address isn't confirmed and has to be. The first look sends the link; then it waits for the click, which
/// may happen on another device, and lets the person in by itself.
pub struct Verify { busy: bool, err: String, at: Option<Instant> }
/// When the link was last sent, and to whom: coming back to this page sends no second one.
pub static SENT: std::sync::Mutex<Option<(String, Instant)>> = std::sync::Mutex::new(None);
impl Verify {
    pub fn new(cx: &mut Context<Self>) -> Self {
        let to = data(cx).me.s("email").to_string(); let at = SENT.lock().unwrap().as_ref().filter(|x| x.0 == to && x.1.elapsed() < Duration::from_secs(600)).map(|x| x.1);
        let mut s = Self { busy: false, err: String::new(), at }; if at.is_none() { s.send(false, cx) }
        let mut n = 0; cx.every(1000, move |_, cx| { n += 1; if n % 5 == 0 { cx.later(net::get("/me/terms"), |_, r, cx| if matches!(r, Ok(ref v) if v["verify"] == false) { shell::refresh_me(cx); shell::door(cx) }) } cx.notify(); true }); s
    }
    fn send(&mut self, again: bool, cx: &mut Context<Self>) {
        if self.busy { return } self.busy = true; self.err.clear(); let to = data(cx).me.s("email").to_string();
        cx.later(net::post("/auth/send-verification-email", json!({ "email": to.clone(), "callbackURL": app_url() })), move |s, r, cx| { s.busy = false; match r {
            Ok(_) => { let now = Instant::now(); s.at = Some(now); *SENT.lock().unwrap() = Some((to, now)); if again { shell::toast(Say::Good, tt("auth.sent_again"), cx) } }
            Err(e) => s.err = tt(if e.status == 429 { "auth.too_many_attempts_wait_a" } else { "auth.couldnt_send_the_link" }) } });
    }
}
impl Render for Verify {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let to = data(cx).me.s("email").to_string(); let wait = self.at.map_or(0, |t| 60u64.saturating_sub(t.elapsed().as_secs())); let off = self.busy || wait > 0;
        let word = if self.busy { tt("auth.one_moment") } else if wait > 0 { tf("auth.send_again_in", &[&wait]) } else { tt("auth.send_the_link_again") };
        let sub = if self.at.is_some() { tf("auth.we_sent_a_link_to", &[&to, &""]) } else { tf("auth.confirm_this_address_to_go_on", &[&to]) };
        frame("verify", tt("auth.verify_your_email"), Some(sub), col(0.).child(div().mb(px(20.)).text_size(px(14.)).line_height(px(19.)).text_color(c(MUTED)).child(tt("auth.press_the_link_and_you_are_in"))).children(oops(&self.err))
            .child(wide("resend", V::Soft, word, off).on_click(cx.listener(move |s, _, _, cx| if !off { s.send(true, cx) })))
            .child(line(24.).mt(px(24.)).text_size(px(14.)).child(link("out", tt("common.sign_out")).on_click(|_, _, cx| shell::sign_out(cx))).child(link("account", tt("common.my_account")).on_click(|_, _, cx| shell::go(Route::Settings("profile".into()), cx)))))
    }
}
