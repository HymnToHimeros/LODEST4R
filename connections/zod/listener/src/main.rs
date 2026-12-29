#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
//! Listens while Zenless Zone Zero runs, after the person switched it on and said yes to Windows' own prompt.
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
    Direction, GAME_PORT,
    decode::{self, Decoded, FlagFields, MaterialFields},
    frame,
    export::{ExportSettings, export},
    gamedata::{GameData, Named, SetName},
    model::PlayerData,
    pipeline::RawPipeline,
    proto::{datamine::Datamine, schema::Schema, wire::{self, Field, Value as Wire}},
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
    lodest4r_ear::run(Game { mend: None, ports: &[GAME_PORT], prepare, start });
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
    fn scouts(&self) -> Vec<RawPipeline> {
        self.seeds.iter().filter_map(|s| Some(RawPipeline::new(*s, self.datamine.clone(), Schema::from_json(&self.schema).ok()?))).collect()
    }
}

/// Where the message that tells about changes keeps each kind of thing. Nobody maps it, but it holds the same kinds of entries as the big lists at the start.
#[derive(Debug, Clone, Copy, PartialEq)]
struct Change {
    cmd: u16,
    /// The part of the message, and the list in it.
    part: u32,
    list: u32,
    /// The message at the start with the same entries, and the list in that one.
    like: u16,
    as_list: u32,
}

fn changes(dm: &Datamine, schema: &Schema, materials: Option<MaterialFields>) -> Vec<Change> {
    let big = [Some((dm.cmd_get_avatar_data_sc_rsp, dm.agent_data.agents)), Some((dm.cmd_get_weapon_data_sc_rsp, dm.weapon_data.weapons)), Some((dm.cmd_get_equip_data_sc_rsp, dm.equip_data.discs)), materials.map(|m| (m.cmd_id, m.list))];
    let all: Vec<Change> = big.into_iter().flatten().flat_map(|(like, as_list)| {
        let kind = schema.by_cmd(like).and_then(|e| e.fields.iter().find(|f| f.number == as_list)).map(|f| f.type_name.clone());
        let found: Vec<Change> = schema.entries().iter().filter_map(|e| Some((e, e.cmd_id?))).flat_map(|(e, cmd)| {
            let kind = kind.clone();
            e.fields.iter().filter(|f| !f.repeated).filter_map(move |part| {
                let list = schema.by_name(&part.type_name)?.fields.iter().find(|f| f.repeated && Some(&f.type_name) == kind.as_ref())?;
                Some(Change { cmd, part: part.number, list: list.number, like, as_list })
            })
        }).collect();
        found
    }).collect();
    // Other messages hold some of them too, such as somebody else's profile. Only the one about changes holds every kind.
    let every = |cmd: u16| all.iter().filter(|c| c.cmd == cmd).map(|c| c.like).collect::<std::collections::HashSet<_>>().len() == 4;
    all.iter().copied().filter(|c| every(c.cmd)).collect()
}

struct Listener {
    shapes: Shapes,
    names: GameData,
    items: BTreeMap<u32, String>,
    flags: FlagFields,
    materials: Option<MaterialFields>,
    changes: Vec<Change>,
    behind: Option<String>,
    /// Wait for a login. They keep waiting after one, because the game may be started again.
    scouts: Vec<RawPipeline>,
    /// Understands the login that was heard last.
    current: Option<RawPipeline>,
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
}

fn start(ready: &[u8]) -> Result<Box<dyn Ear>> {
    let r: Ready = serde_json::from_slice(ready)?;
    let shapes = Shapes::read(&r)?;
    let behind = (!same_version(&r.shapes_for, &r.live)).then(|| format!("Zenless is at version {}, but the lists for reading its traffic are still for {}. Fans usually renew them after an update. Try again later, or use a file from a scanner.", r.live, r.shapes_for));
    Ok(Box::new(Listener::new(shapes, r.names, r.items, behind)?))
}

/// The savings the app counts, by the game's numbers for them.
const SAVINGS: [(u32, &str); 4] = [(100, "polychromes"), (111, "encrypted"), (110, "master"), (112, "boopons")];

impl Listener {
    fn new(shapes: Shapes, names: GameData, items: BTreeMap<u32, String>, behind: Option<String>) -> Result<Self> {
        let schema = Schema::from_json(&shapes.schema)?;
        let materials = MaterialFields::from_schema(&schema);
        Ok(Self {
            flags: FlagFields::from_schema(&shapes.datamine, &schema), changes: changes(&shapes.datamine, &schema, materials), materials,
            scouts: shapes.scouts(), shapes, names, items, behind, current: None, me: PlayerData::default(), got: Got::default(), first: None,
        })
    }

    fn read(&self, cmd: u16, fields: &[Field]) -> Option<Decoded> {
        decode::decode(&self.shapes.datamine, &self.flags, cmd, fields).or_else(|| self.materials.and_then(|m| m.decode(cmd, fields)))
    }

    /// Takes one message of the game. Says whether the account's things changed.
    fn take(&mut self, cmd: u16, fields: &[Field]) -> bool {
        if let Some(all) = self.read(cmd, fields) {
            match all {
                Decoded::Agents(v) => { self.me.agents = v; self.got.agents = true; }
                Decoded::WEngines(v) => { self.me.wengines = v; self.got.engines = true; }
                Decoded::Discs(v) => { self.me.discs = v; self.got.discs = true; }
                Decoded::Materials(v) => { self.me.materials = v; self.got.materials = true; }
            }
            if self.got.agents && self.got.engines && self.got.discs { self.got.since.get_or_insert_with(Instant::now); }
            return true;
        }
        let mut any = false;
        for c in self.changes.clone().into_iter().filter(|c| c.cmd == cmd) {
            for part in fields.iter().filter(|f| f.number == c.part).filter_map(|f| wire::parse(f.bytes()?).ok()) {
                let list: Vec<Field> = part.into_iter().filter(|f| f.number == c.list && matches!(f.value, Wire::Bytes(_))).map(|f| Field { number: c.as_list, ..f }).collect();
                if list.is_empty() { continue }
                /// Whatever is there already is replaced, the rest is new.
                fn put<T, K: PartialEq>(into: &mut Vec<T>, fresh: Vec<T>, key: impl Fn(&T) -> K) {
                    for x in fresh {
                        match into.iter_mut().find(|y| key(y) == key(&x)) { Some(y) => *y = x, None => into.push(x) }
                    }
                }
                match self.read(c.like, &list) {
                    Some(Decoded::Agents(v)) => put(&mut self.me.agents, v, |x| x.id),
                    Some(Decoded::WEngines(v)) => put(&mut self.me.wengines, v, |x| x.uid),
                    Some(Decoded::Discs(v)) => put(&mut self.me.discs, v, |x| x.uid),
                    Some(Decoded::Materials(v)) => put(&mut self.me.materials, v, |x| x.id),
                    None => continue,
                }
                any = true;
            }
        }
        any
    }
}

impl Ear for Listener {
    fn hear(&mut self, packet: &[u8]) -> Heard {
        let mut h = Heard::default();
        let clock = Instant::now();
        let first = *self.first.get_or_insert(clock);
        let Some(udp) = frame::ethernet(packet) else { return h };
        let Some(way) = Direction::from_ports(udp.src_port, udp.dst_port) else { return h };
        let now = SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or_default();
        let mut heard = self.current.as_mut().map(|p| p.feed_raw(udp.payload, way, now)).unwrap_or_default();
        // Only the one for the right region ever understands anything.
        let login = self.scouts.iter_mut().enumerate().find_map(|(i, p)| Some((i, p.feed_raw(udp.payload, way, now))).filter(|(_, m)| !m.is_empty()));
        if let Some((i, messages)) = login {
            // A new login, maybe of another account.
            self.current = Some(self.scouts.swap_remove(i));
            self.scouts = self.shapes.scouts();
            (self.me, self.got) = (PlayerData::default(), Got::default());
            heard = messages;
        }
        for (cmd, fields) in &heard {
            h.understood = true;
            if self.take(*cmd, fields) { (h.file, h.live) = (true, true); }
        }
        if self.current.is_none() && clock - first > Duration::from_secs(40) {
            h.hopeless = self.behind.clone();
        }
        h
    }

    fn complete(&self) -> bool {
        self.got.since.is_some_and(|s| self.got.materials || s.elapsed() > PATIENCE)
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

    fn live(&self) -> Value {
        if !self.got.materials { return json!({}) }
        SAVINGS.iter().map(|(id, name)| (name.to_string(), json!(self.me.materials.iter().find(|m| m.id == *id).map_or(0, |m| m.count)))).collect::<serde_json::Map<_, _>>().into()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use hollow_proto::proto::wire::{message, varint};

    #[test]
    fn patches_dont_count_as_versions() {
        assert!(same_version("3.4.1", "3.4"));
        assert!(!same_version("3.4", "3.5"));
    }

    #[test]
    fn numbers_become_the_file_the_app_reads() {
        let names = GameData { version: "0".into(), characters: [(1, Named { en: "Soldier 11".into(), rank: 4 })].into(), equipment: BTreeMap::new(), weapons: BTreeMap::new() };
        let shapes = Shapes { datamine: Datamine::vendored(), schema: hollow_proto::vendored::NAP.into(), seeds: vec![1] };
        let mut l = Listener::new(shapes, names, [(10, "Denny".into())].into(), None).unwrap();
        let (dm, m) = (Datamine::vendored(), l.materials.unwrap());
        assert!(l.take(dm.cmd_get_avatar_data_sc_rsp, &[message(dm.agent_data.agents, &[varint(dm.agent_info.id, 1), varint(dm.agent_info.level, 60)])]));
        let thing = |id, n| [varint(m.id, id), varint(m.count, n)];
        assert!(l.take(m.cmd_id, &[message(m.list, &thing(10, 7)), message(m.list, &thing(99, 1)), message(m.list, &thing(100, 1600))]));
        assert!(!l.take(1, &[]));
        let f = l.file();
        assert_eq!((&f["format"], &f["characters"][0]["key"], &f["materials"]), (&json!("ZOD"), &json!("Soldier11"), &json!({ "Denny": 7 })));
        assert_eq!((&l.live()["polychromes"], &l.live()["encrypted"]), (&json!(1600), &json!(0)));

        // Spent and leveled up while playing: the message about it was found by its shape, once for each kind of thing.
        assert_eq!(l.changes.len(), 4, "{:?}", l.changes);
        let c = *l.changes.iter().find(|c| c.like == m.cmd_id).unwrap();
        assert!(l.take(c.cmd, &[message(c.part, &[message(c.list, &thing(100, 0)), message(c.list, &thing(10, 9))])]));
        let c = *l.changes.iter().find(|c| c.like == dm.cmd_get_avatar_data_sc_rsp).unwrap();
        assert!(l.take(c.cmd, &[message(c.part, &[message(c.list, &[varint(dm.agent_info.id, 1), varint(dm.agent_info.level, 61)])])]));
        assert_eq!((&l.live()["polychromes"], &l.file()["materials"]["Denny"], l.me.agents.len(), l.me.agents[0].level), (&json!(0), &json!(9), 1, 61));
    }
}
