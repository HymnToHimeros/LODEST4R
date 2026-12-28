//! Puts together what the game sends about the account, as the file the Fribbels optimizer reads, version 4.
//! The steps follow Reliquary Archiver (MIT, https://github.com/IceDynamix/reliquary-archiver).

use std::collections::BTreeMap;

use reliquary::network::command::{
    GameCommand, command_id,
    proto::{
        Avatar::Avatar, AvatarPathData::AvatarPathData, Equipment::Equipment, GetAvatarDataScRsp::GetAvatarDataScRsp, GetBagScRsp::GetBagScRsp, Material::Material,
        PlayerGetTokenScRsp::PlayerGetTokenScRsp, PlayerLoginScRsp::PlayerLoginScRsp, PlayerSyncScNotify::PlayerSyncScNotify, Relic::Relic,
    },
};
use serde_json::{Map, Value, json};

use crate::words::{Words, stat};

#[derive(Default)]
pub struct Account {
    words: Words,
    uid: u32,
    jade: Option<u32>,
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

    /// Keeps what matters and drops everything else unread. Says whether something new came.
    /// An error means the message is there but looks different, as after an update of the game.
    pub fn take(&mut self, c: &GameCommand) -> Result<bool, ()> {
        fn read<T: protobuf::Message>(c: &GameCommand) -> Result<T, ()> {
            c.parse_proto().map_err(|_| ())
        }
        match c.command_id {
            // Somebody signs in anew, maybe somebody else.
            command_id::PlayerGetTokenScRsp => {
                *self = Self::new(std::mem::take(&mut self.words));
                self.uid = read::<PlayerGetTokenScRsp>(c)?.uid;
                return Ok(false);
            }
            command_id::PlayerLoginScRsp => {
                self.jade = read::<PlayerLoginScRsp>(c)?.basic_info.as_ref().map(|b| b.stellar_jade_count);
                return Ok(false);
            }
            command_id::GetBagScRsp => {
                let b: GetBagScRsp = read(c)?;
                self.put(b.relic_list, b.equipment_list, b.material_list);
                self.bag = true;
            }
            command_id::GetAvatarDataScRsp => {
                let a: GetAvatarDataScRsp = read(c)?;
                self.meet(a.avatar_list, a.avatar_path_data_info_list);
            }
            // Small changes while the game starts.
            command_id::PlayerSyncScNotify => {
                let s: PlayerSyncScNotify = read(c)?;
                self.put(s.relic_list, s.equipment_list, s.material_list);
                for gone in &s.del_relic_list { self.relics.remove(gone); }
                for gone in &s.del_equipment_list { self.cones.remove(gone); }
                if let Some(b) = s.basic_info.as_ref() { self.jade = Some(b.stellar_jade_count); }
                if let Some(a) = s.avatar_sync.into_option() { self.meet(a.avatar_list, a.avatar_path_data_info_list); }
            }
            _ => return Ok(false),
        }
        Ok(true)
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
    use reliquary::network::command::proto::{AvatarPathSkillTree::AvatarPathSkillTree, RelicAffix::RelicAffix};

    #[test]
    fn numbers_become_the_file_the_app_reads() {
        // Made up, in the shape of the real lists.
        let en = |id: &str, name: &str| json!({ id: { "en": name, "baseType": "Knight", "item_name": name } });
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
    }
}
