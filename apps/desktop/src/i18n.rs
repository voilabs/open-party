//! Every text of the web app under its key, in English and Turkish, with the panel's words (OILang) laid over them and the panel's languages to choose from.
use std::{collections::HashMap, sync::{Arc, LazyLock, RwLock}};

use serde_json::Value;

use crate::prefs;

type Dict = HashMap<&'static str, &'static str>;
fn read(all: &'static str) -> Dict { all.split('\u{2}').filter_map(|l| l.split_once('\u{1}')).collect() }
static EN: LazyLock<Dict> = LazyLock::new(|| read(include_str!(concat!(env!("OUT_DIR"), "/en.txt"))));
static TR: LazyLock<Dict> = LazyLock::new(|| read(include_str!(concat!(env!("OUT_DIR"), "/tr.txt"))));
struct Now { locale: String, more: HashMap<String, String> }
static NOW: LazyLock<RwLock<Arc<Now>>> = LazyLock::new(|| RwLock::new(Arc::new(load(&first()))));

/// The languages the panel has, as this computer last saw them: (code, own name).
pub fn languages() -> Vec<(String, String)> {
    let l: Vec<_> = prefs::get("langs").as_array().into_iter().flatten().filter_map(|x| Some((x[0].as_str()?.to_string(), x[1].as_str()?.to_string()))).collect();
    if l.is_empty() { vec![("en-GB".into(), "English".into()), ("tr-TR".into(), "Türkçe".into())] } else { l }
}
/// The language chosen here while the panel has it, else the computer's, else English.
fn first() -> String { choose(&languages(), prefs::get("lang").as_str(), sys_locale::get_locales()) }
fn choose(all: &[(String, String)], chosen: Option<&str>, own: impl Iterator<Item = String>) -> String {
    if let Some(l) = chosen && all.iter().any(|x| x.0 == l) { return l.into() }
    let base = |s: &str| s.split(['-', '_']).next().unwrap_or("").to_lowercase();
    for w in own { if let Some(x) = all.iter().find(|x| x.0.eq_ignore_ascii_case(&w.replace('_', "-"))).or_else(|| all.iter().find(|x| base(&x.0) == base(&w))) { return x.0.clone() } }
    "en-GB".into()
}
/// The panel's list of languages. True when another language has to be shown because of it.
pub fn keep_languages(rows: &[Value]) -> bool {
    let l: Vec<Value> = rows.iter().filter_map(|x| Some(serde_json::json!([x["code"].as_str()?, x["native_name"].as_str()?]))).collect(); if l.is_empty() { return false }
    prefs::set("langs", Value::Array(l)); let f = first(); let new = f != locale(); if new { *NOW.write().unwrap() = Arc::new(load(&f)) } new
}
/// What the site and the server call it: "tr", "en", or the full code of any other language.
pub fn short() -> String { match locale().as_str() { "tr-TR" => "tr".into(), "en-GB" => "en".into(), l => l.into() } }
pub fn english() -> bool { now().locale.starts_with("en") }
fn load(l: &str) -> Now {
    let more = prefs::get(&format!("words:{l}")).as_object().map(|o| o.iter().filter_map(|(k, v)| Some((k.clone(), v.as_str()?.to_string()))).collect()).unwrap_or_default();
    Now { locale: l.into(), more }
}
fn now() -> Arc<Now> { NOW.read().unwrap().clone() }
pub fn locale() -> String { now().locale.clone() }
pub fn turkish() -> bool { now().locale.starts_with("tr") }
pub fn set(l: &str) { prefs::set("lang", l); *NOW.write().unwrap() = Arc::new(load(l)); }
/// The admin panel's words for a language, kept for the next start and used at once.
pub fn keep_words(l: &str, words: &Value) { if words.is_object() { let own: serde_json::Map<_, _> = words.as_object().into_iter().flatten().filter(|(k, _)| !k.starts_with("site.")).map(|(k, v)| (k.clone(), v.clone())).collect(); prefs::set(&format!("words:{l}"), Value::Object(own)); if locale() == l { *NOW.write().unwrap() = Arc::new(load(l)); } } }

fn find(k: &str) -> Option<String> {
    let n = now(); if let Some(w) = n.more.get(k) { return Some(w.clone()) }
    let own = if n.locale.starts_with("tr") { TR.get(k) } else { None };
    own.or_else(|| EN.get(k)).map(|s| s.to_string())
}
pub fn tt(k: &str) -> String { find(k).unwrap_or_else(|| { #[cfg(debug_assertions)] eprintln!("no text for {k}"); k.into() }) }
/// With {0}, {1}… filled in.
pub fn tf(k: &str, args: &[&dyn std::fmt::Display]) -> String { fill(&tt(k), args) }
fn fill(s: &str, args: &[&dyn std::fmt::Display]) -> String {
    let mut out = String::with_capacity(s.len() + 16); let mut rest = s;
    while let Some(i) = rest.find('{') {
        let b = rest.as_bytes();
        if b.len() > i + 2 && b[i + 1].is_ascii_digit() && b[i + 2] == b'}' {
            out.push_str(&rest[..i]); if let Some(a) = args.get((b[i + 1] - b'0') as usize) { out.push_str(&a.to_string()) } rest = &rest[i + 3..];
        } else { out.push_str(&rest[..=i]); rest = &rest[i + 1..]; }
    }
    out + rest
}
/// What the server said: a key, a key with its values (server.max_active_rooms["3"]), or plain words.
pub fn say(m: &str) -> String {
    if let Some(s) = find(m) { return s }
    if let Some(i) = m.find('[') && m[..i].contains('.') && let Some(s) = find(&m[..i]) && let Ok(a) = serde_json::from_str::<Vec<Value>>(&m[i..]) {
        let a: Vec<String> = a.iter().map(|v| loc(&say(&v.as_str().map(String::from).unwrap_or_else(|| v.to_string())))).collect();
        return fill(&s, &a.iter().map(|x| x as &dyn std::fmt::Display).collect::<Vec<_>>());
    }
    m.into()
}
/// A text an admin wrote in several languages: <en-GB>…</en-GB><tr-TR>…</tr-TR>.
pub fn langs(s: &str) -> Vec<(String, String)> {
    let mut out = vec![]; let mut rest = s;
    while let Some(a) = rest.find('<') {
        let Some(b) = rest[a..].find('>').map(|b| a + b) else { break }; let tag = &rest[a + 1..b]; let end = format!("</{tag}>");
        match rest[b + 1..].find(&end) { Some(e) if tag.len() >= 5 && !tag.starts_with('/') => { out.push((tag.into(), rest[b + 1..b + 1 + e].into())); rest = &rest[b + 1 + e + end.len()..]; } _ => rest = &rest[a + 1..] }
    }
    out
}
pub fn loc(s: &str) -> String {
    let m = langs(s); if m.is_empty() { return s.into() } let l = locale();
    [l.as_str(), "en-GB", "tr-TR"].iter().find_map(|l| m.iter().find(|(k, v)| k == l && !v.is_empty())).unwrap_or(&m[0]).1.clone()
}
pub fn percent(n: impl std::fmt::Display) -> String { if turkish() { format!("%{n}") } else { format!("{n}%") } }

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn both_dictionaries_are_whole() { let miss: Vec<_> = EN.keys().filter(|k| !TR.contains_key(*k)).collect(); assert!(miss.is_empty(), "no Turkish for {miss:?}"); assert!(EN.len() > 1000); }
    #[test]
    fn fills_in() { assert_eq!(fill("{0} of {1} {x}", &[&2, &"five"]), "2 of five {x}"); assert_eq!(fill("ş{0}ı", &[&"ç"]), "şçı"); }
    #[test]
    fn follows_the_panels_list() {
        let all: Vec<(String, String)> = ["en-GB", "tr-TR", "de-DE"].map(|l| (l.into(), l.into())).into(); let own = |l: &'static str| std::iter::once(l.to_string());
        assert_eq!(choose(&all, None, own("de-AT")), "de-DE"); assert_eq!(choose(&all, None, own("tr_TR")), "tr-TR"); assert_eq!(choose(&all, None, own("fr-FR")), "en-GB"); assert_eq!(choose(&all, Some("tr-TR"), own("de-DE")), "tr-TR"); assert_eq!(choose(&all[..1], Some("tr-TR"), own("tr-TR")), "en-GB");
    }
    #[test]
    fn languages() { assert_eq!(langs("<en-GB>Hi</en-GB><tr-TR>Selam</tr-TR>").len(), 2); assert_eq!(loc("plain < text"), "plain < text"); }
    /// Every key the program asks for exists: a typo here would show a key on the screen.
    #[test]
    fn every_key_used_exists() {
        fn files(d: &std::path::Path, out: &mut Vec<std::path::PathBuf>) { for e in std::fs::read_dir(d).unwrap().flatten() { let p = e.path(); if p.is_dir() { files(&p, out) } else { out.push(p) } } }
        let mut all = vec![]; files(std::path::Path::new("src"), &mut all); let mut miss = vec![];
        for f in all { let s = std::fs::read_to_string(&f).unwrap(); for call in ["tt(\"", "tf(\"", "k(\""] { for (i, _) in s.match_indices(call) { let k = &s[i + call.len()..]; let k = &k[..k.find('"').unwrap_or(0)]; if k.contains('.') && !k.contains(' ') && !k.contains('{') && !EN.contains_key(k) { miss.push(format!("{}: {k}", f.display())) } } } }
        assert!(miss.is_empty(), "{miss:#?}");
    }
}
