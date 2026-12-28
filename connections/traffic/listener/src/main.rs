#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! A small program of its own, so that LODEST4R itself never needs administrator rights.
//!
//! `prepare <folder>` runs without them. It fetches the game's word list and the keys for reading its traffic.
//! `listen <port> <word>` runs with them, after the person said yes to Windows' own prompt. It copies network
//! packets with Windows' packet monitor, which never touches the game or changes a packet, and sends what it
//! understood to LODEST4R on this computer. It ends when LODEST4R closes the line.
//!
//! How to listen was learned from Irminsul (MIT, Copyright (c) 2025 Erik Gilling), and it uses the same MIT parts.

mod good;

use std::{
    collections::HashMap,
    fs,
    io::{BufReader, Read, Write},
    net::TcpStream,
    path::Path,
    time::Duration,
};

use anime_game_data::AnimeGameData;
use anyhow::{Context, Result, bail};
use base64::prelude::*;
use serde_json::{Value, json};

const KEYS: &str = "https://raw.githubusercontent.com/konkers/irminsul/main/keys/gi.json";

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    let done = match args[..] {
        ["prepare", folder] => prepare(Path::new(folder)),
        ["listen", port, word] => listen(port, word),
        _ => Err(anyhow::anyhow!("LODEST4R starts this program by itself.")),
    };
    if let Err(e) = done {
        eprintln!("{e:#}");
        std::process::exit(1);
    }
}

/// Fetches what is needed to understand the game, unless it is already here and current.
#[tokio::main(flavor = "current_thread")]
async fn prepare(folder: &Path) -> Result<()> {
    fs::create_dir_all(folder)?;
    let words = folder.join("words.json");
    let mut data = AnimeGameData::new_with_cache(&words);
    if let Err(e) = data.update().await {
        // An older list still knows nearly everything.
        if !data.has_data() {
            return Err(e.context("The game's word list couldn't be fetched"));
        }
    }
    let kept = folder.join("keys.json");
    let keys = match fetch_keys().await {
        Ok(k) => { fs::write(&kept, &k)?; k }
        Err(e) => fs::read_to_string(&kept).map_err(|_| e)?,
    };
    let words: Value = serde_json::from_slice(&fs::read(&words)?)?;
    fs::write(folder.join("ready.json"), json!({ "words": words, "keys": serde_json::from_str::<Value>(&keys)? }).to_string())?;
    Ok(())
}

async fn fetch_keys() -> Result<String> {
    let text = reqwest::get(KEYS).await?.error_for_status()?.text().await?;
    serde_json::from_str::<HashMap<u16, String>>(&text).context("The keys look different than expected")?;
    Ok(text)
}

#[derive(serde::Deserialize)]
struct Ready {
    words: Value,
    keys: HashMap<u16, String>,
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

fn listen(port: &str, word: &str) -> Result<()> {
    let mut stream = TcpStream::connect(("127.0.0.1", port.parse()?))?;
    writeln!(stream, "{word}")?;
    let mut from = BufReader::new(stream.try_clone()?);
    let mut size = [0; 8];
    from.read_exact(&mut size)?;
    let size = u64::from_le_bytes(size) as usize;
    if size > 200_000_000 {
        bail!("Too much to read");
    }
    let mut text = vec![0; size];
    from.read_exact(&mut text)?;
    stream.set_read_timeout(Some(Duration::from_millis(1)))?;
    let mut line = Line(stream);
    let done = hear(&text, &mut line);
    if let Err(e) = &done {
        let _ = line.say(json!({ "state": "failed", "text": format!("{e:#}") }));
    }
    done
}

fn hear(ready: &[u8], line: &mut Line) -> Result<()> {
    let ready: Ready = serde_json::from_slice(ready)?;
    let words = AnimeGameData::new_from_reader(ready.words.to_string().as_bytes())?;
    let keys = ready.keys.iter().map(|(k, v)| Ok((*k, BASE64_STANDARD.decode(v)?))).collect::<Result<HashMap<_, _>>>()?;
    let mut account = good::Account::new(words);
    let mut sniffer = auto_artifactarium::GameSniffer::new().set_initial_keys(keys);
    let mut packets = Packets::new()?;
    line.say(json!({ "state": "listening" }))?;
    while line.open() {
        let Some(packet) = packets.next(Duration::from_millis(500))? else { continue };
        let Some(auto_artifactarium::GamePacket::Commands(commands)) = sniffer.receive_packet(packet) else { continue };
        let mut new = false;
        for c in &commands {
            new |= account.take(c);
        }
        if new {
            line.say(json!({ "state": if account.complete() { "done" } else { "listening" }, "data": account.export() }))?;
        }
    }
    Ok(())
}

#[cfg(windows)]
struct Packets(pktmon::Capture);

#[cfg(windows)]
impl Packets {
    fn new() -> Result<Self> {
        use pktmon::filter::{PktMonFilter, TransportProtocol};
        let mut c = pktmon::Capture::new().context("Windows' packet monitor didn't start")?;
        // The only two ports the game talks on. Nothing else on this computer is looked at.
        for port in [22101u16, 22102] {
            c.add_filter(PktMonFilter { name: "LODEST4R".into(), transport_protocol: Some(TransportProtocol::UDP), port: port.into(), ..Default::default() })?;
        }
        c.start().context("Windows' packet monitor didn't start")?;
        Ok(Self(c))
    }
    fn next(&mut self, wait: Duration) -> Result<Option<Vec<u8>>> {
        Ok(self.0.next_packet_timeout(wait).ok().map(|p| p.payload.to_vec().clone()))
    }
}

#[cfg(not(windows))]
struct Packets;

#[cfg(not(windows))]
impl Packets {
    fn new() -> Result<Self> {
        bail!("Listening only works on Windows")
    }
    fn next(&mut self, _: Duration) -> Result<Option<Vec<u8>>> {
        Ok(None)
    }
}
