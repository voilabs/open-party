//! Dates the way the site writes them, in the reader's language and the computer's time zone.
use chrono::{DateTime, Datelike, Duration, Local, NaiveDateTime, NaiveTime, TimeZone, Timelike, Utc};

use crate::i18n::{english, tf, tt, turkish};

const DAYS: [[&str; 7]; 2] = [["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], ["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"]];
const MONTHS: [[&str; 12]; 2] = [["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]];
pub fn now() -> i64 { Utc::now().timestamp_millis() }
fn at(ms: i64) -> DateTime<Local> { Local.timestamp_millis_opt(ms).single().unwrap_or_else(Local::now) }
/// "2026-01-02T03:04:05.000Z" as milliseconds.
pub fn iso(s: &str) -> Option<i64> { DateTime::parse_from_rfc3339(s).ok().map(|d| d.timestamp_millis()).or_else(|| NaiveDateTime::parse_from_str(s.get(..19)?, "%Y-%m-%d %H:%M:%S").ok().map(|d| d.and_utc().timestamp_millis())) }
/// A moment as the server gives it: a text or milliseconds.
pub fn of(v: &serde_json::Value) -> Option<i64> { v.as_i64().or_else(|| v.as_f64().map(|x| x as i64)).or_else(|| iso(v.as_str()?)) }
pub fn clock(ms: i64) -> String { let d = at(ms); format!("{:02}:{:02}", d.hour(), d.minute()) }
/// How another language writes a part of a date, where the computer's tables know it.
fn other(d: DateTime<Local>, how: &str) -> Option<String> { if turkish() || english() { return None } let l = chrono::Locale::try_from(crate::i18n::locale().replace('-', "_").as_str()).ok()?; Some(d.format_localized(how, l).to_string()) }
pub fn weekday(ms: i64) -> String { let d = at(ms); other(d, "%A").unwrap_or_else(|| DAYS[turkish() as usize][d.weekday().num_days_from_monday() as usize].into()) }
fn month(d: DateTime<Local>) -> String { other(d, "%B").unwrap_or_else(|| MONTHS[turkish() as usize][d.month() as usize - 1].into()) }
pub fn day_month(ms: i64) -> String { let d = at(ms); format!("{} {}", d.day(), other(d, "%b").unwrap_or_else(|| month(d).chars().take(3).collect())) }
pub fn date(ms: i64) -> String { let d = at(ms); format!("{} {} {}", d.day(), month(d), d.year()) }
pub fn month_year(ms: i64) -> String { let d = at(ms); format!("{} {}", month(d), d.year()) }
pub fn short(ms: i64) -> String { let d = at(ms); let c = if english() { '/' } else { '.' }; format!("{:02}{c}{:02}{c}{}", d.day(), d.month(), d.year()) }
pub fn full(ms: i64) -> String { format!("{} {}", short(ms), clock(ms)) }
pub fn days_to(ms: i64) -> i64 { (at(ms).date_naive() - Local::now().date_naive()).num_days() }
/// "Today", "Tomorrow", then the weekday.
pub fn day_name(ms: i64) -> String { match days_to(ms) { 0 => tt("night.today"), 1 => tt("night.tomorrow"), _ => weekday(ms) } }
pub fn night_when(ms: i64) -> String { format!("{}{}, {}", day_name(ms), if days_to(ms) > 1 { format!(" {}", day_month(ms)) } else { String::new() }, clock(ms)) }
pub fn until(ms: i64) -> String {
    let s = (ms - now() + 999) / 1000; if s <= 0 { return tt("night.its_on") }
    if s < 3600 { return tf("night.in_clock", &[&format!("{}:{:02}", s / 60, s % 60)]) }
    let h = s / 3600; if h < 24 { tf("night.in_h_min", &[&h, &(s % 3600 / 60)]) } else { tf("night.in_days", &[&days_to(ms).max(1)]) }
}
/// Nine in the evening, so many days from today.
pub fn evening(add: i64) -> i64 { let d = Local::now().date_naive() + Duration::days(add); d.and_time(NaiveTime::from_hms_opt(21, 0, 0).unwrap()).and_local_timezone(Local).earliest().map_or(0, |d| d.timestamp_millis()) }
/// Monday is 0.
pub fn today() -> i64 { Local::now().weekday().num_days_from_monday() as i64 }
/// The same clock time so many minutes away.
pub fn shift(ms: i64, days: i64, mins: i64) -> i64 { let d = at(ms).naive_local() + Duration::days(days) + Duration::minutes(mins); d.and_local_timezone(Local).earliest().map_or(ms, |d| d.timestamp_millis()) }
/// "3:07" or "1:02:03".
pub fn span(s: i64) -> String { let s = s.max(0); if s >= 3600 { format!("{}:{:02}:{:02}", s / 3600, s / 60 % 60, s % 60) } else { format!("{}:{:02}", s / 60, s % 60) } }
/// A calendar file's way of writing a moment.
pub fn ics(ms: i64) -> String { Utc.timestamp_millis_opt(ms).single().unwrap_or_default().format("%Y%m%dT%H%M%SZ").to_string() }

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reads_the_servers_times() { assert_eq!(iso("1970-01-01T00:00:01.500Z"), Some(1500)); assert_eq!(iso("1970-01-01 00:00:02.000"), Some(2000)); assert_eq!(iso("soon"), None); assert_eq!(ics(0), "19700101T000000Z"); }
    #[test]
    fn counts_days_by_the_calendar() { assert_eq!(days_to(evening(3)), 3); assert_eq!(days_to(shift(evening(0), 1, 0)), 1); assert_eq!((span(67), span(3723)), ("1:07".into(), "1:02:03".into())); }
}
