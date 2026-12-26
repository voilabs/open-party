//! What this computer remembers besides the sign-in: volume, language, chat width… One small file, never anything secret.
use std::{fs, path::PathBuf, sync::{LazyLock, Mutex}};

use serde_json::{Map, Value};

fn file() -> Option<PathBuf> { Some(folder()?.join("settings.json")) }
pub fn folder() -> Option<PathBuf> {
    let var = |k: &str| std::env::var_os(k).map(PathBuf::from);
    let dir = if let Some(d) = var("OPENPARTY_DATA") { d }
        else if cfg!(windows) { var("LOCALAPPDATA")?.join("Open Party") }
        else if cfg!(target_os = "macos") { var("HOME")?.join("Library/Application Support/Open Party") }
        else { var("XDG_CONFIG_HOME").or_else(|| Some(var("HOME")?.join(".config")))?.join("open-party") };
    fs::create_dir_all(&dir).ok()?; Some(dir)
}
static ALL: LazyLock<Mutex<Map<String, Value>>> = LazyLock::new(|| Mutex::new(file().and_then(|f| fs::read(f).ok()).and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()));

pub fn get(k: &str) -> Value { ALL.lock().unwrap().get(k).cloned().unwrap_or(Value::Null) }
pub fn set(k: &str, v: impl Into<Value>) {
    let mut all = ALL.lock().unwrap(); let v = v.into();
    if all.get(k) == Some(&v) { return }
    if v.is_null() { all.remove(k); } else { all.insert(k.into(), v); }
    // Written beside and moved over, so a power cut never leaves half a file.
    if let Some(f) = file() { let t = f.with_extension("new"); if fs::write(&t, serde_json::to_vec_pretty(&*all).unwrap_or_default()).is_ok() { let _ = fs::rename(&t, &f); } }
}
pub fn on(k: &str, or: bool) -> bool { get(k).as_bool().unwrap_or(or) }
pub fn num(k: &str, or: f64) -> f64 { get(k).as_f64().unwrap_or(or) }
