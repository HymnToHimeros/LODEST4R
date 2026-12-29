//! Listens while Genshin Impact runs. Everything around it is in `../shared`.

mod good;
mod live;

use std::{collections::HashMap, fs, path::Path, time::{Duration, Instant, SystemTime, UNIX_EPOCH}};

use anime_game_data::AnimeGameData;
use anyhow::{Context, Result};
use auto_artifactarium::{GamePacket, GameSniffer};
use base64::prelude::*;
use lodest4r_ear::{Ear, Game, Heard, mend::{talk_of, udp}};
use serde_json::{Value, json};

const KEYS: &str = "https://raw.githubusercontent.com/konkers/irminsul/main/keys/gi.json";

const PORTS: [u16; 2] = [22101, 22102];

pub const GAME: Game = Game { mend: Some(4), ports: &PORTS, prepare, start };

/// The same tables the word list comes from. They also say how many stars a character has.
const PEOPLE: &str = "https://gitlab.com/Dimbreath/animegamedata2/-/raw/HEAD/ExcelBinOutput/AvatarExcelConfigData.json";

/// Fetches the game's word list and the keys for reading its traffic, unless they are already here and current.
#[tokio::main(flavor = "current_thread")]
async fn prepare(folder: &Path) -> Result<()> {
    // The stars come first: the word list is so big that the website may answer nothing more for a moment after it.
    let stars = again(fetch_stars).await;
    let words = folder.join("words.json");
    let mut data = AnimeGameData::new_with_cache(&words);
    let mut got = data.update().await;
    if got.is_err() && !data.has_data() {
        tokio::time::sleep(Duration::from_secs(60)).await;
        got = data.update().await;
    }
    if let Err(e) = got {
        // An older list still knows nearly everything.
        if !data.has_data() {
            return Err(e.context("The game's word list couldn't be fetched"));
        }
    }
    let kept = folder.join("keys.json");
    let keys = match again(fetch_keys).await {
        Ok(k) => { fs::write(&kept, &k)?; k }
        Err(e) => fs::read_to_string(&kept).map_err(|_| e)?,
    };
    let kept = folder.join("stars.json");
    // Without them listening works all the same.
    let stars = match stars {
        Ok(s) => { let s = serde_json::to_string(&s)?; fs::write(&kept, &s)?; s }
        Err(_) => fs::read_to_string(&kept).unwrap_or_else(|_| "{}".into()),
    };
    let words: Value = serde_json::from_slice(&fs::read(&words)?)?;
    fs::write(folder.join("ready.json"), json!({ "words": words, "keys": serde_json::from_str::<Value>(&keys)?, "stars": serde_json::from_str::<Value>(&stars)? }).to_string())?;
    Ok(())
}

/// Asks once more, and then once more, if a website is too busy to answer.
async fn again<T, F: Future<Output = Result<T>>>(ask: impl Fn() -> F) -> Result<T> {
    for wait in [2, 10] {
        if let Ok(x) = ask().await { return Ok(x) }
        tokio::time::sleep(Duration::from_secs(wait)).await;
    }
    ask().await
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
    keys: HashMap<u16, Vec<u8>>,
    /// One for each conversation, because the game may open another while the first goes on. The newest is last.
    talks: Vec<(u32, Talk)>,
    account: good::Account,
}

struct Talk {
    sniffer: GameSniffer,
    /// Looking for the key takes the processor a while. If it is never found, looking again for each message would cost the game time.
    tries: u32,
    /// How many answers of the server came in before it was known who signed in, or nothing once that is settled.
    answers: Option<u32>,
}

/// The server's answer to signing in is the first thing it says.
const FIRST: u32 = 5;

fn start(ready: &[u8]) -> Result<Box<dyn Ear>> {
    let ready: Ready = serde_json::from_slice(ready)?;
    let words = AnimeGameData::new_from_reader(ready.words.to_string().as_bytes())?;
    let keys = ready.keys.iter().map(|(k, v)| Ok((*k, BASE64_STANDARD.decode(v)?))).collect::<Result<HashMap<_, _>>>()?;
    Ok(Box::new(Listener { keys, talks: vec![], account: good::Account::new(words, ready.stars) }))
}

/// Whether the server sent it: then it comes from one of the game's ports.
fn from_server(packet: &[u8]) -> bool {
    udp(packet).is_some_and(|(from, _, _)| PORTS.contains(&from))
}

impl Ear for Listener {
    fn hear(&mut self, packet: &[u8]) -> Heard {
        let mut h = Heard::default();
        let Some(talk) = talk_of(packet) else { return h };
        if !self.talks.iter().any(|(t, _)| *t == talk) {
            if self.talks.len() > 3 { self.talks.remove(0); }
            self.talks.push((talk, Talk { sniffer: GameSniffer::new().set_initial_keys(self.keys.clone()), tries: 0, answers: Some(0) }));
        }
        let Some((_, t)) = self.talks.iter_mut().find(|(t, _)| *t == talk) else { return h };
        if t.tries >= 12 { return h }
        let clock = Instant::now();
        let Some(GamePacket::Commands(commands)) = t.sniffer.receive_packet(packet.to_vec()) else { return h };
        if !commands.is_empty() { t.tries = 0; } else if clock.elapsed() > Duration::from_millis(150) { t.tries += 1; }
        let now = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or_default();
        for c in &commands {
            if let Some(n) = t.answers.filter(|_| from_server(packet)) {
                let who = live::signed_in(c.proto_data.get(usize::from(c.header_len)..).unwrap_or_default());
                t.answers = (who.is_none() && n < FIRST).then_some(n + 1);
                match who.flatten() {
                    Some(uid) => { self.account.sign_in(uid); h.live = true; }
                    // Somebody signed in, but it isn't known who. What this very login has brought already stays.
                    None if t.answers.is_none() => { self.account.nobody(); h.live = true; }
                    None => {}
                }
            }
            let x = self.account.take(c, now);
            h = Heard { understood: true, file: h.file | x.file, live: h.live | x.live, hopeless: None };
        }
        h
    }
    fn forget(&mut self, packet: &[u8]) {
        let talk = talk_of(packet);
        self.talks.retain(|(t, _)| Some(*t) != talk);
    }
    fn complete(&self) -> bool { self.account.complete() }
    fn file(&self) -> Value { self.account.export() }
    fn live(&self) -> Value { self.account.live() }
    fn notes(&self) -> Value { self.account.notes() }
}

#[cfg(test)]
mod tests {
    use super::*;
    use lodest4r_ear::mend::Mender;

    /// One message as the game sends it: scrambled, cut into pieces of 1200 bytes and numbered.
    fn pieces(key: &[u8], number: &mut u32, body: &[u8]) -> Vec<Vec<u8>> {
        let mut m = [&[0x45, 0x67, 0x12, 0x34, 0, 0][..], &(body.len() as u32).to_be_bytes(), body, &[0x89, 0xab]].concat();
        m.iter_mut().enumerate().for_each(|(i, b)| *b ^= key[i % key.len()]);
        let count = m.chunks(1200).count();
        m.chunks(1200).enumerate().map(|(i, part)| {
            let mut p = [&7u32.to_le_bytes()[..], &9u32.to_le_bytes(), &[81, (count - 1 - i) as u8, 0, 1, 0, 0, 0, 0]].concat();
            for n in [*number, 0, part.len() as u32] { p.extend(n.to_le_bytes()); }
            *number += 1;
            [p, vec![1, 2, 3, 4], part.to_vec()].concat()
        }).collect()
    }
    fn packet(inside: &[u8]) -> Vec<u8> {
        let long = |n: usize| (n as u16).to_be_bytes();
        [&[0; 12][..], &[8, 0, 0x45, 0], &long(inside.len() + 28), &[0, 0, 0, 0, 64, 17, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2], &22101u16.to_be_bytes(), &long(5000), &long(inside.len() + 8), &[0, 0], inside].concat()
    }

    fn words() -> AnimeGameData {
        AnimeGameData::new_from_reader(&br#"{"version":1,"git_hash":"","affix_map":{},"artifact_map":{},"character_map":{},"material_map":{},"property_map":{},"set_map":{},"skill_type_map":{},"skill_element_map":{},"weapon_map":{}}"#[..]).unwrap()
    }

    #[test]
    fn knows_who_signed_in_from_the_servers_first_answer() {
        use lodest4r_ear::wire::write::{num, run};
        let key: Vec<u8> = (0..4096u32).map(|i| (i * 7 + i / 256 + 3) as u8).collect();
        let answer = |uid| [num(9, uid), run(253, format!("{}==", "aB3/+x".repeat(57)))].concat();
        let hear = |first: Vec<Vec<u8>>| {
            let mut l = Listener { keys: [(u16::from_be_bytes([key[0], key[1]]), key.clone())].into(), talks: vec![], account: good::Account::new(words(), HashMap::new()) };
            let (mut m, mut n) = (Mender::new(4), 0);
            for body in first { for p in pieces(&key, &mut n, &body) { for w in m.mend(&PORTS, &packet(&p), Instant::now()) { l.hear(&w.packet); } } }
            l.live()["who"]["uid"].clone()
        };
        assert_eq!(hear(vec![answer(700_000_001)]), "700000001");
        assert_eq!(hear(vec![num(3, 1), answer(700_000_001)]), "700000001");
        // Later on, something that looks alike says nothing about who is playing.
        assert_eq!(hear(vec![answer(700_000_001), answer(700_000_002)]), "700000001");
        assert_eq!(hear([vec![num(3, 1); 8], vec![answer(700_000_001)]].concat()), Value::Null);
    }

    #[test]
    fn reads_on_after_a_lost_piece_and_through_glued_packets() {
        let key: Vec<u8> = (0..4096u32).map(|i| (i * 7 + i / 256 + 3) as u8).collect();
        let keys = [(u16::from_be_bytes([key[0], key[1]]), key.clone())].into();
        let words = words();
        let mut l = Listener { keys, talks: vec![], account: good::Account::new(words, HashMap::new()) };
        let (mut m, mut n, t) = (Mender::new(4), 0, Instant::now());
        let mut hear = |inside: &[u8], after: u64| m.mend(&[22101], &packet(inside), t + Duration::from_secs(after)).iter().filter(|w| l.hear(&w.packet).understood).count();

        assert_eq!(hear(&pieces(&key, &mut n, b"hello").concat(), 0), 1);
        // The big one with everything in it, glued together by Windows.
        let big = pieces(&key, &mut n, &vec![0; 55_000]);
        assert!(big.len() > 40 && big.concat().len() > 50_000);
        assert_eq!(hear(&big.concat(), 0), 1);
        assert_eq!(hear(&big.concat(), 0), 0);
        let mut broken = pieces(&key, &mut n, &[0; 5000]);
        broken.remove(2);
        assert_eq!(hear(&broken.concat(), 1), 0);
        assert_eq!(hear(&pieces(&key, &mut n, b"later").concat(), 2), 0);
        assert_eq!(hear(&pieces(&key, &mut n, b"much later").concat(), 30), 2);
    }
}
