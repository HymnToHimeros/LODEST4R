//! Puts together what the game sends about the account, as the file the Fribbels optimizer reads, version 4.
//! The steps follow Reliquary Archiver (MIT, https://github.com/IceDynamix/reliquary-archiver).

use std::collections::BTreeMap;

use reliquary::network::command::{
    GameCommand, command_id,
    proto::{
        Avatar::Avatar, AvatarPathData::AvatarPathData, DoGachaScRsp::DoGachaScRsp, Equipment::Equipment, GetAvatarDataScRsp::GetAvatarDataScRsp, GetBagScRsp::GetBagScRsp, Material::Material,
        PlayerBasicInfo::PlayerBasicInfo, PlayerGetTokenScRsp::PlayerGetTokenScRsp, PlayerLoginScRsp::PlayerLoginScRsp, PlayerSyncScNotify::PlayerSyncScNotify, Relic::Relic,
    },
};
use lodest4r_ear::{Heard, wire::Message};
use serde_json::{Map, Value, json};

use crate::words::{Words, stat};

#[derive(Default)]
pub struct Account {
    words: Words,
    uid: u32,
    name: String,
    level: u32,
    jade: Option<u32>,
    power: Option<u64>,
    reserve: Option<u64>,
    /// Points for the day's training, up to 500.
    training: Option<u64>,
    warps: Vec<Value>,
    relics: BTreeMap<u32, Relic>,
    cones: BTreeMap<u32, Equipment>,
    things: BTreeMap<u32, u32>,
    /// Levels belong to a person, everything else to one of their paths.
    levels: BTreeMap<u32, (u32, u32)>,
    paths: BTreeMap<u32, AvatarPathData>,
    bag: bool,
}

impl Account {
    pub fn new(words: Words) -> Self {
        Self { words, ..Default::default() }
    }

    /// Keeps what matters and drops everything else unread. `now` is in milliseconds.
    /// An error means the message is there but looks different, as after an update of the game.
    pub fn take(&mut self, c: &GameCommand, now: u64) -> Result<Heard, ()> {
        fn read<T: protobuf::Message>(c: &GameCommand) -> Result<T, ()> {
            c.parse_proto().map_err(|_| ())
        }
        /// For small messages that are only known by the numbers of their fields. They can be missing without harm.
        fn small(c: &GameCommand) -> Message<'_> {
            Message::read(&c.proto_data).unwrap_or_default()
        }
        let mut h = Heard { understood: true, ..Default::default() };
        match c.command_id {
            // Somebody signs in anew, maybe somebody else.
            command_id::PlayerGetTokenScRsp => {
                *self = Self::new(std::mem::take(&mut self.words));
                self.uid = read::<PlayerGetTokenScRsp>(c)?.uid;
                h.live = true;
            }
            command_id::PlayerLoginScRsp => {
                if let Some(b) = read::<PlayerLoginScRsp>(c)?.basic_info.as_ref() { h.live = self.about(b); }
            }
            command_id::GetBagScRsp => {
                let b: GetBagScRsp = read(c)?;
                self.put(b.relic_list, b.equipment_list, b.material_list);
                self.bag = true;
                (h.file, h.live) = (true, true);
            }
            command_id::GetAvatarDataScRsp => {
                let a: GetAvatarDataScRsp = read(c)?;
                self.meet(a.avatar_list, a.avatar_path_data_info_list);
                h.file = true;
            }
            // Whatever changes while somebody plays.
            command_id::PlayerSyncScNotify => {
                let s: PlayerSyncScNotify = read(c)?;
                h.file = !(s.relic_list.is_empty() && s.equipment_list.is_empty() && s.material_list.is_empty() && s.del_relic_list.is_empty() && s.del_equipment_list.is_empty() && s.avatar_sync.is_none());
                h.live = !s.material_list.is_empty();
                self.put(s.relic_list, s.equipment_list, s.material_list);
                for gone in &s.del_relic_list { self.relics.remove(gone); }
                for gone in &s.del_equipment_list { self.cones.remove(gone); }
                if let Some(b) = s.basic_info.as_ref() { h.live |= self.about(b); }
                if let Some(a) = s.avatar_sync.into_option() { self.meet(a.avatar_list, a.avatar_path_data_info_list); }
            }
            command_id::DoGachaScRsp => {
                let g: DoGachaScRsp = read(c)?;
                let got: Vec<Value> = g.gacha_item_list.iter().filter_map(|x| self.prize(x.gacha_item.as_ref()?.item_id)).collect();
                if g.retcode == 0 && !got.is_empty() && got.len() == g.gacha_item_list.len() {
                    // The first digit of a banner's number is its kind.
                    self.warps.push(json!({ "at": now, "banner": g.gacha_id / 1000, "got": got }));
                    h.live = true;
                }
            }
            command_id::StaminaInfoScNotify => {
                let m = small(c);
                (self.power, self.reserve) = (Some(m.num(10)), Some(m.num(11)));
                h.live = true;
            }
            command_id::GetDailyActiveInfoScRsp => { self.training = Some(small(c).num(3)); h.live = true; }
            command_id::DailyActiveInfoNotify => { self.training = Some(small(c).num(12)); h.live = true; }
            _ => {}
        }
        Ok(h)
    }

    fn about(&mut self, b: &PlayerBasicInfo) -> bool {
        let old = (self.jade, self.power, self.level, std::mem::take(&mut self.name));
        (self.jade, self.power, self.level) = (Some(b.stellar_jade_count), Some(b.stamina.into()), b.level);
        self.name = if b.nickname.is_empty() { old.3.clone() } else { b.nickname.clone() };
        old != (self.jade, self.power, self.level, self.name.clone())
    }

    fn prize(&self, id: u32) -> Option<Value> {
        let name = self.words.cones.get(&id).or_else(|| self.words.people.get(&id).map(|p| &p.0))?;
        Some(json!([name, self.words.stars.get(&id).copied().unwrap_or_default()]))
    }

    pub fn live(&self) -> Value {
        let count = |id: u32| self.bag.then(|| self.things.get(&id).copied().unwrap_or_default());
        json!({
            "who": { "uid": (self.uid != 0).then(|| self.uid.to_string()), "name": (!self.name.is_empty()).then_some(&self.name), "level": (self.level > 0).then_some(self.level) },
            "jade": self.jade, "special": count(102), "pass": count(101), "power": self.power, "reserve": self.reserve, "training": self.training, "warps": self.warps,
        })
    }

    fn put(&mut self, relics: Vec<Relic>, cones: Vec<Equipment>, things: Vec<Material>) {
        self.relics.extend(relics.into_iter().map(|r| (r.unique_id, r)));
        self.cones.extend(cones.into_iter().map(|e| (e.unique_id, e)));
        self.things.extend(things.into_iter().map(|m| (m.tid, m.num)));
    }

    fn meet(&mut self, people: Vec<Avatar>, paths: Vec<AvatarPathData>) {
        self.levels.extend(people.into_iter().map(|a| (a.base_avatar_id, (a.level, a.promotion))));
        self.paths.extend(paths.into_iter().map(|p| (p.avatar_id, p)));
    }

    pub fn complete(&self) -> bool {
        self.bag && !(self.relics.is_empty() && self.cones.is_empty()) && !self.levels.is_empty() && !self.paths.is_empty()
    }

    pub fn export(&self) -> Value {
        json!({
            "source": "LODEST4R", "version": 4, "metadata": { "uid": self.uid },
            "gacha": self.jade.map(|n| json!({ "stellar_jade": n })),
            "materials": self.things.iter().filter_map(|(id, n)| Some(json!({ "id": id.to_string(), "name": self.words.items.get(id)?, "count": n }))).collect::<Vec<_>>(),
            "light_cones": self.cones.values().filter_map(|e| self.cone(e)).collect::<Vec<_>>(),
            "relics": self.relics.values().filter_map(|r| self.relic(r)).collect::<Vec<_>>(),
            "characters": self.paths.values().filter_map(|p| self.person(p)).collect::<Vec<_>>(),
        })
    }

    fn cone(&self, e: &Equipment) -> Option<Value> {
        Some(json!({ "id": e.tid.to_string(), "name": self.words.cones.get(&e.tid)?, "level": e.level, "ascension": e.promotion, "superimposition": e.rank, "location": wearer(e.equip_avatar_id), "lock": e.is_protected }))
    }

    fn relic(&self, r: &Relic) -> Option<Value> {
        let w = self.words.relics.get(&r.tid)?;
        let subs: Vec<Value> = r.sub_affix_list.iter().filter_map(|s| {
            let (raw, base, step) = self.words.subs.get(&format!("{}/{}", w.rarity, s.affix_id))?;
            let key = stat(raw, true)?;
            let value = (s.cnt as f64 * base + s.step as f64 * step) * if key.ends_with('_') { 100.0 } else { 1.0 };
            Some(json!({ "key": key, "value": value, "count": s.cnt, "step": s.step }))
        }).collect();
        Some(json!({
            "name": w.set, "slot": w.slot, "rarity": w.rarity, "level": r.level, "mainstat": stat(self.words.mains.get(&format!("{}/{}", w.mains, r.main_affix_id))?, false)?,
            "substats": subs, "location": wearer(r.equip_avatar_id), "lock": r.is_protected, "discard": r.is_discarded,
        }))
    }

    fn person(&self, p: &AvatarPathData) -> Option<Value> {
        // The hero has no name in the lists. The app calls them Trailblazer by their number.
        let hero = p.avatar_id >= 8000;
        let (name, path) = self.words.people.get(&p.avatar_id)?;
        let (level, ascension) = self.levels.get(self.words.bases.get(&p.avatar_id).unwrap_or(&p.avatar_id))?;
        let (mut skills, mut sprite) = (Map::new(), Map::new());
        for t in &p.avatar_path_skill_tree {
            let (into, name) = match t.point_id {
                1 => (&mut skills, "basic"),
                2 => (&mut skills, "skill"),
                3 => (&mut skills, "ult"),
                4 => (&mut skills, "talent"),
                22 => (&mut skills, "elation"),
                19 => (&mut sprite, "skill"),
                20 => (&mut sprite, "talent"),
                _ => continue,
            };
            into.insert(name.into(), t.level.into());
        }
        Some(json!({
            "id": p.avatar_id.to_string(), "name": if hero { "Trailblazer" } else { name }, "path": path, "level": level, "ascension": ascension, "eidolon": p.rank,
            "skills": skills, "memosprite": (!sprite.is_empty()).then_some(sprite),
        }))
    }
}

fn wearer(id: u32) -> String {
    if id == 0 { String::new() } else { id.to_string() }
}

#[cfg(test)]
mod tests {
    use super::*;
    use reliquary::network::command::proto::{AvatarPathSkillTree::AvatarPathSkillTree, GachaItem::GachaItem, Item::Item, RelicAffix::RelicAffix};
    use protobuf::Message as _;

    #[test]
    fn numbers_become_the_file_the_app_reads() {
        // Made up, in the shape of the real lists.
        let en = |id: &str, name: &str| json!({ id: { "en": name, "rank": "Rarity3", "baseType": "Knight", "item_name": name } });
        let words = Words::read(json!({
            "sets": en("101", "Passerby"), "cones": en("20000", "Arrows"), "people": en("1001", "March 7th"), "items": en("2", "<b>Credit</b>"),
            "relics": [{ "ID": 61011, "SetID": 101, "Type": "BODY", "MaxLevel": 15, "MainAffixGroup": 53 }],
            "mains": [{ "GroupID": 53, "AffixID": 4, "Property": "CriticalChanceBase" }],
            "subs": [{ "GroupID": 5, "AffixID": 9, "Property": "CriticalDamageBase", "BaseValue": { "Value": 0.05 }, "StepValue": { "Value": 0.01 } }],
            "paths": [{ "AvatarID": 1224, "BaseAvatarID": 1001 }],
        })).unwrap();
        let mut a = Account::new(words);
        a.put(
            vec![Relic { unique_id: 7, tid: 61011, level: 12, main_affix_id: 4, equip_avatar_id: 1001, sub_affix_list: vec![RelicAffix { affix_id: 9, cnt: 2, step: 3, ..Default::default() }], ..Default::default() }],
            vec![Equipment { unique_id: 8, tid: 20000, level: 80, rank: 2, ..Default::default() }],
            vec![Material { tid: 2, num: 5000, ..Default::default() }],
        );
        a.meet(
            vec![Avatar { base_avatar_id: 1001, level: 70, promotion: 5, ..Default::default() }],
            vec![AvatarPathData { avatar_id: 1001, rank: 1, avatar_path_skill_tree: vec![AvatarPathSkillTree { point_id: 2, level: 8, ..Default::default() }], ..Default::default() }],
        );
        let f = a.export();
        assert_eq!(f["relics"][0]["mainstat"], "CRIT Rate");
        assert_eq!(f["relics"][0]["rarity"], 5);
        assert_eq!(f["relics"][0]["substats"][0]["key"], "CRIT DMG_");
        assert!((f["relics"][0]["substats"][0]["value"].as_f64().unwrap() - 13.0).abs() < 1e-9);
        assert_eq!(f["characters"][0]["level"], 70);
        assert_eq!(f["characters"][0]["skills"]["skill"], 8);
        assert_eq!(f["materials"][0]["name"], "Credit");
        assert_eq!(f["light_cones"][0]["name"], "Arrows");
        assert!(!a.complete(), "the bag itself never came");
        assert_eq!(a.live()["pass"], Value::Null, "nobody knows how many there are");
        // A warp, as the game answers it.
        let g = DoGachaScRsp { gacha_id: 3152, gacha_item_list: vec![GachaItem { gacha_item: Some(Item { item_id: 20000, ..Default::default() }).into(), ..Default::default() }], ..Default::default() };
        let c = |command_id, proto_data| GameCommand { command_id, header_len: 0, data_len: 0, proto_header: vec![], proto_data };
        assert!(a.take(&c(command_id::DoGachaScRsp, g.write_to_bytes().unwrap()), 9).unwrap().live);
        a.take(&c(command_id::DailyActiveInfoNotify, lodest4r_ear::wire::write::num(12, 300)), 9).unwrap();
        a.take(&c(command_id::StaminaInfoScNotify, [lodest4r_ear::wire::write::num(10, 120), lodest4r_ear::wire::write::num(11, 5)].concat()), 9).unwrap();
        a.take(&c(command_id::PlayerSyncScNotify, PlayerSyncScNotify { basic_info: Some(PlayerBasicInfo { nickname: "Stelle".into(), level: 70, stamina: 121, stellar_jade_count: 1600, ..Default::default() }).into(), ..Default::default() }.write_to_bytes().unwrap()), 9).unwrap();
        let l = a.live();
        assert_eq!(l["warps"], json!([{ "at": 9, "banner": 3, "got": [["Arrows", 3]] }]));
        assert_eq!((&l["training"], &l["power"], &l["reserve"], &l["jade"], &l["who"]["name"]), (&json!(300), &json!(121), &json!(5), &json!(1600), &json!("Stelle")));
    }
}
