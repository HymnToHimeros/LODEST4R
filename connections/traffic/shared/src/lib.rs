//! What every listener has in common. A listener is a small program of its own, one for each game that has one,
//! so LODEST4R itself never needs administrator rights and an update of one game can't break another.
//!
//! `prepare <folder>` runs without them and fetches what is needed to understand the game.
//! `listen <port> <word>` runs with them, after the person said yes to Windows' own prompt. It copies network
//! packets with Windows' packet monitor, which never touches the game or changes a packet, and sends what it
//! understood to LODEST4R on this computer. It ends when LODEST4R closes the line.
//!
//! How to listen was learned from Irminsul (MIT, Copyright (c) 2025 Erik Gilling), and it uses the same MIT parts.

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
    /// Everything known so far, if this packet added to it.
    pub found: Option<Value>,
    /// Nothing more is needed.
    pub complete: bool,
    /// Why it will never work this way, in plain words.
    pub hopeless: Option<String>,
}

/// One game's part.
pub trait Ear {
    /// Takes one packet, starting with its Ethernet header.
    fn hear(&mut self, packet: &[u8]) -> Heard;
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
        _ => Err(anyhow::anyhow!("LODEST4R starts this program by itself.")),
    };
    if let Err(e) = done {
        eprintln!("{e:#}");
        std::process::exit(1);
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

fn hear(game: &Game, ready: &[u8], line: &mut Line) -> Result<()> {
    let mut ear = (game.start)(ready)?;
    let mut packets = Packets::new(game.ports)?;
    let mut doubt = Doubt::default();
    line.say(json!({ "state": "listening" }))?;
    while line.open() {
        let Some(packet) = packets.next(Duration::from_millis(500))? else { continue };
        let h = ear.hear(&packet);
        if let Some(why) = h.hopeless {
            bail!("{why}");
        }
        if let Some(found) = &h.found {
            line.say(json!({ "state": if h.complete { "done" } else { "listening" }, "data": found }))?;
        }
        if h.complete {
            // LODEST4R hangs up once it has read the last row.
            continue;
        }
        if let Some(text) = doubt.think(&h, Instant::now()) {
            line.say(json!({ "state": "listening", "text": text }))?;
        }
    }
    Ok(())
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
    fn think(&mut self, h: &Heard, now: Instant) -> Option<&'static str> {
        self.packets += 1;
        let first = *self.first.get_or_insert(now);
        if h.found.is_some() || (h.understood && self.last.is_none()) {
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

    fn heard(understood: bool, found: bool) -> Heard {
        Heard { understood, found: found.then(|| json!({})), ..Default::default() }
    }

    #[test]
    fn says_when_the_login_was_missed_and_only_once() {
        let (mut d, t) = (Doubt::default(), Instant::now());
        for s in 0..20 {
            assert_eq!(d.think(&heard(false, false), t + Duration::from_secs(s)), None);
        }
        let said: Vec<_> = (20..60).filter_map(|s| d.think(&heard(false, false), t + Duration::from_secs(s))).collect();
        assert_eq!(said, [MISSED]);
        // The game was started again: the message goes away.
        assert_eq!(d.think(&heard(true, false), t + Duration::from_secs(61)), Some(""));
    }

    #[test]
    fn says_when_something_got_lost_after_the_login() {
        let (mut d, t) = (Doubt::default(), Instant::now());
        assert_eq!(d.think(&heard(true, false), t), None);
        assert_eq!(d.think(&heard(false, false), t + Duration::from_secs(50)), None);
        assert_eq!(d.think(&heard(false, false), t + Duration::from_secs(61)), Some(LOST));
        assert_eq!(d.think(&heard(true, true), t + Duration::from_secs(70)), Some(""));
    }

    #[test]
    fn adds_the_missing_layer() {
        assert_eq!(with_ethernet(&[0x45, 1]).unwrap()[12..], [8, 0, 0x45, 1]);
        assert_eq!(with_ethernet(&[0x60]).unwrap()[12..], [0x86, 0xdd, 0x60]);
        assert!(with_ethernet(&[0]).is_none());
    }
}
