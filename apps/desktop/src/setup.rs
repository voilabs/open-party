//! Windows only: putting the app on this computer, and taking it off again. The downloaded file is the app itself. Started from
//! anywhere but its own folder it offers to install; started from there it is the app. Everything is for the one person who runs it
//! (%LOCALAPPDATA%\Programs, HKCU), so no administrator is asked, and the app can put an update in place by itself later.
use std::{io, path::{Path, PathBuf}, sync::{LazyLock, atomic::{AtomicBool, Ordering::Relaxed}}, time::{Duration, Instant}};
use gpui::{Animation, AnimationExt as _, App, AppContext as _, Application, Bounds, Context, FontWeight, SharedString, TitlebarOptions, Window, WindowBounds, WindowControlArea, WindowOptions, div, prelude::*, px, size};
use windows::{Win32::{System::Com::{CLSCTX_INPROC_SERVER, COINIT_APARTMENTTHREADED, CoCreateInstance, CoInitializeEx, CoTaskMemFree, IPersistFile, StructuredStorage::PROPVARIANT}, Foundation::PROPERTYKEY, UI::Shell::{FOLDERID_Desktop, FOLDERID_LocalAppData, FOLDERID_Programs, IShellLinkW, KF_FLAG_DEFAULT, PropertiesSystem::IPropertyStore, SHGetKnownFolderPath, ShellLink}}, core::{GUID, HSTRING, Interface as _}};
use windows_sys::Win32::System::Registry::*;

use crate::{i18n::{tf, tt}, kit::{Later as _, *}, net, panes, prefs, tray, update::{self, MINE}};

const NAME: &str = "Open Party";
/// Debug builds may play all of this inside one folder, away from the person's real menu and list of apps.
fn stage() -> Option<PathBuf> { #[cfg(debug_assertions)] { std::env::var_os("OPENPARTY_SETUP_ROOT").map(PathBuf::from) } #[cfg(not(debug_assertions))] { None } }
fn known(id: &GUID, name: &str) -> Option<PathBuf> {
    if let Some(s) = stage() { let d = s.join(name); let _ = std::fs::create_dir_all(&d); return Some(d) }
    unsafe { let p = SHGetKnownFolderPath(id, KF_FLAG_DEFAULT, None).ok()?; let s = p.to_string().ok(); CoTaskMemFree(Some(p.0 as *const _)); s.map(PathBuf::from) }
}
fn folder() -> Option<PathBuf> { Some(known(&FOLDERID_LocalAppData, "Local")?.join("Programs").join(NAME)) }
/// Where the installed app is, or would be.
fn home() -> Option<PathBuf> { Some(folder()?.join("openparty.exe")) }
fn links() -> [Option<PathBuf>; 2] { [known(&FOLDERID_Programs, "Menu"), known(&FOLDERID_Desktop, "Desktop")].map(|d| d.map(|d| d.join("Open Party.lnk"))) }
fn same(a: &Path, b: &Path) -> bool { matches!((a.canonicalize(), b.canonicalize()), (Ok(a), Ok(b)) if a == b) }

// ---------- the list of installed apps ----------
static KEY: LazyLock<String> = LazyLock::new(|| format!(r"Software\Microsoft\Windows\CurrentVersion\Uninstall\Open Party{}", if stage().is_some() { " (test)" } else { "" }));
fn wide(s: &str) -> Vec<u16> { s.encode_utf16().chain([0]).collect() }
fn note(name: &str, v: &str) -> bool { let v = wide(v); unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, wide(&KEY).as_ptr(), wide(name).as_ptr(), REG_SZ, v.as_ptr().cast(), (v.len() * 2) as u32) == 0 } }
fn number(name: &str, v: u32) { unsafe { RegSetKeyValueW(HKEY_CURRENT_USER, wide(&KEY).as_ptr(), wide(name).as_ptr(), REG_DWORD, (&raw const v).cast(), 4); } }
fn noted(name: &str) -> Option<String> {
    let mut b = [0u16; 512]; let mut n = size_of_val(&b) as u32;
    unsafe { (RegGetValueW(HKEY_CURRENT_USER, wide(&KEY).as_ptr(), wide(name).as_ptr(), RRF_RT_REG_SZ, std::ptr::null_mut(), b.as_mut_ptr().cast(), &mut n) == 0).then(|| String::from_utf16_lossy(&b[..(n as usize / 2).saturating_sub(1)])) }
}
/// Also at every start: after an update the list has to say the new version.
fn listed(exe: &Path) -> io::Result<()> {
    let at = exe.display();
    let ok = note("DisplayName", NAME) && note("DisplayVersion", MINE) && note("Publisher", NAME) && note("DisplayIcon", &format!("{at},0")) && note("InstallLocation", &exe.parent().unwrap_or(exe).display().to_string())
        && note("UninstallString", &format!("\"{at}\" --uninstall")) && note("QuietUninstallString", &format!("\"{at}\" --uninstall --quiet")) && note("URLInfoAbout", &net::site_url());
    number("NoModify", 1); number("NoRepair", 1); number("EstimatedSize", std::fs::metadata(exe).map_or(0, |m| (m.len() / 1024) as u32));
    if ok { Ok(()) } else { Err(io::Error::other("the list of apps could not be written")) }
}
/// The version that is installed, when its program is really there.
fn installed() -> Option<String> { home()?.is_file().then(|| noted("DisplayVersion")).flatten() }

// ---------- installing ----------
/// The same name the notifications use, so Windows sees one app.
const APP_ID: PROPERTYKEY = PROPERTYKEY { fmtid: GUID::from_u128(0x9f4c2855_9f79_4b39_a8d0_e1d42de1d5f3), pid: 5 };
fn link(at: &Path, exe: &Path) -> windows::core::Result<()> {
    unsafe {
        let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED);
        let l: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER)?; let exe_h = HSTRING::from(exe.as_os_str());
        l.SetPath(&exe_h)?; l.SetIconLocation(&exe_h, 0)?; if let Some(d) = exe.parent() { l.SetWorkingDirectory(&HSTRING::from(d.as_os_str()))? }
        let p: IPropertyStore = l.cast()?; p.SetValue(&APP_ID, &PROPVARIANT::from("OpenParty.Desktop"))?; p.Commit()?;
        l.cast::<IPersistFile>()?.Save(&HSTRING::from(at.as_os_str()), true)
    }
}
#[allow(dead_code)]  // the reason is only printed
#[derive(Debug)]
pub enum Lost { Busy, Other(io::Error) }
impl From<io::Error> for Lost { fn from(e: io::Error) -> Self { Self::Other(e) } }

/// Puts this program in its folder. An older one there steps aside and comes back if that fails.
fn install(desktop: bool) -> Result<PathBuf, Lost> {
    let none = || io::Error::other("no folder for programs"); let me = std::env::current_exe()?; let to = home().ok_or_else(none)?;
    if !tray::end_other(Duration::from_secs(10)) { return Err(Lost::Busy) }
    std::fs::create_dir_all(to.parent().ok_or_else(none)?)?;
    if !same(&me, &to) { update::swap_program(&me, &to)?; }
    let [menu, desk] = links(); let bad = |e: windows::core::Error| io::Error::other(e);
    link(&menu.ok_or_else(none)?, &to).map_err(bad)?;
    if desktop && let Some(d) = desk { link(&d, &to).map_err(bad)? }
    listed(&to)?;
    // It started with the computer from where it was before: from now on from here.
    if stage().is_none() && tray::starts_with_computer() { tray::start_with_computer_as(&to); }
    Ok(to)
}
/// Takes away everything `install` put here. `all`: the settings and the sign-in too.
fn remove(all: bool) -> Result<(), Lost> {
    if !tray::end_other(Duration::from_secs(10)) { return Err(Lost::Busy) }
    for l in links().into_iter().flatten() { let _ = std::fs::remove_file(l); }
    if stage().is_none() { tray::start_with_computer(false); unsafe { RegDeleteTreeW(HKEY_CURRENT_USER, wide(r"Software\Classes\AppUserModelId\OpenParty.Desktop").as_ptr()); } }
    if all { net::net().forget_all(); tray::keep_room(None); if let Some(d) = prefs::folder() { for f in ["settings.json", "settings.new", "icon.png"] { let _ = std::fs::remove_file(d.join(f)); } let _ = std::fs::remove_dir_all(d.join("update")); let _ = std::fs::remove_dir(d); } }
    unsafe { RegDeleteTreeW(HKEY_CURRENT_USER, wide(&KEY).as_ptr()); }
    Ok(())
}
/// A running program cannot delete its own file: a small command waits for it to end and then does. Only our files, then the empty folder.
/// Called when the window goes, because the command does not wait for ever.
fn sweep() {
    use std::os::windows::process::CommandExt; let Some(exe) = home() else { return }; let Some(dir) = exe.parent() else { return };
    let _ = std::process::Command::new("cmd").raw_arg(r#"/d /c "(for /l %i in (1,1,60) do @if exist "%OP_EXE%" (del /q "%OP_EXE%" 2>nul & if exist "%OP_EXE%" ping -n 2 127.0.0.1 >nul)) & del /q "%OP_EXE%.old" "%OP_EXE%.new" 2>nul & rd "%OP_DIR%" 2>nul""#)
        .env("OP_EXE", &exe).env("OP_DIR", dir).current_dir(std::env::temp_dir()).creation_flags(0x0800_0000).spawn();
}
fn launch(exe: &Path) -> bool { std::process::Command::new(exe).arg(update::AFTER).current_dir(exe.parent().unwrap_or(exe)).spawn().is_ok() }

// ---------- what a start means ----------
/// True when this start was about installing or removing, and has been dealt with.
pub fn took_over(args: &[String]) -> bool {
    let has = |a: &str| args.iter().any(|x| x == a); let quiet = has("--quiet");
    let done = |r: Result<(), Lost>| { if let Err(e) = r { eprintln!("setup: {e:?}"); std::process::exit(1) } true };
    match args.get(1).map(String::as_str) {
        Some("--uninstall") if quiet => { let r = remove(false); if r.is_ok() { sweep() } done(r) }
        Some("--uninstall") => { show(What::Remove); true }
        Some("--setup") if quiet => done(install(has("--desktop")).map(|_| ())),
        Some("--setup") => { show(What::Install(installed())); true }
        first => {
            let (Some(home), Ok(me)) = (home(), std::env::current_exe()) else { return false };
            if same(&me, &home) { let _ = listed(&home); return false }
            // `cargo run` is neither. An updated copy, one started with the computer and one somebody chose to keep as it is start as they are.
            if first.is_some() || (cfg!(debug_assertions) && stage().is_none()) || prefs::get("portable").as_str() == Some(&me.to_string_lossy()) { return false }
            match installed() {
                Some(v) if !update::newer(MINE, &v) => std::process::Command::new(&home).spawn().is_ok(),   // nothing new in this file: open what is there
                v => { show(What::Install(v)); true }
            }
        }
    }
}

// ---------- the window ----------
enum What { Install(Option<String>), Remove }
#[derive(PartialEq)] enum At { Asking, Working, Done, Failed(&'static str) }
struct Setup { what: What, at: At, tick: bool }
fn show(what: What) {
    Application::new().with_assets(Assets).run(move |cx: &mut App| {
        fonts(cx); let bounds = Bounds::centered(None, size(px(460.), px(520.)), cx);
        let title = tt(if matches!(what, What::Remove) { "desktop.setup.remove_title" } else { "desktop.setup.window" });
        let opts = WindowOptions { window_bounds: Some(WindowBounds::Windowed(bounds)), titlebar: Some(TitlebarOptions { title: Some(title.into()), appears_transparent: true, traffic_light_position: None }), is_resizable: false, app_id: Some("me.openparty.setup".into()), ..Default::default() };
        cx.on_window_closed(|cx| if cx.windows().is_empty() { leave(cx) }).detach();
        if cx.open_window(opts, |_, cx| cx.new(|_| Setup { tick: matches!(what, What::Install(_)), what, at: At::Asking })).is_err() { eprintln!("no window could be opened"); std::process::exit(1) }
        cx.activate(true);
    });
}
static REMOVED: AtomicBool = AtomicBool::new(false);
fn leave(cx: &mut App) { if REMOVED.swap(false, Relaxed) { sweep() } cx.quit() }
impl Setup {
    fn go(&mut self, cx: &mut Context<Self>) {
        if self.at == At::Working { return } self.at = At::Working; cx.notify(); let (tick, install_it) = (self.tick, matches!(self.what, What::Install(_)));
        let work = net::bg(async move { tokio::task::spawn_blocking(move || {
            let from = Instant::now(); let r = if install_it { install(tick).map(Some) } else { remove(tick).map(|()| None) };
            std::thread::sleep(Duration::from_millis(1100).saturating_sub(from.elapsed())); r   // long enough to see that something happened
        }).await });
        cx.later(work, move |s: &mut Self, r, cx| match r {
            Some(Ok(Ok(Some(exe)))) => if launch(&exe) { cx.quit() } else { s.at = At::Failed("desktop.setup.failed") },
            Some(Ok(Ok(None))) => { s.at = At::Done; REMOVED.store(true, Relaxed) }
            Some(Ok(Err(Lost::Busy))) => s.at = At::Failed("desktop.setup.close_first"),
            r => { eprintln!("setup: {r:?}"); s.at = At::Failed(if install_it { "desktop.setup.failed" } else { "desktop.setup.remove_failed" }) }
        });
    }
    /// Goes on as it is, from where it lies, and does not ask this file again.
    fn as_is(cx: &mut App) { if let Ok(me) = std::env::current_exe() { prefs::set("portable", me.to_string_lossy().to_string()); if std::process::Command::new(me).spawn().is_ok() { cx.quit() } } }
}
impl Render for Setup {
    fn render(&mut self, _: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let (title, words) = match (&self.what, &self.at) {
            (What::Remove, At::Done) => (tt("desktop.setup.removed"), tt("desktop.setup.removed_desc")),
            (What::Remove, _) => (tt("desktop.setup.remove_title"), tt("desktop.setup.remove_desc")),
            (What::Install(Some(v)), _) if update::newer(MINE, v) => (tf("desktop.setup.update_title", &[&MINE]), tf("desktop.setup.update_desc", &[v])),
            _ => (tt("desktop.setup.title"), tt("desktop.setup.desc")),
        };
        let removing = matches!(self.what, What::Remove); let fresh = matches!(self.what, What::Install(None));
        let tick = (removing || fresh).then(|| line(10.).id("tick-row").cursor_pointer().child(check("tick", self.tick)).child(div().text_size(px(14.)).child(tt(if removing { "desktop.setup.forget" } else { "desktop.setup.desktop_icon" }))).on_click(cx.listener(|s, _, _, cx| { s.tick = !s.tick; cx.notify() })));
        let wide = |b: gpui::Stateful<gpui::Div>| b.w_full().h(px(46.));
        let below = match &self.at {
            At::Working => col(14.).items_center().py(px(24.)).child(spinner(26.)).child(panes::said(tt(if removing { "desktop.setup.removing" } else { "desktop.setup.installing" }))),
            At::Done => col(8.).child(wide(btn("close", tt("common.close"), V::Soft)).on_click(|_, _, cx| leave(cx))),
            at => col(14.).children(if let At::Failed(k) = at { Some(alarm(tt(k), AMBER)) } else { None }).children(tick)
                .child(wide(btn("go", tt(if removing { "desktop.setup.remove" } else if fresh { "desktop.setup.install" } else { "desktop.setup.update" }), if removing { V::Danger } else { V::Brand })).on_click(cx.listener(|s, _, _, cx| s.go(cx))))
                .when(fresh, |d| d.child(wide(btn("as-is", tt("desktop.setup.as_is"), V::Ghost)).on_click(|_, _, cx| Self::as_is(cx)))),
        };
        let bob = birds(118.).with_animation("bob", Animation::new(Duration::from_millis(3200)).repeat(), |d, v| d.top(px(-5. * (v * std::f32::consts::TAU).sin())));
        div().size_full().relative().bg(c(BG)).text_color(c(FG)).font_family(font()).flex().flex_col()
            .child(div().absolute().top_0().left_0().right_0().h(px(38.)).flex().justify_end()
                .child(div().id("drag").flex_1().h_full().window_control_area(WindowControlArea::Drag))
                .child(div().id("shut").group("shut").window_control_area(WindowControlArea::Close).w(px(44.)).h_full().flex().items_center().justify_center().child(div().w(px(36.)).h(px(28.)).rounded(px(10.)).flex().items_center().justify_center().group_hover("shut", |d| d.bg(c(0xe5484d))).child(ic("win-close", 17.)))))
            .child(col(26.).flex_1().px(px(40.)).pt(px(66.)).pb(px(30.)).justify_between()
                .child(rise(SharedString::from(title.clone()), col(10.).items_center().child(div().h(px(96.)).child(bob)).child(div().text_size(px(26.)).line_height(px(34.)).snug().text_center().child(title)).child(panes::said(words).line_height(px(21.)).text_center())))
                .child(rise("below", col(14.).child(below).when(!removing, |d| d.child(div().text_size(px(12.)).line_height(px(17.)).font_weight(FontWeight::NORMAL).text_center().text_color(c(MUTED)).child(tt("desktop.update.never_by_itself")))))))
    }
}
