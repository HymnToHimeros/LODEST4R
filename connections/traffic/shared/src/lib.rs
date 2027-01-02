//! What every listener has in common. There is one for each game that can be listened to. They are part of LODEST4R's own program,
//! which starts itself a second time to listen, so the one with the window never needs administrator rights.
//!
//! `hear prepare <game> <folder>` runs without them and fetches what is needed to understand the game.
//! `hear listen <game> <port> <word>` runs with them, after the person said yes to Windows' own prompt. It copies network
//! packets with Windows' packet monitor, which never touches the game or changes a packet, and sends what it
//! understood to LODEST4R on this computer. It goes on while the game runs and ends when LODEST4R closes the line.
//! `hear allow <who>` and `hear forget` give and take back the permission to do that without a prompt each time (see `permit`).
//!
//! How to listen was learned from Irminsul (MIT, Copyright (c) 2025 Erik Gilling), and it uses the same MIT parts.

pub mod mend;
mod permit;
pub mod wire;

pub use permit::{COPY, PLACE, SOMEBODY_ELSE, TASK};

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
    /// The conversation the next packet belongs to begins from its start again.
    fn forget(&mut self, _packet: &[u8]) {}
    /// The whole account is known.
    fn complete(&self) -> bool;
    /// Everything the account holds, in a file format the game's fans share.
    fn file(&self) -> Value;
    /// What can change from one moment to the next: who is playing, savings, stamina, what was pulled. Everything since the start.
    fn live(&self) -> Value;
    /// How well it understands the game, for a report the person can hand on. It must say nothing about who is playing.
    fn notes(&self) -> Value { Value::Null }
}

pub struct Game {
    /// How many bytes this game puts between the header of a piece and the piece itself. None if its reader copes with missing pieces alone.
    pub mend: Option<usize>,
    /// The only ports the game talks on. Nothing else on this computer is looked at.
    pub ports: &'static [u16],
    /// Leaves a `ready.json` in the folder. LODEST4R hands its contents to `start`.
    pub prepare: fn(&Path) -> Result<()>,
    pub start: fn(&[u8]) -> Result<Box<dyn Ear>>,
}

/// Does what the words behind `hear` say, and gives back the number the program ends with.
pub fn run(args: &[String], game: fn(&str) -> Option<Game>, version: &str) -> i32 {
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    let known = |name| game(name).context("There is no such listener");
    let done = match args[..] {
        ["prepare", name, folder] => known(name).and_then(|g| { std::fs::create_dir_all(folder)?; (g.prepare)(Path::new(folder)) }),
        ["listen", name, port, word] => known(name).and_then(|g| listen(&g, port, word)),
        ["allow", who] => permit::allow(who, version),
        ["forget"] => permit::forget(),
        _ => Err(anyhow::anyhow!("LODEST4R starts this by itself.")),
    };
    let Err(e) = done else { return 0 };
    eprintln!("{e:#}");
    if e.is::<permit::SomebodyElse>() { SOMEBODY_ELSE } else { 1 }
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
    let mut mender = game.mend.map(mend::Mender::new);
    let (mut messages, mut told) = (0u64, None::<Instant>);
    line.say(json!({ "state": "listening" }))?;
    while line.open() {
        let packet = packets.next(Duration::from_millis(500))?;
        let mut warn = None;
        if let Some(packet) = packet {
            let now = Instant::now();
            let whole = match &mut mender {
                Some(m) => m.mend(game.ports, &packet, now),
                None => vec![mend::Whole { packet, fresh: false }],
            };
            let mut h = Heard::default();
            for w in &whole {
                if w.fresh { ear.forget(&w.packet); }
                let x = ear.hear(&w.packet);
                if let Some(why) = x.hopeless {
                    bail!("{why}");
                }
                messages += u64::from(x.understood);
                h = Heard { understood: h.understood | x.understood, file: h.file | x.file, live: h.live | x.live, hopeless: None };
            }
            news.file |= h.file;
            news.live |= h.live;
            warn = doubt.think(&h, ear.complete(), now);
        }
        let (file, live) = news.due(ear.complete(), Instant::now());
        if file || live || warn.is_some() {
            let mut row = json!({ "state": if ear.complete() { "on" } else { "listening" } });
            if file { row["file"] = ear.file(); }
            if live { row["live"] = ear.live(); }
            row["text"] = doubt.said.unwrap_or_default().into();
            line.say(row)?;
        }
        // What really happened, for the page to show. Nothing about the account is in it.
        if told.is_none_or(|t| t.elapsed() > Duration::from_secs(5)) {
            told = Some(Instant::now());
            let c = mender.as_ref().map(|m| m.count).unwrap_or_default();
            line.say(json!({ "path": { "way": packets.way(), "packets": doubt.packets, "understood": messages, "holes": mender.as_ref().map(|m| m.count.holes), "biggest": c.biggest, "notes": ear.notes() } }))?;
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
const LOST: &str = "The login was heard, but since then nothing the game says can be read. Close the game completely and start it again while LODEST4R is open. This keeps listening.";
const PART: &str = "The game can be read, but the list of everything you own didn't come along. The game sends it only while you enter. What you do from now on is still written down. To get the whole list too, close the game completely and start it again while LODEST4R is open.";

/// Notices when listening doesn't get anywhere, so the person isn't left waiting. It only says what was really seen.
#[derive(Default)]
struct Doubt {
    first: Option<Instant>,
    /// When something could be read last, and when the first time.
    read: Option<Instant>,
    since: Option<Instant>,
    packets: u32,
    said: Option<&'static str>,
}

impl Doubt {
    fn think(&mut self, h: &Heard, complete: bool, now: Instant) -> Option<&'static str> {
        self.packets += 1;
        let first = *self.first.get_or_insert(now);
        if h.understood || h.file || h.live {
            // Reading works again after a long silence: most likely the game was started again.
            if self.said.is_some_and(|t| t != PART) || self.read.is_none() { self.since = Some(now); }
            self.read = Some(now);
        }
        let long = |t: Option<Instant>, s| t.is_some_and(|t| now - t > Duration::from_secs(s));
        let text = match self.read {
            None if self.packets > 30 && long(Some(first), 20) => Some(MISSED),
            Some(t) if long(Some(t), 60) => Some(LOST),
            // Entering the game can take a while, and the list comes only then.
            Some(_) if !complete && long(self.since, 180) => Some(PART),
            _ => None,
        };
        if text == self.said { return None }
        self.said = text;
        Some(text.unwrap_or(""))
    }
}

#[cfg(windows)]
struct Packets(Option<pktmon::Capture>);

#[cfg(windows)]
impl Packets {
    fn new(ports: &[u16]) -> Result<Self> { Self::of(ports, pktmon::filter::TransportProtocol::UDP) }
    fn of(ports: &[u16], kind: pktmon::filter::TransportProtocol) -> Result<Self> {
        use pktmon::filter::PktMonFilter;
        let mut c = pktmon::Capture::new().context("Windows' packet monitor didn't start")?;
        for port in ports {
            c.add_filter(PktMonFilter { name: "LODEST4R".into(), transport_protocol: Some(kind.clone()), port: (*port).into(), ..Default::default() })?;
        }
        c.start().context("Windows' packet monitor didn't start")?;
        Ok(Self(Some(c)))
    }
    fn next(&mut self, wait: Duration) -> Result<Option<Vec<u8>>> {
        use pktmon::PacketPayload::{Ethernet, IP, Unknown};
        Ok(self.0.as_ref().and_then(|c| c.next_packet_timeout(wait).ok()).and_then(|p| match p.payload {
            Ethernet(b) | Unknown(b) => Some(b),
            // Some network adapters, mostly Wi-Fi and VPNs, hand packets on without the outermost layer.
            IP(b) => with_ethernet(&b),
            _ => None,
        }))
    }
    /// Which of Windows' two ways it listens with. Only the older one hands on packets of any size.
    fn way(&self) -> &'static str {
        if self.0.as_ref().is_some_and(|c| c.whole()) { "whole" } else { "cut" }
    }
}

/// Windows goes on watching the ports until somebody tells it to stop.
#[cfg(windows)]
impl Drop for Packets {
    fn drop(&mut self) {
        if let Some(c) = self.0.take() { let _ = c.unload(); }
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
    fn way(&self) -> &'static str { "none" }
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
    fn says_when_nothing_can_be_read_any_more() {
        let (mut d, t) = (Doubt::default(), Instant::now());
        assert_eq!(d.think(&heard(true, false), false, t), None);
        assert_eq!(d.think(&heard(false, false), false, t + Duration::from_secs(50)), None);
        assert_eq!(d.think(&heard(false, false), false, t + Duration::from_secs(61)), Some(LOST));
        assert_eq!(d.think(&heard(true, true), false, t + Duration::from_secs(70)), Some(""));
    }

    #[test]
    fn says_what_is_missing_while_the_rest_can_be_read() {
        let (mut d, t) = (Doubt::default(), Instant::now());
        for s in 0..=180 {
            assert_eq!(d.think(&heard(true, false), false, t + Duration::from_secs(s)), None);
        }
        assert_eq!(d.think(&heard(true, false), false, t + Duration::from_secs(181)), Some(PART));
        assert_eq!(d.think(&heard(true, true), false, t + Duration::from_secs(182)), None);
        // The whole list came after all.
        assert_eq!(d.think(&heard(true, true), true, t + Duration::from_secs(183)), Some(""));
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

    /// Needs administrator rights and the internet. Windows glues the packets of a download into ones far beyond 9000 bytes,
    /// and with its newer way of listening most of them are lost. That is what kept Genshin's bag from arriving.
    #[cfg(windows)]
    #[test]
    #[ignore]
    fn hears_a_whole_download_however_windows_glues_it() {
        let mut p = Packets::of(&[443], pktmon::filter::TransportProtocol::TCP).unwrap();
        assert_eq!(p.way(), "whole");
        std::thread::sleep(Duration::from_secs(1));
        let out = std::process::Command::new("curl.exe").args(["-sL", "-o", "NUL", "-w", "%{size_download}", "https://codeload.github.com/git/git/zip/refs/tags/v2.50.0"]).output().unwrap();
        let size: usize = String::from_utf8_lossy(&out.stdout).parse().unwrap();
        let (mut heard, mut biggest, mut seen) = (0, 0, std::collections::HashSet::new());
        while let Some(b) = p.next(Duration::from_secs(4)).unwrap() {
            // From a server, and each one once, though several parts of Windows show it.
            if b.len() > 54 && b[34..36] == 443u16.to_be_bytes() && seen.insert(b[38..42].to_vec()) { heard += b.len() - 54; }
            biggest = biggest.max(b.len());
        }
        println!("downloaded {size}, heard {heard}, biggest packet {biggest}");
        assert!(size > 1_000_000 && heard >= size, "downloaded {size}, heard only {heard}");
    }
}
