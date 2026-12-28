//! Turns what the game sends into GOOD, the file format that Genshin Optimizer and most scanners share.
//! The steps follow Irminsul's player_data.rs (MIT, Copyright (c) 2025 Erik Gilling).

use std::collections::HashMap;

use anime_game_data::{AnimeGameData, Property, SkillType};
use auto_artifactarium::{
    GameCommand, matches_avatar_packet, matches_item_packet,
    r#gen::protos::{AvatarInfo, Item},
};
use serde_json::{Value, json};

pub struct Account {
    words: AnimeGameData,
    characters: Vec<AvatarInfo>,
    items: Vec<Item>,
    /// Which character wears what.
    worn: HashMap<u64, u32>,
}

impl Account {
    pub fn new(words: AnimeGameData) -> Self {
        Self { words, characters: vec![], items: vec![], worn: HashMap::new() }
    }

    /// Keeps the two lists that matter and drops everything else unread. Says whether something new came.
    pub fn take(&mut self, c: &GameCommand) -> bool {
        if let Some(items) = matches_item_packet(c) {
            self.items = items;
        } else if let Some(all) = matches_avatar_packet(c) {
            self.worn = all.iter().flat_map(|a| a.equip_guid_list.iter().map(|g| (*g, a.avatar_id))).collect();
            self.characters = all;
        } else {
            return false;
        }
        true
    }

    pub fn complete(&self) -> bool {
        !self.items.is_empty() && !self.characters.is_empty()
    }

    pub fn export(&self) -> Value {
        json!({
            "format": "GOOD", "version": 3, "source": "LODEST4R",
            "characters": self.characters.iter().filter_map(|a| self.character(a)).collect::<Vec<_>>(),
            "artifacts": self.items.iter().filter_map(|i| self.artifact(i)).collect::<Vec<_>>(),
            "weapons": self.items.iter().filter_map(|i| self.weapon(i)).collect::<Vec<_>>(),
            "materials": self.items.iter().filter(|i| i.has_material())
                .filter_map(|i| Some((key(self.words.get_material(i.item_id).ok()?), i.material().count)))
                .collect::<HashMap<_, _>>(),
        })
    }

    fn wearer(&self, guid: u64) -> String {
        self.worn.get(&guid).and_then(|id| self.words.get_character(*id).ok()).map(|n| key(n)).unwrap_or_default()
    }

    fn character(&self, a: &AvatarInfo) -> Option<Value> {
        let guests = [self.words.get_tps_avatar_id_female(), self.words.get_tps_avatar_id_male()];
        if a.avatar_type != 1 || guests.into_iter().flatten().any(|id| id == a.avatar_id) {
            return None;
        }
        let number = |n: u32| a.prop_map.get(&n).map(|p| p.val);
        let (mut auto, mut skill, mut burst) = (1, 1, 1);
        for (id, level) in &a.skill_level_map {
            match self.words.get_skill_type(*id) {
                Ok(SkillType::Auto) => auto = *level,
                Ok(SkillType::Skill) => skill = *level,
                Ok(SkillType::Burst) => burst = *level,
                Err(_) => {}
            }
        }
        Some(json!({
            "key": key(self.words.get_character(a.avatar_id).ok()?), "level": number(4001)?, "ascension": number(1002)?,
            "constellation": a.talent_id_list.len(), "talent": { "auto": auto, "skill": skill, "burst": burst },
        }))
    }

    fn artifact(&self, item: &Item) -> Option<Value> {
        if !item.has_equip() || !item.equip().has_reliquary() {
            return None;
        }
        let (equip, r) = (item.equip(), item.equip().reliquary());
        let info = self.words.get_artifact(item.item_id).ok()?;
        // Each entry is one roll. Rolls of the same kind add up, in the order the game shows them.
        let mut subs: Vec<(Property, f64)> = vec![];
        for roll in r.append_prop_id_list.iter().filter_map(|id| self.words.get_affix(*id).ok()) {
            match subs.iter_mut().find(|(p, _)| *p == roll.property) {
                Some((_, sum)) => *sum += roll.value as f64,
                None => subs.push((roll.property, roll.value as f64)),
            }
        }
        Some(json!({
            "setKey": key(&info.set), "slotKey": info.slot.good_name(), "rarity": info.rarity, "level": r.level.saturating_sub(1),
            "mainStatKey": self.words.get_property(r.main_prop_id).ok()?.good_name(),
            "substats": subs.iter().map(|(p, v)| json!({ "key": p.good_name(), "value": rounded(*p, *v) })).collect::<Vec<_>>(),
            "location": self.wearer(item.guid), "lock": equip.is_locked,
        }))
    }

    fn weapon(&self, item: &Item) -> Option<Value> {
        if !item.has_equip() || !item.equip().has_weapon() {
            return None;
        }
        let (equip, w) = (item.equip(), item.equip().weapon());
        Some(json!({
            "key": key(&self.words.get_weapon(item.item_id).ok()?.name), "level": w.level, "ascension": w.promote_level,
            "refinement": w.affix_map.values().next().copied().unwrap_or_default() + 1, "location": self.wearer(item.guid), "lock": equip.is_locked,
        }))
    }
}

/// The game shows percentages with one digit and everything else whole.
fn rounded(p: Property, v: f64) -> f64 {
    if p.is_percentage() { (v * 10.0).round() / 10.0 } else { v.round() }
}

/// "Staff of Homa" becomes StaffOfHoma.
fn key(name: &str) -> String {
    name.split(' ')
        .map(|w| {
            let w: String = w.chars().filter(char::is_ascii_alphanumeric).collect();
            let mut c = w.chars();
            c.next().map(|f| f.to_ascii_uppercase().to_string() + c.as_str()).unwrap_or_default()
        })
        .collect()
}

#[test]
fn names_become_keys() {
    assert_eq!(key("Staff of Homa"), "StaffOfHoma");
    assert_eq!(key("Traveler's Handy Sword"), "TravelersHandySword");
}
