#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! Listens while Honkai: Star Rail runs. Everything around it is in `connections/traffic/shared`.

mod account;
mod words;

use std::{path::Path, time::{SystemTime, UNIX_EPOCH}};

use account::Account;
use anyhow::Result;
use lodest4r_ear::{Ear, Game, Heard, fetch};
use reliquary::network::{GameCommandError, GamePacket, GameSniffer};
use serde_json::{Value, json};
use words::Words;

/// The version of the game whose messages this can read.
const READS: &str = "4.8";
/// The game's own tables, as fans publish them. Only four small ones are needed.
const TABLES: &str = "https://raw.githubusercontent.com/DimbreathBot/TurnBasedGameData/main/ExcelOutput";
/// The names. Only the version that is live, never a test version.
const NAMES: &str = "https://static.nanoka.cc";

fn main() {
    lodest4r_ear::run(Game { mend: Some(0), ports: &[23301, 23302], prepare, start });
}

fn prepare(folder: &Path) -> Result<()> {
    let ready = folder.join("ready.json");
    match gather() {
        Ok(v) => std::fs::write(ready, v.to_string())?,
        // An older list still knows nearly everything.
        Err(_) if ready.exists() => {}
        Err(e) => return Err(e.context("The game's word list couldn't be fetched")),
    }
    Ok(())
}

fn gather() -> Result<Value> {
    let read = |url: String| -> Result<Value> { Ok(serde_json::from_str(&fetch(&url)?)?) };
    let table = |name: &str| read(format!("{TABLES}/{name}.json"));
    let live = read(format!("{NAMES}/manifest.json"))?["hsr"]["live"].as_str().unwrap_or_default().to_string();
    if live.is_empty() || !live.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-') {
        anyhow::bail!("Nanoka doesn't say which version of the game is live");
    }
    let names = |path: &str| read(format!("{NAMES}/hsr/{live}/{path}.json"));
    let v = json!({
        "relics": table("RelicConfig")?, "mains": table("RelicMainAffixConfig")?, "subs": table("RelicSubAffixConfig")?, "paths": table("MultiplePathAvatarConfig")?,
        "sets": names("relicset")?, "cones": names("lightcone")?, "people": names("character")?, "items": names("en/item")?,
    });
    // Slimmed down, and proof that everything looks as expected.
    Ok(serde_json::to_value(Words::read(v)?)?)
}

struct Listener {
    sniffer: GameSniffer,
    account: Account,
}

fn start(ready: &[u8]) -> Result<Box<dyn Ear>> {
    Ok(Box::new(Listener { sniffer: GameSniffer::new(), account: Account::new(serde_json::from_slice(ready)?) }))
}

impl Ear for Listener {
    fn hear(&mut self, packet: &[u8]) -> Heard {
        let mut h = Heard::default();
        let Ok(packets) = self.sniffer.receive_packet(packet.to_vec()) else { return h };
        let now = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or_default();
        for p in packets {
            let GamePacket::Commands { result, .. } = p else { continue };
            match result {
                Ok(c) => {
                    h.understood = true;
                    match self.account.take(&c, now) {
                        Ok(x) => { h.file |= x.file; h.live |= x.live; }
                        // Once the account was read, one odd message is no reason to stop.
                        Err(()) if self.account.complete() => {}
                        Err(()) => h.hopeless = Some(too_new()),
                    }
                }
                Err(GameCommandError::DecryptionKeyMissing) => h.hopeless = Some(too_new()),
                Err(_) => {}
            }
        }
        h
    }
    fn complete(&self) -> bool { self.account.complete() }
    fn file(&self) -> Value { self.account.export() }
    fn live(&self) -> Value { self.account.live() }
}

fn too_new() -> String {
    format!("This version of LODEST4R can read the traffic of Star Rail {READS}. Your game seems to be a different version, so this needs an update of LODEST4R. Everything else keeps working, and a file from Reliquary Archiver does the same job.")
}
