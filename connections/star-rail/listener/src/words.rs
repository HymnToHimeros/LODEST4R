//! The game sends numbers only. This knows what they stand for.

use std::collections::HashMap;

use anyhow::{Context, Result};
use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Serialize, Deserialize, Debug, PartialEq)]
pub struct Relic {
    pub set: String,
    pub slot: String,
    pub rarity: u32,
    /// The group its main stat is picked from.
    pub mains: u32,
}

#[derive(Serialize, Deserialize, Default)]
pub struct Words {
    pub relics: HashMap<u32, Relic>,
    /// By "group/number".
    pub mains: HashMap<String, String>,
    /// By "stars/number": the stat, its smallest roll, and what each step adds.
    pub subs: HashMap<String, (String, f64, f64)>,
    /// Whose level counts for somebody with more than one path.
    pub bases: HashMap<u32, u32>,
    pub cones: HashMap<u32, String>,
    /// The name, and the path as the game's files call it.
    pub people: HashMap<u32, (String, String)>,
    pub items: HashMap<u32, String>,
    /// How many stars the people and light cones have.
    #[serde(default)]
    pub stars: HashMap<u32, u32>,
}

fn rows(v: &Value) -> Result<&Vec<Value>> {
    v.as_array().context("The game's tables look different than expected")
}
fn number(v: &Value) -> Result<u32> {
    v.as_u64().and_then(|n| n.try_into().ok()).context("The game's tables look different than expected")
}
fn text(v: &Value) -> Result<String> {
    Ok(v.as_str().context("The game's tables look different than expected")?.to_string())
}
/// Rows that are named by their number.
fn named<T>(v: &Value, take: impl Fn(&Value) -> Option<T>) -> Result<HashMap<u32, T>> {
    let all: HashMap<u32, T> = v.as_object().context("The list of names looks different than expected")?.iter().filter_map(|(k, x)| Some((k.parse().ok()?, take(x)?))).collect();
    if all.is_empty() { anyhow::bail!("The list of names is empty") } else { Ok(all) }
}
/// Names carry the game's own marks, like "Silver Wolf LV.<unbreak>999</unbreak>".
fn plain(name: &str) -> String {
    let mut inside = false;
    name.chars().filter(|c| { let was = inside; if *c == '<' { inside = true } else if *c == '>' { inside = false } !(was || inside) }).collect()
}

impl Words {
    pub fn read(v: Value) -> Result<Self> {
        let en = |x: &Value| Some(plain(x["en"].as_str()?));
        let sets = named(&v["sets"], en)?;
        let mut w = Words {
            cones: named(&v["cones"], en)?,
            people: named(&v["people"], |x| Some((en(x)?, x["baseType"].as_str()?.to_string())))?,
            items: named(&v["items"], |x| Some(plain(x["item_name"].as_str()?)))?,
            ..Default::default()
        };
        for list in ["cones", "people"] {
            // The rank ends in its number, like CombatPowerLightconeRarity5.
            w.stars.extend(named(&v[list], |x| x["rank"].as_str()?.chars().last()?.to_digit(10)).unwrap_or_default());
        }
        for r in rows(&v["relics"])? {
            let Some(set) = sets.get(&number(&r["SetID"])?) else { continue };
            // A relic goes up to three levels for each of its stars.
            w.relics.insert(number(&r["ID"])?, Relic { set: set.clone(), slot: slot(&text(&r["Type"])?).into(), rarity: number(&r["MaxLevel"])? / 3, mains: number(&r["MainAffixGroup"])? });
        }
        for r in rows(&v["mains"])? {
            w.mains.insert(format!("{}/{}", number(&r["GroupID"])?, number(&r["AffixID"])?), text(&r["Property"])?);
        }
        for r in rows(&v["subs"])? {
            let part = |k: &str| r[k]["Value"].as_f64().context("The game's tables look different than expected");
            w.subs.insert(format!("{}/{}", number(&r["GroupID"])?, number(&r["AffixID"])?), (text(&r["Property"])?, part("BaseValue")?, part("StepValue")?));
        }
        for r in rows(&v["paths"])? {
            w.bases.insert(number(&r["AvatarID"])?, number(&r["BaseAvatarID"])?);
        }
        Ok(w)
    }
}

fn slot(raw: &str) -> &str {
    match raw {
        "HEAD" => "Head",
        "HAND" => "Hands",
        "BODY" => "Body",
        "FOOT" => "Feet",
        "NECK" => "Planar Sphere",
        "OBJECT" => "Link Rope",
        other => other,
    }
}

/// The stats as the Fribbels optimizer's file calls them. An extra stat that is a share ends in "_".
pub fn stat(raw: &str, extra: bool) -> Option<String> {
    let (name, share) = match raw {
        "HPDelta" => ("HP", false),
        "AttackDelta" => ("ATK", false),
        "DefenceDelta" => ("DEF", false),
        "SpeedDelta" => ("SPD", false),
        "HPAddedRatio" => ("HP", true),
        "AttackAddedRatio" => ("ATK", true),
        "DefenceAddedRatio" => ("DEF", true),
        "CriticalChanceBase" => ("CRIT Rate", true),
        "CriticalDamageBase" => ("CRIT DMG", true),
        "HealRatioBase" => ("Outgoing Healing Boost", true),
        "StatusProbabilityBase" => ("Effect Hit Rate", true),
        "StatusResistanceBase" => ("Effect RES", true),
        "BreakDamageAddedRatioBase" => ("Break Effect", true),
        "SPRatioBase" => ("Energy Regeneration Rate", true),
        "PhysicalAddedRatio" => ("Physical DMG Boost", true),
        "FireAddedRatio" => ("Fire DMG Boost", true),
        "IceAddedRatio" => ("Ice DMG Boost", true),
        "ThunderAddedRatio" => ("Lightning DMG Boost", true),
        "WindAddedRatio" => ("Wind DMG Boost", true),
        "QuantumAddedRatio" => ("Quantum DMG Boost", true),
        "ImaginaryAddedRatio" => ("Imaginary DMG Boost", true),
        _ => return None,
    };
    Some(if extra && share { format!("{name}_") } else { name.into() })
}
