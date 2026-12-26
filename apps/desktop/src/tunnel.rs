//! Lends this computer's internet connection to one room's browser. The far end is apps/worker/relay.ts, which also
//! describes the messages: [type u8][stream u32][payload], 1 OPEN 2 OPENED 3 DATA 4 CLOSE 5 CREDIT.
use std::collections::HashMap;
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr};
use std::sync::atomic::{AtomicU32, AtomicU64, Ordering::Relaxed};
use std::sync::{Arc, Mutex};
use std::time::Duration;

use anyhow::{Result, anyhow};
use futures_util::{SinkExt, StreamExt};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpStream;
use tokio::sync::{Semaphore, mpsc, watch};
use tokio::time::timeout;
use tokio_tungstenite::tungstenite::{self, Message, client::IntoClientRequest, http};

const OPEN: u8 = 1; const OPENED: u8 = 2; const DATA: u8 = 3; const CLOSE: u8 = 4; const CREDIT: u8 = 5;
const DOWN: usize = 256 * 1024;
const CHUNK: usize = 16 * 1024;
const MAX_STREAMS: usize = 256;
/// The server says something every ten seconds; this long without a word means the line is dead.
const SILENCE: Duration = Duration::from_secs(30);

#[derive(Clone, Debug, PartialEq)]
pub enum State {
    Connecting,
    /// Connected; the room's browser is not running yet.
    Waiting,
    On,
    /// Over, and not tried again. Empty = stopped here; otherwise the server's reason.
    Ended(String),
}
#[derive(Default)]
pub struct Traffic { pub down: AtomicU64, pub up: AtomicU64, pub open: AtomicU32 }

/// Is this an address on the public internet? Everything at home or inside a company is not, whatever name led to it.
pub fn is_public(ip: IpAddr) -> bool {
    match ip {
        IpAddr::V4(a) => v4_public(a),
        IpAddr::V6(a) => v6_public(a),
    }
}
fn v4_public(a: Ipv4Addr) -> bool {
    let [x, y, z, _] = a.octets();
    !(x == 0 || x == 10 || x == 127 || x >= 224
        || (x == 100 && (64..128).contains(&y)) || (x == 169 && y == 254) || (x == 172 && (16..32).contains(&y))
        || (x == 192 && y == 168) || (x == 192 && y == 0 && (z == 0 || z == 2)) || (x == 192 && y == 88 && z == 99)
        || (x == 198 && (y == 18 || y == 19)) || (x == 198 && y == 51 && z == 100) || (x == 203 && y == 0 && z == 113))
}
fn v6_public(a: Ipv6Addr) -> bool {
    let s = a.segments();
    // Global unicast only, without the ranges that wrap an IPv4 address (6to4, Teredo) or are for documentation.
    (s[0] & 0xe000) == 0x2000 && s[0] != 0x2002 && !(s[0] == 0x2001 && (s[1] < 0x0200 || s[1] == 0x0db8)) && s[0] != 0x3fff
}
/// Web pages only: no mail, no remote desktops, no file shares.
pub fn port_ok(p: u16) -> bool { matches!(p, 80 | 443 | 8080 | 8443) }

async fn dial(target: &str) -> Result<TcpStream> {
    let (host, port) = target.rsplit_once(':').ok_or_else(|| anyhow!("bad target"))?;
    let port: u16 = port.parse()?;
    if !port_ok(port) { return Err(anyhow!("port")) }
    // Names are looked up here, and the address that was checked is the one connected to.
    let found: Vec<SocketAddr> = tokio::net::lookup_host((host, port)).await?.filter(|a| is_public(a.ip())).collect();
    let mut last = anyhow!("no public address");
    for a in found.into_iter().take(4) {
        match timeout(Duration::from_secs(4), TcpStream::connect(a)).await {
            Ok(Ok(s)) => { let _ = s.set_nodelay(true); return Ok(s) }
            Ok(Err(e)) => last = e.into(),
            Err(_) => last = anyhow!("timeout"),
        }
    }
    Err(last)
}

fn frame(kind: u8, id: u32, body: &[u8]) -> Message {
    let mut b = Vec::with_capacity(5 + body.len());
    b.push(kind); b.extend_from_slice(&id.to_be_bytes()); b.extend_from_slice(body);
    Message::Binary(b.into())
}

struct Stream { to_site: mpsc::UnboundedSender<Vec<u8>>, credit: Arc<Semaphore>, task: tokio::task::AbortHandle }
type Streams = Arc<Mutex<HashMap<u32, Stream>>>;

/// One connection of the room's browser, from here to the site.
async fn carry(id: u32, target: String, mut from_room: mpsc::UnboundedReceiver<Vec<u8>>, credit: Arc<Semaphore>, out: mpsc::Sender<Message>, traffic: Arc<Traffic>) {
    if let Ok(site) = dial(&target).await {
        if out.send(frame(OPENED, id, &[])).await.is_err() { return }
        let (mut rd, mut wr) = site.into_split();
        let (out2, t2) = (out.clone(), traffic.clone());
        let up = async move {
            let mut owed = 0usize;
            while let Some(b) = from_room.recv().await {
                if wr.write_all(&b).await.is_err() { break }
                t2.up.fetch_add(b.len() as u64, Relaxed); owed += b.len();
                if owed >= CHUNK { if out2.send(frame(CREDIT, id, &(owed as u32).to_be_bytes())).await.is_err() { break } owed = 0; }
            }
        };
        let down = async {
            let mut buf = vec![0u8; CHUNK];
            while let Ok(n) = rd.read(&mut buf).await {
                if n == 0 { break }
                let Ok(p) = credit.acquire_many(n as u32).await else { break }; p.forget();
                traffic.down.fetch_add(n as u64, Relaxed);
                if out.send(frame(DATA, id, &buf[..n])).await.is_err() { break }
            }
        };
        tokio::select! { _ = up => {}, _ = down => {} }
    }
    let _ = out.send(frame(CLOSE, id, &[])).await;
}

enum Over { Stopped, Final(String), Retry }

async fn session(base: &str, token: &str, room: &str, stop: &mut watch::Receiver<bool>, traffic: &Arc<Traffic>, say: &impl Fn(State)) -> Over {
    let url = format!("{}/api/desktop/tunnel?room={room}", base.replacen("http", "ws", 1));
    let Ok(mut req) = url.into_client_request() else { return Over::Final("address".into()) };
    let Ok(auth) = http::HeaderValue::from_str(&format!("Bearer {token}")) else { return Over::Final("signed_out".into()) };
    req.headers_mut().insert(http::header::AUTHORIZATION, auth);
    let dialled = tokio::select! { r = timeout(Duration::from_secs(15), tokio_tungstenite::connect_async(req)) => r, _ = stop.changed() => return Over::Stopped };
    let ws = match dialled {
        Ok(Ok((ws, _))) => ws,
        Ok(Err(tungstenite::Error::Http(r))) => {
            let why = r.body().as_deref().map(|b| String::from_utf8_lossy(b).into_owned()).unwrap_or_default();
            return match r.status().as_u16() { 401 => Over::Final("signed_out".into()), 403 => Over::Final(why), _ => Over::Retry };
        }
        _ => return Over::Retry,
    };
    let (mut sink, mut source) = ws.split();
    let (out, mut queue) = mpsc::channel::<Message>(64);
    let mut writer = tokio::spawn(async move { while let Some(m) = queue.recv().await { let last = matches!(m, Message::Close(_)); if sink.send(m).await.is_err() || last { break } } });
    let streams: Streams = Default::default();
    let over = loop {
        let m = tokio::select! {
            _ = stop.changed() => {
                let _ = timeout(Duration::from_secs(1), async { let _ = out.send(Message::Text("bye".into())).await; let _ = out.send(Message::Close(None)).await; let _ = (&mut writer).await; }).await;
                break Over::Stopped
            }
            m = timeout(SILENCE, source.next()) => m,
        };
        match m {
            Ok(Some(Ok(Message::Text(t)))) => {
                let v: serde_json::Value = serde_json::from_str(&t).unwrap_or_default();
                match v["state"].as_str() {
                    Some("on") => say(State::On),
                    Some("waiting") => {
                        // The browser at the other end is gone, and its connections with it.
                        for (_, s) in streams.lock().unwrap().drain() { s.task.abort(); }
                        traffic.open.store(0, Relaxed); say(State::Waiting)
                    }
                    _ => {}
                }
            }
            Ok(Some(Ok(Message::Binary(b)))) if b.len() >= 5 => {
                let id = u32::from_be_bytes([b[1], b[2], b[3], b[4]]); let body = &b[5..];
                let mut all = streams.lock().unwrap();
                match b[0] {
                    OPEN if all.len() < MAX_STREAMS && !all.contains_key(&id) => {
                        let target = String::from_utf8_lossy(body).into_owned();
                        let (to_site, from_room) = mpsc::unbounded_channel(); let credit = Arc::new(Semaphore::new(DOWN));
                        let (o, t, c, s2) = (out.clone(), traffic.clone(), credit.clone(), streams.clone());
                        // The lock is held until the stream is listed, so the task cannot remove it before it is there.
                        let task = tokio::spawn(async move { carry(id, target, from_room, c, o, t.clone()).await; let mut l = s2.lock().unwrap(); l.remove(&id); t.open.store(l.len() as u32, Relaxed); }).abort_handle();
                        all.insert(id, Stream { to_site, credit, task }); traffic.open.store(all.len() as u32, Relaxed);
                    }
                    OPEN => { let o = out.clone(); tokio::spawn(async move { let _ = o.send(frame(CLOSE, id, &[])).await; }); }
                    DATA => if let Some(s) = all.get(&id) { let _ = s.to_site.send(body.to_vec()); },
                    CREDIT if body.len() == 4 => if let Some(s) = all.get(&id) {
                        let n = u32::from_be_bytes([body[0], body[1], body[2], body[3]]) as usize;
                        s.credit.add_permits(n.min(DOWN.saturating_sub(s.credit.available_permits())));
                    },
                    CLOSE => if let Some(s) = all.remove(&id) { s.task.abort(); traffic.open.store(all.len() as u32, Relaxed); },
                    _ => {}
                }
            }
            Ok(Some(Ok(Message::Close(Some(f))))) if u16::from(f.code) == 4001 => break Over::Final(f.reason.to_string()),
            Ok(Some(Ok(Message::Close(_)))) | Ok(Some(Err(_))) | Ok(None) | Err(_) => break Over::Retry,
            Ok(Some(Ok(_))) => {}
        }
    };
    for (_, s) in streams.lock().unwrap().drain() { s.task.abort(); }
    traffic.open.store(0, Relaxed); writer.abort();
    over
}

/// Lends the connection until `stop` turns true or the server ends it. A dropped line is taken up again.
pub async fn lend(base: String, token: String, room: String, mut stop: watch::Receiver<bool>, traffic: Arc<Traffic>, say: impl Fn(State)) {
    let mut wait = 1;
    loop {
        if *stop.borrow() { return say(State::Ended(String::new())) }
        say(State::Connecting);
        let began = std::time::Instant::now();
        match session(&base, &token, &room, &mut stop, &traffic, &say).await {
            Over::Stopped => return say(State::Ended(String::new())),
            Over::Final(why) => return say(State::Ended(if why.is_empty() { "refused".into() } else { why })),
            Over::Retry => {}
        }
        if began.elapsed() > Duration::from_secs(30) { wait = 1 }
        say(State::Connecting);
        tokio::select! { _ = tokio::time::sleep(Duration::from_secs(wait)) => {}, _ = stop.changed() => {} }
        wait = (wait * 2).min(15);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn home_addresses_are_refused() {
        for a in ["127.0.0.1", "10.0.0.1", "192.168.1.1", "172.16.0.1", "172.31.9.9", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "192.0.2.1", "198.18.0.1",
            "::1", "::", "fe80::1", "fc00::1", "fd12::1", "ff02::1", "::ffff:192.168.1.1", "64:ff9b::c0a8:101", "2002:c0a8:101::1", "2001:0:1::1", "2001:db8::1"] {
            assert!(!is_public(a.parse().unwrap()), "{a}");
        }
        for a in ["1.1.1.1", "8.8.8.8", "172.32.0.1", "100.128.0.1", "192.169.0.1", "2606:4700:4700::1111", "2a00:1450:4001::1"] { assert!(is_public(a.parse().unwrap()), "{a}"); }
    }
    #[test]
    fn only_web_ports() { assert!(port_ok(443) && port_ok(80)); for p in [22, 25, 445, 3389, 5432] { assert!(!port_ok(p)); } }
    #[tokio::test]
    async fn names_that_lead_home_are_refused() { assert!(dial("localhost:80").await.is_err()); assert!(dial("192.168.1.1:80").await.is_err()); assert!(dial("example.com:25").await.is_err()); }
}
