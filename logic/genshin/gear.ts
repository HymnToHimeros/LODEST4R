import type { Gear } from "./types.ts";
// What weapons and artifact sets do, in the same words as a kit. "w.0" is the weapon's own first number.
// Weapons are ones most accounts can get: 4 stars, fully refined, or 1 star of refinement from the Battle Pass.

export const RANK: Record<string, number> = { deathmatch: 1 };

export const weapons: Record<string, Gear> = {
  favoniussword: { energy: 3 }, favoniuswarbow: { energy: 3 },
  thecatch: { buffs: [{ id: "The Catch", to: "self", stat: "dmg", type: ["burst"], amount: { is: "w.0" } }, { id: "The Catch crit", to: "self", stat: "cr", type: ["burst"], amount: { is: "w.1" } }] },
  sacrificialsword: { note: "Lets the skill be used twice." }, sacrificialfragments: { note: "Lets the skill be used twice." },
  ironsting: { buffs: [{ id: "Iron Sting", to: "self", stat: "dmg", amount: { is: "w.0", times: 1.5 }, guess: "Between one and two stacks." }] },
  thrillingtalesofdragonslayers: { buffs: [{ id: "Thrilling Tales", on: "swap", lasts: 10, to: "next", stat: "atk", amount: { is: "w.0" } }] },
  blacktassel: {},
  fleuvecendreferryman: { buffs: [{ id: "Fleuve Cendre Ferryman", to: "self", stat: "cr", type: ["skill"], amount: { is: "w.0" } }, { id: "Fleuve Cendre Ferryman recharge", from: "skill", lasts: 5, to: "self", stat: "er", amount: { is: "w.1" } }] },
  prototypeamber: { flat: 18 },
  dragonsbane: { buffs: [{ id: "Dragon's Bane", ifTeam: "wetOrBurning", to: "self", stat: "dmg", amount: { is: "w.0" } }] },
  deathmatch: { buffs: [{ id: "Deathmatch", to: "self", stat: "atk", amount: { is: "w.2" } }] },
  thestringless: { buffs: [{ id: "The Stringless", to: "self", stat: "dmg", type: ["skill", "burst"], amount: { is: "w.0" } }] },
};

export const sets: Record<string, Gear & { name: string }> = {
  noblesseoblige: { name: "Noblesse Oblige", buffs: [{ id: "Noblesse, 2 pieces", to: "self", stat: "dmg", type: ["burst"], amount: { is: 0.2 } }, { id: "Noblesse Oblige", from: "burst", lasts: 12, to: "team", stat: "atk", amount: { is: 0.2 }, single: true }] },
  emblemofseveredfate: { name: "Emblem of Severed Fate", buffs: [{ id: "Emblem, 2 pieces", to: "self", stat: "er", amount: { is: 0.2 } }, { id: "Emblem of Severed Fate", to: "self", stat: "dmg", type: ["burst"], amount: { is: 0.25, of: "er", cap: 0.75 } }] },
  viridescentvenerer: { name: "Viridescent Venerer", buffs: [{ id: "Viridescent, 2 pieces", to: "self", stat: "dmg", el: "anemo", amount: { is: 0.15 } }, { id: "Viridescent swirls", to: "self", stat: "react", reaction: ["swirl"], amount: { is: 0.6 } }, { id: "Viridescent Venerer", on: "swirl", lasts: 10, to: "enemy", stat: "shred", el: "swirled", amount: { is: 0.4 }, single: true }] },
  crimsonwitchofflames: { name: "Crimson Witch of Flames", buffs: [{ id: "Crimson Witch, 2 pieces", to: "self", stat: "dmg", el: "pyro", amount: { is: 0.15 } }, { id: "Crimson Witch", from: "skill", lasts: 10, to: "self", stat: "dmg", el: "pyro", amount: { is: 0.075 } }, { id: "Crimson Witch reactions", to: "self", stat: "react", reaction: ["vaporize", "melt"], amount: { is: 0.15 } }, { id: "Crimson Witch explosions", to: "self", stat: "react", reaction: ["overload", "burning", "burgeon"], amount: { is: 0.4 } }] },
  deepwoodmemories: { name: "Deepwood Memories", buffs: [{ id: "Deepwood, 2 pieces", to: "self", stat: "dmg", el: "dendro", amount: { is: 0.15 } }, { id: "Deepwood Memories", to: "enemy", stat: "shred", el: "dendro", amount: { is: 0.3 }, single: true, guess: "Taken as always active. It lasts 8 seconds and her marks keep renewing it." }] },
  flowerofparadiselost: { name: "Flower of Paradise Lost", buffs: [{ id: "Flower, 2 pieces", to: "self", stat: "em", amount: { is: 80 } }, { id: "Flower of Paradise Lost", to: "self", stat: "react", reaction: ["bloom", "hyperbloom", "burgeon"], amount: { is: 0.8 }, guess: "Taken as fully stacked." }] },
  goldentroupe: { name: "Golden Troupe", buffs: [{ id: "Golden Troupe", to: "self", stat: "dmg", type: ["skill"], amount: { is: 0.45 } }, { id: "Golden Troupe, off the field", away: true, to: "self", stat: "dmg", type: ["skill"], amount: { is: 0.25 } }] },
  marechausseehunter: { name: "Marechaussee Hunter", buffs: [{ id: "Marechaussee, 2 pieces", to: "self", stat: "dmg", type: ["normal", "charged"], amount: { is: 0.15 } }, { id: "Marechaussee Hunter", to: "self", stat: "cr", amount: { is: 0.36 }, guess: "Taken as fully stacked." }] },
  tenacityofthemillelith: { name: "Tenacity of the Millelith", buffs: [{ id: "Tenacity, 2 pieces", to: "self", stat: "hp", amount: { is: 0.2 } }, { id: "Tenacity of the Millelith", from: "skill", lasts: 19, to: "team", stat: "atk", amount: { is: 0.2 }, single: true, guess: "Needs the skill to keep hitting. Taken as active while it lasts." }] },
  fragmentofharmonicwhimsy: { name: "Fragment of Harmonic Whimsy", buffs: [{ id: "Harmonic Whimsy, 2 pieces", to: "self", stat: "atk", amount: { is: 0.18 } }, { id: "Fragment of Harmonic Whimsy", to: "self", stat: "dmg", amount: { is: 0.54 }, guess: "Taken as fully stacked." }] },
};

/** Two of the same element in a team. */
export const pairs: Record<string, Gear> = {
  pyro: { buffs: [{ id: "Two Pyro", to: "team", stat: "atk", amount: { is: 0.25 } }] },
  hydro: { buffs: [{ id: "Two Hydro", to: "team", stat: "hp", amount: { is: 0.25 } }] },
  cryo: { buffs: [{ id: "Two Cryo", to: "team", stat: "cr", amount: { is: 0.15 }, guess: "Only against enemies with Cryo on them. Taken as always." }] },
  geo: { buffs: [{ id: "Two Geo", to: "team", stat: "dmg", amount: { is: 0.15 }, guess: "Needs a shield. Taken as always." }, { id: "Two Geo resistance", to: "enemy", stat: "shred", el: "geo", amount: { is: 0.2 } }] },
  dendro: { buffs: [{ id: "Two Dendro", to: "team", stat: "em", amount: { is: 80 }, guess: "Between 50 and 100, depending on reactions." }] },
};
