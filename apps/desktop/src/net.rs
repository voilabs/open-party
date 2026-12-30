//! Every call to the server, as the signed-in person. The session cookie and this computer's tunnel token are kept in the
//! system's credential store, never in a file; the cookie is sent to our own server only.
use std::{collections::BTreeMap, future::Future, sync::{LazyLock, RwLock}, time::Duration};


use reqwest::{Method, header::{COOKIE, ORIGIN, SET_COOKIE}};
use serde_json::{Value, json};
use tokio::sync::{mpsc, oneshot};

use crate::i18n::{say, tf, tt};

/// Where the pages of the site are (invite links, legal texts), told by the server or guessed from its own address.
pub fn site_url() -> String {
    std::env::var("OPENPARTY_SITE").unwrap_or_else(|_| "https://openparty.me".into()).trim_end_matches('/').into()
}
pub fn app_url() -> String {
    if let Ok(u) = std::env::var("OPENPARTY_APP") { return u.trim_end_matches('/').into() }
    let a = api_url(); if a.contains("//api.") { a.replacen("//api.", "//app.", 1) } else { a }
}
pub fn api_url() -> String {
    static URL: LazyLock<String> = LazyLock::new(|| std::env::var("OPENPARTY_API").unwrap_or_else(|_| "https://api.openparty.me".into()).trim_end_matches('/').into());
    URL.clone()
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Bad { pub status: u16, pub msg: String, pub code: String, pub body: Value }
impl std::fmt::Display for Bad { fn fmt(&self, f: &mut std::fmt::Formatter) -> std::fmt::Result { f.write_str(&self.msg) } }
impl Bad { /// The account has to confirm its email address first.
    pub fn verify(&self) -> bool { self.status == 403 && self.body["error"] == "server.verify_your_email_first" } }
pub type Got<T = Value> = std::result::Result<T, Bad>;

#[derive(Default)]
struct Keys { jar: BTreeMap<String, String>, token: Option<String> }
pub struct Net { pub rt: tokio::runtime::Handle, http: reqwest::Client, keys: RwLock<Keys>, out: RwLock<Option<mpsc::UnboundedSender<bool>>> }
static NET: LazyLock<Net> = LazyLock::new(|| {
    let rt = tokio::runtime::Builder::new_multi_thread().worker_threads(4).enable_all().build().expect("network threads");
    let handle = rt.handle().clone(); std::mem::forget(rt);
    let http = reqwest::Client::builder().user_agent(format!("OpenParty-Desktop/{} ({})", env!("CARGO_PKG_VERSION"), if cfg!(windows) { "Windows" } else if cfg!(target_os = "macos") { "Mac OS" } else { "Linux" })).connect_timeout(Duration::from_secs(12)).timeout(Duration::from_secs(40)).build().expect("http client");
    Net { rt: handle, http, keys: RwLock::new(load()), out: RwLock::default() }
});
impl Net { pub fn http(&self) -> &reqwest::Client { &self.http } }
pub fn net() -> &'static Net { &NET }

// ---- the credential store ----
/// One entry per server, so a test server's sign-in never replaces the real one's.
fn entry() -> keyring::Result<keyring::Entry> { keyring::Entry::new("Open Party", &format!("{}{}", api_url(), profile())) }
/// A second account side by side on one computer: `OPENPARTY_PROFILE=name`, with its own sign-in and window.
pub fn profile() -> String { std::env::var("OPENPARTY_PROFILE").map(|p| format!("#{p}")).unwrap_or_default() }
fn load() -> Keys {
    let Some(s) = entry().ok().and_then(|e| e.get_password().ok()) else { return Keys::default() };
    // Before 0.2 only the tunnel's token was kept, as it is.
    let Ok(v) = serde_json::from_str::<Value>(&s) else { return Keys { token: Some(s), ..Keys::default() } };
    Keys { jar: v["cookies"].as_object().map(|o| o.iter().filter_map(|(k, v)| Some((k.clone(), v.as_str()?.into()))).collect()).unwrap_or_default(), token: v["token"].as_str().map(String::from) }
}
fn save(k: &Keys) {
    // The session itself and "don't ask for a code again"; the short-lived ones of a sign-in are not worth keeping.
    let keep: BTreeMap<_, _> = k.jar.iter().filter(|(n, _)| n.ends_with("session_token") || n.ends_with("trust_device")).collect();
    let r = entry().and_then(|e| if keep.is_empty() && k.token.is_none() { e.delete_credential() } else { e.set_password(&json!({ "cookies": keep, "token": k.token }).to_string()) });
    // Without a credential store the app still works until it is closed.
    if let Err(e) = r && !matches!(e, keyring::Error::NoEntry) { eprintln!("could not save the sign-in: {e}") }
}

impl Net {
    pub fn signed_in(&self) -> bool { self.keys.read().unwrap().jar.keys().any(|k| k.ends_with("session_token")) }
    pub fn token(&self) -> Option<String> { self.keys.read().unwrap().token.clone() }
    pub fn set_token(&self, t: Option<String>) { let mut k = self.keys.write().unwrap(); k.token = t; save(&k); }
    pub fn cookie(&self) -> String { self.keys.read().unwrap().jar.iter().map(|(k, v)| format!("{k}={v}")).collect::<Vec<_>>().join("; ") }
    /// A finished sign-in through the browser hands the session over as "name=value".
    pub fn set_cookie(&self, c: &str) { if let Some((n, v)) = c.split_once('=') { let mut k = self.keys.write().unwrap(); k.jar.insert(n.trim().into(), v.trim().into()); save(&k); } }
    pub fn forget(&self) { let mut k = self.keys.write().unwrap(); k.jar.retain(|n, _| n.ends_with("trust_device")); k.token = None; save(&k); }
    /// Also the mark that skips the second step at sign-in: nothing of this account stays on the computer.
    #[cfg(windows)]
    pub fn forget_all(&self) { if let Ok(e) = entry() { let _ = e.delete_credential(); } }
    /// Told once when the server no longer knows this session.
    /// Told by any call: false when the sign-in may have ended, true when the address has to be confirmed first.
    pub fn on_refused(&self, tx: mpsc::UnboundedSender<bool>) { *self.out.write().unwrap() = Some(tx); }

    fn learn(&self, r: &reqwest::Response) {
        let new: Vec<(String, Option<String>)> = r.headers().get_all(SET_COOKIE).iter().filter_map(|h| {
            let h = h.to_str().ok()?; let mut p = h.split(';'); let (n, v) = p.next()?.split_once('=')?;
            let gone = v.is_empty() || p.any(|a| a.trim().eq_ignore_ascii_case("max-age=0")); Some((n.trim().into(), (!gone).then(|| v.to_string())))
        }).collect();
        if new.is_empty() { return }
        let mut k = self.keys.write().unwrap(); let before = k.jar.clone();
        for (n, v) in new { match v { Some(v) => { k.jar.insert(n, v); } None => { k.jar.remove(&n); } } }
        if before != k.jar { save(&k) }
    }
    async fn ask(&self, m: Method, path: String, body: Body) -> Got {
        let auth = path.starts_with("/auth/");
        let mut r = self.http.request(m, format!("{}/api{path}", api_url())).header(ORIGIN, api_url()).header("x-lang", crate::i18n::short());
        let c = self.cookie(); let had = !c.is_empty(); if had { r = r.header(COOKIE, c) }
        r = match body { Body::None => r, Body::Json(v) => r.json(&v), Body::File { field, name, mime, bytes, more } => {
            let mut f = reqwest::multipart::Form::new().part(field, reqwest::multipart::Part::bytes(bytes).file_name(name).mime_str(&mime).map_err(|_| off())?);
            for (k, v) in more { f = f.text(k, v) } r.multipart(f)
        } };
        let r = r.send().await.map_err(|_| off())?; let status = r.status().as_u16(); self.learn(&r);
        let body: Value = r.bytes().await.ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or(Value::Null);
        if (200..300).contains(&status) { return Ok(body) }
        if status == 401 && had && !auth && let Some(tx) = &*self.out.read().unwrap() { let _ = tx.send(false); }
        let said = [&body["error"], &body["message"]].into_iter().find_map(Value::as_str).unwrap_or(""); 
        let bad = Bad { status, msg: if said.is_empty() { tf("common.error", &[&status]) } else { say(said) }, code: body["code"].as_str().unwrap_or("").into(), body };
        if bad.verify() && let Some(tx) = &*self.out.read().unwrap() { let _ = tx.send(true); } Err(bad)
    }
}
fn off() -> Bad { Bad { status: 0, msg: tt("auth.couldnt_reach_the_server_try"), ..Bad::default() } }

enum Body { None, Json(Value), File { field: String, name: String, mime: String, bytes: Vec<u8>, more: Vec<(String, String)> } }
/// Runs on the network threads and can be waited for anywhere. Dropping it lets the call finish on its own.
pub fn bg<T: Send + 'static>(f: impl Future<Output = T> + Send + 'static) -> impl Future<Output = Option<T>> + 'static {
    let (tx, rx) = oneshot::channel(); net().rt.spawn(async move { let _ = tx.send(f.await); }); async move { rx.await.ok() }
}
fn go(m: Method, path: impl Into<String>, body: Body) -> impl Future<Output = Got> + 'static { let path = path.into(); let f = bg(async move { net().ask(m, path, body).await }); async move { f.await.unwrap_or_else(|| Err(off())) } }
pub fn get(p: impl Into<String>) -> impl Future<Output = Got> + 'static { go(Method::GET, p, Body::None) }
pub fn post(p: impl Into<String>, v: Value) -> impl Future<Output = Got> + 'static { go(Method::POST, p, Body::Json(v)) }
/// "POST", "PUT", "PATCH" or "DELETE", with or without words to send.
pub fn send(m: &'static str, p: impl Into<String>, v: Option<Value>) -> impl Future<Output = Got> + 'static { go(m.parse().expect("method"), p, v.map_or(Body::None, Body::Json)) }
pub fn upload(p: impl Into<String>, field: &str, name: &str, mime: &str, bytes: Vec<u8>, more: Vec<(String, String)>) -> impl Future<Output = Got> + 'static { go(Method::POST, p, Body::File { field: field.into(), name: name.into(), mime: mime.into(), bytes, more }) }

fn unbase64(s: &str) -> Option<Vec<u8>> {
    let mut out = Vec::with_capacity(s.len() / 4 * 3); let (mut acc, mut bits) = (0u32, 0);
    for b in s.trim_end_matches('=').bytes() {
        let v = match b { b'A'..=b'Z' => b - b'A', b'a'..=b'z' => b - b'a' + 26, b'0'..=b'9' => b - b'0' + 52, b'+' => 62, b'/' => 63, _ => return None };
        acc = acc << 6 | v as u32; bits += 6; if bits >= 8 { bits -= 8; out.push((acc >> bits) as u8); acc &= (1 << bits) - 1 }
    }
    Some(out)
}
#[cfg(test)] #[test]
fn pictures_inside_an_address() { assert_eq!(unbase64("T3BlbiBQYXJ0eQ==").as_deref(), Some(&b"Open Party"[..])); assert_eq!(unbase64("/+8=").as_deref(), Some(&[0xff, 0xef][..])); assert!(unbase64("a b").is_none()) }
/// A picture or a file, by its address on our server or on a public one. Our cookie goes only to our own.
pub fn fetch(url: &str, most: usize) -> impl Future<Output = Option<Vec<u8>>> + 'static {
    let inside = url.strip_prefix("data:image/").and_then(|x| x.split_once(";base64,")).map(|x| unbase64(x.1));  // a link card's picture comes in its address
    let own = url.starts_with('/'); let url = if own { format!("{}{url}", if url.starts_with("/api/") { api_url() } else { app_url() }) } else { url.to_string() };
    let ours = url.starts_with(&format!("{}/", api_url()));
    let f = bg(async move {
        if let Some(b) = inside { return b.filter(|b| b.len() <= most) }
        let mut r = net().http.get(&url); if ours { r = r.header(COOKIE, net().cookie()) }
        let mut r = r.send().await.ok()?.error_for_status().ok()?; let mut all = vec![];
        while let Some(c) = r.chunk().await.ok()? { if all.len() + c.len() > most { return None } all.extend_from_slice(&c) }
        Some(all)
    });
    async move { f.await.flatten() }
}
/// This computer's own token for lending its connection, asked for once per sign-in.
pub async fn tunnel_token(anew: bool) -> Option<String> {
    if !anew && let Some(t) = net().token() { return Some(t) }
    let r = post("/me/desktop", json!({ "device": device_name() })).await.ok()?; let t = r["token"].as_str()?.to_string(); net().set_token(Some(t.clone())); Some(t)
}

/// Only the web is ever opened from what a server answered; without encryption only this computer (also as app.openparty.localhost).
pub fn open_page(url: &str) {
    let url = if url.starts_with('/') && !url.starts_with("//") { format!("{}{url}", app_url()) } else { url.into() };
    let Ok(u) = reqwest::Url::parse(&url) else { return };
    let here = u.host_str().is_some_and(|h| h == "localhost" || h.ends_with(".localhost"));
    if u.scheme() == "https" || (u.scheme() == "http" && here) { let _ = open::that_detached(u.as_str()); }
}
pub fn device_name() -> String {
    let host = std::env::var("COMPUTERNAME").or_else(|_| std::env::var("HOSTNAME")).unwrap_or_default();
    if host.is_empty() { std::env::consts::OS.into() } else { host }
}

/// Reading what the server answered without a wall of `as_str().unwrap_or("")`.
pub trait J { fn s(&self, k: &str) -> &str; fn on(&self, k: &str) -> bool; fn n(&self, k: &str) -> f64; fn a(&self, k: &str) -> &[Value]; fn opt(&self, k: &str) -> Option<&str>; }
impl J for Value {
    fn s(&self, k: &str) -> &str { self[k].as_str().unwrap_or("") }
    fn opt(&self, k: &str) -> Option<&str> { self[k].as_str().filter(|s| !s.is_empty()) }
    fn on(&self, k: &str) -> bool { self[k].as_bool().unwrap_or(false) }
    fn n(&self, k: &str) -> f64 { self[k].as_f64().unwrap_or(0.) }
    fn a(&self, k: &str) -> &[Value] { self[k].as_array().map(Vec::as_slice).unwrap_or_default() }
}

/// Tells the server something was given up; nobody waits for the answer.
pub fn bg_drop(p: String) -> impl Future<Output = ()> + Send + 'static { let h = net().rt.spawn(async move { let _ = net().ask(Method::DELETE, p, Body::None).await; }); async move { let _ = h.await; } }
/// How long an address takes to answer, in milliseconds: the best of three, after one that warms the connection up.
pub fn timed(url: &str) -> impl Future<Output = Option<u32>> + 'static {
    let url = if url.is_empty() { format!("{}/api/ping", api_url()) } else { url.to_string() };
    let f = bg(async move { let mut best = None; for i in 0..4 { let t = std::time::Instant::now(); net().http.get(&url).timeout(Duration::from_secs(3)).send().await.ok()?; if i > 0 { let ms = t.elapsed().as_millis() as u32; best = Some(best.map_or(ms, |b: u32| b.min(ms))); } } best });
    async move { f.await.flatten() }
}
/// Words as a part of an address.
pub fn enc(s: &str) -> String { s.bytes().map(|b| if b.is_ascii_alphanumeric() { (b as char).to_string() } else { format!("%{b:02X}") }).collect() }
