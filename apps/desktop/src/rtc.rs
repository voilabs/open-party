//! One WebRTC connection, set up the way this app uses them: through the relay only, so nobody learns anybody's address.
use std::collections::VecDeque;
use std::sync::Arc;
use std::time::Instant;
use anyhow::Result;
use rtc::{interceptor::{Attribute, Interceptor, Packet, StreamInfo, TaggedPacket}, rtcp::{payload_feedbacks::{full_intra_request::FullIntraRequest, picture_loss_indication::PictureLossIndication}, sender_report::SenderReport}, rtp_transceiver::rtp_sender::{RTCRtpCodec, RTCRtpCodecParameters, RtpCodecKind}, sansio::Protocol, shared::error::Error};
use serde_json::Value;
use tokio::sync::mpsc::UnboundedSender;
use webrtc::{media_stream::track_remote::TrackRemote, peer_connection::*, runtime::TokioRuntime};

pub use webrtc::peer_connection::{PeerConnection, RTCPeerConnectionState as State, RTCIceCandidateInit, RTCSessionDescription};
pub enum Ev { Ice { candidate: String, mline: u16 }, State(State), Track(Arc<dyn TrackRemote>), Negotiate, /* the first packet of a stream: its number and payload type */ Stream(u32, u8) }

struct Handler { id: u64, tx: UnboundedSender<(u64, Ev)> }
#[async_trait::async_trait]
impl PeerConnectionEventHandler for Handler {
    async fn on_ice_candidate(&self, e: RTCPeerConnectionIceEvent) { if let Ok(c) = e.candidate.to_json() { let _ = self.tx.send((self.id, Ev::Ice { candidate: c.candidate, mline: c.sdp_mline_index.unwrap_or(0) })); } }
    async fn on_connection_state_change(&self, s: State) { let _ = self.tx.send((self.id, Ev::State(s))); }
    async fn on_track(&self, t: Arc<dyn TrackRemote>) { let _ = self.tx.send((self.id, Ev::Track(t))); }
    async fn on_negotiation_needed(&self) { let _ = self.tx.send((self.id, Ev::Negotiate)); }
}

/// Packets sent once more come with payload type `by`; the library cannot tell whose they are when the offer named no stream.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Resent { pub by: u8, pub of: u8, pub ssrc: u32 }
pub fn resent(sdp: &str, ssrc: u32) -> Option<Resent> { let of = nameless(sdp)?; let end = format!(" apt={of}"); let by = sdp.lines().find_map(|l| l.strip_prefix("a=fmtp:")?.strip_suffix(&end)?.parse().ok())?; Some(Resent { by, of, ssrc }) }

/// Lets the sender's reports through to the app (they put picture and sound on one clock), and the asking for a key picture.
struct Reports { resent: Option<Resent>, id: u64, tx: UnboundedSender<(u64, Ev)>, seen: Vec<u32>, read: VecDeque<TaggedPacket>, write: VecDeque<TaggedPacket> }
impl Protocol<TaggedPacket, TaggedPacket, ()> for Reports {
    type Rout = TaggedPacket; type Wout = TaggedPacket; type Eout = (); type Error = Error; type Time = Instant;
    fn handle_read(&mut self, mut m: TaggedPacket) -> Result<(), Error> {
        if let Packet::Rtcp(all) = &m.message.packet {
            let sr: Vec<_> = all.iter().filter(|p| { let p = p.as_any(); p.is::<SenderReport>() || p.is::<PictureLossIndication>() || p.is::<FullIntraRequest>() }).cloned().collect(); if sr.is_empty() { return Ok(()) }
            m.message.packet = Packet::Rtcp(sr); m.message.add(Attribute::DeliverToApplication);
        }
        if let Some(r) = self.resent && let Packet::Rtp(p) = &mut m.message.packet && p.header.payload_type == r.by {
            if p.payload.len() < 3 { return Ok(()) }
            p.header.sequence_number = u16::from_be_bytes([p.payload[0], p.payload[1]]); p.header.payload_type = r.of; p.header.ssrc = r.ssrc; p.payload = p.payload.slice(2..);
        }
        if let Packet::Rtp(p) = &m.message.packet && !self.seen.contains(&p.header.ssrc) && self.seen.len() < 16 { self.seen.push(p.header.ssrc); let _ = self.tx.send((self.id, Ev::Stream(p.header.ssrc, p.header.payload_type))); }
        self.read.push_back(m); Ok(())
    }
    fn poll_read(&mut self) -> Option<TaggedPacket> { self.read.pop_front() }
    fn handle_write(&mut self, m: TaggedPacket) -> Result<(), Error> { self.write.push_back(m); Ok(()) }
    fn poll_write(&mut self) -> Option<TaggedPacket> { self.write.pop_front() }
}
impl Interceptor for Reports {
    fn bind_local_stream(&mut self, _: &StreamInfo) {} fn unbind_local_stream(&mut self, _: &StreamInfo) {}
    fn bind_remote_stream(&mut self, _: &StreamInfo) {} fn unbind_remote_stream(&mut self, _: &StreamInfo) {}
}

fn codec(mime: &str, rate: u32, channels: u16, fmtp: &str) -> RTCRtpCodec { RTCRtpCodec { mime_type: mime.into(), clock_rate: rate, channels, sdp_fmtp_line: fmtp.into(), rtcp_feedback: vec![] } }
pub fn opus() -> RTCRtpCodec { codec("audio/opus", 48000, 2, "minptime=10;useinbandfec=1") }
pub fn h264() -> RTCRtpCodec { codec("video/H264", 90000, 0, "level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=42e01f") }
fn vp8() -> RTCRtpCodec { codec("video/VP8", 90000, 0, "") }

/// `ice`: the server's `{ iceServers: [...] }`. Events carry `id`, so a late word from a closed connection is told apart.
pub async fn connect(id: u64, ice: &Value, with_vp8: bool, tx: UnboundedSender<(u64, Ev)>, resent: Option<Resent>) -> Result<Arc<dyn PeerConnection>> {
    let mut m = MediaEngine::default();
    m.register_codec(RTCRtpCodecParameters { rtp_codec: opus(), payload_type: 111, ..Default::default() }, RtpCodecKind::Audio)?;
    m.register_codec(RTCRtpCodecParameters { rtp_codec: h264(), payload_type: 102, ..Default::default() }, RtpCodecKind::Video)?;
    if with_vp8 { m.register_codec(RTCRtpCodecParameters { rtp_codec: vp8(), payload_type: 97, ..Default::default() }, RtpCodecKind::Video)?; }
    let reg = register_default_interceptors(Registry::new(), &mut m)?.with(rtc::interceptor::Slot::from(14_000), Reports { resent, id, tx: tx.clone(), seen: vec![], read: VecDeque::new(), write: VecDeque::new() });
    let servers = ice["iceServers"].as_array().into_iter().flatten().map(|s| RTCIceServer {
        urls: match &s["urls"] { Value::Array(a) => a.iter().filter_map(|u| u.as_str().map(String::from)).collect(), u => u.as_str().map(String::from).into_iter().collect() },
        username: s["username"].as_str().unwrap_or("").into(), credential: s["credential"].as_str().unwrap_or("").into(),
    }).collect();
    let c = RTCConfigurationBuilder::new().with_ice_servers(servers).with_ice_transport_policy(RTCIceTransportPolicy::Relay).with_bundle_policy(RTCBundlePolicy::MaxBundle).build();
    let pc = PeerConnectionBuilder::new().with_configuration(c).with_media_engine(m).with_interceptor_registry(reg).with_handler(Arc::new(Handler { id, tx })).with_runtime(Arc::new(TokioRuntime)).with_udp_addrs(vec!["0.0.0.0:0"]).build().await?;
    Ok(Arc::new(pc))
}

/// GStreamer at times leaves the picture's `a=ssrc` out of its offer. A browser then goes by the payload type; the library drops every packet.
/// Gives that payload type when it is so, to be filled in with `named` once the number is known from the first packet.
pub fn nameless(sdp: &str) -> Option<u8> { let v = sdp.split("\r\nm=").find(|p| p.starts_with("video"))?; if v.contains("a=ssrc:") { None } else { v.lines().next()?.split(' ').nth(3)?.parse().ok() } }
pub fn named(sdp: &str, ssrc: u32) -> String {
    let parts: Vec<String> = sdp.split("\r\nm=").map(|p| if p.starts_with("video") && !p.contains("a=ssrc:") { format!("{}\r\na=ssrc:{ssrc} msid:room picture\r\na=ssrc:{ssrc} cname:room", p.trim_end_matches("\r\n")) } else { p.into() }).collect();
    let s = parts.join("\r\nm="); if s.ends_with("\r\n") { s } else { s + "\r\n" }
}
/// GStreamer writes port 0 on every line that shares the first one's connection (`a=bundle-only`); the library at times takes
/// that for a refused line and then drops its packets.
pub fn tidy(sdp: &str) -> String {
    let mut parts: Vec<String> = sdp.split("\r\nm=").map(String::from).collect();
    for p in parts.iter_mut().skip(1) { if p.contains("a=bundle-only") && let Some((kind, rest)) = p.split_once(" 0 ") && kind.len() < 12 { *p = format!("{kind} 9 {}", rest.replace("a=bundle-only\r\n", "")) } }
    parts.join("\r\nm=")
}
#[cfg(test)]
mod tests {
    #[test]
    fn resent_packets_find_their_stream() { let s = "v=0\r\nm=video 9 X 96 97\r\na=rtpmap:97 rtx/90000\r\na=fmtp:97 apt=96\r\n"; assert_eq!(super::resent(s, 7), Some(super::Resent { by: 97, of: 96, ssrc: 7 })); assert_eq!(super::resent(&super::named(s, 7), 7), None); }
    #[test]
    fn a_picture_without_a_number_gets_one() { let s = "v=0\r\nm=video 9 X 96 97\r\na=mid:0\r\nm=audio 9 X 111\r\na=ssrc:5 cname:a\r\n"; assert_eq!(super::nameless(s), Some(96)); let n = super::named(s, 7); assert_eq!(super::nameless(&n), None); assert!(n.contains("a=mid:0\r\na=ssrc:7 msid:room picture\r\na=ssrc:7 cname:room\r\nm=audio") && n.ends_with("cname:a\r\n"), "{n}"); }
    #[test]
    fn bundled_lines_get_a_port() { assert_eq!(super::tidy("v=0\r\nm=video 9 X 96\r\na=mid:0\r\nm=audio 0 X 111\r\na=bundle-only\r\na=mid:1\r\n"), "v=0\r\nm=video 9 X 96\r\na=mid:0\r\nm=audio 9 X 111\r\na=mid:1\r\n"); }
}
