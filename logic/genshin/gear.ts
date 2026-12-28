import type { Element, Gear } from "./types.ts";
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
  favoniuslance: { energy: 3 }, favoniusgreatsword: { energy: 3 }, favoniuscodex: { energy: 3 },
  prototypecrescent: { buffs: [{ id: "Prototype Crescent", to: "self", stat: "atk", amount: { is: "w.0" }, guess: "Taken as always active. It needs hits on weak points." }] },
  amenomakageuchi: { flat: 24 },
  flowingpurity: { buffs: [{ id: "Flowing Purity", to: "self", stat: "dmg", amount: { is: "w.0" }, guess: "Without the extra from clearing its Bond of Life. Not for Physical." }] },
  akuoumaru: { buffs: [{ id: "Akuoumaru", to: "self", stat: "dmg", type: ["burst"], amount: { is: "w.0", times: 270, cap: 0.8 }, guess: "Depends on the energy costs of the whole team. 270 is used." }] },
  rust: { buffs: [{ id: "Rust", to: "self", stat: "dmg", type: ["normal"], amount: { is: "w.0" } }] },
  scionoftheblazingsun: { buffs: [{ id: "Scion of the Blazing Sun", to: "self", stat: "dmg", type: ["charged"], amount: { is: "w.1" } }], note: "Its extra arrow isn't counted." },
  serpentspine: { buffs: [{ id: "Serpent Spine", to: "self", stat: "dmg", amount: { is: "w.0", times: 5 }, guess: "Taken as fully stacked. Hits taken lower it." }] },
  blackclifflongsword: {}, blackcliffwarbow: {}, blackcliffpole: {}, blackcliffslasher: {}, blackcliffagate: {},
  ringofyaxche: { buffs: [{ id: "Ring of Yaxche", from: "skill", lasts: 10, to: "self", stat: "dmg", type: ["normal"], amount: { is: "w.0", times: 0.001, of: "hp", cap: "w.1" } }] },
  earthshaker: { buffs: [{ id: "Earth Shaker", ifTeam: "pyro", to: "self", stat: "dmg", type: ["skill"], amount: { is: "w.0" } }] },
  wolffang: { buffs: [{ id: "Wolf-Fang", to: "self", stat: "dmg", type: ["skill", "burst"], amount: { is: "w.0" } }, { id: "Wolf-Fang crit", to: "self", stat: "cr", type: ["skill", "burst"], amount: { is: "w.1", times: 2 }, guess: "Two of four stacks." }] },
  thestringless: { buffs: [{ id: "The Stringless", to: "self", stat: "dmg", type: ["skill", "burst"], amount: { is: "w.0" } }] },
};

export const sets: Record<string, Gear & { name: string }> = {
  noblesseoblige: { name: "Noblesse Oblige", buffs: [{ id: "Noblesse, 2 pieces", to: "self", stat: "dmg", type: ["burst"], amount: { is: 0.2 } }, { id: "Noblesse Oblige", from: "burst", lasts: 12, to: "team", stat: "atk", amount: { is: 0.2 }, single: true }] },
  emblemofseveredfate: { name: "Emblem of Severed Fate", buffs: [{ id: "Emblem, 2 pieces", to: "self", stat: "er", amount: { is: 0.2 } }, { id: "Emblem of Severed Fate", to: "self", stat: "dmg", type: ["burst"], amount: { is: 0.25, of: "er", cap: 0.75 } }] },
  viridescentvenerer: { name: "Viridescent Venerer", buffs: [{ id: "Viridescent, 2 pieces", to: "self", stat: "dmg", el: "anemo", amount: { is: 0.15 } }, { id: "Viridescent swirls", to: "self", stat: "react", reaction: ["swirl"], amount: { is: 0.6 } }, { id: "Viridescent Venerer", on: "swirl", onField: true, lasts: 10, to: "enemy", stat: "shred", el: "swirled", amount: { is: 0.4 }, single: true }] },
  crimsonwitchofflames: { name: "Crimson Witch of Flames", buffs: [{ id: "Crimson Witch, 2 pieces", to: "self", stat: "dmg", el: "pyro", amount: { is: 0.15 } }, { id: "Crimson Witch", from: "skill", lasts: 10, to: "self", stat: "dmg", el: "pyro", amount: { is: 0.075 } }, { id: "Crimson Witch reactions", to: "self", stat: "react", reaction: ["vaporize", "melt"], amount: { is: 0.15 } }, { id: "Crimson Witch explosions", to: "self", stat: "react", reaction: ["overload", "burning", "burgeon"], amount: { is: 0.4 } }] },
  deepwoodmemories: { name: "Deepwood Memories", buffs: [{ id: "Deepwood, 2 pieces", to: "self", stat: "dmg", el: "dendro", amount: { is: 0.15 } }, { id: "Deepwood Memories", to: "enemy", stat: "shred", el: "dendro", amount: { is: 0.3 }, single: true, guess: "Taken as always active. It lasts 8 seconds and her marks keep renewing it." }] },
  flowerofparadiselost: { name: "Flower of Paradise Lost", buffs: [{ id: "Flower, 2 pieces", to: "self", stat: "em", amount: { is: 80 } }, { id: "Flower of Paradise Lost", to: "self", stat: "react", reaction: ["bloom", "hyperbloom", "burgeon"], amount: { is: 0.8 }, guess: "Taken as fully stacked." }] },
  goldentroupe: { name: "Golden Troupe", buffs: [{ id: "Golden Troupe", to: "self", stat: "dmg", type: ["skill"], amount: { is: 0.45 } }, { id: "Golden Troupe, off the field", away: true, to: "self", stat: "dmg", type: ["skill"], amount: { is: 0.25 } }] },
  marechausseehunter: { name: "Marechaussee Hunter", buffs: [{ id: "Marechaussee, 2 pieces", to: "self", stat: "dmg", type: ["normal", "charged"], amount: { is: 0.15 } }, { id: "Marechaussee Hunter", to: "self", stat: "cr", amount: { is: 0.36 }, guess: "Taken as fully stacked." }] },
  tenacityofthemillelith: { name: "Tenacity of the Millelith", buffs: [{ id: "Tenacity, 2 pieces", to: "self", stat: "hp", amount: { is: 0.2 } }, { id: "Tenacity of the Millelith", from: "skill", lasts: 19, to: "team", stat: "atk", amount: { is: 0.2 }, single: true, guess: "Needs the skill to keep hitting. Taken as active while it lasts." }] },
  blizzardstrayer: { name: "Blizzard Strayer", buffs: [{ id: "Blizzard, 2 pieces", to: "self", stat: "dmg", el: "cryo", amount: { is: 0.15 } }, { id: "Blizzard Strayer", ifTeam: "hydro", to: "self", stat: "cr", amount: { is: 0.4 }, guess: "Taken as always frozen. Bosses can't be frozen, then it is half." }, { id: "Blizzard Strayer", notTeam: "hydro", to: "self", stat: "cr", amount: { is: 0.2 } }] },
  wandererstroupe: { name: "Wanderer's Troupe", buffs: [{ id: "Wanderer's Troupe, 2 pieces", to: "self", stat: "em", amount: { is: 80 } }, { id: "Wanderer's Troupe", to: "self", stat: "dmg", type: ["charged"], amount: { is: 0.35 } }] },
  heartofdepth: { name: "Heart of Depth", buffs: [{ id: "Heart of Depth, 2 pieces", to: "self", stat: "dmg", el: "hydro", amount: { is: 0.15 } }, { id: "Heart of Depth", from: "skill", lasts: 15, to: "self", stat: "dmg", type: ["normal", "charged"], amount: { is: 0.3 } }] },
  gildeddreams: { name: "Gilded Dreams", buffs: [{ id: "Gilded Dreams, 2 pieces", to: "self", stat: "em", amount: { is: 80 } }, ...[[2, 100], [3, 125], [4, 150]].map(([kinds, em]) => ({ id: "Gilded Dreams", ifTeam: `kinds:${kinds}`, to: "self" as const, stat: "em" as const, amount: { is: em! }, guess: "Depends on how many partners share an element. An average is used." }))] },
  shimenawasreminiscence: { name: "Shimenawa's Reminiscence", buffs: [{ id: "Shimenawa, 2 pieces", to: "self", stat: "atk", amount: { is: 0.18 } }, { id: "Shimenawa's Reminiscence", from: "skill", lasts: 10, to: "self", stat: "dmg", type: ["normal", "charged", "plunge"], amount: { is: 0.5 } }] },
  vermillionhereafter: { name: "Vermillion Hereafter", buffs: [{ id: "Vermillion, 2 pieces", to: "self", stat: "atk", amount: { is: 0.18 } }, { id: "Vermillion Hereafter", from: "burst", lasts: 16, to: "self", stat: "atk", amount: { is: 0.44 }, guess: "Grows from 8% to 48% as health drops." }] },
  desertpavilionchronicle: { name: "Desert Pavilion Chronicle", buffs: [{ id: "Desert Pavilion, 2 pieces", to: "self", stat: "dmg", el: "anemo", amount: { is: 0.15 } }, { id: "Desert Pavilion Chronicle", to: "self", stat: "dmg", type: ["normal", "charged", "plunge"], amount: { is: 0.4 } }] },
  paleflame: { name: "Pale Flame", buffs: [{ id: "Pale Flame, 2 pieces", to: "self", stat: "dmg", el: "physical", amount: { is: 0.25 } }, { id: "Pale Flame", to: "self", stat: "dmg", el: "physical", amount: { is: 0.2 }, guess: "Active most of the time while the skill keeps hitting." }, { id: "Pale Flame attack", to: "self", stat: "atk", amount: { is: 0.15 }, guess: "Active most of the time while the skill keeps hitting." }] },
  obsidiancodex: { name: "Obsidian Codex", buffs: [{ id: "Obsidian Codex, 2 pieces", to: "self", stat: "dmg", amount: { is: 0.15 } }, { id: "Obsidian Codex", to: "self", stat: "cr", amount: { is: 0.4 }, guess: "Taken as always active on the field." }] },
  scrolloftheheroofcindercity: { name: "Scroll of the Hero of Cinder City", buffs: ["pyro", "hydro", "cryo", "electro"].map((el) => ({ id: "Scroll of the Hero", ifTeam: el, from: "skill", lasts: 20, to: "team" as const, stat: "dmg" as const, el: el as Element, amount: { is: 0.4 }, single: true, guess: "Needs its wearer to react with that element. Taken as done." })) },
  nighttimewhispersintheechoingwoods: { name: "Nighttime Whispers in the Echoing Woods", buffs: [{ id: "Nighttime Whispers, 2 pieces", to: "self", stat: "atk", amount: { is: 0.18 } }, { id: "Nighttime Whispers", to: "self", stat: "dmg", el: "geo", amount: { is: 0.5 }, guess: "Needs a crystal shield. Taken as always there." }] },
  finaleofthedeepgalleries: { name: "Finale of the Deep Galleries", buffs: [{ id: "Finale, 2 pieces", to: "self", stat: "dmg", el: "cryo", amount: { is: 0.15 } }, { id: "Finale of the Deep Galleries", to: "self", stat: "dmg", type: ["normal"], amount: { is: 0.6 } }] },
  unfinishedreverie: { name: "Unfinished Reverie", buffs: [{ id: "Unfinished Reverie, 2 pieces", to: "self", stat: "atk", amount: { is: 0.18 } }, { id: "Unfinished Reverie", to: "self", stat: "dmg", amount: { is: 0.5 }, guess: "Needs a burning enemy. Taken as always." }] },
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
