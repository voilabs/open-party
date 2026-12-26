//! "Report this room": goes to the people who run the site, never to the room.
use gpui::{App, Context, Entity, Window, prelude::*, px};
use serde_json::json;

use crate::{i18n::{tf, tt}, input::Input, kit::{Later as _, *}, net, shell::{self, Say}};

struct Report { id: String, reason: String, detail: Entity<Input>, busy: bool }
pub fn open(id: &str, name: &str, cx: &mut App) {
    let id = id.to_string(); let v = cx.new(|cx| Report { id, reason: "illegal".into(), detail: cx.new(|cx| Input::new("", cx).rows(4, 8).most(1000)), busy: false });
    shell::dialog(tt("common.report_room"), Some(if name.is_empty() { tt("common.your_report_goes_to_the") } else { tf("common.your_report_about_goes_to", &[&name]) }), 460., v.into(), cx)
}
impl Render for Report {
    fn render(&mut self, w: &mut Window, cx: &mut Context<Self>) -> impl IntoElement {
        let me = cx.entity(); let list = choices([("illegal", "illegal_content"), ("copyright", "copyright_infringement"), ("minor", "child_safety"), ("harassment", "harassment_or_hate_speech"), ("privacy", "sharing_personal_data"), ("other", "something_else")].map(|(v, k)| (v, tt(&format!("common.{k}")))));
        col(16.).child(row(tt("common.whats_wrong"), select("reason", &self.reason, list, false, w, cx, move |v, _, cx| me.update(cx, |s, cx| { s.reason = v; cx.notify() })).w_full()))
            .child(row(tt("common.anything_to_add_optional"), lit_r(area(&self.detail).rounded(px(14.)).border_1().border_color(ca(FG, 0.08)).bg(c(BG)).px(px(14.)).py(px(10.)).text_size(px(15.)).line_height(px(21.)), 14., &self.detail, w, cx)))
            .child(line(12.).justify_end().child(btn("no", tt("common.cancel"), V::Ghost).on_click(|_, _, cx| shell::close(cx))).child(btn("yes", tt(if self.busy { "common.sending" } else { "common.report" }), V::Primary).dis(self.busy).on_click(cx.listener(|s, _, _, cx| {
                if s.busy { return } s.busy = true; let d = s.detail.read(cx).text().trim().to_string();
                cx.later(net::post(format!("/rooms/{}/report", s.id), json!({ "reason": s.reason, "detail": if d.is_empty() { None } else { Some(d) } })), |s, r, cx| { s.busy = false; match r { Ok(_) => { shell::close(cx); shell::toast(Say::Good, tt("common.report_received_well_look_into"), cx) } Err(e) => shell::oops(&e, cx) } })
            }))))
    }
}
