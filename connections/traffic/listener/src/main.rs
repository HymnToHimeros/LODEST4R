#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! Listens while Genshin Impact logs in. Everything around it is in `../shared`.

mod good;

use std::{collections::HashMap, fs, path::Path};

use anime_game_data::AnimeGameData;
use anyhow::{Context, Result};
use auto_artifactarium::{GamePacket, GameSniffer};
use base64::prelude::*;
use lodest4r_ear::{Ear, Game, Heard};
use serde_json::{Value, json};

const KEYS: &str = "https://raw.githubusercontent.com/konkers/irminsul/main/keys/gi.json";

fn main() {
    lodest4r_ear::run(Game { ports: &[22101, 22102], prepare, start });
}

/// Fetches the game's word list and the keys for reading its traffic, unless they are already here and current.
#[tokio::main(flavor = "current_thread")]
async fn prepare(folder: &Path) -> Result<()> {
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

struct Listener {
    sniffer: GameSniffer,
    account: good::Account,
}

fn start(ready: &[u8]) -> Result<Box<dyn Ear>> {
    let ready: Ready = serde_json::from_slice(ready)?;
    let words = AnimeGameData::new_from_reader(ready.words.to_string().as_bytes())?;
    let keys = ready.keys.iter().map(|(k, v)| Ok((*k, BASE64_STANDARD.decode(v)?))).collect::<Result<HashMap<_, _>>>()?;
    Ok(Box::new(Listener { sniffer: GameSniffer::new().set_initial_keys(keys), account: good::Account::new(words) }))
}

impl Ear for Listener {
    fn hear(&mut self, packet: &[u8]) -> Heard {
        let Some(GamePacket::Commands(commands)) = self.sniffer.receive_packet(packet.to_vec()) else { return Heard::default() };
        let mut new = false;
        for c in &commands {
            new |= self.account.take(c);
        }
        Heard { understood: !commands.is_empty(), found: new.then(|| self.account.export()), complete: new && self.account.complete(), hopeless: None }
    }
}
