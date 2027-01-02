//! The room: everything the server says about it, and what is drawn from that. The web app's counterpart is room/Room.tsx.
//! `stage` the picture and what is done to it, `bar` the controls, `cards` what floats over the picture, `chat` the column beside it.
mod bar; pub use bar::slider; mod call; mod cards; mod chat; pub mod client; mod mouse; mod picker; mod settings; mod sounds; mod stage; mod voice;

use std::{cell::RefCell, collections::HashMap, rc::Rc, sync::Arc, time::{Duration, Instant}};

use gpui::{App, Bounds, Context, Entity, FocusHandle, Pixels, RenderImage, SharedString, Window, prelude::*};
use serde_json::{Value, json};

use crate::{billing, i18n::{say, tf, tt}, kit::Later as _, media::audio::{Source, Speakers}, net::{self, J as _}, prefs, shell::{self, Say}, time};
use client::{Mode, Out, RoomClient, Stats};

pub type Spots = Rc<RefCell<HashMap<&'static str, Bounds<Pixels>>>>;
/// The picture as it stands, and what each place that shows it painted last (to give its memory back).
#[derive(Default)]
pub struct Screen { pub now: Option<Arc<RenderImage>>, pub size: (u32, u32), pub painted: Option<Arc<RenderImage>> }
struct Ping { k: usize, x: f32, y: f32, name: SharedString, color: String, at: Instant }
struct Float { k: usize, e: SharedString, x: f32, name: SharedString, at: Instant }
#[derive(Clone, PartialEq)]
pub enum Do { Start, Reconnect, Reload, Ws }
#[derive(Clone, Copy, PartialEq)]
pub enum Kind { Wait, Reconnect, Stop }
/// The one thing said over the picture while there is none.
pub struct Status { key: String, kind: Kind, title: String, text: String, act: Option<Do>, since: Option<i64> }

pub struct Room {
    voice: voice::Voice, vc: voice::Now, cams: HashMap<String, Rc<RefCell<Screen>>>, call_set: Option<gpui::WeakEntity<call::CallSet>>, ducking: bool,
    pub id: String, pub theatre: bool, theatre_on: bool,
    client: RoomClient, speakers: Speakers, sound: Arc<Source>, mode: Mode, stats: Stats, online: bool,
    room: Value, you: Value, members: Vec<Value>, session: Value, home: Value, night: Value, queue: Vec<Value>, feed: Vec<Value>,
    brk: Value, poll: Value, wheel: Value, ready: Value, expiry: Value, remind: (String, i64), skew: i64,
    poll_hidden: String, wheel_hidden: String, chimed: bool, brk_small: bool, brk_asked: Option<Instant>, ready_open: bool,
    pub chat: Entity<chat::Side>, panel: bool, panel_touched: bool, chat_w: Option<f32>, unread: usize,
    muted: bool, vol: f32, play_touched: bool, duck: f32, title: String, driver: (String, Option<Instant>), asked: Option<Instant>,
    pings: Vec<Ping>, floats: Vec<Float>, count: usize, screen: Rc<RefCell<Screen>>, spots: Spots, since: (String, i64), sleep: Option<i64>,
    away: bool, pub set_open: Option<Entity<settings::Page>>, closing: bool, first_live: Option<Instant>, tour: Option<usize>, tour_seen: bool, chip: (String, Option<Instant>),
    hover: Option<(String,Bounds<Pixels>)>, hands: stage::Hands, light: stage::Light, lens: Option<stage::Lens>, fs: bar::Full, focus: FocusHandle, surface: FocusHandle, hooked: bool, mini_at: Option<(f32, f32)>, mini_drag: Option<(f32, f32)>, pip: Option<gpui::AnyWindowHandle>, left: bool, /// Premium can be bought here: only then is it mentioned.
    sale: bool,
}
thread_local! { static SLEEP: RefCell<HashMap<String, i64>> = RefCell::default(); }

impl Room {
    pub fn new(id: String, cx: &mut Context<Self>) -> Self {
        let speakers = Speakers::start(); let mode = Mode::Rtc;
        let _in = net::net().rt.enter(); let (client, mut rx) = RoomClient::open(net::api_url(), net::net().cookie(), id.clone(), false, mode, &speakers);
        cx.spawn(async move |this, cx| while let Some(o) = rx.recv().await { if this.update(cx, |s, cx| s.take(o, cx)).is_err() { break } }).detach();
        let (voice, mut heard) = voice::Voice::start(client.clone(), speakers.clone()); cx.spawn(async move |this, cx| while let Some(o) = heard.recv().await { if this.update(cx, |s, cx| s.call_said(o, cx)).is_err() { break } }).detach();
        cx.later(net::get("/me/preferences"), |s: &mut Self, r, cx| { let p = r.unwrap_or_default();
            if !s.panel_touched && p.is_object() { s.panel = p.on("chatPanelOpen") }
            if !s.play_touched { let v = p["defaultVolume"].as_f64().unwrap_or(100.).clamp(0., 100.) as f32 / 100.; s.vol = v; s.muted = p.on("startMuted") || v == 0.; s.loudness() } cx.notify(); });
        cx.every(250, |s: &mut Self, cx| s.tick(cx));
        let sound = client.sound.clone(); sound.set_volume(0.); let me = cx.weak_entity();
        let stats = Stats { rtt: 0, fps: 0., kbps: 0, loss: 0., mode, state: "connecting".into(), hardware: false, up: false };
        let chat = cx.new(|cx| chat::Side::new(id.clone(), client.clone(), me, cx));
        let sleep = SLEEP.with_borrow(|m| m.get(&id).copied()).filter(|t| *t > time::now()); let on = prefs::on("ow:theatre", false);
        Self { voice, vc: voice::Now::new(), cams: HashMap::new(), call_set: None, ducking: false, id, theatre: on, theatre_on: on, client, speakers, sound, mode, stats, online: false, room: Value::Null, you: Value::Null, members: vec![], session: json!({ "state": "connecting" }), home: Value::Null, night: Value::Null, queue: vec![], feed: vec![],
            brk: Value::Null, poll: Value::Null, wheel: Value::Null, ready: Value::Null, expiry: Value::Null, remind: Default::default(), skew: 0, poll_hidden: String::new(), wheel_hidden: String::new(), chimed: false, brk_small: false, brk_asked: None, ready_open: false,
            chat, panel: true, panel_touched: false, chat_w: prefs::get("ow:chatW").as_f64().filter(|w| *w >= 280.).map(|w| w as f32), unread: 0, muted: true, vol: 1., play_touched: false, duck: 1., title: String::new(), driver: Default::default(), asked: None,
            pings: vec![], floats: vec![], count: 0, screen: Default::default(), spots: Default::default(), since: (String::new(), time::now()), sleep, away: false, set_open: None, closing: false, first_live: None, tour: None, tour_seen: false, chip: Default::default(),
            hover: None, hands: Default::default(), light: stage::Light::new(), lens: None, fs: Default::default(), focus: cx.focus_handle(), surface: cx.focus_handle(), hooked: false, mini_at: None, mini_drag: None, pip: None, left: false, sale: false }
    }
    /// The room is given up: everything it holds ends with it.
    pub fn leave(&mut self, cx: &mut Context<Self>) {
        if self.left { return } self.left = true; self.unlock(cx); self.close_pip(cx); self.voice.tell(voice::Do::Close); self.client.close(); self.sound.set_volume(0.);
        for t in ["xfer", "usage", "stream-recover", "home"] { shell::untoast(t, cx) }
        let old = self.screen.borrow_mut().painted.take(); shell::in_window(cx, move |w, _| { if let Some(i) = old { let _ = w.drop_image(i); } if w.is_fullscreen() { w.toggle_fullscreen() } });
    }
    fn exit(&mut self, cx: &mut Context<Self>) { shell::leave_room(cx) }
    /// Whether this room is on screen, or another page with the small player on it.
    pub fn shown(&mut self, on: bool, cx: &mut Context<Self>) {
        self.away = !on; self.theatre = self.theatre_on && on;
        if !on { self.lift(); self.unlock(cx); self.set_open = None; self.lens = None; self.tour = None; shell::in_window(cx, |w, _| if w.is_fullscreen() { w.toggle_fullscreen() }) } cx.notify();
    }
    /// False: there is no connection to say it over.
    pub fn send(&self, m: Value) -> bool { if m["t"] == "input" { crate::media::smooth::steered() } if self.online { self.client.send(m) } self.online }
    fn tell(&self, m: Value, cx: &mut App) -> bool { let ok = self.send(m); if !ok { shell::toast(Say::Bad, tt("room.no_connection"), cx) } ok }
    pub fn is_mod(&self) -> bool { self.you.on("isMod") }
    pub fn can(&self) -> bool { self.you.on("canControl") }
    pub fn live(&self) -> bool { self.stats.state == "live" }
    fn has(&self, k: &str) -> bool { self.room["features"][k].as_bool() != Some(false) }
    fn my_id(&self) -> &str { self.you.s("id") }
    fn member(&self, id: &str) -> Option<&Value> { self.members.iter().find(|m| m.s("id") == id) }
    fn ratio(&self) -> f32 { let (w, h) = self.view(); (w / h) as f32 }
    fn view(&self) -> (f64, f64) { let n = |k, or| { let n = self.room.n(k); if n > 0. { n } else { or } }; (n("viewW", 1920.), n("viewH", 1080.)) }
    pub fn name(&self) -> String { self.room.opt("name").map_or_else(|| tt("common.room"), Into::into) }
    fn loudness(&self) { self.sound.set_volume(if self.muted { 0. } else { self.vol * self.duck }) }
    pub fn mute(&mut self, cx: &mut Context<Self>) { self.play_touched = true; if self.muted && self.vol <= 0. { self.vol = 0.5 } self.muted = !self.muted; self.loudness(); cx.notify() }
    fn volume(&mut self, v: f32, cx: &mut Context<Self>) { self.play_touched = true; self.vol = v; self.muted = v == 0.; self.loudness(); cx.notify() }
    fn next(&mut self) -> usize { self.count += 1; self.count }
    /// What the chat column needs to know, whenever it changes.
    fn share(&mut self, cx: &mut Context<Self>) {
        let c = chat::Known { name: self.name(), online: self.online, members: self.members.clone(), you: self.you.clone(), room: self.room.clone(), home: self.home.clone(), night: self.night.clone(), queue: self.queue.clone(), feed: self.feed.clone(), unread: self.unread };
        self.chat.update(cx, |s, cx| s.know(c, cx));
    }
    fn count_unread(&mut self, n: usize, cx: &mut Context<Self>) { self.unread += n; let seen = !self.away && if self.fs.on { self.fs.chat } else { self.panel && self.chat.read(cx).on_chat() }; if seen { self.unread = 0 } }

    fn take(&mut self, o: Out, cx: &mut Context<Self>) {
        match o {
            Out::Frame(i, size) => { let mut s = self.screen.borrow_mut(); s.now = Some(i); s.size = size; }
            Out::Stats(s) => { let was = self.stats.state.clone(); self.stats = s; let now = self.stats.state.clone();
                if !self.stats.up && self.online { self.online = false; self.share(cx) }
                if now != was { if now == "live" && self.first_live.is_none() { self.first_live = Some(Instant::now()) }
                    if now != "live" { self.lens = None; self.unlock(cx); } if now == "kicked" { shell::toast(Say::Bad, tt("room.you_were_removed_from_the"), cx); self.exit(cx) } } }
            Out::Fallback(why) => { self.mode = Mode::Ws; shell::toast_as("fallback", Say::Plain, tt("room.switched_to_the_websocket_stream"), Some(tt(why).into()), 4., None, cx) }
            Out::NoDecoder => shell::toast_as("decoder", Say::Bad, tt("room.cant_decode_the_video"), Some(tt("room.your_browser_couldnt_decode_this").into()), 6., None, cx),
            Out::Msg(m) => self.hear(m, cx),
        }
        cx.notify();
    }
    fn plain(&self, s: String, more: Option<String>, cx: &mut App) { shell::toast_as(s.clone(), Say::Plain, s, more.map(Into::into), 4., None, cx) }
    fn hear(&mut self, m: Value, cx: &mut Context<Self>) {
        let me = shell::me_id(cx); let some = |v: &Value| if v.is_object() { v.clone() } else { Value::Null };
        if m.s("t") == "welcome" || m.s("t").starts_with("vc") { self.voice.tell(voice::Do::Msg(m.clone())) }
        if let Some(n) = m["now"].as_i64() { self.skew = n - time::now() }
        match m.s("t") {
            "_refused" => { self.session = json!({ "state": "error", "code": "gone" }); let why = m.s("why"); if m["code"] == 403 && !why.is_empty() { let v: Value = serde_json::from_str(why).unwrap_or_default(); if let Some(e) = v.opt("error") { shell::toast(Say::Bad, say(e), cx) } } }
            "welcome" => {
                self.online = true; self.brk = some(&m["brk"]); self.poll = some(&m["poll"]); self.wheel = some(&m["wheel"]); self.ready = some(&m["ready"]); self.room = m["room"].clone(); self.you = m["you"].clone();
                self.queue = m.a("queue").to_vec(); self.feed = m.a("feed").to_vec(); self.expiry = some(&m["expiry"]); self.home = some(&m["home"]); self.night = some(&m["night"]);
                let n = self.chat.update(cx, |c, cx| c.welcome(m.a("messages").to_vec(), m["pin"].clone(), cx)); self.count_unread(n, cx);
                if m["transfer"].s("to") == me { self.offer(&m["transfer"], cx) }
                if self.is_mod() { cx.later(net::get(format!("/rooms/{}/knocks", self.id)), |s: &mut Self, r, cx| if let Ok(Value::Array(l)) = r { for k in &l { s.knock(k, cx) } }) }
                self.share(cx);
            }
            "queue" => { self.queue = m.a("items").to_vec(); self.share(cx) }
            "feed" => { self.feed.insert(0, m["ev"].clone()); self.feed.truncate(100); self.share(cx) }
            "transfer-offer" => self.offer(&m, cx),
            "home" => { let h = some(&m["home"]); if h.is_object() && h.s("id") != self.home.s("id") { shell::toast_as("home", Say::Plain, tf("room.uses_the_internet_of", &[&h.s("name")]), Some(tt("room.sites_see_their_address").into()), 4., None, cx) } self.home = h; self.share(cx) }
            "circuit" => self.plain(tf("room.refreshed_the_connection", &[&m.s("name")]), Some(tt("room.sites_now_open_from_a")), cx),
            "transfer-closed" => { shell::untoast("xfer", cx); if m.on("declined") { self.plain(tt("room.transfer_offer_declined"), None, cx) } }
            "owner" => { self.room["ownerId"] = m["ownerId"].clone(); self.plain(if m.s("ownerId") == me { tt("room.you_own_this_room_now") } else { tf("room.now_owns_the_room", &[&m.s("name")]) }, None, cx); self.share(cx) }
            "ping-point" => { let k = self.next(); if self.pings.len() > 12 { self.pings.remove(0); } self.pings.push(Ping { k, x: m.n("x") as f32, y: m.n("y") as f32, name: m.s("name").to_string().into(), color: m.s("color").into(), at: Instant::now() }) }
            "q-played" => self.plain(tf("room.opened_one_from_the_queue", &[&m.s("name")]), Some(m.s("url").into()), cx),
            "usage" => { let (level, left) = (m.n("level") as i32, billing::hours(m.n("left"))); if level < 4 { let own = self.you.on("isOwner");
                shell::toast_as("usage", Say::Plain, if level >= 3 { tf("room.browser_time_is_running_out", &[&left]) } else { tf("room.of_this_months_browser_time", &[&if level == 2 { 95 } else { 80 }]) }, Some(tt(if own && billing::top(cx).is_object() { "room.when_it_runs_out_the" } else if own { "room.when_it_runs_out_plain" } else { "room.the_time_comes_from_the" }).into()), 6., None, cx) } }
            "expiry" => { if m.opt("kind").is_some() { self.expiry = json!({ "kind": m["kind"], "at": m["at"] }); self.unlock(cx) } else if !(m.opt("only").is_some() && self.expiry.is_object() && self.expiry["kind"] != m["only"]) { self.expiry = Value::Null } }
            "presence" => { self.members = m.a("members").to_vec(); self.share(cx) }
            // Members and the call bring their own lists; the rest that shows this person is changed here.
            "face" => { let (id, image) = (m.s("id"), &m["image"]); self.chat.update(cx, |c, cx| c.face(id, image, cx));
                for (v, k) in [(&mut self.ready, "participants"), (&mut self.night, "answers")] { if let Some(l) = v.get_mut(k).and_then(Value::as_array_mut) { for p in l { if p.s("id") == id { p["image"] = image.clone() } } } }
                crate::friends::face(id, image, cx); if id == me { shell::refresh_me(cx) } self.share(cx) }
            "session" => { self.session = m.clone(); if matches!(m.s("state"), "ended" | "error" | "recovering") { self.expiry = Value::Null; if m.s("state") != "recovering" { self.close_pip(cx) } } }
            "ready-state" => { if m["state"].s("id") != self.ready.s("id") { self.ready_open = false } self.ready = some(&m["state"]) }
            "ready-remind" => self.remind = (m.s("id").into(), if m.a("to").iter().any(|x| *x == me.as_str()) { time::now() } else { 0 }),
            "chat-ack" => self.chat.update(cx, |c, cx| c.acked(m.s("cid"), cx)),
            "chat-reject" => self.chat.update(cx, |c, cx| c.rejected(m.s("cid"), &say(m.s("reason")), cx)),
            "chat" => { let msg = &m["msg"]; let new = self.chat.update(cx, |c, cx| c.add(msg.clone(), cx)); if new && msg.s("userId") != me { self.count_unread(1, cx); self.share(cx) } self.fs.heard(msg) }
            "chat-pin" => self.chat.update(cx, |c, cx| c.pinned(m["pin"].clone(), cx)),
            "chat-del" => self.chat.update(cx, |c, cx| c.gone(m.s("id"), cx)),
            "title" => self.title = m.s("title").into(),
            "knock" => if self.is_mod() && m["user"].s("id") != me { self.knock(&m["user"], cx) },
            "knock-done" => shell::untoast(format!("knock-{}", m.s("uid")), cx),
            "control-request" => if self.is_mod() && m.s("id") != me { let (c, id) = (self.client.clone(), m.s("id").to_string());
                shell::toast_as(format!("ctl-{id}"), Say::Plain, tf("room.wants_control", &[&m.s("name")]), None, 15., Some((tt("room.give_control_2").into(), Rc::new(move |_, _| c.send(json!({ "t": "hand", "to": id }))))), cx) },
            "night" => { self.night = some(&m["night"]); if let (Some(by), true) = (m.opt("by"), self.night.is_object()) { shell::toast_as("night", Say::Plain, tf("night.planned_by", &[&by]), Some(self.night.s("title").to_string().into()), 4., None, cx) } self.share(cx) }
            "sound" => if let Some(f) = sounds::face(m.s("s")) { self.float(f.into(), m.n("x") as f32, format!("{} · {}", m.s("name"), sounds::name(m.s("s")))); if sounds::on() && !self.muted { sounds::play(m.s("s"), self.vol, &self.speakers) } },
            "sound-no" => shell::toast_as("sound", Say::Plain, tt("sound.a_little_slower"), None, 4., None, cx),
            "react" => self.float(m.s("e").to_string().into(), m.n("x") as f32, m.s("name").into()),
            "driver" => { let new = self.driver.0 != m.s("id"); self.driver = (m.s("id").into(), Some(Instant::now())); if new { self.share(cx) } }
            "room" => { if let (Some(a), Some(b)) = (self.room.as_object_mut(), m["room"].as_object()) { for (k, v) in b { a.insert(k.clone(), v.clone()); } } if !self.has("voice") { self.voice.tell(voice::Do::Leave) } self.share(cx) }
            "you" => { self.you["canControl"] = m["canControl"].clone(); for k in ["isMod", "isOwner"] { if m[k].is_boolean() { self.you[k] = m[k].clone() } } self.asked = None; if !self.can() { self.lift(); self.unlock(cx) } self.share(cx) }
            "clipboard" => { cx.write_to_clipboard(gpui::ClipboardItem::new_string(m.s("text").into())); shell::toast(Say::Good, tt("room.remote_clipboard_copied"), cx) }
            "verify" => shell::unverified(cx),
            "kicked" => { shell::toast(Say::Bad, tt("room.you_were_removed_from_the"), cx); self.exit(cx) }
            "error" => shell::toast(Say::Bad, say(m.s("error")), cx),
            "stream-error" => shell::toast_as("stream-recover", Say::Busy, tt("room.reconnecting_the_stream"), Some(tt("room.the_browser_and_your_session").into()), 8., None, cx),
            "stream" => shell::untoast("stream-recover", cx),
            "break" => { let b = some(&m["brk"]); if m.on("extended") { self.plain(tf("room.added_2_min_to_the", &[&b.s("extendedBy")]), None, cx) } else if b.is_object() { self.plain(tf("room.called_a_break", &[&b.s("by")]), None, cx); self.brk_small = false } else if let Some(by) = m.opt("cancelledBy") { self.plain(tf("room.ended_the_break", &[&by]), None, cx) } self.brk = b; self.brk_asked = None; self.chimed = false }
            "poll" => { let mut p = some(&m["poll"]); if p.is_object() { p["mine"] = if p["id"] == self.poll["id"] { self.poll["mine"].clone() } else { Value::Null } } if p.is_object() && !p.on("closed") && self.poll_hidden != p.s("id") { self.poll_hidden.clear() } self.poll = p }
            "poll-mine" => if self.poll["id"] == m["id"] { self.poll["mine"] = m["choice"].clone() },
            "wheel" => { self.wheel = some(&m["wheel"]); self.wheel_hidden.clear() }
            "q-removed" => { let me = cx.weak_entity(); let token = m["token"].clone(); shell::toast_as(format!("undo-{token}"), Say::Plain, tt("room.removed_from_the_queue"), None, 5., Some((tt("common.undo").into(), Rc::new(move |_, cx| { let _ = me.update(cx, |s, cx| if !s.send(json!({ "t": "q-undo", "token": token })) { shell::toast(Say::Bad, tt("room.no_connection_couldnt_undo"), cx) }); }))), cx) }
            _ => {}
        }
    }
    fn float(&mut self, e: SharedString, x: f32, name: String) { let k = self.next(); if self.floats.len() > 24 { self.floats.remove(0); } self.floats.push(Float { k, e, x, name: name.into(), at: Instant::now() }) }
    /// A friend of someone inside knocks: the first answer closes it for everyone.
    fn knock(&self, u: &Value, cx: &mut Context<Self>) {
        let (id, name) = (u.s("id").to_string(), u.s("name").to_string()); let room = self.id.clone();
        let answer = move |yes: bool| -> Rc<dyn Fn(&mut Window, &mut App)> { let (id, name, room) = (id.clone(), name.clone(), room.clone()); Rc::new(move |_, cx| { let name = name.clone(); shell::call(net::post(format!("/rooms/{room}/knocks/{id}"), json!({ "accept": yes })), move |_, cx| if yes { shell::toast(Say::Good, tf("room.was_let_in", &[&name]), cx) }, cx) }) };
        shell::toast_two(format!("knock-{}", u.s("id")), Say::Plain, tf("room.is_knocking", &[&u.s("name")]), Some(tt("room.a_friend_of_someone_here").into()), 120., Some((tt("room.let_in").into(), answer(true))), Some((tt("common.decline").into(), answer(false))), cx)
    }
    /// Being made the owner is asked, not done; the one who asked gets a short word that it went out.
    fn offer(&self, m: &Value, cx: &mut Context<Self>) {
        let me = shell::me_id(cx);
        if m.s("to") == me {
            let left = ((m["until"].as_i64().unwrap_or(time::now() + 300_000) - time::now()).max(5000)) as f32 / 1000.; let base = format!("/rooms/{}/transfer", self.id); let id = m.s("id").to_string(); let from = m.opt("fromName").map_or_else(|| tt("common.room_owner"), Into::into);
            let act = move |what: &'static str| -> Rc<dyn Fn(&mut Window, &mut App)> { let p = format!("{base}/{what}?offer={id}"); Rc::new(move |_, cx| { let f = net::post(p.clone(), json!({})); if what == "accept" { shell::call(f, |_, _| {}, cx) } else { cx.background_executor().spawn(f).detach() } }) };
            shell::toast_two("xfer", Say::Plain, tf("room.wants_to_make_you_the", &[&from]), Some(tt("room.if_you_accept_the_room").into()), left, Some((tt("common.accept").into(), act("accept"))), Some((tt("common.decline").into(), act("decline"))), cx)
        } else if m.s("from") == me { self.plain(tt("room.transfer_offer_sent"), Some(tt("room.it_expires_if_not_accepted")), cx) }
    }

    /// Four times a second: what has run out goes, and what counts down is drawn again.
    fn tick(&mut self, cx: &mut Context<Self>) -> bool {
        if self.left { return false } let now = time::now(); let there = now + self.skew; let mut draw = false;
        let n = self.pings.len() + self.floats.len(); self.pings.retain(|p| p.at.elapsed().as_millis() < 2200); self.floats.retain(|f| f.at.elapsed().as_millis() < 2600); draw |= n > 0;
        if self.driver.1.is_some_and(|t| t.elapsed().as_secs() >= 3) { self.driver = Default::default(); self.share(cx); draw = true }
        if self.asked.is_some_and(|t| t.elapsed().as_secs() >= 15) { self.asked = None; draw = true }
        if self.brk_asked.is_some_and(|t| t.elapsed().as_secs() >= 4) { self.brk_asked = None; draw = true }
        if self.brk.is_object() { draw = true; let left = self.brk.n("deadline") as i64 - there; if left <= 0 && !self.chimed { self.chimed = true; sounds::play("chime", 1., &self.speakers) } if left <= -4000 { self.brk = Value::Null } }
        if self.poll.is_object() { draw = true; if there > self.poll.n("deadline") as i64 + 60_000 { self.poll = Value::Null } }
        if self.wheel.is_object() { draw = true; if there > (self.wheel.n("at") + self.wheel.n("dur")) as i64 + 30_000 { self.wheel = Value::Null } }
        if self.expiry.is_object() { draw = true; if now > self.expiry.n("at") as i64 { self.expiry = Value::Null } }
        if self.ready.is_object() { draw = true; let cd = self.ready.n("countdownAt") as i64; if if cd > 0 { now > cd + 5000 } else { now > self.ready.n("deadline") as i64 } { self.ready = Value::Null } }
        if let Some(t) = self.sleep { if now >= t { self.set_sleep(None); self.plain(tt("room.the_sleep_timer_ended"), None, cx); self.exit(cx) } draw |= t - now < 62_000 }
        if self.night.is_object() { let left = self.night.n("at") as i64 - now; if (-250..=0).contains(&left) { let s = tf("night.starting_now", &[&self.night.s("title")]); shell::toast_as("night", Say::Plain, format!("🍿 {s}"), None, 6., None, cx); if sounds::on() && !self.muted { sounds::play("drums", self.vol, &self.speakers) } } }
        if let Some(s) = self.status() { if self.since.0 != s.key { self.since = (s.key, s.since.unwrap_or(now)) } draw |= s.kind != Kind::Stop }
        if !self.tour_seen && !self.away && self.first_live.is_some_and(|t| t.elapsed().as_millis() > 800) && !self.my_id().is_empty() && !shell::busy(cx) { self.tour_seen = true; if !prefs::on(&format!("ow:room-tour:v1:{}", self.my_id()), false) { self.tour = Some(0); draw = true } }
        self.chip_tick(cx); self.glow(cx); self.fs_tick(cx); if draw { cx.notify() } true
    }
    fn set_sleep(&mut self, at: Option<i64>) { self.sleep = at; SLEEP.with_borrow_mut(|m| match at { Some(t) => { m.insert(self.id.clone(), t); } None => { m.remove(&self.id); } }) }
    fn sleep_for(&mut self, mins: i64, cx: &mut Context<Self>) { self.set_sleep(Some(time::now() + mins * 60_000)); if mins > 1 { shell::toast(Say::Good, tf("room.youll_leave_the_room_in_2", &[&mins]), cx) } cx.notify() }

    /// One line over the picture, from the browser's life (server) and our own connection, most important first.
    fn status(&self) -> Option<Status> {
        let (st, se) = (self.stats.state.as_str(), &self.session); let mk = |key: String, kind, title: String, text: String, act| Some(Status { key, kind, title, text, act, since: None }); let none = String::new;
        if st == "kicked" { return mk("kicked".into(), Kind::Stop, tt("room.you_were_removed_from_the"), none(), None) }
        if se.s("state") == "error" { let code = se.s("code"); if code == "gone" { return mk("gone".into(), Kind::Stop, tt("common.this_room_has_ended"), none(), None) }
            let e = match code { "waiting" => Some(("room.the_browser_is_off", "room.it_opens_here_when_the")), "stream" => Some(("room.couldnt_start_the_stream", "room.the_browser_opened_but_the")), "limit" => Some(("room.session_limit_reached", "room.the_room_owner_has_reached")), "capacity" => Some(("room.no_free_browser_right_now", "room.every_browser_slot_on_the")),
                "tor" => Some(("room.the_internet_connection_isnt_ready", "room.the_shared_browser_is_trying")), "paused" => Some(("common.new_browsers_are_paused_for", "room.once_maintenance_is_over_you")), "quota" => Some(("room.this_months_browser_time_is", if self.sale { "room.the_room_owner_has_no" } else { "room.the_room_owner_has_no_plain" })), _ => None };
            return mk(format!("err{code}"), Kind::Stop, tt(e.map_or("room.couldnt_start_the_browser", |e| e.0)), e.map_or_else(|| say(se.s("reason")), |e| tt(e.1)), Some(Do::Start)) }
        if se.s("state") == "ended" || st == "ended" { let r = se.s("reason"); let over = r == "room ended"; return mk("ended".into(), Kind::Stop, tt(if over { "common.this_room_has_ended" } else { "common.the_browser_closed" }), reason(r).map_or_else(|| r.into(), tt), (!over).then_some(Do::Start)) }
        if st == "reconnecting" { return mk("reconnecting".into(), Kind::Reconnect, tt("room.connection_lost"), tt("room.reconnecting_to_the_room_automatically"), Some(Do::Reconnect)) }
        if se.s("state") == "recovering" { return mk("recovering".into(), Kind::Reconnect, tt("common.restarting_the_browser"), tt("room.the_browser_closed_unexpectedly_its"), None) }
        if st == "failed" { return mk("failed".into(), Kind::Stop, tt("room.cant_decode_the_video"), tt("room.your_browser_couldnt_decode_this"), Some(Do::Reload)) }
        if st == "live" { return None }
        if se.s("state") == "starting" { let p = match se.s("phase") { "worker" => ("room.preparing_the_session", "room.looking_for_a_free_browser"), "browser" => ("room.starting_the_browser", "room.opening_a_brand_new_empty"), "stream" => ("room.preparing_the_stream", "room.the_browser_is_open_getting"), _ => ("room.preparing_the_session", "room.checking_on_the_browser") };
            return Some(Status { key: format!("p{}", se.s("phase")), kind: Kind::Wait, title: tt(p.0), text: tt(p.1), act: None, since: se["since"].as_i64() }) }
        if st == "connecting" { return mk("connecting".into(), Kind::Wait, tt("room.connecting_to_the_room"), tt("room.contacting_the_server"), Some(Do::Reconnect)) }
        let ws = self.stats.mode == Mode::Ws; mk(format!("neg{ws}"), Kind::Wait, tt(if ws { "room.trying_another_connection" } else { "room.connecting_to_the_stream" }), tt(if ws { "room.waiting_for_the_first_picture" } else { "room.setting_up_picture_and_sound" }), Some(if ws { Do::Reconnect } else { Do::Ws }))
    }
    fn act(&mut self, a: Do, cx: &mut Context<Self>) {
        match a {
            // Shown at once; the server's own words arrive while the request is open and win.
            Do::Start => { self.session = json!({ "state": "starting", "phase": "worker", "since": time::now() }); cx.later(net::post(format!("/rooms/{}/session", self.id), json!({})), |_, _, _| {}) }
            Do::Reconnect => self.client.again(), Do::Ws => self.set_mode(Mode::Ws, cx), Do::Reload => { self.client.mode(self.mode); self.client.again() }
        } cx.notify()
    }
    fn set_mode(&mut self, m: Mode, cx: &mut Context<Self>) { self.mode = m; self.client.mode(m); cx.notify() }
    /// One guarded way to close the browser, wherever it is asked from.
    pub fn close_browser(&mut self, cx: &mut Context<Self>) {
        if self.closing { return } let me = cx.weak_entity(); let id = self.id.clone();
        shell::confirm(tt("room.close_the_browser"), Some(tt("room.the_browser_closes_for_everyone")), tt("room.close_and_delete"), true, move |cx| { let _ = me.update(cx, |s, cx| { s.closing = true; cx.later(net::send("DELETE", format!("/rooms/{id}/session"), None), |s, r, cx| { s.closing = false; match r { Ok(_) => s.plain(tt("room.browser_closed_profile_deleted"), None, cx), Err(e) => shell::toast(Say::Bad, if e.msg.is_empty() { tt("room.couldnt_close_the_browser") } else { e.msg }, cx) } }) }); }, cx)
    }
    fn ask_control(&mut self, cx: &mut Context<Self>) { if self.tell(json!({ "t": "control-request" }), cx) { self.asked = Some(Instant::now()); cx.notify() } }
    fn hand(&self, to: Option<&str>, cx: &mut App) { self.tell(json!({ "t": "hand", "to": to }), cx); }
    /// An avatar is a seat: a moderator gives control by pressing someone's, or takes it back; their own turns it on and off.
    fn seat(&self, m: &Value, cx: &mut App) { if !self.is_mod() { return } let on = m.on("canControl"); let me = self.my_id(); if m.s("id") == me { self.hand((!on).then_some(me), cx) } else { self.hand(Some(if on { me } else { m.s("id") }), cx) } }
    fn seat_title(&self, m: &Value) -> String {
        let (on, own) = (m.on("canControl"), m.s("id") == self.my_id()); let mut s = m.s("name").to_string(); if m["id"] == self.room["ownerId"] { s += &tt("room.room_owner") } if on { s += &tt("room.has_control") }
        if self.is_mod() { s += &tt(match (own, on) { (true, true) => "room.click_to_let_go_of", (true, false) => "room.click_to_take_control", (false, true) => "room.click_to_take_control_back", _ => "room.click_to_give_control" }) } s
    }
    fn toggle_panel(&mut self, cx: &mut Context<Self>) { if self.fs.on { self.fs.set_chat(!self.fs.chat) } else { self.panel_touched = true; self.panel = !self.panel } self.count_unread(0, cx); self.share(cx); cx.notify() }
    fn toggle_theatre(&mut self, w: &mut Window, cx: &mut Context<Self>) { let on = if self.fs.on { w.toggle_fullscreen(); true } else { !self.theatre_on }; self.theatre_on = on; self.theatre = on; prefs::set("ow:theatre", on); cx.notify() }
    pub fn in_room(&self, m: &Value) -> crate::friends::InRoom {
        let id = m.s("id"); let p = self.member(id); let q = p.unwrap_or(m); crate::friends::InRoom { room: self.id.clone(), role: q.s("role").into(), control: q.on("canControl"), rtt: q["rtt"].as_u64().map(|x| x as u32), owner: q["id"] == self.room["ownerId"], me_mod: self.is_mod(), me_owner: self.you.on("isOwner"), here: p.is_some() }
    }
    fn hook(&mut self, window: &mut Window, cx: &mut Context<Self>) {
        if std::mem::replace(&mut self.hooked, true) { return }
        let f = self.surface.clone(); cx.on_blur(&f, window, |s, _, cx| { s.lift(); cx.notify() }).detach();
        cx.observe_window_activation(window, |s, w, cx| if !w.is_window_active() { s.call_key(false); s.lift(); s.unlock(cx) }).detach(); self.focus.focus(window);
    }
    fn elapsed(&self) -> i64 { ((time::now() - self.since.1) / 1000).max(0) }
}
fn reason(r: &str) -> Option<&'static str> { Some(match r {
    "quota" => "room.the_room_owners_browser_time", "idle" => "room.looks_like_you_dozed_off", "max duration" => "room.the_session_reached_its_maximum", "no viewers" => "room.the_browser_closed_because_no", "stopped by owner" => "room.an_admin_closed_the_browser", "browser crashed" => "room.the_browser_crashed", "browser gone" => "room.the_browser_process_ended_unexpectedly",
    "worker unhealthy" => "room.the_server_running_the_browser", "stream failed" => "room.couldnt_start_the_stream_2", "killed by admin" => "room.the_server_admin_closed_the", "ended by admin" => "room.the_server_admin_ended_the", "room ended" => "room.this_room_has_ended", "session lost" => "room.the_server_lost_track_of", "worker lost" => "room.couldnt_reach_the_server_running", _ => return None }) }
#[allow(unused)] const _: Duration = Duration::ZERO;
