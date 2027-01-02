//! Turns what the game sends into GOOD, the file format that Genshin Optimizer and most scanners share.
//! The steps follow Irminsul's player_data.rs (MIT, Copyright (c) 2025 Erik Gilling).

use std::collections::{BTreeMap, HashMap, VecDeque};

use anime_game_data::{AnimeGameData, Property, SkillType};
use auto_artifactarium::{
    GameCommand, matches_avatar_packet, matches_avatars_all_data_notify, matches_item_packet, matches_items_all_data_notify,
    r#gen::protos::{AvatarInfo, Item},
};
use lodest4r_ear::{Heard, wire::Message};
use protobuf::Message as _;
use serde_json::{Value, json};

use crate::live::{self, Wish};

pub struct Account {
    words: AnimeGameData,
    /// How many stars each character has. The word list doesn't say.
    stars: HashMap<u32, u32>,
    characters: Vec<AvatarInfo>,
    items: BTreeMap<u64, Item>,
    /// Which character wears what.
    worn: HashMap<u64, u32>,
    /// What the numbers of this account's things begin with. It looks like a UID, but it needn't be the one the game shows.
    owner: u64,
    uid: Option<u64>,
    name: Option<String>,
    /// The game's own numbers for the player, such as Primogems and Resin.
    numbers: BTreeMap<u64, u64>,
    wishes: Vec<Wish>,
    /// When there was a sign of a wish last, understood or not, in milliseconds.
    wished: Option<u64>,
    /// How many fates left the bag, and how many prizes were in answers with something unknown in them.
    spent: u32,
    unknown: usize,
    /// The last few messages, and the ones around a wish that wasn't understood, for the report.
    recent: VecDeque<(u16, Vec<u8>)>,
    odd: Vec<String>,
    /// How many more messages belong to the ones above, because the answer can come after the bag changed.
    after: u8,
    /// Messages that have something of a wish and weren't recognised, the newest of each kind.
    like: Vec<(u16, String)>,
    /// When each expedition is back, in seconds.
    trips: Option<Vec<u64>>,
    /// When the last part of the bag and of the characters came, in milliseconds, or 0 if they are to be sent anew.
    bagged: u64,
    peopled: u64,
    /// What came after the bag, for the report: single things that changed, the player's own numbers that changed,
    /// messages whose own header says that they are packed or cut, and how often each kind of message came.
    things: u32,
    own: u32,
    packed: u32,
    kinds: BTreeMap<u16, u32>,
    /// Things whose number begins differently than most of the bag.
    strange: usize,
}

/// The game may send the bag and the characters in several parts. Later than this it is a new list.
const PARTS: u64 = 60_000;
/// The messages for a wish and for a changed bag in version 7.3, as fans wrote them down. Only the report looks at them.
const NOTED: [u16; 3] = [24_736, 21_789, 24_623];

/// Everything the game hands out has a number that begins with whose it is.
const OWNER: u32 = 32;

impl Account {
    pub fn new(words: AnimeGameData, stars: HashMap<u32, u32>) -> Self {
        Self { words, stars, characters: vec![], items: BTreeMap::new(), worn: HashMap::new(), owner: 0, uid: None, name: None, numbers: BTreeMap::new(), wishes: vec![], wished: None, spent: 0, unknown: 0, recent: VecDeque::new(), odd: vec![], after: 0, like: vec![], trips: None, bagged: 0, peopled: 0, things: 0, own: 0, packed: 0, kinds: BTreeMap::new(), strange: 0 }
    }

    /// Somebody signed in. If it is somebody else, nothing of the one before stays.
    pub fn sign_in(&mut self, uid: u64) {
        (self.bagged, self.peopled) = (0, 0);
        if self.uid == Some(uid) { return }
        self.forget();
        self.uid = Some(uid);
    }
    /// Somebody signed in without saying who. The bag will tell whether it is somebody else.
    pub fn nobody(&mut self) { (self.uid, self.bagged, self.peopled) = (None, 0, 0); }
    fn forget(&mut self) {
        self.owner = 0;
        self.items.clear();
        self.characters.clear();
        self.worn.clear();
        self.numbers.clear();
        self.wishes.clear();
        self.recent.clear();
        self.odd.clear();
        self.like.clear();
        self.after = 0;
        (self.wished, self.spent, self.unknown) = (None, 0, 0);
        (self.name, self.trips) = (None, None);
        (self.bagged, self.peopled, self.things, self.own, self.packed, self.strange) = (0, 0, 0, 0, 0, 0);
        self.kinds.clear();
    }

    /// Keeps what matters and drops everything else unread. `now` is in milliseconds.
    pub fn take(&mut self, c: &GameCommand, now: u64) -> Heard {
        let mut h = Heard { understood: true, ..Default::default() };
        let body = c.proto_data.get(usize::from(c.header_len)..).unwrap_or_default();
        if let Some(all) = matches_item_packet(c).or_else(|| self.items.is_empty().then(|| self.bag(body)).flatten()) {
            // In a bag some things can carry the number of somebody else, even the first. So most of them decide.
            let mut owners = HashMap::<u64, usize>::new();
            for i in &all { *owners.entry(i.guid >> OWNER).or_default() += 1; }
            let (owner, most) = owners.into_iter().max_by_key(|(_, n)| *n).unwrap_or_default();
            // Things of somebody else, though it isn't known who signed in. If it is known, those numbers prove nothing.
            if self.uid.is_none() && self.owner != 0 && self.owner != owner { self.forget(); }
            if self.bagged == 0 || now.saturating_sub(self.bagged) > PARTS { self.items.clear(); self.strange = 0; }
            self.strange += all.len() - most;
            (self.owner, self.bagged) = (owner, now);
            self.items.extend(all.into_iter().map(|i| (i.guid, i)));
            (h.file, h.live) = (true, true);
            return h;
        }
        if let Some(all) = matches_avatar_packet(c).or_else(|| self.characters.is_empty().then(|| self.people(body)).flatten()) {
            if self.peopled == 0 || now.saturating_sub(self.peopled) > PARTS { self.characters.clear(); self.worn.clear(); }
            self.peopled = now;
            self.worn.extend(all.iter().flat_map(|a| a.equip_guid_list.iter().map(|g| (*g, a.avatar_id))));
            self.characters.retain(|a| all.iter().all(|b| b.guid != a.guid));
            self.characters.extend(all);
            h.file = true;
            return h;
        }
        // Some messages have a signature behind them that is no message.
        let m = Message::beginning(body);
        if m.0.is_empty() { return h }
        if self.owner != 0 { *self.kinds.entry(c.command_id).or_default() += 1; }
        // Since 7.3 the header has room to say how long a message was before it was packed, and which part of it this is.
        let head = Message::beginning(&c.proto_data[..usize::from(c.header_len).min(c.proto_data.len())]);
        self.packed += u32::from(head.num(10) > 1 || (head.num(8) > 0 && head.num(8) != body.len() as u64));
        if (30..6000).contains(&body.len()) {
            if self.recent.len() >= 12 { self.recent.pop_front(); }
            self.recent.push_back((c.command_id, body.to_vec()));
            if self.after > 0 { self.after -= 1; self.odd.push(told(c.command_id, &m)); }
        }
        if let Some((field, numbers)) = live::numbers(&m) {
            if let Some(name) = live::name(&m, field) { h.live |= self.name.replace(name.clone()) != Some(name); }
            for (k, n) in numbers {
                if self.numbers.insert(k, n) != Some(n) { h.live = true; self.own += u32::from(self.owner != 0); }
            }
        }
        if let Some(w) = live::wish(&m, now, |id| self.prize(id)) {
            match w {
                Ok(w) => self.wishes.push(w),
                Err(n) => { self.unknown += n; self.remember(); }
            }
            (self.wished, h.live) = (Some(now), true);
        } else if body.len() < 6000 && (NOTED[0] == c.command_id || live::like_a_wish(&m, 1)) {
            self.note(c.command_id, &m);
        }
        let (had, dust) = (self.fates(), self.dust());
        let things = self.things;
        if self.owner != 0 {
            if let Some(trips) = live::trips(&m, now / 1000, |guid| self.characters.iter().any(|a| a.guid == guid)) {
                h.live |= self.trips.replace(trips.clone()) != Some(trips);
            }
            if self.changed(&m) { (h.file, h.live) = (true, true); self.things += 1; }
        }
        // A change of the bag that wasn't understood.
        if NOTED[1..].contains(&c.command_id) && self.things == things { self.note(c.command_id, &m); }
        // Fates only ever go into wishes. So this shows a wish even if its own message wasn't recognised.
        let gone = had.saturating_sub(self.fates());
        if gone > 0 {
            self.spent += gone;
            self.wished = Some(now);
            // The answer may come a moment before or after the bag changes, so it isn't sure yet that it was missed.
            self.remember();
        }
        // A fate can be bought and used at once, so that the number of fates never changes. What a wish leaves behind shows it too.
        if self.dust() > dust { (self.wished, h.live) = (Some(now), true); }
        h
    }

    /// Keeps the newest message of each kind that may matter and wasn't understood.
    fn note(&mut self, id: u16, m: &Message) {
        self.like.retain(|(x, _)| *x != id);
        if self.like.len() >= 8 { self.like.remove(0); }
        self.like.push((id, told(id, m)));
    }

    fn count(&self, ids: [u64; 2]) -> u32 {
        self.items.values().filter(|i| ids.contains(&u64::from(i.item_id))).map(|i| i.material().count).sum()
    }
    fn dust(&self) -> u32 { self.count(live::DUST) }

    fn fates(&self) -> u32 { self.count([223, 224]) }
    /// How many prizes were understood.
    fn pulls(&self) -> usize { self.wishes.iter().map(|w| w.got.len()).sum() }

    /// Writes down how the last messages were built, unless the wishes so far are all there.
    fn remember(&mut self) {
        if self.pulls() >= self.spent as usize + self.unknown && self.unknown == 0 { return }
        self.odd = self.recent.iter().map(|(id, b)| told(*id, &Message::beginning(b))).collect();
        self.after = 6;
    }

    /// How listening went, for the page and for a report. It says nothing about who is playing.
    pub fn notes(&self) -> Value {
        let missed = (self.spent as usize).saturating_sub(self.pulls()).max(self.unknown);
        json!({
            "signedIn": self.uid.is_some(), "bag": self.items.len(), "characters": self.characters.len(),
            "spent": self.spent, "pulls": self.pulls(), "missed": missed,
            "messages": if missed > 0 { &self.odd[..] } else { &[] },
            "after": {
                "things": self.things, "own": self.own, "packed": self.packed, "strange": self.strange, "dust": self.dust(),
                "kinds": self.kinds.iter().map(|(id, n)| format!("{id}x{n}")).collect::<Vec<_>>().join(" "),
            },
            "like": self.like.iter().map(|(_, t)| t).collect::<Vec<_>>(),
        })
    }

    /// The whole bag, in case an update of the game gave its message another number.
    fn bag(&self, body: &[u8]) -> Option<Vec<Item>> {
        let all = matches_items_all_data_notify(body)?;
        let known = all.iter().filter(|i| self.knows(i)).count();
        (all.len() >= 30 && known * 10 >= all.len() * 7).then_some(all)
    }
    fn people(&self, body: &[u8]) -> Option<Vec<AvatarInfo>> {
        let all = matches_avatars_all_data_notify(body)?;
        let known = all.iter().filter(|a| self.words.get_character(a.avatar_id).is_ok() && a.prop_map.contains_key(&4001)).count();
        (known * 10 >= all.len() * 8).then_some(all)
    }
    fn knows(&self, i: &Item) -> bool {
        let id = i.item_id;
        self.words.get_material(id).is_ok() || self.words.get_weapon(id).is_ok() || self.words.get_artifact(id).is_ok()
    }

    /// Takes over single things that came, changed or were used up.
    fn changed(&mut self, m: &Message) -> bool {
        let mut any = false;
        for (_, list) in m.lists() {
            let mut fresh = vec![];
            for b in &list {
                match Item::parse_from_bytes(b) {
                    // The numbers of new things needn't begin like those of the rest.
                    Ok(i) if i.guid >> OWNER != 0 && (i.has_material() || i.has_equip()) && self.knows(&i) => fresh.push(i),
                    _ => { fresh.clear(); break }
                }
            }
            for i in fresh {
                if self.items.get(&i.guid) != Some(&i) { self.items.insert(i.guid, i); any = true; }
            }
            // What was used up to the last one is only named by its number. Lists of worn things look the same, so only materials go.
            for b in &list {
                let Some(gone) = lodest4r_ear::wire::numbers(b).filter(|g| !g.is_empty() && g.iter().all(|x| self.items.get(x).is_some_and(|i| i.has_material()))) else { continue };
                for g in gone { any |= self.items.remove(&g).is_some(); }
            }
        }
        any
    }

    /// What can come out of a wish: its name and how rare it is. Characters come as a card, which has the character's name.
    /// A constellation has a name of its own, so it is never taken for a character.
    fn prize(&self, id: u32) -> Option<(String, u32)> {
        if let Ok(w) = self.words.get_weapon(id) {
            return Some((w.name.clone(), w.rarity));
        }
        let card = self.words.get_material(id).ok();
        let who = 10_000_000 + id % 1000;
        let name = self.words.get_character(who).ok().filter(|n| card.is_none_or(|c| c == *n))?;
        Some((name.clone(), self.stars.get(&who).copied().unwrap_or_default()))
    }

    pub fn live(&self) -> Value {
        let number = |k: u64| self.numbers.get(&k);
        let count = |id: u32| (!self.items.is_empty()).then(|| self.items.values().filter(|i| i.item_id == id).map(|i| i.material().count).sum::<u32>());
        json!({
            "who": { "uid": self.uid.map(|u| u.to_string()), "name": self.name, "level": number(10013) },
            "primogems": number(10015), "resin": number(10020), "intertwined": count(223), "acquaint": count(224),
            "wishes": self.wishes, "wished": self.wished, "trips": self.trips,
        })
    }

    pub fn complete(&self) -> bool {
        !self.items.is_empty() && !self.characters.is_empty()
    }

    pub fn export(&self) -> Value {
        json!({
            "format": "GOOD", "version": 3, "source": "LODEST4R",
            "characters": self.characters.iter().filter_map(|a| self.character(a)).collect::<Vec<_>>(),
            "artifacts": self.items.values().filter_map(|i| self.artifact(i)).collect::<Vec<_>>(),
            "weapons": self.items.values().filter_map(|i| self.weapon(i)).collect::<Vec<_>>(),
            "materials": self.items.values().filter(|i| i.has_material())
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

/// One message for the report.
fn told(id: u16, m: &Message) -> String {
    format!("{id}: {}", live::shape(m, 3).chars().take(700).collect::<String>())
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

#[cfg(test)]
mod tests {
    use super::*;
    use lodest4r_ear::wire::write::{num, run};

    const MINE: u64 = 700_000_001;
    const THEIRS: u64 = 700_000_002;

    fn account() -> Account {
        let words = r#"{"version":1,"git_hash":"","affix_map":{},"artifact_map":{},"character_map":{},"material_map":{"221":"Masterless Starglitter","222":"Masterless Stardust","223":"Intertwined Fate","100":"Apple"},"property_map":{},"set_map":{},"skill_type_map":{},"skill_element_map":{},"weapon_map":{"11301":{"name":"Cool Steel","rarity":3}}}"#;
        Account::new(AnimeGameData::new_from_reader(words.as_bytes()).unwrap(), HashMap::new())
    }
    fn guid(owner: u64, n: u64) -> u64 { owner << OWNER | n }
    fn thing(field: u32, id: u64, guid: u64, count: u64) -> Vec<u8> { run(field, [num(1, id), num(2, guid), run(5, num(1, count))].concat()) }
    fn say(a: &mut Account, id: u16, body: Vec<u8>, now: u64) -> Heard {
        a.take(&GameCommand { command_id: id, header_len: 0, data_len: body.len() as u32, proto_data: body }, now)
    }
    /// The first thing in the bag was once somebody else's. The numbers of the others begin with my own.
    fn bag() -> Vec<u8> {
        [vec![thing(14, 100, guid(THEIRS, 1), 3), thing(14, 221, guid(MINE, 2), 33)], (3..40).map(|n| thing(14, 100, guid(MINE, n), 1)).collect()].concat().concat()
    }

    /// What the first real report of 2.0.1 stands for: five starglitter for one fate, and the fate used at once.
    #[test]
    fn a_fate_bought_and_used_at_once_is_noticed() {
        let mut a = account();
        say(&mut a, 28_546, bag(), 1000);
        assert_eq!((a.items.len(), a.owner, a.strange), (39, MINE, 1));
        say(&mut a, 21_789, [num(7, 1), thing(14, 221, guid(MINE, 2), 28), thing(14, 223, guid(MINE, 90), 1)].concat(), 2000);
        assert_eq!((a.dust(), a.fates(), a.wished), (28, 1, None));
        let mut list = vec![];
        let mut n = guid(MINE, 90);
        while n >= 0x80 { list.push(n as u8 | 0x80); n >>= 7; }
        list.push(n as u8);
        say(&mut a, 24_623, [run(13, list), num(2, 1)].concat(), 3000);
        assert_eq!((a.fates(), a.spent, a.wished), (0, 1, Some(3000)));
        assert_eq!(a.notes()["after"]["things"], 2);
    }

    #[test]
    fn what_a_wish_leaves_behind_shows_it_too() {
        let mut a = account();
        say(&mut a, 28_546, bag(), 1000);
        say(&mut a, 21_789, thing(14, 222, guid(MINE, 91), 15), 2000);
        assert_eq!((a.spent, a.wished), (0, Some(2000)));
    }

    #[test]
    fn a_bag_in_several_parts_stays_whole_and_a_new_one_replaces_it() {
        let mut a = account();
        a.sign_in(MINE);
        say(&mut a, 28_546, bag(), 1000);
        let more: Vec<u8> = (100..120).flat_map(|n| thing(14, 100, guid(MINE, n), 1)).collect();
        say(&mut a, 28_546, more.clone(), 2000);
        assert_eq!(a.items.len(), 59);
        a.sign_in(MINE);
        say(&mut a, 28_546, more, 3000);
        assert_eq!(a.items.len(), 20);
    }

    #[test]
    fn a_change_that_is_not_understood_is_in_the_report() {
        let mut a = account();
        say(&mut a, 28_546, bag(), 1000);
        say(&mut a, 21_789, [num(7, 1), run(14, num(1, 99))].concat(), 2000);
        assert!(a.notes()["like"][0].as_str().unwrap().starts_with("21789: "), "{}", a.notes());
        assert_eq!(a.notes()["after"]["kinds"], "21789x1");
    }
}
