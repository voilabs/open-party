//! The account: profile, password and devices, billing, preferences, and what is kept about you. The web app's counterparts are
//! apps/web/src/views/settings/*.tsx.
use std::{sync::Arc, time::{Duration, Instant}};
use gpui::{Animation, AnimationExt as _, AnyElement, AnyView, App, ClipboardItem, Context, Entity, FontWeight, RenderImage, SharedString, Window, div, ease_out_quint, img, prelude::*, px};
use serde_json::{Value, json};

use super::{auth::SENT, billing::Billing, night::save_file_as};
use crate::{billing, i18n::{self, tf, tt}, input::{Input, InputEvent}, kit::{Later as _, *}, net::{self, J as _}, panes::{self, Tone, group, head, mark, rows_as, setting, setting_as, skel}, pics, room::slider, shell::{self, Say, data}, tell, time};

#[derive(Clone, Copy, PartialEq)]
enum Tab { Profile, Security, Billing, Preferences, Data }
/// The tab in front, for a page that is drawn anew in another language.
static AT: std::sync::Mutex<&str> = std::sync::Mutex::new("");
pub fn here() -> String { AT.lock().unwrap().to_string() }
fn word(t: Tab) -> &'static str { match t { Tab::Profile => "profile", Tab::Security => "security", Tab::Billing => "subscription", Tab::Preferences => "preferences", Tab::Data => "data" } }
pub struct Settings { tab: Tab, view: AnyView }
impl Settings {
    pub fn new(path: String, cx: &mut Context<Self>) -> Self {
        let tab = match path.split(['/', '?']).next().unwrap_or("") { "security" => Tab::Security, "subscription" | "billing" => Tab::Billing, "preferences" => Tab::Preferences, "data" => Tab::Data, _ => Tab::Profile };
        *AT.lock().unwrap() = word(tab); Self { tab, view: page(tab, &path, cx) }
    }
}
fn page(tab: Tab, path: &str, cx: &mut Context<Settings>) -> AnyView { match tab { Tab::Profile => cx.new(Profile::new).into(), Tab::Security => cx.new(Security::new).into(), Tab::Billing => cx.new(|cx| Billing::new(path, cx)).into(), Tab::Preferences => cx.new(Preferences::new).into(), Tab::Data => cx.new(|_| Kept { busy: false }).into() } }
impl Render for Settings {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let me = cx.weak_entity(); let list = vec![(Tab::Profile, tt("common.profile"), "user-circle"), (Tab::Security, tt("common.security_and_devices"), "lock-password"), (Tab::Billing, tt("settings.layout.billing"), "credit-card"), (Tab::Preferences, tt("common.preferences"), "settings-03"), (Tab::Data, tt("common.data_and_account"), "database-01")];
        col(0.).child(div().text_size(px(48.)).line_height(px(48.)).snug().child(tt("common.account")))
            .child(div().mt(px(32.)).flex().items_start().gap(px(40.))
                .child(panes::nav(self.tab, list, move |k, _, cx| { let _ = me.update(cx, |s, cx| { s.tab = k; *AT.lock().unwrap() = word(k); s.view = page(k, "", cx); cx.notify() }); shell::to_top(cx) }))
                .child(rise(("tab", self.tab as usize), div().flex_1().min_w_0().child(self.view.clone()))))
    }
}
fn button(id: &'static str, icon: &'static str, label: String, v: V) -> gpui::Stateful<gpui::Div> { btn_sm(id, "", v).child(ic(icon, 16.).text_color(ink(v))).child(label) }

// ---- profile ----
struct Profile { name: Entity<Input>, user: Entity<Input>, of: String, saving: bool, up: bool, ring: u8, mail: Option<bool>, sending: bool, err: &'static str }
/// When the link last went to this address: the page that asks for it waits the same minute.
fn sent(to: &str) -> Option<Instant> { SENT.lock().unwrap().as_ref().filter(|x| x.0 == to).map(|x| x.1) }
impl Profile {
    fn new(cx: &mut Context<Self>) -> Self {
        let name = cx.new(|cx| Input::new("", cx).most(40)); let user = cx.new(|cx| Input::new("", cx).most(30));
        for i in [&name, &user] { cx.subscribe(i, |s: &mut Self, _, e, cx| match e { InputEvent::Submit => s.save(cx), _ => cx.notify() }).detach() }
        shell::refresh_me(cx); let mut s = Self { name, user, of: String::new(), saving: false, up: false, ring: 0, mail: None, sending: false, err: "" }; s.fill(cx);
        if !data(cx).me.on("emailVerified") {
            cx.later(net::get("/me/terms"), |s: &mut Self, r, cx| { s.mail = Some(r.ok().and_then(|v| v["mail"].as_bool()).unwrap_or(true)); cx.notify() });
            // Notices by itself when the link was pressed.
            let mut n = 0; cx.every(1000, move |s: &mut Self, cx| { let u = data(cx).me.clone(); if sent(u.s("email")).is_none() { return true } n += 1; cx.notify(); if u.on("emailVerified") { shell::toast(Say::Good, tt("settings.profile.email_verified"), cx); s.err = ""; return false } if n % 5 == 0 { shell::refresh_me(cx) } true });
        } s
    }
    fn verify(&mut self, cx: &mut Context<Self>) {
        if self.sending { return } self.sending = true; self.err = ""; cx.notify(); let to = data(cx).me.s("email").to_string();
        cx.later(net::post("/auth/send-verification-email", json!({ "email": to.clone(), "callbackURL": net::app_url() })), move |s: &mut Self, r, cx| { s.sending = false; match r {
            Ok(_) => *SENT.lock().unwrap() = Some((to, Instant::now())), Err(e) if e.code == "EMAIL_ALREADY_VERIFIED" => shell::refresh_me(cx), Err(e) => s.err = if e.status == 429 { "auth.too_many_attempts_wait_a" } else { "auth.couldnt_send_the_link" } } cx.notify() });
    }
    fn fill(&mut self, cx: &mut Context<Self>) { let u = data(cx).me.clone(); if u.s("id").is_empty() { return } self.of = u.s("id").into(); self.name.update(cx, |i, cx| i.set(u.s("name"), cx)); self.user.update(cx, |i, cx| i.set(u.s("username"), cx)); cx.notify() }
    fn typed(&self, cx: &App) -> (String, String) { (self.name.read(cx).text().to_string(), self.user.read(cx).text().to_string()) }
    fn save(&mut self, cx: &mut Context<Self>) {
        let (n, u) = self.typed(cx); let had = data(cx).me.opt("username").is_some(); if self.saving || n.trim().is_empty() || (had && u.trim().is_empty()) { return } self.saving = true; cx.notify();
        let body = if u.is_empty() { json!({ "name": n }) } else { json!({ "name": n, "username": u }) };
        cx.later(net::post("/auth/update-user", body), |s: &mut Self, r, cx| { s.saving = false; match r { Ok(_) => { shell::toast(Say::Good, tt("settings.profile.profile_saved"), cx); let u = s.typed(cx).1.to_lowercase(); s.user.update(cx, |i, cx| i.set(u, cx)); shell::refresh_me(cx) } Err(e) => shell::oops(&e, cx) } });
    }
    fn photo(&mut self, cx: &mut Context<Self>) {
        if self.up { return } let ask = cx.prompt_for_paths(gpui::PathPromptOptions { files: true, directories: false, multiple: false, prompt: None });
        cx.later(ask, |s: &mut Self, r, cx| if let Ok(Ok(Some(l))) = r && let Some(p) = l.into_iter().next() {
            if std::fs::metadata(&p).is_ok_and(|m| m.len() > 1 << 20) { return shell::toast(Say::Bad, tt("settings.profile.the_photo_can_be_up"), cx) }
            let Ok(b) = std::fs::read(&p) else { return }; let mime = match b.get(..2) { Some([0x89, 0x50]) => "image/png", Some([0xff, 0xd8]) => "image/jpeg", _ => "image/webp" }; let n = p.file_name().unwrap_or_default().to_string_lossy().to_string(); s.up = true; cx.notify();
            cx.later(net::upload("/me/avatar", "file", &n, mime, b, vec![]), |s: &mut Self, r, cx| { s.up = false; match r { Ok(_) => { shell::toast(Say::Good, tt("settings.profile.photo_updated"), cx); shell::refresh_me(cx) } Err(e) => shell::oops(&e, cx) } });
        });
    }
}
impl Render for Profile {
    fn render(&mut self, w: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let u = data(cx).me.clone(); let top = head(tt("common.profile"), tt("settings.profile.what_other_people_see_in")); if u.s("id").is_empty() { return div().child(top).child(group("", None, false, None, false, skel("w", 3, 44.))) }
        let (n, un) = self.typed(cx); let dirty = n != u.s("name") || un.to_lowercase() != u.s("username"); let image = u.s("image").to_string(); let drawn = (1..=5).find(|i| image == format!("/avatars/{i}.svg")); let own = !image.is_empty() && drawn.is_none(); let up = self.up;
        let face = div().id("face").relative().flex_none().size(px(96.)).rounded_full().overflow_hidden().cursor_pointer().group("face").tab_index(0).when(by_keys(), |d| d.focus(|d| d.border_2().border_color(c(BRAND))))
            .child(avatar(Some(&image), u.s("name"), 96., None, cx).with_animation(SharedString::from(format!("pic {image}")), Animation::new(Duration::from_millis(300)).with_easing(ease_out_quint()), |d, v| d.opacity(v)))
            .child(div().absolute().inset_0().rounded_full().flex().items_center().justify_center().bg(dark(0.45)).map(|d| if up { d.child(spinner(22.)) } else { d.opacity(0.).group_hover("face", |d| d.opacity(1.)).child(ic("camera-01", 22.).text_color(wh(1.))) })).on_click(cx.listener(|s, _, _, cx| s.photo(cx)));
        let picks = (1..=5u8).map(|i| { let on = drawn == Some(i); div().id(("pick", i as usize)).relative().size(px(48.)).rounded_full().cursor_pointer().when(!on, |d| d.opacity(0.7).hover(|d| d.opacity(1.).top(px(-2.)))).tip(tf("settings.profile.avatar", &[&i])).child(img(pics::critter(i as usize - 1)).size_full())
            .when(on, |d| d.child(div().absolute().top(px(-4.)).left(px(-4.)).size(px(56.)).rounded_full().border_2().border_color(c(BRAND)).with_animation(("ring", self.ring as usize), Animation::new(Duration::from_millis(320)).with_easing(ease_out_quint()), |d, v| { let g = 8. * (1. - v); d.opacity(v).top(px(-4. - g)).left(px(-4. - g)).size(px(56. + 2. * g)) })))
            .on_click(cx.listener(move |s, _, _, cx| if !on { s.ring = s.ring.wrapping_add(1); cx.later(net::send("PUT", "/me/avatar/default", Some(json!({ "n": i }))), |_: &mut Self, r, cx| match r { Ok(_) => shell::refresh_me(cx), Err(e) => shell::oops(&e, cx) }) })) }).collect::<Vec<_>>();
        let verified = if u.on("emailVerified") { mark(Tone::Good, "").gap(px(4.)).child(ic("checkmark-badge-01", 14.).text_color(c(0x00d492))).child(tt("common.verified")) } else { mark(Tone::Warn, tt("common.not_verified")) };
        let had = u.opt("username").is_some(); let bad = self.saving || n.trim().is_empty() || (had && un.trim().is_empty());
        div().child(top)
            .child(group("", None, false, None, false, div()
                .child(line(20.).child(face).child(div().flex_1().min_w_0().child(div().text_size(px(18.)).line_height(px(27.)).font_weight(FontWeight::SEMIBOLD).child(cut(u.s("name").to_string()))).child(dim(if had { format!("@{}", u.s("username")) } else { u.s("email").into() }, 14.))
                    .child(line(8.).mt(px(12.)).child(button("photo", "camera-01", tt(if own { "settings.profile.change_photo" } else { "settings.profile.upload_photo" }), V::Outline).dis(up).on_click(cx.listener(|s, _, _, cx| s.photo(cx))))
                        .when(own, |d| d.child(button("drop", "delete-02", tt("common.remove"), V::Ghost).on_click(cx.listener(|_, _, _, cx| cx.later(net::send("DELETE", "/me/avatar", None), |_: &mut Self, r, cx| match r { Ok(_) => { shell::toast(Say::Good, tt("settings.profile.photo_removed"), cx); shell::refresh_me(cx) } Err(e) => shell::oops(&e, cx) }))))))
                    .child(hint(tt("settings.profile.png_jpeg_or_webp_up")).mt(px(8.)))))
                .child(div().mt(px(20.)).border_t_1().border_color(ca(FG, 0.08)).pt(px(16.)).child(dim(tt("settings.profile.or_pick_a_ready_made"), 13.).mb(px(10.))).child(div().flex().flex_wrap().gap(px(10.)).children(picks)))))
            .child(rows_as(tt("common.details"), None, false, None, {
                let mut l = vec![setting(tt("common.name"), Some(tt("settings.profile.the_name_shown_in_rooms")), div().w(px(288.)).child(lit(field(&self.name), &self.name, w, cx))),
                    setting(tt("common.username_2"), Some(tt("settings.profile.your_friends_find_you_with")), div().w(px(288.)).child(lit(field(&self.user).pl(px(28.)).child(div().absolute().left(px(12.)).text_color(c(MUTED)).child("@")), &self.user, w, cx))),
                    setting(tt("common.email"), Some(u.s("email").into()), verified)];
                if !u.on("emailVerified") && let Some(mail) = self.mail {
                    let at = sent(u.s("email")); let wait = at.map_or(0, |t| 60u64.saturating_sub(t.elapsed().as_secs()));
                    let say = if !mail { tt("settings.profile.no_mail_server") } else if at.is_some() { format!("{} {}", tf("auth.we_sent_a_link_to", &[&u.s("email"), &""]), tt("settings.profile.press_the_link")) } else { tt("settings.profile.verify_to_keep_account") };
                    let word = if self.sending { tt("auth.one_moment") } else if wait > 0 { tf("auth.send_again_in", &[&wait]) } else { tt(if at.is_some() { "auth.send_the_link_again" } else { "auth.send_link" }) };
                    l.push(rise("verify", line(12.).w_full().my(px(16.)).justify_between().rounded(px(16.)).bg(ca(FG, 0.05)).px(px(16.)).py(px(12.))
                        .child(div().flex_1().min_w_0().child(dim(say, 13.).line_height(px(18.))).when(!self.err.is_empty(), |d| d.child(div().mt(px(4.)).text_size(px(13.)).text_color(c(RED)).child(tt(self.err)))))
                        .when(mail, |d| d.child(button("verify", "sent", word, V::Primary).flex_none().dis(self.sending || wait > 0).on_click(cx.listener(|s, _, _, cx| s.verify(cx)))))));
                }
                if dirty { l.push(rise("dirty", line(12.).mb(px(16.)).justify_between().rounded(px(16.)).bg(ca(FG, 0.05)).px(px(16.)).py(px(12.)).child(dim(tt("settings.profile.there_are_unsaved_changes"), 13.))
                    .child(line(8.).child(btn_sm("no", tt("common.cancel"), V::Ghost).on_click(cx.listener(|s, _, _, cx| s.fill(cx)))).child(btn_sm("save", tt(if self.saving { "common.saving" } else { "common.save" }), V::Primary).dis(bad).on_click(cx.listener(|s, _, _, cx| s.save(cx))))))) } l }))
    }
}

// ---- password, two-step sign-in and devices ----
struct Security { cur: Entity<Input>, next: Entity<Input>, busy: bool, turning: bool, mine: String, sessions: Option<Vec<Value>>, apps: Vec<Value> }
/// "Firefox · Windows" from what a device calls itself; the app says its own name.
fn device(ua: &str) -> String {
    if ua.is_empty() { return tt("common.unknown_device") } let has = |s: &str| ua.contains(s);
    let b = [("OpenParty-Desktop", "Open Party"), ("CriOS", "Chrome"), ("FxiOS", "Firefox"), ("Edg/", "Edge"), ("OPR/", "Opera"), ("Firefox/", "Firefox"), ("Chrome/", "Chrome"), ("Safari/", "Safari"), ("curl", "curl")].iter().find(|x| has(x.0)).map_or_else(|| tt("settings.security.browser"), |x| x.1.into());
    match [("Windows", "Windows"), ("Android", "Android"), ("iPhone", "iOS"), ("iPad", "iOS"), ("Mac OS", "macOS"), ("Linux", "Linux")].iter().find(|x| has(x.0)) { Some(o) => format!("{b} · {}", o.1), None => b }
}
fn ago(v: &Value) -> String { let Some(at) = time::of(v) else { return String::new() }; let m = ((time::now() - at) as f64 / 60_000.).round() as i64; if m < 1 { tt("settings.security.just_now") } else if m < 60 { tf("settings.security.min_ago", &[&m]) } else if m < 1440 { tf("settings.security.h_ago", &[&((m as f64 / 60.).round() as i64)]) } else { time::short(at) } }
fn wrong(e: &net::Bad, or: &str) -> String { if e.code == "INVALID_PASSWORD" { tt("common.wrong_password") } else if e.status == 0 || !e.msg.is_empty() { e.msg.clone() } else { tt(or) } }
impl Security {
    fn new(cx: &mut Context<Self>) -> Self {
        let cur = cx.new(|cx| Input::new("", cx).secret().most(128)); let next = cx.new(|cx| Input::new("", cx).secret().most(128));
        for i in [&cur, &next] { cx.subscribe(i, |s: &mut Self, _, e, cx| match e { InputEvent::Submit => s.change(cx), _ => cx.notify() }).detach() }
        let mut s = Self { cur, next, busy: false, turning: false, mine: String::new(), sessions: None, apps: vec![] }; s.load(cx); s.load_apps(cx); shell::refresh_me(cx); s
    }
    fn load(&mut self, cx: &mut Context<Self>) {
        cx.later(async { (net::get("/auth/get-session").await, net::get("/auth/list-sessions").await) }, |s: &mut Self, (a, b), _| { if let Ok(v) = a { s.mine = v["session"].s("token").into() }
            let mut l = b.ok().and_then(|v| v.as_array().cloned()).unwrap_or_default(); l.sort_by_key(|x| x.s("token") != s.mine); s.sessions = Some(l) });
    }
    fn load_apps(&mut self, cx: &mut Context<Self>) { cx.later(net::get("/me/desktop"), |s: &mut Self, r, _| if let Ok(Value::Array(l)) = r { s.apps = l }) }
    fn change(&mut self, cx: &mut Context<Self>) {
        let (a, b) = (self.cur.read(cx).text().to_string(), self.next.read(cx).text().to_string()); if self.busy || a.is_empty() || b.chars().count() < 10 { return } self.busy = true; cx.notify();
        cx.later(net::post("/auth/change-password", json!({ "currentPassword": a, "newPassword": b, "revokeOtherSessions": true })), |s: &mut Self, r, cx| { s.busy = false; match r { Err(e) => shell::toast(Say::Bad, e.msg, cx), Ok(_) => {
            shell::toast(Say::Good, tt("settings.security.password_changed_sessions_on_other"), cx); for i in [&s.cur, &s.next] { i.update(cx, |i, cx| i.set("", cx)) }
            // The old sign-in took this computer's lending key with it.
            cx.later(net::bg(net::tunnel_token(true)), |s: &mut Self, _, cx| s.load_apps(cx)); s.load(cx) } } });
    }
    /// Asks for the password, then sends it with the rest.
    fn with_password(&mut self, title: &str, yes: &str, danger: bool, path: &'static str, or: &'static str, then: impl FnOnce(&mut Self, Value, &mut Context<Self>) + 'static, cx: &mut Context<Self>) {
        let me = cx.weak_entity(); shell::ask_as(tt(title), Some(tt("settings.security.type_your_password_to_continue")), tt(yes), tt("common.password"), true, false, "", danger, move |p, cx| { let _ = me.update(cx, |s, cx| { s.turning = true; cx.notify();
            let body = if path.ends_with("enable") { json!({ "password": p, "issuer": "open party" }) } else { json!({ "password": p }) };
            cx.later(net::post(path, body), move |s: &mut Self, r, cx| { s.turning = false; match r { Ok(v) => then(s, v, cx), Err(e) => shell::toast(Say::Bad, wrong(&e, or), cx) } }) }); }, cx)
    }
    fn two(&mut self, cx: &mut Context<Self>) {
        self.with_password("settings.security.turn_on_two_step_verification", "common.continue", false, "/auth/two-factor/enable", "settings.security.couldnt_turn_it_on", |_, v, cx| {
            let uri = v.s("totpURI").to_string(); let codes: Vec<String> = v.a("backupCodes").iter().filter_map(|x| x.as_str().map(String::from)).collect(); let Some(qr) = picture(&uri) else { return shell::toast(Say::Bad, tt("settings.security.couldnt_turn_it_on"), cx) };
            let secret = uri.split(['?', '&']).find_map(|p| p.strip_prefix("secret=")).unwrap_or("").to_string();
            let v = cx.new(|cx| { let code = cx.new(|cx| Input::new("123456", cx).most(8).center().grab()); cx.subscribe(&code, |s: &mut TwoStep, _, e, cx| match e { InputEvent::Submit => s.confirm(cx), _ => cx.notify() }).detach(); TwoStep { qr, secret, codes, code, saved: false, busy: false } });
            shell::dialog(tt("settings.security.connect_your_authenticator_app"), Some(tt("settings.security.press_add_account_in_the")), 460., v.into(), cx) }, cx)
    }
}
/// The square an authenticator app scans.
fn picture(s: &str) -> Option<Arc<RenderImage>> {
    let q = qrcodegen::QrCode::encode_text(s, qrcodegen::QrCodeEcc::Low).ok()?; const K: i32 = 8; let n = q.size();
    let im = image::RgbaImage::from_fn((n * K) as u32, (n * K) as u32, |x, y| image::Rgba(if q.get_module(x as i32 / K, y as i32 / K) { [0, 0, 0, 255] } else { [255; 4] }));
    Some(Arc::new(RenderImage::new(smallvec::smallvec![image::Frame::new(im)])))
}
fn mono() -> &'static str { if cfg!(windows) { "Consolas" } else if cfg!(target_os = "macos") { "Menlo" } else { "monospace" } }
fn code_list(list: &[String]) -> gpui::Div {
    let all = list.join("\n"); let b = all.clone();
    div().child(div().grid().grid_cols(2).gap(px(8.)).rounded(px(16.)).bg(ca(FG, 0.05)).p(px(16.)).font_family(mono()).text_size(px(14.)).children(list.iter().map(|x| div().text_center().child(x.clone()))))
        .child(line(8.).mt(px(12.)).child(button("copy", "copy-01", tt("common.copy"), V::Outline).on_click(move |_, _, cx| { cx.write_to_clipboard(ClipboardItem::new_string(all.clone())); shell::toast(Say::Good, tt("common.copied"), cx) }))
            .child(button("save", "download-04", tt("common.download"), V::Outline).on_click(move |_, _, cx| super::night::save_file("open-party-yedek-kodlar.txt", b.clone().into_bytes(), cx))))
}
struct TwoStep { qr: Arc<RenderImage>, secret: String, codes: Vec<String>, code: Entity<Input>, saved: bool, busy: bool }
impl TwoStep {
    fn confirm(&mut self, cx: &mut Context<Self>) {
        let k: String = self.code.read(cx).text().split_whitespace().collect(); if self.busy || k.len() < 6 { return } self.busy = true; cx.notify();
        cx.later(net::post("/auth/two-factor/verify-totp", json!({ "code": k })), |s: &mut Self, r, cx| { s.busy = false; match r { Err(e) => shell::toast(Say::Bad, if e.status == 0 { e.msg } else { tt("settings.security.wrong_code_enter_the_current") }, cx),
            Ok(_) => { s.saved = true; shell::refresh_me(cx); shell::retitle(tt("settings.security.keep_your_backup_codes"), Some(tt("settings.security.if_you_cant_reach_your")), cx) } } });
    }
}
impl Render for TwoStep {
    fn render(&mut self, w: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        if self.saved { return rise("codes", col(16.).child(code_list(&self.codes)).child(btn("done", tt("settings.security.saved_them_done"), V::Primary).w_full().on_click(|_, _, cx| { shell::close(cx); shell::toast(Say::Good, tt("settings.security.two_step_verification_is_on"), cx) }))) }
        let short = self.code.read(cx).text().split_whitespace().map(str::len).sum::<usize>() < 6; let s = self.secret.clone();
        rise("scan", col(16.).child(div().flex().justify_center().child(div().rounded(px(16.)).bg(wh(1.)).p(px(16.)).child(img(self.qr.clone()).size(px(176.)))))
            .child(div().text_center().child(hint(tt("settings.security.cant_scan_it_enter_this")).text_center()).child(div().id("secret").mt(px(4.)).w_full().font_family(mono()).text_size(px(13.)).cursor_pointer().hover(|d| d.text_color(c(BRAND))).tip(tt("common.copy")).child(self.secret.clone()).on_click(move |_, _, cx| { cx.write_to_clipboard(ClipboardItem::new_string(s.clone())); shell::toast(Say::Good, tt("common.copied"), cx) })))
            .child(lit(field(&self.code).h(px(48.)).font_family(mono()).text_size(px(20.)), &self.code, w, cx))
            .child(btn("go", tt(if self.busy { "settings.security.verifying" } else { "settings.security.verify_and_turn_on" }), V::Primary).w_full().dis(self.busy || short).on_click(cx.listener(|s, _, _, cx| s.confirm(cx)))))
    }
}
struct Codes(Vec<String>);
impl Render for Codes { fn render(&mut self, _: &mut Window, _: &mut Context<Self>) -> impl IntoElement { col(16.).child(code_list(&self.0)).child(btn("ok", tt("common.ok"), V::Primary).w_full().on_click(|_, _, cx| shell::close(cx))) } }
impl Render for Security {
    fn render(&mut self, w: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let on = data(cx).me.on("twoFactorEnabled"); let ok = !self.cur.read(cx).is_empty() && self.next.read(cx).text().chars().count() >= 10 && !self.busy; let label = |s: String| dim(s, 13.);
        let fields = div().flex().items_end().gap(px(12.)).child(col(6.).flex_1().min_w_0().child(label(tt("settings.security.current_password"))).child(lit(field(&self.cur), &self.cur, w, cx))).child(col(6.).flex_1().min_w_0().child(label(tt("common.new_password"))).child(lit(field(&self.next), &self.next, w, cx)))
            .child(btn("change", tt(if self.busy { "settings.security.changing" } else { "settings.security.change_password" }), V::Primary).flex_none().dis(!ok).on_click(cx.listener(|s, _, _, cx| s.change(cx))));
        let two = setting_as(line(8.).child(ic("security-check", 16.).text_color(c(if on { 0x00d492 } else { MUTED }))).child(tt(if on { "common.light" } else { "common.off" })), Some(tt(if on { "settings.security.a_code_is_asked_for" } else { "settings.security.your_account_is_protected_only" })),
            if on { line(8.).child(btn_sm("renew", tt("settings.security.new_backup_codes"), V::Outline).on_click(cx.listener(|s, _, _, cx| s.with_password("settings.security.create_new_backup_codes", "common.create", false, "/auth/two-factor/generate-backup-codes", "settings.security.couldnt_create_them", |_, v, cx| {
                    let l = v.a("backupCodes").iter().filter_map(|x| x.as_str().map(String::from)).collect(); let v = cx.new(|_| Codes(l)); shell::dialog(tt("settings.security.your_new_backup_codes"), Some(tt("settings.security.the_old_codes_no_longer")), 460., v.into(), cx) }, cx))))
                .child(btn_sm("off", tt("common.close"), V::Ghost).on_click(cx.listener(|s, _, _, cx| s.with_password("settings.security.turn_off_two_step_verification", "common.close", true, "/auth/two-factor/disable", "settings.security.couldnt_turn_it_off", |_, _, cx| { shell::toast(Say::Good, tt("settings.security.two_step_verification_turned_off"), cx); shell::refresh_me(cx) }, cx)))) }
            else { line(8.).child(btn_sm("on", tt("common.open"), V::Primary).dis(self.turning).on_click(cx.listener(|s, _, _, cx| s.two(cx)))) });
        let apps: Vec<AnyElement> = self.apps.iter().enumerate().map(|(i, d)| { let id = d.s("id").to_string(); setting(d.s("name").to_string(), Some(tf("common.last_active", &[&ago(&d["lastSeenAt"])])), btn_sm(("app", i), tt("common.sign_out"), V::Ghost).on_click(cx.listener(move |_, _, _, cx| { let i2 = id.clone();
            cx.later(net::send("DELETE", format!("/me/desktop/{id}"), None), move |s: &mut Self, r, cx| match r { Ok(_) => { s.apps.retain(|x| x.s("id") != i2); s.load(cx) } Err(e) => shell::oops(&e, cx) }) }))) }).collect();
        let many = self.sessions.as_ref().is_some_and(|l| l.len() > 1);
        let others = many.then(|| btn_sm("others", tt("settings.security.sign_out_of_the_others"), V::Outline).flex_none().on_click(cx.listener(|_, _, _, cx| cx.later(net::post("/auth/revoke-other-sessions", json!({})), |s: &mut Self, r, cx| { match r { Ok(_) => shell::toast(Say::Good, tt("settings.security.signed_out_on_your_other"), cx), Err(e) => shell::toast(Say::Bad, e.msg, cx) } s.load(cx); s.load_apps(cx) }))).into_any_element());
        let devices = match &self.sessions { None => group(tt("settings.security.devices"), Some(tt("settings.security.if_you_see_a_device")), false, None, false, skel("dw", 2, 56.)), Some(l) => rows_as(tt("settings.security.devices"), Some(tt("settings.security.if_you_see_a_device")), false, others, l.iter().enumerate().map(|(i, s)| { let token = s.s("token").to_string(); let here = token == self.mine;
            setting_as(line(8.).child(device(s.s("userAgent"))).when(here, |d| d.child(mark(Tone::Brand, tt("settings.security.this_device")))), Some(tf("common.last_active", &[&ago(&s["updatedAt"])])), div().when(!here, |d| d.child(btn_sm(("out", i), tt("common.sign_out"), V::Ghost).on_click(cx.listener(move |_, _, _, cx| cx.later(net::post("/auth/revoke-session", json!({ "token": token })), |s: &mut Self, _, cx| { s.load(cx); s.load_apps(cx) })))))) }).collect()) };
        div().child(head(tt("common.security_and_devices"), tt("settings.security.your_password_and_the_devices")))
            .child(group(tt("common.password"), Some(tt("settings.security.changing_your_password_signs_you")), false, None, false, div().child(fields).child(hint(tt("settings.security.at_least_10_characters")).mt(px(8.)))))
            .child(rows_as(tt("common.two_step_verification"), Some(tt("settings.security.when_you_sign_in_youre")), false, None, vec![two]))
            .when(!apps.is_empty(), |d| d.child(rows_as(tt("settings.security.desktop_app"), Some(tt("settings.security.computers_that_can_list_your")), false, None, apps))).child(devices)
    }
}

// ---- preferences ----
struct Preferences { now: Value, line: Vec<Value>, sending: bool, vol: f32, vol_run: usize, can: bool }
impl Preferences {
    fn new(cx: &mut Context<Self>) -> Self {
        shell::refresh_billing(cx); cx.later(net::get("/me/preferences"), |s: &mut Self, r, cx| match r { Ok(v) => { s.vol = v["defaultVolume"].as_f64().unwrap_or(100.) as f32; s.now = v } Err(e) => shell::oops(&e, cx) });
        cx.observe(&crate::update::here(cx), |_, _, cx| cx.notify()).detach();
        cx.later(net::get("/oilang/locales"), |_: &mut Self, r, cx| if let Ok(v) = r { if i18n::keep_languages(v.a("data")) { shell::respoken(cx) } });
        Self { now: Value::Null, line: vec![], sending: false, vol: 100., vol_run: 0, can: tell::allowed() }
    }
    /// Saves run one after another; a failure rolls back only its own fields.
    fn save(&mut self, k: &str, v: Value, cx: &mut Context<Self>) { let was = self.now[k].clone(); self.now[k] = v.clone(); self.line.push(json!({ "k": k, "v": v, "was": was })); self.next(cx); cx.notify() }
    fn next(&mut self, cx: &mut Context<Self>) {
        if self.sending || self.line.is_empty() { return } self.sending = true; let x = self.line.remove(0); let k = x.s("k").to_string(); let mut body = json!({}); body[&k] = x["v"].clone();
        cx.later(net::send("PUT", "/me/preferences", Some(body)), move |s: &mut Self, r, cx| { s.sending = false; match r { Ok(_) => shell::toast_as("pref", Say::Good, tt("settings.preferences.preference_saved"), None, 3., None, cx), Err(e) => { if s.now[&k] == x["v"] { s.now[&k] = x["was"].clone(); if k == "defaultVolume" { s.vol = x["was"].as_f64().unwrap_or(100.) as f32 } } shell::oops(&e, cx) } } s.next(cx) });
    }
    /// The level is saved once the hand has rested.
    fn volume(&mut self, v: f32, cx: &mut Context<Self>) { self.vol = (v * 100.).round(); self.vol_run += 1; let mine = self.vol_run; cx.later(gpui::Timer::after(Duration::from_millis(500)), move |s: &mut Self, _, cx| if s.vol_run == mine && s.now["defaultVolume"].as_f64() != Some(s.vol as f64) { let v = s.vol as i64; s.save("defaultVolume", v.into(), cx) }); cx.notify() }
}
impl Render for Preferences {
    fn render(&mut self, w: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let me = cx.entity(); let locks = data(cx).cfg["locks"].clone(); let here = !self.now.is_null();
        let langs = choices(i18n::languages()); let lang = select("lang", i18n::locale(), langs, false, w, cx, |v, _, cx| shell::speak(&v, cx)).w(px(192.));
        let want = tell::wants(cx); let (rooms, nights) = want.as_ref().map_or((true, true), |x| (x.on("rooms"), x.on("nights"))); self.can = if want.is_some() { tell::allowed() } else { self.can };
        let mut bells = vec![setting(tt("push.notify_me_on_this_device"), Some(if cfg!(windows) { tt("desktop.the_app_stays_beside_the_clock") } else { tt("desktop.while_the_app_is_open") }.into()), switch("bell", want.is_some(), false).on_click(cx.listener(|_, _, _, cx| { if tell::wants(cx).is_some() { tell::forget(cx) } else { tell::want(true, true, cx); tell::try_out(cx) } cx.notify() })))];
        if want.is_some() {
            bells.push(setting(tt("push.when_a_room_opens"), Some(tt("push.a_friend_opens_a_room")), switch("bell-r", rooms, false).on_click(cx.listener(move |_, _, _, cx| { tell::want(!rooms, nights, cx); cx.notify() }))));
            bells.push(setting(tt("admin.settings.film_nights"), Some(tt("push.when_one_is_planned_and")), switch("bell-n", nights, false).on_click(cx.listener(move |_, _, _, cx| { tell::want(rooms, !nights, cx); cx.notify() }))));
            if !self.can { bells.push(div().pb(px(16.)).child(alarm(tt("desktop.windows_is_not_showing_this_apps"), AMBER)).into_any_element()) }
        }
        let flip = |k: &'static str, on: bool, cx: &mut Context<Self>| switch(k, on, false).on_click(cx.listener(move |s, _, _, cx| s.save(k, (!on).into(), cx)));
        let rooms_part = if !here { group(tt("common.rooms"), Some(tt("settings.preferences.used_when_opening_a_new")), false, None, false, skel("pw", 4, 44.)) } else {
            let mut l = vec![]; if locks["quality"].is_null() { let (a, list) = (me.clone(), billing::quality(cx)); l.push(setting(tt("settings.preferences.default_quality"), None, select("dq", self.now.n("defaultQuality") as i64, list, false, w, cx, move |v, _, cx| a.update(cx, |s, cx| s.save("defaultQuality", v.parse::<i64>().unwrap_or(720).into(), cx))).w(px(192.)))) }
            if locks["viewport"].is_null() { let a = me.clone(); l.push(setting(tt("settings.preferences.default_screen"), None, select("dv", self.now.s("defaultViewport"), choices([("desktop", tt("common.desktop")), ("mobile", tt("common.mobile"))]), false, w, cx, move |v, _, cx| a.update(cx, |s, cx| s.save("defaultViewport", v.into(), cx))).w(px(192.)))) }
            l.push(setting(tt("settings.preferences.start_with_the_chat_panel"), None, flip("chatPanelOpen", self.now.on("chatPanelOpen"), cx))); rows_as(tt("common.rooms"), Some(tt("settings.preferences.used_when_opening_a_new")), false, None, l) };
        let play = if !here { group(tt("settings.preferences.playback"), Some(tt("settings.preferences.applied_when_you_join_a")), false, None, false, skel("vw", 2, 44.)) } else { let a = me.clone(); rows_as(tt("settings.preferences.playback"), Some(tt("settings.preferences.applied_when_you_join_a")), false, None, vec![
            setting(tt("settings.preferences.starting_volume"), None, line(12.).child(slider("dvol", self.vol / 100., 176., false, 0.05, move |v, cx| a.update(cx, |s, cx| s.volume(v, cx)))).child(div().w(px(44.)).flex().justify_end().text_size(px(14.)).text_color(c(MUTED)).child(i18n::percent(self.vol)))),
            setting(tt("settings.preferences.enter_rooms_muted"), None, flip("startMuted", self.now.on("startMuted"), cx))]) };
        div().child(head(tt("common.preferences"), tt("settings.preferences.changes_are_saved_right_away")))
            .child(rows_as(tt("settings.preferences.language"), None, false, None, vec![setting(tt("settings.preferences.app_language"), None, lang)]))
            .child(rows_as(tt("push.notifications"), Some(tt("push.for_this_phone_or_computer")), false, None, bells)).child(rooms_part).child(play).child(rows_as(tt("desktop.update.this_app"), None, false, None, vec![crate::update::row(cx)]))
            .when(cfg!(windows), |d| { #[cfg(windows)] { let on = shell::lender(cx).read(cx).auto; return d.child(rows_as(tt("desktop.this_computer"), None, false, None, vec![setting(tt("desktop.start_with_my_computer"), Some(tt("desktop.waits_beside_the_clock_a_room").into()), switch("auto", on, false).on_click(cx.listener(move |_, _, _, cx| { shell::lender(cx).update(cx, |l, cx| l.set_auto(!on, cx)); cx.notify() })))])) } #[cfg(not(windows))] d })
    }
}

// ---- what is kept, and leaving ----
struct Kept { busy: bool }
impl Kept {
    fn download(&mut self, cx: &mut Context<Self>) { if self.busy { return } self.busy = true; cx.notify(); cx.later(net::get("/me/export"), |s: &mut Self, r, cx| { s.busy = false; match r { Ok(v) => save_file_as("open-party-data.json", serde_json::to_vec_pretty(&v).unwrap_or_default(), tt("settings.data.your_data_was_downloaded"), cx), Err(e) => shell::oops(&e, cx) } }) }
    fn remove(cx: &mut App) { shell::ask_as(tt("settings.data.delete_your_account"), Some(tt("settings.data.your_rooms_close_your_subscription")), tt("common.delete_account"), tt("settings.data.your_password_to_confirm_leave"), true, true, "", true, |p, cx| {
        let f = net::post("/auth/delete-user", if p.is_empty() { json!({}) } else { json!({ "password": p }) }); cx.spawn(async move |cx| { let r = f.await; let _ = cx.update(|cx| match r { Ok(_) => { shell::toast(Say::Good, tt("settings.data.your_account_was_deleted"), cx); shell::gone(cx) } Err(e) => shell::toast(Say::Bad, e.msg, cx) }); }).detach() }, cx) }
}
impl Render for Kept {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        div().child(head(tt("common.data_and_account"), tt("settings.data.everything_we_keep_about_you")))
            .child(rows_as(tt("settings.data.my_data"), None, false, None, vec![setting(tt("settings.data.download_my_data"), Some(tt("settings.data.your_profile_rooms_messages_and")), btn("down", "", V::Outline).child(ic("download-04", 16.)).child(tt(if self.busy { "settings.data.preparing" } else { "common.download" })).dis(self.busy).on_click(cx.listener(|s, _, _, cx| s.download(cx))))]))
            .child(rows_as(tt("common.delete_account"), None, true, None, vec![setting(tt("settings.data.delete_your_account_permanently"), Some(tt("settings.data.your_account_rooms_memberships_sign")), btn("del", tt("common.delete_account"), V::Danger).on_click(|_, _, cx| Self::remove(cx)))]))
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn devices_have_names() { let d = super::device; assert_eq!(d("Mozilla/5.0 (Windows NT 10.0) Gecko/20100101 Firefox/140.0"), "Firefox · Windows"); assert_eq!(d("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) CriOS/140 Safari/604"), "Chrome · iOS"); assert_eq!(d("OpenParty-Desktop/0.2.0 (Windows)"), "Open Party · Windows"); }
    #[test]
    fn a_code_to_scan() { assert!(super::picture("otpauth://totp/open%20party:a@b.c?secret=ABCDEFGHIJKLMNOP&issuer=open%20party&digits=6&period=30").is_some()); }
}
