//! A newer version of this app: looked for and shown, and nothing more by itself. It is downloaded when the person asks for it,
//! and put in place when they say so again.
use std::{path::{Path, PathBuf}, sync::{Arc, atomic::{AtomicBool, AtomicU64, Ordering::Relaxed}}, time::Duration};
use gpui::{AnyElement, App, Context, Entity, Global, Window, div, prelude::*, px};
use serde_json::Value;

use crate::{i18n::{tf, tt}, kit::{Later as _, *}, net::{self, J as _}, panes, prefs, shell};

pub const MINE: &str = env!("CARGO_PKG_VERSION");
/// Passed to the new version, which then waits for this one to be gone.
pub const AFTER: &str = "--updated";
const FROM: &str = "https://github.com/voilabs/open-party/releases/download/";
const MOST: u64 = 500_000_000;
fn list() -> String {
    #[cfg(debug_assertions)] if let Ok(u) = std::env::var("OPENPARTY_RELEASES") { return u }
    "https://api.github.com/repos/voilabs/open-party/releases/latest".into()
}
/// Files come only from our own releases; a debug build may try others.
fn ours(url: &str) -> bool { url.starts_with(FROM) || (cfg!(debug_assertions) && url.starts_with("http://127.0.0.1:")) }

#[derive(Clone, Debug, PartialEq)]
struct File { name: String, url: String, size: u64, sha: String }
#[derive(Clone, Debug, PartialEq)]
pub struct New { pub version: String, file: Option<File> }
#[derive(Clone, Debug, PartialEq)]
enum At { Idle, Looking, Getting, Ready(PathBuf), Placing, Failed(&'static str, bool) }
pub struct Update { pub new: Option<New>, at: At, looked: bool, got: Arc<AtomicU64>, stop: Arc<AtomicBool> }
struct Here(Entity<Update>);
impl Global for Here {}
pub fn here(cx: &App) -> Entity<Update> { cx.global::<Here>().0.clone() }

fn numbers(v: &str) -> Option<[u64; 3]> { let mut p = v.trim_start_matches('v').split('.').map(|x| x.parse().ok()); let n = [p.next()??, p.next()??, p.next()??]; p.next().is_none().then_some(n) }
pub fn newer(v: &str, than: &str) -> bool { matches!((numbers(v), numbers(than)), (Some(a), Some(b)) if a > b) }
/// What our releases call the file for this computer.
fn fits(name: &str) -> bool {
    if cfg!(windows) { name.ends_with("-windows-x64.exe") } else if cfg!(target_os = "macos") { name.contains("-macos-") && name.ends_with(".dmg") } else { name.ends_with(&format!("-linux-{}.tar.gz", std::env::consts::ARCH)) }
}
fn read(v: &Value, mine: &str) -> Option<New> {
    let tag = v.s("tag_name"); if !newer(tag, mine) || v.on("draft") || v.on("prerelease") { return None }
    let file = v.a("assets").iter().find(|a| fits(a.s("name"))).and_then(|a| {
        let sha = a.s("digest").strip_prefix("sha256:")?.to_lowercase(); let f = File { name: a.s("name").into(), url: a.s("browser_download_url").into(), size: a["size"].as_u64()?, sha };
        (f.sha.len() == 64 && ours(&f.url) && f.size <= MOST && !f.name.contains(['/', '\\'])).then_some(f)
    });
    Some(New { version: tag.trim_start_matches('v').into(), file })
}
async fn find() -> Option<Option<New>> {
    let r = net::net().http().get(list()).send().await.ok()?; if r.status().as_u16() == 404 { return Some(None) }  // nothing published yet
    Some(read(&serde_json::from_slice(&r.error_for_status().ok()?.bytes().await.ok()?).ok()?, MINE))
}
fn folder() -> Option<PathBuf> { Some(prefs::folder()?.join("update")) }

enum Lost { Line, Wrong }
async fn fetch(f: File, got: Arc<AtomicU64>, stop: Arc<AtomicBool>) -> Result<PathBuf, Lost> {
    let line = |_| Lost::Line; let dir = folder().ok_or(Lost::Line)?; let _ = std::fs::remove_dir_all(&dir); std::fs::create_dir_all(&dir).map_err(line)?;
    let to = dir.join(&f.name); let mut out = std::fs::File::create(&to).map_err(line)?; let mut sum = ring::digest::Context::new(&ring::digest::SHA256); let mut n = 0u64;
    let mut r = net::net().http().get(&f.url).timeout(Duration::from_secs(3600)).send().await.and_then(|r| r.error_for_status()).map_err(|_| Lost::Line)?;
    // A line that goes quiet is given up; a slow one is not.
    while let Some(c) = tokio::time::timeout(Duration::from_secs(30), r.chunk()).await.map_err(|_| Lost::Line)?.map_err(|_| Lost::Line)? {
        if stop.load(Relaxed) { return Err(Lost::Line) } n += c.len() as u64; if n > f.size { break }
        sum.update(&c); std::io::Write::write_all(&mut out, &c).map_err(line)?; got.store(n, Relaxed);
    }
    out.sync_all().map_err(line)?; drop(out);
    if n < f.size { return Err(Lost::Line) }
    let sha: String = sum.finish().as_ref().iter().map(|b| format!("{b:02x}")).collect();
    if n != f.size || sha != f.sha { let _ = std::fs::remove_file(&to); return Err(Lost::Wrong) }
    Ok(to)
}

// ---------- putting it in place ----------
fn beside(p: &Path, end: &str) -> PathBuf { let mut s = p.as_os_str().to_owned(); s.push(end); s.into() }
/// The old one steps aside, the new one takes its name. If that fails the old one comes back.
fn swap(new: &Path, old: &Path) -> std::io::Result<()> {
    let away = beside(old, ".old"); if away.is_dir() { std::fs::remove_dir_all(&away)? } else if away.exists() { std::fs::remove_file(&away)? }
    std::fs::rename(old, &away)?; std::fs::rename(new, old).inspect_err(|_| { let _ = std::fs::rename(&away, old); })
}
#[cfg(not(target_os = "macos"))]
pub fn swap_program(from: &Path, exe: &Path) -> std::io::Result<()> {
    // Only the bytes: `fs::copy` would also carry over Windows' "came from the internet" mark, which was answered when this one was opened.
    let copy = |to: &Path| { let mut out = std::fs::File::create(to)?; std::io::copy(&mut std::fs::File::open(from)?, &mut out)?; out.sync_all() };
    let next = beside(exe, ".new"); let r = copy(&next).and_then(|_| {
        #[cfg(unix)] { use std::os::unix::fs::PermissionsExt; std::fs::set_permissions(&next, std::fs::Permissions::from_mode(0o755))?; }
        if exe.exists() { swap(&next, exe) } else { std::fs::rename(&next, exe) }
    });
    if r.is_err() { let _ = std::fs::remove_file(&next); } r
}
#[cfg(not(windows))]
fn run(c: &mut std::process::Command) -> std::io::Result<()> { if c.stdin(std::process::Stdio::null()).stdout(std::process::Stdio::null()).status()?.success() { Ok(()) } else { Err(std::io::Error::other("a step failed")) } }
/// The program inside our archive: open-party-<version>-linux-<arch>/openparty.
#[cfg(all(unix, not(target_os = "macos")))]
fn unpack(file: &Path) -> std::io::Result<PathBuf> {
    let dir = beside(file, ".d"); std::fs::create_dir_all(&dir)?; run(std::process::Command::new("tar").arg("-xzf").arg(file).arg("-C").arg(&dir))?;
    std::fs::read_dir(&dir)?.flatten().map(|e| e.path().join("openparty")).find(|p| p.is_file()).ok_or_else(|| std::io::Error::other("no program in the archive"))
}
/// The app on our disk image, copied to `to`.
#[cfg(target_os = "macos")]
fn unpack(file: &Path, to: &Path) -> std::io::Result<()> {
    use std::process::Command; let at = beside(file, ".d"); std::fs::create_dir_all(&at)?; let _ = std::fs::remove_dir_all(to);
    run(Command::new("hdiutil").args(["attach", "-nobrowse", "-readonly", "-mountpoint"]).arg(&at).arg(file))?;
    let r = run(Command::new("ditto").arg(at.join("Open Party.app")).arg(to)); let _ = run(Command::new("hdiutil").args(["detach", "-force"]).arg(&at)); r
}
/// Puts the downloaded version in this one's place, and says how to start it.
fn place(file: &Path) -> std::io::Result<std::process::Command> {
    let exe = std::env::current_exe()?;
    #[cfg(target_os = "macos")] {
        // …/Open Party.app/Contents/MacOS/openparty. An app macOS runs from a hidden copy cannot be replaced.
        let app = exe.ancestors().nth(3).filter(|a| a.extension().is_some_and(|e| e == "app") && !a.to_string_lossy().contains("/AppTranslocation/")).ok_or_else(|| std::io::Error::other("not in an app"))?;
        let next = beside(app, ".new"); unpack(file, &next).and_then(|_| swap(&next, app)).inspect_err(|_| { let _ = std::fs::remove_dir_all(&next); })?;
        let mut c = std::process::Command::new("open"); c.arg("-n").arg(app).args(["--args", AFTER]); Ok(c)
    }
    #[cfg(not(target_os = "macos"))] {
        #[cfg(windows)] swap_program(file, &exe)?; #[cfg(not(windows))] swap_program(&unpack(file)?, &exe)?;
        let mut c = std::process::Command::new(&exe); c.arg(AFTER); Ok(c)
    }
}
/// What the last update left behind.
fn tidy() {
    if let Some(d) = folder() { let _ = std::fs::remove_dir_all(d); }
    let Ok(exe) = std::env::current_exe() else { return };
    #[cfg(target_os = "macos")] if let Some(a) = exe.ancestors().nth(3).filter(|a| a.extension().is_some_and(|e| e == "app")) { let _ = std::fs::remove_dir_all(beside(a, ".old")); }
    #[cfg(not(target_os = "macos"))] { let _ = std::fs::remove_file(beside(&exe, ".old")); }
}

// ---------- what is shown ----------
pub fn start(cx: &mut App) {
    std::thread::spawn(tidy);
    let e = cx.new(|cx: &mut Context<Update>| {
        cx.spawn(async move |this, cx| loop { if this.update(cx, |u, cx| u.look(false, cx)).is_err() { break } cx.background_executor().timer(Duration::from_secs(6 * 3600)).await; }).detach();
        Update { new: None, at: At::Idle, looked: false, got: Default::default(), stop: Default::default() }
    });
    cx.set_global(Here(e));
}
impl Update {
    /// `asked`: somebody pressed the button, so a failure is said too.
    fn look(&mut self, asked: bool, cx: &mut Context<Self>) {
        if !matches!(self.at, At::Idle | At::Failed(..)) { return } if asked { self.at = At::Looking; cx.notify() }
        cx.later(net::bg(find()), move |u: &mut Self, r, cx| {
            if !matches!(u.at, At::Idle | At::Looking | At::Failed(..)) { return }  // something was started meanwhile
            match r.flatten() { Some(n) => { u.new = n; u.looked = true; if asked { u.at = At::Idle } } None if asked => u.at = At::Failed("desktop.update.not_looked", false), None => {} }
            cx.notify(); cx.refresh_windows();
        });
    }
    fn get(&mut self, cx: &mut Context<Self>) {
        let Some(f) = self.new.as_ref().and_then(|n| n.file.clone()) else { return }; if matches!(self.at, At::Getting | At::Ready(_) | At::Placing) { return }
        self.at = At::Getting; self.got = Default::default(); self.stop = Default::default(); let stop = self.stop.clone(); cx.notify();
        let s = stop.clone(); cx.every(150, move |u: &mut Self, cx| { let on = u.at == At::Getting && !s.load(Relaxed); if on { cx.notify() } on });
        cx.later(net::bg(fetch(f, self.got.clone(), stop.clone())), move |u: &mut Self, r, cx| {
            if stop.load(Relaxed) { return }
            u.at = match r { Some(Ok(p)) => At::Ready(p), Some(Err(Lost::Wrong)) => At::Failed("desktop.update.damaged", false), _ => At::Failed("desktop.update.not_fetched", false) }; cx.notify();
            if matches!(u.at, At::Failed(..)) { u.look(false, cx) }  // the files may have just been replaced: the next try goes by the newest list
        });
    }
    fn cancel(&mut self, cx: &mut Context<Self>) { if self.at == At::Getting { self.stop.store(true, Relaxed); self.at = At::Idle; cx.notify() } }
    fn install(&mut self, cx: &mut Context<Self>) {
        let At::Ready(file) = self.at.clone() else { return }; self.at = At::Placing; cx.notify();
        cx.later(net::bg(async move { tokio::task::spawn_blocking(move || place(&file).and_then(|mut c| c.spawn())).await }), |u: &mut Self, r, cx| match r {
            Some(Ok(Ok(_))) => shell::quit(cx),
            r => { eprintln!("update: {r:?}"); u.at = At::Failed("desktop.update.not_installed", true); cx.notify() }
        });
    }
}
fn site() { net::open_page(&format!("{}/download?lang={}", net::site_url(), crate::i18n::short())) }

/// The lines in the settings: which version this is, and a way to ask for a newer one.
pub fn row(cx: &App) -> AnyElement {
    let u = here(cx); let e = u.clone(); let u = u.read(cx); let looking = u.at == At::Looking;
    let under = match (&u.new, &u.at) { (_, At::Looking) => tt("desktop.update.looking"), (Some(n), _) => tf("desktop.update.ready_title", &[&n.version]), (_, At::Failed(k, _)) => tt(k), _ if u.looked => format!("{} {}", tt("desktop.update.latest"), tt("desktop.update.never_by_itself")), _ => tt("desktop.update.never_by_itself") };
    let b = if u.new.is_some() { btn_sm("up-see", tt("desktop.update.see"), V::Brand).on_click(|_, _, cx| open(cx)) } else { btn_sm("up-look", tt("desktop.update.look"), V::Outline).when(looking, |d| d.opacity(0.6)).on_click(move |_, _, cx| e.update(cx, |u, cx| u.look(true, cx))) };
    panes::setting(tf("desktop.update.version", &[&MINE]), Some(under), b)
}
pub fn open(cx: &mut App) {
    let e = here(cx); let Some(n) = e.read(cx).new.clone() else { return };
    let v = cx.new(|cx| { cx.observe(&e, |_, _, cx| cx.notify()).detach(); Card(e) }); shell::dialog(tf("desktop.update.ready_title", &[&n.version]), None, 460., v.into(), cx)
}
struct Card(Entity<Update>);
impl Render for Card {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let e = self.0.clone(); let u = e.read(cx); let file = u.new.as_ref().and_then(|n| n.file.clone()); let size = file.as_ref().map_or(0, |f| f.size); let got = u.got.load(Relaxed);
        let say = |s: String| panes::said(s).line_height(px(21.)); let press = |id: &'static str, label: String, f: fn(&mut Update, &mut Context<Update>)| { let e = e.clone(); btn(id, label, V::Brand).on_click(move |_, _, cx| e.update(cx, |u, cx| f(u, cx))) };
        let later = || btn("up-later", tt("desktop.update.later"), V::Ghost).on_click(|_, _, cx| shell::close(cx)); let page = || btn("up-site", tt("desktop.update.open_site"), V::Primary).on_click(|_, _, _| site());
        let (words, buttons): (Vec<AnyElement>, Vec<AnyElement>) = match &u.at {
            At::Getting => (vec![say(tf("desktop.update.downloading", &[&bytes(got), &bytes(size)])).into_any_element(), panes::meter("up-part", got as f32 / size.max(1) as f32).into_any_element()], vec![{ let e = e.clone(); btn("up-stop", tt("common.cancel"), V::Ghost).on_click(move |_, _, cx| e.update(cx, |u, cx| u.cancel(cx))) }.into_any_element()]),
            At::Ready(_) => (vec![say(tt("desktop.update.downloaded")).into_any_element()], vec![later().into_any_element(), press("up-go", tt("desktop.update.install"), Update::install).into_any_element()]),
            At::Placing => (vec![line(10.).child(spinner(18.)).child(say(tt("desktop.update.installing"))).into_any_element()], vec![]),
            At::Failed(k, true) => (vec![alarm(tt(k), AMBER).into_any_element()], vec![later().into_any_element(), page().into_any_element()]),
            at if file.is_some() => { let mut w = vec![say(tf("desktop.update.you_have", &[&MINE])).into_any_element()]; if let At::Failed(k, _) = at { w.insert(0, alarm(tt(k), AMBER).into_any_element()) }
                (w, vec![later().into_any_element(), press("up-get", tf("desktop.update.download", &[&bytes(size)]), Update::get).into_any_element()]) }
            _ => (vec![say(tt("desktop.update.no_file")).into_any_element()], vec![later().into_any_element(), page().into_any_element()]),
        };
        col(18.).children(words).child(div().flex().justify_end().gap(px(8.)).children(buttons))
    }
}

#[cfg(test)]
mod tests {
    use super::*; use serde_json::json;
    fn dir(n: &str) -> PathBuf { let d = std::env::temp_dir().join(format!("openparty-{n}-{}", std::process::id())); let _ = std::fs::remove_dir_all(&d); std::fs::create_dir_all(&d).unwrap(); d }
    #[test]
    fn only_a_higher_version_is_newer() { for (a, b, y) in [("v0.3.0", "0.2.9", true), ("v0.10.0", "0.9.0", true), ("v0.3.0", "0.3.0", false), ("v0.2.0", "0.3.0", false), ("soon", "0.1.0", false), ("v1.0.0-beta", "0.1.0", false)] { assert_eq!(newer(a, b), y, "{a} {b}") } }
    #[test]
    fn takes_only_our_own_files() {
        let name = if cfg!(windows) { "open-party-9.0.0-windows-x64.exe".into() } else if cfg!(target_os = "macos") { "open-party-9.0.0-macos-universal.dmg".into() } else { format!("open-party-9.0.0-linux-{}.tar.gz", std::env::consts::ARCH) };
        let rel = |url: String, digest: String| read(&json!({ "tag_name": "v9.0.0", "assets": [{ "name": "SHA256SUMS.txt" }, { "name": name, "size": 5, "digest": digest, "browser_download_url": url }] }), "0.1.0").unwrap().file;
        let sha = format!("sha256:{}", "a".repeat(64)); assert!(rel(format!("{FROM}v9.0.0/{name}"), sha.clone()).is_some()); assert!(rel(format!("https://example.com/{name}"), sha).is_none()); assert!(rel(format!("{FROM}v9.0.0/{name}"), String::new()).is_none());
        assert!(read(&json!({ "tag_name": "v9.0.0", "draft": true }), "0.1.0").is_none());
    }
    #[test]
    fn changes_places_and_back() {
        let d = dir("swap"); let (a, b) = (d.join("app"), d.join("next")); std::fs::write(&a, "old").unwrap(); std::fs::write(&b, "new").unwrap();
        swap(&b, &a).unwrap(); assert_eq!(std::fs::read_to_string(&a).unwrap(), "new"); assert_eq!(std::fs::read_to_string(beside(&a, ".old")).unwrap(), "old");
        assert!(swap(&d.join("missing"), &a).is_err()); assert_eq!(std::fs::read_to_string(&a).unwrap(), "new"); std::fs::remove_dir_all(d).unwrap();
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    #[test]
    fn unpacks_the_archive() {
        let d = dir("tar"); let p = d.join("open-party-9.0.0-linux-x86_64"); std::fs::create_dir(&p).unwrap(); std::fs::write(p.join("openparty"), "new").unwrap(); let f = d.join("a.tar.gz");
        run(std::process::Command::new("tar").arg("czf").arg(&f).arg("-C").arg(&d).arg("open-party-9.0.0-linux-x86_64")).unwrap(); assert_eq!(std::fs::read_to_string(unpack(&f).unwrap()).unwrap(), "new"); std::fs::remove_dir_all(d).unwrap();
    }
    #[cfg(target_os = "macos")]
    #[test]
    fn unpacks_the_image() {
        let d = dir("dmg"); let p = d.join("in/Open Party.app/Contents/MacOS"); std::fs::create_dir_all(&p).unwrap(); std::fs::write(p.join("openparty"), "new").unwrap(); let f = d.join("a.dmg");
        run(std::process::Command::new("hdiutil").args(["create", "-volname", "Open Party", "-srcfolder"]).arg(d.join("in")).args(["-ov", "-format", "UDZO"]).arg(&f)).unwrap();
        let to = d.join("Open Party.app.new"); unpack(&f, &to).unwrap(); assert_eq!(std::fs::read_to_string(to.join("Contents/MacOS/openparty")).unwrap(), "new"); std::fs::remove_dir_all(d).unwrap();
    }
}
