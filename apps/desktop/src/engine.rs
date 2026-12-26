//! Lending this computer's connection, on the network threads. The window sends commands and draws what comes back.
use std::sync::{Arc, atomic::Ordering::Relaxed};
use std::time::Duration;

use tokio::sync::{mpsc, watch};

use crate::net;
use crate::tunnel::{self, State, Traffic};

#[derive(Debug)]
pub enum Cmd { Lend(String), Stop }
#[derive(Debug)]
pub enum Event { Lend { room: String, state: State }, Traffic { down: u64, up: u64, open: u32 } }

pub fn start() -> (mpsc::UnboundedSender<Cmd>, mpsc::UnboundedReceiver<Event>) {
    let (cmd_tx, cmd_rx) = mpsc::unbounded_channel(); let (ev_tx, ev_rx) = mpsc::unbounded_channel();
    net::net().rt.spawn(run(cmd_rx, ev_tx)); (cmd_tx, ev_rx)
}

struct Lent { stop: watch::Sender<bool>, traffic: Arc<Traffic>, task: tokio::task::JoinHandle<()> }
impl Lent {
    async fn end(mut self) {
        let _ = self.stop.send(true);
        // It says goodbye first, so the room goes back to Tor at once.
        if tokio::time::timeout(Duration::from_secs(2), &mut self.task).await.is_err() { self.task.abort() }
    }
}

async fn run(mut cmds: mpsc::UnboundedReceiver<Cmd>, ev: mpsc::UnboundedSender<Event>) {
    let mut lent: Option<Lent> = None; let mut tick = tokio::time::interval(Duration::from_secs(1));
    loop {
        tokio::select! {
            _ = tick.tick() => if let Some(l) = &lent { let _ = ev.send(Event::Traffic { down: l.traffic.down.load(Relaxed), up: l.traffic.up.load(Relaxed), open: l.traffic.open.load(Relaxed) }); },
            c = cmds.recv() => {
                if let Some(l) = lent.take() { l.end().await }  // one room at a time
                match c {
                    None => return,
                    Some(Cmd::Stop) => {}
                    Some(Cmd::Lend(room)) => {
                        let (stop, rx) = watch::channel(false); let traffic = Arc::new(Traffic::default()); let (ev, t2) = (ev.clone(), traffic.clone());
                        lent = Some(Lent { stop, traffic, task: tokio::spawn(lend(room, rx, t2, ev)) });
                    }
                }
            }
        }
    }
}

/// With a token of this sign-in. One that is no longer good (a new password was set in this very app) is asked for again, once.
async fn lend(room: String, stop: watch::Receiver<bool>, traffic: Arc<Traffic>, ev: mpsc::UnboundedSender<Event>) {
    let tell = |state| { let _ = ev.send(Event::Lend { room: room.clone(), state }); };
    for anew in [false, true] {
        let Some(token) = net::tunnel_token(anew).await else { return tell(State::Ended("signed_out".into())) };
        if *stop.borrow() { return }
        let bad = Arc::new(std::sync::atomic::AtomicBool::new(false));
        tunnel::lend(net::api_url(), token, room.clone(), stop.clone(), traffic.clone(), { let (ev, room, bad) = (ev.clone(), room.clone(), bad.clone()); move |state| {
            if !anew && matches!(&state, State::Ended(w) if w == "signed_out") { bad.store(true, Relaxed); return }
            let _ = ev.send(Event::Lend { room: room.clone(), state });
        } }).await;
        if !bad.load(Relaxed) || *stop.borrow() { return }
    }
}
