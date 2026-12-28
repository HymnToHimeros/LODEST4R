#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! Listens while Zenless Zone Zero logs in, after the person switched it on and said yes to Windows' own prompt.
//! Everything around it is in `connections/traffic/shared`.
//! Reading the traffic is the work of Hollow Archive (MIT or Apache-2.0) and zzz_packet_capture (MIT).
//! What changes with each version of the game is fetched, so an update of the game doesn't need one of LODEST4R.

use std::{
    collections::BTreeMap,
    path::Path,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use anyhow::{Context, Result};
use hollow_proto::{
    Event, GAME_PORT, Pipeline,
    export::{ExportSettings, export},
    gamedata::{GameData, Named, SetName},
    model::PlayerData,
    proto::{datamine::Datamine, schema::Schema},
};
use lodest4r_ear::{Ear, Game, Heard, fetch};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};

/// How the game's messages are built, renewed by fans with each version.
const SHAPES: &str = "https://raw.githubusercontent.com/AleXu224/zzz_packet_capture/master/assets";
/// The names. Only the version that is live, never a test version.
const NAMES: &str = "https://static.nanoka.cc";
/// The bag's materials come apart from the rest. After this long without them, the rest goes on alone.
const PATIENCE: Duration = Duration::from_secs(8);

fn main() {
    lodest4r_ear::run(Game { ports: &[GAME_PORT], prepare, start });
}

#[derive(Serialize, Deserialize)]
struct Ready {
    /// The version the shapes are for, and the one that is live.
    shapes_for: String,
    live: String,
    datamine: String,
    schema: String,
    names: GameData,
    items: BTreeMap<u32, String>,
}

fn prepare(folder: &Path) -> Result<()> {
    let ready = folder.join("ready.json");
    match gather() {
        Ok(r) => std::fs::write(ready, serde_json::to_string(&r)?)?,
        Err(_) if ready.exists() => {}
        Err(e) => return Err(e.context("The game's word list couldn't be fetched")),
    }
    Ok(())
}

fn gather() -> Result<Ready> {
    let read = |url: String| -> Result<Value> { Ok(serde_json::from_str(&fetch(&url)?)?) };
    let live = read(format!("{NAMES}/manifest.json"))?["zzz"]["live"].as_str().unwrap_or_default().to_string();
    if live.is_empty() || !live.chars().all(|c| c.is_ascii_alphanumeric() || c == '.') {
        anyhow::bail!("Nanoka doesn't say which version of the game is live");
    }
    let list = |path: &str| read(format!("{NAMES}/zzz/{live}/{path}.json"));
    let ranked = |v: Value| named(&v, |x| Some(Named { en: x["en"].as_str()?.into(), rank: x["rank"].as_u64()? as u32 }));
    let r = Ready {
        shapes_for: read(format!("{SHAPES}/manifest.json"))?["version"].as_str().unwrap_or_default().into(),
        datamine: fetch(&format!("{SHAPES}/datamine.json"))?,
        schema: fetch(&format!("{SHAPES}/nap.json"))?,
        names: GameData {
            version: live.clone(),
            characters: ranked(list("character")?)?,
            equipment: named(&list("equipment")?, |x| Some(SetName { en: x["en"]["name"].as_str()?.into() }))?,
            weapons: ranked(list("weapon")?)?,
        },
        items: named(&list("en/item")?, |x| x["name"].as_str().filter(|n| !n.contains('_')).map(Into::into))?,
        live: live.clone(),
    };
    // Proof that everything looks as expected, before Windows is asked for anything.
    Shapes::read(&r)?;
    Ok(r)
}

fn named<T>(v: &Value, take: impl Fn(&Value) -> Option<T>) -> Result<BTreeMap<u32, T>> {
    let all: BTreeMap<u32, T> = v.as_object().context("The list of names looks different than expected")?.iter().filter_map(|(k, x)| Some((k.parse().ok()?, take(x)?))).collect();
    if all.is_empty() { anyhow::bail!("The list of names is empty") } else { Ok(all) }
}

/// "3.4.1" and "3.4" are the same version of the game.
fn same_version(a: &str, b: &str) -> bool {
    a.split('.').take(2).eq(b.split('.').take(2))
}

struct Shapes {
    datamine: Datamine,
    schema: String,
    /// One for each region the game has servers in.
    seeds: Vec<u64>,
}

impl Shapes {
    fn read(r: &Ready) -> Result<Self> {
        let datamine = Datamine::from_json(&r.datamine).context("The list of messages looks different than expected")?;
        let seeds = datamine.regions().map(|x| datamine.region_seed(x)).collect::<Result<Vec<_>, _>>()?;
        Schema::from_json(&r.schema).context("The list of messages looks different than expected")?;
        Ok(Self { datamine, schema: r.schema.clone(), seeds })
    }
    /// Which region the account is in shows only when its login can be read, so each one is tried.
    fn scouts(&self) -> Vec<Pipeline> {
        self.seeds.iter().filter_map(|s| Some(Pipeline::new(*s, self.datamine.clone(), Schema::from_json(&self.schema).ok()?))).collect()
    }
}

struct Listener {
    shapes: Shapes,
    names: GameData,
    items: BTreeMap<u32, String>,
    behind: Option<String>,
    /// Wait for a login. They keep waiting after one, because the game may be started again.
    scouts: Vec<Pipeline>,
    /// Understands the login that was heard last.
    current: Option<Pipeline>,
    me: PlayerData,
    got: Got,
    first: Option<Instant>,
}

#[derive(Default)]
struct Got {
    agents: bool,
    engines: bool,
    discs: bool,
    materials: bool,
    /// When the last of the first three came.
    since: Option<Instant>,
    finished: bool,
}

fn start(ready: &[u8]) -> Result<Box<dyn Ear>> {
    let r: Ready = serde_json::from_slice(ready)?;
    let shapes = Shapes::read(&r)?;
    let behind = (!same_version(&r.shapes_for, &r.live)).then(|| format!("Zenless is at version {}, but the lists for reading its traffic are still for {}. Fans usually renew them after an update. Try again later, or use a file from a scanner.", r.live, r.shapes_for));
    Ok(Box::new(Listener { scouts: shapes.scouts(), shapes, names: r.names, items: r.items, behind, current: None, me: PlayerData::default(), got: Got::default(), first: None }))
}

impl Listener {
    fn take(&mut self, e: Event) -> bool {
        match e {
            Event::Agents(v) => { self.me.agents = v; self.got.agents = true; }
            Event::WEngines(v) => { self.me.wengines = v; self.got.engines = true; }
            Event::Discs(v) => { self.me.discs = v; self.got.discs = true; }
            Event::Materials(v) => { self.me.materials = v; self.got.materials = true; }
            _ => return false,
        }
        true
    }

    fn file(&self) -> Value {
        // The names of materials are fetched, because the ones that come with the export end at an older version.
        let mut f = serde_json::to_value(export(&self.me, &self.names, &ExportSettings { export_materials: false, ..Default::default() })).unwrap_or_default();
        f["source"] = "LODEST4R".into();
        if self.got.materials {
            f["materials"] = self.me.materials.iter().filter_map(|m| Some((self.items.get(&m.id)?.clone(), json!(m.count)))).collect::<serde_json::Map<_, _>>().into();
        }
        f
    }
}

impl Ear for Listener {
    fn hear(&mut self, packet: &[u8]) -> Heard {
        let mut h = Heard::default();
        if self.got.finished {
            return h;
        }
        let clock = Instant::now();
        let first = *self.first.get_or_insert(clock);
        let now = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or_default();
        let mut new = false;
        for e in self.current.as_mut().map(|p| p.feed_frame(packet, now)).unwrap_or_default() {
            h.understood |= !matches!(e, Event::Warning(_));
            new |= self.take(e);
        }
        let heard = self.scouts.iter_mut().position(|p| p.feed_frame(packet, now).contains(&Event::ServerKeyFound));
        if let Some(i) = heard {
            // A new login, maybe of another account.
            self.current = Some(self.scouts.swap_remove(i));
            self.scouts = self.shapes.scouts();
            (self.me, self.got) = (PlayerData::default(), Got::default());
            h.understood = true;
            new = false;
        }
        if self.current.is_none() && clock - first > Duration::from_secs(40) {
            h.hopeless = self.behind.clone();
        }
        let most = self.got.agents && self.got.engines && self.got.discs;
        let since = most.then(|| *self.got.since.get_or_insert(clock));
        h.complete = since.is_some_and(|s| self.got.materials || clock - s > PATIENCE);
        self.got.finished = h.complete;
        h.found = (new || h.complete).then(|| self.file());
        h
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use hollow_proto::model::{Agent, Material};

    #[test]
    fn patches_dont_count_as_versions() {
        assert!(same_version("3.4.1", "3.4"));
        assert!(!same_version("3.4", "3.5"));
    }

    #[test]
    fn numbers_become_the_file_the_app_reads() {
        let names = GameData { version: "0".into(), characters: [(1, Named { en: "Soldier 11".into(), rank: 4 })].into(), equipment: BTreeMap::new(), weapons: BTreeMap::new() };
        let shapes = Shapes { datamine: Datamine::vendored(), schema: "[]".into(), seeds: vec![1] };
        let mut l = Listener { shapes, names, items: [(10, "Denny".into())].into(), behind: None, scouts: vec![], current: None, me: PlayerData::default(), got: Got::default(), first: None };
        assert!(l.take(Event::Agents(vec![Agent { id: 1, level: 60, ..Default::default() }])));
        assert!(l.take(Event::Materials(vec![Material { id: 10, count: 7 }, Material { id: 99, count: 1 }])));
        assert!(!l.take(Event::ServerKeyFound));
        let f = l.file();
        assert_eq!((&f["format"], &f["characters"][0]["key"], &f["materials"]), (&json!("ZOD"), &json!("Soldier11"), &json!({ "Denny": 7 })));
    }
}
