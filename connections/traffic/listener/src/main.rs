#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! Listens while Genshin Impact runs. Everything around it is in `../shared`.

mod good;
mod live;

use std::{collections::HashMap, fs, path::Path, time::{SystemTime, UNIX_EPOCH}};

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

/// The same tables the word list comes from. They also say how many stars a character has.
const PEOPLE: &str = "https://gitlab.com/Dimbreath/animegamedata2/-/raw/HEAD/ExcelBinOutput/AvatarExcelConfigData.json";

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
    let kept = folder.join("stars.json");
    // Without them listening works all the same.
    let stars = match fetch_stars().await {
        Ok(s) => { let s = serde_json::to_string(&s)?; fs::write(&kept, &s)?; s }
        Err(_) => fs::read_to_string(&kept).unwrap_or_else(|_| "{}".into()),
    };
    let words: Value = serde_json::from_slice(&fs::read(&words)?)?;
    fs::write(folder.join("ready.json"), json!({ "words": words, "keys": serde_json::from_str::<Value>(&keys)?, "stars": serde_json::from_str::<Value>(&stars)? }).to_string())?;
    Ok(())
}

async fn fetch_keys() -> Result<String> {
    let text = reqwest::get(KEYS).await?.error_for_status()?.text().await?;
    serde_json::from_str::<HashMap<u16, String>>(&text).context("The keys look different than expected")?;
    Ok(text)
}

async fn fetch_stars() -> Result<HashMap<u32, u32>> {
    #[derive(serde::Deserialize)]
    #[serde(rename_all = "camelCase")]
    struct Row { id: u32, quality_type: Option<String> }
    let rows: Vec<Row> = reqwest::get(PEOPLE).await?.error_for_status()?.json().await?;
    Ok(rows.into_iter().filter_map(|r| Some((r.id, if r.quality_type?.starts_with("QUALITY_ORANGE") { 5 } else { 4 }))).collect())
}

#[derive(serde::Deserialize)]
struct Ready {
    words: Value,
    keys: HashMap<u16, String>,
    #[serde(default)]
    stars: HashMap<u32, u32>,
}

struct Listener {
    sniffer: GameSniffer,
    account: good::Account,
}

fn start(ready: &[u8]) -> Result<Box<dyn Ear>> {
    let ready: Ready = serde_json::from_slice(ready)?;
    let words = AnimeGameData::new_from_reader(ready.words.to_string().as_bytes())?;
    let keys = ready.keys.iter().map(|(k, v)| Ok((*k, BASE64_STANDARD.decode(v)?))).collect::<Result<HashMap<_, _>>>()?;
    Ok(Box::new(Listener { sniffer: GameSniffer::new().set_initial_keys(keys), account: good::Account::new(words, ready.stars) }))
}

impl Ear for Listener {
    fn hear(&mut self, packet: &[u8]) -> Heard {
        let mut h = Heard::default();
        let Some(GamePacket::Commands(commands)) = self.sniffer.receive_packet(packet.to_vec()) else { return h };
        let now = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or_default();
        for c in &commands {
            let x = self.account.take(c, now);
            h = Heard { understood: true, file: h.file | x.file, live: h.live | x.live, hopeless: None };
        }
        h
    }
    fn complete(&self) -> bool { self.account.complete() }
    fn file(&self) -> Value { self.account.export() }
    fn live(&self) -> Value { self.account.live() }
}
