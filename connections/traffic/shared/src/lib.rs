//! What every listener has in common. A listener is a small program of its own, one for each game that has one,
//! so LODEST4R itself never needs administrator rights and an update of one game can't break another.
//!
//! `prepare <folder>` runs without them and fetches what is needed to understand the game.
//! `listen <port> <word>` runs with them, after the person said yes to Windows' own prompt. It copies network
//! packets with Windows' packet monitor, which never touches the game or changes a packet, and sends what it
//! understood to LODEST4R on this computer. It goes on while the game runs and ends when LODEST4R closes the line.
//! `allow <who>` and `forget` give and take back the permission to do that without a prompt each time (see `permit`).
//!
//! How to listen was learned from Irminsul (MIT, Copyright (c) 2025 Erik Gilling), and it uses the same MIT parts.

mod permit;
pub mod wire;

use std::{
    io::{BufReader, Read, Write},
    net::TcpStream,
    path::Path,
    time::{Duration, Instant},
};

use anyhow::{Context, Result, bail};
use serde_json::{Value, json};

/// What one packet told.
#[derive(Default)]
pub struct Heard {
    /// Something in it could be read, wanted or not.
    pub understood: bool,
    /// The account's things changed, so `file` says something new.
    pub file: bool,
    /// The small numbers changed, so `live` says something new.
    pub live: bool,
    /// Why it will never work this way, in plain words.
    pub hopeless: Option<String>,
}

/// One game's part.
pub trait Ear {
    /// Takes one packet, starting with its Ethernet header.
    fn hear(&mut self, packet: &[u8]) -> Heard;
    /// The whole account is known.
    fn complete(&self) -> bool;
    /// Everything the account holds, in a file format the game's fans share.
    fn file(&self) -> Value;
    /// What can change from one moment to the next: who is playing, savings, stamina, what was pulled. Everything since the start.
    fn live(&self) -> Value;
}

pub struct Game {
    /// The only ports the game talks on. Nothing else on this computer is looked at.
    pub ports: &'static [u16],
    /// Leaves a `ready.json` in the folder. LODEST4R hands its contents to `start`.
    pub prepare: fn(&Path) -> Result<()>,
    pub start: fn(&[u8]) -> Result<Box<dyn Ear>>,
}

pub fn run(game: Game) {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    let done = match args[..] {
        ["prepare", folder] => std::fs::create_dir_all(folder).map_err(Into::into).and_then(|()| (game.prepare)(Path::new(folder))),
        ["listen", port, word] => listen(&game, port, word),
        ["allow", who] => permit::allow(who),
        ["forget"] => permit::forget(),
        _ => Err(anyhow::anyhow!("LODEST4R starts this program by itself.")),
    };
    if let Err(e) = done {
        eprintln!("{e:#}");
        std::process::exit(if e.is::<permit::SomebodyElse>() { permit::SOMEBODY_ELSE } else { 1 });
    }
}

/// A public file, as text.
pub fn fetch(url: &str) -> Result<String> {
    let web = reqwest::blocking::Client::builder().timeout(Duration::from_secs(60)).build()?;
    let host = url.split('/').nth(2).unwrap_or(url).to_string();
    (|| web.get(url).send()?.error_for_status()?.text())().with_context(|| format!("{host} didn't answer"))
}

/// The line to LODEST4R. Every message is one row of JSON.
struct Line(TcpStream);

impl Line {
    fn say(&mut self, v: Value) -> Result<()> {
        writeln!(self.0, "{v}")?;
        Ok(())
    }
    /// LODEST4R never sends anything after the start, so any answer but "nothing yet" means it hung up.
    fn open(&mut self) -> bool {
        matches!(self.0.read(&mut [0; 1]), Err(e) if matches!(e.kind(), std::io::ErrorKind::WouldBlock | std::io::ErrorKind::TimedOut))
    }
}

fn listen(game: &Game, port: &str, word: &str) -> Result<()> {
    let mut stream = TcpStream::connect(("127.0.0.1", port.parse()?))?;
    writeln!(stream, "{word}")?;
    let mut from = BufReader::new(stream.try_clone()?);
    let mut size = [0; 8];
    from.read_exact(&mut size)?;
    let size = u64::from_le_bytes(size) as usize;
    if size > 200_000_000 {
        bail!("Too much to read");
    }
    let mut ready = vec![0; size];
    from.read_exact(&mut ready)?;
    stream.set_read_timeout(Some(Duration::from_millis(1)))?;
    let mut line = Line(stream);
    let done = hear(game, &ready, &mut line);
    if let Err(e) = &done {
        let _ = line.say(json!({ "state": "failed", "text": format!("{e:#}") }));
    }
    done
}

/// How long to gather small changes before telling them, and how long for the whole account, which is big.
const SMALL: Duration = Duration::from_secs(2);
const BIG: Duration = Duration::from_secs(30);

fn hear(game: &Game, ready: &[u8], line: &mut Line) -> Result<()> {
    let mut ear = (game.start)(ready)?;
    let mut packets = Packets::new(game.ports)?;
    let mut doubt = Doubt::default();
    let mut news = News::default();
    line.say(json!({ "state": "listening" }))?;
    while line.open() {
        let packet = packets.next(Duration::from_millis(500))?;
        let mut warn = None;
        if let Some(packet) = packet {
            let h = ear.hear(&packet);
            if let Some(why) = h.hopeless {
                bail!("{why}");
            }
            news.file |= h.file;
            news.live |= h.live;
            warn = doubt.think(&h, ear.complete(), Instant::now());
        }
        let (file, live) = news.due(ear.complete(), Instant::now());
        if file || live || warn.is_some() {
            let mut row = json!({ "state": if ear.complete() { "on" } else { "listening" } });
            if file { row["file"] = ear.file(); }
            if live { row["live"] = ear.live(); }
            row["text"] = doubt.said.unwrap_or_default().into();
            line.say(row)?;
        }
    }
    Ok(())
}

/// What wasn't told yet. Changes come in bursts, and telling each one would only cost the game time.
#[derive(Default)]
struct News {
    file: bool,
    live: bool,
    file_at: Option<Instant>,
    live_at: Option<Instant>,
}

impl News {
    /// Which of the two to tell now.
    fn due(&mut self, complete: bool, now: Instant) -> (bool, bool) {
        let after = |at: Option<Instant>, wait| at.is_none_or(|t| now - t >= wait);
        // Half an account is no use to anybody.
        let file = self.file && complete && after(self.file_at, BIG);
        let live = self.live && after(self.live_at, SMALL);
        if file { (self.file, self.file_at) = (false, Some(now)); }
        if live { (self.live, self.live_at) = (false, Some(now)); }
        (file, live)
    }
}

const MISSED: &str = "The game is talking, but its login was missed, and without that nothing can be read. Close the game completely and start it again. This keeps listening.";
const LOST: &str = "The login was heard, but a piece after it got lost on the way. Close the game completely and start it again. If it happens every time: in Windows' Device Manager, open your network adapter, choose Advanced, and switch off everything called \"Recv Segment Coalescing\" or \"UDP Receive Segment Coalescing\" while you do this.";

/// Notices when listening can't work any more, so the person isn't left waiting. The game sends its packets in a fixed
/// order, so after one lost piece nothing behind it can be read, although packets keep coming.
#[derive(Default)]
struct Doubt {
    first: Option<Instant>,
    /// When something useful last came.
    last: Option<Instant>,
    packets: u32,
    said: Option<&'static str>,
}

impl Doubt {
    fn think(&mut self, h: &Heard, complete: bool, now: Instant) -> Option<&'static str> {
        self.packets += 1;
        let first = *self.first.get_or_insert(now);
        // Once everything came, the game talks about other things most of the time, and being able to read them is enough.
        if h.file || h.live || (h.understood && (complete || self.last.is_none())) {
            self.last = Some(now);
            // Whatever was wrong is over.
            return self.said.take().map(|_| "");
        }
        let text = match self.last {
            None if self.packets > 30 && now - first > Duration::from_secs(20) => MISSED,
            Some(last) if now - last > Duration::from_secs(60) => LOST,
            _ => return None,
        };
        (self.said.replace(text) != Some(text)).then_some(text)
    }
}

#[cfg(windows)]
struct Packets(pktmon::Capture);

#[cfg(windows)]
impl Packets {
    fn new(ports: &[u16]) -> Result<Self> {
        use pktmon::filter::{PktMonFilter, TransportProtocol};
        let mut c = pktmon::Capture::new().context("Windows' packet monitor didn't start")?;
        for port in ports {
            c.add_filter(PktMonFilter { name: "LODEST4R".into(), transport_protocol: Some(TransportProtocol::UDP), port: (*port).into(), ..Default::default() })?;
        }
        c.start().context("Windows' packet monitor didn't start")?;
        Ok(Self(c))
    }
    fn next(&mut self, wait: Duration) -> Result<Option<Vec<u8>>> {
        use pktmon::PacketPayload::{Ethernet, IP, Unknown};
        Ok(self.0.next_packet_timeout(wait).ok().and_then(|p| match p.payload {
            Ethernet(b) | Unknown(b) => Some(b),
            // Some network adapters, mostly Wi-Fi and VPNs, hand packets on without the outermost layer.
            IP(b) => with_ethernet(&b),
            _ => None,
        }))
    }
}

/// Puts the layer in front that the readers expect.
#[cfg_attr(not(windows), allow(dead_code))]
fn with_ethernet(ip: &[u8]) -> Option<Vec<u8>> {
    let kind: [u8; 2] = match ip.first()? >> 4 {
        4 => [0x08, 0x00],
        6 => [0x86, 0xdd],
        _ => return None,
    };
    Some([&[0; 12][..], &kind, ip].concat())
}

#[cfg(not(windows))]
struct Packets;

#[cfg(not(windows))]
impl Packets {
    fn new(_: &[u16]) -> Result<Self> {
        bail!("Listening only works on Windows")
    }
    fn next(&mut self, _: Duration) -> Result<Option<Vec<u8>>> {
        Ok(None)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn heard(understood: bool, live: bool) -> Heard {
        Heard { understood, live, ..Default::default() }
    }

    #[test]
    fn says_when_the_login_was_missed_and_only_once() {
        let (mut d, t) = (Doubt::default(), Instant::now());
        for s in 0..20 {
            assert_eq!(d.think(&heard(false, false), false, t + Duration::from_secs(s)), None);
        }
        let said: Vec<_> = (20..60).filter_map(|s| d.think(&heard(false, false), false, t + Duration::from_secs(s))).collect();
        assert_eq!(said, [MISSED]);
        // The game was started again: the message goes away.
        assert_eq!(d.think(&heard(true, false), false, t + Duration::from_secs(61)), Some(""));
    }

    #[test]
    fn says_when_something_got_lost_after_the_login() {
        let (mut d, t) = (Doubt::default(), Instant::now());
        assert_eq!(d.think(&heard(true, false), false, t), None);
        assert_eq!(d.think(&heard(true, false), false, t + Duration::from_secs(50)), None);
        assert_eq!(d.think(&heard(true, false), false, t + Duration::from_secs(61)), Some(LOST));
        assert_eq!(d.think(&heard(true, true), false, t + Duration::from_secs(70)), Some(""));
    }

    #[test]
    fn a_quiet_hour_after_everything_came_is_no_trouble() {
        let (mut d, t) = (Doubt::default(), Instant::now());
        for m in 0..60 {
            assert_eq!(d.think(&heard(true, false), true, t + Duration::from_secs(m * 60)), None);
        }
        assert_eq!(d.think(&heard(false, false), true, t + Duration::from_secs(59 * 60 + 61)), Some(LOST));
    }

    #[test]
    fn tells_changes_together_and_the_whole_account_rarely() {
        let (mut n, t) = (News::default(), Instant::now());
        (n.file, n.live) = (true, true);
        assert_eq!(n.due(false, t), (false, true));
        assert_eq!(n.due(true, t), (true, false));
        (n.file, n.live) = (true, true);
        assert_eq!(n.due(true, t + Duration::from_secs(1)), (false, false));
        assert_eq!(n.due(true, t + Duration::from_secs(2)), (false, true));
        assert_eq!(n.due(true, t + BIG), (true, false));
        assert_eq!(n.due(true, t + BIG + BIG), (false, false));
    }

    #[test]
    fn adds_the_missing_layer() {
        assert_eq!(with_ethernet(&[0x45, 1]).unwrap()[12..], [8, 0, 0x45, 1]);
        assert_eq!(with_ethernet(&[0x60]).unwrap()[12..], [0x86, 0xdd, 0x60]);
        assert!(with_ethernet(&[0]).is_none());
    }
}
