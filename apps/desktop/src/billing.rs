//! What a plan allows, in the words the choices use.
use gpui::App;
use serde_json::Value;

use crate::{i18n::{tf, tt}, kit::Choice, net::J as _, shell::data};

pub const NOLIMIT: f64 = 1_000_000.;
pub fn limitless(n: f64) -> bool { n >= NOLIMIT }
/// "3/10" or, without a limit, "3".
pub fn seats(members: f64, max: f64) -> String { if limitless(max) { members.to_string() } else { format!("{members}/{max}") } }
/// This account's own limits, null until they are known.
pub fn mine(cx: &App) -> Value { let b = &data(cx).billing; if b["mine"].is_object() { b["mine"].clone() } else { b["plans"][b.s("plan")].clone() } }
pub fn top(cx: &App) -> Value { data(cx).billing["plans"]["premium"].clone() }
/// Above what no plan here can reach a choice is not shown; between that and your own it is shown with its lock.
pub fn within(q: bool, own: &Value, cx: &App) -> Vec<Choice> { if q { opts(&[480, 720, 1080].map(|q| (q, format!("{q}p"))), own, &top(cx), "maxQuality") } else { opts(&[30, 60].map(|q| (q, q.to_string())), own, &top(cx), "maxFps") } }
fn opts(all: &[(u32, String)], own: &Value, top: &Value, k: &str) -> Vec<Choice> { all.iter().filter(|(v, _)| top[k].as_f64().is_none_or(|t| *v as f64 <= t)).map(|(v, l)| Choice { v: v.to_string(), l: l.clone(), locked: own[k].as_f64().is_some_and(|o| *v as f64 > o) }).collect() }
pub fn quality(cx: &App) -> Vec<Choice> { opts(&[480, 720, 1080].map(|q| (q, format!("{q}p"))), &mine(cx), &top(cx), "maxQuality") }
pub fn fps(long: bool, cx: &App) -> Vec<Choice> { opts(&[(30, if long { tt("common.normal_30") } else { "30".into() }), (60, if long { tt("common.extra_smooth_60") } else { "60".into() })], &mine(cx), &top(cx), "maxFps") }
/// Whether a plan on sale gives a better picture than this account's.
pub fn could_be_better(cx: &App) -> bool { let (m, t) = (mine(cx), top(cx)); m.is_object() && t.is_object() && (t.n("maxQuality") > m.n("maxQuality") || t.n("maxFps") > m.n("maxFps")) }
/// "3 h 20 min", "45 min".
pub fn hours(sec: f64) -> String { let m = (sec / 60.).floor().max(0.) as i64; if m < 60 { tf("common.min", &[&m]) } else if m % 60 != 0 { tf("common.h_min", &[&(m / 60), &(m % 60)]) } else { tf("common.h", &[&(m / 60)]) } }
